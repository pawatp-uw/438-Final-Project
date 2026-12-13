import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { allocationSlices } from "../lib/charts";
import { formatMoney } from "../lib/format";

// 0.3456 -> "34.6%"
function percentText(fraction) {
  return (fraction * 100).toFixed(1) + "%";
}

// What the tooltip shows when you hover over a slice, e.g. "AAPL  $3,413.90 (34.6%)"
function SliceTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const slice = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{slice.name}</strong> {formatMoney(slice.value)} ({percentText(slice.percent)})
    </div>
  );
}

// A donut chart of how the portfolio's value is split between stocks and cash,
// drawn with Recharts (https://recharts.github.io). The list next to it shows the
// same numbers as text, so the chart never depends on color alone.
// A thin white border separates the slices (none when there's only one slice).
//   holdings, cash   from computePortfolio()
function AllocationChart({ holdings, cash }) {
  const slices = allocationSlices(holdings, cash);

  if (slices.length === 0) {
    return <p className="muted">Nothing to show yet.</p>;
  }

  return (
    <div className="allocation">
      {/* aria-hidden: screen readers skip the drawing and read the list below instead */}
      <div className="donut" aria-hidden="true">
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              stroke={slices.length > 1 ? "#ffffff" : "none"}
              strokeWidth={2}
            >
              {slices.map((slice) => (
                <Cell key={slice.name} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip content={SliceTooltip} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="chart-legend">
        {slices.map((slice) => (
          <li key={slice.name}>
            <span className="swatch" style={{ background: slice.color }}></span>
            <span className="legend-name">{slice.name}</span>
            <span className="legend-value">
              {percentText(slice.percent)}
              <span className="small muted"> {formatMoney(slice.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default AllocationChart;
