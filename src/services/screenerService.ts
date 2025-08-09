import axios from 'axios';

const API_BASE_URL = '/api';

export interface ScreenerParams {
  date?: string; // Single date (treated as both start and end)
  startDate?: string; // Start date for range
  endDate?: string; // End date for range
  minPMGapPercent?: number;
  minAHGapPercent?: number;
  minExtendedGapPercent?: number;
  minPrice?: number;
  minVolume?: number;
  minDollarVolume?: number;
  minAvgDollarVolume?: number;
  minChangePercent?: number;
  minChange3M?: number;
  minPMClose?: number;
  etfFilter?: 'all' | 'only' | 'exclude';
  eventFilter?: 'all' | 'either';
  watchlistFilter?: string; // JSON string of watchlist entries
  maxResults?: number;
  clientId?: string;
}

export interface ScreenerResult {
  symbol: string;
  name: string;
  date: string;
  
  // Regular session data
  previousClose: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
  vwap?: number;
  
  // Gap analysis
  gapPercentage?: number;
  dayChangePercentage?: number;
  openToLowPercentage?: number;
  changePercent?: number;
  
  // Volume metrics
  dollarVolume?: number;
  avgVolume20: number;
  avgDollarVolume20: number;
  rvol?: number;
  
  // Premarket data
  premarketGapPercentage?: number;
  premarketVolume?: number;
  premarketDollarVolume?: number;
  premarketClose?: number;
  
  // After-hours data
  afterHoursGapPercentage?: number;
  afterHoursVolume?: number;
  afterHoursDollarVolume?: number;
  afterHoursClose?: number;
  
  // Extended hours gap
  extendedGapPercentage?: number;
  extendedLastPrice?: number;
  extendedLastTime?: string;
  
  // Historical performance
  change3M?: number;
}

export interface ScreenerResponse {
  dateRange: {
    startDate: string;
    endDate: string;
    tradingDays: number;
  };
  totalScreened: number;
  totalMatches: number;
  results: ScreenerResult[];
  parameters: {
    minPMGapPercent: number;
    minAHGapPercent: number;
    minExtendedGapPercent: number;
    minPrice: number;
    minVolume: number;
    minAvgDollarVolume: number;
    minChangePercent: number;
    minChange3M: number;
    minPMClose: number;
    etfFilter?: string;
    eventFilter?: string;
    maxResultsPerDay?: number;
  };
  performanceReport?: {
    totalDuration: number;
    steps: Array<{
      step: string;
      duration: number;
      details?: any;
    }>;
  };
}

class ScreenerService {
  async screenStocks(params: ScreenerParams): Promise<ScreenerResponse> {
    try {
      const response = await axios.get<ScreenerResponse>(
        `${API_BASE_URL}/screener/screen`,
        { params }
      );
      return response.data;
    } catch (error) {
      console.error('Error screening stocks:', error);
      throw error;
    }
  }
}

export const screenerService = new ScreenerService();