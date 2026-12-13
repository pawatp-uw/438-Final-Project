// Hand-worked examples for the calculation engine. Run with: npm test
// Each test's comments show the math, so you can check the expected numbers yourself.

import { describe, expect, test } from "vitest";
import { checkNewTransaction, computePortfolio } from "./portfolio";

// Short helpers to keep the examples readable
const deposit = (amount, date, extra = {}) => ({ type: "deposit", amount, date, ...extra });
const withdraw = (amount, date, extra = {}) => ({ type: "withdraw", amount, date, ...extra });
const buy = (symbol, shares, price, date, extra = {}) => ({ type: "buy", symbol, shares, price, date, ...extra });
const sell = (symbol, shares, price, date, extra = {}) => ({ type: "sell", symbol, shares, price, date, ...extra });
const dividend = (amount, date, symbol) => ({ type: "dividend", amount, date, symbol });
const fee = (amount, date) => ({ type: "fee", amount, date });

describe("basics", () => {
  test("no transactions means everything is zero", () => {
    const result = computePortfolio([]);
    expect(result.cash).toBe(0);
    expect(result.holdings).toEqual([]);
    expect(result.totalValue).toBe(0);
    expect(result.totalGain).toBe(0);
    expect(result.issues).toEqual([]);
  });

  test("deposit then buy, valued at the live price", () => {
    // Deposit $1,000, buy 10 AAPL at $50 = $500. Cash left: $500.
    // AAPL now $60: holdings worth $600, unrealized gain (60 − 50) × 10 = $100.
    // Value = 500 + 600 = $1,100. Total gain = 1,100 − 1,000 = $100.
    const result = computePortfolio(
      [deposit(1000, "2026-01-01"), buy("AAPL", 10, 50, "2026-01-02")],
      { AAPL: 60 }
    );
    expect(result.cash).toBeCloseTo(500);
    expect(result.holdings).toHaveLength(1);
    expect(result.holdings[0]).toMatchObject({
      symbol: "AAPL",
      shares: 10,
      averageCost: 50,
      price: 60,
      priceSource: "live",
      marketValue: 600,
      unrealizedGain: 100,
      weight: 1,
    });
    expect(result.holdings[0].unrealizedPercent).toBeCloseTo(0.2);
    expect(result.totalValue).toBeCloseTo(1100);
    expect(result.unrealizedGain).toBeCloseTo(100);
    expect(result.realizedGain).toBe(0);
    expect(result.totalGain).toBeCloseTo(100);
  });
});

describe("partial sales use average cost", () => {
  test("two buys at different prices, then sell part", () => {
    // Deposit $3,000.
    // Buy 10 at $100 ($1,000) and 10 at $200 ($2,000): 20 shares, average cost $150.
    // Sell 5 at $180: realized gain (180 − 150) × 5 = $150. Cash: 3,000 − 3,000 + 900 = $900.
    // 15 shares left, still at average cost $150 (cost basis $2,250).
    // MSFT now $160: worth $2,400, unrealized gain (160 − 150) × 15 = $150.
    // Value = 900 + 2,400 = $3,300. Total gain = 3,300 − 3,000 = $300 = 150 + 150.
    const result = computePortfolio(
      [
        deposit(3000, "2026-01-01"),
        buy("MSFT", 10, 100, "2026-01-02"),
        buy("MSFT", 10, 200, "2026-02-01"),
        sell("MSFT", 5, 180, "2026-03-01"),
      ],
      { MSFT: 160 }
    );
    const msft = result.holdings[0];
    expect(msft.shares).toBe(15);
    expect(msft.averageCost).toBeCloseTo(150);
    expect(msft.costBasis).toBeCloseTo(2250);
    expect(result.realizedGain).toBeCloseTo(150);
    expect(result.realizedBySymbol.MSFT).toBeCloseTo(150);
    expect(result.unrealizedGain).toBeCloseTo(150);
    expect(result.cash).toBeCloseTo(900);
    expect(result.totalValue).toBeCloseTo(3300);
    expect(result.totalGain).toBeCloseTo(300);
  });

  test("selling at a loss gives a negative realized gain", () => {
    // Buy 4 at $25 (average $25), sell 4 at $20: realized (20 − 25) × 4 = −$20.
    const result = computePortfolio([
      deposit(100, "2026-01-01"),
      buy("NKE", 4, 25, "2026-01-02"),
      sell("NKE", 4, 20, "2026-01-03"),
    ]);
    expect(result.realizedGain).toBeCloseTo(-20);
    expect(result.totalGain).toBeCloseTo(-20);
    expect(result.cash).toBeCloseTo(80);
  });

  test("selling everything closes the position, and a new buy starts a fresh average", () => {
    // Buy 2 at $10, sell 2 at $15: realized +$10, position closed.
    // Buy 1 at $20: average cost is $20, not mixed with the old $10 shares.
    const result = computePortfolio([
      deposit(100, "2026-01-01"),
      buy("TSLA", 2, 10, "2026-01-02"),
      sell("TSLA", 2, 15, "2026-01-03"),
      buy("TSLA", 1, 20, "2026-01-04"),
    ]);
    expect(result.realizedGain).toBeCloseTo(10);
    expect(result.holdings).toHaveLength(1);
    expect(result.holdings[0].shares).toBe(1);
    expect(result.holdings[0].averageCost).toBeCloseTo(20);
  });

  test("fractional shares that add up to a whole position close cleanly", () => {
    // 0.1 + 0.2 is 0.30000000000000004 in JavaScript. Selling 0.3 should still close it.
    const result = computePortfolio([
      deposit(1000, "2026-01-01"),
      buy("VOO", 0.1, 400, "2026-01-02"),
      buy("VOO", 0.2, 400, "2026-01-03"),
      sell("VOO", 0.3, 500, "2026-01-04"),
    ]);
    expect(result.issues).toEqual([]);
    expect(result.holdings).toEqual([]);
    expect(result.realizedGain).toBeCloseTo(30); // (500 − 400) × 0.3
  });
});

describe("cash movements", () => {
  test("withdrawing profits doesn't erase them from total gain", () => {
    // Deposit $1,000, buy 10 at $50, sell 10 at $80: realized +$300, cash $1,300.
    // Withdraw all $1,300: value $0, net deposits 1,000 − 1,300 = −$300.
    // Total gain = 0 − (−300) = $300. The profit is still shown.
    const result = computePortfolio([
      deposit(1000, "2026-01-01"),
      buy("AAPL", 10, 50, "2026-01-02"),
      sell("AAPL", 10, 80, "2026-02-01"),
      withdraw(1300, "2026-03-01"),
    ]);
    expect(result.cash).toBeCloseTo(0);
    expect(result.totalValue).toBeCloseTo(0);
    expect(result.netDeposits).toBeCloseTo(-300);
    expect(result.realizedGain).toBeCloseTo(300);
    expect(result.totalGain).toBeCloseTo(300);
  });

  test("deposits are not counted as gains", () => {
    const result = computePortfolio([deposit(500, "2026-01-01"), deposit(250, "2026-02-01")]);
    expect(result.cash).toBe(750);
    expect(result.netDeposits).toBe(750);
    expect(result.totalGain).toBe(0);
  });

  test("dividends add to realized gain and fees subtract from it", () => {
    // Deposit $1,000, dividend $20, fee $5: realized 20 − 5 = $15, cash $1,015.
    const result = computePortfolio([
      deposit(1000, "2026-01-01"),
      dividend(20, "2026-02-01", "AAPL"),
      fee(5, "2026-02-02"),
    ]);
    expect(result.dividends).toBe(20);
    expect(result.fees).toBe(5);
    expect(result.realizedGain).toBeCloseTo(15);
    expect(result.realizedBySymbol.AAPL).toBeCloseTo(20);
    expect(result.cash).toBeCloseTo(1015);
    expect(result.totalGain).toBeCloseTo(15);
  });

  test("withdrawing more cash than you have is rejected", () => {
    const result = computePortfolio([
      deposit(100, "2026-01-01"),
      withdraw(150, "2026-01-02", { id: "w1" }),
    ]);
    expect(result.cash).toBe(100);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].id).toBe("w1");
  });
});

describe("automatic deposits", () => {
  test("real portfolio: a buy with no recorded deposit counts the cost as a deposit", () => {
    // No deposit logged. Buy 10 at $50: $500 is counted as an automatic deposit.
    // Price now $60: value $600, net deposits $500, total gain $100.
    const result = computePortfolio([buy("AAPL", 10, 50, "2026-01-02")], { AAPL: 60 });
    expect(result.cash).toBe(0);
    expect(result.autoDeposited).toBeCloseTo(500);
    expect(result.netDeposits).toBeCloseTo(500);
    expect(result.totalGain).toBeCloseTo(100);
    expect(result.issues).toEqual([]);
  });

  test("only the missing part is auto-deposited", () => {
    // Deposit $200, buy $500 of stock: $300 is auto-deposited.
    const result = computePortfolio([
      deposit(200, "2026-01-01"),
      buy("AAPL", 10, 50, "2026-01-02"),
    ]);
    expect(result.autoDeposited).toBeCloseTo(300);
    expect(result.netDeposits).toBeCloseTo(500);
    expect(result.cash).toBe(0);
  });

  test("simulator (autoDeposit = false): a buy without enough cash is rejected", () => {
    const result = computePortfolio(
      [deposit(10000, "2026-01-01"), buy("NVDA", 100, 150, "2026-01-02", { id: "big" })],
      {},
      false
    );
    expect(result.cash).toBe(10000);
    expect(result.holdings).toEqual([]);
    expect(result.autoDeposited).toBe(0);
    expect(result.issues).toEqual([{ id: "big", message: "Not enough cash to buy 100 NVDA." }]);
  });
});

describe("ordering and bad input", () => {
  test("transactions are applied in date order, whatever order they arrive in", () => {
    // The sell is listed first but dated after the buy, so it works.
    const result = computePortfolio([
      sell("AAPL", 5, 70, "2026-03-01"),
      buy("AAPL", 10, 50, "2026-01-02"),
      deposit(1000, "2026-01-01"),
    ]);
    expect(result.issues).toEqual([]);
    expect(result.realizedGain).toBeCloseTo(100); // (70 − 50) × 5
    expect(result.holdings[0].shares).toBe(5);
  });

  test("same-day transactions are ordered by createdAt", () => {
    // Both on the same day. createdAt says the buy happened first.
    const result = computePortfolio([
      sell("AAPL", 10, 60, "2026-01-02", { createdAt: 2000 }),
      buy("AAPL", 10, 50, "2026-01-02", { createdAt: 1000 }),
    ]);
    expect(result.issues).toEqual([]);
    expect(result.realizedGain).toBeCloseTo(100);
  });

  test("selling more shares than you own is skipped and reported", () => {
    const result = computePortfolio([
      deposit(1000, "2026-01-01"),
      buy("AAPL", 3, 50, "2026-01-02"),
      sell("AAPL", 5, 60, "2026-01-03", { id: "oversell" }),
    ]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].id).toBe("oversell");
    expect(result.holdings[0].shares).toBe(3); // unchanged
    expect(result.realizedGain).toBe(0);
  });

  test("selling a stock you never bought is reported", () => {
    const result = computePortfolio([sell("GME", 1, 20, "2026-01-01", { id: "s1" })]);
    expect(result.issues).toHaveLength(1);
    expect(result.cash).toBe(0);
  });

  test("invalid transactions are reported, not applied", () => {
    const result = computePortfolio([
      { id: "a", type: "buy", symbol: "AAPL", shares: 0, price: 10, date: "2026-01-01" },
      { id: "b", type: "buy", symbol: "", shares: 1, price: 10, date: "2026-01-01" },
      { id: "c", type: "deposit", amount: -50, date: "2026-01-01" },
      { id: "d", type: "deposit", amount: 50 },
      { id: "e", type: "transfer", amount: 50, date: "2026-01-01" },
    ]);
    // Sorted because "d" has no date, so it is checked first
    expect(result.issues.map((issue) => issue.id).sort()).toEqual(["a", "b", "c", "d", "e"]);
    expect(result.cash).toBe(0);
    expect(result.holdings).toEqual([]);
  });

  test("ticker symbols are case-insensitive", () => {
    const result = computePortfolio(
      [deposit(1000, "2026-01-01"), buy("aapl", 2, 50, "2026-01-02"), sell(" AAPL ", 1, 60, "2026-01-03")],
      { AAPL: 55 }
    );
    expect(result.issues).toEqual([]);
    expect(result.holdings[0].symbol).toBe("AAPL");
    expect(result.holdings[0].shares).toBe(1);
    expect(result.holdings[0].priceSource).toBe("live");
  });
});

describe("prices", () => {
  test("without a live price, the last trade price is used and flagged", () => {
    // Bought at $50, then sold 1 at $55. No live price: value the rest at $55.
    const result = computePortfolio([
      deposit(1000, "2026-01-01"),
      buy("AAPL", 3, 50, "2026-01-02"),
      sell("AAPL", 1, 55, "2026-01-03"),
    ]);
    expect(result.holdings[0].price).toBe(55);
    expect(result.holdings[0].priceSource).toBe("last-trade");
    expect(result.unrealizedGain).toBeCloseTo(10); // (55 − 50) × 2
  });

  test("holdings are sorted by value, with weights that add up to 1", () => {
    // AAPL: 10 × $60 = $600. MSFT: 1 × $200 = $200. Weights 0.75 and 0.25.
    const result = computePortfolio(
      [deposit(2000, "2026-01-01"), buy("MSFT", 1, 300, "2026-01-02"), buy("AAPL", 10, 50, "2026-01-02")],
      { AAPL: 60, MSFT: 200 }
    );
    expect(result.holdings.map((h) => h.symbol)).toEqual(["AAPL", "MSFT"]);
    expect(result.holdings[0].weight).toBeCloseTo(0.75);
    expect(result.holdings[1].weight).toBeCloseTo(0.25);
    expect(result.holdingsValue).toBeCloseTo(800);
  });
});

describe("gain percentages", () => {
  test("total gain % is based on money deposited, unrealized % on what the stocks cost", () => {
    // Deposit $1,000. Buy 10 AAPL at $50 ($500 cost). Price is now $60.
    // Unrealized gain: 10 × ($60 − $50) = $100, so 100 / 500 = 20%.
    // Value: $500 cash + $600 stock = $1,100. Total gain $100 on $1,000 deposited = 10%.
    const result = computePortfolio(
      [deposit(1000, "2026-01-01"), buy("AAPL", 10, 50, "2026-01-02")],
      { AAPL: 60 }
    );
    expect(result.unrealizedPercent).toBeCloseTo(0.2);
    expect(result.totalGainPercent).toBeCloseTo(0.1);
  });

  test("a loss gives a negative percent", () => {
    // 10 AAPL bought at $50 is now $40: −$100 on $500 cost = −20%
    const result = computePortfolio(
      [deposit(1000, "2026-01-01"), buy("AAPL", 10, 50, "2026-01-02")],
      { AAPL: 40 }
    );
    expect(result.unrealizedPercent).toBeCloseTo(-0.2);
    expect(result.totalGainPercent).toBeCloseTo(-0.1);
  });

  test("nothing to divide by gives null instead of a broken number", () => {
    // No deposits and no stocks: there's no percent to show
    expect(computePortfolio([]).totalGainPercent).toBe(null);
    expect(computePortfolio([]).unrealizedPercent).toBe(null);

    // Cash only: total gain % works, but there are no stocks for an unrealized %
    const cashOnly = computePortfolio([deposit(500, "2026-01-01")]);
    expect(cashOnly.totalGainPercent).toBe(0);
    expect(cashOnly.unrealizedPercent).toBe(null);
  });
});

test("total gain always equals realized + unrealized", () => {
  // A messy mix of everything, including an automatic deposit and a rejected sell.
  const result = computePortfolio(
    [
      buy("AAPL", 5, 100, "2026-01-02"),
      deposit(2000, "2026-01-03"),
      buy("MSFT", 3, 250, "2026-01-04"),
      buy("AAPL", 5, 120, "2026-01-05"),
      sell("AAPL", 4, 130, "2026-02-01"),
      dividend(12.34, "2026-02-15", "MSFT"),
      fee(4.95, "2026-02-16"),
      sell("MSFT", 10, 300, "2026-03-01"),
      withdraw(300, "2026-03-02"),
      sell("MSFT", 3, 280, "2026-04-01"),
    ],
    { AAPL: 140 }
  );
  expect(result.issues).toHaveLength(1);
  expect(result.totalGain).toBeCloseTo(result.realizedGain + result.unrealizedGain, 6);
});

describe("checkNewTransaction (the check before saving)", () => {
  const start = [deposit(1000, "2026-01-01"), buy("AAPL", 5, 100, "2026-01-02")];

  test("a transaction that makes sense is OK", () => {
    expect(checkNewTransaction(start, sell("AAPL", 5, 120, "2026-01-03"))).toBe("");
  });

  test("selling more than you own is rejected", () => {
    expect(checkNewTransaction(start, sell("AAPL", 6, 120, "2026-01-03"))).toContain(
      "only 5 owned"
    );
  });

  test("a back-dated transaction that breaks a later one is rejected", () => {
    // Selling all 5 AAPL on Jan 3 is fine. Adding a sale of 3 on Jan 2 (after the buy,
    // so it's fine on its own) leaves only 2 for the Jan 3 sale.
    const withSale = [...start, sell("AAPL", 5, 120, "2026-01-03", { id: "later", createdAt: 1 })];
    expect(checkNewTransaction(withSale, sell("AAPL", 3, 110, "2026-01-02"))).toBe(
      "This would cause a problem with a later transaction. Check the dates."
    );
  });

  test("real portfolio: a buy without enough cash is OK (counted as a deposit)", () => {
    expect(checkNewTransaction(start, buy("MSFT", 10, 500, "2026-01-03"))).toBe("");
  });

  test("simulator (autoDeposit = false): a buy without enough cash is rejected", () => {
    expect(checkNewTransaction(start, buy("MSFT", 10, 500, "2026-01-03"), false)).toBe(
      "Not enough cash to buy 10 MSFT."
    );
  });
});
