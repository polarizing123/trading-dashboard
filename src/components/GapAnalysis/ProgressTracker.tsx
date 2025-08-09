import React from 'react';
import './ProgressTracker.css';

interface ProgressStep {
  step: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  details?: any;
}

interface ProgressTrackerProps {
  steps: ProgressStep[];
  currentStep?: string;
  totalDuration?: number;
}

export const ProgressTracker: React.FC<ProgressTrackerProps> = ({ steps, currentStep, totalDuration }) => {
  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const getStepStatus = (step: ProgressStep) => {
    if (step.endTime) return 'completed';
    if (step.step === currentStep) return 'active';
    return 'pending';
  };

  return (
    <div className="progress-tracker">
      <div className="progress-header">
        <h3>Query Progress</h3>
        {totalDuration && (
          <span className="total-duration">Total: {formatDuration(totalDuration)}</span>
        )}
      </div>
      <div className="progress-steps">
        {[...steps].reverse().slice(0, 2).map((step, index) => (
          <div key={steps.length - 1 - index} className={`progress-step ${getStepStatus(step)}`}>
            <div className="step-indicator">
              {getStepStatus(step) === 'completed' ? '✓' : 
               getStepStatus(step) === 'active' ? '⏳' : '○'}
            </div>
            <div className="step-content">
              <div className="step-name">{step.step}</div>
              {step.details && (
                <div className="step-details">
                  {Object.entries(step.details).map(([key, value]) => (
                    <span key={key} className="detail-item">
                      {key}: {String(value)}
                    </span>
                  ))}
                </div>
              )}
              {step.duration && (
                <div className="step-duration">{formatDuration(step.duration)}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};