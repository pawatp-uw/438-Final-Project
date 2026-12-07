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
  doesn't erase past profit. This always equals realized gain + unrealized gain.
- **Automatic deposits (real portfolio only):** if you log a purchase without logging the deposit that
  paid for it, the missing cash is counted as a deposit, so your gain isn't inflated or negative.
  In the simulator, a trade without enough cash is rejected instead.
- **Prices:** holdings are valued at the latest market price from Twelve Data, or at the last trade price
  if no live price is available (marked with `*`). The free plan allows 8 stocks per minute and 800 per
  day, so prices are fetched up to 8 stocks per request and reused for 5 minutes. With more than 8
  stocks, the rest load in later rounds, about a minute apart (17 stocks take about 2 minutes). See
  [`src/lib/prices.js`](src/lib/prices.js).

The calculation lives in [`src/lib/portfolio.js`](src/lib/portfolio.js) and is shared by the real
portfolio and the simulator. Hand-worked examples are in
[`src/lib/portfolio.test.js`](src/lib/portfolio.test.js). Run them with `npm test`.

## Data stored in Firestore

Only transactions are stored. Every number on the dashboard is calculated from them.

Collection `transactions`, one document per transaction:

| Field | Example | Notes |
|---|---|---|
| `userId` | `"abc123"` | Owner's Firebase Auth uid |
| `portfolio` | `"real"` | `"real"` or `"sim"` (simulator) |
| `type` | `"buy"` | `buy`, `sell`, `deposit`, `withdraw`, `dividend`, `fee` |
| `date` | `"2026-01-15"` | |
| `symbol` | `"AAPL"` | Buy, sell, and (optionally) dividend |
| `shares`, `price` | `10`, `150.25` | Buy and sell |
| `amount` | `1000` | Deposit, withdraw, dividend, fee |
| `createdAt` | `1796500000000` | Milliseconds; orders transactions on the same date |

Security rules are in [`firestore.rules`](firestore.rules): each user can only read and change
their own transactions.

## Development plan

| Phase | Status | Scope |
|---|---|---|
| 1. Setup | Done | Vite + React app, routing, Firebase auth, nav bar, page shells |
| 2. Engine and real portfolio | Done | Transaction entry and list, gain calculations, stat cards, holdings |
| 3. Live prices | Done | Twelve Data quotes, caching, "prices as of" label |
| 4. Simulator | | $10,000 virtual portfolio, buy/sell with validation, trade history |
| 5. Charts | | Allocation donut, realized vs. unrealized chart |
| 6. Polish and ship | | Responsive layout, empty/error states, deploy |

## AI use

See [ai-use.md](ai-use.md).
