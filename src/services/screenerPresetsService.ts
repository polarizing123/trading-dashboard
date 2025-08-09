export interface ScreenerPreset {
  id: string;
  name: string;
  params: any; // ScreenerParams from screenerService
  columnVisibility: { [key: string]: boolean };
  watchlistId?: string; // Optional watchlist ID
  createdAt: Date;
  updatedAt: Date;
}

class ScreenerPresetsService {
  private readonly STORAGE_KEY = 'screenerPresets';

  // Get all saved presets
  getPresets(): ScreenerPreset[] {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (!stored) return [];
      
      const presets = JSON.parse(stored);
      // Convert date strings back to Date objects
      return presets.map((preset: any) => ({
        ...preset,
        createdAt: new Date(preset.createdAt),
        updatedAt: new Date(preset.updatedAt)
      }));
    } catch (error) {
      console.error('Error loading screener presets:', error);
      return [];
    }
  }

  // Save a new preset
  savePreset(name: string, params: any, columnVisibility: { [key: string]: boolean }, watchlistId?: string): ScreenerPreset {
    const presets = this.getPresets();
    
    // Remove date fields from params before saving
    const { date, startDate, endDate, ...paramsWithoutDates } = params;
    
    const newPreset: ScreenerPreset = {
      id: `preset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      params: paramsWithoutDates,
      columnVisibility,
      watchlistId,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    presets.push(newPreset);
    this.saveToStorage(presets);
    
    return newPreset;
  }

  // Update an existing preset
  updatePreset(id: string, params: any, columnVisibility: { [key: string]: boolean }, watchlistId?: string): ScreenerPreset | null {
    const presets = this.getPresets();
    const index = presets.findIndex(p => p.id === id);
    
    if (index === -1) return null;
    
    // Remove date fields from params before saving
    const { date, startDate, endDate, ...paramsWithoutDates } = params;
    
    presets[index] = {
      ...presets[index],
      params: paramsWithoutDates,
      columnVisibility,
      watchlistId,
      updatedAt: new Date()
    };
    
    this.saveToStorage(presets);
    return presets[index];
  }

  // Delete a preset
  deletePreset(id: string): boolean {
    const presets = this.getPresets();
    const filtered = presets.filter(p => p.id !== id);
    
    if (filtered.length === presets.length) return false;
    
    this.saveToStorage(filtered);
    return true;
  }

  // Rename a preset
  renamePreset(id: string, newName: string): ScreenerPreset | null {
    const presets = this.getPresets();
    const preset = presets.find(p => p.id === id);
    
    if (!preset) return null;
    
    preset.name = newName;
    preset.updatedAt = new Date();
    
    this.saveToStorage(presets);
    return preset;
  }

  private saveToStorage(presets: ScreenerPreset[]): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(presets));
    } catch (error) {
      console.error('Error saving screener presets:', error);
    }
  }
}

export const screenerPresetsService = new ScreenerPresetsService();