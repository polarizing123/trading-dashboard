export interface Asset {
  id: string;
  class: string;
  exchange: string;
  symbol: string;
  name: string;
  status: string;
  tradable: boolean;
  marginable: boolean;
  shortable: boolean;
  easy_to_borrow: boolean;
  fractionable: boolean;
  // Price data
  lastTradePrice?: number;
  closingPrice?: number;
  pmAhChangePercent?: number;
  premarketVolume?: number;
}

export interface Watchlist {
  id: string;
  account_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  assets?: Asset[];
}

export interface CreateWatchlistRequest {
  name: string;
  symbols?: string[];
}

export interface UpdateWatchlistRequest {
  name?: string;
  symbols?: string[];
}

export interface AddAssetRequest {
  symbol: string;
}