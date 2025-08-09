import { GuidanceData } from '../types/guidance';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

export const guidanceService = {
  async getGuidanceForTradingDay(date?: string): Promise<GuidanceData> {
    const params = new URLSearchParams();
    if (date) {
      params.append('date', date);
    }
    
    const url = `${API_BASE_URL}/api/guidance${params.toString() ? `?${params.toString()}` : ''}`;
    
    const response = await fetch(url);
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to fetch guidance');
    }
    
    return response.json();
  }
};