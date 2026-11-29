// Currency converter with today's exchange rates (free public sources, cached on the device).
import { $, $$ } from "../common.js";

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
      rates: Object.fromEntries(Object.entries(j.usd).filter(([, v]) => typeof v === "number").map(([k, v]) => [k.toUpperCase(), v])),
      updated: j.date,
    },
  },
];
const CACHE_KEY = "sktech-rates", MAX_AGE = 6 * 3600 * 1000;
const POPULAR = ["PKR", "USD", "EUR", "GBP", "SAR", "AED", "INR", "CNY", "CAD", "AUD", "JPY", "KWD", "QAR", "OMR", "BHD", "MYR", "TRY", "BDT"];
const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "currency" }) : null;
const label = (c) => { try { return `${c} – ${names?.of(c) ?? c}`; } catch { return c; } };

let data = null;
async function loadRates() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (c && Date.now() - c.fetched < MAX_AGE) return c;
  } catch { /* ignore broken cache */ }
  for (const s of SOURCES) {
    try {
      const r = await fetch(s.url, { cache: "no-store" });
      if (!r.ok) continue;
      const parsed = s.parse(await r.json());
      if (parsed && parsed.rates.PKR) {
        const out = { ...parsed, source: s.name, link: s.link, fetched: Date.now() };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(out)); } catch { /* storage full */ }
        return out;
      }
    } catch { /* try the next source */ }
  }
  const old = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
  if (old) return { ...old, stale: true };
  throw new Error("Could not load exchange rates. Check your internet connection and try again.");
}

const fmt = (n, d = 2) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: n < 1 ? 6 : d });
const rate = (from, to) => data.rates[to] / data.rates[from];

function calc() {
  if (!data) return;
  const amt = parseFloat($("#amt").value.replace(/,/g, "")) || 0;
  const f = $("#from").value, t = $("#to").value;
  $("#out").innerHTML = `<div class="big">${fmt(amt)} ${f} = ${fmt(amt * rate(f, t))} ${t}</div>
    <div class="muted small">1 ${f} = ${fmt(rate(f, t), 4)} ${t} · 1 ${t} = ${fmt(rate(t, f), 4)} ${f}</div>`;
  $("#table").innerHTML = POPULAR.filter((c) => c !== f && data.rates[c])
    .map((c) => `<tr><td>${label(c)}</td><td>${fmt(amt * rate(f, c))}</td></tr>`).join("");
}

(async () => {
  try {
    data = await loadRates();
    const codes = Object.keys(data.rates).sort();
    const ordered = [...POPULAR.filter((c) => codes.includes(c)), ...codes.filter((c) => !POPULAR.includes(c))];
    for (const sel of [$("#from"), $("#to")]) sel.replaceChildren(...ordered.map((c) => new Option(label(c), c)));
    $("#from").value = "USD"; $("#to").value = "PKR";
    const when = data.updated ? new Date(data.updated).toLocaleString() : "";
    $("#src").innerHTML = `Rates updated: <b>${when || "today"}</b>${data.stale ? " (offline — last saved rates)" : ""} · Source: <a href="${data.link}" rel="nofollow noopener" target="_blank">${data.source}</a>. Rates are mid-market and update daily; banks and exchange companies add their own margin.`;
    $$("#amt, #from, #to").forEach((e) => e.addEventListener("input", calc));
    $("#swap").onclick = () => { const f = $("#from").value; $("#from").value = $("#to").value; $("#to").value = f; calc(); };
    calc();
  } catch (e) {
    $("#out").textContent = e.message;
    $("#out").classList.add("neg");
  }
})();
