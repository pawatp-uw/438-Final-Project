import { useState } from "react";
import { cleanSymbol } from "../lib/portfolio";
import { todayString } from "../lib/format";

// The "Add a transaction" form.
// It only collects and checks what the user typed. Saving to Firestore happens in the
// parent page (Portfolio), which passes in onAdd. onAdd returns an error message if the
// transaction can't be saved, or "" if it worked.
function TransactionForm({ onAdd }) {
  const [type, setType] = useState("buy");
  const [date, setDate] = useState(todayString());
  const [symbol, setSymbol] = useState("");
  const [shares, setShares] = useState("");
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);

  // Which fields this type of transaction needs
  const isTrade = type === "buy" || type === "sell";
  const needsSymbol = isTrade || type === "dividend";

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");

    // Build the transaction with only the fields this type uses
    const tx = { type: type, date: date };
    if (needsSymbol) {
      tx.symbol = cleanSymbol(symbol);
    }
    if (isTrade) {
      tx.shares = Number(shares);
      tx.price = Number(price);
    } else {
      tx.amount = Number(amount);
    }

    // Check the input before sending it to the parent
    if (isTrade && tx.symbol === "") {
      setErrorMessage("Enter a ticker symbol, e.g. AAPL.");
      return;
    }
    if (isTrade && !(tx.shares > 0 && tx.price > 0)) {
      setErrorMessage("Shares and price must be more than 0.");
      return;
    }
    if (!isTrade && !(tx.amount > 0)) {
      setErrorMessage("Amount must be more than 0.");
      return;
    }

    setSaving(true);
    const error = await onAdd(tx);
    setSaving(false);

    if (error) {
      setErrorMessage(error);
    } else {
      // Clear the numbers but keep the type and date, so adding several
      // transactions in a row is quicker
      setSymbol("");
      setShares("");
      setPrice("");
      setAmount("");
    }
  }

  return (
    <form className="tx-form" onSubmit={handleSubmit}>
      <label htmlFor="tx-type">Type</label>
      <select id="tx-type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="buy">Buy</option>
        <option value="sell">Sell</option>
        <option value="deposit">Deposit cash</option>
        <option value="withdraw">Withdraw cash</option>
        <option value="dividend">Dividend</option>
        <option value="fee">Fee</option>
      </select>

      <label htmlFor="tx-date">Date</label>
      <input
        id="tx-date"
        type="date"
        value={date}
        max={todayString()}
        required
        onChange={(e) => setDate(e.target.value)}
      />

      {needsSymbol ? (
        <>
          <label htmlFor="tx-symbol">
            Ticker symbol{type === "dividend" ? " (optional)" : ""}
          </label>
          <input
            id="tx-symbol"
            value={symbol}
            placeholder="e.g. AAPL"
            onChange={(e) => setSymbol(e.target.value)}
          />
        </>
      ) : null}

      {isTrade ? (
        <>
          <label htmlFor="tx-shares">Shares</label>
          <input
            id="tx-shares"
            type="number"
            step="any"
            min="0"
            value={shares}
            placeholder="e.g. 10"
            onChange={(e) => setShares(e.target.value)}
          />
          <label htmlFor="tx-price">Price per share ($)</label>
          <input
            id="tx-price"
            type="number"
            step="any"
            min="0"
            value={price}
            placeholder="e.g. 150.25"
            onChange={(e) => setPrice(e.target.value)}
          />
        </>
      ) : (
        <>
          <label htmlFor="tx-amount">Amount ($)</label>
          <input
            id="tx-amount"
            type="number"
            step="any"
            min="0"
            value={amount}
            placeholder="e.g. 1000"
            onChange={(e) => setAmount(e.target.value)}
          />
        </>
      )}

      {errorMessage ? <p className="error">{errorMessage}</p> : null}

      <button type="submit" disabled={saving}>
        {saving ? "Saving..." : "Add transaction"}
      </button>
    </form>
  );
}

export default TransactionForm;
