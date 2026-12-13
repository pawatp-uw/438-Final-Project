import {
  BarChart,
  Bar,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GAIN_COLOR, LOSS_COLOR, gainsByStock } from "../lib/charts";
import { formatGain, formatMoney } from "../lib/format";

// The amount next to each bar, always on its right side: after the end of a gain bar,
// or just right of the $0 line for a loss bar (a loss bar goes left from $0).
// Recharts calls this with the bar's position (x, y, width, height) and its value.
function BarLabel({ x, y, width, height, value }) {
  const right = Math.max(x, x + width);
  return (
    <text x={right + 6} y={y + height / 2} dominantBaseline="middle" fill="#191919" fontSize={12}>
      {formatGain(value)}
    </text>
  );
}

// What the tooltip shows when you hover over a bar
function GainTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const bar = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{bar.symbol}</strong> {formatGain(bar.total)}
      <br />
      <span className="small">
        Realized {formatGain(bar.realized)} · Unrealized {formatGain(bar.unrealized)}
      </span>
    </div>
  );
}

// A bar chart of the gain (or loss) on each stock: realized + unrealized.
// Gains go right of the $0 line in blue, losses go left in red, and each bar is
// labeled with its amount, so it doesn't depend on color alone.
// The right margin (80 pixels) leaves room for the labels.
//   portfolio   the result of computePortfolio()
function GainsChart({ portfolio }) {
  const bars = gainsByStock(portfolio);

  if (bars.length === 0) {
    return <p className="muted">No gains or losses yet.</p>;
  }

  // About 40 pixels per stock
  const height = bars.length * 40 + 10;

  // The axis goes from the biggest loss to the biggest gain, always including $0
  let lowest = 0;
  let highest = 0;
  for (const bar of bars) {
    lowest = Math.min(lowest, bar.total);
    highest = Math.max(highest, bar.total);
  }
  // Every gain is $0 (e.g. right after buying): give the axis some width anyway,
  // or Recharts can't place the bars and labels
  if (lowest === 0 && highest === 0) {
    highest = 1;
  }

  return (
    <>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={bars} layout="vertical" margin={{ top: 4, right: 80, bottom: 4, left: 4 }}>
            {/* The axis is hidden: every bar is labeled with its amount instead */}
            <XAxis type="number" domain={[lowest, highest]} hide />
            <YAxis
              type="category"
              dataKey="symbol"
              width={56}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#191919", fontSize: 13 }}
            />
            <ReferenceLine x={0} stroke="#999999" />
            <Tooltip content={GainTooltip} cursor={{ fill: "rgba(0, 0, 0, 0.04)" }} />
            {/* minPointSize: a $0 bar is still drawn (2 pixels wide), so its label shows */}
            <Bar dataKey="total" barSize={18} minPointSize={2}>
              {bars.map((bar) => (
                <Cell key={bar.symbol} fill={bar.total >= 0 ? GAIN_COLOR : LOSS_COLOR} />
              ))}
              <LabelList dataKey="total" content={BarLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* The same numbers as a table, for screen readers (hidden on screen) */}
      <table className="visually-hidden">
        <caption>Gain by stock</caption>
        <thead>
          <tr>
            <th scope="col">Stock</th>
            <th scope="col">Total gain</th>
            <th scope="col">Realized</th>
            <th scope="col">Unrealized</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.symbol}>
              <th scope="row">{bar.symbol}</th>
              <td>{formatMoney(bar.total)}</td>
              <td>{formatMoney(bar.realized)}</td>
              <td>{formatMoney(bar.unrealized)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default GainsChart;
