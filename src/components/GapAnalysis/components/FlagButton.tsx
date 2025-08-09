import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { FLAG_COLORS, DEFAULT_FLAG_COLOR, FlagColor } from '../../../types/flag';
import { watchlistService } from '../../../services/watchlistService';
import { flagDragManager } from '../../../utils/flagDragState';
import './FlagButton.css';

// Global function to get last used flag color
const getLastUsedFlagColor = (): string => {
  return localStorage.getItem('lastUsedFlagColor') || DEFAULT_FLAG_COLOR.id;
};

// Global function to set last used flag color
const setLastUsedFlagColor = (flagId: string): void => {
  localStorage.setItem('lastUsedFlagColor', flagId);
};

interface FlagButtonProps {
  symbol: string;
  date: string;
  currentFlagId?: string;
  onFlagChange?: (flagId?: string) => void;
  size?: 'small' | 'medium' | 'large';
  className?: string;
}

export const FlagButton: React.FC<FlagButtonProps> = ({
  symbol,
  date,
  currentFlagId,
  onFlagChange,
  size = 'medium',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFlagId, setSelectedFlagId] = useState<string | undefined>(currentFlagId);
  const [dropdownPosition, setDropdownPosition] = useState<'left' | 'right'>('left');
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const [isDragTarget, setIsDragTarget] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isProcessingRef = useRef(false);

  useEffect(() => {
    setSelectedFlagId(currentFlagId);
  }, [currentFlagId]);

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768 || 'ontouchstart' in window);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Subscribe to drag state
  useEffect(() => {
    const unsubscribe = flagDragManager.subscribe((dragState) => {
      if (!dragState.isDragging) {
        setIsDragTarget(false);
        isProcessingRef.current = false;
      }
    });
    
    return () => {
      unsubscribe();
    };
  }, []);
  
  // Global mouse up handler to end drag operations
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      flagDragManager.endDrag();
    };
    
    document.addEventListener('mouseup', handleGlobalMouseUp);
    
    return () => {
      document.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
          buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      
      // Check if dropdown would overflow viewport and position accordingly
      if (buttonRef.current) {
        const buttonRect = buttonRef.current.getBoundingClientRect();
        const dropdownWidth = 150; // min-width of dropdown
        const dropdownHeight = 300; // approx max height
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        // Check if we're in a scrollable table (screener)
        const inTable = buttonRef.current.closest('.results-table-container');
        
        if (inTable) {
          // Use fixed positioning for tables to avoid clipping
          const style: React.CSSProperties = {
            position: 'fixed',
            zIndex: 50000
          };
          
          // Position horizontally
          if (buttonRect.right + dropdownWidth > viewportWidth) {
            style.right = `${viewportWidth - buttonRect.right}px`;
            style.left = 'auto';
          } else {
            style.left = `${buttonRect.left}px`;
          }
          
          // Position vertically
          if (buttonRect.bottom + dropdownHeight > viewportHeight) {
            style.bottom = `${viewportHeight - buttonRect.top}px`;
            style.top = 'auto';
          } else {
            style.top = `${buttonRect.bottom + 4}px`;
          }
          
          setDropdownStyle(style);
        } else {
          // Regular positioning
          setDropdownStyle({});
          if (buttonRect.left + dropdownWidth > viewportWidth - 20) {
            setDropdownPosition('right');
          } else {
            setDropdownPosition('left');
          }
        }
      }
      
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleFlagClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!isOpen && !selectedFlagId) {
      // If no flag is selected, apply last used flag color (get it fresh each time)
      const lastUsed = getLastUsedFlagColor();
      await applyFlag(lastUsed);
    } else {
      // Toggle dropdown
      setIsOpen(!isOpen);
    }
  };

  const handleRightClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (selectedFlagId) {
      await handleRemoveFlag(e);
      
      // Start drag operation for mass removal
      flagDragManager.startDrag(true);
    }
  };

  const handleMouseEnter = async (e: React.MouseEvent) => {
    const dragState = flagDragManager.getState();
    
    // Only process if we're actually dragging (mouse button is held down)
    if (dragState.isDragging && !isProcessingRef.current && e.buttons > 0) {
      isProcessingRef.current = true;
      setIsDragTarget(true);
      
      if (dragState.isRightClick && e.buttons === 2) {
        // Mass remove (right mouse button)
        if (selectedFlagId) {
          await handleRemoveFlag(e);
        }
      } else if (dragState.flagColorId && e.buttons === 1) {
        // Mass flag (left mouse button)
        if (!selectedFlagId || selectedFlagId !== dragState.flagColorId) {
          await applyFlag(dragState.flagColorId);
        }
      }
      
      // Small delay to prevent too rapid processing
      setTimeout(() => {
        isProcessingRef.current = false;
        setIsDragTarget(false);
      }, 50);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    // Prevent text selection during drag
    e.preventDefault();
    
    if (e.button === 0) { // Left click
      if (!selectedFlagId) {
        // Start drag operation for mass flagging with last used color
        const lastUsed = getLastUsedFlagColor();
        flagDragManager.startDrag(false, lastUsed);
      } else if (!isOpen) {
        // If already flagged and dropdown not open, start drag with current flag color
        flagDragManager.startDrag(false, selectedFlagId);
      }
    }
  };

  const applyFlag = async (flagId: string) => {
    try {
      // Add to flag watchlist
      const flagWatchlist = await watchlistService.getOrCreateFlagWatchlist(flagId);
      if (flagWatchlist) {
        await watchlistService.addToWatchlist(flagWatchlist.id, {
          symbol,
          date,
          notes: '',
          tags: []
        });
      }

      // Remove from other flag watchlists if needed
      if (selectedFlagId && selectedFlagId !== flagId) {
        const oldFlagWatchlist = await watchlistService.getOrCreateFlagWatchlist(selectedFlagId);
        if (oldFlagWatchlist) {
          const items = await watchlistService.getWatchlistItems(oldFlagWatchlist.id);
          const itemToRemove = items.find(item => item.symbol === symbol);
          if (itemToRemove) {
            await watchlistService.removeFromWatchlist(oldFlagWatchlist.id, itemToRemove.id);
          }
        }
      }

      setSelectedFlagId(flagId);
      onFlagChange?.(flagId);
      
      // Remember last used flag color globally
      setLastUsedFlagColor(flagId);
    } catch (error) {
      console.error('Error applying flag:', error);
    }
  };

  const handleRemoveFlag = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (selectedFlagId) {
      try {
        const flagWatchlist = await watchlistService.getOrCreateFlagWatchlist(selectedFlagId);
        if (flagWatchlist) {
          const items = await watchlistService.getWatchlistItems(flagWatchlist.id);
          const itemToRemove = items.find(item => item.symbol === symbol);
          if (itemToRemove) {
            await watchlistService.removeFromWatchlist(flagWatchlist.id, itemToRemove.id);
          }
        }
        
        setSelectedFlagId(undefined);
        onFlagChange?.(undefined);
      } catch (error) {
        console.error('Error removing flag:', error);
      }
    }
    
    setIsOpen(false);
  };

  const handleSelectFlag = async (e: React.MouseEvent, flagId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    await applyFlag(flagId);
    setIsOpen(false);
  };

  const selectedFlag = FLAG_COLORS.find(f => f.id === selectedFlagId);

  return (
    <div className={`flag-button-container ${className}`}>
      <button
        ref={buttonRef}
        className={`flag-button flag-button-${size} ${selectedFlagId ? 'flagged' : ''} ${isDragTarget ? 'drag-target' : ''}`}
        onClick={handleFlagClick}
        onContextMenu={handleRightClick}
        onMouseEnter={handleMouseEnter}
        onMouseDown={handleMouseDown}
        title={selectedFlag ? `${selectedFlag.name} Flag (right-click to remove)` : 'Flag Stock (hold and drag for mass selection)'}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill={selectedFlag ? selectedFlag.color : 'currentColor'}
          className="flag-icon"
        >
          <path d="M3 2v12h1V9h5l1-2H4V3h7l-1 2h1.5L13 2H3z"/>
        </svg>
      </button>
      
      {isOpen && !isMobile && (
        <div 
          ref={dropdownRef} 
          className={`flag-dropdown ${dropdownPosition === 'right' ? 'dropdown-right' : ''}`}
          style={dropdownStyle}
        >
          <div className="flag-dropdown-header">Select Flag</div>
          {FLAG_COLORS.map(flag => (
            <button
              key={flag.id}
              className={`flag-option ${selectedFlagId === flag.id ? 'selected' : ''}`}
              onClick={(e) => handleSelectFlag(e, flag.id)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill={flag.color}
                className="flag-icon"
              >
                <path d="M3 2v12h1V9h5l1-2H4V3h7l-1 2h1.5L13 2H3z"/>
              </svg>
              <span>{flag.name}</span>
            </button>
          ))}
          {selectedFlagId && (
            <>
              <div className="flag-dropdown-divider" />
              <button
                className="flag-option remove-flag"
                onClick={handleRemoveFlag}
              >
                <span className="remove-icon">×</span>
                <span>Remove Flag</span>
              </button>
            </>
          )}
        </div>
      )}
      
      {/* Mobile Modal - Render with Portal */}
      {isOpen && isMobile && ReactDOM.createPortal(
        <div className="flag-modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="flag-modal" onClick={(e) => e.stopPropagation()}>
            <div className="flag-modal-header">
              <h3>Select Flag</h3>
              <button className="flag-modal-close" onClick={() => setIsOpen(false)}>×</button>
            </div>
            <div className="flag-modal-content">
              {FLAG_COLORS.map(flag => (
                <button
                  key={flag.id}
                  className={`flag-modal-option ${selectedFlagId === flag.id ? 'selected' : ''}`}
                  onClick={(e) => {
                    handleSelectFlag(e, flag.id);
                    setIsOpen(false);
                  }}
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 16 16"
                    fill={flag.color}
                    className="flag-icon"
                  >
                    <path d="M3 2v12h1V9h5l1-2H4V3h7l-1 2h1.5L13 2H3z"/>
                  </svg>
                  <span>{flag.name}</span>
                </button>
              ))}
              {selectedFlagId && (
                <button
                  className="flag-modal-option remove-flag"
                  onClick={(e) => {
                    handleRemoveFlag(e);
                    setIsOpen(false);
                  }}
                >
                  <span className="remove-icon">×</span>
                  <span>Remove Flag</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};