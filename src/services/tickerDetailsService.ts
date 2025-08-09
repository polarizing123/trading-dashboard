import axios from 'axios';

const API_BASE_URL = '/api';

export interface TickerDetails {
  symbol: string;
  name: string;
  
  // Share statistics
  sharesOutstanding: number | null;
  shareFloat: number | null;
  sharesShort: number | null;
  sharesShortPercentOfFloat: number | null;
  
  // Key statistics
  keyStatistics: {
    peRatio: number | null;
    forwardPeRatio: number | null;
    psRatio: number | null;
    pbRatio: number | null;
    evToEbitda: number | null;
    grossMargin: number | null;
    operatingMargin: number | null;
    netMargin: number | null;
    currentRatio: number | null;
    quickRatio: number | null;
    debtToEquity: number | null;
    roe: number | null;
    roa: number | null;
  };
  
  // Financial statistics
  financialStats: {
    revenue1YearGrowth: number | null;
    revenueTtmGrowth: number | null;
    eps1YearGrowth: number | null;
    epsTtmGrowth: number | null;
    freeCashFlowYield: number | null;
  };
  
  // Company info
  company: string;
  description: string;
  industry: string;
  sector: string;
  exchange: string;
  
  // Peers
  peers: string[];
  
  // Percentiles
  percentiles: {
    [key: string]: {
      value: number;
      percentile: number;
      mean: number;
      median: number;
    };
  };
  
  // Rankings
  rankings: {
    value: number | null;
    growth: number | null;
    quality: number | null;
    momentum: number | null;
  };
  
  // Analyst data
  avgAnalystRating: number | null;
  avgAnalystPriceTarget: number | null;
  analystCount: number | null;
  
  // Latest price
  lastPrice: number | null;
  marketCap: number | null;
}

class TickerDetailsService {
  async getTickerDetails(symbol: string): Promise<TickerDetails> {
    try {
      const response = await axios.get<TickerDetails>(
        `${API_BASE_URL}/ticker-details/${symbol}`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching ticker details:', error);
      throw error;
    }
  }
}

export const tickerDetailsService = new TickerDetailsService();