import { useState } from "react";
import { checkCashAmount } from "../lib/simulator";
import { formatMoney, todayString } from "../lib/format";

// The simulator's "Add or withdraw cash" form. Saves a deposit or withdraw transaction
// dated today, just like the real portfolio's deposits and withdrawals.
//   onAdd   called with the transaction; returns an error message, or "" if it was saved
//   cash    the cash available now, so you know how much you can withdraw
function CashForm({ onAdd, cash }) {
  const [type, setType] = useState("deposit");
  const [amount, setAmount] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const cashAmount = Number(amount);
    const problem = checkCashAmount(cashAmount);
    if (problem) {
      setErrorMessage(problem);
      return;
    }

    setSaving(true);
    // e.g. "Can't withdraw $500: only $200.00 cash on 2026-12-10." comes back from onAdd
    const error = await onAdd({ type: type, amount: cashAmount, date: todayString() });
    setSaving(false);

    if (error) {
      setErrorMessage(error);
    } else {
      const verb = type === "deposit" ? "Added" : "Withdrew";
      setSuccessMessage(`${verb} ${formatMoney(cashAmount)}.`);
      setAmount("");
    }
  }

  return (
    <form className="tx-form" onSubmit={handleSubmit}>
      <label htmlFor="cash-type">Add or withdraw</label>
      <select id="cash-type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="deposit">Add cash</option>
        <option value="withdraw">Withdraw cash</option>
      </select>

      <label htmlFor="cash-amount">Amount ($)</label>
      <input
        id="cash-amount"
        type="number"
        step="any"
        min="0"
        value={amount}
        placeholder="e.g. 1000"
        onChange={(e) => setAmount(e.target.value)}
      />
      <p className="small muted">Cash available: {formatMoney(cash)}</p>

      {errorMessage ? <p className="error">{errorMessage}</p> : null}
      {/* aria-live makes screen readers announce the message when it appears */}
      <p className="success" aria-live="polite">
        {successMessage}
      </p>

      <button type="submit" disabled={saving}>
        {saving ? "Saving..." : type === "deposit" ? "Add cash" : "Withdraw cash"}
      </button>
    </form>
  );
}

export default CashForm;
