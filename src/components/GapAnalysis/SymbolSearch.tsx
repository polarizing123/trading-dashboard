import React, { useState, useRef, useEffect } from 'react';
import './SymbolSearch.css';

interface SymbolSearchProps {
  onSymbolSelect: (symbol: string) => void;
  fontFamily: 'courier' | 'consolas' | 'monaco';
  fontSize: 'small' | 'medium' | 'large';
}

export const SymbolSearch: React.FC<SymbolSearchProps> = ({ onSymbolSelect, fontFamily, fontSize }) => {
  const [showSearch, setShowSearch] = useState(false);
  const [searchSymbol, setSearchSymbol] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !showSearch) {
        e.preventDefault();
        setShowSearch(true);
        setSearchSymbol('');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSearch]);

  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchSymbol.trim()) {
      const newSymbol = searchSymbol.trim().toUpperCase();
      onSymbolSelect(newSymbol);
      setShowSearch(false);
      setSearchSymbol('');
    }
  };

  const handleSearchCancel = () => {
    setShowSearch(false);
    setSearchSymbol('');
  };

  return (
    <div className={`symbol-search-container font-${fontFamily} text-${fontSize}`}>
      <div className="no-symbol-message">
        <p>No stock selected</p>
        <p className="symbol-search-hint">Press Enter to search for a symbol</p>
      </div>

      {showSearch && (
        <div className="search-overlay" onClick={handleSearchCancel}>
          <div className="search-box" onClick={(e) => e.stopPropagation()}>
            <button 
              className="search-close-button"
              onClick={handleSearchCancel}
              type="button"
              aria-label="Close search"
            >
              ×
            </button>
            <form onSubmit={handleSearchSubmit}>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Enter symbol..."
                value={searchSymbol}
                onChange={(e) => setSearchSymbol(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    handleSearchCancel();
                  }
                }}
                autoFocus
                className="search-input"
              />
              <button type="submit" className="search-submit-button">
                Search
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};