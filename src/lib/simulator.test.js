// Tests for the simulator's rules. Run with: npm test
// The simulator uses the same engine as the real portfolio with autoDeposit = false,
// so these check what that means for someone practicing.

import { describe, expect, test } from "vitest";
import { checkNewTransaction, computePortfolio } from "./portfolio";
import { DEFAULT_STARTING_CASH, checkCashAmount } from "./simulator";

const TODAY = "2026-12-10";
const deposit = (amount, createdAt = 1) => ({ type: "deposit", amount, date: TODAY, createdAt });
const withdraw = (amount, createdAt = 4) => ({ type: "withdraw", amount, date: TODAY, createdAt });
const buy = (symbol, shares, price, createdAt = 2) => ({
  type: "buy", symbol, shares, price, date: TODAY, createdAt,
});
const sell = (symbol, shares, price, createdAt = 3) => ({
  type: "sell", symbol, shares, price, date: TODAY, createdAt,
});

// The simulator's two checks
const simulator = (transactions, prices = {}) => computePortfolio(transactions, prices, false);
const check = (transactions, tx) => checkNewTransaction(transactions, tx, false);

describe("cash amounts", () => {
  test("the start form suggests $10,000", () => {
    expect(DEFAULT_STARTING_CASH).toBe(10000);
  });

  test("any amount above $0, up to $1 billion at once, is OK", () => {
    expect(checkCashAmount(500)).toBe("");
    expect(checkCashAmount(2500000)).toBe("");
    expect(checkCashAmount(0)).toBe("Enter an amount more than $0.");
    expect(checkCashAmount(-100)).toBe("Enter an amount more than $0.");
    expect(checkCashAmount(NaN)).toBe("Enter an amount more than $0."); // empty or not a number
    expect(checkCashAmount(2000000000)).toContain("The most you can add at once");
  });
});

describe("the simulator", () => {
  test("you start with the amount you chose, and no gain", () => {
    const sim = simulator([deposit(25000)]);
    expect(sim.cash).toBe(25000);
    expect(sim.totalValue).toBe(25000);
    expect(sim.totalGain).toBe(0);
  });

  test("buy, price goes up, sell half", () => {
    // Start with $10,000. Buy 20 AAPL at $100 = $2,000. Cash: $8,000.
    // Sell 10 at $120: gain (120 − 100) × 10 = $200. Cash: 8,000 + 1,200 = $9,200.
    // AAPL now $130: 10 shares worth $1,300, unrealized (130 − 100) × 10 = $300.
    // Value = 9,200 + 1,300 = $10,500. Total gain = $500 = 200 + 300.
    const sim = simulator([deposit(10000), buy("AAPL", 20, 100), sell("AAPL", 10, 120)], {
      AAPL: 130,
    });
    expect(sim.cash).toBeCloseTo(9200);
    expect(sim.realizedGain).toBeCloseTo(200);
    expect(sim.unrealizedGain).toBeCloseTo(300);
    expect(sim.totalGain).toBeCloseTo(500);
  });

  test("adding or withdrawing cash doesn't change your gain", () => {
    // Same trades as above, then add $5,000 and withdraw $2,000: still a $500 gain
    const sim = simulator(
      [deposit(10000), buy("AAPL", 20, 100), sell("AAPL", 10, 120), deposit(5000, 5), withdraw(2000, 6)],
      { AAPL: 130 }
    );
    expect(sim.cash).toBeCloseTo(12200);
    expect(sim.totalGain).toBeCloseTo(500);
  });

  test("a buy that costs more than your cash is rejected", () => {
    // 101 × $100 = $10,100, but there's only $10,000
    expect(check([deposit(10000)], buy("AAPL", 101, 100))).toBe("Not enough cash to buy 101 AAPL.");
  });

  test("adding cash lets you buy more", () => {
    expect(check([deposit(10000), deposit(5000, 2)], buy("AAPL", 101, 100))).toBe("");
  });

  test("withdrawing more cash than you have is rejected", () => {
    expect(check([deposit(1000)], withdraw(1500))).toContain("Can't withdraw $1500");
    expect(check([deposit(1000)], withdraw(1000))).toBe("");
  });

  test("selling more than you own is rejected, selling what you own is OK", () => {
    const transactions = [deposit(10000), buy("AAPL", 5, 100)];
    expect(check(transactions, sell("AAPL", 6, 100))).toContain("only 5 owned");
    expect(check(transactions, sell("AAPL", 5, 100))).toBe("");
  });

  test("a sale on the same day as the buy counts the buy first", () => {
    // Everything in the simulator is dated today. The new sale must come after the buy.
    const transactions = [deposit(10000), buy("AAPL", 5, 100, Date.now() - 1000)];
    expect(check(transactions, sell("AAPL", 5, 110))).toBe("");
  });
});
