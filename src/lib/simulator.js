// Rules for the simulator's cash forms (starting cash and adding cash).
// Everything else about the simulator (the math, the checks before saving) is shared
// with the real portfolio: see PortfolioPage.jsx and portfolio.js.

// The amount the start form suggests
export const DEFAULT_STARTING_CASH = 10000;

// The most virtual cash you can add at once (one billion dollars)
export const MAX_DEPOSIT = 1000000000;

// Checks an amount of virtual cash typed into a form.
// Returns an error message, or "" if it's OK.
export function checkCashAmount(amount) {
  if (!(amount > 0)) {
    return "Enter an amount more than $0.";
  }
  if (amount > MAX_DEPOSIT) {
    return "The most you can add at once is $1,000,000,000.";
  }
  return "";
}
