export interface Earning {
  currency: string;
  cusip: string;
  date: string;
  date_confirmed: number;
  eps: string;
  eps_est: string;
  eps_prior: string;
  eps_surprise: string;
  eps_surprise_percent: string;
  eps_type: string;
  exchange: string;
  footnotes: string[];
  id: string;
  importance: number;
  isin: string;
  name: string;
  notes: string;
  period: string;
  period_year: number;
  refinitiv_cps: string;
  refinitiv_ffo: string;
  refinitiv_gps: string;
  refinitiv_grm: string;
  revenue: string;
  revenue_est: string;
  revenue_prior: string;
  revenue_surprise: string;
  revenue_surprise_percent: string;
  revenue_type: string;
  ticker: string;
  time: string;
  updated: number;
  lastTradePrice: number | null;
  lastTradeTimestamp: string | null;
  closingPrice: number | null;
  pmAhChangePercent: number | null;
}

export interface EarningsData {
  currentDate: string;
  previousTradingDate: string;
  preMarketEarnings: Earning[];
  afterHoursEarnings: Earning[];
}