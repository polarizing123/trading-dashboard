export interface IntradayBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
  splitFactor?: number;
  splitType?: 'forward_split' | 'reverse_split';
}

export interface NewsItem {
  id: string;
  headline: string;
  summary: string;
  content?: string;
  author: string;
  created_at: string;
  updated_at: string;
  url: string;
  images?: Array<{
    size: string;
    url: string;
  }>;
  symbols: string[];
}

export interface CompanyPeer {
  symbol: string;
  isin?: string;
  exchange?: string;
  sharesOutstanding?: number;
  shareFloat?: number;
}

export interface CompanyInfo {
  exists: boolean;
  fiscalYearEnd?: number;
  longDescription?: string;
}

export interface GapItem {
  symbol: string;
  name: string;
  date: string;
  previousClose: number;
  open: number;
  gapPercentage: number;
  volume: number;
  close: number;
  dayChangePercentage: number;
  dollarVolume?: number;
  avgVolume20?: number;
  avgDollarVolume20?: number;
  rvol?: number;
  premarketVolume?: number;
  premarketDollarVolume?: number;
  premarketGapPercentage?: number;
  news?: NewsItem[];
  sharesOutstanding?: number;
  shareFloat?: number;
  sharesShort?: number;
  sharesShortPercentOfFloat?: number;
  premarketCap?: number;
  marketCap?: number;
  company?: CompanyInfo;
  peers?: CompanyPeer[];
  earningsEvent?: boolean;
  guidanceEvent?: boolean;
  hasPreMarketOrAfterHoursNews?: boolean;
}

export interface GapAnalysisResponse {
  date: string;
  totalGapsFound: number;
  minGapPercentage: number;
  minPrice: number;
  maxPrice: number | null;
  minDollarVolume: number;
  gaps: GapItem[];
  performanceReport?: {
    totalDuration: number;
    steps: Array<{
      step: string;
      duration: number;
      details?: any;
    }>;
  };
}

export interface GapStatsByDateResponse {
  startDate: string;
  endDate: string;
  minGapPercentage: number;
  tradingDays: number;
  statsByDate: Array<{
    date: string;
    totalGaps: number;
    positiveGaps: number;
    negativeGaps: number;
    avgGapPercentage: number;
    largestGap: GapItem | null;
  }>;
}

export interface EarningsItem {
  date: string;
  period: string;
  eps: number | null;
  epsEst: number | null;
  epsSurprise: number | null;
  epsSurprisePercent: number | null;
  revenue: number | null;
  revenueEst: number | null;
  revenueSurprise: number | null;
  revenueSurprisePercent: number | null;
  time: string;
  importance: number;
}

export interface EarningsResponse {
  symbol: string;
  earnings: EarningsItem[];
}