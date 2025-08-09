import { CanvasRenderingTarget2D } from 'fancy-canvas';
import {
  Coordinate,
  DataChangedScope,
  ISeriesPrimitive,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  SeriesAttachedParameter,
  SeriesDataItemTypeMap,
  PrimitivePaneViewZOrder,
  SeriesType,
  Time,
  IChartApi,
  ISeriesApi,
  SeriesOptionsMap,
  isUTCTimestamp,
} from 'lightweight-charts';

interface SessionHighlightingRendererData {
  x: Coordinate | number;
  color: string;
}

class SessionHighlightingPaneRenderer implements IPrimitivePaneRenderer {
  _viewData: SessionHighlightingViewData;
  constructor(data: SessionHighlightingViewData) {
    this._viewData = data;
  }
  draw(target: CanvasRenderingTarget2D) {
    const points: SessionHighlightingRendererData[] = this._viewData.data;
    target.useBitmapCoordinateSpace(scope => {
      const ctx = scope.context;
      const yTop = 0;
      const height = scope.bitmapSize.height;
      const halfWidth =
        (scope.horizontalPixelRatio * this._viewData.barWidth) / 2;
      const cutOff = -1 * (halfWidth + 1);
      const maxX = scope.bitmapSize.width;
      
      // Group consecutive points with the same color
      let currentColor = '';
      let startX = -1;
      let endX = -1;
      
      const drawSession = () => {
        if (startX >= 0 && currentColor !== 'rgba(0, 0, 0, 0)') {
          ctx.fillStyle = currentColor;
          ctx.fillRect(startX, yTop, endX - startX, height);
          
          // Draw subtle vertical lines at session boundaries
          ctx.strokeStyle = currentColor.replace('0.15)', '0.3)');
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(startX, yTop);
          ctx.lineTo(startX, height);
          ctx.moveTo(endX, yTop);
          ctx.lineTo(endX, height);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      };
      
      points.forEach((point, index) => {
        const xScaled = point.x * scope.horizontalPixelRatio;
        if (xScaled < cutOff) return;
        
        const x1 = Math.max(0, Math.round(xScaled - halfWidth));
        const x2 = Math.min(maxX, Math.round(xScaled + halfWidth));
        
        if (point.color !== currentColor) {
          drawSession();
          currentColor = point.color || 'rgba(0, 0, 0, 0)';
          startX = x1;
        }
        endX = x2;
        
        if (index === points.length - 1) {
          drawSession();
        }
      });
    });
  }
}

interface SessionHighlightingViewData {
  data: SessionHighlightingRendererData[];
  barWidth: number;
}

class SessionHighlightingPaneView implements IPrimitivePaneView {
  _source: SessionHighlighting;
  _data: SessionHighlightingViewData;

  constructor(source: SessionHighlighting) {
    this._source = source;
    this._data = {
      data: [],
      barWidth: 6,
    };
  }

  update() {
    const timeScale = this._source.chart.timeScale();
    this._data.data = this._source._backgroundColors.map(d => {
      return {
        x: timeScale.timeToCoordinate(d.time) ?? -100,
        color: d.color,
      };
    });
    if (this._data.data.length > 1) {
      this._data.barWidth = this._data.data[1].x - this._data.data[0].x;
    } else {
      this._data.barWidth = 6;
    }
  }

  renderer() {
    return new SessionHighlightingPaneRenderer(this._data);
  }

  zOrder(): PrimitivePaneViewZOrder {
    return 'bottom';
  }
}

interface BackgroundData {
  time: Time;
  color: string;
}

export type SessionHighlighter = (time: Time) => string;

export class SessionHighlighting implements ISeriesPrimitive<Time> {
  _paneViews: SessionHighlightingPaneView[];
  _seriesData: SeriesDataItemTypeMap[SeriesType][] = [];
  _backgroundColors: BackgroundData[] = [];
  _highlighter: SessionHighlighter;
  private _chart: IChartApi | undefined = undefined;
  private _series: ISeriesApi<keyof SeriesOptionsMap> | undefined = undefined;
  private _requestUpdate?: () => void;

  constructor(highlighter: SessionHighlighter) {
    this._highlighter = highlighter;
    this._paneViews = [new SessionHighlightingPaneView(this)];
  }

  updateAllViews() {
    this._paneViews.forEach(pw => pw.update());
  }

  paneViews() {
    return this._paneViews;
  }

  attached(p: SeriesAttachedParameter<Time>): void {
    this._chart = p.chart;
    this._series = p.series;
    this._requestUpdate = p.requestUpdate;
    this._series.subscribeDataChanged(this._fireDataUpdated);
    this.dataUpdated('full');
  }

  detached() {
    this._series?.unsubscribeDataChanged(this._fireDataUpdated);
    this._chart = undefined;
    this._series = undefined;
    this._requestUpdate = undefined;
  }

  dataUpdated(_scope: DataChangedScope) {
    this._backgroundColors = this.series.data().map(dataPoint => {
      return {
        time: dataPoint.time,
        color: this._highlighter(dataPoint.time),
      };
    });
    this.requestUpdate();
  }

  public get chart(): IChartApi {
    if (!this._chart) throw new Error('Chart not attached');
    return this._chart;
  }

  public get series(): ISeriesApi<keyof SeriesOptionsMap> {
    if (!this._series) throw new Error('Series not attached');
    return this._series;
  }

  protected requestUpdate(): void {
    if (this._requestUpdate) this._requestUpdate();
  }

  private _fireDataUpdated = (scope: DataChangedScope) => {
    this.dataUpdated(scope);
  }
}

// Helper function to create a session highlighter for US markets
export function createMarketSessionHighlighter(): SessionHighlighter {
  return (time: Time) => {
    // Convert time to a Date object
    let date: Date;
    if (isUTCTimestamp(time)) {
      // The time is already adjusted for ET display
      date = new Date(time * 1000);
    } else {
      date = new Date(time as string);
    }

    const hours = date.getUTCHours(); // Use UTC hours since our timestamps are adjusted
    const minutes = date.getUTCMinutes();
    const totalMinutes = hours * 60 + minutes;

    // Market hours in ET (already adjusted in our timestamps)
    // Premarket: 4:00 AM - 9:30 AM ET (240 - 570 minutes)
    // Regular: 9:30 AM - 4:00 PM ET (570 - 960 minutes)
    // After-hours: 4:00 PM - 8:00 PM ET (960 - 1200 minutes)

    if (totalMinutes >= 240 && totalMinutes < 570) {
      // Premarket
      return 'rgba(255, 170, 0, 0.15)'; // Orange background, more visible
    } else if (totalMinutes >= 960 && totalMinutes <= 1200) {
      // After-hours
      return 'rgba(100, 100, 255, 0.15)'; // Blue background, more visible
    }
    
    // Regular market hours or outside trading hours
    return 'rgba(0, 0, 0, 0)'; // Transparent
  };
}