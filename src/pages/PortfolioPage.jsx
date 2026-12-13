import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, deleteDoc, doc, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "../firebase";
import StatCard from "../components/StatCard";
import AllocationChart from "../components/AllocationChart";
import GainsChart from "../components/GainsChart";
import HoldingsTable from "../components/HoldingsTable";
import TransactionForm from "../components/TransactionForm";
import TransactionList from "../components/TransactionList";
import TradeForm from "../components/TradeForm";
import CashForm from "../components/CashForm";
import StartSimulatorForm from "../components/StartSimulatorForm";
import SimulatorGuide from "../components/SimulatorGuide";
import LoadingDashboard from "../components/LoadingDashboard";
import { checkNewTransaction, computePortfolio } from "../lib/portfolio";
import { getPrices } from "../lib/prices";
import { formatGain, formatMoney, formatPercent, gainClass } from "../lib/format";

// The page for both portfolios. Portfolio.jsx shows it with type="real" and
// Simulator.jsx with type="sim". Both work the same way and use the same math;
// the simulator just has stricter rules, so it behaves like trading at a real broker today:
//
//                         type="real" (My Portfolio)       type="sim" (Simulator)
//   Price of a trade      you type what you paid           the live price only
//   Date                  any past date                    today
//   Not enough cash       counted as a deposit             rejected
//   Transaction types     all six                          buy, sell, deposit, withdraw
//   Fixing mistakes       delete any transaction           reset everything
//
// Only the transactions are stored (in the Firestore "transactions" collection, marked
// portfolio: "real" or "sim"). Every number on this page is worked out from them by
// computePortfolio(), so there is nothing else to keep in sync.
function PortfolioPage({ type }) {
  const isSim = type === "sim";
  // Real portfolio: a purchase without enough logged cash counts as a deposit (people
  // often forget to log deposits). Simulator: it's rejected instead.
  const autoDeposit = !isSim;

  // The logged-in user, or null if nobody is logged in (or we don't know yet)
  const [user, setUser] = useState(null);
  // This portfolio's transactions. Each looks like { id, userId, portfolio, type, date, ... }
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [resetting, setResetting] = useState(false);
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

  // The stocks owned right now. Joined into one string ("AAPL,MSFT") so
  // Effect 3 below only runs again when this list actually changes.
  const heldSymbols = computePortfolio(transactions, {}, autoDeposit).holdings.map(
    (holding) => holding.symbol
  );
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
        // Both portfolios are in the same collection, so keep only this one's
        setTransactions(allFromDb.filter((tx) => tx.portfolio === type));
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

  // Effect 3: get live prices for every stock owned. Runs again when the list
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

  // Called by every form on the page (add a transaction, trade, add cash, start).
  // Returns an error message, or "" if it was saved.
  async function addTransaction(tx) {
    // e.g. "Not enough cash to buy 50 AAPL." or "Can't sell 5 AAPL: only 2 owned..."
    const problem = checkNewTransaction(transactions, tx, autoDeposit);
    if (problem) {
      return problem;
    }

    const newTransaction = {
      ...tx,
      userId: user.uid,
      portfolio: type,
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

  // Real portfolio only: delete one transaction (e.g. to fix a typo)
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

  // Simulator only: delete every transaction (trades and cash), to start over
  async function resetSimulator() {
    const message = "Reset the simulator? This deletes all your trades and virtual cash.";
    if (!window.confirm(message)) {
      return;
    }
    setResetting(true);
    // Transactions not deleted yet (if one fails, the rest stay on the page)
    let remaining = transactions;
    try {
      for (const tx of transactions) {
        await deleteDoc(doc(db, "transactions", tx.id));
        remaining = remaining.filter((other) => other.id !== tx.id);
      }
    } catch (error) {
      console.error("Error resetting the simulator:", error);
      alert("Couldn't delete everything. Please try again.");
    }
    setTransactions(remaining);
    setResetting(false);
  }

  // Checking who's logged in, then loading their transactions: show the same gray
  // placeholder for both, so the page goes straight from placeholder to dashboard
  if (user === null || loading) {
    return <LoadingDashboard />;
  }

  const header = (
    <>
      {isSim ? (
        <p className="sim-banner">
          <span aria-hidden="true">🧪</span> Practice mode: everything here is virtual money,
          separate from your real portfolio.
        </p>
      ) : null}
      <div className="page-header">
        <h1>{isSim ? "Simulator" : "My Portfolio"}</h1>
        {isSim ? <span className="badge">Virtual money</span> : null}
      </div>
      {loadError ? <p className="error">{loadError}</p> : null}
    </>
  );

  // A simulator with nothing in it yet (new, or just reset): explain how it works and
  // ask how much virtual cash to start with
  if (isSim && transactions.length === 0) {
    return (
      <main className={isSim ? "sim-page" : ""}>
        {header}
        <section className="panel-grid">
          <div className="panel">
            <SimulatorGuide />
          </div>
          <div className="panel">
            <h2>Start with virtual cash</h2>
            <p className="small muted">You can add or withdraw cash later.</p>
            <StartSimulatorForm onAdd={addTransaction} />
          </div>
        </section>
      </main>
    );
  }

  // Work out every number on the page from the transactions and live prices.
  // A stock with no live price is valued at the last price it was traded at.
  const portfolio = computePortfolio(transactions, prices, autoDeposit);

  // The text next to the Refresh button, e.g. "Prices as of 3:42 PM"
  let priceLabel = "";
  if (loadingPrices) {
    priceLabel = "Getting live prices...";
  } else if (waitingCount > 0) {
    // Free plan limit: the rest come in the next minute
    priceLabel = `Getting ${waitingCount} more price${waitingCount === 1 ? "" : "s"} in about a minute...`;
  } else if (pricesAsOf) {
    const time = pricesAsOf.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    priceLabel = "Prices as of " + time;
  }

  // The very first price load on this page: until it's done, values use the last price you
  // traded at, so those numbers are faded (the "updating" class) and may change
  const firstPricesLoading = loadingPrices && pricesAsOf === null;
  const updatingClass = firstPricesLoading ? " updating" : "";

  // A percent like "+12.50%", or nothing when there's nothing to compare against
  function percentText(fraction) {
    return fraction === null ? "" : formatPercent(fraction);
  }

  // The simulator has no dividends or fees, so its realized gain is just from sales
  let realizedDetail = "From selling stocks";
  if (!isSim) {
    realizedDetail = `Sales ${formatGain(portfolio.tradingGain)} · Dividends ${formatMoney(
      portfolio.dividends
    )} · Fees ${formatMoney(portfolio.fees)}`;
  }

  return (
    <main className={isSim ? "sim-page" : ""}>
      {header}

      {isSim ? (
        // <details> is a built-in HTML element that opens and closes when you click
        // its <summary>, so the guide stays out of the way until you need it
        <details className="panel guide-details">
          <summary>How the simulator works</summary>
          <SimulatorGuide showTitle={false} />
        </details>
      ) : null}

      <section className={"stat-grid" + updatingClass} aria-label="Summary" aria-busy={firstPricesLoading}>
        <StatCard
          hero
          label="Value"
          value={formatMoney(portfolio.totalValue)}
          detail={`${formatMoney(portfolio.cash)} cash`}
        />
        <StatCard
          label="Total gain"
          value={formatGain(portfolio.totalGain)}
          valueClass={gainClass(portfolio.totalGain)}
          percent={percentText(portfolio.totalGainPercent)}
          detail={`on ${formatMoney(portfolio.netDeposits)} deposited`}
        />
        <StatCard
          label="Realized gain"
          value={formatGain(portfolio.realizedGain)}
          valueClass={gainClass(portfolio.realizedGain)}
          detail={realizedDetail}
        />
        <StatCard
          label="Unrealized gain"
          value={formatGain(portfolio.unrealizedGain)}
          valueClass={gainClass(portfolio.unrealizedGain)}
          percent={percentText(portfolio.unrealizedPercent)}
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

      <section className={"chart-grid" + updatingClass} aria-label="Charts" aria-busy={firstPricesLoading}>
        <div className="panel chart-panel">
          <h2>Allocation</h2>
          <p className="small muted chart-subtitle">How your money is split, at today's prices</p>
          <AllocationChart holdings={portfolio.holdings} cash={portfolio.cash} />
        </div>
        <div className="panel chart-panel">
          <h2>Gain by stock</h2>
          <p className="small muted chart-subtitle">
            {isSim ? "Realized + unrealized" : "Realized + unrealized, before fees"}
          </p>
          <GainsChart portfolio={portfolio} />
        </div>
      </section>

      <section className="panel-grid">
        <div className="panel">
          <div className="panel-header">
            <h2>Holdings</h2>
            {heldSymbols.length > 0 ? (
              <div className="price-status">
                <span className="small muted" role="status">
                  {loadingPrices ? <span className="spinner" aria-hidden="true"></span> : null}
                  {priceLabel}
                </span>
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
          <div className={updatingClass.trim()} aria-busy={firstPricesLoading}>
            <HoldingsTable holdings={portfolio.holdings} />
          </div>
        </div>

        {isSim ? (
          <div className="side-column">
            <div className="panel">
              <h2>Make a trade</h2>
              <TradeForm onTrade={addTransaction} holdings={portfolio.holdings} cash={portfolio.cash} />
            </div>
            <div className="panel">
              <h2>Add or withdraw cash</h2>
              <CashForm onAdd={addTransaction} cash={portfolio.cash} />
            </div>
          </div>
        ) : (
          <div className="panel">
            <h2>Add a transaction</h2>
            <TransactionForm onAdd={addTransaction} />
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>{isSim ? "Trade history" : "Transaction history"}</h2>
          {isSim ? (
            <button
              type="button"
              className="button secondary small-button"
              onClick={resetSimulator}
              disabled={resetting}
            >
              {resetting ? "Resetting..." : "Reset simulator"}
            </button>
          ) : null}
        </div>
        {/* Only the real portfolio has Delete buttons; the simulator uses Reset */}
        <TransactionList
          transactions={transactions}
          issues={portfolio.issues}
          onDelete={isSim ? null : deleteTransaction}
        />
      </section>
    </main>
  );
}

export default PortfolioPage;
