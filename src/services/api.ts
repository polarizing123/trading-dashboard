import axios from 'axios';
import { NewsResponse } from '../types/news';
import { EarningsData } from '../types/earnings';
import { GapAnalysisResponse, GapStatsByDateResponse } from '../types/gapAnalysis';

const API_BASE_URL = '/api';

export const newsService = {
  getNews: async (params?: {
    symbols?: string;
    start?: string;
    end?: string;
    limit?: number;
    page_limit?: number;
    exclude_contentless?: boolean;
    page_token?: string;
  }): Promise<NewsResponse> => {
    const response = await axios.get(`${API_BASE_URL}/news`, { params });
    return response.data;
  }
};


export const earningsService = {
  getEarningsForTradingDay: async (date?: string): Promise<EarningsData> => {
    const params = date ? { date } : {};
    const response = await axios.get(`${API_BASE_URL}/earnings`, { params });
    return response.data;
  }
};


export const assetsService = {
  getAssetBySymbol: async (symbol: string): Promise<any> => {
    const response = await axios.get(`${API_BASE_URL}/assets/${symbol}`);
    return response.data;
  }
};


export const gapAnalysisService = {
  getGapAnalysis: async (params?: {
    date?: string;
    minGapPercentage?: number;
    minPrice?: number;
    minDollarVolume?: number;
    includeIntradayBars?: boolean;
    includeNews?: boolean;
    etfFilter?: string;
    gapDirection?: string;
    includeEvents?: boolean;
    clientId?: string;
  }): Promise<GapAnalysisResponse> => {
    const response = await axios.get(`${API_BASE_URL}/gap-analysis`, { 
      params,
      timeout: 300000 // 5 minute timeout for gap analysis queries
    });
    return response.data;
  },
  
  getEarningsData: async (symbol: string, gapDate?: string): Promise<any> => {
    const params = gapDate ? `?gapDate=${gapDate}` : '';
    const response = await axios.get(`${API_BASE_URL}/gap-analysis/earnings/${symbol}${params}`);
    return response.data;
  },

  getGapStatsByDate: async (params: {
    startDate: string;
    endDate: string;
    minGapPercentage?: number;
  }): Promise<GapStatsByDateResponse> => {
    const response = await axios.get(`${API_BASE_URL}/gap-analysis/stats`, { params });
    return response.data;
  }
};