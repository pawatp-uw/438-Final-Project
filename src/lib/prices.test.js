import { describe, expect, test } from "vitest";
import { readPriceResponse } from "./prices";

// Example replies in the shapes Twelve Data sends them
describe("readPriceResponse", () => {
  test("one stock", () => {
    expect(readPriceResponse(["AAPL"], { price: "190.52000" })).toEqual({ AAPL: 190.52 });
  });

  test("several stocks", () => {
    const data = { AAPL: { price: "190.52000" }, MSFT: { price: "415.10000" } };
    expect(readPriceResponse(["AAPL", "MSFT"], data)).toEqual({ AAPL: 190.52, MSFT: 415.1 });
  });

  test("an unknown stock among several is left out", () => {
    const data = {
      AAPL: { price: "190.52000" },
      ZZZZ: { code: 400, status: "error", message: "symbol not found" },
    };
    expect(readPriceResponse(["AAPL", "ZZZZ"], data)).toEqual({ AAPL: 190.52 });
  });

  test("a stock missing from the reply is left out", () => {
    expect(readPriceResponse(["AAPL", "MSFT"], { AAPL: { price: "1" } })).toEqual({ AAPL: 1 });
  });
});
