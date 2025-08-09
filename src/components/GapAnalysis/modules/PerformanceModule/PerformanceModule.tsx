import React, { useState, useEffect, useMemo } from 'react';
import { performanceService, CatalystEvent } from '../../../../services/performanceService';
import './PerformanceModule.css';

interface PerformanceModuleProps {
  symbol: string;
  endDate: string; // The gap date - only show catalysts up to this date
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
  showTechnicalData?: boolean;
}

interface ColumnVisibility {
  tradingDate: boolean;
  eventDate: boolean;
  time: boolean;
  type: boolean;
  prevClose: boolean;
  open: boolean;
  high: boolean;
  low: boolean;
  close: boolean;
  vwap: boolean;
  gapPercent: boolean;
  dayChange: boolean;
  openToLow: boolean;
  volume: boolean;
  dollarVolume: boolean;
  avgVolume: boolean;
  avgDollarVolume: boolean;
  rvol: boolean;
  pmGap: boolean;
  pmVolume: boolean;
  pmDollarVolume: boolean;
  perf2d: boolean;
  perf1w: boolean;
  perf2w: boolean;
  perf4w: boolean;
  perf12w: boolean;
}

export const PerformanceModule: React.FC<PerformanceModuleProps> = ({ 
  symbol, 
  endDate, 
  fontFamily, 
  fontSize, 
  showTechnicalData = true 
}) => {
  const [catalysts, setCatalysts] = useState<CatalystEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [showColumnFilter, setShowColumnFilter] = useState(false);
  const [sortColumn, setSortColumn] = useState<string>('tradingDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  
  // Column visibility state with localStorage persistence
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibility>(() => {
    const saved = localStorage.getItem('performanceColumnVisibility');
    return saved ? JSON.parse(saved) : {
      tradingDate: true,
      eventDate: true,
      time: true,
      type: true,
      prevClose: true,
      open: true,
      high: true,
      low: true,
      close: true,
      vwap: false,
      gapPercent: true,
      dayChange: true,
      openToLow: true,
      volume: true,
      dollarVolume: true,
      avgVolume: false,
      avgDollarVolume: false,
      rvol: true,
      pmGap: true,
      pmVolume: true,
      pmDollarVolume: false,
      perf2d: true,
      perf1w: true,
      perf2w: false,
      perf4w: false,
      perf12w: false
    };
  });

  useEffect(() => {
    fetchCatalystDates();
  }, [symbol, endDate]);

  useEffect(() => {
    localStorage.setItem('performanceColumnVisibility', JSON.stringify(columnVisibility));
  }, [columnVisibility]);

  const fetchCatalystDates = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch with or without technical data based on prop
      const response = showTechnicalData 
        ? await performanceService.getCatalystDatesWithTechnical(symbol, undefined, endDate)
        : await performanceService.getCatalystDates(symbol, undefined, endDate);
      
      setCatalysts(response.catalysts);
      setDateRange({ start: response.startDate, end: response.endDate });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch catalyst dates');
      console.error('Error fetching catalyst dates:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleColumn = (column: keyof ColumnVisibility) => {
    setColumnVisibility(prev => ({
      ...prev,
      [column]: !prev[column]
    }));
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('desc');
    }
  };

  // Sort catalysts based on current sort column and direction
  const sortedCatalysts = useMemo(() => {
    const sorted = [...catalysts];
    sorted.sort((a, b) => {
      let aVal: any, bVal: any;
      
      switch (sortColumn) {
        case 'tradingDate':
          aVal = new Date(a.date).getTime();
          bVal = new Date(b.date).getTime();
          break;
        case 'eventDate':
          aVal = new Date(a.eventDate).getTime();
          bVal = new Date(b.eventDate).getTime();
          break;
        case 'time':
          aVal = a.eventTime;
          bVal = b.eventTime;
          break;
        case 'type':
          aVal = a.type;
          bVal = b.type;
          break;
        case 'gapPercent':
          aVal = a.technicalData?.gapPercentage || 0;
          bVal = b.technicalData?.gapPercentage || 0;
          break;
        case 'dayChange':
          aVal = a.technicalData?.dayChangePercentage || 0;
          bVal = b.technicalData?.dayChangePercentage || 0;
          break;
        case 'volume':
          aVal = a.technicalData?.volume || 0;
          bVal = b.technicalData?.volume || 0;
          break;
        case 'dollarVolume':
          aVal = a.technicalData?.dollarVolume || 0;
          bVal = b.technicalData?.dollarVolume || 0;
          break;
        case 'rvol':
          aVal = a.technicalData?.rvol || 0;
          bVal = b.technicalData?.rvol || 0;
          break;
        case 'prevClose':
          aVal = a.technicalData?.previousClose || 0;
          bVal = b.technicalData?.previousClose || 0;
          break;
        case 'open':
          aVal = a.technicalData?.open || 0;
          bVal = b.technicalData?.open || 0;
          break;
        case 'high':
          aVal = a.technicalData?.high || 0;
          bVal = b.technicalData?.high || 0;
          break;
        case 'low':
          aVal = a.technicalData?.low || 0;
          bVal = b.technicalData?.low || 0;
          break;
        case 'close':
          aVal = a.technicalData?.close || 0;
          bVal = b.technicalData?.close || 0;
          break;
        case 'vwap':
          aVal = a.technicalData?.vwap || 0;
          bVal = b.technicalData?.vwap || 0;
          break;
        case 'openToLow':
          aVal = a.technicalData?.openToLowPercentage || 0;
          bVal = b.technicalData?.openToLowPercentage || 0;
          break;
        case 'avgVolume':
          aVal = a.technicalData?.avgVolume20 || 0;
          bVal = b.technicalData?.avgVolume20 || 0;
          break;
        case 'avgDollarVolume':
          aVal = a.technicalData?.avgDollarVolume20 || 0;
          bVal = b.technicalData?.avgDollarVolume20 || 0;
          break;
        case 'pmGap':
          aVal = a.technicalData?.premarketGapPercentage || 0;
          bVal = b.technicalData?.premarketGapPercentage || 0;
          break;
        case 'pmVolume':
          aVal = a.technicalData?.premarketVolume || 0;
          bVal = b.technicalData?.premarketVolume || 0;
          break;
        case 'pmDollarVolume':
          aVal = a.technicalData?.premarketDollarVolume || 0;
          bVal = b.technicalData?.premarketDollarVolume || 0;
          break;
        case 'perf2d':
          aVal = a.technicalData?.performance2d || 0;
          bVal = b.technicalData?.performance2d || 0;
          break;
        case 'perf1w':
          aVal = a.technicalData?.performance1w || 0;
          bVal = b.technicalData?.performance1w || 0;
          break;
        case 'perf2w':
          aVal = a.technicalData?.performance2w || 0;
          bVal = b.technicalData?.performance2w || 0;
          break;
        case 'perf4w':
          aVal = a.technicalData?.performance4w || 0;
          bVal = b.technicalData?.performance4w || 0;
          break;
        case 'perf12w':
          aVal = a.technicalData?.performance12w || 0;
          bVal = b.technicalData?.performance12w || 0;
          break;
        default:
          aVal = 0;
          bVal = 0;
      }
      
      if (sortDirection === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });
    
    return sorted;
  }, [catalysts, sortColumn, sortDirection]);

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const formatTime = (time: string): string => {
    switch (time) {
      case 'pre-market':
        return 'BMO';
      case 'after-hours':
        return 'AMC';
      case 'during-market':
        return 'During';
      default:
        return 'Unknown';
    }
  };

  const formatVolume = (volume?: number): string => {
    if (volume === undefined || volume === null) return '-';
    if (volume >= 1e9) return `${(volume / 1e9).toFixed(2)}B`;
    if (volume >= 1e6) return `${(volume / 1e6).toFixed(2)}M`;
    if (volume >= 1e3) return `${(volume / 1e3).toFixed(2)}K`;
    return volume.toFixed(0);
  };

  const formatCurrency = (amount?: number): string => {
    if (amount === undefined || amount === null) return '-';
    return `$${amount.toFixed(2)}`;
  };

  const formatDollarVolume = (amount?: number): string => {
    if (amount === undefined || amount === null) return '-';
    if (amount >= 1e9) return `$${(amount / 1e9).toFixed(2)}B`;
    if (amount >= 1e6) return `$${(amount / 1e6).toFixed(2)}M`;
    if (amount >= 1e3) return `$${(amount / 1e3).toFixed(2)}K`;
    return `$${amount.toFixed(0)}`;
  };

  const formatPercent = (value?: number): string => {
    if (value === undefined || value === null) return '-';
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  if (loading) {
    return (
      <div className="performance-module-content">
        <div className="module-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">
            Loading performance data for {symbol}
            <span className="loading-dots"></span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !catalysts.length) {
    return (
      <div className="performance-module-content">
        <div className="module-placeholder error">
          <h4>No Performance Data Available</h4>
          <p>{error || `No catalyst events found for ${symbol}`}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`performance-module-content font-${fontFamily} text-${fontSize}`}>
      <div className="performance-controls">
        <div className="performance-summary">
          <span>Total Events: {catalysts.length}</span>
          <span className="separator">|</span>
          <span>Earnings: {catalysts.filter(c => c.type.includes('earnings')).length}</span>
          <span className="separator">|</span>
          <span>With Guidance: {catalysts.filter(c => c.type === 'earnings+guidance').length}</span>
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
                
                <div className="column-filter-section">Event Info</div>
                <label>
                  <input
                    type="checkbox"
                    checked={columnVisibility.tradingDate}
                    onChange={() => toggleColumn('tradingDate')}
                  />
                  Trading Date
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={columnVisibility.eventDate}
                    onChange={() => toggleColumn('eventDate')}
                  />
                  Event Date
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={columnVisibility.time}
                    onChange={() => toggleColumn('time')}
                  />
                  Time
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={columnVisibility.type}
                    onChange={() => toggleColumn('type')}
                  />
                  Type
                </label>
                
                {showTechnicalData && (
                  <>
                    <div className="column-filter-section">Price Data</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.prevClose}
                        onChange={() => toggleColumn('prevClose')}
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
                    
                    <div className="column-filter-section">Movement</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.gapPercent}
                        onChange={() => toggleColumn('gapPercent')}
                      />
                      Gap %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.dayChange}
                        onChange={() => toggleColumn('dayChange')}
                      />
                      Day Δ%
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.openToLow}
                        onChange={() => toggleColumn('openToLow')}
                      />
                      O to L %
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
                        checked={columnVisibility.avgVolume}
                        onChange={() => toggleColumn('avgVolume')}
                      />
                      Avg Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.avgDollarVolume}
                        onChange={() => toggleColumn('avgDollarVolume')}
                      />
                      Avg $ Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.rvol}
                        onChange={() => toggleColumn('rvol')}
                      />
                      RVOL
                    </label>
                    
                    <div className="column-filter-section">Pre-Market</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.pmGap}
                        onChange={() => toggleColumn('pmGap')}
                      />
                      PM Gap %
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.pmVolume}
                        onChange={() => toggleColumn('pmVolume')}
                      />
                      PM Volume
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.pmDollarVolume}
                        onChange={() => toggleColumn('pmDollarVolume')}
                      />
                      PM $ Volume
                    </label>
                    
                    <div className="column-filter-section">Performance</div>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.perf2d}
                        onChange={() => toggleColumn('perf2d')}
                      />
                      +2d
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.perf1w}
                        onChange={() => toggleColumn('perf1w')}
                      />
                      +1w
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.perf2w}
                        onChange={() => toggleColumn('perf2w')}
                      />
                      +2w
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.perf4w}
                        onChange={() => toggleColumn('perf4w')}
                      />
                      +4w
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={columnVisibility.perf12w}
                        onChange={() => toggleColumn('perf12w')}
                      />
                      +12w
                    </label>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="performance-results">
        <div className="results-table-wrapper">
          <div className="results-table-container">
            <table className="results-table">
              <thead>
                <tr>
                  {columnVisibility.tradingDate && (
                    <th className="sortable" onClick={() => handleSort('tradingDate')}>
                      Trading Date {sortColumn === 'tradingDate' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                  )}
                  {columnVisibility.eventDate && (
                    <th className="sortable" onClick={() => handleSort('eventDate')}>
                      Event Date {sortColumn === 'eventDate' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                  )}
                  {columnVisibility.time && (
                    <th className="sortable" onClick={() => handleSort('time')}>
                      Time {sortColumn === 'time' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                  )}
                  {columnVisibility.type && (
                    <th className="sortable" onClick={() => handleSort('type')}>
                      Type {sortColumn === 'type' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                  )}
                  {showTechnicalData && (
                    <>
                      {columnVisibility.prevClose && (
                        <th className="sortable" onClick={() => handleSort('prevClose')}>
                          Prev Close {sortColumn === 'prevClose' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.open && (
                        <th className="sortable" onClick={() => handleSort('open')}>
                          Open {sortColumn === 'open' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.high && (
                        <th className="sortable" onClick={() => handleSort('high')}>
                          High {sortColumn === 'high' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.low && (
                        <th className="sortable" onClick={() => handleSort('low')}>
                          Low {sortColumn === 'low' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.close && (
                        <th className="sortable" onClick={() => handleSort('close')}>
                          Close {sortColumn === 'close' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.vwap && (
                        <th className="sortable" onClick={() => handleSort('vwap')}>
                          VWAP {sortColumn === 'vwap' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.gapPercent && (
                        <th className="sortable" onClick={() => handleSort('gapPercent')}>
                          Gap % {sortColumn === 'gapPercent' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.dayChange && (
                        <th className="sortable" onClick={() => handleSort('dayChange')}>
                          Day Δ% {sortColumn === 'dayChange' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.openToLow && (
                        <th className="sortable" onClick={() => handleSort('openToLow')}>
                          O to L % {sortColumn === 'openToLow' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.volume && (
                        <th className="sortable" onClick={() => handleSort('volume')}>
                          Vol {sortColumn === 'volume' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.dollarVolume && (
                        <th className="sortable" onClick={() => handleSort('dollarVolume')}>
                          $ Vol {sortColumn === 'dollarVolume' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.avgVolume && (
                        <th className="sortable" onClick={() => handleSort('avgVolume')}>
                          Avg Vol {sortColumn === 'avgVolume' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.avgDollarVolume && (
                        <th className="sortable" onClick={() => handleSort('avgDollarVolume')}>
                          Avg $ Vol {sortColumn === 'avgDollarVolume' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.rvol && (
                        <th className="sortable" onClick={() => handleSort('rvol')}>
                          RVOL {sortColumn === 'rvol' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.pmGap && (
                        <th className="sortable" onClick={() => handleSort('pmGap')}>
                          PM Gap % {sortColumn === 'pmGap' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.pmVolume && (
                        <th className="sortable" onClick={() => handleSort('pmVolume')}>
                          PM Vol {sortColumn === 'pmVolume' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.pmDollarVolume && (
                        <th className="sortable" onClick={() => handleSort('pmDollarVolume')}>
                          PM $ Vol {sortColumn === 'pmDollarVolume' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.perf2d && (
                        <th className="sortable" onClick={() => handleSort('perf2d')}>
                          +2d {sortColumn === 'perf2d' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.perf1w && (
                        <th className="sortable" onClick={() => handleSort('perf1w')}>
                          +1w {sortColumn === 'perf1w' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.perf2w && (
                        <th className="sortable" onClick={() => handleSort('perf2w')}>
                          +2w {sortColumn === 'perf2w' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.perf4w && (
                        <th className="sortable" onClick={() => handleSort('perf4w')}>
                          +4w {sortColumn === 'perf4w' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                      {columnVisibility.perf12w && (
                        <th className="sortable" onClick={() => handleSort('perf12w')}>
                          +12w {sortColumn === 'perf12w' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      )}
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {sortedCatalysts.map((event, index) => (
                  <tr key={index}>
                    {columnVisibility.tradingDate && <td>{formatDate(event.date)}</td>}
                    {columnVisibility.eventDate && <td>{formatDate(event.eventDate)}</td>}
                    {columnVisibility.time && <td className="time-cell">{formatTime(event.eventTime)}</td>}
                    {columnVisibility.type && (
                      <td className="type-cell">
                        {event.type === 'earnings+guidance' ? 'Earnings+Guidance' : 
                         event.type.charAt(0).toUpperCase() + event.type.slice(1)}
                      </td>
                    )}
                    {showTechnicalData && event.technicalData && (
                      <>
                        {columnVisibility.prevClose && <td>{formatCurrency(event.technicalData.previousClose)}</td>}
                        {columnVisibility.open && <td>{formatCurrency(event.technicalData.open)}</td>}
                        {columnVisibility.high && <td>{formatCurrency(event.technicalData.high)}</td>}
                        {columnVisibility.low && <td>{formatCurrency(event.technicalData.low)}</td>}
                        {columnVisibility.close && <td>{formatCurrency(event.technicalData.close)}</td>}
                        {columnVisibility.vwap && <td>{formatCurrency(event.technicalData.vwap)}</td>}
                        {columnVisibility.gapPercent && (
                          <td className={event.technicalData.gapPercentage > 0 ? 'positive' : 'negative'}>
                            {formatPercent(event.technicalData.gapPercentage)}
                          </td>
                        )}
                        {columnVisibility.dayChange && (
                          <td className={event.technicalData.dayChangePercentage > 0 ? 'positive' : 'negative'}>
                            {formatPercent(event.technicalData.dayChangePercentage)}
                          </td>
                        )}
                        {columnVisibility.openToLow && (
                          <td className={event.technicalData.openToLowPercentage < 0 ? 'negative' : ''}>
                            {formatPercent(event.technicalData.openToLowPercentage)}
                          </td>
                        )}
                        {columnVisibility.volume && <td>{formatVolume(event.technicalData.volume)}</td>}
                        {columnVisibility.dollarVolume && <td>{formatDollarVolume(event.technicalData.dollarVolume)}</td>}
                        {columnVisibility.avgVolume && <td>{formatVolume(event.technicalData.avgVolume20)}</td>}
                        {columnVisibility.avgDollarVolume && <td>{formatDollarVolume(event.technicalData.avgDollarVolume20)}</td>}
                        {columnVisibility.rvol && <td>{event.technicalData.rvol ? `${event.technicalData.rvol.toFixed(2)}x` : '-'}</td>}
                        {columnVisibility.pmGap && (
                          <td className={
                            event.technicalData.premarketGapPercentage && event.technicalData.premarketGapPercentage > 0 
                              ? 'positive' 
                              : event.technicalData.premarketGapPercentage && event.technicalData.premarketGapPercentage < 0 
                                ? 'negative' 
                                : ''
                          }>
                            {formatPercent(event.technicalData.premarketGapPercentage)}
                          </td>
                        )}
                        {columnVisibility.pmVolume && <td>{formatVolume(event.technicalData.premarketVolume)}</td>}
                        {columnVisibility.pmDollarVolume && <td>{formatDollarVolume(event.technicalData.premarketDollarVolume)}</td>}
                        {columnVisibility.perf2d && (
                          <td className={
                            event.technicalData.performance2d && event.technicalData.performance2d > 0 
                              ? 'positive' 
                              : event.technicalData.performance2d && event.technicalData.performance2d < 0 
                                ? 'negative' 
                                : ''
                          }>
                            {formatPercent(event.technicalData.performance2d)}
                          </td>
                        )}
                        {columnVisibility.perf1w && (
                          <td className={
                            event.technicalData.performance1w && event.technicalData.performance1w > 0 
                              ? 'positive' 
                              : event.technicalData.performance1w && event.technicalData.performance1w < 0 
                                ? 'negative' 
                                : ''
                          }>
                            {formatPercent(event.technicalData.performance1w)}
                          </td>
                        )}
                        {columnVisibility.perf2w && (
                          <td className={
                            event.technicalData.performance2w && event.technicalData.performance2w > 0 
                              ? 'positive' 
                              : event.technicalData.performance2w && event.technicalData.performance2w < 0 
                                ? 'negative' 
                                : ''
                          }>
                            {formatPercent(event.technicalData.performance2w)}
                          </td>
                        )}
                        {columnVisibility.perf4w && (
                          <td className={
                            event.technicalData.performance4w && event.technicalData.performance4w > 0 
                              ? 'positive' 
                              : event.technicalData.performance4w && event.technicalData.performance4w < 0 
                                ? 'negative' 
                                : ''
                          }>
                            {formatPercent(event.technicalData.performance4w)}
                          </td>
                        )}
                        {columnVisibility.perf12w && (
                          <td className={
                            event.technicalData.performance12w && event.technicalData.performance12w > 0 
                              ? 'positive' 
                              : event.technicalData.performance12w && event.technicalData.performance12w < 0 
                                ? 'negative' 
                                : ''
                          }>
                            {formatPercent(event.technicalData.performance12w)}
                          </td>
                        )}
                      </>
                    )}
                    {showTechnicalData && !event.technicalData && (
                      <>
                        {columnVisibility.prevClose && <td>-</td>}
                        {columnVisibility.open && <td>-</td>}
                        {columnVisibility.high && <td>-</td>}
                        {columnVisibility.low && <td>-</td>}
                        {columnVisibility.close && <td>-</td>}
                        {columnVisibility.vwap && <td>-</td>}
                        {columnVisibility.gapPercent && <td>-</td>}
                        {columnVisibility.dayChange && <td>-</td>}
                        {columnVisibility.openToLow && <td>-</td>}
                        {columnVisibility.volume && <td>-</td>}
                        {columnVisibility.dollarVolume && <td>-</td>}
                        {columnVisibility.avgVolume && <td>-</td>}
                        {columnVisibility.avgDollarVolume && <td>-</td>}
                        {columnVisibility.rvol && <td>-</td>}
                        {columnVisibility.pmGap && <td>-</td>}
                        {columnVisibility.pmVolume && <td>-</td>}
                        {columnVisibility.pmDollarVolume && <td>-</td>}
                        {columnVisibility.perf2d && <td>-</td>}
                        {columnVisibility.perf1w && <td>-</td>}
                        {columnVisibility.perf2w && <td>-</td>}
                        {columnVisibility.perf4w && <td>-</td>}
                        {columnVisibility.perf12w && <td>-</td>}
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};