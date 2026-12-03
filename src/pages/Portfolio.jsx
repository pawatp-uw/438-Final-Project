import StatCard from "../components/StatCard";

// Phase 1 shell. Phase 2 fills these in from the user's transactions.
function Portfolio() {
  return (
    <main>
      <div className="page-header">
        <h1>My Portfolio</h1>
      </div>

      <section className="stat-grid">
        <StatCard label="Value" value="$0.00" />
        <StatCard label="Total gain" value="$0.00" />
        <StatCard label="Realized gain" value="$0.00" />
        <StatCard label="Unrealized gain" value="$0.00" />
      </section>

      <section className="panel-grid">
        <div className="panel">
          <h2>Holdings</h2>
          <p className="muted">No transactions yet.</p>
        </div>
        <div className="panel">
          <h2>Allocation</h2>
          <p className="muted">Add a purchase to see your allocation.</p>
        </div>
      </section>
    </main>
  );
}

export default Portfolio;
