import React, { useState, useEffect } from 'react';
import { earningsService, EarningsItem, EarningsResponse } from '../../../../services/earningsService';
import axios from 'axios';
import './EarningsModule.css';

interface EarningsModuleProps {
  symbol: string;
  date?: string;
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
}

interface GuidanceItem {
  date: string;
  period: string;
  period_year: number;
  eps_guidance_min: string;
  eps_guidance_max: string;
  eps_guidance_prior_min: string;
  eps_guidance_prior_max: string;
  eps_guidance_est: string;
  revenue_guidance_min: string;
  revenue_guidance_max: string;
  revenue_guidance_prior_min: string;
  revenue_guidance_prior_max: string;
  revenue_guidance_est: string;
  time: string;
  importance: number;
  ticker: string;
  prelim?: string;
  revenue_type?: string;
  eps_type?: string;
}

export const EarningsModule: React.FC<EarningsModuleProps> = ({ symbol, date, fontFamily, fontSize }) => {
  const [earningsData, setEarningsData] = useState<EarningsResponse | null>(null);
  const [guidanceData, setGuidanceData] = useState<GuidanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAllGuidance, setShowAllGuidance] = useState(false);
  const [showAllEarnings, setShowAllEarnings] = useState(false);

  useEffect(() => {
    fetchData();
  }, [symbol, date]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch both earnings and guidance data in parallel
      const [earningsResponse, guidanceResponse] = await Promise.all([
        // Fetch earnings data
        earningsService.getEarnings({ 
          symbol,
          endDate: date // Pass the gap date
        }),
        // Fetch guidance data
        axios.get(`/api/guidance/${symbol}`, {
          params: date ? { gapDate: date } : {}
        })
      ]);
      
      setEarningsData(earningsResponse);
      setGuidanceData(guidanceResponse.data.guidance || []);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch data');
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateYoY = (current: number | null, prior: number | null): { value: string, isPositive: boolean | null } => {
    if (current === null || prior === null) {
      return { value: 'N/A', isPositive: null };
    }
    
    // Handle special cases for EPS
    // Case 1: Both negative (e.g., -0.50 to -0.30 is an improvement)
    if (current < 0 && prior < 0) {
      return { value: '-/-', isPositive: null };
    }
    
    // Case 2: Positive to negative (e.g., 0.50 to -0.30)
    if (current < 0 && prior > 0) {
      return { value: '+/-', isPositive: null };
    }
    
    // Case 3: Negative to positive (e.g., -0.50 to 0.30)
    if (current > 0 && prior < 0) {
      return { value: '-/+', isPositive: null };
    }
    
    // Case 4: Previous was zero
    if (prior === 0) {
      return { value: current > 0 ? '+∞' : '-∞', isPositive: current > 0 };
    }
    
    // Case 5: Both positive - calculate normal percentage
    const growth = ((current - prior) / Math.abs(prior)) * 100;
    const formattedGrowth = growth > 0 ? `+${Math.round(growth)}%` : `${Math.round(growth)}%`;
    return { value: formattedGrowth, isPositive: growth > 0 };
  };

  const formatDate = (dateString: string) => {
    // Parse the date string as local time, not UTC
    // Split the date string and create date with local timezone
    const [year, month, day] = dateString.split('-').map(num => parseInt(num));
    const date = new Date(year, month - 1, day); // month is 0-indexed
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="earnings-module-content">
        <div className="module-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">
            Loading earnings for {symbol}
            <span className="loading-dots"></span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="earnings-module-content">
        <div className="module-placeholder error">
          <h4>Error Loading Earnings</h4>
          <p>{error}</p>
          <button className="retry-btn" onClick={fetchData}>Retry</button>
        </div>
      </div>
    );
  }

  const earnings = earningsData?.earnings || [];

  if (earnings.length === 0) {
    return (
      <div className="earnings-module-content">
        <div className="module-placeholder">
          <h4>No Earnings Data</h4>
          <p>No earnings reports found for {symbol}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`earnings-module-content font-${fontFamily} text-${fontSize}`}>
      <div className="earnings-tables">
        {/* Revenue Table */}
        <div className="earnings-section">
          <h3>Revenue</h3>
          <div className="table-wrapper">
            <table className="earnings-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Y/Y</th>
                  <th>Revenue</th>
                  <th>Prior</th>
                  <th>Est</th>
                  <th>Surprise</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(showAllEarnings ? earnings : earnings.slice(0, 8)).map((earning: EarningsItem, index: number) => {
                  const yoy = calculateYoY(earning.revenue, earning.revenuePrior);
                  const isBeat = earning.revenueSurprisePercent && earning.revenueSurprisePercent > 0;
                  
                  return (
                    <tr key={`${earning.date}-${earning.period}-rev`}>
                      <td>{formatDate(earning.date)}</td>
                      <td data-positive={yoy.isPositive === true ? "true" : undefined}
                          data-negative={yoy.isPositive === false ? "true" : undefined}>
                        {yoy.value}
                      </td>
                      <td>{earningsService.formatRevenue(earning.revenue)}</td>
                      <td className="prior-value">{earningsService.formatRevenue(earning.revenuePrior)}</td>
                      <td>{earningsService.formatRevenue(earning.revenueEst)}</td>
                      <td data-positive={earning.revenueSurprisePercent && earning.revenueSurprisePercent > 0 ? "true" : undefined}
                          data-negative={earning.revenueSurprisePercent && earning.revenueSurprisePercent < 0 ? "true" : undefined}>
                        {earningsService.formatPercent(earning.revenueSurprisePercent)}
                      </td>
                      <td className={`beat-indicator ${isBeat ? 'beat' : 'miss'}`}>
                        {isBeat ? '▲' : '▼'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {earnings.length > 8 && (
              <button 
                className="show-more-btn"
                onClick={() => setShowAllEarnings(!showAllEarnings)}
              >
                {showAllEarnings ? 'Show Less' : `Show All (${earnings.length} total)`}
              </button>
            )}
          </div>
        </div>

        {/* EPS Table */}
        <div className="earnings-section">
          <h3>Earnings Per Share (EPS)</h3>
          <div className="table-wrapper">
            <table className="earnings-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Y/Y</th>
                  <th>EPS</th>
                  <th>Prior</th>
                  <th>Est</th>
                  <th>Surprise</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(showAllEarnings ? earnings : earnings.slice(0, 8)).map((earning: EarningsItem, index: number) => {
                  const yoy = calculateYoY(earning.eps, earning.epsPrior);
                  const isBeat = earning.epsSurprisePercent && earning.epsSurprisePercent > 0;
                  
                  return (
                    <tr key={`${earning.date}-${earning.period}`}>
                      <td>{formatDate(earning.date)}</td>
                      <td data-positive={yoy.isPositive === true ? "true" : undefined}
                          data-negative={yoy.isPositive === false ? "true" : undefined}>
                        {yoy.value}
                      </td>
                      <td>{earningsService.formatEPS(earning.eps)}</td>
                      <td className="prior-value">{earningsService.formatEPS(earning.epsPrior)}</td>
                      <td>{earningsService.formatEPS(earning.epsEst)}</td>
                      <td data-positive={earning.epsSurprisePercent && earning.epsSurprisePercent > 0 ? "true" : undefined}
                          data-negative={earning.epsSurprisePercent && earning.epsSurprisePercent < 0 ? "true" : undefined}>
                        {earningsService.formatPercent(earning.epsSurprisePercent)}
                      </td>
                      <td className={`beat-indicator ${isBeat ? 'beat' : 'miss'}`}>
                        {isBeat ? '▲' : '▼'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {earnings.length > 8 && (
              <button 
                className="show-more-btn"
                onClick={() => setShowAllEarnings(!showAllEarnings)}
              >
                {showAllEarnings ? 'Show Less' : `Show All (${earnings.length} total)`}
              </button>
            )}
          </div>
        </div>

        {/* Guidance Table */}
        {guidanceData.length > 0 && (
          <div className="earnings-section">
            <h3>Guidance History ({guidanceData.length} updates)</h3>
            <div className="table-wrapper">
              <table className="earnings-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Period</th>
                    <th>EPS Guide</th>
                    <th>Prior EPS</th>
                    <th>EPS Est</th>
                    <th>EPS Δ%</th>
                    <th>Rev Guide</th>
                    <th>Prior Rev</th>
                    <th>Rev Est</th>
                    <th>Rev Δ%</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAllGuidance ? guidanceData : guidanceData.slice(0, 6)).map((guidance: GuidanceItem) => {
                    // Format EPS guidance range
                    const epsGuidance = (guidance.eps_guidance_min && guidance.eps_guidance_max) 
                      ? guidance.eps_guidance_min === guidance.eps_guidance_max
                        ? `$${parseFloat(guidance.eps_guidance_min).toFixed(2)}`
                        : `$${parseFloat(guidance.eps_guidance_min).toFixed(2)} - $${parseFloat(guidance.eps_guidance_max).toFixed(2)}`
                      : '-';
                    
                    // Format prior EPS range
                    const epsPrior = (guidance.eps_guidance_prior_min && guidance.eps_guidance_prior_max)
                      ? guidance.eps_guidance_prior_min === guidance.eps_guidance_prior_max
                        ? `$${parseFloat(guidance.eps_guidance_prior_min).toFixed(2)}`
                        : `$${parseFloat(guidance.eps_guidance_prior_min).toFixed(2)} - $${parseFloat(guidance.eps_guidance_prior_max).toFixed(2)}`
                      : '-';
                    
                    // Format revenue guidance range (keep numbers compact)
                    const revenueGuidance = (guidance.revenue_guidance_min && guidance.revenue_guidance_max)
                      ? guidance.revenue_guidance_min === guidance.revenue_guidance_max
                        ? earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_min))
                        : `${earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_min))}-${earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_max))}`
                      : '-';
                    
                    // Format prior revenue range
                    const revenuePrior = (guidance.revenue_guidance_prior_min && guidance.revenue_guidance_prior_max)
                      ? guidance.revenue_guidance_prior_min === guidance.revenue_guidance_prior_max
                        ? earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_prior_min))
                        : `${earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_prior_min))} - ${earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_prior_max))}`
                      : '-';
                    
                    // Calculate EPS surprise vs estimate
                    let epsSurprisePercent = null;
                    if (guidance.eps_guidance_min && guidance.eps_guidance_max && guidance.eps_guidance_est) {
                      const guidanceMid = (parseFloat(guidance.eps_guidance_min) + parseFloat(guidance.eps_guidance_max)) / 2;
                      const estimate = parseFloat(guidance.eps_guidance_est);
                      if (estimate > 0) {
                        epsSurprisePercent = ((guidanceMid - estimate) / estimate) * 100;
                      }
                    }
                    
                    // Calculate revenue surprise vs estimate
                    let revenueSurprisePercent = null;
                    if (guidance.revenue_guidance_min && guidance.revenue_guidance_max && guidance.revenue_guidance_est) {
                      const guidanceMid = (parseFloat(guidance.revenue_guidance_min) + parseFloat(guidance.revenue_guidance_max)) / 2;
                      const estimate = parseFloat(guidance.revenue_guidance_est);
                      if (estimate > 0) {
                        revenueSurprisePercent = ((guidanceMid - estimate) / estimate) * 100;
                      }
                    }
                    
                    return (
                      <tr key={`${guidance.date}-${guidance.period}`}>
                        <td>
                          {formatDate(guidance.date)}
                          {guidance.prelim === 'Y' && <span className="preliminary-tag"> *</span>}
                        </td>
                        <td>{guidance.period} {guidance.period_year}</td>
                        <td>
                          {epsGuidance}
                        </td>
                        <td className="prior-value">{epsPrior}</td>
                        <td>
                          {guidance.eps_guidance_est ? `$${parseFloat(guidance.eps_guidance_est).toFixed(2)}` : '-'}
                        </td>
                        <td className={epsSurprisePercent !== null ? (epsSurprisePercent > 0 ? 'positive' : 'negative') : ''}>
                          {epsSurprisePercent !== null ? `${epsSurprisePercent > 0 ? '+' : ''}${epsSurprisePercent.toFixed(1)}%` : '-'}
                        </td>
                        <td>
                          {revenueGuidance}
                        </td>
                        <td className="prior-value">{revenuePrior}</td>
                        <td>
                          {guidance.revenue_guidance_est ? earningsService.formatRevenue(parseFloat(guidance.revenue_guidance_est)) : '-'}
                        </td>
                        <td className={revenueSurprisePercent !== null ? (revenueSurprisePercent > 0 ? 'positive' : 'negative') : ''}>
                          {revenueSurprisePercent !== null ? `${revenueSurprisePercent > 0 ? '+' : ''}${revenueSurprisePercent.toFixed(1)}%` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {guidanceData.some(g => g.prelim === 'Y') && (
                <div className="guidance-note">* Preliminary guidance</div>
              )}
              {guidanceData.length > 6 && (
                <button 
                  className="show-more-btn"
                  onClick={() => setShowAllGuidance(!showAllGuidance)}
                >
                  {showAllGuidance ? 'Show Less' : `Show All (${guidanceData.length} total)`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};