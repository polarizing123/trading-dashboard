import React, { useState, useEffect } from 'react';
import { newsService, NewsItem, NewsResponse } from '../../../../services/newsService';
import './NewsModule.css';

interface NewsModuleProps {
  symbol: string;
  date: string;
  fontFamily?: 'courier' | 'consolas' | 'monaco';
  fontSize?: 'small' | 'medium' | 'large';
}

export const NewsModule: React.FC<NewsModuleProps> = ({ symbol, date, fontFamily, fontSize }) => {
  const [expandedArticles, setExpandedArticles] = useState<Set<string>>(new Set());
  const [newsData, setNewsData] = useState<NewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchNews();
  }, [symbol, date]);

  const fetchNews = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch news for date with 1 previous trading day
      const response = await newsService.getNewsWithHistory(symbol, date, 1);
      setNewsData(response);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch news');
      console.error('Error fetching news:', err);
    } finally {
      setLoading(false);
    }
  };

  // Sort news by created_at in descending order (newest first)
  const news = (newsData?.news || []).sort((a, b) => {
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  const toggleArticleExpansion = (articleId: string) => {
    const newExpanded = new Set(expandedArticles);
    if (newExpanded.has(articleId)) {
      newExpanded.delete(articleId);
    } else {
      newExpanded.add(articleId);
    }
    setExpandedArticles(newExpanded);
  };

  const renderMarketHoursBadge = (article: NewsItem) => {
    if (!newsData?.categorized) return null;
    
    const { preMarket, regularHours, afterHours, nonTradingDay } = newsData.categorized;
    
    if (preMarket.some((a: NewsItem) => a.id === article.id)) {
      return <span className="market-hours-badge pre-market">Pre-Market</span>;
    }
    if (regularHours.some((a: NewsItem) => a.id === article.id)) {
      return <span className="market-hours-badge regular-hours">Regular Hours</span>;
    }
    if (afterHours.some((a: NewsItem) => a.id === article.id)) {
      return <span className="market-hours-badge after-hours">After Hours</span>;
    }
    if (nonTradingDay.some((a: NewsItem) => a.id === article.id)) {
      return <span className="market-hours-badge non-trading">Weekend/Holiday</span>;
    }
    
    return null;
  };

  if (loading) {
    return (
      <div className="news-module-content">
        <div className="module-loading">
          <div className="loading-spinner"></div>
          <div className="loading-text">
            Loading news for {symbol}
            <span className="loading-dots"></span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="news-module-content">
        <div className="module-placeholder error">
          <h4>Error Loading News</h4>
          <p>{error}</p>
          <button className="retry-btn" onClick={fetchNews}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`news-module-content font-${fontFamily} text-${fontSize}`}>
      <div className="news-controls">
        <div className="news-summary">
          Total Articles: {news.length}
          {newsData?.categorized && (
            <span className="market-hours-summary">
              | Pre: {newsData.categorized.preMarket.length}
              | Regular: {newsData.categorized.regularHours.length}
              | After: {newsData.categorized.afterHours.length}
            </span>
          )}
        </div>
      </div>

      {news.length === 0 ? (
        <div className="module-placeholder">
          <h4>No News Found</h4>
          <p>No articles for {symbol} in the selected date range</p>
        </div>
      ) : (
        <div className="news-items">
          {news.map((article: NewsItem) => {
            const isExpanded = expandedArticles.has(article.id);
            
            return (
              <div key={article.id} className="news-item">
                <div className="news-item-header">
                  <div className="news-item-time">
                    {formatTime(article.created_at)}
                    {renderMarketHoursBadge(article)}
                  </div>
                  <div className="news-item-date">
                    {formatDate(article.created_at)}
                  </div>
                </div>
                
                <h4 
                  className={`news-item-headline ${article.content ? 'clickable' : ''}`} 
                  onClick={article.content ? () => toggleArticleExpansion(article.id) : undefined}
                >
                  {article.headline}
                </h4>
                
                <div className="news-item-author">
                  By {article.author}
                </div>
                
                {article.summary && article.summary.trim() && (
                  <div className={`news-item-summary ${isExpanded ? 'expanded' : ''}`}>
                    {article.summary}
                  </div>
                )}
                
                {isExpanded && article.content && (
                  <div 
                    className="news-item-content"
                    dangerouslySetInnerHTML={{ __html: article.content }}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};