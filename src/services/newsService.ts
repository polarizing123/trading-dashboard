import axios from 'axios';

// Use relative path to leverage React proxy settings
const API_BASE_URL = '/api';

export interface NewsItem {
  id: string;
  headline: string;
  summary: string;
  content?: string;
  author: string;
  created_at: string;
  updated_at: string;
  url: string;
  images?: Array<{
    size: string;
    url: string;
  }>;
  symbols: string[];
}

export interface NewsResponse {
  symbols: string[];
  startDate: string;
  endDate: string;
  totalArticles: number;
  news: NewsItem[];
  categorized?: {
    preMarket: NewsItem[];
    regularHours: NewsItem[];
    afterHours: NewsItem[];
    nonTradingDay: NewsItem[];
  };
}

export interface NewsParams {
  symbol?: string;
  symbols?: string[];
  start?: string;
  end?: string;
  previousTradingDays?: number;
  includeMarketHours?: boolean;
  maxPages?: number;
}

class NewsService {
  async getNews(params: NewsParams): Promise<NewsResponse> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params.symbol) {
        queryParams.append('symbol', params.symbol);
      } else if (params.symbols && params.symbols.length > 0) {
        queryParams.append('symbols', params.symbols.join(','));
      }
      
      if (params.start) queryParams.append('start', params.start);
      if (params.end) queryParams.append('end', params.end);
      if (params.previousTradingDays !== undefined) {
        queryParams.append('previousTradingDays', params.previousTradingDays.toString());
      }
      if (params.includeMarketHours !== undefined) {
        queryParams.append('includeMarketHours', params.includeMarketHours.toString());
      }
      if (params.maxPages !== undefined) {
        queryParams.append('maxPages', params.maxPages.toString());
      }
      
      const response = await axios.get<NewsResponse>(
        `${API_BASE_URL}/news?${queryParams.toString()}`
      );
      
      return response.data;
    } catch (error) {
      console.error('Error fetching news:', error);
      throw error;
    }
  }

  // Helper method to get news for a symbol on a specific date
  async getNewsForDate(symbol: string, date: string): Promise<NewsResponse> {
    return this.getNews({
      symbol,
      start: date,
      end: date
    });
  }

  // Helper method to get news for a symbol with previous trading days
  async getNewsWithHistory(
    symbol: string, 
    date: string, 
    previousTradingDays: number = 1
  ): Promise<NewsResponse> {
    return this.getNews({
      symbol,
      start: date,
      end: date,
      previousTradingDays,
      includeMarketHours: true
    });
  }
}

export const newsService = new NewsService();