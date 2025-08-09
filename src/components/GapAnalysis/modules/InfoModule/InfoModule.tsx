import React, { useState, useEffect } from 'react';
import { tickerDetailsService, TickerDetails } from '../../../../services/tickerDetailsService';
import './InfoModule.css';

interface InfoModuleProps {
  symbol: string;
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
}

export const InfoModule: React.FC<InfoModuleProps> = ({ symbol, fontFamily, fontSize }) => {
  const [tickerDetails, setTickerDetails] = useState<TickerDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTickerDetails();
  }, [symbol]);

  const fetchTickerDetails = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const details = await tickerDetailsService.getTickerDetails(symbol);
      setTickerDetails(details);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch ticker details');
      console.error('Error fetching ticker details:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatNumber = (value: number | null | undefined, decimals: number = 2): string => {
    if (value === null || value === undefined) return '-';
    
    const absValue = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    
    if (absValue >= 1e9) {
      return `${sign}${(absValue / 1e9).toFixed(decimals)}B`;
    } else if (absValue >= 1e6) {
      return `${sign}${(absValue / 1e6).toFixed(decimals)}M`;
    } else if (absValue >= 1e3) {
      return `${sign}${(absValue / 1e3).toFixed(decimals)}K`;
    }
    return `${sign}${absValue.toFixed(decimals)}`;
  };

  const formatPercent = (value: number | null | undefined): string => {
    if (value === null || value === undefined) return '-';
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const formatRatio = (value: number | null | undefined): string => {
    if (value === null || value === undefined) return '-';
    return value.toFixed(2);
  };


  const getRatingText = (rating: number | null | undefined): string => {
    if (rating === null || rating === undefined) return '-';
    if (rating <= 1.5) return 'Strong Buy';
    if (rating <= 2.5) return 'Buy';
    if (rating <= 3.5) return 'Hold';
    if (rating <= 4.5) return 'Sell';
    return 'Strong Sell';
  };

  const getRatingColor = (rating: number | null | undefined): string => {
    if (rating === null || rating === undefined) return '';
    if (rating <= 2) return 'strong-buy';
    if (rating <= 2.5) return 'buy';
    if (rating <= 3.5) return 'hold';
    return 'sell';
  };

  if (loading) {
    return (
      <div className="info-module-content">
        <div className="module-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">
            Loading company info for {symbol}
            <span className="loading-dots"></span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !tickerDetails) {
    return (
      <div className="info-module-content">
        <div className="module-placeholder error">
          <h4>No Company Info Available</h4>
          <p>{error || `No details found for ${symbol}`}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`info-module-content font-${fontFamily} text-${fontSize}`}>
      <div className="info-sections">
        {/* Company Description */}
        {tickerDetails.description && (
          <div className="info-section full-width">
            <h3>Company Description</h3>
            <div className="company-description">
              <p>{tickerDetails.description}</p>
            </div>
          </div>
        )}

        {/* Share Statistics */}
        <div className="info-section">
          <h3>Share Statistics</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <span className="stat-label">Market Cap</span>
              <span className="stat-value">{formatNumber(tickerDetails.marketCap, 0)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Shares Out</span>
              <span className="stat-value">{formatNumber(tickerDetails.sharesOutstanding, 0)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Float</span>
              <span className="stat-value">{formatNumber(tickerDetails.shareFloat, 0)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Short Interest</span>
              <span className="stat-value">{formatNumber(tickerDetails.sharesShort, 0)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Short % Float</span>
              <span className="stat-value">{formatPercent(tickerDetails.sharesShortPercentOfFloat)}</span>
            </div>
          </div>
        </div>

        {/* Key Statistics */}
        <div className="info-section">
          <h3>Key Statistics</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <span className="stat-label">P/E Ratio</span>
              <span className="stat-value">{formatRatio(tickerDetails.keyStatistics.peRatio)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Forward P/E</span>
              <span className="stat-value">{formatRatio(tickerDetails.keyStatistics.forwardPeRatio)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">P/S Ratio</span>
              <span className="stat-value">{formatRatio(tickerDetails.keyStatistics.psRatio)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">EV/EBITDA</span>
              <span className="stat-value">{formatRatio(tickerDetails.keyStatistics.evToEbitda)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Gross Margin</span>
              <span className="stat-value">{formatPercent(tickerDetails.keyStatistics.grossMargin)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Current Ratio</span>
              <span className="stat-value">{formatRatio(tickerDetails.keyStatistics.currentRatio)}</span>
            </div>
          </div>
        </div>

        {/* Growth Metrics */}
        {tickerDetails.financialStats && (
          <div className="info-section">
            <h3>Growth Metrics</h3>
            <div className="stats-grid">
              <div className="stat-item">
                <span className="stat-label">Revenue 1Y</span>
                <span className={`stat-value ${tickerDetails.financialStats.revenue1YearGrowth && tickerDetails.financialStats.revenue1YearGrowth > 0 ? 'positive' : tickerDetails.financialStats.revenue1YearGrowth && tickerDetails.financialStats.revenue1YearGrowth < 0 ? 'negative' : ''}`}>
                  {formatPercent(tickerDetails.financialStats.revenue1YearGrowth)}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Revenue TTM</span>
                <span className={`stat-value ${tickerDetails.financialStats.revenueTtmGrowth && tickerDetails.financialStats.revenueTtmGrowth > 0 ? 'positive' : tickerDetails.financialStats.revenueTtmGrowth && tickerDetails.financialStats.revenueTtmGrowth < 0 ? 'negative' : ''}`}>
                  {formatPercent(tickerDetails.financialStats.revenueTtmGrowth)}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">EPS 1Y</span>
                <span className={`stat-value ${tickerDetails.financialStats.eps1YearGrowth && tickerDetails.financialStats.eps1YearGrowth > 0 ? 'positive' : tickerDetails.financialStats.eps1YearGrowth && tickerDetails.financialStats.eps1YearGrowth < 0 ? 'negative' : ''}`}>
                  {formatPercent(tickerDetails.financialStats.eps1YearGrowth)}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">EPS TTM</span>
                <span className={`stat-value ${tickerDetails.financialStats.epsTtmGrowth && tickerDetails.financialStats.epsTtmGrowth > 0 ? 'positive' : tickerDetails.financialStats.epsTtmGrowth && tickerDetails.financialStats.epsTtmGrowth < 0 ? 'negative' : ''}`}>
                  {formatPercent(tickerDetails.financialStats.epsTtmGrowth)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Analyst Consensus */}
        {(tickerDetails.avgAnalystRating || tickerDetails.avgAnalystPriceTarget) && (
          <div className="info-section">
            <h3>Analyst Consensus</h3>
            <div className="analyst-info">
              <div className="analyst-item">
                <span className="stat-label">Average Rating</span>
                <span className={`rating ${getRatingColor(tickerDetails.avgAnalystRating)}`}>
                  {getRatingText(tickerDetails.avgAnalystRating)}
                </span>
              </div>
              <div className="analyst-item">
                <span className="stat-label">Price Target</span>
                <span className="stat-value">${formatNumber(tickerDetails.avgAnalystPriceTarget, 2)}</span>
              </div>
              {tickerDetails.avgAnalystPriceTarget && tickerDetails.lastPrice && (
                <div className="analyst-item">
                  <span className="stat-label">Upside/Downside</span>
                  <span className={`stat-value ${tickerDetails.avgAnalystPriceTarget > tickerDetails.lastPrice ? 'positive' : 'negative'}`}>
                    {formatPercent(((tickerDetails.avgAnalystPriceTarget - tickerDetails.lastPrice) / tickerDetails.lastPrice) * 100)}
                  </span>
                </div>
              )}
              {tickerDetails.analystCount && (
                <div className="analyst-item">
                  <span className="stat-label">Analyst Count</span>
                  <span className="stat-value">{tickerDetails.analystCount}</span>
                </div>
              )}
            </div>
          </div>
        )}


        {/* Peers */}
        {tickerDetails.peers && tickerDetails.peers.length > 0 && (
          <div className="info-section">
            <h3>Peer Companies</h3>
            <div className="peers-list">
              {tickerDetails.peers.slice(0, 10).map((peer, index) => (
                <span key={index} className="peer-item">{peer}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};