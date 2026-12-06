import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, deleteDoc, doc, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "../firebase";
import StatCard from "../components/StatCard";
import HoldingsTable from "../components/HoldingsTable";
import TransactionForm from "../components/TransactionForm";
import TransactionList from "../components/TransactionList";
import { computePortfolio } from "../lib/portfolio";
import { formatGain, formatMoney, gainClass } from "../lib/format";

// The user's real portfolio.
//
// Only the transactions are stored (in the Firestore "transactions" collection).
// Every number on this page is worked out from them by computePortfolio(), so there
// is nothing else to keep in sync ("Thinking in React": derive, don't duplicate).
function Portfolio() {
  // The logged-in user, or null if nobody is logged in (or we don't know yet)
  const [user, setUser] = useState(null);
  // This user's transactions. Each looks like { id, userId, portfolio, type, date, ... }
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const navigate = useNavigate();

  // Effect 1: keep track of who is logged in. Logged-out visitors go to /login.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
      } else {
        setUser(null);
        navigate("/login");
      }
    });
    // Stop listening when this page disappears from the screen
    return unsubscribe;
  }, []);

  // Effect 2: load this user's transactions from Firestore (same pattern as in-class 15)
  useEffect(() => {
    async function getTransactionsFromDb() {
      try {
        const q = query(collection(db, "transactions"), where("userId", "==", user.uid));
        const querySnapshot = await getDocs(q);
        const allFromDb = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        // The simulator's trades are in the same collection, so keep only the real ones
        setTransactions(allFromDb.filter((tx) => tx.portfolio === "real"));
      } catch (error) {
        console.error("Error loading transactions from Firestore:", error);
        setLoadError("Couldn't load your transactions. Check your connection and refresh.");
      }
      setLoading(false);
    }

    if (user) {
      getTransactionsFromDb();
    }
  }, [user]);

  // Called by TransactionForm. Returns an error message, or "" if it was saved.
  async function addTransaction(tx) {
    // Before saving, check that the new transaction makes sense with the ones
    // already there (e.g. you can't sell shares you don't own).
    const before = computePortfolio(transactions);
    const after = computePortfolio([...transactions, { ...tx, id: "new", createdAt: Date.now() }]);
    const newProblems = after.issues.filter((issue) => issue.id === "new");
    if (newProblems.length > 0) {
      return newProblems[0].message;
    }
    if (after.issues.length > before.issues.length) {
      // The new transaction is fine, but it breaks a later one
      // (e.g. a back-dated sale that means a later sale no longer has enough shares)
      return "This would cause a problem with a later transaction. Check the dates.";
    }

    const newTransaction = {
      ...tx,
      userId: user.uid,
      portfolio: "real",
      createdAt: Date.now(),
    };
    try {
      const docRef = await addDoc(collection(db, "transactions"), newTransaction);
      setTransactions([...transactions, { id: docRef.id, ...newTransaction }]);
      return "";
    } catch (error) {
      console.error("Error adding transaction to Firestore:", error);
      return "Couldn't save. Please try again.";
    }
  }

  async function deleteTransaction(id) {
    if (!window.confirm("Delete this transaction? This can't be undone.")) {
      return;
    }
    try {
      await deleteDoc(doc(db, "transactions", id));
      setTransactions(transactions.filter((tx) => tx.id !== id));
    } catch (error) {
      console.error("Error deleting transaction:", error);
      alert("Couldn't delete. Please try again.");
    }
  }

  if (user === null) {
    return <p className="status">Checking your account...</p>;
  }

  if (loading) {
    return <p className="status">Loading your transactions...</p>;
  }

  // Work out every number on the page from the transactions.
  // No live prices yet, so each stock is valued at the last price it was traded at.
  const portfolio = computePortfolio(transactions, {});

  return (
    <main>
      <div className="page-header">
        <h1>My Portfolio</h1>
      </div>

      {loadError ? <p className="error">{loadError}</p> : null}

      <section className="stat-grid" aria-label="Summary">
        <StatCard
          label="Value"
          value={formatMoney(portfolio.totalValue)}
          detail={`${formatMoney(portfolio.cash)} cash`}
        />
        <StatCard
          label="Total gain"
          value={formatGain(portfolio.totalGain)}
          valueClass={gainClass(portfolio.totalGain)}
          detail={`on ${formatMoney(portfolio.netDeposits)} deposited`}
        />
        <StatCard
          label="Realized gain"
          value={formatGain(portfolio.realizedGain)}
          valueClass={gainClass(portfolio.realizedGain)}
          detail={`Sales ${formatGain(portfolio.tradingGain)} · Dividends ${formatMoney(
            portfolio.dividends
          )} · Fees ${formatMoney(portfolio.fees)}`}
        />
        <StatCard
          label="Unrealized gain"
          value={formatGain(portfolio.unrealizedGain)}
          valueClass={gainClass(portfolio.unrealizedGain)}
          detail="On stocks you still own"
        />
      </section>

      {portfolio.autoDeposited > 0 ? (
        <p className="small muted note">
          Some purchases cost more than the cash you'd logged, so{" "}
          {formatMoney(portfolio.autoDeposited)} was counted as deposits. Log your deposits to
          make this exact.
        </p>
      ) : null}

      {portfolio.issues.length > 0 ? (
        <p className="error">
          {portfolio.issues.length} transaction(s) couldn't be counted. They are marked below.
        </p>
      ) : null}

      <section className="panel-grid">
        <div className="panel">
          <h2>Holdings</h2>
          <HoldingsTable holdings={portfolio.holdings} />
        </div>
        <div className="panel">
          <h2>Add a transaction</h2>
          <TransactionForm onAdd={addTransaction} />
        </div>
      </section>

      <section className="panel">
        <h2>Transaction history</h2>
        <TransactionList
          transactions={transactions}
          issues={portfolio.issues}
          onDelete={deleteTransaction}
        />
      </section>
    </main>
  );
}

export default Portfolio;
