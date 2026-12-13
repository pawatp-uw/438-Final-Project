// The TrueGain calculation engine.
//
// computePortfolio() takes the list of transactions and the latest prices and works out
// everything the dashboard shows: cash, holdings, realized and unrealized gains, and
// total gain.
//
// Following "Thinking in React": these numbers are NOT stored as state or in Firestore.
// Only the transactions are stored. Everything else is computed from them, so the
// numbers can never get out of sync. The real portfolio and the simulator both use it.
//
// ---------------------------------------------------------------------------
// Transaction objects (one per Firestore document)
//
//   { type: "buy",      symbol: "AAPL", shares: 10, price: 150, date: "2026-01-15" }
//   { type: "sell",     symbol: "AAPL", shares: 4,  price: 180, date: "2026-03-02" }
//   { type: "deposit",  amount: 1000, date: "2026-01-10" }
//   { type: "withdraw", amount: 500,  date: "2026-04-01" }
//   { type: "dividend", symbol: "AAPL", amount: 12.5, date: "2026-02-14" }  (symbol optional)
//   { type: "fee",      amount: 4.95, date: "2026-01-15" }
//
// Optional on every transaction:
//   id         Firestore document id, used to point at a transaction in `issues`
//   createdAt  number (milliseconds). Breaks ties between transactions on the same date.
//
// ---------------------------------------------------------------------------
// Rules
//
// - Cost basis is AVERAGE COST. Selling part of a position removes shares at the
//   current average cost, so the average cost of the remaining shares doesn't change.
// - Realized gain = profit from sales + dividends − fees.
// - Unrealized gain = (current price − average cost) × shares still held.
// - Net deposits = deposits − withdrawals (including automatic deposits, below).
// - Total gain = portfolio value − net deposits. Withdrawing cash lowers the value
//   and net deposits by the same amount, so past profit is preserved.
//   This always equals realized gain + unrealized gain.
// - Automatic deposits (autoDeposit = true, used by the real portfolio): people often
//   log purchases without logging the deposit that paid for them. When a buy or fee
//   costs more than the cash available, the missing amount is counted as a deposit,
//   so cash never goes negative. The simulator passes autoDeposit = false, so a trade
//   without enough cash is rejected instead. Withdrawing more cash than the
//   portfolio has is always rejected.
// - A transaction that can't be applied (e.g. selling more shares than you own) is
//   skipped and listed in `issues`. The rest of the portfolio is still calculated.

// Amounts smaller than this count as zero. Computers store decimals slightly
// imprecisely (in JavaScript, 0.1 + 0.2 is 0.30000000000000004), so after selling a
// whole fractional position we might be left with 0.00000000000000005 shares.
const TINY = 0.000000001;

function isPositiveNumber(value) {
  return typeof value === "number" && value > 0;
}

// " aapl " -> "AAPL"
export function cleanSymbol(symbol) {
  if (typeof symbol !== "string") {
    return "";
  }
  return symbol.trim().toUpperCase();
}

// Returns a message if the transaction is missing something, otherwise null.
function findProblem(tx) {
  const types = ["buy", "sell", "deposit", "withdraw", "dividend", "fee"];
  if (!types.includes(tx.type)) {
    return `Unknown transaction type "${tx.type}".`;
  }
  if (!tx.date) {
    return "Missing date.";
  }
  if (tx.type === "buy" || tx.type === "sell") {
    if (cleanSymbol(tx.symbol) === "") {
      return "Missing ticker symbol.";
    }
    if (!isPositiveNumber(tx.shares)) {
      return "Shares must be more than 0.";
    }
    if (!isPositiveNumber(tx.price)) {
      return "Price must be more than 0.";
    }
  } else if (!isPositiveNumber(tx.amount)) {
    return "Amount must be more than 0.";
  }
  return null;
}

// Puts transactions in the order they happened: oldest date first.
// On the same date, the one created first (smaller createdAt) goes first.
// sort() takes a function that compares two items and returns a negative number
// if a goes first, or a positive number if b goes first.
export function sortByDate(transactions) {
  const copy = transactions.slice(); // sort() changes the array, so sort a copy
  copy.sort((a, b) => {
    const dateA = a.date || "";
    const dateB = b.date || "";
    if (dateA < dateB) return -1;
    if (dateA > dateB) return 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
  return copy;
}

/**
 * @param transactions  array of transaction objects, in any order
 * @param prices        latest price per symbol, e.g. { AAPL: 190.5 }
 * @param autoDeposit   true for the real portfolio, false for the simulator
 */
export function computePortfolio(transactions = [], prices = {}, autoDeposit = true) {
  let cash = 0;
  let netDeposits = 0;
  let autoDeposited = 0;
  let tradingGain = 0; // realized profit from sales only
  let dividends = 0;
  let fees = 0;
  const issues = [];

  // One entry per stock currently owned, e.g.
  // positions.AAPL = { shares: 10, costBasis: 1500, lastPrice: 150 }
  const positions = {};
  // Realized profit per stock (sales + dividends), e.g. realizedBySymbol.AAPL = 120
  const realizedBySymbol = {};

  for (const tx of sortByDate(transactions)) {
    const problem = findProblem(tx);
    if (problem) {
      issues.push({ id: tx.id, message: problem });
      continue; // skip this transaction
    }

    const symbol = cleanSymbol(tx.symbol);

    if (tx.type === "deposit") {
      cash = cash + tx.amount;
      netDeposits = netDeposits + tx.amount;
    } else if (tx.type === "withdraw") {
      if (tx.amount > cash + TINY) {
        issues.push({
          id: tx.id,
          message: `Can't withdraw $${tx.amount}: only $${cash.toFixed(2)} cash on ${tx.date}.`,
        });
        continue;
      }
      cash = cash - tx.amount;
      netDeposits = netDeposits - tx.amount;
    } else if (tx.type === "buy" || tx.type === "fee") {
      let cost;
      if (tx.type === "buy") {
        cost = tx.shares * tx.price;
      } else {
        cost = tx.amount;
      }

      // Not enough cash?
      if (cost > cash + TINY) {
        if (!autoDeposit) {
          if (tx.type === "buy") {
            issues.push({ id: tx.id, message: `Not enough cash to buy ${tx.shares} ${symbol}.` });
          } else {
            issues.push({ id: tx.id, message: "Not enough cash to pay this fee." });
          }
          continue;
        }
        // Count the missing cash as a deposit
        const missing = cost - cash;
        cash = cash + missing;
        netDeposits = netDeposits + missing;
        autoDeposited = autoDeposited + missing;
      }

      cash = cash - cost;
      if (Math.abs(cash) < TINY) {
        cash = 0;
      }

      if (tx.type === "fee") {
        fees = fees + tx.amount;
      } else {
        if (!positions[symbol]) {
          positions[symbol] = { shares: 0, costBasis: 0, lastPrice: tx.price };
        }
        positions[symbol].shares = positions[symbol].shares + tx.shares;
        positions[symbol].costBasis = positions[symbol].costBasis + cost;
        positions[symbol].lastPrice = tx.price;
      }
    } else if (tx.type === "sell") {
      const position = positions[symbol];
      let owned = 0;
      if (position) {
        owned = position.shares;
      }
      if (tx.shares > owned + TINY) {
        issues.push({
          id: tx.id,
          message: `Can't sell ${tx.shares} ${symbol}: only ${owned} owned on ${tx.date}.`,
        });
        continue;
      }

      const averageCost = position.costBasis / position.shares;
      const gain = (tx.price - averageCost) * tx.shares;

      cash = cash + tx.shares * tx.price;
      tradingGain = tradingGain + gain;
      realizedBySymbol[symbol] = (realizedBySymbol[symbol] || 0) + gain;

      position.shares = position.shares - tx.shares;
      position.costBasis = position.costBasis - averageCost * tx.shares;
      position.lastPrice = tx.price;

      if (position.shares < TINY) {
        // Sold everything: a later purchase starts a fresh average cost
        delete positions[symbol];
      }
    } else if (tx.type === "dividend") {
      cash = cash + tx.amount;
      dividends = dividends + tx.amount;
      if (symbol) {
        realizedBySymbol[symbol] = (realizedBySymbol[symbol] || 0) + tx.amount;
      }
    }
  }

  // Value each stock still owned at its live price. If there is no live price,
  // use the last price it was bought or sold at.
  let holdings = Object.keys(positions).map((symbol) => {
    const position = positions[symbol];
    const hasLivePrice = isPositiveNumber(prices[symbol]);
    const price = hasLivePrice ? prices[symbol] : position.lastPrice;
    const marketValue = position.shares * price;
    const unrealizedGain = marketValue - position.costBasis;
    return {
      symbol: symbol,
      shares: position.shares,
      averageCost: position.costBasis / position.shares,
      costBasis: position.costBasis,
      price: price,
      priceSource: hasLivePrice ? "live" : "last-trade",
      marketValue: marketValue,
      unrealizedGain: unrealizedGain,
      unrealizedPercent: unrealizedGain / position.costBasis,
    };
  });

  let holdingsValue = 0;
  let holdingsCost = 0;
  let unrealizedGain = 0;
  for (const holding of holdings) {
    holdingsValue = holdingsValue + holding.marketValue;
    holdingsCost = holdingsCost + holding.costBasis;
    unrealizedGain = unrealizedGain + holding.unrealizedGain;
  }

  // Each holding's share of the stock value (used by the allocation chart)
  holdings = holdings.map((holding) => ({
    ...holding,
    weight: holdingsValue > 0 ? holding.marketValue / holdingsValue : 0,
  }));

  // Biggest holding first
  holdings.sort((a, b) => b.marketValue - a.marketValue);

  const totalValue = cash + holdingsValue;
  const totalGain = totalValue - netDeposits;

  return {
    cash,
    holdings,
    holdingsValue,
    totalValue,
    netDeposits,
    autoDeposited,
    realizedGain: tradingGain + dividends - fees,
    tradingGain,
    dividends,
    fees,
    realizedBySymbol,
    unrealizedGain,
    totalGain,
    // Percentages as fractions (0.2 = 20%). null when there's nothing to divide by,
    // e.g. no money deposited yet or no stocks owned.
    totalGainPercent: netDeposits > 0 ? totalGain / netDeposits : null,
    unrealizedPercent: holdingsCost > 0 ? unrealizedGain / holdingsCost : null,
    issues,
  };
}

/**
 * Checks a new transaction before it's saved: does it make sense with the ones already
 * there? (e.g. you can't sell shares you don't own.) Used by both the real portfolio and
 * the simulator.
 *
 * @returns an error message, or "" if the transaction is OK
 */
export function checkNewTransaction(transactions, tx, autoDeposit = true) {
  const before = computePortfolio(transactions, {}, autoDeposit);
  // createdAt: Date.now() puts it after any transactions already on the same date
  const after = computePortfolio(
    [...transactions, { ...tx, id: "new", createdAt: Date.now() }],
    {},
    autoDeposit
  );
  const newProblems = after.issues.filter((issue) => issue.id === "new");
  if (newProblems.length > 0) {
    return newProblems[0].message;
  }
  if (after.issues.length > before.issues.length) {
    // The new transaction is fine, but it breaks a later one
    // (e.g. a back-dated sale that means a later sale no longer has enough shares)
    return "This would cause a problem with a later transaction. Check the dates.";
  }
  return "";
}
