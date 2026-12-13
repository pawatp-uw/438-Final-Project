// Shown while transactions load from Firestore: gray boxes in the shape of the
// dashboard (a "skeleton"), so the page doesn't jump around when the real content arrives.
// Screen readers hear the "Loading" text instead of the gray boxes.
function LoadingDashboard() {
  return (
    <main>
      <p role="status" className="visually-hidden">
        Loading your transactions...
      </p>
      <div aria-hidden="true">
        <div className="skeleton skeleton-title"></div>
        <div className="stat-grid">
          <div className="skeleton skeleton-card"></div>
          <div className="skeleton skeleton-card"></div>
          <div className="skeleton skeleton-card"></div>
          <div className="skeleton skeleton-card"></div>
        </div>
        <div className="chart-grid">
          <div className="skeleton skeleton-panel"></div>
          <div className="skeleton skeleton-panel"></div>
        </div>
      </div>
    </main>
  );
}

export default LoadingDashboard;
