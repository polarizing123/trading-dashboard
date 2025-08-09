export interface FlagColor {
  id: string;
  name: string;
  color: string;
  watchlistId?: string;
}

export const FLAG_COLORS: FlagColor[] = [
  { id: 'red', name: 'Red', color: '#ff4444' },
  { id: 'blue', name: 'Blue', color: '#4444ff' },
  { id: 'green', name: 'Green', color: '#44ff44' },
  { id: 'yellow', name: 'Yellow', color: '#ffff44' },
  { id: 'purple', name: 'Purple', color: '#ff44ff' },
  { id: 'orange', name: 'Orange', color: '#ff8844' },
];

export const DEFAULT_FLAG_COLOR = FLAG_COLORS[0]; // Red as default