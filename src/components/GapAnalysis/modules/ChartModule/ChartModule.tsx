import React, { useState, useEffect, useRef } from 'react';
import { createChart, CandlestickSeries, LineSeries, HistogramSeries, UTCTimestamp } from 'lightweight-charts';
import { SessionHighlighting, createMarketSessionHighlighter } from '../../SessionHighlightPlugin';
import axios from 'axios';
import './ChartModule.css';

interface ChartModuleProps {
  symbol: string;
  date: string;
  previousClose?: number;
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
  splitAdjusted?: boolean;
  onSymbolChange?: (symbol: string) => void;
}

interface ChartDataResponse {
  symbol: string;
  date: string;
  chartData: {
    [timeframe: string]: any[];
  };
}

interface IntradayBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
  splitFactor?: number;
}

// Convert UTC time to timezone-adjusted time for display
function timeToTz(originalTime: string, timeZone: string): number {
  const utcDate = new Date(originalTime);
  
  const localTimeString = utcDate.toLocaleString('en-US', { 
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  
  const [datePart, timePart] = localTimeString.split(', ');
  const [month, day, year] = datePart.split('/');
  const [hour, minute, second] = timePart.split(':');
  
  const adjustedDate = new Date(Date.UTC(
    parseInt(year),
    parseInt(month) - 1,
    parseInt(day),
    parseInt(hour),
    parseInt(minute),
    parseInt(second)
  ));
  
  return adjustedDate.getTime() / 1000;
}

export const ChartModule: React.FC<ChartModuleProps> = ({ 
  symbol,
  date,
  previousClose,
  fontFamily = 'courier', 
  fontSize = 'medium',
  splitAdjusted: initialSplitAdjusted = true,
  onSymbolChange
}) => {
  const [intradayTimeframe, setIntradayTimeframe] = useState('1Day');
  const [chartData, setChartData] = useState<{ [timeframe: string]: IntradayBar[] }>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [splitAdjusted, setSplitAdjusted] = useState(initialSplitAdjusted);
  const [showExtendedHours, setShowExtendedHours] = useState(true);
  const [showSearchBox, setShowSearchBox] = useState(false);
  const [searchSymbol, setSearchSymbol] = useState('');
  
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const candlestickSeriesRef = useRef<any>(null);
  const isTransitioningRef = useRef<boolean>(false);
  const currentSymbolRef = useRef<string>(symbol);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Detect symbol changes
  useEffect(() => {
    if (currentSymbolRef.current !== symbol) {
      isTransitioningRef.current = true;
      currentSymbolRef.current = symbol;
    }
  }, [symbol]);

  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        setShowSearchBox(true);
        setSearchSymbol('');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Removed useEffect for focus - using autoFocus attribute instead

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchSymbol.trim()) {
      const newSymbol = searchSymbol.trim().toUpperCase();
      if (onSymbolChange) {
        onSymbolChange(newSymbol);
      }
      setShowSearchBox(false);
      setSearchSymbol('');
    }
  };

  const handleSearchCancel = () => {
    setShowSearchBox(false);
    setSearchSymbol('');
  };

  // Fetch chart data
  useEffect(() => {
    let cancelled = false;
    
    const fetchChartData = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const response = await axios.get<ChartDataResponse>('/api/chart-data', {
          params: {
            symbol: symbol,
            date: date
          }
        });
        
        // Only update chart data if we're not transitioning to a different symbol and not cancelled
        if (!cancelled && currentSymbolRef.current === symbol) {
          setChartData(response.data.chartData);
          isTransitioningRef.current = false;
        }
      } catch (err) {
        console.error('Error fetching chart data:', err);
        if (!cancelled && currentSymbolRef.current === symbol) {
          setError('Failed to load chart data');
        }
      } finally {
        if (!cancelled && currentSymbolRef.current === symbol) {
          setLoading(false);
        }
      }
    };

    fetchChartData();
    
    // Cleanup function to cancel operations if component unmounts or symbol changes
    return () => {
      cancelled = true;
    };
  }, [symbol, date]);

  // Get font settings
  const getFontSettings = () => {
    let fontFamilyStr = 'Courier New, monospace';
    if (fontFamily === 'courier') {
      fontFamilyStr = 'Courier New, monospace';
    } else if (fontFamily === 'consolas') {
      fontFamilyStr = 'Consolas, monospace';
    } else if (fontFamily === 'monaco') {
      fontFamilyStr = 'Monaco, monospace';
    }
    
    let fontSizeNum = 12;
    if (fontSize === 'small') {
      fontSizeNum = 10;
    } else if (fontSize === 'medium') {
      fontSizeNum = 12;
    } else if (fontSize === 'large') {
      fontSizeNum = 14;
    }
    
    return { fontFamily: fontFamilyStr, fontSize: fontSizeNum };
  };

  // Render chart
  useEffect(() => {
    // Skip rendering if we're transitioning between symbols
    if (isTransitioningRef.current) return;
    
    const data = chartData[intradayTimeframe];
    if (!chartContainerRef.current || !data || data.length === 0) return;

    // Clean up existing chart
    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
      candlestickSeriesRef.current = null;
    }

    // Create chart with Bloomberg terminal style
    const { fontFamily, fontSize } = getFontSettings();
    const chart = createChart(chartContainerRef.current!, {
      autoSize: true,
      layout: {
        background: { color: '#000000' },
        textColor: '#ffffff',
        fontFamily: fontFamily,
        fontSize: fontSize,
        panes: {
          separatorColor: '#444444',
          separatorHoverColor: '#666666',
          enableResize: true,
        },
      },
      grid: {
        vertLines: { color: '#333333', style: 2 },
        horzLines: { color: '#333333', style: 2 },
      },
      timeScale: {
        borderColor: '#333333',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 5,
        barSpacing: 6,
      },
      rightPriceScale: {
        borderColor: '#333333',
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
      },
      crosshair: {
        mode: 0, // Normal mode
        vertLine: {
          color: 'rgba(255, 255, 255, 0.25)',
          width: 4, // Maximum allowed width
          style: 0, // Solid
          labelBackgroundColor: 'rgba(255, 255, 255, 0.15)',
        },
        horzLine: {
          color: '#00ff00',
          width: 1,
          style: 2, // Dashed
          labelBackgroundColor: '#00ff00',
        },
      },
      localization: {
        locale: 'en-US',
        dateFormat: 'dd MMM \'yy',
      },
    });

    chartRef.current = chart;

    // Create candlestick series
    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#00ff00',
      downColor: '#ff0000',
      borderUpColor: '#00ff00',
      borderDownColor: '#ff0000',
      wickUpColor: '#00ff00',
      wickDownColor: '#ff0000',
      lastValueVisible: true,
      priceLineVisible: false,
    });

    candlestickSeriesRef.current = candlestickSeries;

    // Apply split adjustments if enabled
    // Filter out extended hours data if not showing them
    let filteredData = data;
    if (!showExtendedHours && intradayTimeframe !== '1Day' && intradayTimeframe !== '1Week') {
      filteredData = data.filter(bar => {
        // The bar.time is in ISO format, likely in UTC
        const barDate = new Date(bar.time);
        
        // Convert to Eastern Time components
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/New_York',
          hour: 'numeric',
          minute: 'numeric',
          hour12: false
        });
        
        const parts = formatter.formatToParts(barDate);
        const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0');
        const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0');
        
        // Calculate total minutes since midnight
        const totalMinutes = hour * 60 + minute;
        
        // Regular market hours are 9:30 AM - 4:00 PM ET (570-960 minutes)
        // Note: 4:00 PM is when market closes, so we want bars before 16:00
        return totalMinutes >= 570 && totalMinutes < 960;
      });
      
      console.log(`Filtered from ${data.length} to ${filteredData.length} bars (removed ${data.length - filteredData.length} extended hours bars)`);
    }
    
    let adjustedData = filteredData;
    let adjustedPreviousClose = previousClose || 0;
    
    if (splitAdjusted && (intradayTimeframe === '1Day' || intradayTimeframe === '1Week')) {
      const splits: { date: string; factor: number }[] = [];
      data.forEach(bar => {
        if (bar.splitFactor) {
          splits.push({ date: bar.time, factor: bar.splitFactor });
        }
      });
      
      
      splits.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      adjustedData = data.map((bar) => {
        const barDate = new Date(bar.time).getTime();
        let cumulativeFactor = 1;
        
        splits.forEach(split => {
          if (new Date(split.date).getTime() > barDate) {
            cumulativeFactor /= split.factor;
          }
        });
        
        return {
          ...bar,
          open: bar.open * cumulativeFactor,
          high: bar.high * cumulativeFactor,
          low: bar.low * cumulativeFactor,
          close: bar.close * cumulativeFactor,
        };
      });
      
      const gapDateMs = date ? new Date(date).getTime() : Date.now();
      let prevCloseFactor = 1;
      splits.forEach(split => {
        if (new Date(split.date).getTime() >= gapDateMs) {
          prevCloseFactor /= split.factor;
        }
      });
      adjustedPreviousClose = (previousClose || 0) * prevCloseFactor;
    }

    // Convert data to candlestick format with custom colors for premarket bars
    const candleData = adjustedData.map(bar => {
      const baseData = {
        time: timeToTz(bar.time, 'America/New_York') as UTCTimestamp,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      };
      
      // Add white color for premarket bars in daily timeframe
      if (intradayTimeframe === '1Day' && (bar as any).isPremarket) {
        return {
          ...baseData,
          color: '#ffffff',
          borderColor: '#ffffff',
          wickColor: '#ffffff'
        };
      }
      
      return baseData;
    });

    candlestickSeries.setData(candleData);

    // Add session highlighting for premarket and after-hours
    const sessionHighlighting = new SessionHighlighting(createMarketSessionHighlighter());
    candlestickSeries.attachPrimitive(sessionHighlighting);

    // Create and position a legend container
    const legendContainer = document.createElement('div');
    legendContainer.style.position = 'absolute';
    legendContainer.style.left = '12px';
    legendContainer.style.top = '12px';
    legendContainer.style.zIndex = '1000';
    legendContainer.style.fontFamily = fontFamily;
    legendContainer.style.fontSize = `${fontSize}px`;
    legendContainer.style.color = '#ffffff';
    legendContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
    legendContainer.style.padding = '8px';
    legendContainer.style.borderRadius = '4px';
    legendContainer.style.border = '1px solid #333333';
    legendContainer.style.display = 'none';
    chartContainerRef.current.appendChild(legendContainer);

    // Subscribe to crosshair move events
    chart.subscribeCrosshairMove((param) => {
      if (
        param.point === undefined ||
        !param.time ||
        param.point.x < 0 ||
        param.point.y < 0
      ) {
        legendContainer.style.display = 'none';
      } else {
        const data = param.seriesData.get(candlestickSeries) as any;
        if (data) {
          
          // Calculate percentage change from previous close
          // For intraday charts, use the gap day's previous close
          // For daily/weekly charts, find the previous bar
          let changePercent = '0.00';
          let changeColor = '#ffffff';
          
          if (intradayTimeframe !== '1Day' && intradayTimeframe !== '1Week' && adjustedPreviousClose) {
            // For intraday, compare to previous day's close
            changePercent = ((data.close - adjustedPreviousClose) / adjustedPreviousClose * 100).toFixed(2);
            changeColor = data.close >= adjustedPreviousClose ? '#00ff00' : '#ff4444';
          } else {
            // For daily/weekly, find previous bar
            const currentIndex = candleData.findIndex(bar => bar.time === data.time);
            if (currentIndex > 0) {
              const prevClose = candleData[currentIndex - 1].close;
              changePercent = ((data.close - prevClose) / prevClose * 100).toFixed(2);
              changeColor = data.close >= prevClose ? '#00ff00' : '#ff4444';
            } else {
              // No previous bar, compare to open
              changePercent = ((data.close - data.open) / data.open * 100).toFixed(2);
              changeColor = data.close >= data.open ? '#00ff00' : '#ff4444';
            }
          }
          
          // Find corresponding volume data
          const volumeData = param.seriesData.get(volumeSeries) as any;
          let volStr = '';
          if (volumeData) {
            volStr = volumeData.value >= 1e6 
              ? `${(volumeData.value / 1e6).toFixed(1)}M`
              : `${Math.round(volumeData.value / 1e3)}K`;
          }
          
          legendContainer.innerHTML = `
            <div style="display: flex; gap: 10px; align-items: center;">
              <span style="font-weight: bold;">${symbol}</span>
              <span style="color: #999999;">O:</span><span>${data.open.toFixed(2)}</span>
              <span style="color: #999999;">H:</span><span>${data.high.toFixed(2)}</span>
              <span style="color: #999999;">L:</span><span>${data.low.toFixed(2)}</span>
              <span style="color: #999999;">C:</span><span style="color: ${changeColor}">${data.close.toFixed(2)}</span>
              <span style="color: ${changeColor}">(${changePercent}%)</span>
              ${volStr ? `<span style="color: #999999;">V:</span><span>${volStr}</span>` : ''}
            </div>
          `;
          legendContainer.style.display = 'block';
        } else {
          legendContainer.style.display = 'none';
        }
      }
    });

    // Calculate EMA function
    function calculateEMA(data: { time: UTCTimestamp; close: number }[], period: number): { time: UTCTimestamp; value?: number }[] {
      const emaData: { time: UTCTimestamp; value?: number }[] = [];
      const multiplier = 2 / (period + 1);
      
      for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
          emaData.push({ time: data[i].time });
        } else if (i === period - 1) {
          let sum = 0;
          for (let j = 0; j < period; j++) {
            sum += data[i - j].close;
          }
          const sma = sum / period;
          emaData.push({ time: data[i].time, value: sma });
        } else {
          const previousEMA = emaData[i - 1].value!;
          const ema = (data[i].close - previousEMA) * multiplier + previousEMA;
          emaData.push({ time: data[i].time, value: ema });
        }
      }
      return emaData;
    }

    // Add VWAP for intraday charts, EMAs for daily/weekly
    if (intradayTimeframe !== '1Day' && intradayTimeframe !== '1Week') {
      // Intraday: Add VWAP
      const vwapData: { time: UTCTimestamp; value: number }[] = [];
      let currentDay = '';
      let dayVolume = 0;
      let dayPV = 0;
      
      adjustedData.forEach((bar) => {
        const barDate = new Date(bar.time);
        const barDateStr = barDate.toLocaleDateString('en-US', { timeZone: 'America/New_York' });
        
        if (barDateStr !== currentDay) {
          currentDay = barDateStr;
          dayVolume = 0;
          dayPV = 0;
        }
        
        dayVolume += bar.volume;
        dayPV += bar.vwap * bar.volume;
        
        const vwap = dayVolume > 0 ? dayPV / dayVolume : bar.vwap;
        
        vwapData.push({
          time: timeToTz(bar.time, 'America/New_York') as UTCTimestamp,
          value: vwap,
        });
      });

      const vwapSeries = chart.addSeries(LineSeries, {
        color: '#ffaa00',
        lineWidth: 1,
        lastValueVisible: true,
        priceLineVisible: false,
      });
      vwapSeries.setData(vwapData);
    } else {
      // Daily/Weekly: Add EMAs
      const ema10Data = calculateEMA(candleData, 10);
      
      const ema10Series = chart.addSeries(LineSeries, {
        color: '#00ff00',
        lineWidth: 1,
        lastValueVisible: true,
        priceLineVisible: false,
      });
      ema10Series.setData(ema10Data);
      
      if (intradayTimeframe === '1Day') {
        const ema20Data = calculateEMA(candleData, 20);
        const ema65Data = calculateEMA(candleData, 65);
        
        const ema20Series = chart.addSeries(LineSeries, {
          color: '#ff0000',
          lineWidth: 1,
          lastValueVisible: true,
          priceLineVisible: false,
        });
        ema20Series.setData(ema20Data);
        
        const ema65Series = chart.addSeries(LineSeries, {
          color: '#ffffff',
          lineWidth: 1,
          lastValueVisible: true,
          priceLineVisible: false,
        });
        ema65Series.setData(ema65Data);
      } else if (intradayTimeframe === '1Week') {
        const ema40Data = calculateEMA(candleData, 40);
        
        const ema40Series = chart.addSeries(LineSeries, {
          color: '#ff0000',
          lineWidth: 1,
          lastValueVisible: true,
          priceLineVisible: false,
        });
        ema40Series.setData(ema40Data);
      }
    }

    // Add volume histogram in a separate pane (pane index 1)
    const volumeSeries = chart.addSeries(HistogramSeries, {
      color: '#333333',
      priceFormat: {
        type: 'custom',
        formatter: (price: number) => {
          if (price >= 1e6) {
            return `${(price / 1e6).toFixed(1)}M`;
          } else if (price >= 1e3) {
            return `${Math.round(price / 1e3)}K`;
          }
          return Math.round(price).toString();
        },
      },
      priceScaleId: '',
      lastValueVisible: true,
      priceLineVisible: false,
    }, 1); // Pane index 1 for separate volume pane

    const volumeData = adjustedData.map(bar => ({
      time: timeToTz(bar.time, 'America/New_York') as UTCTimestamp,
      value: bar.volume,
      color: intradayTimeframe === '1Day' && (bar as any).isPremarket 
        ? '#ffffff' 
        : bar.close >= bar.open ? '#00ff00' : '#ff0000',
    }));

    volumeSeries.setData(volumeData);

    // Set volume pane height to 20% of total
    const panes = chart.panes();
    if (panes.length > 1) {
      // Set the volume pane (index 1) to 80px height
      panes[1].setHeight(80);
    }

    // Set initial visible range based on date
    if (date && candleData.length > 0) {
      const screenWidth = window.innerWidth;
      let targetBars: number;
      
      if (screenWidth <= 480) {
        targetBars = 100;
      } else if (screenWidth <= 768) {
        targetBars = 150;
      } else if (screenWidth <= 1024) {
        targetBars = 200;
      } else {
        targetBars = 300;
      }
      
      if (intradayTimeframe === '1Day' || intradayTimeframe === '1Week') {
        // Find the index of the bar that matches our target date
        let gapIndex = -1;
        
        if (intradayTimeframe === '1Week') {
          // For weekly bars, find the bar that contains our target date
          gapIndex = candleData.findIndex((bar) => {
            const barDate = new Date(bar.time * 1000);
            const barDateStr = `${barDate.getUTCFullYear()}-${String(barDate.getUTCMonth() + 1).padStart(2, '0')}-${String(barDate.getUTCDate()).padStart(2, '0')}`;
            
            // For weekly, check if this week contains our date
            const targetDate = new Date(date);
            const barDateObj = new Date(barDateStr);
            const daysDiff = Math.abs((targetDate.getTime() - barDateObj.getTime()) / (1000 * 60 * 60 * 24));
            
            return daysDiff < 7 && barDateStr <= date;
          });
        } else {
          // For daily bars, exact match
          gapIndex = candleData.findIndex((bar) => {
            const barDate = new Date(bar.time * 1000);
            const barDateStr = `${barDate.getUTCFullYear()}-${String(barDate.getUTCMonth() + 1).padStart(2, '0')}-${String(barDate.getUTCDate()).padStart(2, '0')}`;
            return barDateStr === date;
          });
        }
        
        if (gapIndex !== -1) {
          // Calculate how many bars to show
          const barsToShow = Math.min(targetBars, gapIndex + 1);
          const fromTime = candleData[Math.max(0, gapIndex - barsToShow + 1)].time;
          const toTime = candleData[gapIndex].time;
          
          // Use setVisibleRange with exact timestamps
          chart.timeScale().setVisibleRange({
            from: fromTime,
            to: toTime
          });
        } else {
          chart.timeScale().fitContent();
        }
      } else {
        // For intraday charts, find the 4:00 PM bar of the requested day
        const targetDateStr = date;
        let closingBarIndex = -1;
        
        // Find the last bar of the target day (should be around 4:00 PM)
        for (let i = candleData.length - 1; i >= 0; i--) {
          const barDate = new Date(candleData[i].time * 1000);
          const barDateStr = `${barDate.getUTCFullYear()}-${String(barDate.getUTCMonth() + 1).padStart(2, '0')}-${String(barDate.getUTCDate()).padStart(2, '0')}`;
          
          if (barDateStr === targetDateStr) {
            // For intraday, we want the bar closest to 4:00 PM ET (20:00 UTC during standard time, 21:00 UTC during daylight time)
            // But let's just find the last bar of the day
            closingBarIndex = i;
            // Keep looking backwards to find all bars from this day
            while (i > 0) {
              const prevBarDate = new Date(candleData[i - 1].time * 1000);
              const prevBarDateStr = `${prevBarDate.getUTCFullYear()}-${String(prevBarDate.getUTCMonth() + 1).padStart(2, '0')}-${String(prevBarDate.getUTCDate()).padStart(2, '0')}`;
              if (prevBarDateStr !== targetDateStr) {
                break;
              }
              i--;
            }
            break;
          }
        }
        
        if (closingBarIndex !== -1) {
          // Calculate how many bars to show before the closing bar
          const barsToShow = Math.min(targetBars, closingBarIndex + 1);
          const fromIndex = Math.max(0, closingBarIndex - barsToShow + 1);
          
          chart.timeScale().setVisibleRange({
            from: candleData[fromIndex].time,
            to: candleData[closingBarIndex].time
          });
        } else {
          chart.timeScale().fitContent();
        }
      }
    } else {
      chart.timeScale().fitContent();
    }

    // Cleanup
    return () => {
      if (chart) {
        try {
          // Remove legend container
          const legendElements = chartContainerRef.current?.querySelectorAll('div[style*="position: absolute"]');
          legendElements?.forEach(el => {
            if (el.textContent?.includes(symbol)) {
              el.remove();
            }
          });
          chart.remove();
        } catch (error) {
          console.warn('Chart removal failed:', error);
        }
        chartRef.current = null;
        candlestickSeriesRef.current = null;
      }
    };
  }, [chartData, intradayTimeframe, previousClose, date, fontFamily, fontSize, splitAdjusted, symbol, showExtendedHours]);

  const handleTimeframeChange = (timeframe: string) => {
    setIntradayTimeframe(timeframe);
  };

  const timeframes = [
    { label: '1m', value: '1Min' },
    { label: '5m', value: '5Min' },
    { label: '15m', value: '15Min' },
    { label: '30m', value: '30Min' },
    { label: '1D', value: '1Day' },
    { label: '1W', value: '1Week' },
  ];

  if (loading) {
    return (
      <div className="chart-module-content">
        <div className="module-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">
            Loading chart data
            <span className="loading-dots"></span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="chart-module-content">
        <div className="error">{error}</div>
      </div>
    );
  }

  return (
    <div className="chart-module-content">
      {showSearchBox && (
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
                className="search-input"
                autoFocus
              />
              <div className="search-info">
                Press Enter to search • Esc to cancel • Date: {date}
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="chart-header">
        <div className="timeframe-switcher">
          {timeframes.map(tf => (
            <button
              key={tf.value}
              className={`timeframe-btn ${intradayTimeframe === tf.value ? 'active' : ''}`}
              onClick={() => handleTimeframeChange(tf.value)}
            >
              {tf.label}
            </button>
          ))}
        </div>
        <div className="chart-controls">
          {(intradayTimeframe === '1Day' || intradayTimeframe === '1Week') && (
            <label className="split-adjusted-toggle">
              <input 
                type="checkbox" 
                checked={splitAdjusted} 
                onChange={(e) => setSplitAdjusted(e.target.checked)}
              />
              Split-Adjusted
            </label>
          )}
          {intradayTimeframe !== '1Day' && intradayTimeframe !== '1Week' && (
            <label className="extended-hours-toggle">
              <input 
                type="checkbox" 
                checked={showExtendedHours} 
                onChange={(e) => setShowExtendedHours(e.target.checked)}
              />
              Extended Hours
            </label>
          )}
        </div>
      </div>
      <div ref={chartContainerRef} className="chart-wrapper" style={{ flex: 1 }} />
    </div>
  );
};