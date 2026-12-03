# TrueGain: Portfolio Tracking and Stock Simulation

HCDE 438 final project by Pawat (Palm) Punnaket.

TrueGain is a responsive web app that brings realized gains, unrealized gains, and cash
movements (deposits, withdrawals, dividends, fees) into one dashboard, so you can see your
complete investing results across platforms. A separate simulator gives you $10,000 in
virtual cash to practice buying and selling U.S. stocks at real market prices.

## Tech stack

- React + Vite
- React Router
- Firebase Authentication and Cloud Firestore
- [Twelve Data](https://twelvedata.com) for stock prices (free plan)
- [Recharts](https://recharts.org) for charts

## Setup

1. Clone this repo and run `npm install`.
2. Create a Firebase project with **Authentication (Email/Password)** and **Cloud Firestore** turned on,
   and register a web app to get its config.
3. Copy `.env.example` to `.env.local` and fill in your Firebase config and Twelve Data API key.
4. Run `npm run dev` and open the local URL it prints.

## How gains are calculated

- **Cost basis:** average cost. Selling part of a position removes shares at the current average cost.
- **Realized gain:** (sale price − average cost) × shares sold, plus dividends, minus fees.
- **Unrealized gain:** (current price − average cost) × shares still held.
- **Total gain:** current portfolio value − net deposits (deposits − withdrawals), so withdrawing cash
  doesn't erase past profit.

## Development plan

| Phase | Status | Scope |
|---|---|---|
| 1. Setup | Done | Vite + React app, routing, Firebase auth, nav bar, page shells |
| 2. Engine and real portfolio | | Transaction entry and list, gain calculations, stat cards, holdings |
| 3. Live prices | | Twelve Data quotes, caching, "prices as of" label |
| 4. Simulator | | $10,000 virtual portfolio, buy/sell with validation, trade history |
| 5. Charts | | Allocation donut, realized vs. unrealized chart |
| 6. Polish and ship | | Responsive layout, empty/error states, deploy |

## AI use

See [ai-use.md](ai-use.md).
