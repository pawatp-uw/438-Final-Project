import StatCard from "../components/StatCard";

// Phase 1 shell. Phase 5 adds the $10,000 virtual portfolio and trading.
function Simulator() {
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
