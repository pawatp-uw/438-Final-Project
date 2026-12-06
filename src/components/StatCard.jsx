// A small box showing one number, e.g. "Realized gain: $120.00"
//   valueClass  optional CSS class for the number ("gain" = green, "loss" = red)
//   detail      optional small line of text under the number
function StatCard({ label, value, valueClass, detail }) {
  return (
    <div className="stat-card">
      <p className="stat-label">{label}</p>
      <p className={"stat-value " + (valueClass || "")}>{value}</p>
      {detail ? <p className="stat-detail">{detail}</p> : null}
    </div>
  );
}

export default StatCard;
