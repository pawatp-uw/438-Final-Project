// Turns computePortfolio()'s results into the lists the charts draw.
// Plain JavaScript (no React), so it can be tested like the rest of the math.

// Colors for the stocks in the allocation chart. The order matters: it was checked so
// that neighboring colors stay easy to tell apart, including for colorblind viewers.
export const STOCK_COLORS = [
  "#257de0", // blue
  "#f47230", // orange
  "#00b894", // aqua
  "#f2a600", // yellow
  "#ee7fac", // pink
  "#008a17", // green
  "#6a4ce2", // violet
];
export const OTHER_COLOR = "#8c8c8c"; // gray, for "Other"
export const CASH_COLOR = "#d0d0d0"; // light gray, for cash

// Gain and loss bars: blue and red (green and red are hard to tell apart for
// colorblind viewers, so the bars don't use the green of the gain text)
export const GAIN_COLOR = "#257de0";
export const LOSS_COLOR = "#cf222e";

/**
 * Slices for the allocation (donut) chart: each stock's share of the portfolio, plus cash.
 * Up to 7 stocks get their own slice. Any more are grouped into one "Other" slice.
 *
 * @param holdings  computePortfolio().holdings (already sorted biggest first)
 * @param cash      computePortfolio().cash
 * @returns e.g. [{ name: "AAPL", value: 3400, percent: 0.34, color: "#257de0" }, ...]
 */
export function allocationSlices(holdings, cash) {
  const shown = holdings.slice(0, STOCK_COLORS.length);
  const rest = holdings.slice(STOCK_COLORS.length);

  // Each stock keeps the same color as long as you own it: colors go in A-Z order
  // of the symbols, so a price change that reorders the slices doesn't repaint them.
  const symbolsAtoZ = shown.map((holding) => holding.symbol).sort();

  const slices = [];
  for (const holding of shown) {
    slices.push({
      name: holding.symbol,
      value: holding.marketValue,
      color: STOCK_COLORS[symbolsAtoZ.indexOf(holding.symbol)],
    });
  }

  if (rest.length > 0) {
    let otherValue = 0;
    for (const holding of rest) {
      otherValue = otherValue + holding.marketValue;
    }
    slices.push({ name: `Other (${rest.length} stocks)`, value: otherValue, color: OTHER_COLOR });
  }

  // Leave out cash under a cent
  if (cash >= 0.005) {
    slices.push({ name: "Cash", value: cash, color: CASH_COLOR });
  }

  let total = 0;
  for (const slice of slices) {
    total = total + slice.value;
  }
  if (total <= 0) {
    return [];
  }
  return slices.map((slice) => ({ ...slice, percent: slice.value / total }));
}

/**
 * Bars for the gain-by-stock chart: for each stock, the profit you've already made
 * (sales and dividends) plus the profit on shares you still own. Stocks you've sold
 * completely are included too. Fees aren't tied to one stock, so they're left out.
 *
 * @param portfolio  the result of computePortfolio()
 * @returns e.g. [{ symbol: "AAPL", realized: 120, unrealized: 300, total: 420 }, ...]
 *          biggest gain first
 */
export function gainsByStock(portfolio) {
  // Every stock that has a gain: the ones you own, and the ones with realized gains
  const symbols = portfolio.holdings.map((holding) => holding.symbol);
  for (const symbol of Object.keys(portfolio.realizedBySymbol)) {
    if (!symbols.includes(symbol)) {
      symbols.push(symbol);
    }
  }

  const bars = symbols.map((symbol) => {
    const matches = portfolio.holdings.filter((holding) => holding.symbol === symbol);
    const unrealized = matches.length > 0 ? matches[0].unrealizedGain : 0;
    const realized = portfolio.realizedBySymbol[symbol] || 0;
    return { symbol: symbol, realized: realized, unrealized: unrealized, total: realized + unrealized };
  });

  bars.sort((a, b) => b.total - a.total);
  return bars;
}
