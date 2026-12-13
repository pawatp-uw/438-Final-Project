// Tests for the chart data. Run with: npm test

import { describe, expect, test } from "vitest";
import { computePortfolio } from "./portfolio";
import {
  CASH_COLOR,
  OTHER_COLOR,
  STOCK_COLORS,
  allocationSlices,
  gainsByStock,
} from "./charts";

// A holding with just the fields the charts use
const holding = (symbol, marketValue, unrealizedGain = 0) => ({ symbol, marketValue, unrealizedGain });

describe("allocationSlices", () => {
  test("each stock and cash, with its share of the total", () => {
    // $600 + $300 + $100 cash = $1,000
    const slices = allocationSlices([holding("MSFT", 600), holding("AAPL", 300)], 100);
    expect(slices.map((slice) => slice.name)).toEqual(["MSFT", "AAPL", "Cash"]);
    expect(slices.map((slice) => slice.percent)).toEqual([0.6, 0.3, 0.1]);
    expect(slices[2].color).toBe(CASH_COLOR);
  });

  test("colors go by symbol (A-Z), not by size, so they don't change when prices move", () => {
    const before = allocationSlices([holding("MSFT", 600), holding("AAPL", 300)], 0);
    const after = allocationSlices([holding("AAPL", 900), holding("MSFT", 100)], 0);
    // AAPL is first A-Z, so it always gets the first color
    expect(before[1].color).toBe(STOCK_COLORS[0]);
    expect(after[0].color).toBe(STOCK_COLORS[0]);
  });

  test("more than 7 stocks: the smallest are grouped into Other", () => {
    const holdings = [];
    for (let i = 0; i < 9; i++) {
      holdings.push(holding("S" + i, 100 - i)); // already biggest first, like computePortfolio
    }
    const slices = allocationSlices(holdings, 0);
    expect(slices.length).toBe(8);
    expect(slices[7].name).toBe("Other (2 stocks)");
    expect(slices[7].value).toBe(93 + 92); // the 8th and 9th stocks
    expect(slices[7].color).toBe(OTHER_COLOR);
  });

  test("no cash slice when there's no cash", () => {
    expect(allocationSlices([holding("AAPL", 100)], 0).map((slice) => slice.name)).toEqual(["AAPL"]);
  });

  test("nothing at all gives no slices", () => {
    expect(allocationSlices([], 0)).toEqual([]);
  });
});

describe("gainsByStock", () => {
  test("adds realized and unrealized gains, biggest first, including stocks sold completely", () => {
    // AAPL: buy 10 at $100, sell 5 at $120 -> realized (120 − 100) × 5 = $100.
    //       5 left, now $130 -> unrealized (130 − 100) × 5 = $150. Total $250.
    // MSFT: buy 2 at $500, sell both at $450 -> realized −$100, nothing left.
    // NVDA: buy 1 at $200, now $180 -> unrealized −$20, plus a $5 dividend. Total −$15.
    const portfolio = computePortfolio(
      [
        { type: "deposit", amount: 5000, date: "2026-01-01" },
        { type: "buy", symbol: "AAPL", shares: 10, price: 100, date: "2026-01-02" },
        { type: "sell", symbol: "AAPL", shares: 5, price: 120, date: "2026-01-03" },
        { type: "buy", symbol: "MSFT", shares: 2, price: 500, date: "2026-01-02" },
        { type: "sell", symbol: "MSFT", shares: 2, price: 450, date: "2026-01-04" },
        { type: "buy", symbol: "NVDA", shares: 1, price: 200, date: "2026-01-02" },
        { type: "dividend", symbol: "NVDA", amount: 5, date: "2026-01-05" },
      ],
      { AAPL: 130, NVDA: 180 }
    );
    const bars = gainsByStock(portfolio);
    expect(bars.map((bar) => bar.symbol)).toEqual(["AAPL", "NVDA", "MSFT"]);
    expect(bars[0]).toEqual({ symbol: "AAPL", realized: 100, unrealized: 150, total: 250 });
    expect(bars[1].total).toBeCloseTo(-15);
    expect(bars[2]).toEqual({ symbol: "MSFT", realized: -100, unrealized: 0, total: -100 });
  });

  test("no transactions gives no bars", () => {
    expect(gainsByStock(computePortfolio([]))).toEqual([]);
  });
});
