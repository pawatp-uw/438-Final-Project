import { expect, test } from "vitest";
import { formatGain, formatMoney, formatPercent, formatShares, gainClass } from "./format";

test("formatMoney", () => {
  expect(formatMoney(1234.5)).toBe("$1,234.50");
  expect(formatMoney(-20)).toBe("-$20.00");
  expect(formatMoney(-0.001)).toBe("$0.00"); // never "-$0.00"
});

test("formatGain shows a + for gains", () => {
  expect(formatGain(20)).toBe("+$20.00");
  expect(formatGain(-20)).toBe("-$20.00");
  expect(formatGain(0)).toBe("$0.00");
});

test("formatPercent", () => {
  expect(formatPercent(0.1234)).toBe("+12.34%");
  expect(formatPercent(-0.05)).toBe("-5.00%");
  expect(formatPercent(0)).toBe("0.00%");
});

test("formatShares", () => {
  expect(formatShares(10)).toBe("10");
  expect(formatShares(0.5)).toBe("0.5");
  expect(formatShares(1.123456789)).toBe("1.1235");
});

test("gainClass", () => {
  expect(gainClass(5)).toBe("gain");
  expect(gainClass(-5)).toBe("loss");
  expect(gainClass(0.001)).toBe("");
});
