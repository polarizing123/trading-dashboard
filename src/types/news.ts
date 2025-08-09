export interface NewsArticle {
  id: string;
  author: string;
  created_at: string;
  headline: string;
  summary: string;
  content: string;
  images?: Array<{
    size: string;
    url: string;
  }>;
  symbols: string[];
  url: string;
  updated_at: string;
}

export interface NewsResponse {
  news: NewsArticle[];
  next_page_token?: string;
}