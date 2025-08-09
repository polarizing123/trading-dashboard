import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { FLAG_COLORS } from '../types/flag';

// Types
export interface WatchlistEntry {
  symbol: string;
  date?: string; // Optional for regular watchlists
  notes?: string;
  tags?: string[];
  rating?: number; // 1-5 stars
  addedAt: string;
}

export interface Watchlist {
  id: string;
  name: string;
  type: 'regular' | 'dated' | 'flag';
  flagColor?: string; // For flag watchlists
  isSystem?: boolean; // For system watchlists that can't be deleted
  entries: WatchlistEntry[];
  created: string;
  modified: string;
}

interface WatchlistDB extends DBSchema {
  watchlists: {
    key: string;
    value: Watchlist;
  };
}

class WatchlistService {
  private db: IDBPDatabase<WatchlistDB> | null = null;
  private readonly DB_NAME = 'AlpacaTradingWatchlists';
  private readonly DB_VERSION = 1;
  private initPromise: Promise<void> | null = null;

  async init(): Promise<void> {
    // If already initialized, return immediately
    if (this.db) return;
    
    // If initialization is in progress, wait for it
    if (this.initPromise) {
      return this.initPromise;
    }
    
    // Start initialization and store the promise
    this.initPromise = this.doInit();
    
    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }
  
  private async doInit(): Promise<void> {
    this.db = await openDB<WatchlistDB>(this.DB_NAME, this.DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('watchlists')) {
          db.createObjectStore('watchlists', { keyPath: 'id' });
        }
      },
    });

    // Create default watchlists if none exist
    const allWatchlists = await this.getAllWatchlists();
    if (allWatchlists.length === 0) {
      await this.createWatchlist('My Watchlist', 'regular');
      await this.createWatchlist('Event Watchlist', 'dated');
    }
    
    // Ensure all flag watchlists exist
    await this.ensureFlagWatchlists();
  }

  private async ensureDB(): Promise<IDBPDatabase<WatchlistDB>> {
    if (!this.db) {
      await this.init();
    }
    return this.db!;
  }

  // Watchlist CRUD operations
  async createWatchlist(name: string, type: 'regular' | 'dated' | 'flag', options?: { flagColor?: string; isSystem?: boolean }): Promise<Watchlist> {
    const db = await this.ensureDB();
    
    // Check if a watchlist with this name already exists
    const existingWatchlists = await this.getAllWatchlists();
    const exists = existingWatchlists.some(wl => wl.name === name);
    
    if (exists) {
      // Return the existing watchlist instead of creating a duplicate
      return existingWatchlists.find(wl => wl.name === name)!;
    }
    
    const watchlist: Watchlist = {
      id: `wl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      type,
      flagColor: options?.flagColor,
      isSystem: options?.isSystem,
      entries: [],
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
    };
    
    await db.add('watchlists', watchlist);
    return watchlist;
  }

  async getAllWatchlists(): Promise<Watchlist[]> {
    const db = await this.ensureDB();
    return await db.getAll('watchlists');
  }

  async getWatchlist(id: string): Promise<Watchlist | undefined> {
    const db = await this.ensureDB();
    return await db.get('watchlists', id);
  }

  async updateWatchlist(watchlist: Watchlist): Promise<void> {
    const db = await this.ensureDB();
    watchlist.modified = new Date().toISOString();
    await db.put('watchlists', watchlist);
  }

  async deleteWatchlist(id: string): Promise<void> {
    const db = await this.ensureDB();
    const watchlist = await this.getWatchlist(id);
    
    // Prevent deletion of system watchlists
    if (watchlist?.isSystem) {
      throw new Error('Cannot delete system watchlists');
    }
    
    await db.delete('watchlists', id);
  }

  // Entry operations
  async addEntry(watchlistId: string, entry: Omit<WatchlistEntry, 'addedAt'>): Promise<void> {
    const watchlist = await this.getWatchlist(watchlistId);
    if (!watchlist) throw new Error('Watchlist not found');

    // Check if entry already exists
    const exists = watchlist.entries.some(e => 
      e.symbol === entry.symbol && e.date === entry.date
    );

    if (!exists) {
      watchlist.entries.push({
        ...entry,
        addedAt: new Date().toISOString(),
      });
      await this.updateWatchlist(watchlist);
    }
  }

  async removeEntry(watchlistId: string, symbol: string, date?: string): Promise<void> {
    const watchlist = await this.getWatchlist(watchlistId);
    if (!watchlist) throw new Error('Watchlist not found');

    watchlist.entries = watchlist.entries.filter(e => 
      !(e.symbol === symbol && e.date === date)
    );
    await this.updateWatchlist(watchlist);
  }

  async updateEntry(
    watchlistId: string, 
    symbol: string, 
    date: string | undefined,
    updates: Partial<WatchlistEntry>
  ): Promise<void> {
    const watchlist = await this.getWatchlist(watchlistId);
    if (!watchlist) throw new Error('Watchlist not found');

    const entryIndex = watchlist.entries.findIndex(e => 
      e.symbol === symbol && e.date === date
    );

    if (entryIndex !== -1) {
      watchlist.entries[entryIndex] = {
        ...watchlist.entries[entryIndex],
        ...updates,
      };
      await this.updateWatchlist(watchlist);
    }
  }

  // Bulk operations
  async addMultipleEntries(watchlistId: string, entries: Omit<WatchlistEntry, 'addedAt'>[]): Promise<void> {
    const watchlist = await this.getWatchlist(watchlistId);
    if (!watchlist) throw new Error('Watchlist not found');

    const timestamp = new Date().toISOString();
    const newEntries = entries.filter(entry => 
      !watchlist.entries.some(e => e.symbol === entry.symbol && e.date === entry.date)
    ).map(entry => ({
      ...entry,
      addedAt: timestamp,
    }));

    if (newEntries.length > 0) {
      watchlist.entries.push(...newEntries);
      await this.updateWatchlist(watchlist);
    }
  }

  // Search and filter
  async searchWatchlists(query: string): Promise<Watchlist[]> {
    const watchlists = await this.getAllWatchlists();
    const lowerQuery = query.toLowerCase();
    
    return watchlists.filter(wl => 
      wl.name.toLowerCase().includes(lowerQuery) ||
      wl.entries.some(e => 
        e.symbol.toLowerCase().includes(lowerQuery) ||
        e.notes?.toLowerCase().includes(lowerQuery) ||
        e.tags?.some(tag => tag.toLowerCase().includes(lowerQuery))
      )
    );
  }

  // Parse quick-add input
  parseQuickAdd(input: string, type: 'regular' | 'dated' | 'flag'): Omit<WatchlistEntry, 'addedAt'> | null {
    const trimmed = input.trim();
    if (!trimmed) return null;

    if (type === 'regular') {
      // Format: "SYMBOL [notes] *3 #tag1 #tag2" (where *3 is rating)
      const symbolMatch = trimmed.match(/^([A-Z0-9.-]+)/i);
      if (!symbolMatch) return null;

      const symbol = symbolMatch[1].toUpperCase();
      const remainder = trimmed.slice(symbol.length).trim();
      
      // Extract rating (e.g., *3 or ****)
      let rating: number | undefined;
      const starRatingMatch = remainder.match(/\*(\d)/);
      const multiStarMatch = remainder.match(/(\*+)(?!\d)/);
      
      if (starRatingMatch) {
        rating = Math.min(5, Math.max(1, parseInt(starRatingMatch[1])));
      } else if (multiStarMatch) {
        rating = Math.min(5, multiStarMatch[1].length);
      }
      
      // Remove rating from remainder
      let cleanRemainder = remainder;
      if (starRatingMatch) {
        cleanRemainder = cleanRemainder.replace(/\*\d/g, '');
      } else if (multiStarMatch) {
        cleanRemainder = cleanRemainder.replace(/\*+/g, '');
      }
      
      // Extract tags
      const tags: string[] = [];
      let tagMatch;
      const tagRegex = /#(\w+)/g;
      while ((tagMatch = tagRegex.exec(cleanRemainder)) !== null) {
        tags.push(tagMatch[1]);
      }

      // Extract notes (everything that's not a tag or rating)
      const notes = cleanRemainder.replace(/#\w+/g, '').trim();

      return {
        symbol,
        notes: notes || undefined,
        tags: tags.length > 0 ? tags : undefined,
        rating,
      };
    } else if (type === 'flag') {
      // Flag watchlists work like dated watchlists
      // Format: "SYMBOL YYYY-MM-DD [notes] *3 #tag1 #tag2" (where *3 is rating)
      const match = trimmed.match(/^([A-Z0-9.-]+)\s+(\d{4}-\d{2}-\d{2})/i);
      if (!match) return null;

      const symbol = match[1].toUpperCase();
      const date = match[2];
      const remainder = trimmed.slice(match[0].length).trim();

      // Extract rating (e.g., *3 or ****)
      let rating: number | undefined;
      const starRatingMatch = remainder.match(/\*(\d)/);
      const multiStarMatch = remainder.match(/(\*+)(?!\d)/);
      
      if (starRatingMatch) {
        rating = Math.min(5, Math.max(1, parseInt(starRatingMatch[1])));
      } else if (multiStarMatch) {
        rating = Math.min(5, multiStarMatch[1].length);
      }
      
      // Remove rating from remainder
      let cleanRemainder = remainder;
      if (starRatingMatch) {
        cleanRemainder = cleanRemainder.replace(/\*\d/g, '');
      } else if (multiStarMatch) {
        cleanRemainder = cleanRemainder.replace(/\*+/g, '');
      }

      // Extract tags
      const tags: string[] = [];
      let tagMatch;
      const tagRegex = /#(\w+)/g;
      while ((tagMatch = tagRegex.exec(cleanRemainder)) !== null) {
        tags.push(tagMatch[1]);
      }

      // Extract notes
      const notes = cleanRemainder.replace(/#\w+/g, '').trim();

      return {
        symbol,
        date,
        notes: notes || undefined,
        tags: tags.length > 0 ? tags : undefined,
        rating,
      };
    } else {
      // Format: "SYMBOL YYYY-MM-DD [notes] *3 #tag1 #tag2" (where *3 is rating)
      const match = trimmed.match(/^([A-Z0-9.-]+)\s+(\d{4}-\d{2}-\d{2})/i);
      if (!match) return null;

      const symbol = match[1].toUpperCase();
      const date = match[2];
      const remainder = trimmed.slice(match[0].length).trim();

      // Extract rating (e.g., *3 or ****)
      let rating: number | undefined;
      const starRatingMatch = remainder.match(/\*(\d)/);
      const multiStarMatch = remainder.match(/(\*+)(?!\d)/);
      
      if (starRatingMatch) {
        rating = Math.min(5, Math.max(1, parseInt(starRatingMatch[1])));
      } else if (multiStarMatch) {
        rating = Math.min(5, multiStarMatch[1].length);
      }
      
      // Remove rating from remainder
      let cleanRemainder = remainder;
      if (starRatingMatch) {
        cleanRemainder = cleanRemainder.replace(/\*\d/g, '');
      } else if (multiStarMatch) {
        cleanRemainder = cleanRemainder.replace(/\*+/g, '');
      }

      // Extract tags
      const tags: string[] = [];
      let tagMatch;
      const tagRegex = /#(\w+)/g;
      while ((tagMatch = tagRegex.exec(cleanRemainder)) !== null) {
        tags.push(tagMatch[1]);
      }

      // Extract notes
      const notes = cleanRemainder.replace(/#\w+/g, '').trim();

      return {
        symbol,
        date,
        notes: notes || undefined,
        tags: tags.length > 0 ? tags : undefined,
        rating,
      };
    }
  }

  // Flag watchlist operations
  private async ensureFlagWatchlists(): Promise<void> {
    const watchlists = await this.getAllWatchlists();
    
    for (const flagColor of FLAG_COLORS) {
      const exists = watchlists.some(w => 
        w.type === 'flag' && w.flagColor === flagColor.id
      );
      
      if (!exists) {
        await this.createWatchlist(
          `${flagColor.name} Flags`,
          'flag',
          { flagColor: flagColor.id, isSystem: true }
        );
      }
    }
  }

  async getOrCreateFlagWatchlist(flagColorId: string): Promise<Watchlist | null> {
    const watchlists = await this.getAllWatchlists();
    let flagWatchlist = watchlists.find(w => 
      w.type === 'flag' && w.flagColor === flagColorId
    );
    
    if (!flagWatchlist) {
      const flagColor = FLAG_COLORS.find(fc => fc.id === flagColorId);
      if (!flagColor) return null;
      
      flagWatchlist = await this.createWatchlist(
        `${flagColor.name} Flags`,
        'flag',
        { flagColor: flagColor.id, isSystem: true }
      );
    }
    
    return flagWatchlist;
  }

  async getStockFlag(symbol: string, date: string): Promise<string | undefined> {
    const watchlists = await this.getAllWatchlists();
    const flagWatchlists = watchlists.filter(w => w.type === 'flag');
    
    for (const watchlist of flagWatchlists) {
      const hasEntry = watchlist.entries.some(entry => 
        entry.symbol === symbol && entry.date === date
      );
      
      if (hasEntry && watchlist.flagColor) {
        return watchlist.flagColor;
      }
    }
    
    return undefined;
  }

  async addToWatchlist(watchlistId: string, entry: Omit<WatchlistEntry, 'addedAt'>): Promise<void> {
    await this.addEntry(watchlistId, entry);
  }

  async removeFromWatchlist(watchlistId: string, entryId: string): Promise<void> {
    const watchlist = await this.getWatchlist(watchlistId);
    if (!watchlist) throw new Error('Watchlist not found');
    
    const entry = watchlist.entries.find(e => 
      `${e.symbol}_${e.date || 'regular'}` === entryId
    );
    
    if (entry) {
      await this.removeEntry(watchlistId, entry.symbol, entry.date);
    }
  }

  async getWatchlistItems(watchlistId: string): Promise<Array<WatchlistEntry & { id: string }>> {
    const watchlist = await this.getWatchlist(watchlistId);
    if (!watchlist) return [];
    
    return watchlist.entries.map(entry => ({
      ...entry,
      id: `${entry.symbol}_${entry.date || 'regular'}`
    }));
  }
}

export const watchlistService = new WatchlistService();