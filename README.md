# Trading Dashboard

A comprehensive React-based trading dashboard for Alpaca Markets integration.

## Features

- **Market Screener** - Real-time stock screening with gap analysis
- **Interactive Charts** - Advanced charting with TradingView integration
- **Watchlists** - Manage and track multiple watchlists
- **News Feed** - Real-time market news integration
- **Earnings Calendar** - Track upcoming earnings reports
- **Performance Analytics** - Historical performance tracking
- **Trading Module** - Execute trades with risk management
- **Company Information** - Detailed stock information display

## Tech Stack

- React with TypeScript
- TradingView Lightweight Charts
- Alpaca Markets API
- IndexedDB for local storage

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Alpaca Markets API credentials

### Installation

```bash
npm install
```

### Configuration

Create a `.env` file in the root directory with your Alpaca credentials:

```
REACT_APP_ALPACA_API_KEY=your_api_key
REACT_APP_ALPACA_SECRET_KEY=your_secret_key
```

### Running the Application

```bash
npm start
```

The application will open at [http://localhost:3000](http://localhost:3000)

### Building for Production

```bash
npm run build
```

## Project Structure

```
src/
├── components/
│   └── GapAnalysis/
│       ├── TradingDashboard.tsx    # Main dashboard component
│       ├── modules/                # Feature modules
│       │   ├── ChartModule/
│       │   ├── ScreenerModule/
│       │   ├── WatchlistsModule/
│       │   ├── NewsModule/
│       │   ├── EarningsModule/
│       │   ├── PerformanceModule/
│       │   ├── TradingModule/
│       │   └── InfoModule/
│       └── components/             # Shared components
├── services/                       # API services
├── types/                          # TypeScript definitions
└── App.tsx                        # Root component
```

## License

MIT