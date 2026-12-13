import { sortByDate } from "../lib/portfolio";
import { formatDate, formatMoney, formatShares, gainClass } from "../lib/format";

const TYPE_LABELS = {
  buy: "Buy",
  sell: "Sell",
  deposit: "Deposit",
  withdraw: "Withdraw",
  dividend: "Dividend",
  fee: "Fee",
};

// How a transaction changes the cash balance: money in is positive, money out is negative
function cashChange(tx) {
  if (tx.type === "buy") return -tx.shares * tx.price;
  if (tx.type === "sell") return tx.shares * tx.price;
  if (tx.type === "withdraw" || tx.type === "fee") return -tx.amount;
  return tx.amount; // deposit, dividend
}

// A short description, e.g. "10 AAPL @ $150.00"
function describe(tx) {
  if (tx.type === "buy" || tx.type === "sell") {
    return `${formatShares(tx.shares)} ${tx.symbol} @ ${formatMoney(tx.price)}`;
  }
  if (tx.type === "dividend" && tx.symbol) {
    return tx.symbol;
  }
  return "";
}

// The list of every transaction, newest first, with a Delete button on each.
//   issues    the issues list from computePortfolio(), so problem rows can be flagged
//   onDelete  called with a transaction's id when its Delete button is clicked.
//             Optional: without it there are no Delete buttons (the simulator uses Reset).
function TransactionList({ transactions, issues, onDelete }) {
  if (transactions.length === 0) {
    return <p className="muted">No transactions yet. Add your first one above.</p>;
  }

  // sortByDate puts the oldest first, so reverse it to show the newest first
  const newestFirst = sortByDate(transactions).reverse();

  // Finds the problem message for a transaction, or "" if it has none
  function issueFor(id) {
    const matches = issues.filter((issue) => issue.id === id);
    return matches.length > 0 ? matches[0].message : "";
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Type</th>
            <th scope="col">Details</th>
            <th scope="col" className="number">Cash</th>
            {onDelete ? (
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {newestFirst.map((tx) => {
            const issue = issueFor(tx.id);
            const change = cashChange(tx);
            return (
              <tr key={tx.id} className={issue ? "has-issue" : ""}>
                <td>{formatDate(tx.date)}</td>
                <td>
                  {/* A colored label, e.g. "pill pill-buy". The word itself says the type,
                      so the color is only a quick visual hint. */}
                  <span className={"pill pill-" + tx.type}>{TYPE_LABELS[tx.type]}</span>
                </td>
                <td>
                  {describe(tx)}
                  {issue ? <p className="issue">⚠ Not counted: {issue}</p> : null}
                </td>
                <td className={"number cash " + gainClass(change)}>
                  {change > 0 ? "+" : ""}
                  {formatMoney(change)}
                </td>
                {onDelete ? (
                  <td className="number">
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => onDelete(tx.id)}
                      aria-label={`Delete ${TYPE_LABELS[tx.type]} on ${formatDate(tx.date)}`}
                    >
                      Delete
                    </button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default TransactionList;
