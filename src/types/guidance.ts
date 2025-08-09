export interface GuidanceItem {
  id: string;
  currency: string;
  cusip: string;
  date: string;
  eps_guidance_est: string;
  eps_guidance_max: string;
  eps_guidance_min: string;
  eps_guidance_prior_max: string;
  eps_guidance_prior_min: string;
  eps_type: string;
  exchange: string;
  footnotes: any[];
  importance: number;
  is_primary: string;
  name: string;
  notes: string;
  period: string;
  period_year: number;
  prelim: string;
  refinitiv_cps: string;
  refinitiv_ffo: string;
  refinitiv_gps: string;
  refinitiv_grm: string;
  revenue_guidance_est: string;
  revenue_guidance_max: string;
  revenue_guidance_min: string;
  revenue_guidance_prior_max: string;
  revenue_guidance_prior_min: string;
  revenue_type: string;
  ticker: string;
  time: string;
  updated: number;
  // Added by backend
  lastTradePrice?: number | null;
  lastTradeTimestamp?: string | null;
  closingPrice?: number | null;
  pmAhChangePercent?: number | null;
}

export interface GuidanceData {
  currentDate: string;
  previousTradingDate: string;
  preMarketGuidance: GuidanceItem[];
  afterHoursGuidance: GuidanceItem[];
}