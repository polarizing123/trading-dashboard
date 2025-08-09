import React, { useState, useEffect, forwardRef, useImperativeHandle, useRef } from 'react';
import { tradingService, CalculateSharesResponse, PositionStatus } from '../../../../services/tradingService';
import { MaxLossSlider } from './MaxLossSlider';
import './TradingModule.css';

interface TradingModuleProps {
  symbol?: string;
  fontFamily: string;
  fontSize: string;
}

interface TradingEntry {
  id: string;
  symbol: string;
  stopStrategy: 'LOD' | 'PM_LOD';
  maxLossAmount: string;
  calculation?: CalculateSharesResponse;
  positionStatus?: PositionStatus;
  error?: string;
  loading?: boolean;
  closeLoading?: boolean;
  closePercentage?: string;
}

export interface TradingModuleHandle {
  refreshPosition: () => void;
}

export const TradingModule = forwardRef<TradingModuleHandle, TradingModuleProps>(({ 
  symbol: initialSymbol, 
  fontFamily, 
  fontSize 
}, ref) => {
  const [entries, setEntries] = useState<TradingEntry[]>([]);
  const [defaultMaxLoss, setDefaultMaxLoss] = useState<string>('100');
  const [defaultStopStrategy, setDefaultStopStrategy] = useState<'LOD' | 'PM_LOD'>('LOD');
  const [maxPositionValue, setMaxPositionValue] = useState<string>('');
  const [maxShareCount, setMaxShareCount] = useState<string>('');
  const [newSymbol, setNewSymbol] = useState<string>('');
  const [orderSuccess, setOrderSuccess] = useState<{[key: string]: string}>({});
  const [closeSuccess, setCloseSuccess] = useState<{[key: string]: string}>({});
  const inputRef = useRef<HTMLInputElement>(null);

  // Load saved settings
  useEffect(() => {
    const savedMaxLoss = localStorage.getItem('tradingDefaultMaxLoss');
    const savedStrategy = localStorage.getItem('tradingStopStrategy');
    const savedMaxValue = localStorage.getItem('tradingMaxPositionValue');
    const savedMaxShares = localStorage.getItem('tradingMaxShareCount');
    
    if (savedMaxLoss) setDefaultMaxLoss(savedMaxLoss);
    if (savedStrategy === 'LOD' || savedStrategy === 'PM_LOD') {
      setDefaultStopStrategy(savedStrategy);
    }
    if (savedMaxValue) setMaxPositionValue(savedMaxValue);
    if (savedMaxShares) setMaxShareCount(savedMaxShares);
  }, []);

  // Save settings when they change
  useEffect(() => {
    localStorage.setItem('tradingDefaultMaxLoss', defaultMaxLoss);
    localStorage.setItem('tradingStopStrategy', defaultStopStrategy);
    localStorage.setItem('tradingMaxPositionValue', maxPositionValue);
    localStorage.setItem('tradingMaxShareCount', maxShareCount);
  }, [defaultMaxLoss, defaultStopStrategy, maxPositionValue, maxShareCount]);

  // Add initial symbol if provided
  useEffect(() => {
    if (initialSymbol && !entries.find(e => e.symbol === initialSymbol)) {
      addEntry(initialSymbol);
    }
  }, [initialSymbol]);

  const addEntry = (symbol: string) => {
    const upperSymbol = symbol.trim().toUpperCase();
    if (!upperSymbol) return;
    
    // Check if already exists
    if (entries.find(e => e.symbol === upperSymbol)) {
      return;
    }

    const newEntry: TradingEntry = {
      id: Date.now().toString(),
      symbol: upperSymbol,
      stopStrategy: defaultStopStrategy,
      maxLossAmount: defaultMaxLoss
    };

    setEntries([...entries, newEntry]);
    setNewSymbol('');
    
    // Fetch position status
    refreshPositionForEntry(newEntry.id, upperSymbol);
  };

  const removeEntry = (id: string) => {
    setEntries(entries.filter(e => e.id !== id));
    // Clean up success messages
    const newOrderSuccess = { ...orderSuccess };
    const newCloseSuccess = { ...closeSuccess };
    const entry = entries.find(e => e.id === id);
    if (entry) {
      delete newOrderSuccess[entry.symbol];
      delete newCloseSuccess[entry.symbol];
      setOrderSuccess(newOrderSuccess);
      setCloseSuccess(newCloseSuccess);
    }
  };

  const updateEntryStrategy = (id: string, strategy: 'LOD' | 'PM_LOD') => {
    setEntries(entries.map(e => 
      e.id === id ? { ...e, stopStrategy: strategy, calculation: undefined } : e
    ));
  };

  const updateEntryMaxLoss = (id: string, maxLoss: string) => {
    setEntries(entries.map(e => 
      e.id === id ? { ...e, maxLossAmount: maxLoss, calculation: undefined } : e
    ));
  };

  const refreshPositionForEntry = async (id: string, symbol: string) => {
    try {
      const status = await tradingService.getPositionStatus(symbol);
      setEntries(prev => prev.map(e => 
        e.id === id ? { ...e, positionStatus: status } : e
      ));
    } catch (err: any) {
      console.error('Error fetching position status:', err);
    }
  };

  const calculateForEntry = async (id: string, autoBuy: boolean = false) => {
    const entry = entries.find(e => e.id === id);
    if (!entry || !entry.maxLossAmount || parseFloat(entry.maxLossAmount) <= 0) return;

    setEntries(prev => prev.map(e => 
      e.id === id ? { ...e, loading: true, error: undefined } : e
    ));

    try {
      const result = await tradingService.calculateShares({
        symbol: entry.symbol,
        maxLossAmount: parseFloat(entry.maxLossAmount),
        stopStrategy: entry.stopStrategy
      });
      
      setEntries(prev => prev.map(e => 
        e.id === id ? { ...e, calculation: result, loading: false } : e
      ));

      // Auto-buy if requested and has sufficient funds
      if (autoBuy && result.hasSufficientFunds) {
        // Check safeguards
        const exceedsLimits = checkSafeguards(result);
        if (!exceedsLimits) {
          // Small delay to show calculation briefly
          setTimeout(() => {
            placeOrderForEntry(id);
          }, 500);
        }
      }
    } catch (err: any) {
      setEntries(prev => prev.map(e => 
        e.id === id ? { 
          ...e, 
          error: err.response?.data?.error || 'Failed to calculate', 
          loading: false,
          calculation: undefined 
        } : e
      ));
    }
  };

  const checkSafeguards = (calculation: CalculateSharesResponse): string | null => {
    if (maxPositionValue && parseFloat(maxPositionValue) > 0) {
      if (calculation.positionValue > parseFloat(maxPositionValue)) {
        return `Position value ($${calculation.positionValue.toFixed(2)}) exceeds max limit ($${maxPositionValue})`;
      }
    }
    if (maxShareCount && parseFloat(maxShareCount) > 0) {
      if (calculation.shares > parseFloat(maxShareCount)) {
        return `Share count (${calculation.shares}) exceeds max limit (${maxShareCount})`;
      }
    }
    return null;
  };

  const placeOrderForEntry = async (id: string) => {
    const entry = entries.find(e => e.id === id);
    if (!entry?.calculation || !entry.calculation.hasSufficientFunds) return;

    // Check safeguards
    const safeguardError = checkSafeguards(entry.calculation);
    if (safeguardError) {
      setEntries(prev => prev.map(e => 
        e.id === id ? { ...e, error: safeguardError } : e
      ));
      return;
    }

    setEntries(prev => prev.map(e => 
      e.id === id ? { ...e, loading: true, error: undefined } : e
    ));

    try {
      const result = await tradingService.placeOrder({
        symbol: entry.calculation.symbol,
        quantity: entry.calculation.shares,
        stopPrice: entry.calculation.stopPrice
      });

      if (result.success) {
        setOrderSuccess(prev => ({
          ...prev,
          [entry.symbol]: `Order placed! ID: ${result.order.id}`
        }));
        
        // Clear calculation and refresh position after a delay
        setEntries(prev => prev.map(e => 
          e.id === id ? { ...e, calculation: undefined, loading: false } : e
        ));
        
        setTimeout(() => {
          refreshPositionForEntry(id, entry.symbol);
        }, 2000);
      }
    } catch (err: any) {
      setEntries(prev => prev.map(e => 
        e.id === id ? { 
          ...e, 
          error: err.response?.data?.error || 'Failed to place order', 
          loading: false 
        } : e
      ));
    }
  };

  const closePositionForEntry = async (id: string, percentage: number) => {
    const entry = entries.find(e => e.id === id);
    if (!entry || !entry.positionStatus?.hasPosition) return;

    setEntries(prev => prev.map(e => 
      e.id === id ? { ...e, closeLoading: true, error: undefined } : e
    ));

    try {
      const result = await tradingService.closePosition({
        symbol: entry.symbol,
        percentage
      });

      if (result.success) {
        setCloseSuccess(prev => ({
          ...prev,
          [entry.symbol]: `Closed ${result.closedQty} shares (${result.closedPercentage}%)`
        }));
        
        // Clear percentage and refresh position after a delay
        setEntries(prev => prev.map(e => 
          e.id === id ? { ...e, closeLoading: false, closePercentage: undefined } : e
        ));
        
        setTimeout(() => {
          refreshPositionForEntry(id, entry.symbol);
          // Clear success message after 5 seconds
          setTimeout(() => {
            setCloseSuccess(prev => {
              const newSuccess = { ...prev };
              delete newSuccess[entry.symbol];
              return newSuccess;
            });
          }, 5000);
        }, 1000);
      }
    } catch (err: any) {
      setEntries(prev => prev.map(e => 
        e.id === id ? { 
          ...e, 
          error: err.response?.data?.error || 'Failed to close position', 
          closeLoading: false 
        } : e
      ));
    }
  };

  const updateClosePercentage = (id: string, percentage: string) => {
    setEntries(entries.map(e => 
      e.id === id ? { ...e, closePercentage: percentage } : e
    ));
  };

  const refreshAllPositions = () => {
    entries.forEach(entry => {
      refreshPositionForEntry(entry.id, entry.symbol);
    });
  };

  useImperativeHandle(ref, () => ({
    refreshPosition: refreshAllPositions
  }));

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('en-US').format(value);
  };

  return (
    <div className="trading-module" style={{ fontFamily, fontSize }}>
      {/* Header with global settings */}
      <div className="trading-header">
        <div className="global-settings">
          <div className="setting-group">
            <label>Default Max Loss</label>
            <MaxLossSlider 
              value={defaultMaxLoss}
              onChange={setDefaultMaxLoss}
            />
          </div>
          <div className="setting-group">
            <label>Default Stop</label>
            <select 
              className="strategy-select"
              value={defaultStopStrategy}
              onChange={(e) => setDefaultStopStrategy(e.target.value as 'LOD' | 'PM_LOD')}
            >
              <option value="LOD">LOD</option>
              <option value="PM_LOD">PM LOD</option>
            </select>
          </div>
          <div className="setting-group">
            <label>Max $ Value</label>
            <input
              type="number"
              className="max-value-input"
              value={maxPositionValue}
              onChange={(e) => setMaxPositionValue(e.target.value)}
              placeholder="No limit"
              min="0"
              step="1000"
            />
          </div>
          <div className="setting-group">
            <label>Max Shares</label>
            <input
              type="number"
              className="max-shares-input"
              value={maxShareCount}
              onChange={(e) => setMaxShareCount(e.target.value)}
              placeholder="No limit"
              min="0"
              step="100"
            />
          </div>
          <div className="add-symbol-group">
            <input
              ref={inputRef}
              type="text"
              className="symbol-input"
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && addEntry(newSymbol)}
              placeholder="Add Symbol"
            />
            <button 
              className="add-button"
              onClick={() => addEntry(newSymbol)}
              disabled={!newSymbol.trim()}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Trading entries list */}
      <div className="trading-entries">
        {entries.length === 0 ? (
          <div className="empty-state">
            Add symbols to start trading
          </div>
        ) : (
          entries.map(entry => (
            <div key={entry.id} className="trading-entry">
              <div className="entry-header">
                <div className="entry-symbol">{entry.symbol}</div>
                <select 
                  className="entry-strategy"
                  value={entry.stopStrategy}
                  onChange={(e) => updateEntryStrategy(entry.id, e.target.value as 'LOD' | 'PM_LOD')}
                >
                  <option value="LOD">LOD</option>
                  <option value="PM_LOD">PM LOD</option>
                </select>
                <button 
                  className="calculate-entry-btn"
                  onClick={() => calculateForEntry(entry.id)}
                  disabled={entry.loading}
                >
                  {entry.calculation ? 'Recalculate' : 'Calculate'}
                </button>
                <button 
                  className="calculate-buy-btn"
                  onClick={() => calculateForEntry(entry.id, true)}
                  disabled={entry.loading}
                >
                  Calculate & Buy
                </button>
                <button 
                  className="remove-entry-btn"
                  onClick={() => removeEntry(entry.id)}
                >
                  ×
                </button>
              </div>

              {/* Max Loss Slider for entry */}
              <div className="entry-max-loss-slider">
                <MaxLossSlider 
                  value={entry.maxLossAmount}
                  onChange={(value) => updateEntryMaxLoss(entry.id, value)}
                  compact
                />
              </div>

              {/* Position info and close controls */}
              {entry.positionStatus && entry.positionStatus.hasPosition && (
                <>
                  <div className="entry-position">
                    <span className="position-label">Position:</span>
                    <span>{entry.positionStatus.position!.qty} shares @ {formatCurrency(entry.positionStatus.position!.avg_entry_price)}</span>
                    <span className={entry.positionStatus.position!.unrealized_pl >= 0 ? 'positive' : 'negative'}>
                      {formatCurrency(entry.positionStatus.position!.unrealized_pl)}
                    </span>
                  </div>
                  <div className="position-close-controls">
                    <input
                      type="number"
                      className="close-percentage-input"
                      value={entry.closePercentage || ''}
                      onChange={(e) => updateClosePercentage(entry.id, e.target.value)}
                      placeholder="%"
                      min="1"
                      max="100"
                      disabled={entry.closeLoading}
                    />
                    <button
                      className="close-partial-btn"
                      onClick={() => closePositionForEntry(entry.id, parseFloat(entry.closePercentage || '100'))}
                      disabled={entry.closeLoading || !entry.closePercentage || parseFloat(entry.closePercentage) <= 0 || parseFloat(entry.closePercentage) > 100}
                    >
                      Close {entry.closePercentage || '100'}%
                    </button>
                    <button
                      className="close-all-btn"
                      onClick={() => closePositionForEntry(entry.id, 100)}
                      disabled={entry.closeLoading}
                    >
                      Close All
                    </button>
                  </div>
                </>
              )}

              {/* Calculation results */}
              {entry.calculation && (
                <div className="entry-calculation">
                  <div className="calc-row">
                    <span>Price: {formatCurrency(entry.calculation.currentPrice)}</span>
                    <span>Stop: {formatCurrency(entry.calculation.stopPrice)}</span>
                    <span className="negative">Risk: -{entry.calculation.stopPercentage.toFixed(1)}%</span>
                  </div>
                  <div className="calc-row highlight">
                    <span>Shares: {formatNumber(entry.calculation.shares)}</span>
                    <span>Value: {formatCurrency(entry.calculation.positionValue)}</span>
                    <button 
                      className="buy-entry-btn"
                      onClick={() => placeOrderForEntry(entry.id)}
                      disabled={!entry.calculation.hasSufficientFunds || entry.loading || !!checkSafeguards(entry.calculation)}
                    >
                      BUY
                    </button>
                  </div>
                  {!entry.calculation.hasSufficientFunds && (
                    <div className="insufficient-funds">
                      Need {formatCurrency(entry.calculation.positionValue - entry.calculation.buyingPower)} more
                    </div>
                  )}
                  {entry.calculation.hasSufficientFunds && checkSafeguards(entry.calculation) && (
                    <div className="safeguard-warning">
                      {checkSafeguards(entry.calculation)}
                    </div>
                  )}
                </div>
              )}

              {/* Messages */}
              {entry.error && (
                <div className="entry-error">{entry.error}</div>
              )}
              {orderSuccess[entry.symbol] && (
                <div className="entry-success">{orderSuccess[entry.symbol]}</div>
              )}
              {closeSuccess[entry.symbol] && (
                <div className="close-success">{closeSuccess[entry.symbol]}</div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
});