// Today's exchange rates (USD based) from free public sources, cached on the device.
// The second source also has metals: XAU (gold), XAG (silver), XPT (platinum), XPD (palladium),
// given as "ounces per 1 USD".
const SOURCES = [
  {
    name: "ExchangeRate-API", link: "https://www.exchangerate-api.com",
    url: "https://open.er-api.com/v6/latest/USD",
    parse: (j) => (j.result === "success" ? { rates: j.rates, updated: j.time_last_update_utc } : null),
  },
  {
    name: "fawazahmed0 currency-api", link: "https://github.com/fawazahmed0/exchange-api",
    url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
    parse: (j) => j.usd && {
      rates: Object.fromEntries(Object.entries(j.usd).filter(([, v]) => typeof v === "number" && v > 0).map(([k, v]) => [k.toUpperCase(), v])),
      updated: j.date,
    },
  },
];
const MAX_AGE = 6 * 3600 * 1000;

async function fetchFrom(list, key, need) {
  try {
    const c = JSON.parse(localStorage.getItem(key) || "null");
    if (c && Date.now() - c.fetched < MAX_AGE && need.every((k) => c.rates[k])) return c;
  } catch { /* broken cache */ }
  for (const s of list) {
    try {
      const r = await fetch(s.url, { cache: "no-store" });
      if (!r.ok) continue;
      const parsed = s.parse(await r.json());
      if (parsed && need.every((k) => parsed.rates[k])) {
        const out = { ...parsed, source: s.name, link: s.link, fetched: Date.now() };
        try { localStorage.setItem(key, JSON.stringify(out)); } catch { /* storage full */ }
        return out;
      }
    } catch { /* try the next source */ }
  }
  const old = JSON.parse(localStorage.getItem(key) || "null");
  if (old) return { ...old, stale: true };
  throw new Error("Could not load today's rates. Check your internet connection — or enter the rate yourself.");
}

/** Currency rates (USD = 1). */
export const loadRates = () => fetchFrom(SOURCES, "sktech-rates", ["PKR"]);

/** Rates that also include gold and silver (USD = 1, metals in ounces per USD). */
export const loadMetalRates = () => fetchFrom([SOURCES[1]], "sktech-metal-rates", ["PKR", "XAU", "XAG"]);

export const GRAMS_PER_TROY_OUNCE = 31.1034768;
export const GRAMS_PER_TOLA = 11.6638038;
