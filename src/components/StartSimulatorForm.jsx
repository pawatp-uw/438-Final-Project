import { useState } from "react";
import { DEFAULT_STARTING_CASH, checkCashAmount } from "../lib/simulator";
import { formatMoney, todayString } from "../lib/format";

// Amounts you can pick with one click
const QUICK_AMOUNTS = [1000, 10000, 100000];

// Shown when the simulator is empty (new, or just reset): choose how much virtual cash
// to start with. It's saved as a deposit, the same as adding cash later.
//   onAdd   called with the deposit; returns an error message, or "" if it was saved
function StartSimulatorForm({ onAdd }) {
  const [amount, setAmount] = useState(String(DEFAULT_STARTING_CASH));
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const startingCash = Number(amount);
    const problem = checkCashAmount(startingCash);
    if (problem) {
      setErrorMessage(problem);
      return;
    }
    setErrorMessage("");
    setSaving(true);
    const error = await onAdd({ type: "deposit", amount: startingCash, date: todayString() });
    setSaving(false);
    if (error) {
      setErrorMessage(error);
    }
  }

  return (
    <form className="tx-form" onSubmit={handleSubmit}>
      <label htmlFor="starting-cash">Starting cash ($)</label>
      <input
        id="starting-cash"
        type="number"
        step="any"
        min="0"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />

      <div className="button-row quick-amounts">
        {QUICK_AMOUNTS.map((quickAmount) => (
          <button
            key={quickAmount}
            type="button"
            className="button secondary small-button"
            onClick={() => setAmount(String(quickAmount))}
          >
            {formatMoney(quickAmount).replace(".00", "")}
          </button>
        ))}
      </div>

      {errorMessage ? <p className="error">{errorMessage}</p> : null}

      <button type="submit" disabled={saving}>
        {saving ? "Starting..." : "Start simulator"}
      </button>
    </form>
  );
}

export default StartSimulatorForm;
