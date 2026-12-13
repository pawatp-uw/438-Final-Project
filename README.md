# TrueGain: Portfolio Tracking and Stock Simulation

HCDE 438 final project by Pawat (Palm) Punnaket.

TrueGain is a responsive web app that brings realized gains, unrealized gains, and cash
movements (deposits, withdrawals, dividends, fees) into one dashboard, so you can see your
complete investing results across platforms. A separate simulator gives you virtual cash
(any amount you choose) to practice buying and selling U.S. stocks at real market prices.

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

## Simulator

The simulator is the same page as My Portfolio ([`src/pages/PortfolioPage.jsx`](src/pages/PortfolioPage.jsx),
shown with `type="sim"` instead of `type="real"`), with the same stat cards, charts, holdings, and
math. The difference is that it's practice with virtual money, so it follows the rules of trading
at a real broker today:

| | My Portfolio (a record of what you did) | Simulator (practice now) |
|---|---|---|
| Price of a trade | You type what you paid | The live price only |
| Date | Any past date | Today |
| Not enough cash | Counted as a deposit | Rejected |
| Transaction types | Buy, sell, deposit, withdraw, dividend, fee | Buy, sell, deposit, withdraw |
| Fixing mistakes | Delete any transaction | Reset everything |

Why: practice is only useful if it's realistic. If you could type any price or date, you could
"buy" a stock at a price it never had and see a gain you could never really make. The simulator's
start screen explains this, with a list of what you can and can't do
([`src/components/SimulatorGuide.jsx`](src/components/SimulatorGuide.jsx)).

- You start by choosing an amount of virtual cash, and can add or withdraw cash at any time.
  Cash is saved as `deposit` and `withdraw` transactions, like in the real portfolio.
- To trade, type a ticker and click **Get price**, then buy or sell at that price. A price older
  than 5 minutes has to be looked up again.
- Everything is saved with `portfolio: "sim"`, so it never mixes with the real portfolio.
  **Reset simulator** deletes it all, so you can start again.

## Charts

Both the portfolio and the simulator show two charts, drawn with Recharts. The data for them is
prepared in [`src/lib/charts.js`](src/lib/charts.js), with tests in
[`src/lib/charts.test.js`](src/lib/charts.test.js).

- **Allocation (donut):** how the portfolio's value is split between each stock and cash. Up to 7
  stocks get their own slice; any more are grouped into "Other". The list next to the donut shows
  the same percentages and amounts as text.
- **Gain by stock (bars):** realized + unrealized gain for each stock, including stocks you've sold
  completely. Gains are blue bars to the right of $0 and losses are red bars to the left, each
  labeled with its amount. (Blue and red instead of green and red, because green and red are hard
  to tell apart for colorblind viewers.) Fees aren't tied to one stock, so they're left out.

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
| 4. Simulator | Done | Same page as the real portfolio with stricter rules: live-price trades, add/withdraw virtual cash, reset, how-it-works guide |
| 5. Charts | Done | Allocation donut and gain-by-stock bar chart (Recharts), on both pages |
| 6. Polish and ship | | Responsive layout, empty/error states, deploy |

## Deploy

The app is hosted on Firebase Hosting, in its own Firebase project (separate from the
1.4 notes app). `firebase.json` and `.firebaserc` are the same files `firebase init hosting`
makes: the site is served from `dist`, and every address is sent to `index.html` so
React Router can show the right page (a single-page app).

```bash
npm run build
firebase deploy --only hosting,firestore:rules
```

`npm run build` reads the keys from `.env.local`, so build on a computer that has it.
The deploy also publishes `firestore.rules`, so the live database uses the rules in this repo.

## AI use

See [ai-use.md](ai-use.md).
