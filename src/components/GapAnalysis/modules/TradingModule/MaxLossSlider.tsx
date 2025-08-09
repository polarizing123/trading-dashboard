import React from 'react';
import './MaxLossSlider.css';

interface MaxLossSliderProps {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}

const MAX_LOSS_VALUES = ['1', '50', '100', '200', '300', '400', '500'];

export const MaxLossSlider: React.FC<MaxLossSliderProps> = ({ value, onChange, compact = false }) => {
  const currentIndex = MAX_LOSS_VALUES.indexOf(value) !== -1 ? MAX_LOSS_VALUES.indexOf(value) : 2; // Default to $100
  
  const handleClick = (index: number) => {
    onChange(MAX_LOSS_VALUES[index]);
  };

  return (
    <div className={`max-loss-slider ${compact ? 'compact' : ''}`}>
      <div className="slider-container">
        {compact && (
          <div className="current-value">${value}</div>
        )}
        <div className="slider-track">
          <div 
            className="slider-fill" 
            style={{ width: `${(currentIndex / (MAX_LOSS_VALUES.length - 1)) * 100}%` }}
          />
          {MAX_LOSS_VALUES.map((val, index) => (
            <div
              key={val}
              className={`slider-segment ${index <= currentIndex ? 'active' : ''}`}
              onClick={() => handleClick(index)}
              style={{ left: `${(index / (MAX_LOSS_VALUES.length - 1)) * 100}%` }}
            >
              <div className="segment-marker" />
              <div className="segment-label">${val}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};