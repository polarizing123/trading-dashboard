export interface DailyBar {
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  vwap: number | null;
  tradeCount: number | null;
  timestamp: string | null;
}

export interface Trade {
  price: number;
  size: number;
  timestamp: string;
}

export interface Quote {
  bidPrice: number;
  bidSize: number;
  askPrice: number;
  askSize: number;
  timestamp: string;
}

export interface MinuteBar {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
  timestamp: string;
}

export interface TickerStats {
  symbol: string;
  date: string;
  timestamp: string;
  isHistorical: boolean;
  isIntraday: boolean;
  daily: DailyBar;
  prevDaily: DailyBar | null;
  latestTrade: Trade | null;
  latestQuote: Quote | null;
  minuteBar: MinuteBar | null;
}