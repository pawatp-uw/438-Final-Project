// Live stock prices from Twelve Data (https://twelvedata.com/docs#price).
//
// Free plan limits: 8 credits a minute and 800 a day. Each stock in a request costs one
// credit, and a request that needs more credits than are left fails completely (no
// prices at all). So:
//   - we ask for up to 8 stocks in one request, e.g. ?symbol=AAPL,MSFT,...
//   - we remember how many credits we used in the last minute, and never go over 8
//   - if there are more stocks than credits left, getPrices() fetches what it can and
//     tells the page which stocks are still waiting and how long to wait
//     (e.g. 17 stocks: 8 now, 8 a minute later, then the last 1)
//   - prices are reused for 5 minutes (the cache below), so moving between pages
//     doesn't fetch them again

const API_KEY = import.meta.env.VITE_TWELVE_DATA_API_KEY;

const CREDITS_PER_MINUTE = 8;

// A little over a minute, in milliseconds, to be safe
const ONE_MINUTE = 62 * 1000;

// How long a fetched price is reused before asking again: 5 minutes in milliseconds
const CACHE_TIME = 5 * 60 * 1000;

// Prices fetched recently, e.g. cache.AAPL = { price: 190.52, fetchedAt: 1796500000000 }
// price is null for a stock Twelve Data had no price for, so we don't keep asking.
// These are plain variables outside any component, so they last until the page reloads.
const cache = {};

// Requests sent recently, e.g. [{ time: 1796500000000, credits: 8 }]
let recentRequests = [];

// The request that is in progress right now, or null. If getPrices() is called again
// before it finishes, the second call waits for it and then uses its prices, instead
// of asking Twelve Data for the same stocks twice. (In development, React runs each
// effect twice when a page opens, which would otherwise fetch everything twice.)
let requestInProgress = null;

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

// How many credits we can still use right now
function creditsLeft(now) {
  // Forget requests from more than a minute ago
  recentRequests = recentRequests.filter((request) => now - request.time < ONE_MINUTE);
  let used = 0;
  for (const request of recentRequests) {
    used = used + request.credits;
  }
  return CREDITS_PER_MINUTE - used;
}

// Milliseconds until the oldest recent request is more than a minute old,
// which frees up its credits
function timeUntilCreditsFree(now) {
  creditsLeft(now); // removes old requests from the list
  if (recentRequests.length === 0) {
    return 0;
  }
  return recentRequests[0].time + ONE_MINUTE - now;
}

// Sends one request to Twelve Data for up to 8 symbols.
// Returns { fetched: { AAPL: 190.52 }, rateLimited: true/false }.
async function fetchFromTwelveData(symbols, now) {
  recentRequests.push({ time: now, credits: symbols.length });

  // encodeURIComponent makes the text safe to put in a URL
  const url =
    "https://api.twelvedata.com/price?symbol=" +
    encodeURIComponent(symbols.join(",")) +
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
    const message = data.message || "";

    // When we ask for just one stock and Twelve Data doesn't know it (or the free plan
    // doesn't cover it), it has no price. That's not a failure.
    if (symbols.length === 1 && (code === 400 || code === 403 || code === 404)) {
      return { fetched: {}, rateLimited: false };
    }
    if (code === 429) {
      if (message.includes("day")) {
        throw new Error("Daily price limit reached (800 a day). Prices will work again tomorrow.");
      }
      // Out of credits for this minute (e.g. the app is open in two tabs).
      // Count this minute as used up, so the page waits before trying again.
      recentRequests.push({ time: now, credits: CREDITS_PER_MINUTE });
      return { fetched: {}, rateLimited: true };
    }
    if (code === 401) {
      throw new Error("The Twelve Data API key isn't valid. Check .env.local.");
    }
    throw new Error(`Price service error (${code}). Try again later.`);
  }

  return { fetched: readPriceResponse(symbols, data), rateLimited: false };
}

/**
 * Gets the latest price for each symbol, as many as the rate limit allows right now.
 *
 * @param symbols      e.g. ["AAPL", "MSFT"]
 * @param refreshedAt  time (ms) the user last clicked "Refresh prices", or 0.
 *                     Cached prices from before then are fetched again.
 * @returns {
 *   prices:    { AAPL: 190.52 }   every price we have. A stock that is still waiting
 *                                 keeps its older price, if there is one.
 *   fetchedAt: time (ms) of the oldest price in `prices`
 *   missing:   ["XYZ"]            stocks Twelve Data had no price for
 *   waiting:   ["NFLX", ...]      stocks not fetched yet because of the rate limit
 *   waitTime:  ms to wait before calling getPrices again for the waiting stocks
 * }
 * Throws an Error with a readable message if prices can't be fetched at all.
 */
export async function getPrices(symbols, refreshedAt = 0) {
  // Wait for a request that's already running, so its prices are in the cache first
  if (requestInProgress) {
    try {
      await requestInProgress;
    } catch (error) {
      // That call reports its own error; this call carries on and tries again
    }
  }

  const now = Date.now();
  const prices = {};
  const missing = [];
  let oldestFetch = now;

  // Use cached prices that are still fresh, and list the symbols we still need
  const needed = [];
  for (const symbol of symbols) {
    const cached = cache[symbol];
    const isFresh = cached && now - cached.fetchedAt < CACHE_TIME && cached.fetchedAt >= refreshedAt;
    if (isFresh && cached.price === null) {
      missing.push(symbol);
    } else if (isFresh) {
      prices[symbol] = cached.price;
      if (cached.fetchedAt < oldestFetch) {
        oldestFetch = cached.fetchedAt;
      }
    } else {
      needed.push(symbol);
    }
  }

  let waiting = [];
  if (needed.length > 0) {
    if (!API_KEY || API_KEY === "PASTE_YOURS_HERE") {
      throw new Error("No Twelve Data API key. Add it to .env.local and restart npm run dev.");
    }

    // Fetch as many as the credits left allow; the rest wait for the next minute
    const batch = needed.slice(0, Math.max(creditsLeft(now), 0));
    waiting = needed.slice(batch.length);

    if (batch.length > 0) {
      requestInProgress = fetchFromTwelveData(batch, now);
      let result;
      try {
        result = await requestInProgress;
      } finally {
        // finally runs whether the request worked or threw an error
        requestInProgress = null;
      }
      if (result.rateLimited) {
        waiting = needed; // nothing was fetched, so everything still waits
      } else {
        for (const symbol of batch) {
          if (result.fetched[symbol]) {
            cache[symbol] = { price: result.fetched[symbol], fetchedAt: now };
            prices[symbol] = result.fetched[symbol];
          } else {
            cache[symbol] = { price: null, fetchedAt: now };
            missing.push(symbol);
          }
        }
      }
    }
  }

  // A waiting stock keeps its older cached price for now (if it has one), so the
  // table doesn't jump back to the last trade price during a refresh
  for (const symbol of waiting) {
    const cached = cache[symbol];
    if (cached && cached.price !== null) {
      prices[symbol] = cached.price;
      if (cached.fetchedAt < oldestFetch) {
        oldestFetch = cached.fetchedAt;
      }
    }
  }

  let waitTime = 0;
  if (waiting.length > 0) {
    // At least 1 second, so the page never asks again in a tight loop
    waitTime = Math.max(timeUntilCreditsFree(Date.now()), 1000);
  }

  return {
    prices: prices,
    fetchedAt: oldestFetch,
    missing: missing,
    waiting: waiting,
    waitTime: waitTime,
  };
}
