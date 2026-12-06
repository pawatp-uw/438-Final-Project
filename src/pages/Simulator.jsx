import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";
import StatCard from "../components/StatCard";

// Phase 1 shell. Phase 5 adds the $10,000 virtual portfolio and trading.
function Simulator() {
  // The logged-in user, or null if nobody is logged in (or we don't know yet)
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  // Keep track of who is logged in. Logged-out visitors go to /login.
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

  if (user === null) {
    return <p className="status">Checking your account...</p>;
  }

  return (
    <main>
      <div className="page-header">
        <h1>Simulator</h1>
        <span className="badge">Virtual money</span>
      </div>

      <section className="stat-grid three">
        <StatCard label="Portfolio value" value="$10,000.00" />
        <StatCard label="Available cash" value="$10,000.00" />
        <StatCard label="Total gain" value="$0.00" />
      </section>

      <section className="panel-grid">
        <div className="panel">
          <h2>Your holdings</h2>
          <p className="muted">No simulated trades yet.</p>
        </div>
        <div className="panel">
          <h2>Simulate a trade</h2>
          <p className="muted">Trading opens once live prices are connected.</p>
        </div>
      </section>
    </main>
  );
}

export default Simulator;
