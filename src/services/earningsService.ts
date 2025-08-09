import axios from 'axios';

// Use relative path to leverage React proxy settings
const API_BASE_URL = '/api';

export interface EarningsItem {
  date: string;
  period: string;
  eps: number | null;
  epsEst: number | null;
  epsPrior: number | null;
  epsSurprise: number | null;
  epsSurprisePercent: number | null;
  revenue: number | null;
  revenueEst: number | null;
  revenuePrior: number | null;
  revenueSurprise: number | null;
  revenueSurprisePercent: number | null;
  time: string;
  importance: number;
}

export interface EarningsResponse {
  symbol: string;
  earnings: EarningsItem[];
}

export interface EarningsParams {
  symbol: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}

class EarningsService {
  async getEarnings(params: EarningsParams): Promise<EarningsResponse> {
    try {
      const queryParams = new URLSearchParams();
      
      // The backend expects gapDate parameter for historical earnings
      if (params.endDate) queryParams.append('gapDate', params.endDate);
      
      const response = await axios.get<EarningsResponse>(
        `${API_BASE_URL}/earnings/${params.symbol}?${queryParams.toString()}`
      );
      
      return response.data;
    } catch (error) {
      console.error('Error fetching earnings:', error);
      throw error;
    }
  }

  // Helper method to calculate year-over-year growth
  calculateYoYGrowth(current: number | null, previous: number | null): string {
    if (current === null || previous === null) {
      return 'N/A';
    }
    
    // Handle special cases for EPS
    // Case 1: Both negative (e.g., -0.50 to -0.30 is an improvement)
    if (current < 0 && previous < 0) {
      return '-/-';
    }
    
    // Case 2: Positive to negative (e.g., 0.50 to -0.30)
    if (current < 0 && previous > 0) {
      return '+/-';
    }
    
    // Case 3: Negative to positive (e.g., -0.50 to 0.30)
    if (current > 0 && previous < 0) {
      return '-/+';
    }
    
    // Case 4: Previous was zero
    if (previous === 0) {
      return current > 0 ? '+∞' : '-∞';
    }
    
    // Case 5: Both positive - calculate normal percentage
    const growth = ((current - previous) / Math.abs(previous)) * 100;
    return `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`;
  }

  // Helper to format large numbers
  formatRevenue(value: number | null): string {
    if (value === null) return 'N/A';
    
    const absValue = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    
    if (absValue >= 1e9) {
      return `${sign}$${(absValue / 1e9).toFixed(2)}B`;
    } else if (absValue >= 1e6) {
      return `${sign}$${(absValue / 1e6).toFixed(2)}M`;
    } else if (absValue >= 1e3) {
      return `${sign}$${(absValue / 1e3).toFixed(2)}K`;
    }
    return `${sign}$${absValue.toFixed(2)}`;
  }

  // Helper to format EPS
  formatEPS(value: number | null): string {
    if (value === null) return 'N/A';
    return `$${value.toFixed(2)}`;
  }

  // Helper to format percentage
  formatPercent(value: number | null): string {
    if (value === null) return 'N/A';
    return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
  }
}

export const earningsService = new EarningsService();