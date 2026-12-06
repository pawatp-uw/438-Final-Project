// Live stock prices from Twelve Data (https://twelvedata.com/docs#price).
//
// Free plan limits: 8 requests a minute and 800 a day, where each stock in a request
// counts as one. To stay under them we:
//   - ask for all the stocks in ONE request, e.g. ?symbol=AAPL,MSFT
//   - remember prices for a few minutes (the cache below), so moving between pages
//     doesn't fetch them again

const API_KEY = import.meta.env.VITE_TWELVE_DATA_API_KEY;

// How long a fetched price is reused before asking again: 5 minutes in milliseconds
const CACHE_TIME = 5 * 60 * 1000;

// Prices fetched recently, e.g. cache.AAPL = { price: 190.52, fetchedAt: 1796500000000 }
// This is a plain object outside any component, so it lasts until the page is reloaded.
const cache = {};

// Turns Twelve Data's reply into { AAPL: 190.52, MSFT: 415.1 }.
// Twelve Data replies in a different shape depending on how many stocks you ask for:
//   one stock:   { "price": "190.52000" }
//   several:     { "AAPL": { "price": "190.52000" }, "MSFT": { "price": "415.10000" } }
// A stock it doesn't know comes back as { "code": 400, "status": "error", ... } instead.
// Prices come back as text, so Number() turns them into numbers.
export function readPriceResponse(symbols, data) {
  const prices = {};
  if (symbols.length === 1) {
    const price = Number(data.price);
    if (price > 0) {
      prices[symbols[0]] = price;
    }
    return prices;
  }
  for (const symbol of symbols) {
    const entry = data[symbol];
    if (entry && Number(entry.price) > 0) {
      prices[symbol] = Number(entry.price);
    }
  }
  return prices;
}

/**
 * Gets the latest price for each symbol.
 *
 * @param symbols       e.g. ["AAPL", "MSFT"]
 * @param forceRefresh  true to skip the cache (the "Refresh prices" button)
 * @returns { prices: { AAPL: 190.52 }, fetchedAt: time in milliseconds, missing: ["XYZ"] }
 *          `missing` lists symbols Twelve Data had no price for.
 * Throws an Error with a readable message if the request fails.
 */
export async function getPrices(symbols, forceRefresh = false) {
  const now = Date.now();
  const prices = {};
  let oldestFetch = now;

  // Use cached prices that are still fresh, and list the symbols we still need
  const toFetch = [];
  for (const symbol of symbols) {
    const cached = cache[symbol];
    if (!forceRefresh && cached && now - cached.fetchedAt < CACHE_TIME) {
      prices[symbol] = cached.price;
      if (cached.fetchedAt < oldestFetch) {
        oldestFetch = cached.fetchedAt;
      }
    } else {
      toFetch.push(symbol);
    }
  }

  if (toFetch.length === 0) {
    return { prices: prices, fetchedAt: oldestFetch, missing: [] };
  }

  if (!API_KEY || API_KEY === "PASTE_YOURS_HERE") {
    throw new Error("No Twelve Data API key. Add it to .env.local and restart npm run dev.");
  }

  // encodeURIComponent makes the text safe to put in a URL
  const url =
    "https://api.twelvedata.com/price?symbol=" +
    encodeURIComponent(toFetch.join(",")) +
    "&apikey=" +
    encodeURIComponent(API_KEY);

  const response = await fetch(url);
  let data;
  try {
    data = await response.json();
  } catch (error) {
    // The reply wasn't JSON (e.g. the service is down and sent an error page)
    throw new Error(`Price service error (status ${response.status}). Try again later.`);
  }

  // Twelve Data reports errors two ways: with an error status code (e.g. 404), or with
  // status 200 and an error inside the reply. Either way the reply looks like
  //   { "code": 404, "status": "error", "message": "..." }
  if (response.status !== 200 || data.status === "error") {
    const code = data.code || response.status;
    // When we ask for just one stock and Twelve Data doesn't know it (or the free plan
    // doesn't cover it), report it as missing instead of failing.
    if (toFetch.length === 1 && (code === 400 || code === 403 || code === 404)) {
      return { prices: prices, fetchedAt: oldestFetch, missing: toFetch };
    }
    if (code === 429) {
      throw new Error("Too many price requests. Wait a minute, then refresh.");
    }
    if (code === 401) {
      throw new Error("The Twelve Data API key isn't valid. Check .env.local.");
    }
    throw new Error(`Price service error (${code}). Try again later.`);
  }

  const fetched = readPriceResponse(toFetch, data);
  const missing = toFetch.filter((symbol) => !fetched[symbol]);
  for (const symbol of Object.keys(fetched)) {
    cache[symbol] = { price: fetched[symbol], fetchedAt: now };
    prices[symbol] = fetched[symbol];
  }

  return { prices: prices, fetchedAt: oldestFetch, missing: missing };
}
