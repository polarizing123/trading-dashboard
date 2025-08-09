import React, { useState, useCallback, forwardRef, useImperativeHandle, useMemo, useEffect, useRef } from 'react';
import { screenerService, ScreenerParams, ScreenerResponse, ScreenerResult } from '../../../../services/screenerService';
import { watchlistService, Watchlist, WatchlistEntry } from '../../../../services/watchlistService';
import { screenerPresetsService, ScreenerPreset } from '../../../../services/screenerPresetsService';
import { ProgressTracker } from '../../ProgressTracker';
import { FlagButton } from '../../components/FlagButton';
import { flagDragManager } from '../../../../utils/flagDragState';
import './ScreenerModule.css';

interface ProgressStep {
  step: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  details?: any;
}

interface ScreenerModuleProps {
  fontFamily: 'courier' | 'consolas' | 'monaco';
  fontSize: 'small' | 'medium' | 'large';
  onStockSelect?: (symbol: string, name: string, date: string, previousClose?: number) => void;
  initialResults?: ScreenerResponse | null;
  onResultsChange?: (results: ScreenerResponse | null) => void;
  onSortedResultsChange?: (sortedResults: ScreenerResult[]) => void;
  selectedSymbol?: string;
  selectedDate?: string;
}

export const ScreenerModule = forwardRef<{ getResults: () => ScreenerResponse | null; getSortedResults: () => ScreenerResult[]; setSelectedWatchlist: (watchlist: Watchlist | null) => void }, ScreenerModuleProps>((
  { fontFamily, fontSize, onStockSelect, initialResults, onResultsChange, onSortedResultsChange, selectedSymbol, selectedDate },
  ref
) => {

  const [params, setParams] = useState<ScreenerParams>(() => {
    const saved = localStorage.getItem('screenerParams');
    const today = new Date().toISOString().split('T')[0];
    const defaults = {
      startDate: today, // Default to today
      endDate: today,   // Default to today
      minPMGapPercent: 0,
      minAHGapPercent: 0,
      minExtendedGapPercent: 0,
      minPrice: 0,
      minVolume: 0,
      minDollarVolume: 0,
      minAvgDollarVolume: 0,
      minChangePercent: 0,
      minChange3M: 0,
      minPMClose: 0,
      etfFilter: 'all',
      eventFilter: 'all',
      maxResults: 100
    };
    
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Remove legacy date field if date range fields exist
        if (parsed.startDate && parsed.endDate && parsed.date) {
          delete parsed.date;
        }
        // Migrate from legacy single date to date range if needed
        if (parsed.date && !parsed.startDate && !parsed.endDate) {
          parsed.startDate = parsed.date;
          parsed.endDate = parsed.date;
          delete parsed.date;
        }
        // Merge with defaults to ensure all fields exist
        return { ...defaults, ...parsed };
      } catch (e) {
        console.error('Failed to parse saved screener params:', e);
      }
    }
    
    return defaults;
  });

  const [results, setResults] = useState<ScreenerResponse | null>(initialResults || null);
  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>([]);
  const [currentStep, setCurrentStep] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<string>(() => {
    return localStorage.getItem('screenerSortColumn') || 'date';
  });
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(() => {
    return (localStorage.getItem('screenerSortDirection') as 'asc' | 'desc') || 'asc';
  });
  const [showColumnFilter, setShowColumnFilter] = useState(false);
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [selectedWatchlist, setSelectedWatchlist] = useState<Watchlist | null>(null);
  const [watchlistLoading, setWatchlistLoading] = useState(true);
  const [presets, setPresets] = useState<ScreenerPreset[]>([]);
  const [showSavePresetDialog, setShowSavePresetDialog] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(() => {
    return localStorage.getItem('selectedScreenerPresetId');
  });
  const [flaggedSymbols, setFlaggedSymbols] = useState<Map<string, string>>(new Map());
  const [showFilters, setShowFilters] = useState(false);
  
  // Column visibility state with localStorage persistence and mobile defaults
  const [columnVisibility, setColumnVisibility] = useState<{[key: string]: boolean}>(() => {
    const saved = localStorage.getItem('screenerColumnVisibility');
    
    // Default columns - same for all viewport sizes
    const defaultVisibility = {
      symbol: true,
      name: true,
      date: true,
      close: true,
      volume: true,
      dollarVolume: true,
      rvol: true,
      gapPercentage: true,
      dayChangePercentage: true,
      openToLowPercentage: true,
      changePercent: true,
      change3M: false,
      premarketGapPercentage: true,
      premarketVolume: true,
      premarketDollarVolume: false,
      premarketClose: false,
      afterHoursGapPercentage: true,
      afterHoursVolume: true,
      afterHoursDollarVolume: false,
      afterHoursClose: false,
      extendedGapPercentage: true,
      extendedLastPrice: false,
      extendedLastTime: false,
      previousClose: false,
      open: false,
      high: false,
      low: false,
      vwap: false,
      avgVolume20: false,
      avgDollarVolume20: false
    };
    
    if (saved) {
      try {
        const parsedVisibility = JSON.parse(saved);
        return parsedVisibility;
      } catch (e) {
        console.error('Failed to parse column visibility:', e);
      }
    }
    
    return defaultVisibility;
  });

  // Move useImperativeHandle after sortedResults is defined
  const sortedResultsRef = useRef<ScreenerResult[]>([]);
  
  // Expose method to refresh flagged symbols
  const refreshFlaggedSymbols = useCallback(async () => {
    // Load all flagged symbols with their colors
    const flaggedMap = new Map<string, string>();
    const watchlists = await watchlistService.getAllWatchlists();
    const flagWatchlists = watchlists.filter(w => w.type === 'flag');
    
    for (const watchlist of flagWatchlists) {
      for (const entry of watchlist.entries) {
        const key = `${entry.symbol}_${entry.date}`;
        if (watchlist.flagColor) {
          flaggedMap.set(key, watchlist.flagColor);
        }
      }
    }
    
    setFlaggedSymbols(flaggedMap);
  }, []);

  const updateSelectedPresetId = useCallback((presetId: string | null) => {
    setSelectedPresetId(presetId);
    if (presetId) {
      localStorage.setItem('selectedScreenerPresetId', presetId);
    } else {
      localStorage.removeItem('selectedScreenerPresetId');
    }
  }, []);

  // Load watchlists and presets on mount
  useEffect(() => {
    const loadWatchlists = async () => {
      try {
        setWatchlistLoading(true);
        await watchlistService.init();
        const lists = await watchlistService.getAllWatchlists();
        setWatchlists(lists);
      } catch (error) {
        console.error('Error loading watchlists:', error);
      } finally {
        setWatchlistLoading(false);
      }
    };
    loadWatchlists();
    
    // Load presets
    const loadedPresets = screenerPresetsService.getPresets();
    setPresets(loadedPresets);
    
    // Load flagged symbols
    refreshFlaggedSymbols();
  }, [refreshFlaggedSymbols]);

  // Handle global mouse up to end drag operations
  useEffect(() => {
    const handleMouseUp = () => {
      flagDragManager.endDrag();
    };
    
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mouseleave', handleMouseUp);
    
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mouseleave', handleMouseUp);
    };
  }, []);

  
  // Remove prop sync - screener watchlist filter should be independent
  
  // Restore selected preset on mount
  useEffect(() => {
    const savedPresetId = localStorage.getItem('selectedScreenerPresetId');
    if (savedPresetId && presets.length > 0) {
      const savedPreset = presets.find(p => p.id === savedPresetId);
      if (savedPreset) {
        // Restore the preset params with today's date and column visibility
        const today = new Date().toISOString().split('T')[0];
        const paramsWithToday = {
          ...savedPreset.params,
          startDate: today,
          endDate: today
        };
        setParams(paramsWithToday);
        setColumnVisibility(savedPreset.columnVisibility);
        
        // Restore watchlist if it exists
        if (savedPreset.watchlistId && watchlists.length > 0) {
          const watchlist = watchlists.find(w => w.id === savedPreset.watchlistId);
          if (watchlist) {
            setSelectedWatchlist(watchlist);
          }
        }
      } else {
        // Preset no longer exists, clear the selection
        updateSelectedPresetId(null);
      }
    }
  }, [presets, watchlists, updateSelectedPresetId]); // Re-run when presets or watchlists are loaded

  const toggleColumn = (columnName: string) => {
    const newVisibility = {
      ...columnVisibility,
      [columnName]: !columnVisibility[columnName]
    };
    setColumnVisibility(newVisibility);
    localStorage.setItem('screenerColumnVisibility', JSON.stringify(newVisibility));
  };

  const handleSort = (column: string) => {
    let newDirection: 'asc' | 'desc';
    if (sortColumn === column) {
      newDirection = sortDirection === 'asc' ? 'desc' : 'asc';
      setSortDirection(newDirection);
    } else {
      setSortColumn(column);
      newDirection = 'desc';
      setSortDirection(newDirection);
    }
    // Persist sort settings
    localStorage.setItem('screenerSortColumn', column);
    localStorage.setItem('screenerSortDirection', newDirection);
  };

  const getSortIcon = (column: string) => {
    if (sortColumn !== column) return '';
    return sortDirection === 'asc' ? ' ↑' : ' ↓';
  };

  const handleParamChange = (field: keyof ScreenerParams, value: string | number) => {
    setParams(prev => {
      const updated = {
        ...prev,
        [field]: value
      };
      // Save to localStorage
      localStorage.setItem('screenerParams', JSON.stringify(updated));
      return updated;
    });
  };

  // Preset handlers
  const handleSavePreset = () => {
    if (!presetName.trim()) return;
    
    const watchlistId = selectedWatchlist?.id;
    
    if (selectedPresetId) {
      // Update existing preset
      screenerPresetsService.updatePreset(selectedPresetId, params, columnVisibility, watchlistId);
      updateSelectedPresetId(selectedPresetId); // Keep it selected
    } else {
      // Save new preset
      const newPreset = screenerPresetsService.savePreset(presetName.trim(), params, columnVisibility, watchlistId);
      updateSelectedPresetId(newPreset.id); // Select the new preset
    }
    
    // Reload presets
    const loadedPresets = screenerPresetsService.getPresets();
    setPresets(loadedPresets);
    
    // Reset dialog
    setShowSavePresetDialog(false);
    setPresetName('');
  };

  const handleLoadPreset = async (preset: ScreenerPreset) => {
    // Load params with today's date
    const today = new Date().toISOString().split('T')[0];
    const paramsWithToday = {
      ...preset.params,
      startDate: today,
      endDate: today
    };
    
    setParams(paramsWithToday);
    localStorage.setItem('screenerParams', JSON.stringify(paramsWithToday));
    
    // Load column visibility
    setColumnVisibility(preset.columnVisibility);
    localStorage.setItem('screenerColumnVisibility', JSON.stringify(preset.columnVisibility));
    
    // Load watchlist if saved
    if (preset.watchlistId) {
      // Check if the watchlist still exists
      const watchlist = watchlists.find(w => w.id === preset.watchlistId);
      if (watchlist) {
        setSelectedWatchlist(watchlist);
      } else {
        // Watchlist no longer exists, default to "No Watchlist"
        setSelectedWatchlist(null);
      }
    } else {
      // No watchlist was saved, set to "No Watchlist"
      setSelectedWatchlist(null);
    }
    
    updateSelectedPresetId(preset.id);
  };

  // Commented out - delete functionality can be added to preset dropdown later if needed
  // const handleDeletePreset = (presetId: string) => {
  //   if (window.confirm('Are you sure you want to delete this preset?')) {
  //     screenerPresetsService.deletePreset(presetId);
  //     
  //     // Reload presets
  //     const loadedPresets = screenerPresetsService.getPresets();
  //     setPresets(loadedPresets);
  //     
  //     if (selectedPresetId === presetId) {
  //       updateSelectedPresetId(null);
  //     }
  //   }
  // };

  const handleUpdatePreset = () => {
    const preset = presets.find(p => p.id === selectedPresetId);
    if (preset) {
      setPresetName(preset.name);
      setShowSavePresetDialog(true);
    }
  };


  const handleScreen = useCallback(async () => {
    setLoading(true);
    setError(null);
    setProgressSteps([]);
    setCurrentStep('');
    setShowFilters(false); // Auto-close filters when screening
    
    // Establish SSE connection first
    let eventSource: EventSource | null = null;
    let clientId: string = '';
    
    // Try to establish SSE connection, but don't fail the entire request if it fails
    try {
      // Connect to SSE endpoint
      // SSE doesn't work through React dev server proxy, so always use direct backend URL
      const protocol = window.location.protocol;
      const hostname = window.location.hostname;
      const sseUrl = `${protocol}//${hostname}:5000/api/screener/progress`;
      
      eventSource = new EventSource(sseUrl);
      
      // Set up the message handler for progress updates
      eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'clientId') {
          clientId = data.clientId;
        } else if (data.type === 'progress') {
          setCurrentStep(data.step);
          // Update progress steps
          setProgressSteps((prev) => {
            const existing = prev.find(s => s.step === data.step);
            if (existing) {
              // Update existing step as completed
              return prev.map(s => 
                s.step === data.step 
                  ? { ...s, endTime: Date.now(), duration: Date.now() - s.startTime }
                  : s
              );
            } else {
              // Add new step
              return [...prev, {
                step: data.step,
                startTime: Date.now(),
                details: data.details
              }];
            }
          });
        }
      };
      
      // Wait for client ID before proceeding
      await new Promise<void>((resolve, reject) => {
        // Set a timeout for SSE connection
        const timeout = setTimeout(() => {
          console.warn('SSE connection timeout - proceeding without progress updates');
          resolve(); // Resolve instead of reject to continue without SSE
        }, 5000); // 5 second timeout
        
        // Check if we already received clientId
        const checkInterval = setInterval(() => {
          if (clientId) {
            clearTimeout(timeout);
            clearInterval(checkInterval);
            resolve();
          }
        }, 100);
        
        eventSource!.onerror = (error) => {
          clearTimeout(timeout);
          clearInterval(checkInterval);
          console.warn('SSE connection error - proceeding without progress updates');
          resolve(); // Resolve to continue without SSE
        };
      });
    } catch (sseError) {
      console.warn('SSE setup failed, continuing without progress updates:', sseError);
      // Continue without SSE - don't fail the entire request
    }
    
    try {
      // Prepare watchlist filter if a watchlist is selected
      let watchlistFilter: string | undefined;
      if (selectedWatchlist) {
        try {
          await watchlistService.init();
          const watchlist = await watchlistService.getWatchlist(selectedWatchlist.id);
          if (watchlist && watchlist.entries.length > 0) {
            // Format entries for the backend
            watchlistFilter = JSON.stringify(watchlist.entries.map((entry: WatchlistEntry) => ({
              symbol: entry.symbol,
              date: entry.date
            })));
          }
        } catch (error) {
          console.error('Error loading watchlist entries:', error);
        }
      }
      
      // Now make the actual API call with clientId and watchlist filter
      const paramsWithClientId = {
        ...params,
        clientId: clientId,
        ...(watchlistFilter && { watchlistFilter })
      };
      
      const response = await screenerService.screenStocks(paramsWithClientId);
      setResults(response);
      onResultsChange?.(response);
      
      // Reload flagged symbols after getting new results
      await refreshFlaggedSymbols();
      
      // Mark current step as complete
      setProgressSteps((prev) => {
        if (prev.length > 0 && !prev[prev.length - 1].endTime) {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            endTime: Date.now(),
            duration: Date.now() - updated[updated.length - 1].startTime
          };
          return updated;
        }
        return prev;
      });
      setCurrentStep('');
      
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to screen stocks');
      console.error('Screening error:', err);
    } finally {
      setLoading(false);
      // Close SSE connection
      if (eventSource) {
        eventSource.close();
      }
    }
  }, [params, onResultsChange, selectedWatchlist]);

  const formatVolume = (volume: number | undefined): string => {
    if (volume === undefined) return '-';
    if (volume >= 1e9) return `${(volume / 1e9).toFixed(2)}B`;
    if (volume >= 1e6) return `${(volume / 1e6).toFixed(2)}M`;
    if (volume >= 1e3) return `${(volume / 1e3).toFixed(2)}K`;
    return volume.toFixed(0);
  };

  const formatDollarVolume = (amount: number | undefined): string => {
    if (amount === undefined) return '-';
    if (amount >= 1e9) return `$${(amount / 1e9).toFixed(2)}B`;
    if (amount >= 1e6) return `$${(amount / 1e6).toFixed(2)}M`;
    if (amount >= 1e3) return `$${(amount / 1e3).toFixed(2)}K`;
    return `$${amount.toFixed(0)}`;
  };

  const formatPercentage = (num: number | undefined) => {
    if (num === undefined) return <span className="percentage">-</span>;
    const color = num > 0 ? 'positive' : num < 0 ? 'negative' : '';
    return <span className={`percentage ${color}`}>{num > 0 ? '+' : ''}{num.toFixed(2)}%</span>;
  };

  const formatCurrency = (num: number | undefined) => {
    if (num === undefined) return '-';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  };

  // Sort results based on current sort column and direction
  const sortedResults = useMemo(() => {
    if (!results || !results.results) return [];
    
    const sorted = [...results.results].sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortColumn) {
        case 'symbol':
          aValue = a.symbol;
          bValue = b.symbol;
          break;
        case 'name':
          aValue = a.name;
          bValue = b.name;
          break;
        case 'date':
          aValue = a.date;
          bValue = b.date;
          break;
        case 'previousClose':
          aValue = a.previousClose || 0;
          bValue = b.previousClose || 0;
          break;
        case 'open':
          aValue = a.open || 0;
          bValue = b.open || 0;
          break;
        case 'high':
          aValue = a.high || 0;
          bValue = b.high || 0;
          break;
        case 'low':
          aValue = a.low || 0;
          bValue = b.low || 0;
          break;
        case 'close':
          aValue = a.close || 0;
          bValue = b.close || 0;
          break;
        case 'vwap':
          aValue = a.vwap || 0;
          bValue = b.vwap || 0;
          break;
        case 'volume':
          aValue = a.volume || 0;
          bValue = b.volume || 0;
          break;
        case 'dollarVolume':
          aValue = a.dollarVolume || 0;
          bValue = b.dollarVolume || 0;
          break;
        case 'avgVolume20':
          aValue = a.avgVolume20 || 0;
          bValue = b.avgVolume20 || 0;
          break;
        case 'avgDollarVolume20':
          aValue = a.avgDollarVolume20 || 0;
          bValue = b.avgDollarVolume20 || 0;
          break;
        case 'rvol':
          aValue = a.rvol || 0;
          bValue = b.rvol || 0;
          break;
        case 'premarketGapPercentage':
          aValue = a.premarketGapPercentage || 0;
          bValue = b.premarketGapPercentage || 0;
          break;
        case 'premarketVolume':
          aValue = a.premarketVolume || 0;
          bValue = b.premarketVolume || 0;
          break;
        case 'premarketDollarVolume':
          aValue = a.premarketDollarVolume || 0;
          bValue = b.premarketDollarVolume || 0;
          break;
        case 'premarketClose':
          aValue = a.premarketClose || 0;
          bValue = b.premarketClose || 0;
          break;
        case 'afterHoursGapPercentage':
          aValue = a.afterHoursGapPercentage || 0;
          bValue = b.afterHoursGapPercentage || 0;
          break;
        case 'afterHoursVolume':
          aValue = a.afterHoursVolume || 0;
          bValue = b.afterHoursVolume || 0;
          break;
        case 'afterHoursDollarVolume':
          aValue = a.afterHoursDollarVolume || 0;
          bValue = b.afterHoursDollarVolume || 0;
          break;
        case 'afterHoursClose':
          aValue = a.afterHoursClose || 0;
          bValue = b.afterHoursClose || 0;
          break;
        case 'gapPercentage':
          aValue = a.gapPercentage || 0;
          bValue = b.gapPercentage || 0;
          break;
        case 'dayChangePercentage':
          aValue = a.dayChangePercentage || 0;
          bValue = b.dayChangePercentage || 0;
          break;
        case 'openToLowPercentage':
          aValue = a.openToLowPercentage || 0;
          bValue = b.openToLowPercentage || 0;
          break;
        case 'changePercent':
          aValue = a.changePercent || 0;
          bValue = b.changePercent || 0;
          break;
        case 'change3M':
          aValue = a.change3M || 0;
          bValue = b.change3M || 0;
          break;
        default:
          // For all other numeric fields
          aValue = (a as any)[sortColumn] || 0;
          bValue = (b as any)[sortColumn] || 0;
          break;
      }

      if (aValue < bValue) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });

    return sorted;
  }, [results, sortColumn, sortDirection]);

  // Update ref and notify parent when sorted results change
  useEffect(() => {
    sortedResultsRef.current = sortedResults;
    if (onSortedResultsChange) {
      onSortedResultsChange(sortedResults);
    }
  }, [sortedResults, onSortedResultsChange]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Enter' && selectedSymbol && sortedResults.length > 0) {
        e.preventDefault();
        // Find the selected stock in sorted results
        const selectedStock = sortedResults.find(stock => stock.symbol === selectedSymbol);
        if (selectedStock && onStockSelect) {
          onStockSelect(selectedStock.symbol, selectedStock.name, selectedStock.date, selectedStock.previousClose);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedSymbol, sortedResults, onStockSelect]);

  useImperativeHandle(ref, () => ({
    getResults: () => results,
    getSortedResults: () => sortedResultsRef.current,
    setSelectedWatchlist: (watchlist: Watchlist | null) => setSelectedWatchlist(watchlist),
    refreshFlaggedSymbols: refreshFlaggedSymbols
  }), [results, refreshFlaggedSymbols]);

  return (
    <div className={`screener-module font-${fontFamily} text-${fontSize}`}>
      <div className="screener-controls">
        {/* Main controls bar - always visible */}
        <div className="main-controls-bar">
          <div className="date-controls">
            <div className="control-group compact">
              <label htmlFor="startDate">Start</label>
              <input
                id="startDate"
                type="date"
                value={params.startDate}
                onChange={(e) => handleParamChange('startDate', e.target.value)}
              />
            </div>
            
            <div className="control-group compact">
              <label htmlFor="endDate">End</label>
              <input
                id="endDate"
                type="date"
                value={params.endDate}
                onChange={(e) => handleParamChange('endDate', e.target.value)}
              />
            </div>
          </div>

          <div className="preset-control">
            <div className="control-group compact">
              <label htmlFor="presetFilter">Preset</label>
              <select
                id="presetFilter"
                value={selectedPresetId || ''}
                onChange={(e) => {
                  const preset = presets.find(p => p.id === e.target.value);
                  if (preset) {
                    handleLoadPreset(preset);
                  } else {
                    updateSelectedPresetId(null);
                  }
                }}
              >
                <option value="">No Preset</option>
                {presets.map(preset => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            className="filter-toggle-button"
            onClick={() => setShowFilters(!showFilters)}
          >
            <span className="filter-icon">⚙</span>
            Filters {showFilters ? '▼' : '▶'}
          </button>

          <button 
            className="screen-button"
            onClick={handleScreen}
            disabled={loading}
          >
            {loading ? 'Screening...' : 'Screen'}
          </button>

          {selectedPresetId && (
            <button
              type="button"
              className="preset-update-button compact"
              onClick={handleUpdatePreset}
              title="Update current preset"
            >
              💾
            </button>
          )}
          
          <button
            type="button"
            className="preset-save-button compact"
            onClick={() => {
              updateSelectedPresetId(null);
              setPresetName('');
              setShowSavePresetDialog(true);
            }}
            title="Save as new preset"
          >
              +
            </button>

            {/* Preset menu dropdown */}
        </div>

        {/* Collapsible filters section */}
        {showFilters && (
          <div className="filters-section">
            <div className="filters-container">
              <div className="filter-section">
                <h4 className="filter-section-title">Gaps</h4>
                <div className="filter-group">
                  <div className="control-group">
                    <label htmlFor="minPMGapPercent">Min PM Gap %</label>
                    <input
                      id="minPMGapPercent"
                      type="number"
                      min="0"
                      step="0.1"
                      value={params.minPMGapPercent === 0 ? '' : params.minPMGapPercent}
                      onChange={(e) => handleParamChange('minPMGapPercent', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>
                  <div className="control-group">
                    <label htmlFor="minExtendedGapPercent">Min Extended Gap %</label>
                    <input
                      id="minExtendedGapPercent"
                      type="number"
                      min="0"
                      step="0.1"
                      value={params.minExtendedGapPercent === 0 ? '' : params.minExtendedGapPercent}
                      onChange={(e) => handleParamChange('minExtendedGapPercent', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>

                  <div className="control-group">
                    <label htmlFor="minAHGapPercent">Min AH Gap %</label>
                    <input
                      id="minAHGapPercent"
                      type="number"
                      min="0"
                      step="0.1"
                      value={params.minAHGapPercent === 0 ? '' : params.minAHGapPercent}
                      onChange={(e) => handleParamChange('minAHGapPercent', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              <div className="filter-section">
                <h4 className="filter-section-title">Price & Volume</h4>
                <div className="filter-group">
                  <div className="control-group">
                    <label htmlFor="minPrice">Min Price</label>
                    <input
                      id="minPrice"
                      type="number"
                      min="0"
                      step="0.01"
                      value={params.minPrice === 0 ? '' : params.minPrice}
                      onChange={(e) => handleParamChange('minPrice', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>

                  <div className="control-group">
                    <label htmlFor="minVolume">Min Volume</label>
                    <input
                      id="minVolume"
                      type="number"
                      min="0"
                      step="1000"
                      value={params.minVolume === 0 ? '' : params.minVolume}
                      onChange={(e) => handleParamChange('minVolume', e.target.value === '' ? 0 : parseInt(e.target.value))}
                    />
                  </div>

                  <div className="control-group">
                    <label htmlFor="minDollarVolume">Min $ VOL</label>
                    <input
                      id="minDollarVolume"
                      type="number"
                      min="0"
                      step="1000000"
                      value={params.minDollarVolume === 0 ? '' : params.minDollarVolume}
                      onChange={(e) => handleParamChange('minDollarVolume', e.target.value === '' ? 0 : parseInt(e.target.value))}
                    />
                  </div>

                  <div className="control-group">
                    <label htmlFor="minAvgDollarVolume">Min Avg $ Vol</label>
                    <input
                      id="minAvgDollarVolume"
                      type="number"
                      min="0"
                      step="1000000"
                      value={params.minAvgDollarVolume === 0 ? '' : params.minAvgDollarVolume}
                      onChange={(e) => handleParamChange('minAvgDollarVolume', e.target.value === '' ? 0 : parseInt(e.target.value))}
                    />
                  </div>

                  <div className="control-group">
                    <label htmlFor="minPMClose">Min PM Close</label>
                    <input
                      id="minPMClose"
                      type="number"
                      min="0"
                      step="0.01"
                      value={params.minPMClose === 0 ? '' : params.minPMClose}
                      onChange={(e) => handleParamChange('minPMClose', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              <div className="filter-section">
                <h4 className="filter-section-title">Performance</h4>
                <div className="filter-group">
                  <div className="control-group">
                    <label htmlFor="minChangePercent">Min Change %</label>
                    <input
                      id="minChangePercent"
                      type="number"
                      step="0.1"
                      value={params.minChangePercent === 0 ? '' : params.minChangePercent}
                      onChange={(e) => handleParamChange('minChangePercent', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>

                  <div className="control-group">
                    <label htmlFor="minChange3M">Min Change % (3M)</label>
                    <input
                      id="minChange3M"
                      type="number"
                      step="0.1"
                      value={params.minChange3M === 0 ? '' : params.minChange3M}
                      onChange={(e) => handleParamChange('minChange3M', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              <div className="filter-section">
                <h4 className="filter-section-title">Other Filters</h4>
                <div className="filter-group">
                  <div className="control-group">
                    <label htmlFor="etfFilter">ETF Filter</label>
                    <select
                      id="etfFilter"
                      value={params.etfFilter}
                      onChange={(e) => handleParamChange('etfFilter', e.target.value)}
                    >
                      <option value="all">All Stocks</option>
                      <option value="exclude">Exclude ETFs</option>
                      <option value="only">Only ETFs</option>
                    </select>
                  </div>

                  <div className="control-group">
                    <label htmlFor="eventFilter">Events</label>
                    <select
                      id="eventFilter"
                      value={params.eventFilter}
                      onChange={(e) => handleParamChange('eventFilter', e.target.value)}
                    >
                      <option value="all">All Stocks</option>
                      <option value="either">Earnings or Guidance</option>
                    </select>
                  </div>

                  <div className="control-group">
                    <label htmlFor="watchlistFilter">Watchlist</label>
                    <select
                      id="watchlistFilter"
                      value={selectedWatchlist?.id || ''}
                      onChange={(e) => {
                        const watchlist = watchlists.find(w => w.id === e.target.value);
                        setSelectedWatchlist(watchlist || null);
                      }}
                      disabled={watchlistLoading}
                    >
                      <option value="">No Watchlist</option>
                      {watchlists.map(watchlist => (
                        <option key={watchlist.id} value={watchlist.id}>
                          {watchlist.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="control-group">
                    <label htmlFor="maxResults">Max Results</label>
                    <input
                      id="maxResults"
                      type="number"
                      min="1"
                      max="500"
                      value={params.maxResults === 0 ? '' : params.maxResults}
                      onChange={(e) => handleParamChange('maxResults', e.target.value === '' ? 100 : parseInt(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {loading && (
        <div className="loading-container">
          <ProgressTracker 
            steps={progressSteps} 
            currentStep={currentStep}
            totalDuration={progressSteps.length > 0 ? Date.now() - progressSteps[0].startTime : undefined}
          />
        </div>
      )}

      {!loading && results && (
        <div className="screener-results">
          <div className="results-header">
            <div className="results-summary">
              <span>
                Found {results.totalMatches} matches across {results.dateRange.tradingDays} trading days ({results.dateRange.startDate} to {results.dateRange.endDate})
              </span>
              {results.performanceReport && (
                <span className="performance-info">
                  (Completed in {(results.performanceReport.totalDuration / 1000).toFixed(2)}s)
                </span>
              )}
            </div>
            
            <div className="column-filter-container">
              <button 
                type="button" 
                className="column-filter-button"
                onClick={() => setShowColumnFilter(!showColumnFilter)}
              >
                Columns ▼
              </button>
              
              {showColumnFilter && (
                <>
                  <div className="column-filter-backdrop" onClick={() => setShowColumnFilter(false)} />
                  <div className="column-filter-dropdown">
                    <div className="column-filter-header">
                      Show/Hide Columns
                      <button 
                        className="column-filter-close"
                        onClick={() => setShowColumnFilter(false)}
                      >
                        ×
                      </button>
                    </div>
                    
                    <div className="column-filter-section">Basic Info</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.symbol}
                        onChange={() => toggleColumn('symbol')}
                      />
                      Symbol
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.name}
                        onChange={() => toggleColumn('name')}
                      />
                      Name
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.date}
                        onChange={() => toggleColumn('date')}
                      />
                      Date
                    </label>
                    
                    <div className="column-filter-section">Price Data</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.previousClose}
                        onChange={() => toggleColumn('previousClose')}
                      />
                      Prev Close
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.open}
                        onChange={() => toggleColumn('open')}
                      />
                      Open
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.high}
                        onChange={() => toggleColumn('high')}
                      />
                      High
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.low}
                        onChange={() => toggleColumn('low')}
                      />
                      Low
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.close}
                        onChange={() => toggleColumn('close')}
                      />
                      Close
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.vwap}
                        onChange={() => toggleColumn('vwap')}
                      />
                      VWAP
                    </label>
                    
                    <div className="column-filter-section">Gap & Change</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.gapPercentage}
                        onChange={() => toggleColumn('gapPercentage')}
                      />
                      Gap %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.dayChangePercentage}
                        onChange={() => toggleColumn('dayChangePercentage')}
                      />
                      Day Δ%
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.openToLowPercentage}
                        onChange={() => toggleColumn('openToLowPercentage')}
                      />
                      O to L %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.changePercent}
                        onChange={() => toggleColumn('changePercent')}
                      />
                      Change %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.change3M}
                        onChange={() => toggleColumn('change3M')}
                      />
                      3M Δ%
                    </label>
                    
                    <div className="column-filter-section">Volume</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.volume}
                        onChange={() => toggleColumn('volume')}
                      />
                      Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.dollarVolume}
                        onChange={() => toggleColumn('dollarVolume')}
                      />
                      $ Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.avgVolume20}
                        onChange={() => toggleColumn('avgVolume20')}
                      />
                      Avg Vol
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.avgDollarVolume20}
                        onChange={() => toggleColumn('avgDollarVolume20')}
                      />
                      Avg $ Vol
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.rvol}
                        onChange={() => toggleColumn('rvol')}
                      />
                      Rel Vol
                    </label>
                    
                    <div className="column-filter-section">Pre-Market</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.premarketGapPercentage}
                        onChange={() => toggleColumn('premarketGapPercentage')}
                      />
                      PM Gap %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.premarketVolume}
                        onChange={() => toggleColumn('premarketVolume')}
                      />
                      PM Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.premarketDollarVolume}
                        onChange={() => toggleColumn('premarketDollarVolume')}
                      />
                      PM $ Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.premarketClose}
                        onChange={() => toggleColumn('premarketClose')}
                      />
                      PM Close
                    </label>
                    
                    <div className="column-filter-section">After-Hours</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.afterHoursGapPercentage}
                        onChange={() => toggleColumn('afterHoursGapPercentage')}
                      />
                      AH Gap %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.afterHoursVolume}
                        onChange={() => toggleColumn('afterHoursVolume')}
                      />
                      AH Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.afterHoursDollarVolume}
                        onChange={() => toggleColumn('afterHoursDollarVolume')}
                      />
                      AH $ Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.afterHoursClose}
                        onChange={() => toggleColumn('afterHoursClose')}
                      />
                      AH Close
                    </label>
                    
                    <div className="column-filter-section">Extended Hours</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.extendedGapPercentage}
                        onChange={() => toggleColumn('extendedGapPercentage')}
                      />
                      Ext Gap %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.extendedLastPrice}
                        onChange={() => toggleColumn('extendedLastPrice')}
                      />
                      Ext Price
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.extendedLastTime}
                        onChange={() => toggleColumn('extendedLastTime')}
                      />
                      Ext Time
                    </label>
                  </div>
                </>
              )}
            </div>
          </div>

          {sortedResults.length > 0 ? (
            <div className="results-table-wrapper">
              <div className="results-table-container">
                <table className="results-table">
                  <thead>
                    <tr>
                      <th className="flag-column">
                        <span title="Flag">★</span>
                      </th>
                      {columnVisibility.symbol && (
                        <th onClick={() => handleSort('symbol')} className="sortable">
                          Symbol{getSortIcon('symbol')}
                        </th>
                      )}
                      {columnVisibility.name && (
                        <th onClick={() => handleSort('name')} className="sortable">
                          Name{getSortIcon('name')}
                        </th>
                      )}
                      {columnVisibility.date && (
                        <th onClick={() => handleSort('date')} className="sortable">
                          Date{getSortIcon('date')}
                        </th>
                      )}
                      {columnVisibility.previousClose && (
                        <th onClick={() => handleSort('previousClose')} className="sortable">
                          Prev Close{getSortIcon('previousClose')}
                        </th>
                      )}
                      {columnVisibility.open && (
                        <th onClick={() => handleSort('open')} className="sortable">
                          Open{getSortIcon('open')}
                        </th>
                      )}
                      {columnVisibility.high && (
                        <th onClick={() => handleSort('high')} className="sortable">
                          High{getSortIcon('high')}
                        </th>
                      )}
                      {columnVisibility.low && (
                        <th onClick={() => handleSort('low')} className="sortable">
                          Low{getSortIcon('low')}
                        </th>
                      )}
                      {columnVisibility.close && (
                        <th onClick={() => handleSort('close')} className="sortable">
                          Close{getSortIcon('close')}
                        </th>
                      )}
                      {columnVisibility.vwap && (
                        <th onClick={() => handleSort('vwap')} className="sortable">
                          VWAP{getSortIcon('vwap')}
                        </th>
                      )}
                      {columnVisibility.volume && (
                        <th onClick={() => handleSort('volume')} className="sortable">
                          Volume{getSortIcon('volume')}
                        </th>
                      )}
                      {columnVisibility.dollarVolume && (
                        <th onClick={() => handleSort('dollarVolume')} className="sortable">
                          $ Volume{getSortIcon('dollarVolume')}
                        </th>
                      )}
                      {columnVisibility.avgVolume20 && (
                        <th onClick={() => handleSort('avgVolume20')} className="sortable">
                          Avg Vol{getSortIcon('avgVolume20')}
                        </th>
                      )}
                      {columnVisibility.avgDollarVolume20 && (
                        <th onClick={() => handleSort('avgDollarVolume20')} className="sortable">
                          Avg $ Vol{getSortIcon('avgDollarVolume20')}
                        </th>
                      )}
                      {columnVisibility.rvol && (
                        <th onClick={() => handleSort('rvol')} className="sortable">
                          RVOL{getSortIcon('rvol')}
                        </th>
                      )}
                      {columnVisibility.gapPercentage && (
                        <th onClick={() => handleSort('gapPercentage')} className="sortable">
                          Gap %{getSortIcon('gapPercentage')}
                        </th>
                      )}
                      {columnVisibility.dayChangePercentage && (
                        <th onClick={() => handleSort('dayChangePercentage')} className="sortable">
                          Day Δ%{getSortIcon('dayChangePercentage')}
                        </th>
                      )}
                      {columnVisibility.openToLowPercentage && (
                        <th onClick={() => handleSort('openToLowPercentage')} className="sortable">
                          O to L %{getSortIcon('openToLowPercentage')}
                        </th>
                      )}
                      {columnVisibility.changePercent && (
                        <th onClick={() => handleSort('changePercent')} className="sortable">
                          Change %{getSortIcon('changePercent')}
                        </th>
                      )}
                      {columnVisibility.change3M && (
                        <th onClick={() => handleSort('change3M')} className="sortable">
                          3M Δ%{getSortIcon('change3M')}
                        </th>
                      )}
                      {columnVisibility.premarketGapPercentage && (
                        <th onClick={() => handleSort('premarketGapPercentage')} className="sortable">
                          PM Gap %{getSortIcon('premarketGapPercentage')}
                        </th>
                      )}
                      {columnVisibility.premarketVolume && (
                        <th onClick={() => handleSort('premarketVolume')} className="sortable">
                          PM Vol{getSortIcon('premarketVolume')}
                        </th>
                      )}
                      {columnVisibility.premarketDollarVolume && (
                        <th onClick={() => handleSort('premarketDollarVolume')} className="sortable">
                          PM $ Vol{getSortIcon('premarketDollarVolume')}
                        </th>
                      )}
                      {columnVisibility.premarketClose && (
                        <th onClick={() => handleSort('premarketClose')} className="sortable">
                          PM Close{getSortIcon('premarketClose')}
                        </th>
                      )}
                      {columnVisibility.afterHoursGapPercentage && (
                        <th onClick={() => handleSort('afterHoursGapPercentage')} className="sortable">
                          AH Gap %{getSortIcon('afterHoursGapPercentage')}
                        </th>
                      )}
                      {columnVisibility.afterHoursVolume && (
                        <th onClick={() => handleSort('afterHoursVolume')} className="sortable">
                          AH Vol{getSortIcon('afterHoursVolume')}
                        </th>
                      )}
                      {columnVisibility.afterHoursDollarVolume && (
                        <th onClick={() => handleSort('afterHoursDollarVolume')} className="sortable">
                          AH $ Vol{getSortIcon('afterHoursDollarVolume')}
                        </th>
                      )}
                      {columnVisibility.afterHoursClose && (
                        <th onClick={() => handleSort('afterHoursClose')} className="sortable">
                          AH Close{getSortIcon('afterHoursClose')}
                        </th>
                      )}
                      {columnVisibility.extendedGapPercentage && (
                        <th onClick={() => handleSort('extendedGapPercentage')} className="sortable">
                          Ext Gap %{getSortIcon('extendedGapPercentage')}
                        </th>
                      )}
                      {columnVisibility.extendedLastPrice && (
                        <th onClick={() => handleSort('extendedLastPrice')} className="sortable">
                          Ext Price{getSortIcon('extendedLastPrice')}
                        </th>
                      )}
                      {columnVisibility.extendedLastTime && (
                        <th onClick={() => handleSort('extendedLastTime')} className="sortable">
                          Ext Time{getSortIcon('extendedLastTime')}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedResults.map((stock) => {
                      const key = `${stock.symbol}_${stock.date}`;
                      const currentFlagId = flaggedSymbols.get(key);
                      return (
                        <tr 
                          key={`${stock.symbol}-${stock.date}`}
                          onClick={(e) => {
                            // Don't trigger row click if clicking the flag
                            if ((e.target as HTMLElement).closest('.flag-cell')) {
                              return;
                            }
                            onStockSelect?.(stock.symbol, stock.name, stock.date, stock.previousClose);
                          }}
                          className={`clickable-row ${stock.symbol === selectedSymbol && stock.date === selectedDate ? 'selected-row' : ''}`}
                        >
                          <td className="flag-cell">
                            <FlagButton
                              symbol={stock.symbol}
                              date={stock.date}
                              currentFlagId={currentFlagId}
                              onFlagChange={async (flagId) => {
                                const newKey = `${stock.symbol}_${stock.date}`;
                                setFlaggedSymbols(prev => {
                                  const newMap = new Map(prev);
                                  if (flagId) {
                                    newMap.set(newKey, flagId);
                                  } else {
                                    newMap.delete(newKey);
                                  }
                                  return newMap;
                                });
                              }}
                              size="small"
                            />
                          </td>
                          {columnVisibility.symbol && <td className="symbol-cell">{stock.symbol}</td>}
                        {columnVisibility.name && <td className="name-cell" title={stock.name}>{stock.name}</td>}
                        {columnVisibility.date && <td>{stock.date}</td>}
                        {columnVisibility.previousClose && <td>{formatCurrency(stock.previousClose)}</td>}
                        {columnVisibility.open && <td>{formatCurrency(stock.open)}</td>}
                        {columnVisibility.high && <td>{formatCurrency(stock.high)}</td>}
                        {columnVisibility.low && <td>{formatCurrency(stock.low)}</td>}
                        {columnVisibility.close && <td>{formatCurrency(stock.close)}</td>}
                        {columnVisibility.vwap && <td>{formatCurrency(stock.vwap)}</td>}
                        {columnVisibility.volume && <td>{formatVolume(stock.volume)}</td>}
                        {columnVisibility.dollarVolume && <td>{formatDollarVolume(stock.dollarVolume)}</td>}
                        {columnVisibility.avgVolume20 && <td>{stock.avgVolume20 ? formatVolume(stock.avgVolume20) : '-'}</td>}
                        {columnVisibility.avgDollarVolume20 && <td>{stock.avgDollarVolume20 ? formatDollarVolume(stock.avgDollarVolume20) : '-'}</td>}
                        {columnVisibility.rvol && <td className="rvol-cell">{stock.rvol ? `${stock.rvol.toFixed(2)}x` : '-'}</td>}
                        {columnVisibility.gapPercentage && <td>{formatPercentage(stock.gapPercentage)}</td>}
                        {columnVisibility.dayChangePercentage && <td>{formatPercentage(stock.dayChangePercentage)}</td>}
                        {columnVisibility.openToLowPercentage && <td>{formatPercentage(stock.openToLowPercentage)}</td>}
                        {columnVisibility.changePercent && <td>{formatPercentage(stock.changePercent)}</td>}
                        {columnVisibility.change3M && <td>{formatPercentage(stock.change3M)}</td>}
                        {columnVisibility.premarketGapPercentage && (
                          <td>{stock.premarketGapPercentage ? formatPercentage(stock.premarketGapPercentage) : '-'}</td>
                        )}
                        {columnVisibility.premarketVolume && <td>{stock.premarketVolume ? formatVolume(stock.premarketVolume) : '-'}</td>}
                        {columnVisibility.premarketDollarVolume && <td>{stock.premarketDollarVolume ? formatDollarVolume(stock.premarketDollarVolume) : '-'}</td>}
                        {columnVisibility.premarketClose && <td>{stock.premarketClose ? formatCurrency(stock.premarketClose) : '-'}</td>}
                        {columnVisibility.afterHoursGapPercentage && (
                          <td>{stock.afterHoursGapPercentage ? formatPercentage(stock.afterHoursGapPercentage) : '-'}</td>
                        )}
                        {columnVisibility.afterHoursVolume && <td>{stock.afterHoursVolume ? formatVolume(stock.afterHoursVolume) : '-'}</td>}
                        {columnVisibility.afterHoursDollarVolume && <td>{stock.afterHoursDollarVolume ? formatDollarVolume(stock.afterHoursDollarVolume) : '-'}</td>}
                        {columnVisibility.afterHoursClose && <td>{stock.afterHoursClose ? formatCurrency(stock.afterHoursClose) : '-'}</td>}
                        {columnVisibility.extendedGapPercentage && (
                          <td className={stock.extendedGapPercentage && Math.abs(stock.extendedGapPercentage) > 0 ? (stock.extendedGapPercentage > 0 ? 'positive' : 'negative') : ''}>
                            {stock.extendedGapPercentage !== undefined ? formatPercentage(stock.extendedGapPercentage) : '-'}
                          </td>
                        )}
                        {columnVisibility.extendedLastPrice && <td>{stock.extendedLastPrice ? formatCurrency(stock.extendedLastPrice) : '-'}</td>}
                        {columnVisibility.extendedLastTime && <td>{stock.extendedLastTime || '-'}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="no-results">
              No stocks matched your screening criteria
            </div>
          )}
        </div>
      )}

      {showSavePresetDialog && (
        <>
          <div className="preset-dialog-backdrop" onClick={() => setShowSavePresetDialog(false)} />
          <div className="preset-dialog">
            <div className="preset-dialog-header">
              {selectedPresetId ? 'Update Preset' : 'Save Preset'}
              <button 
                className="preset-dialog-close"
                onClick={() => setShowSavePresetDialog(false)}
              >
                ×
              </button>
            </div>
            <div className="preset-dialog-body">
              <label htmlFor="preset-name">Preset Name:</label>
              <input
                id="preset-name"
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Enter preset name..."
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSavePreset();
                  } else if (e.key === 'Escape') {
                    setShowSavePresetDialog(false);
                  }
                }}
              />
            </div>
            <div className="preset-dialog-footer">
              <button 
                className="preset-dialog-cancel"
                onClick={() => setShowSavePresetDialog(false)}
              >
                Cancel
              </button>
              <button 
                className="preset-dialog-save"
                onClick={handleSavePreset}
                disabled={!presetName.trim()}
              >
                {selectedPresetId ? 'Update' : 'Save'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
});

ScreenerModule.displayName = 'ScreenerModule';