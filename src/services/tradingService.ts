import axios from 'axios';

const API_BASE_URL = '/api/trading';

export interface CalculateSharesParams {
  symbol: string;
  maxLossAmount: number;
  stopStrategy: 'LOD' | 'PM_LOD';
}

export interface CalculateSharesResponse {
  symbol: string;
  currentPrice: number;
  stopPrice: number;
  stopSource: string;
  stopStrategy: string;
  riskPerShare: number;
  shares: number;
  positionValue: number;
  maxLossAmount: number;
  actualMaxLoss: number;
  buyingPower: number;
  hasSufficientFunds: boolean;
  stopPercentage: number;
}

export interface PlaceOrderParams {
  symbol: string;
  quantity: number;
  stopPrice: number;
}

export interface PlaceOrderResponse {
  success: boolean;
  order: {
    id: string;
    symbol: string;
    qty: number;
    side: string;
    type: string;
    status: string;
    submitted_at: string;
    order_class: string;
    stop_price: number;
  };
}

export interface PositionStatus {
  hasPosition: boolean;
  position: {
    symbol: string;
    qty: number;
    avg_entry_price: number;
    market_value: number;
    unrealized_pl: number;
    unrealized_plpc: number;
  } | null;
  openOrders: Array<{
    id: string;
    type: string;
    side: string;
    qty: number;
    status: string;
    stop_price?: number;
  }>;
}

export interface ClosePositionParams {
  symbol: string;
  percentage?: number;
}

export interface ClosePositionResponse {
  success: boolean;
  order: {
    id: string;
    symbol: string;
    qty: number;
    side: string;
    type: string;
    status: string;
    submitted_at: string;
  };
  closedPercentage: number;
  closedQty: number;
  remainingQty: number;
}

class TradingService {
  async calculateShares(params: CalculateSharesParams): Promise<CalculateSharesResponse> {
    try {
      const response = await axios.post<CalculateSharesResponse>(
        `${API_BASE_URL}/calculate-shares`,
        params
      );
      return response.data;
    } catch (error: any) {
      console.error('Error calculating shares:', error);
      throw error;
    }
  }

  async placeOrder(params: PlaceOrderParams): Promise<PlaceOrderResponse> {
    try {
      const response = await axios.post<PlaceOrderResponse>(
        `${API_BASE_URL}/place-order`,
        params
      );
      return response.data;
    } catch (error: any) {
      console.error('Error placing order:', error);
      throw error;
    }
  }

  async getPositionStatus(symbol: string): Promise<PositionStatus> {
    try {
      const response = await axios.get<PositionStatus>(
        `${API_BASE_URL}/position/${symbol}`
      );
      return response.data;
    } catch (error: any) {
      console.error('Error getting position status:', error);
      throw error;
    }
  }

  async closePosition(params: ClosePositionParams): Promise<ClosePositionResponse> {
    try {
      const response = await axios.post<ClosePositionResponse>(
        `${API_BASE_URL}/close-position`,
        params
      );
      return response.data;
    } catch (error: any) {
      console.error('Error closing position:', error);
      throw error;
    }
  }
}

export const tradingService = new TradingService();