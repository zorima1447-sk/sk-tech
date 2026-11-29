// Gold / silver / copper / platinum price calculator.
import { $, $$, money } from "../common.js";
import { loadMetalRates, GRAMS_PER_TOLA, GRAMS_PER_TROY_OUNCE } from "../convert/rates.js";

const PURITY = {
  gold: [["24K (99.9%)", 99.9], ["22K (91.67%)", 91.67], ["21K (87.5%)", 87.5], ["20K (83.33%)", 83.33], ["18K (75%)", 75], ["14K (58.33%)", 58.33], ["12K (50%)", 50]],
  silver: [["999 fine (99.9%)", 99.9], ["958 Britannia (95.8%)", 95.8], ["925 sterling (92.5%)", 92.5], ["900 coin (90%)", 90], ["800 (80%)", 80]],
  copper: [["Pure copper (99.9%)", 99.9], ["Copper wire / scrap No.1 (99%)", 99], ["Brass (≈ 65% copper)", 65]],
  platinum: [["950 (95%)", 95], ["900 (90%)", 90], ["850 (85%)", 85]],
};
const LIVE = { gold: "XAU", silver: "XAG", platinum: "XPT" }; // copper has no free live source
const MASHA = GRAMS_PER_TOLA / 12, RATTI = GRAMS_PER_TOLA / 96;
let metal = "gold";

const val = (id) => { const v = parseFloat($(id).value.replace(/,/g, "")); return Number.isFinite(v) ? v : 0; };

function setMetal(m) {
  if (m !== metal) $("#rate").value = ""; // a gold rate must not be used for silver etc.
  metal = m;
  $$("#metals button").forEach((b) => b.classList.toggle("on", b.dataset.m === m));
  $("#purity").replaceChildren(...PURITY[m].map(([l, p]) => new Option(l, p)), new Option("Other (enter %)", "custom"));
  $("#live").hidden = !LIVE[m];
  $("#live-msg").textContent = LIVE[m] ? "" : "No free live copper rate — enter your local rate.";
  $("#ratefor").options[0].text = m === "gold" ? "Pure gold (24K)" : m === "silver" ? "Pure silver (999)" : `Pure ${m}`;
  calc();
}

/** grams -> "1 tola 4 masha 2.5 ratti" */
function tmr(g) {
  let t = Math.floor(g / GRAMS_PER_TOLA + 1e-9), rest = g - t * GRAMS_PER_TOLA;
  let m = Math.floor(rest / MASHA + 1e-9); rest -= m * MASHA;
  const r = rest / RATTI;
  return `${t} tola ${m} masha ${r.toFixed(2)} ratti`;
}

function calc() {
  const grams = val("#tola") * GRAMS_PER_TOLA + val("#masha") * MASHA + val("#ratti") * RATTI + val("#grams");
  const custom = $("#purity").value === "custom";
  $("#custom-box").hidden = !custom;
  const purity = (custom ? val("#custom") : parseFloat($("#purity").value)) / 100;
  const pure = grams * purity;
  const rate = val("#rate"), perGrams = parseFloat($("#per").value);
  const ratePerGram = rate / perGrams;
  if (!grams) { $("#out").textContent = "Enter the weight."; return; }
  if (!rate) {
    $("#out").innerHTML = `Total weight <b>${grams.toFixed(3)} g</b> (${tmr(grams)}), pure ${metal}: <b>${pure.toFixed(3)} g</b>. Enter the rate to see the price.`;
    return;
  }
  const value = $("#ratefor").value === "pure" ? pure * ratePerGram : grams * ratePerGram;
  const mk = val("#making"), type = $("#maketype").value;
  const making = type === "pct" ? (value * mk) / 100 : type === "gram" ? mk * grams : type === "tola" ? mk * (grams / GRAMS_PER_TOLA) : mk;
  const deduction = (value * val("#deduct")) / 100;
  const total = value + making - deduction;
  const perTolaThis = (value / grams) * GRAMS_PER_TOLA;
  $("#out").innerHTML = `
    <div class="big">Total: Rs ${money(total)}</div>
    <table>
      <tr><td>Total weight</td><td>${grams.toFixed(3)} g · ${tmr(grams)}</td></tr>
      <tr><td>Purity</td><td>${(purity * 100).toFixed(2)}%</td></tr>
      <tr><td>Pure ${metal} inside</td><td>${pure.toFixed(3)} g</td></tr>
      <tr><td>Metal value</td><td>Rs ${money(value)}</td></tr>
      <tr><td>Rate for this purity</td><td>Rs ${money(perTolaThis)} / tola · Rs ${money(perTolaThis / GRAMS_PER_TOLA)} / g</td></tr>
      ${making ? `<tr><td>+ Making charges</td><td>Rs ${money(making)}</td></tr>` : ""}
      ${deduction ? `<tr><td>− Deduction (${val("#deduct")}%)</td><td>Rs ${money(deduction)}</td></tr>` : ""}
    </table>`;
}

$("#live").onclick = async () => {
  const code = LIVE[metal];
  $("#live-msg").textContent = "Loading…";
  try {
    const d = await loadMetalRates();
    // rates are "units per 1 USD": metals in troy ounces per USD
    const pkrPerOunce = d.rates.PKR / d.rates[code];
    const perGrams = parseFloat($("#per").value);
    $("#rate").value = Math.round((pkrPerOunce / GRAMS_PER_TROY_OUNCE) * perGrams);
    $("#ratefor").value = "pure";
    $("#live-msg").innerHTML = `International rate (${d.updated || "today"}${d.stale ? ", offline copy" : ""}) via <a href="${d.link}" rel="nofollow noopener" target="_blank">${d.source}</a>. Local sarafa rates are usually different — edit the rate if needed.`;
    calc();
  } catch (e) {
    $("#live-msg").textContent = e.message;
  }
};
$$("#metals button").forEach((b) => b.addEventListener("click", () => setMetal(b.dataset.m)));
$$("input, select").forEach((e) => e.addEventListener("input", calc));
// changing "rate is per" keeps the same price: convert the number to the new basis
let lastPer = parseFloat($("#per").value);
$("#per").addEventListener("change", () => {
  const now = parseFloat($("#per").value), r = val("#rate");
  if (r) $("#rate").value = +((r / lastPer) * now).toFixed(2);
  lastPer = now; calc();
});
setMetal("gold");
