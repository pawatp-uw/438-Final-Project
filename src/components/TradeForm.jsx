import { useState } from "react";
import { cleanSymbol } from "../lib/portfolio";
import { getPrices } from "../lib/prices";
import { formatMoney, formatShares, todayString } from "../lib/format";

// A looked-up price is only used for 5 minutes, then you have to look it up again
const QUOTE_TIME = 5 * 60 * 1000;

// The simulator's "Make a trade" form. It works in two steps:
//   1. Type a ticker and click "Get price": it gets the live price from Twelve Data.
//   2. Choose Buy or Sell and the number of shares, then confirm.
// Trades always use the live price and today's date (you can't pick your own price).
//
//   onTrade   called with the trade; returns an error message, or "" if it was saved
//   holdings  the simulator's holdings, to show how many shares you own
//   cash      the simulator's cash, to show how much you can spend
function TradeForm({ onTrade, holdings, cash }) {
  const [symbol, setSymbol] = useState("");
  // The price we looked up, e.g. { symbol: "AAPL", price: 345.69, asOf: Date }, or null
  const [quote, setQuote] = useState(null);
  const [side, setSide] = useState("buy");
  const [shares, setShares] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);

  // Step 1: get the live price for the ticker
  async function lookUpPrice() {
    const clean = cleanSymbol(symbol);
    setQuote(null);
    if (clean === "") {
      setErrorMessage("Enter a ticker symbol, e.g. AAPL.");
      return;
    }
    setLookingUp(true);
    try {
      const result = await getPrices([clean]);
      if (result.prices[clean]) {
        setQuote({ symbol: clean, price: result.prices[clean], asOf: new Date(result.fetchedAt) });
      } else if (result.waiting.length > 0) {
        // The free plan's 8-stocks-a-minute limit is used up for now
        const seconds = Math.ceil(result.waitTime / 1000);
        setErrorMessage(`Too many price requests this minute. Try again in ${seconds} seconds.`);
      } else {
        setErrorMessage(`No price found for ${clean}. Check the ticker symbol.`);
      }
    } catch (error) {
      setErrorMessage(error.message);
    }
    setLookingUp(false);
  }

  // Step 2: make the trade at the price we looked up
  async function makeTrade() {
    const shareCount = Number(shares);
    if (!(shareCount > 0)) {
      setErrorMessage("Shares must be more than 0.");
      return;
    }
    if (Date.now() - quote.asOf.getTime() > QUOTE_TIME) {
      setQuote(null);
      setErrorMessage("That price is more than 5 minutes old. Get the price again.");
      return;
    }

    const trade = {
      type: side,
      symbol: quote.symbol,
      shares: shareCount,
      price: quote.price,
      date: todayString(),
    };
    setSaving(true);
    const error = await onTrade(trade);
    setSaving(false);

    if (error) {
      setErrorMessage(error);
    } else {
      const verb = side === "buy" ? "Bought" : "Sold";
      setSuccessMessage(
        `${verb} ${formatShares(shareCount)} ${quote.symbol} at ${formatMoney(quote.price)}.`
      );
      setShares("");
    }
  }

  // One form for both steps: if we don't have a price for this ticker yet,
  // submitting (clicking the button or pressing Enter) looks it up first.
  function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    if (quote && quote.symbol === cleanSymbol(symbol)) {
      makeTrade();
    } else {
      lookUpPrice();
    }
  }

  // How many shares of this stock you own right now
  let owned = 0;
  if (quote) {
    const matches = holdings.filter((holding) => holding.symbol === quote.symbol);
    if (matches.length > 0) {
      owned = matches[0].shares;
    }
  }
  const total = quote ? Number(shares) * quote.price : 0;

  let buttonText = "Get price";
  if (lookingUp) {
    buttonText = "Getting price...";
  } else if (saving) {
    buttonText = "Saving...";
  } else if (quote) {
    buttonText = side === "buy" ? "Buy " + quote.symbol : "Sell " + quote.symbol;
  }

  return (
    <form className="tx-form" onSubmit={handleSubmit}>
      <label htmlFor="trade-symbol">Ticker symbol</label>
      <input
        id="trade-symbol"
        value={symbol}
        placeholder="e.g. AAPL"
        onChange={(e) => {
          setSymbol(e.target.value);
          // A different ticker needs a new price
          setQuote(null);
          setSuccessMessage("");
        }}
      />

      {quote ? (
        <>
          <p className="quote">
            <strong>{quote.symbol}</strong> {formatMoney(quote.price)}{" "}
            <span className="small muted">
              as of {quote.asOf.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
            </span>
          </p>

          <label htmlFor="trade-side">Buy or sell</label>
          <select id="trade-side" value={side} onChange={(e) => setSide(e.target.value)}>
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
          </select>

          <label htmlFor="trade-shares">Shares</label>
          <input
            id="trade-shares"
            type="number"
            step="any"
            min="0"
            value={shares}
            placeholder="e.g. 10"
            onChange={(e) => setShares(e.target.value)}
          />

          <p className="small muted">
            {side === "buy"
              ? `Cash available: ${formatMoney(cash)}`
              : `You own ${formatShares(owned)} ${quote.symbol}`}
            {total > 0 ? ` · Total: ${formatMoney(total)}` : ""}
          </p>
        </>
      ) : null}

      {errorMessage ? <p className="error">{errorMessage}</p> : null}
      {/* aria-live makes screen readers announce the message when it appears */}
      <p className="success" aria-live="polite">
        {successMessage}
      </p>

      <button type="submit" disabled={lookingUp || saving}>
        {buttonText}
      </button>
    </form>
  );
}

export default TradeForm;
