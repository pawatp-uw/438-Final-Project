// A small box showing one number, e.g. "Realized gain: $120.00"
//   valueClass  optional CSS class for the number ("gain" = green, "loss" = red)
//   percent     optional text shown next to the number, e.g. "+12.50%"
//   detail      optional small line of text under the number
//   hero        optional: true makes this the big, colored card people see first
function StatCard({ label, value, valueClass, percent, detail, hero }) {
  return (
    <div className={hero ? "stat-card hero" : "stat-card"}>
      <p className="stat-label">{label}</p>
      <p className={"stat-value " + (valueClass || "")}>
        {value}
        {percent ? <span className="stat-percent">{percent}</span> : null}
      </p>
      {detail ? <p className="stat-detail">{detail}</p> : null}
    </div>
  );
}

export default StatCard;
