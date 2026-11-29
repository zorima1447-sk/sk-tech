// Currency converter: today's online rate, or your own local rate.
import { $, $$ } from "../common.js";
import { loadRates } from "../convert/rates.js";

const POPULAR = ["PKR", "USD", "EUR", "GBP", "SAR", "AED", "INR", "CNY", "CAD", "AUD", "JPY", "KWD", "QAR", "OMR", "BHD", "MYR", "TRY", "BDT"];
const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "currency" }) : null;
const label = (c) => { try { return `${c} – ${names?.of(c) ?? c}`; } catch { return c; } };
const fmt = (n, d = 2) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: Math.abs(n) < 1 ? 6 : d });
const num = (el) => { const v = parseFloat(el.value.replace(/,/g, "")); return Number.isFinite(v) ? v : NaN; };

let data = null; // online rates (may stay null when offline)
const online = (f, t) => (data && data.rates[f] && data.rates[t] ? data.rates[t] / data.rates[f] : NaN);

function myRateLabel() {
  $("#myrate-label").textContent = `1 ${$("#from").value} = ? ${$("#to").value}`;
}

function calc() {
  const amt = num($("#amt")) || 0;
  const f = $("#from").value, t = $("#to").value;
  const useMine = $("#use-mine").checked;
  const mine = num($("#myrate"));
  const onl = online(f, t);
  const rate = useMine && mine > 0 ? mine : onl;
  myRateLabel();
  if (!Number.isFinite(rate)) {
    $("#out").innerHTML = useMine ? "Enter your rate above." : "Online rate not available — tick “Use my own rate” and enter it.";
    return;
  }
  let extra = `1 ${f} = ${fmt(rate, 4)} ${t} · 1 ${t} = ${fmt(1 / rate, 4)} ${f}`;
  if (useMine && mine > 0) {
    extra = `Using <b>your rate</b>: ${extra}`;
    if (Number.isFinite(onl)) {
      const diff = ((mine - onl) / onl) * 100;
      extra += `<br>Online rate: 1 ${f} = ${fmt(onl, 4)} ${t} → with the online rate you would get ${fmt(amt * onl)} ${t} (your rate is ${diff >= 0 ? "+" : ""}${diff.toFixed(2)}%).`;
    }
  }
  $("#out").innerHTML = `<div class="big">${fmt(amt)} ${f} = ${fmt(amt * rate)} ${t}</div><div class="muted small">${extra}</div>`;
  if (data) {
    $("#table").innerHTML = POPULAR.filter((c) => c !== f && data.rates[c])
      .map((c) => `<tr><td>${label(c)}</td><td>${fmt(amt * online(f, c))}</td></tr>`).join("");
  }
}

function fillSelects(codes) {
  const ordered = [...POPULAR.filter((c) => codes.includes(c)), ...codes.filter((c) => !POPULAR.includes(c)).sort()];
  for (const sel of [$("#from"), $("#to")]) {
    const keep = sel.value;
    sel.replaceChildren(...ordered.map((c) => new Option(label(c), c)));
    if (codes.includes(keep)) sel.value = keep;
  }
}

fillSelects(POPULAR);
$("#from").value = "USD"; $("#to").value = "PKR";
$("#use-mine").addEventListener("change", () => {
  $("#mine-box").hidden = !$("#use-mine").checked;
  if ($("#use-mine").checked && !$("#myrate").value && Number.isFinite(online($("#from").value, $("#to").value))) {
    $("#myrate").value = online($("#from").value, $("#to").value).toFixed(4); // start from today's rate
  }
  if ($("#use-mine").checked) $("#myrate").focus();
  calc();
});
$$("#amt, #from, #to, #myrate").forEach((e) => e.addEventListener("input", calc));
$("#swap").onclick = () => {
  const f = $("#from").value; $("#from").value = $("#to").value; $("#to").value = f;
  const m = num($("#myrate")); if (m > 0) $("#myrate").value = +(1 / m).toPrecision(8);
  calc();
};
calc();

loadRates().then((d) => {
  data = d;
  fillSelects(Object.keys(d.rates));
  const when = d.updated ? new Date(d.updated).toLocaleString() : "";
  $("#src").innerHTML = `Online rates updated: <b>${when || "today"}</b>${d.stale ? " (offline — last saved rates)" : ""} · Source: <a href="${d.link}" rel="nofollow noopener" target="_blank">${d.source}</a>. These are international mid-market rates; local open-market / bank rates can differ — tick “Use my own rate” to use yours.`;
  calc();
}).catch((e) => {
  $("#src").textContent = e.message;
  $("#use-mine").checked = true; $("#mine-box").hidden = false;
  calc();
});
