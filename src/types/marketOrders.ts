export interface MarketQueuedOrder {
  id: string;
  symbol: string;
  riskAmount: number;
  stopType: 'lod' | 'adr';
  adrPercent?: number; // Only used when stopType is 'adr'
  maxPositionSizePercent?: number;
  createdAt: string;
  status: 'calculating' | 'submitted' | 'failed';
  submittedAt?: string;
  error?: string;
  orderDetails?: {
    entryPrice: number;
    stopLoss: number;
    quantity: number;
    riskPerShare: number;
    originalRiskPerShare?: number;
    adjustedForMinRisk: boolean;
    orderValue: number;
    maxPositionValue: number;
    maxPositionSizePercent: number;
    adjustedForPositionLimit: boolean;
    originalQuantity?: number;
    orderId?: string;
    stopOrderId?: string;
  };
}

export interface MarketOrderSettings {
  defaultRiskAmount: number;
  maxPositionSizePercent: number;
  minRiskPerShare: number;
  defaultAdrPercent: number;
}

export interface MarketOrderRequest {
  symbol: string;
  riskAmount: number;
  stopType: 'lod' | 'adr';
  adrPercent?: number; // Only used when stopType is 'adr'
  maxPositionSizePercent?: number;
}

export interface TriggerAllMarketOrdersResponse {
  successful: number;
  failed: number;
  errors: string[];
}