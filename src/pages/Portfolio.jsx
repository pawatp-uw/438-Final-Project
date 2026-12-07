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
import { getPrices } from "../lib/prices";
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
  // Live prices from Twelve Data, e.g. { AAPL: 190.52 }, and when they were fetched
  const [prices, setPrices] = useState({});
  const [pricesAsOf, setPricesAsOf] = useState(null);
  const [priceError, setPriceError] = useState("");
  const [loadingPrices, setLoadingPrices] = useState(false);
  // The free plan only allows 8 stocks a minute, so with more stocks the prices arrive
  // in rounds. waitingCount = how many stocks are still waiting for their price.
  const [waitingCount, setWaitingCount] = useState(0);
  // Goes up by 1 to start the next round (see Effect 3)
  const [priceRound, setPriceRound] = useState(0);
  // When "Refresh prices" was last clicked (0 = never). Prices older than this are refetched.
  const [refreshedAt, setRefreshedAt] = useState(0);
  const navigate = useNavigate();

  // The stocks the user owns right now. Joined into one string ("AAPL,MSFT") so
  // Effect 3 below only runs again when this list actually changes.
  const heldSymbols = computePortfolio(transactions).holdings.map((holding) => holding.symbol);
  const heldSymbolsKey = heldSymbols.join(",");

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

  // Effect 3: get live prices for every stock the user owns. Runs again when the list
  // of stocks changes, when "Refresh prices" is clicked, and for each new round.
  useEffect(() => {
    // Set to true if this effect is cleaned up (e.g. the user leaves the page) while
    // we're still waiting, so we don't update the page or start another round.
    let cancelled = false;
    let timer = null;

    async function loadPrices() {
      setLoadingPrices(true);
      setPriceError("");
      try {
        const result = await getPrices(heldSymbols, refreshedAt);
        if (cancelled) return;
        setPrices(result.prices);
        setPricesAsOf(new Date(result.fetchedAt));
        setWaitingCount(result.waiting.length);
        if (result.missing.length > 0) {
          setPriceError(`No live price found for ${result.missing.join(", ")}.`);
        }
        // Some stocks didn't fit in this minute's limit: start the next round once
        // the limit resets. setTimeout runs a function after a delay (in milliseconds).
        if (result.waiting.length > 0) {
          timer = setTimeout(() => setPriceRound(priceRound + 1), result.waitTime);
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Error loading prices:", error);
        setPriceError(error.message);
        setWaitingCount(0);
      }
      setLoadingPrices(false);
    }

    if (heldSymbols.length > 0) {
      loadPrices();
    }

    // Cleanup: stop the timer if the page goes away or this effect runs again
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [heldSymbolsKey, refreshedAt, priceRound]);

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

  // Work out every number on the page from the transactions and live prices.
  // A stock with no live price is valued at the last price it was traded at.
  const portfolio = computePortfolio(transactions, prices);

  // The text next to the Refresh button, e.g. "Prices as of 3:42 PM"
  let priceLabel = "";
  if (loadingPrices) {
    priceLabel = "Getting prices...";
  } else if (waitingCount > 0) {
    // Free plan limit: the rest come in the next minute
    priceLabel = `Getting ${waitingCount} more price${waitingCount === 1 ? "" : "s"} in about a minute...`;
  } else if (pricesAsOf) {
    const time = pricesAsOf.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    priceLabel = "Prices as of " + time;
  }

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
          <div className="panel-header">
            <h2>Holdings</h2>
            {heldSymbols.length > 0 ? (
              <div className="price-status">
                <span className="small muted">{priceLabel}</span>
                <button
                  type="button"
                  className="button secondary small-button"
                  onClick={() => setRefreshedAt(Date.now())}
                  disabled={loadingPrices || waitingCount > 0}
                >
                  Refresh prices
                </button>
              </div>
            ) : null}
          </div>
          {priceError ? <p className="error small">{priceError}</p> : null}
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
