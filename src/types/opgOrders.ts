export interface QueuedOrder {
  id: string;
  symbol: string;
  riskAmount: number;
  maxPositionSizePercent?: number; // Optional order-specific position limit
  status: 'pending' | 'processing' | 'submitted' | 'failed' | 'cancelled';
  submittedAt?: string;
  createdAt: string;
  error?: string;
  orderDetails?: {
    qty: number;
    askPrice: number;
    latestTradePrice?: number;
    stopLoss: number;
    adrPercent: number;
    originalQty?: number;
    adjustedForPositionLimit?: boolean;
    // Additional calculation details
    riskPerShare: number;
    priceSource: 'latest_trade' | 'live_quote' | 'previous_close';
    portfolioValue: number;
    maxPositionSizePercent: number;
    maxPositionValue: number;
    orderValue: number;
    stopLossAmount: number;
  };
}

export interface MarketClock {
  timestamp: string;
  is_open: boolean;
  next_open: string;
  next_close: string;
}

export interface Account {
  account_number: string;
  status: string;
  currency: string;
  buying_power: string;
  regt_buying_power: string;
  daytrading_buying_power: string;
  cash: string;
  created_at: string;
  trade_suspended_by_user: boolean;
  trading_blocked: boolean;
  transfers_blocked: boolean;
  account_blocked: boolean;
  portfolio_value: string;
  last_equity: string;
  equity: string;
  initial_margin: string;
  maintenance_margin: string;
}

export interface Settings {
  maxPositionSizePercent: number;
}