import React, { useState, useEffect, useRef } from 'react';
import { GapItem } from '../../types/gapAnalysis';
import { ChartModule } from './modules/ChartModule';
import { NewsModule } from './modules/NewsModule';
import { EarningsModule } from './modules/EarningsModule';
import { InfoModule } from './modules/InfoModule';
import { PerformanceModule } from './modules/PerformanceModule';
import { ScreenerModule } from './modules/ScreenerModule/ScreenerModule';
import { WatchlistsModule } from './modules/WatchlistsModule';
import { SettingsModule } from './modules/SettingsModule/SettingsModule';
import { TradingModule } from './modules/TradingModule/TradingModule';
import { SymbolSearch } from './SymbolSearch';
import { ScreenerResponse } from '../../services/screenerService';
import { Watchlist, watchlistService } from '../../services/watchlistService';
import { assetsService } from '../../services/api';
import { FlagButton } from './components/FlagButton';
import './TradingDashboard.css';

interface TradingDashboardProps {
  symbol?: string;
  name?: string;
  date?: string;
  previousClose?: number;
  gap?: GapItem; // Keep for backward compatibility
  gapIndex?: number;
  totalGaps?: number;
  onClose?: () => void;
  onNavigate?: (direction: 'prev' | 'next') => void;
  onStockSelect?: (symbol: string, name: string, date: string) => void;
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
  splitAdjusted?: boolean;
  isMainView?: boolean;
}

type ModuleType = 'screener' | 'chart' | 'news' | 'earnings' | 'info' | 'performance' | 'watchlists' | 'settings' | 'trading';

export const TradingDashboard: React.FC<TradingDashboardProps> = ({
  symbol: propSymbol,
  name: propName,
  date: propDate,
  previousClose: propPreviousClose,
  gap,
  gapIndex = 0,
  totalGaps = 0,
  onClose,
  onNavigate,
  onStockSelect,
  fontFamily: propFontFamily = 'courier',
  fontSize: propFontSize = 'medium',
  splitAdjusted: propSplitAdjusted = true,
  isMainView = false
}) => {
  const [activeModule, setActiveModule] = useState<ModuleType>(isMainView ? 'screener' : 'chart');
  const [selectedStock, setSelectedStock] = useState<{ symbol: string; name: string; date: string; previousClose?: number; assetInfo?: any } | null>(
    gap ? { symbol: gap.symbol, name: gap.name, date: gap.date, previousClose: gap.previousClose } :
    propSymbol && propName && propDate ? { symbol: propSymbol, name: propName, date: propDate, previousClose: propPreviousClose } : null
  );
  const [screenerResults, setScreenerResults] = useState<ScreenerResponse | null>(null);
  const [sortedScreenerResults, setSortedScreenerResults] = useState<any[]>([]);
  const screenerRef = useRef<{ getResults: () => ScreenerResponse | null; getSortedResults: () => any[]; setSelectedWatchlist: (watchlist: Watchlist | null) => void }>(null);
  const watchlistsRef = useRef<any>(null);
  const [fontFamily, setFontFamily] = useState<'courier' | 'consolas' | 'monaco'>(
    () => (localStorage.getItem('simpleGapModalFontFamily') as 'courier' | 'consolas' | 'monaco') || propFontFamily
  );
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>(
    () => (localStorage.getItem('simpleGapModalFontSize') as 'small' | 'medium' | 'large') || propFontSize
  );
  const [linkedList, setLinkedList] = useState<'screener' | 'watchlist'>('screener');
  const [watchlistEntries, setWatchlistEntries] = useState<any[]>([]);
  const [watchlistKeyboardIndex, setWatchlistKeyboardIndex] = useState(-1);
  const [assetInfo, setAssetInfo] = useState<any>(null);
  const [currentFlag, setCurrentFlag] = useState<string | undefined>();

  // Update linked list when switching to screener or watchlist modules
  useEffect(() => {
    if (activeModule === 'screener') {
      setLinkedList('screener');
    } else if (activeModule === 'watchlists') {
      setLinkedList('watchlist');
    }
  }, [activeModule]);

  // Prioritize selectedStock when user has explicitly selected a new symbol
  const symbol = selectedStock?.symbol || gap?.symbol || propSymbol || '';
  const name = selectedStock?.name || gap?.name || propName || '';
  const date = selectedStock?.date || gap?.date || propDate || '';
  const previousClose = selectedStock?.previousClose || gap?.previousClose || propPreviousClose;

  // Save font settings to localStorage
  useEffect(() => {
    localStorage.setItem('simpleGapModalFontFamily', fontFamily);
  }, [fontFamily]);

  useEffect(() => {
    localStorage.setItem('simpleGapModalFontSize', fontSize);
  }, [fontSize]);

  // Fetch asset information when symbol changes
  useEffect(() => {
    if (symbol) {
      assetsService.getAssetBySymbol(symbol)
        .then(asset => {
          setAssetInfo(asset);
        })
        .catch(error => {
          console.error(`Failed to fetch asset info for ${symbol}:`, error);
          setAssetInfo(null);
        });
    } else {
      setAssetInfo(null);
    }
  }, [symbol]);
  
  // Fetch flag status when symbol or date changes
  useEffect(() => {
    if (symbol && date) {
      watchlistService.getStockFlag(symbol, date)
        .then(flagId => {
          setCurrentFlag(flagId);
        })
        .catch(error => {
          console.error('Error fetching flag status:', error);
          setCurrentFlag(undefined);
        });
    }
  }, [symbol, date]);


  const modules = isMainView ? [
    { key: 'screener', label: 'Screener', shortcut: 's' },
    { key: 'watchlists', label: 'Watchlists', shortcut: 'W' },
    { key: 'chart', label: 'Chart', shortcut: 'C' },
    { key: 'news', label: 'News', shortcut: 'N' },
    { key: 'earnings', label: 'Earnings', shortcut: 'E' },
    { key: 'info', label: 'Info', shortcut: 'I' },
    { key: 'performance', label: 'Performance', shortcut: 'P' },
    { key: 'trading', label: 'Trading', shortcut: 'T' },
    { key: 'settings', label: 'Settings', shortcut: 'S' }
  ] : [
    { key: 'chart', label: 'Chart', shortcut: 'C' },
    { key: 'watchlists', label: 'Watchlists', shortcut: 'W' },
    { key: 'news', label: 'News', shortcut: 'N' },
    { key: 'earnings', label: 'Earnings', shortcut: 'E' },
    { key: 'info', label: 'Info', shortcut: 'I' },
    { key: 'performance', label: 'Performance', shortcut: 'P' },
    { key: 'trading', label: 'Trading', shortcut: 'T' },
    { key: 'settings', label: 'Settings', shortcut: 'S' }
  ];

  const handleStockSelect = (stockSymbol: string, stockName: string, stockDate: string, stockPreviousClose?: number) => {
    setSelectedStock({ symbol: stockSymbol, name: stockName, date: stockDate, previousClose: stockPreviousClose });
    if (onStockSelect) {
      onStockSelect(stockSymbol, stockName, stockDate);
    }
    // Switch to chart view when a stock is selected
    setActiveModule('chart');
  };

  const handleScreenerResults = (results: ScreenerResponse | null) => {
    setScreenerResults(results);
  };

  const handleSortedResults = (sortedResults: any[]) => {
    setSortedScreenerResults(sortedResults);
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          if (linkedList === 'screener' && sortedScreenerResults.length > 0) {
            // Navigate through sorted screener results
            const currentIndex = sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date);
            const newIndex = currentIndex > 0 ? currentIndex - 1 : sortedScreenerResults.length - 1;
            const newStock = sortedScreenerResults[newIndex];
            if (newStock) {
              setSelectedStock({
                symbol: newStock.symbol,
                name: newStock.name,
                date: newStock.date,
                previousClose: newStock.previousClose
              });
              if (onStockSelect) {
                onStockSelect(newStock.symbol, newStock.name, newStock.date);
              }
            }
          } else if (linkedList === 'watchlist' && watchlistEntries.length > 0) {
            // Navigate through watchlist
            const newIndex = watchlistKeyboardIndex <= 0 ? watchlistEntries.length - 1 : watchlistKeyboardIndex - 1;
            setWatchlistKeyboardIndex(newIndex);
            const entry = watchlistEntries[newIndex];
            if (entry) {
              const dateToUse = entry.date || new Date().toISOString().split('T')[0];
              // Just update the selected stock, don't switch to chart
              setSelectedStock({
                symbol: entry.symbol,
                name: entry.symbol, // Name will be updated when data is fetched
                date: dateToUse,
                previousClose: undefined
              });
              if (onStockSelect) {
                onStockSelect(entry.symbol, entry.symbol, dateToUse);
              }
            }
          }
          break;
          
        case 'ArrowDown':
          e.preventDefault();
          if (linkedList === 'screener' && sortedScreenerResults.length > 0) {
            // Navigate through sorted screener results
            const currentIndex = sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date);
            const newIndex = currentIndex < sortedScreenerResults.length - 1 ? currentIndex + 1 : 0;
            const newStock = sortedScreenerResults[newIndex];
            if (newStock) {
              setSelectedStock({
                symbol: newStock.symbol,
                name: newStock.name,
                date: newStock.date,
                previousClose: newStock.previousClose
              });
              if (onStockSelect) {
                onStockSelect(newStock.symbol, newStock.name, newStock.date);
              }
            }
          } else if (linkedList === 'watchlist' && watchlistEntries.length > 0) {
            // Navigate through watchlist
            const newIndex = watchlistKeyboardIndex >= watchlistEntries.length - 1 ? 0 : watchlistKeyboardIndex + 1;
            setWatchlistKeyboardIndex(newIndex);
            const entry = watchlistEntries[newIndex];
            if (entry) {
              const dateToUse = entry.date || new Date().toISOString().split('T')[0];
              // Just update the selected stock, don't switch to chart
              setSelectedStock({
                symbol: entry.symbol,
                name: entry.symbol, // Name will be updated when data is fetched
                date: dateToUse,
                previousClose: undefined
              });
              if (onStockSelect) {
                onStockSelect(entry.symbol, entry.symbol, dateToUse);
              }
            }
          }
          break;
          
        case 'Tab':
          e.preventDefault();
          const modules: ModuleType[] = isMainView 
            ? ['screener', 'watchlists', 'chart', 'news', 'earnings', 'info', 'performance', 'trading', 'settings']
            : ['chart', 'watchlists', 'news', 'earnings', 'info', 'performance', 'trading', 'settings'];
          const currentIndex = modules.indexOf(activeModule);
          if (e.shiftKey) {
            // Go backwards with shift-tab
            const prevIndex = (currentIndex - 1 + modules.length) % modules.length;
            setActiveModule(modules[prevIndex]);
          } else {
            // Go forwards with tab
            const nextIndex = (currentIndex + 1) % modules.length;
            setActiveModule(modules[nextIndex]);
          }
          break;
          
        case 's':
          if (isMainView) {
            setActiveModule('screener');
          } else {
            setActiveModule('settings');
          }
          break;
        case 'c':
          setActiveModule('chart');
          break;
        case 'n':
          setActiveModule('news');
          break;
        case 'e':
          setActiveModule('earnings');
          break;
        case 'i':
          setActiveModule('info');
          break;
        case 'p':
          setActiveModule('performance');
          break;
        case 'w':
          setActiveModule('watchlists');
          break;
        case 't':
          setActiveModule('trading');
          break;
        case 'f':
          e.preventDefault();
          // This shortcut is deprecated - use the flag button in the header
          break;
        case 'Enter':
          e.preventDefault();
          // Navigate to chart when in screener and a stock is selected
          if (linkedList === 'screener' && symbol && sortedScreenerResults.length > 0) {
            const selectedStock = sortedScreenerResults.find(stock => stock.symbol === symbol && stock.date === date);
            if (selectedStock) {
              handleStockSelect(selectedStock.symbol, selectedStock.name, selectedStock.date, selectedStock.previousClose);
            }
          }
          // Navigate to chart when in watchlist and an entry is selected
          else if (linkedList === 'watchlist' && watchlistKeyboardIndex >= 0 && watchlistKeyboardIndex < watchlistEntries.length) {
            const entry = watchlistEntries[watchlistKeyboardIndex];
            if (entry) {
              const dateToUse = entry.date || new Date().toISOString().split('T')[0];
              handleStockSelect(entry.symbol, entry.symbol, dateToUse);
            }
          }
          break;
        case 'Escape':
          if (onClose && !isMainView) onClose();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModule, onClose, isMainView, sortedScreenerResults, symbol, linkedList, watchlistEntries, watchlistKeyboardIndex, handleStockSelect]);

  const renderModuleContent = () => {
    // For non-screener, non-watchlists, non-settings, and non-trading modules, check if we have stock data
    if (activeModule !== 'screener' && activeModule !== 'watchlists' && activeModule !== 'settings' && activeModule !== 'trading' && !symbol) {
      return (
        <div className="simple-module-content no-symbol">
          <SymbolSearch 
            onSymbolSelect={(newSymbol) => {
              // Get today's date in YYYY-MM-DD format
              const today = new Date();
              const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
              
              setSelectedStock({
                symbol: newSymbol,
                name: newSymbol, // Name will be updated when data is fetched
                date: todayStr,
                previousClose: undefined
              });
              
              if (onStockSelect) {
                onStockSelect(newSymbol, newSymbol, todayStr);
              }
            }}
            fontFamily={fontFamily}
            fontSize={fontSize}
          />
        </div>
      );
    }

    switch (activeModule) {
      case 'screener':
        return (
          <div className="simple-module-content screener-module">
            <ScreenerModule 
              fontFamily={fontFamily} 
              fontSize={fontSize}
              onStockSelect={handleStockSelect}
              initialResults={screenerResults}
              onResultsChange={handleScreenerResults}
              onSortedResultsChange={handleSortedResults}
              selectedSymbol={symbol}
              selectedDate={date}
              ref={screenerRef}
            />
          </div>
        );
      case 'chart':
        return (
          <div className="simple-module-content chart-module">
            <ChartModule 
              symbol={symbol}
              date={date}
              previousClose={previousClose}
              fontFamily={fontFamily}
              fontSize={fontSize}
              splitAdjusted={propSplitAdjusted}
              onSymbolChange={(newSymbol) => {
                // If no date is set, use today's date
                const dateToUse = date || (() => {
                  const today = new Date();
                  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                })();
                
                setSelectedStock({
                  symbol: newSymbol,
                  name: newSymbol, // Name will be updated when data is fetched
                  date: dateToUse,
                  previousClose: undefined
                });
                if (onStockSelect) {
                  onStockSelect(newSymbol, newSymbol, dateToUse);
                }
              }}
            />
          </div>
        );
      case 'news':
        return (
          <div className="simple-module-content news-module">
            <NewsModule 
              symbol={symbol}
              date={date}
              fontFamily={fontFamily}
              fontSize={fontSize}
            />
          </div>
        );
      case 'earnings':
        return (
          <div className="simple-module-content earnings-module">
            <EarningsModule 
              symbol={symbol}
              date={date}
              fontFamily={fontFamily}
              fontSize={fontSize}
            />
          </div>
        );
      case 'info':
        return (
          <div className="simple-module-content info-module">
            <InfoModule 
              symbol={symbol}
              fontFamily={fontFamily}
              fontSize={fontSize}
            />
          </div>
        );
      case 'performance':
        return (
          <div className="simple-module-content performance-module">
            <PerformanceModule 
              symbol={symbol}
              endDate={date}
              fontFamily={fontFamily}
              fontSize={fontSize}
            />
          </div>
        );
      case 'watchlists':
        return (
          <div className="simple-module-content watchlists-module">
            <WatchlistsModule 
              ref={watchlistsRef}
              fontFamily={fontFamily}
              fontSize={fontSize}
              selectedSymbol={symbol}
              selectedDate={date}
              keyboardSelectedIndex={watchlistKeyboardIndex}
              onEntriesChange={setWatchlistEntries}
              onKeyboardIndexChange={setWatchlistKeyboardIndex}
              onWatchlistSelect={(watchlist) => {
                // Update screener module if it's mounted
                if (screenerRef.current?.setSelectedWatchlist) {
                  screenerRef.current.setSelectedWatchlist(watchlist);
                }
              }}
              onSymbolSelect={(sym, dt) => {
                if (sym && dt) {
                  setSelectedStock({
                    symbol: sym,
                    name: sym, // Will be updated when we fetch data
                    date: dt,
                    previousClose: undefined
                  });
                  // Switch to chart view when a symbol is selected from watchlist
                  setActiveModule('chart');
                }
              }}
            />
          </div>
        );
      case 'settings':
        return (
          <div className="simple-module-content settings-module">
            <SettingsModule 
              fontFamily={fontFamily}
              fontSize={fontSize}
              onFontFamilyChange={setFontFamily}
              onFontSizeChange={setFontSize}
            />
          </div>
        );
      case 'trading':
        return (
          <div className="simple-module-content trading-module">
            <TradingModule 
              symbol={symbol || undefined}
              fontFamily={fontFamily}
              fontSize={fontSize}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`simple-modal-overlay ${isMainView ? 'main-view' : ''}`} onClick={!isMainView ? onClose : undefined}>
      <div className={`simple-modal-content ${isMainView ? 'main-view' : ''} font-${fontFamily} text-${fontSize}`} onClick={(e) => e.stopPropagation()}>
        {/* Top Controls */}
        <div className="simple-modal-top-controls">
          {!isMainView && (gap || sortedScreenerResults.length > 0) && (
            <>
              <button 
                className="simple-nav-btn" 
                onClick={() => {
                  if (gap && onNavigate) {
                    onNavigate('prev');
                  } else if (sortedScreenerResults.length > 0) {
                    const currentIndex = sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date);
                    const newIndex = currentIndex > 0 ? currentIndex - 1 : sortedScreenerResults.length - 1;
                    const newStock = sortedScreenerResults[newIndex];
                    if (newStock) {
                      setSelectedStock({
                        symbol: newStock.symbol,
                        name: newStock.name,
                        date: newStock.date,
                        previousClose: newStock.previousClose
                      });
                    }
                  }
                }}
                disabled={gap ? gapIndex === 0 : false}
              >
                ▲
              </button>
              <span className="simple-nav-info">
                {gap 
                  ? `${gapIndex + 1} / ${totalGaps}`
                  : sortedScreenerResults.length > 0
                    ? `${sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date) + 1} / ${sortedScreenerResults.length}`
                    : ''}
              </span>
              <button 
                className="simple-nav-btn" 
                onClick={() => {
                  if (gap && onNavigate) {
                    onNavigate('next');
                  } else if (sortedScreenerResults.length > 0) {
                    const currentIndex = sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date);
                    const newIndex = currentIndex < sortedScreenerResults.length - 1 ? currentIndex + 1 : 0;
                    const newStock = sortedScreenerResults[newIndex];
                    if (newStock) {
                      setSelectedStock({
                        symbol: newStock.symbol,
                        name: newStock.name,
                        date: newStock.date,
                        previousClose: newStock.previousClose
                      });
                    }
                  }
                }}
                disabled={gap ? gapIndex === totalGaps - 1 : false}
              >
                ▼
              </button>
            </>
          )}
          {!isMainView && <button className="simple-close-btn" onClick={onClose}>×</button>}
        </div>

        {/* Module Tabs */}
        <div className="simple-module-tabs">
          {modules.map(module => (
            <button
              key={module.key}
              className={`module-tab ${activeModule === module.key ? 'active' : ''}`}
              onClick={() => setActiveModule(module.key as ModuleType)}
              data-initial={module.label.charAt(0)}
            >
              <span className="module-label">
                {module.label}
                {((module.key === 'screener' && linkedList === 'screener') || 
                  (module.key === 'watchlists' && linkedList === 'watchlist')) && (
                  <span className="linked-indicator" title="Arrow keys navigate this list">◀</span>
                )}
              </span>
              <span className="module-shortcut">{module.shortcut}</span>
            </button>
          ))}
        </div>

        {/* Stock Header - Only show for non-screener, non-watchlists, non-settings, and non-trading modules */}
        {activeModule !== 'screener' && activeModule !== 'watchlists' && activeModule !== 'settings' && activeModule !== 'trading' && symbol && name && (
          <div className="simple-modal-header">
            <div 
              className="header-content clickable"
              onClick={() => {
                // Switch to chart module and trigger search
                setActiveModule('chart');
                // Need to trigger search in chart module
                setTimeout(() => {
                  const enterEvent = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    code: 'Enter',
                    bubbles: true
                  });
                  document.dispatchEvent(enterEvent);
                }, 100);
              }}
              title="Click to search symbol (Enter)"
            >
              <h3>
                {symbol}
                {assetInfo && assetInfo.exchange && (
                  <span className="stock-exchange"> ({assetInfo.exchange})</span>
                )}
                {' - '}
                {assetInfo ? assetInfo.name : name}
              </h3>
            </div>
            <div className="header-controls">
              {/* Navigation controls */}
              {((linkedList === 'screener' && sortedScreenerResults.length > 1) || 
                (linkedList === 'watchlist' && watchlistEntries.length > 1)) && (
                <div className="header-navigation">
                  <button 
                    className="header-nav-arrow header-nav-prev"
                    onClick={() => {
                      // Navigate to previous stock
                      if (linkedList === 'screener' && sortedScreenerResults.length > 0) {
                        const currentIndex = sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date);
                        const newIndex = currentIndex > 0 ? currentIndex - 1 : sortedScreenerResults.length - 1;
                        const newStock = sortedScreenerResults[newIndex];
                        if (newStock) {
                          setSelectedStock({
                            symbol: newStock.symbol,
                            name: newStock.name,
                            date: newStock.date,
                            previousClose: newStock.previousClose
                          });
                          if (onStockSelect) {
                            onStockSelect(newStock.symbol, newStock.name, newStock.date);
                          }
                        }
                      } else if (linkedList === 'watchlist' && watchlistEntries.length > 0) {
                        const newIndex = watchlistKeyboardIndex <= 0 ? watchlistEntries.length - 1 : watchlistKeyboardIndex - 1;
                        setWatchlistKeyboardIndex(newIndex);
                        const entry = watchlistEntries[newIndex];
                        if (entry) {
                          const dateToUse = entry.date || new Date().toISOString().split('T')[0];
                          setSelectedStock({
                            symbol: entry.symbol,
                            name: entry.symbol,
                            date: dateToUse,
                            previousClose: undefined
                          });
                          if (onStockSelect) {
                            onStockSelect(entry.symbol, entry.symbol, dateToUse);
                          }
                        }
                      }
                    }}
                    title="Previous stock (↑)"
                  >
                    ◀
                  </button>
                  
                  {/* Flag button */}
                  <FlagButton
                    symbol={symbol}
                    date={date}
                    currentFlagId={currentFlag}
                    onFlagChange={(flagId) => {
                      setCurrentFlag(flagId);
                      // Refresh watchlists if viewing watchlists module
                      // Note: activeModule check removed due to TypeScript narrowing
                      // The watchlist refresh will happen through the watchlist module's own state
                    }}
                    size="medium"
                    className="header-flag-button"
                  />
                  
                  <button 
                    className="header-nav-arrow header-nav-next"
                    onClick={() => {
                      // Navigate to next stock
                      if (linkedList === 'screener' && sortedScreenerResults.length > 0) {
                        const currentIndex = sortedScreenerResults.findIndex(stock => stock.symbol === symbol && stock.date === date);
                        const newIndex = currentIndex < sortedScreenerResults.length - 1 ? currentIndex + 1 : 0;
                        const newStock = sortedScreenerResults[newIndex];
                        if (newStock) {
                          setSelectedStock({
                            symbol: newStock.symbol,
                            name: newStock.name,
                            date: newStock.date,
                            previousClose: newStock.previousClose
                          });
                          if (onStockSelect) {
                            onStockSelect(newStock.symbol, newStock.name, newStock.date);
                          }
                        }
                      } else if (linkedList === 'watchlist' && watchlistEntries.length > 0) {
                        const newIndex = watchlistKeyboardIndex >= watchlistEntries.length - 1 ? 0 : watchlistKeyboardIndex + 1;
                        setWatchlistKeyboardIndex(newIndex);
                        const entry = watchlistEntries[newIndex];
                        if (entry) {
                          const dateToUse = entry.date || new Date().toISOString().split('T')[0];
                          setSelectedStock({
                            symbol: entry.symbol,
                            name: entry.symbol,
                            date: dateToUse,
                            previousClose: undefined
                          });
                          if (onStockSelect) {
                            onStockSelect(entry.symbol, entry.symbol, dateToUse);
                          }
                        }
                      }
                    }}
                    title="Next stock (↓)"
                  >
                    ▶
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Module Content */}
        <div className="simple-modal-body">
          {renderModuleContent()}
        </div>
      </div>
    </div>
  );
};