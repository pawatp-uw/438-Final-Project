import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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

// ---------------------------------------------------------------------------
// getPrices: batching and the 8-per-minute limit.
// These tests replace fetch with a fake Twelve Data (no real requests, no credits used)
// and control the clock with vi.setSystemTime.

const START = new Date("2026-12-07T10:00:00");
const SEVENTEEN = [
  "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA", "JPM", "V",
  "MA", "HD", "KO", "PEP", "COST", "NFLX", "DIS", "NKE",
];

// A fake Twelve Data: every stock costs $100, and it fails like the real one when
// more than 8 credits are used in a minute. Records which symbols each request asked for.
function fakeTwelveData() {
  const requests = [];
  const fakeFetch = vi.fn(async (url) => {
    const symbols = decodeURIComponent(new URL(url).searchParams.get("symbol")).split(",");
    requests.push(symbols);
    if (symbols.length > 8) {
      return { status: 429, json: async () => ({ code: 429, status: "error", message: "minute" }) };
    }
    let data;
    if (symbols.length === 1) {
      data = { price: "100.00000" };
    } else {
      data = {};
      for (const symbol of symbols) {
        data[symbol] = { price: "100.00000" };
      }
    }
    return { status: 200, json: async () => data };
  });
  return { fakeFetch, requests };
}

let getPrices;
let twelveData;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  vi.stubEnv("VITE_TWELVE_DATA_API_KEY", "test-key");
  twelveData = fakeTwelveData();
  vi.stubGlobal("fetch", twelveData.fakeFetch);
  // Load a fresh copy of prices.js, so each test starts with an empty cache
  vi.resetModules();
  getPrices = (await import("./prices")).getPrices;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getPrices", () => {
  test("8 stocks or fewer: one request, nothing waiting", async () => {
    const result = await getPrices(["AAPL", "MSFT", "NVDA"]);
    expect(twelveData.requests).toEqual([["AAPL", "MSFT", "NVDA"]]);
    expect(result.prices).toEqual({ AAPL: 100, MSFT: 100, NVDA: 100 });
    expect(result.waiting).toEqual([]);
  });

  test("17 stocks arrive in 3 rounds: 8, then 8 a minute later, then 1", async () => {
    // Round 1
    let result = await getPrices(SEVENTEEN);
    expect(twelveData.requests[0]).toEqual(SEVENTEEN.slice(0, 8));
    expect(Object.keys(result.prices).length).toBe(8);
    expect(result.waiting).toEqual(SEVENTEEN.slice(8));
    expect(result.waitTime).toBeGreaterThan(60 * 1000);

    // Round 2, after waiting
    vi.setSystemTime(START.getTime() + result.waitTime);
    result = await getPrices(SEVENTEEN);
    expect(twelveData.requests[1]).toEqual(SEVENTEEN.slice(8, 16));
    expect(Object.keys(result.prices).length).toBe(16); // first 8 come from the cache
    expect(result.waiting).toEqual(["NKE"]);

    // Round 3
    vi.setSystemTime(Date.now() + result.waitTime);
    result = await getPrices(SEVENTEEN);
    expect(twelveData.requests[2]).toEqual(["NKE"]);
    expect(Object.keys(result.prices).length).toBe(17);
    expect(result.waiting).toEqual([]);

    // Never more than 8 stocks in one request
    expect(twelveData.requests.length).toBe(3);
  });

  test("asking again before the minute is up sends no request", async () => {
    await getPrices(SEVENTEEN);
    vi.setSystemTime(START.getTime() + 10 * 1000); // 10 seconds later
    const result = await getPrices(SEVENTEEN);
    expect(twelveData.requests.length).toBe(1);
    expect(result.waiting.length).toBe(9);
  });

  test("prices are reused for 5 minutes", async () => {
    await getPrices(["AAPL"]);
    vi.setSystemTime(START.getTime() + 4 * 60 * 1000);
    await getPrices(["AAPL"]);
    expect(twelveData.requests.length).toBe(1);

    vi.setSystemTime(START.getTime() + 6 * 60 * 1000);
    await getPrices(["AAPL"]);
    expect(twelveData.requests.length).toBe(2);
  });

  test("Refresh fetches again even if the cached price is recent", async () => {
    await getPrices(["AAPL"]);
    vi.setSystemTime(START.getTime() + 2 * 60 * 1000);
    await getPrices(["AAPL"], Date.now());
    expect(twelveData.requests.length).toBe(2);
  });

  test("a waiting stock keeps its older price during a refresh", async () => {
    // Load all 17 (3 rounds)
    let result = await getPrices(SEVENTEEN);
    vi.setSystemTime(Date.now() + result.waitTime);
    result = await getPrices(SEVENTEEN);
    vi.setSystemTime(Date.now() + result.waitTime);
    await getPrices(SEVENTEEN);

    // Refresh a bit later: only 8 credits are free, but all 17 still have a price
    vi.setSystemTime(Date.now() + 2 * 60 * 1000);
    result = await getPrices(SEVENTEEN, Date.now());
    expect(Object.keys(result.prices).length).toBe(17);
    expect(result.waiting.length).toBe(9);
  });

  test("an unknown stock is listed as missing and not asked for again", async () => {
    twelveData.fakeFetch.mockImplementationOnce(async () => ({
      status: 404,
      json: async () => ({ code: 404, status: "error", message: "not available" }),
    }));
    let result = await getPrices(["APPL"]);
    expect(result.missing).toEqual(["APPL"]);

    vi.setSystemTime(START.getTime() + 2 * 60 * 1000);
    result = await getPrices(["APPL"]);
    expect(result.missing).toEqual(["APPL"]);
    // mock.calls counts every call to the fake fetch: still only the first one
    expect(twelveData.fakeFetch.mock.calls.length).toBe(1);
  });

  test("if Twelve Data says the minute's credits are used up, everything waits", async () => {
    twelveData.fakeFetch.mockImplementationOnce(async () => ({
      status: 429,
      json: async () => ({ code: 429, status: "error", message: "run out of credits for the current minute" }),
    }));
    const result = await getPrices(["AAPL", "MSFT"]);
    expect(result.prices).toEqual({});
    expect(result.waiting).toEqual(["AAPL", "MSFT"]);
    expect(result.waitTime).toBeGreaterThan(60 * 1000);
  });

  test("daily limit gives a clear error", async () => {
    twelveData.fakeFetch.mockImplementationOnce(async () => ({
      status: 429,
      json: async () => ({ code: 429, status: "error", message: "run out of API credits for the day" }),
    }));
    await expect(getPrices(["AAPL"])).rejects.toThrow("Daily price limit");
  });

  test("two calls at the same time don't fetch the same stocks twice", async () => {
    const [first, second] = await Promise.all([
      getPrices(["AAPL", "MSFT"]),
      getPrices(["AAPL", "MSFT"]),
    ]);
    expect(twelveData.requests.length).toBe(1);
    expect(first.prices).toEqual({ AAPL: 100, MSFT: 100 });
    expect(second.prices).toEqual({ AAPL: 100, MSFT: 100 });
  });

  test("no API key gives a clear error", async () => {
    vi.stubEnv("VITE_TWELVE_DATA_API_KEY", "");
    vi.resetModules();
    const getPricesNoKey = (await import("./prices")).getPrices;
    await expect(getPricesNoKey(["AAPL"])).rejects.toThrow("No Twelve Data API key");
  });
});
