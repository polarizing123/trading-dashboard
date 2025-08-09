import React, { useEffect, useRef } from 'react';
import { createChart, CandlestickSeries, LineSeries, HistogramSeries, UTCTimestamp } from 'lightweight-charts';
import { IntradayBar } from '../../types/gapAnalysis';
import { SessionHighlighting, createMarketSessionHighlighter } from './SessionHighlightPlugin';

interface IntradayChartProps {
  data: IntradayBar[];
  symbol: string;
  previousClose: number;
  onTimeframeChange?: (timeframe: string) => void;
  currentTimeframe?: string;
  gapDate?: string;
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
  splitAdjusted?: boolean;
}

// Convert UTC time to timezone-adjusted time for display
function timeToTz(originalTime: string, timeZone: string): number {
  // The originalTime is already a UTC timestamp string
  // We need to convert it so that when the chart interprets it as UTC,
  // it will display the correct local time
  
  // First, get the UTC date object
  const utcDate = new Date(originalTime);
  
  // Convert to the target timezone to get the local time components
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
  
  // Parse the local time string to get components
  const [datePart, timePart] = localTimeString.split(', ');
  const [month, day, year] = datePart.split('/');
  const [hour, minute, second] = timePart.split(':');
  
  // Create a UTC timestamp that represents these local time components
  // This way when the chart displays it as UTC, it shows the correct local time
  const adjustedDate = new Date(Date.UTC(
    parseInt(year),
    parseInt(month) - 1, // Month is 0-indexed
    parseInt(day),
    parseInt(hour),
    parseInt(minute),
    parseInt(second)
  ));
  
  return adjustedDate.getTime() / 1000;
}

export const IntradayChart: React.FC<IntradayChartProps> = ({ data, symbol, previousClose, onTimeframeChange, currentTimeframe = '5Min', gapDate, fontFamily = 'courier', fontSize = 'medium', splitAdjusted = false }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const candlestickSeriesRef = useRef<any>(null);
  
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

  useEffect(() => {
    if (!chartContainerRef.current || !data || data.length === 0) return;
    

    // Create chart with Bloomberg terminal style
    const isMobile = window.innerWidth <= 768;
    const { fontFamily, fontSize } = getFontSettings();
    const chart = createChart(chartContainerRef.current, {
      autoSize: true, // Let chart auto-size to container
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
      localization: {
        locale: 'en-US',
        dateFormat: 'dd MMM \'yy',
      },
    });

    chartRef.current = chart;

    // Create candlestick series with bright colors
    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#00ff00',      // Bright green
      downColor: '#ff0000',    // Bright red
      borderUpColor: '#00ff00',
      borderDownColor: '#ff0000',
      wickUpColor: '#00ff00',
      wickDownColor: '#ff0000',
      lastValueVisible: true,   // Keep the last value visible
      priceLineVisible: false,  // Hide the price line
    });

    candlestickSeriesRef.current = candlestickSeries;

    // Apply split adjustments if enabled and we have split data
    let adjustedData = data;
    let adjustedPreviousClose = previousClose;
    
    if (splitAdjusted && (currentTimeframe === '1Day' || currentTimeframe === '1Week')) {
      // Find all splits and calculate cumulative adjustment factors
      const splits: { date: string; factor: number }[] = [];
      data.forEach(bar => {
        if (bar.splitFactor) {
          splits.push({ date: bar.time, factor: bar.splitFactor });
        }
      });
      
      
      // Sort splits by date (oldest first)
      splits.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      // Apply cumulative split adjustments
      adjustedData = data.map((bar, index) => {
        const barDate = new Date(bar.time).getTime();
        let cumulativeFactor = 1;
        
        // Apply all splits that occurred after this bar
        // For a 2:1 split, we need to divide historical prices by 2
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
      
      // Adjust previous close if there are splits after it
      const gapDateMs = gapDate ? new Date(gapDate).getTime() : Date.now();
      let prevCloseFactor = 1;
      splits.forEach(split => {
        if (new Date(split.date).getTime() >= gapDateMs) {
          prevCloseFactor /= split.factor;
        }
      });
      adjustedPreviousClose = previousClose * prevCloseFactor;
    }

    // Convert data to candlestick format with ET timezone adjustment
    const candleData = adjustedData.map(bar => ({
      time: timeToTz(bar.time, 'America/New_York') as UTCTimestamp,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    }));

    candlestickSeries.setData(candleData);

    // Add session highlighting
    const sessionHighlighting = new SessionHighlighting(createMarketSessionHighlighter());
    candlestickSeries.attachPrimitive(sessionHighlighting);

    // Calculate EMA function
    function calculateEMA(data: { time: UTCTimestamp; close: number }[], period: number): { time: UTCTimestamp; value?: number }[] {
      const emaData: { time: UTCTimestamp; value?: number }[] = [];
      const multiplier = 2 / (period + 1);
      
      for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
          // Not enough data for EMA
          emaData.push({ time: data[i].time });
        } else if (i === period - 1) {
          // First EMA is SMA
          let sum = 0;
          for (let j = 0; j < period; j++) {
            sum += data[i - j].close;
          }
          const sma = sum / period;
          emaData.push({ time: data[i].time, value: sma });
        } else {
          // EMA = (Close - Previous EMA) * multiplier + Previous EMA
          const previousEMA = emaData[i - 1].value!;
          const ema = (data[i].close - previousEMA) * multiplier + previousEMA;
          emaData.push({ time: data[i].time, value: ema });
        }
      }
      return emaData;
    }

    // Add VWAP for intraday charts, EMAs for daily/weekly
    if (currentTimeframe !== '1Day' && currentTimeframe !== '1Week') {
      // Intraday: Add VWAP (reset each day)
      const vwapData: { time: UTCTimestamp; value: number }[] = [];
      let currentDay = '';
      let dayVolume = 0;
      let dayPV = 0;
      
      adjustedData.forEach((bar) => {
        // Get the date part of the timestamp (in ET)
        const barDate = new Date(bar.time);
        const barDateStr = barDate.toLocaleDateString('en-US', { timeZone: 'America/New_York' });
        
        // Check if it's a new day
        if (barDateStr !== currentDay) {
          // Reset for new day
          currentDay = barDateStr;
          dayVolume = 0;
          dayPV = 0;
        }
        
        // Add to daily cumulative values
        dayVolume += bar.volume;
        dayPV += bar.vwap * bar.volume;
        
        // Calculate VWAP for this bar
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
      
      // 10 EMA - Green
      const ema10Series = chart.addSeries(LineSeries, {
        color: '#00ff00',
        lineWidth: 1,
        lastValueVisible: true,
        priceLineVisible: false,
      });
      ema10Series.setData(ema10Data);
      
      if (currentTimeframe === '1Day') {
        // Daily: Add 20 and 65 EMAs
        const ema20Data = calculateEMA(candleData, 20);
        const ema65Data = calculateEMA(candleData, 65);
        
        // 20 EMA - Red
        const ema20Series = chart.addSeries(LineSeries, {
          color: '#ff0000',
          lineWidth: 1,
          lastValueVisible: true,
          priceLineVisible: false,
        });
        ema20Series.setData(ema20Data);
        
        // 65 EMA - White
        const ema65Series = chart.addSeries(LineSeries, {
          color: '#ffffff',
          lineWidth: 1,
          lastValueVisible: true,
          priceLineVisible: false,
        });
        ema65Series.setData(ema65Data);
      } else if (currentTimeframe === '1Week') {
        // Weekly: Add 40 EMA
        const ema40Data = calculateEMA(candleData, 40);
        
        // 40 EMA - Red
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
        type: 'volume',
      },
      priceScaleId: '',
      lastValueVisible: true,
      priceLineVisible: false,
    }, 1); // Pane index 1 for separate volume pane

    const volumeData = adjustedData.map(bar => ({
      time: timeToTz(bar.time, 'America/New_York') as UTCTimestamp,
      value: bar.volume,
      color: bar.close >= bar.open ? '#00ff00' : '#ff0000',
    }));

    volumeSeries.setData(volumeData);

    // Set volume pane height to 20% of total
    const panes = chart.panes();
    if (panes.length > 1) {
      // Set the volume pane (index 1) to 80px height
      panes[1].setHeight(80);
    }

    // Previous close line removed - no longer needed

    // Set initial visible range based on timeframe
    if (gapDate && candleData.length > 0) {
      // Parse the gap date (it's in YYYY-MM-DD format)
      const [year, month, day] = gapDate.split('-').map(num => parseInt(num));
      const gapDateObj = new Date(year, month - 1, day); // Month is 0-indexed
      let gapIndex = -1;
      
      if (currentTimeframe === '1Day') {
        // For daily bars, find exact match for gap date
        let foundExactMatch = false;
        for (let i = 0; i < candleData.length; i++) {
          const barDate = new Date(candleData[i].time * 1000);
          const barDateStr = `${barDate.getFullYear()}-${String(barDate.getMonth() + 1).padStart(2, '0')}-${String(barDate.getDate()).padStart(2, '0')}`;
          
          if (barDateStr === gapDate) {
            gapIndex = i;
            foundExactMatch = true;
            break;
          }
        }
        if (gapIndex === -1 && candleData.length > 0) {
          // If gap date is not found, find the closest trading day
          console.log(`Gap date ${gapDate} not found (likely a holiday/weekend). Finding closest trading day...`);
          
          // Convert gap date to timestamp for comparison
          const gapTimestamp = gapDateObj.getTime();
          let closestIndex = 0;
          let closestDiff = Math.abs(new Date(candleData[0].time * 1000).getTime() - gapTimestamp);
          
          for (let i = 1; i < candleData.length; i++) {
            const barTimestamp = new Date(candleData[i].time * 1000).getTime();
            const diff = Math.abs(barTimestamp - gapTimestamp);
            if (diff < closestDiff) {
              closestDiff = diff;
              closestIndex = i;
            }
          }
          
          gapIndex = closestIndex;
          const closestDate = new Date(candleData[gapIndex].time * 1000);
          console.log(`Using closest trading day: ${closestDate.toISOString().split('T')[0]} at index ${gapIndex}`);
        }
        
        // Adjust for exact matches showing one extra bar
        if (foundExactMatch && gapIndex > 0) {
          // For exact matches, we need to use gapIndex - 1
          gapIndex = gapIndex - 1;
        }
      } else if (currentTimeframe === '1Week') {
        // For weekly bars, find the week that contains the gap date
        gapIndex = candleData.findIndex((bar, index) => {
          const barDate = new Date(bar.time * 1000);
          // Check if this is the last bar or if the gap date falls within this week
          if (index === candleData.length - 1) {
            return barDate <= gapDateObj;
          }
          const nextBarDate = new Date(candleData[index + 1].time * 1000);
          return barDate <= gapDateObj && gapDateObj < nextBarDate;
        });
      } else {
        // For intraday timeframes, no need to find gap index, we'll find first bar directly
      }
      
      // Determine how many bars to show based on screen width
      const screenWidth = window.innerWidth;
      let targetBars: number;
      
      if (screenWidth <= 480) {
        // Small mobile - show ~30 bars
        targetBars = 30;
      } else if (screenWidth <= 768) {
        // Large mobile / small tablet - show ~50 bars
        targetBars = 50;
      } else if (screenWidth <= 1024) {
        // Desktop - show ~80 bars
        targetBars = 80;
      } else {
        // Large desktop - show ~120 bars
        targetBars = 120;
      }
      
      // Apply the same bar count to all timeframes
      const barsToShow = {
        '1Min': targetBars,
        '5Min': targetBars,
        '15Min': targetBars,
        '30Min': targetBars,
        '1Hour': targetBars,
        '1Day': targetBars,
        '1Week': targetBars
      };

      if (currentTimeframe === '1Day' || currentTimeframe === '1Week') {
        if (gapIndex !== -1) {
          // For daily/weekly: Show specified bars ENDING at the gap day
          const totalBarsToShow = barsToShow[currentTimeframe as keyof typeof barsToShow];
          const startIndex = Math.max(0, gapIndex - (totalBarsToShow - 1));
          
          if (startIndex < candleData.length && gapIndex >= 0) {
            chart.timeScale().setVisibleRange({
              from: candleData[startIndex].time,
              to: candleData[gapIndex].time,
            });
          }
        } else {
          chart.timeScale().fitContent();
        }
      } else {
        // For intraday: Find the 9:00 AM ET bar of the gap day
        let startIndex = -1;
        
        // Since we converted times to display as ET in the chart,
        // we need to find the bar that corresponds to 9:00 AM ET
        for (let i = 0; i < candleData.length; i++) {
          const originalTime = data[i].time; // Original UTC time string
          const originalDate = new Date(originalTime);
          
          // Get the date in ET timezone
          const etDateStr = originalDate.toLocaleDateString('en-US', { 
            timeZone: 'America/New_York' 
          });
          const gapDateETStr = gapDateObj.toLocaleDateString('en-US', { 
            timeZone: 'America/New_York' 
          });
          
          if (etDateStr === gapDateETStr) {
            // Get the hour in ET
            const etHour = parseInt(originalDate.toLocaleString('en-US', { 
              timeZone: 'America/New_York',
              hour: 'numeric',
              hour12: false
            }));
            const etMinute = parseInt(originalDate.toLocaleString('en-US', { 
              timeZone: 'America/New_York',
              minute: 'numeric'
            }));
            
            // Check if this is at or after 9:00 AM ET
            if (etHour >= 9) {
              startIndex = i;
              break;
            }
          }
        }
        
        if (startIndex !== -1) {
          // Show specified bars STARTING at 9:00 AM
          const totalBarsToShow = barsToShow[currentTimeframe as keyof typeof barsToShow];
          const toIndex = Math.min(startIndex + totalBarsToShow - 1, candleData.length - 1);
          
          chart.timeScale().setVisibleRange({
            from: candleData[startIndex].time,
            to: candleData[toIndex].time,
          });
        } else {
          // If no 9:00 AM bar found, try to show from start of day
          let firstIndex = -1;
          const gapDateStr = gapDateObj.toDateString();
          for (let i = 0; i < candleData.length; i++) {
            const barDate = new Date(candleData[i].time * 1000);
            if (barDate.toDateString() === gapDateStr) {
              firstIndex = i;
              break;
            }
          }
          
          if (firstIndex !== -1) {
            const totalBarsToShow = barsToShow[currentTimeframe as keyof typeof barsToShow];
            const toIndex = Math.min(firstIndex + totalBarsToShow - 1, candleData.length - 1);
            
            chart.timeScale().setVisibleRange({
              from: candleData[firstIndex].time,
              to: candleData[toIndex].time,
            });
          } else {
            chart.timeScale().fitContent();
          }
        }
      }
    } else {
      // If no gap date provided, fit all content
      chart.timeScale().fitContent();
    }

    // Cleanup
    return () => {
      if (chart) {
        try {
          chart.remove();
        } catch (error) {
          console.warn('Chart removal failed:', error);
        }
        chartRef.current = null;
        candlestickSeriesRef.current = null;
      }
    };
  }, [data, previousClose, currentTimeframe, gapDate, fontFamily, fontSize, splitAdjusted]);

  const timeframes = [
    { label: '1m', value: '1Min' },
    { label: '5m', value: '5Min' },
    { label: '15m', value: '15Min' },
    { label: '30m', value: '30Min' },
    { label: '1D', value: '1Day' },
    { label: '1W', value: '1Week' },
  ];

  return (
    <div className="intraday-chart-container">
      <div className="chart-header">
        {onTimeframeChange && (
          <div className="timeframe-switcher">
            {timeframes.map(tf => (
              <button
                key={tf.value}
                className={`timeframe-btn ${currentTimeframe === tf.value ? 'active' : ''}`}
                onClick={() => onTimeframeChange(tf.value)}
              >
                {tf.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={chartContainerRef} className="chart-wrapper" />
    </div>
  );
};