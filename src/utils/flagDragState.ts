// Global state for flag drag operations
export interface FlagDragState {
  isDragging: boolean;
  isRightClick: boolean;
  flagColorId?: string;
}

class FlagDragManager {
  private state: FlagDragState = {
    isDragging: false,
    isRightClick: false,
    flagColorId: undefined
  };
  
  private listeners: Set<(state: FlagDragState) => void> = new Set();
  
  startDrag(isRightClick: boolean, flagColorId?: string) {
    this.state = {
      isDragging: true,
      isRightClick,
      flagColorId
    };
    this.notifyListeners();
  }
  
  endDrag() {
    this.state = {
      isDragging: false,
      isRightClick: false,
      flagColorId: undefined
    };
    this.notifyListeners();
  }
  
  getState(): FlagDragState {
    return { ...this.state };
  }
  
  subscribe(listener: (state: FlagDragState) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  
  private notifyListeners() {
    this.listeners.forEach(listener => listener(this.state));
  }
}

export const flagDragManager = new FlagDragManager();