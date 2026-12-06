// Display helpers so every page formats numbers the same way.

// Rounds to cents. Also turns -0 into 0, so "-$0.00" never shows up.
function roundToCents(value) {
  const rounded = Math.round(value * 100) / 100;
  if (rounded === 0) {
    return 0;
  }
  return rounded;
}

// 1234.5 -> "$1,234.50", -20 -> "-$20.00"
export function formatMoney(value) {
  return roundToCents(value).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// Like formatMoney, but gains get a "+": 20 -> "+$20.00", -20 -> "-$20.00", 0 -> "$0.00"
export function formatGain(value) {
  if (roundToCents(value) > 0) {
    return "+" + formatMoney(value);
  }
  return formatMoney(value);
}

// 0.1234 -> "+12.34%"
export function formatPercent(fraction) {
  const percent = roundToCents(fraction * 100);
  if (percent > 0) {
    return "+" + percent.toFixed(2) + "%";
  }
  return percent.toFixed(2) + "%";
}

// Shares can be fractional: 10 -> "10", 0.5 -> "0.5", 1.123456789 -> "1.1235"
export function formatShares(value) {
  return String(Number(value.toFixed(4)));
}

// CSS class name for coloring gains green and losses red (.gain / .loss in index.css)
export function gainClass(value) {
  const rounded = roundToCents(value);
  if (rounded > 0) {
    return "gain";
  }
  if (rounded < 0) {
    return "loss";
  }
  return "";
}

// "2026-01-15" -> "Jan 15, 2026"
// Adding "T00:00:00" makes JavaScript read the date in local time. Without it, the
// date is read as UTC and can show up as the day before on the west coast.
export function formatDate(dateString) {
  const date = new Date(dateString + "T00:00:00");
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Today's date as "YYYY-MM-DD" (the format <input type="date"> uses), in local time
export function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
