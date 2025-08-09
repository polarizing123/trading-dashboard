export interface RangeData {
  symbol: string;
  startTime: string;
  endTime: string;
  high: number;
  low: number;
  vwap: number;
  volume: number;
  barCount: number;
  bars?: Array<{
    t: string;
    o: number;
    h: number;
    l: number;
    c: number;
    v: number;
    vw?: number;
  }>;
}

export interface RangeQueryParams {
  symbol: string;
  startTime: string;
  endTime: string;
}