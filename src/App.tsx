import React from 'react';
import { TradingDashboard } from './components/GapAnalysis/TradingDashboard';
import './App.css';

function App() {
  return (
    <div className="app">
      <TradingDashboard isMainView={true} />
    </div>
  );
}

export default App;