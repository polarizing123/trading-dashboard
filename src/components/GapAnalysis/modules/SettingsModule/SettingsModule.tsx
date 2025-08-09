import React from 'react';
import './SettingsModule.css';

interface SettingsModuleProps {
  fontFamily: 'courier' | 'consolas' | 'monaco';
  fontSize: 'small' | 'medium' | 'large';
  onFontFamilyChange: (fontFamily: 'courier' | 'consolas' | 'monaco') => void;
  onFontSizeChange: (fontSize: 'small' | 'medium' | 'large') => void;
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  fontFamily,
  fontSize,
  onFontFamilyChange,
  onFontSizeChange
}) => {
  return (
    <div className={`settings-module font-${fontFamily} text-${fontSize}`}>
      <div className="settings-content">
        <div className="settings-section">
          <h3 className="settings-section-title">Display Settings</h3>
          
          <div className="settings-group">
            <label className="settings-label">Font Family</label>
            <div className="settings-options">
              <button
                className={`settings-option ${fontFamily === 'courier' ? 'active' : ''}`}
                onClick={() => onFontFamilyChange('courier')}
              >
                Courier New
              </button>
              <button
                className={`settings-option ${fontFamily === 'consolas' ? 'active' : ''}`}
                onClick={() => onFontFamilyChange('consolas')}
              >
                Consolas
              </button>
              <button
                className={`settings-option ${fontFamily === 'monaco' ? 'active' : ''}`}
                onClick={() => onFontFamilyChange('monaco')}
              >
                Monaco
              </button>
            </div>
          </div>
          
          <div className="settings-group">
            <label className="settings-label">Font Size</label>
            <div className="settings-options">
              <button
                className={`settings-option ${fontSize === 'small' ? 'active' : ''}`}
                onClick={() => onFontSizeChange('small')}
              >
                Small
              </button>
              <button
                className={`settings-option ${fontSize === 'medium' ? 'active' : ''}`}
                onClick={() => onFontSizeChange('medium')}
              >
                Medium
              </button>
              <button
                className={`settings-option ${fontSize === 'large' ? 'active' : ''}`}
                onClick={() => onFontSizeChange('large')}
              >
                Large
              </button>
            </div>
          </div>
          
          <div className="settings-preview">
            <label className="settings-label">Preview</label>
            <div className="preview-box">
              <p>The quick brown fox jumps over the lazy dog</p>
              <p>ABCDEFGHIJKLMNOPQRSTUVWXYZ</p>
              <p>abcdefghijklmnopqrstuvwxyz</p>
              <p>0123456789 !@#$%^&*()</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};