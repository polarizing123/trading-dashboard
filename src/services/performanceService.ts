import axios from 'axios';

const API_BASE_URL = '/api';

export interface TechnicalData {
  symbol: string;
  date: string;
  
  // Price data
  previousClose: number;
  open: number;
  high: number;
  low: number;
  close: number;
  vwap: number;
  
  // Gap analysis
  gapPercentage: number;
  dayChangePercentage: number;
  openToLowPercentage: number;
  
  // Volume data
  volume: number;
  dollarVolume: number;
  avgVolume20: number;
  avgDollarVolume20: number;
  rvol: number;
  
  // Premarket data (if applicable)
  premarketVolume?: number;
  premarketDollarVolume?: number;
  premarketGapPercentage?: number;
  
  // Post-gap day performance (optional)
  performance2d?: number;   // 2 trading days after close
  performance1w?: number;   // 5 trading days after close
  performance2w?: number;   // 10 trading days after close
  performance4w?: number;   // 20 trading days after close
  performance12w?: number;  // 60 trading days after close
  
  // Intraday data (optional)
  intradayBars?: any[];
}

export interface CatalystEvent {
  date: string; // Trading date when event impacts stock
  eventDate: string; // Actual date of event
  eventTime: string; // pre-market, after-hours, during-market, or unknown
  type: 'earnings' | 'guidance' | 'earnings+guidance';
  quarter?: string;
  year?: number;
  eps?: number | string;
  epsEstimate?: number | string;
  revenue?: number | string;
  revenueEstimate?: number | string;
  hasGuidance?: boolean;
  technicalData?: TechnicalData;
}

export interface CatalystResponse {
  symbol: string;
  startDate: string;
  endDate: string;
  catalystCount: number;
  catalysts: CatalystEvent[];
}

export interface PerformanceStats {
  symbol: string;
  // To be expanded with actual performance metrics
  message?: string;
}

class PerformanceService {
  async getCatalystDates(
    symbol: string, 
    startDate?: string, 
    endDate?: string
  ): Promise<CatalystResponse> {
    try {
      const response = await axios.get<CatalystResponse>(
        `${API_BASE_URL}/performance/catalysts`,
        {
          params: { symbol, startDate, endDate }
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching catalyst dates:', error);
      throw error;
    }
  }

  async getCatalystDatesWithTechnical(
    symbol: string, 
    startDate?: string, 
    endDate?: string,
    includePremarket: boolean = true
  ): Promise<CatalystResponse> {
    try {
      const response = await axios.get<CatalystResponse>(
        `${API_BASE_URL}/performance/catalysts-with-technical`,
        {
          params: { symbol, startDate, endDate, includePremarket }
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching catalyst dates with technical data:', error);
      throw error;
    }
  }

  async getPerformanceStats(
    symbol: string,
    catalystDates: string[]
  ): Promise<PerformanceStats> {
    try {
      const response = await axios.post<PerformanceStats>(
        `${API_BASE_URL}/performance/stats`,
        { symbol, catalystDates }
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching performance stats:', error);
      throw error;
    }
  }
}

export const performanceService = new PerformanceService();