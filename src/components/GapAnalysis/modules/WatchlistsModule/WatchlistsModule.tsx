import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { watchlistService, Watchlist, WatchlistEntry } from '../../../../services/watchlistService';
import './WatchlistsModule.css';

interface WatchlistsModuleProps {
  fontFamily: 'courier' | 'consolas' | 'monaco';
  fontSize: 'small' | 'medium' | 'large';
  selectedSymbol?: string;
  selectedDate?: string;
  keyboardSelectedIndex?: number;
  onWatchlistSelect?: (watchlist: Watchlist | null) => void;
  onSymbolSelect?: (symbol: string, date?: string) => void;
  onEntriesChange?: (entries: WatchlistEntry[]) => void;
  onKeyboardIndexChange?: (index: number) => void;
}

export const WatchlistsModule = forwardRef<any, WatchlistsModuleProps>((
  { fontFamily, fontSize, selectedSymbol, selectedDate, keyboardSelectedIndex: externalKeyboardIndex, onWatchlistSelect, onSymbolSelect, onEntriesChange, onKeyboardIndexChange },
  ref
) => {
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [selectedWatchlist, setSelectedWatchlist] = useState<Watchlist | null>(null);
  const [quickAddValue, setQuickAddValue] = useState('');
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<{ symbol: string; date?: string; field?: 'symbol' | 'date' | 'notes' | 'tags' } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewWatchlistForm, setShowNewWatchlistForm] = useState(false);
  const [newWatchlistName, setNewWatchlistName] = useState('');
  const [newWatchlistType, setNewWatchlistType] = useState<'regular' | 'dated'>('regular');
  const [showWatchlistSelector, setShowWatchlistSelector] = useState(false);
  const [watchlistSearchQuery, setWatchlistSearchQuery] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingWatchlist, setEditingWatchlist] = useState<Watchlist | null>(null);
  const [sortColumn, setSortColumn] = useState<string>(() => {
    return localStorage.getItem('watchlistSortColumn') || 'symbol';
  });
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(() => {
    return (localStorage.getItem('watchlistSortDirection') as 'asc' | 'desc') || 'asc';
  });
  const keyboardSelectedIndex = externalKeyboardIndex ?? -1;

  const quickAddInputRef = useRef<HTMLInputElement>(null);
  const nameEditInputRef = useRef<HTMLInputElement>(null);
  const watchlistSearchRef = useRef<HTMLInputElement>(null);

  // Initialize and load watchlists
  useEffect(() => {
    loadWatchlists();
  }, []);

  const loadWatchlists = async () => {
    try {
      setLoading(true);
      await watchlistService.init();
      const lists = await watchlistService.getAllWatchlists();
      setWatchlists(lists);
      
      // Try to restore previously selected watchlist from localStorage
      const savedWatchlistId = localStorage.getItem('selectedWatchlistId');
      
      // If we have a selected watchlist, find it in the new list to get updated entries
      if (selectedWatchlist) {
        const updatedWatchlist = lists.find(wl => wl.id === selectedWatchlist.id);
        if (updatedWatchlist) {
          setSelectedWatchlist(updatedWatchlist);
          onWatchlistSelect?.(updatedWatchlist);
        } else {
          // Selected watchlist was deleted, select first one
          setSelectedWatchlist(lists[0] || null);
          onWatchlistSelect?.(lists[0] || null);
          if (lists[0]) {
            localStorage.setItem('selectedWatchlistId', lists[0].id);
          }
        }
      } else if (savedWatchlistId) {
        // Try to restore from localStorage
        const savedWatchlist = lists.find(wl => wl.id === savedWatchlistId);
        if (savedWatchlist) {
          setSelectedWatchlist(savedWatchlist);
          onWatchlistSelect?.(savedWatchlist);
        } else if (lists.length > 0) {
          // Saved watchlist not found, select first one
          setSelectedWatchlist(lists[0]);
          onWatchlistSelect?.(lists[0]);
          localStorage.setItem('selectedWatchlistId', lists[0].id);
        }
      } else if (lists.length > 0) {
        // No watchlist selected or saved, select first one
        setSelectedWatchlist(lists[0]);
        onWatchlistSelect?.(lists[0]);
        localStorage.setItem('selectedWatchlistId', lists[0].id);
      }
    } catch (error) {
      console.error('Error loading watchlists:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWatchlist = async () => {
    if (!newWatchlistName.trim()) return;

    try {
      const watchlist = await watchlistService.createWatchlist(
        newWatchlistName.trim(),
        newWatchlistType
      );
      await loadWatchlists();
      setSelectedWatchlist(watchlist);
      onWatchlistSelect?.(watchlist);
      localStorage.setItem('selectedWatchlistId', watchlist.id);
      setShowNewWatchlistForm(false);
      setNewWatchlistName('');
      setNewWatchlistType('regular');
    } catch (error) {
      console.error('Error creating watchlist:', error);
    }
  };

  const handleDeleteWatchlist = async (id: string) => {
    if (!window.confirm('Delete this watchlist?')) return;

    try {
      await watchlistService.deleteWatchlist(id);
      await loadWatchlists();
      
      if (selectedWatchlist?.id === id) {
        const lists = await watchlistService.getAllWatchlists();
        setSelectedWatchlist(lists[0] || null);
        onWatchlistSelect?.(lists[0] || null);
      }
    } catch (error) {
      console.error('Error deleting watchlist:', error);
    }
  };

  const handleRenameWatchlist = async (watchlist: Watchlist, newName: string) => {
    if (!newName.trim() || newName === watchlist.name) {
      setEditingName(null);
      return;
    }

    try {
      watchlist.name = newName.trim();
      await watchlistService.updateWatchlist(watchlist);
      await loadWatchlists();
      setEditingName(null);
    } catch (error) {
      console.error('Error renaming watchlist:', error);
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWatchlist || !quickAddValue.trim()) return;

    const entry = watchlistService.parseQuickAdd(quickAddValue, selectedWatchlist.type);
    if (!entry) return;

    try {
      await watchlistService.addEntry(selectedWatchlist.id, entry);
      await loadWatchlists();
      setQuickAddValue('');
      // Keep focus on the input after adding
      setTimeout(() => {
        quickAddInputRef.current?.focus();
      }, 0);
    } catch (error) {
      console.error('Error adding entry:', error);
    }
  };

  const handleRemoveEntry = async (symbol: string, date?: string) => {
    if (!selectedWatchlist) return;

    try {
      await watchlistService.removeEntry(selectedWatchlist.id, symbol, date);
      await loadWatchlists();
    } catch (error) {
      console.error('Error removing entry:', error);
    }
  };

  const handleUpdateEntry = async (
    symbol: string, 
    date: string | undefined,
    updates: Partial<WatchlistEntry>
  ) => {
    if (!selectedWatchlist) return;

    try {
      await watchlistService.updateEntry(selectedWatchlist.id, symbol, date, updates);
      await loadWatchlists();
      setEditingEntry(null);
    } catch (error) {
      console.error('Error updating entry:', error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setEditingName(null);
      setEditingEntry(null);
      setShowNewWatchlistForm(false);
    }
  };

  const handleSort = (column: string) => {
    let newDirection: 'asc' | 'desc';
    if (sortColumn === column) {
      newDirection = sortDirection === 'asc' ? 'desc' : 'asc';
      setSortDirection(newDirection);
    } else {
      setSortColumn(column);
      newDirection = 'asc';
      setSortDirection(newDirection);
    }
    // Persist sort settings
    localStorage.setItem('watchlistSortColumn', column);
    localStorage.setItem('watchlistSortDirection', newDirection);
  };

  const getSortIcon = (column: string) => {
    if (sortColumn !== column) return '';
    return sortDirection === 'asc' ? ' ↑' : ' ↓';
  };

  // Filter watchlists based on search query
  const filteredWatchlists = React.useMemo(() => {
    if (!watchlistSearchQuery.trim()) return watchlists;
    
    const query = watchlistSearchQuery.toLowerCase();
    return watchlists.filter(wl => 
      wl.name.toLowerCase().includes(query) ||
      wl.entries.some(entry => 
        entry.symbol.toLowerCase().includes(query) ||
        entry.tags?.some(tag => tag.toLowerCase().includes(query))
      )
    );
  }, [watchlists, watchlistSearchQuery]);

  // Sort entries based on current sort settings
  const sortedEntries = React.useMemo(() => {
    if (!selectedWatchlist || !selectedWatchlist.entries) return [];
    
    return [...selectedWatchlist.entries].sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortColumn) {
        case 'symbol':
          aValue = a.symbol;
          bValue = b.symbol;
          break;
        case 'date':
          aValue = a.date || '';
          bValue = b.date || '';
          break;
        case 'rating':
          aValue = a.rating || 0;
          bValue = b.rating || 0;
          break;
        case 'notes':
          aValue = a.notes || '';
          bValue = b.notes || '';
          break;
        case 'tags':
          aValue = (a.tags || []).join(',');
          bValue = (b.tags || []).join(',');
          break;
        default:
          return 0;
      }

      if (aValue < bValue) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }, [selectedWatchlist, sortColumn, sortDirection]);

  // Notify parent when sorted entries change
  useEffect(() => {
    onEntriesChange?.(sortedEntries);
  }, [sortedEntries, onEntriesChange]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (!sortedEntries.length) return;

      switch (e.key) {
        case 'Enter':
          e.preventDefault();
          if (keyboardSelectedIndex >= 0 && keyboardSelectedIndex < sortedEntries.length) {
            const entry = sortedEntries[keyboardSelectedIndex];
            const dateToUse = entry.date || new Date().toISOString().split('T')[0];
            onSymbolSelect?.(entry.symbol, dateToUse);
          }
          break;
        case '/':
          e.preventDefault();
          setShowWatchlistSelector(true);
          setTimeout(() => {
            watchlistSearchRef.current?.focus();
          }, 100);
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sortedEntries, keyboardSelectedIndex, onSymbolSelect]);

  // Update keyboard selected index when selected symbol changes
  useEffect(() => {
    if (selectedSymbol && sortedEntries.length > 0) {
      const index = sortedEntries.findIndex(entry => 
        entry.symbol === selectedSymbol && 
        (entry.date === selectedDate || 
         (!entry.date && selectedDate === new Date().toISOString().split('T')[0]))
      );
      if (index !== -1) {
        onKeyboardIndexChange?.(index);
      }
    }
  }, [selectedSymbol, selectedDate, sortedEntries, onKeyboardIndexChange]);

  // Auto-focus the quick add input when watchlist changes
  useEffect(() => {
    if (selectedWatchlist && !showWatchlistSelector && !showEditModal && !showNewWatchlistForm) {
      setTimeout(() => {
        quickAddInputRef.current?.focus();
      }, 100);
    }
  }, [selectedWatchlist, showWatchlistSelector, showEditModal, showNewWatchlistForm]);

  useImperativeHandle(ref, () => ({
    getSelectedWatchlist: () => selectedWatchlist,
    refresh: loadWatchlists
  }));

  if (loading) {
    return (
      <div className={`watchlists-module font-${fontFamily} text-${fontSize}`}>
        <div className="module-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">
            Loading watchlists
            <span className="loading-dots"></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`watchlists-module font-${fontFamily} text-${fontSize}`} onKeyDown={handleKeyDown}>
      <div className="watchlists-header">
        <div className="watchlist-selector-container">
          <button 
            className="watchlist-selector-button"
            onClick={() => setShowWatchlistSelector(!showWatchlistSelector)}
          >
            <span className="selector-label">Watchlist:</span>
            <span className="selector-value">
              {selectedWatchlist ? (
                <>
                  {selectedWatchlist.name}
                  <span className="selector-type">{selectedWatchlist.type === 'dated' ? '📅' : '📋'}</span>
                  <span className="selector-count">({selectedWatchlist.entries.length})</span>
                </>
              ) : (
                'Select a watchlist'
              )}
            </span>
            <span className="selector-arrow">{showWatchlistSelector ? '▲' : '▼'}</span>
          </button>
          
          {selectedWatchlist && (
            <button
              className="edit-watchlist-btn"
              onClick={() => {
                setEditingWatchlist(selectedWatchlist);
                setShowEditModal(true);
              }}
              title="Edit watchlist details"
            >
              ✏️
            </button>
          )}
        </div>
        
        {showWatchlistSelector && (
          <div className="watchlist-dropdown-overlay" onClick={() => setShowWatchlistSelector(false)}>
            <div className="watchlist-dropdown" onClick={(e) => e.stopPropagation()}>
              <div className="dropdown-search">
                <input
                  ref={watchlistSearchRef}
                  type="text"
                  placeholder="Search watchlists..."
                  value={watchlistSearchQuery}
                  onChange={(e) => setWatchlistSearchQuery(e.target.value)}
                  autoFocus
                />
              </div>
              
              <div className="dropdown-list">
                {filteredWatchlists.map(wl => (
                  <div
                    key={wl.id}
                    className={`dropdown-item ${selectedWatchlist?.id === wl.id ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedWatchlist(wl);
                      onWatchlistSelect?.(wl);
                      localStorage.setItem('selectedWatchlistId', wl.id);
                      setShowWatchlistSelector(false);
                      setWatchlistSearchQuery('');
                    }}
                  >
                    <div className="dropdown-item-main">
                      <span className="dropdown-item-name">{wl.name}</span>
                      <span className="dropdown-item-type">{wl.type === 'dated' ? '📅' : '📋'}</span>
                    </div>
                    <div className="dropdown-item-meta">
                      <span className="dropdown-item-count">{wl.entries.length} items</span>
                      {wl.entries.length > 0 && (
                        <span className="dropdown-item-preview">
                          {wl.entries.slice(0, 3).map(e => e.symbol).join(', ')}
                          {wl.entries.length > 3 && '...'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="dropdown-footer">
                <button
                  className="create-watchlist-btn"
                  onClick={() => {
                    setShowWatchlistSelector(false);
                    setShowNewWatchlistForm(true);
                    setNewWatchlistName(`Watchlist ${watchlists.length + 1}`);
                    setWatchlistSearchQuery('');
                  }}
                >
                  + Create New Watchlist
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {selectedWatchlist && (
        <>
          <div className="watchlist-content">
            <div className="watchlist-table-wrapper">
              <div className="watchlist-table-container">
                <table className="watchlist-table">
                  <thead>
                    <tr>
                        <th onClick={() => handleSort('symbol')} className="sortable">
                          Symbol{getSortIcon('symbol')}
                        </th>
                        {selectedWatchlist.type === 'dated' && (
                          <th onClick={() => handleSort('date')} className="sortable">
                            Date{getSortIcon('date')}
                          </th>
                        )}
                        <th onClick={() => handleSort('rating')} className="sortable">
                          Rating{getSortIcon('rating')}
                        </th>
                        <th onClick={() => handleSort('notes')} className="sortable">
                          Notes{getSortIcon('notes')}
                        </th>
                        <th onClick={() => handleSort('tags')} className="sortable">
                          Tags{getSortIcon('tags')}
                        </th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Inline Add Row */}
                      <tr className="add-symbol-row">
                        <td colSpan={selectedWatchlist.type === 'dated' ? 6 : 5}>
                          <form onSubmit={handleQuickAdd} className="inline-add-form">
                            <input
                              ref={quickAddInputRef}
                              type="text"
                              placeholder={
                                selectedWatchlist.type === 'dated'
                                  ? "Add symbol: AAPL 2025-01-15 or use format below"
                                  : "Add symbol: AAPL or press Enter"
                              }
                              value={quickAddValue}
                              onChange={(e) => setQuickAddValue(e.target.value)}
                              className="inline-add-input"
                            />
                            <button type="submit" className="inline-add-btn">+</button>
                          </form>
                          <div className="inline-add-help">
                            {selectedWatchlist.type === 'dated' 
                              ? "Format: SYMBOL DATE [notes] *rating #tag1 #tag2"
                              : "Format: SYMBOL [notes] *rating #tag1 #tag2"
                            }
                          </div>
                        </td>
                      </tr>
                      
                      {sortedEntries.length === 0 ? (
                        <tr>
                          <td colSpan={selectedWatchlist.type === 'dated' ? 6 : 5} className="empty-message">
                            <div className="empty-watchlist">
                              <p>No symbols in this watchlist yet</p>
                              <p className="empty-hint">
                                {selectedWatchlist.type === 'dated'
                                  ? "Try: TSLA 2025-01-20 Q4 earnings #earnings"
                                  : "Try: NVDA AI leader #tech #growth"
                                }
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        sortedEntries.map((entry, index) => {
                    const isEditing = editingEntry?.symbol === entry.symbol && 
                                    editingEntry?.date === entry.date;
                    
                    // Check if this row should be highlighted
                    const isSelected = entry.symbol === selectedSymbol && 
                                     (entry.date === selectedDate || 
                                      (!entry.date && selectedDate === new Date().toISOString().split('T')[0]));
                    
                    // Check if this row is keyboard selected
                    const isKeyboardSelected = index === keyboardSelectedIndex;
                    
                    return (
                      <tr
                        key={`${entry.symbol}-${entry.date || ''}`}
                        onClick={() => {
                          // For regular watchlists without dates, use today's date
                          const dateToUse = entry.date || new Date().toISOString().split('T')[0];
                          onSymbolSelect?.(entry.symbol, dateToUse);
                          onKeyboardIndexChange?.(index);
                        }}
                        className={`clickable-row ${isSelected || isKeyboardSelected ? 'selected-row' : ''}`}
                      >
                        <td className="symbol-cell">
                          {isEditing && editingEntry?.field === 'symbol' ? (
                            <input
                              type="text"
                              defaultValue={entry.symbol}
                              onClick={(e) => e.stopPropagation()}
                              onBlur={(e) => {
                                const newSymbol = e.target.value.toUpperCase().trim();
                                if (newSymbol && newSymbol !== entry.symbol) {
                                  // Remove old entry and add new one with updated symbol
                                  handleRemoveEntry(entry.symbol, entry.date);
                                  watchlistService.addEntry(selectedWatchlist.id, {
                                    ...entry,
                                    symbol: newSymbol
                                  }).then(() => loadWatchlists());
                                }
                                setEditingEntry(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                } else if (e.key === 'Escape') {
                                  setEditingEntry(null);
                                }
                                e.stopPropagation();
                              }}
                              autoFocus
                            />
                          ) : (
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEntry({ symbol: entry.symbol, date: entry.date, field: 'symbol' });
                              }}
                              className="editable"
                            >
                              {entry.symbol}
                            </span>
                          )}
                        </td>
                        {selectedWatchlist.type === 'dated' && (
                          <td className="date-cell">
                            {isEditing && editingEntry?.field === 'date' ? (
                              <input
                                type="date"
                                defaultValue={entry.date}
                                onClick={(e) => e.stopPropagation()}
                                onBlur={(e) => {
                                  const newDate = e.target.value;
                                  if (newDate && newDate !== entry.date) {
                                    // Remove old entry and add new one with updated date
                                    handleRemoveEntry(entry.symbol, entry.date);
                                    watchlistService.addEntry(selectedWatchlist.id, {
                                      ...entry,
                                      date: newDate
                                    }).then(() => loadWatchlists());
                                  }
                                  setEditingEntry(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  } else if (e.key === 'Escape') {
                                    setEditingEntry(null);
                                  }
                                  e.stopPropagation();
                                }}
                                autoFocus
                              />
                            ) : (
                              <span
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingEntry({ symbol: entry.symbol, date: entry.date, field: 'date' });
                                }}
                                className="editable"
                              >
                                {entry.date}
                              </span>
                            )}
                          </td>
                        )}
                        <td className="rating-cell">
                          <div 
                            className="rating-container"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span
                                key={star}
                                className={`star ${entry.rating && entry.rating >= star ? 'filled' : ''}`}
                                onClick={() => {
                                  const newRating = entry.rating === star ? 0 : star;
                                  handleUpdateEntry(entry.symbol, entry.date, { rating: newRating || undefined });
                                }}
                              >
                                ★
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="notes-cell">
                          {isEditing && editingEntry?.field === 'notes' ? (
                            <input
                              type="text"
                              defaultValue={entry.notes || ''}
                              onClick={(e) => e.stopPropagation()}
                              onBlur={(e) => handleUpdateEntry(entry.symbol, entry.date, { notes: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleUpdateEntry(entry.symbol, entry.date, { notes: e.currentTarget.value });
                                }
                                e.stopPropagation();
                              }}
                              autoFocus
                            />
                          ) : (
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEntry({ symbol: entry.symbol, date: entry.date, field: 'notes' });
                              }}
                              className="editable"
                            >
                              {entry.notes || <span className="placeholder">Click to add notes</span>}
                            </span>
                          )}
                        </td>
                        <td className="tags-cell">
                          {isEditing && editingEntry?.field === 'tags' ? (
                            <input
                              type="text"
                              defaultValue={entry.tags?.map(tag => `#${tag}`).join(' ') || ''}
                              placeholder="Add tags: #tag1 #tag2"
                              onClick={(e) => e.stopPropagation()}
                              onBlur={(e) => {
                                const value = e.target.value.trim();
                                const tags = value ? 
                                  value.split(/\s+/)
                                    .filter(t => t.startsWith('#'))
                                    .map(t => t.substring(1))
                                    .filter(t => t.length > 0) 
                                  : [];
                                handleUpdateEntry(entry.symbol, entry.date, { tags: tags.length > 0 ? tags : undefined });
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                } else if (e.key === 'Escape') {
                                  setEditingEntry(null);
                                }
                                e.stopPropagation();
                              }}
                              autoFocus
                            />
                          ) : (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEntry({ symbol: entry.symbol, date: entry.date, field: 'tags' });
                              }}
                              className="editable"
                            >
                              {entry.tags && entry.tags.length > 0 ? (
                                entry.tags.map(tag => (
                                  <span key={tag} className="tag">#{tag}</span>
                                ))
                              ) : (
                                <span className="placeholder">Click to add tags</span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="actions-cell">
                          <button
                            className="remove-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveEntry(entry.symbol, entry.date);
                            }}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                      })
                    )}
                    </tbody>
                  </table>
                </div>
              </div>
          </div>
        </>
      )}

      {/* New Watchlist Form Modal */}
      {showNewWatchlistForm && (
        <div className="modal-overlay" onClick={() => {
          setShowNewWatchlistForm(false);
          setNewWatchlistName('');
        }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Create New Watchlist</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleCreateWatchlist();
            }}>
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  placeholder="e.g., AI Stocks, Q1 Earnings, Breakouts"
                  value={newWatchlistName}
                  onChange={(e) => setNewWatchlistName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label>Type</label>
                <select
                  value={newWatchlistType}
                  onChange={(e) => setNewWatchlistType(e.target.value as 'regular' | 'dated')}
                >
                  <option value="regular">Regular (symbols only)</option>
                  <option value="dated">Dated (symbols with dates)</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="submit" className="primary-btn">Create</button>
                <button type="button" onClick={() => {
                  setShowNewWatchlistForm(false);
                  setNewWatchlistName('');
                }}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Watchlist Modal */}
      {showEditModal && editingWatchlist && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Watchlist</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (editingWatchlist) {
                handleRenameWatchlist(editingWatchlist, editingWatchlist.name);
                setShowEditModal(false);
              }
            }}>
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={editingWatchlist.name}
                  onChange={(e) => setEditingWatchlist({
                    ...editingWatchlist,
                    name: e.target.value
                  })}
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label>Type</label>
                <div className="form-info">
                  {editingWatchlist.type === 'dated' ? '📅 Dated' : '📋 Regular'}
                  <span className="form-hint">Type cannot be changed after creation</span>
                </div>
              </div>
              <div className="form-group">
                <label>Statistics</label>
                <div className="watchlist-stats">
                  <div className="stat">
                    <span className="stat-label">Total Symbols:</span>
                    <span className="stat-value">{editingWatchlist.entries.length}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Created:</span>
                    <span className="stat-value">{new Date(editingWatchlist.id).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="modal-actions">
                <button type="submit" className="primary-btn">Save</button>
                <button 
                  type="button" 
                  className="danger-btn"
                  onClick={() => {
                    handleDeleteWatchlist(editingWatchlist.id);
                    setShowEditModal(false);
                  }}
                >
                  Delete Watchlist
                </button>
                <button type="button" onClick={() => setShowEditModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
});

WatchlistsModule.displayName = 'WatchlistsModule';