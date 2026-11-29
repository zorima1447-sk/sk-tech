import { $, $$, money } from "../common.js";
import { convertUnit, fmt } from "../convert/units.js";
import { loadRates } from "../convert/rates.js";

const n = (id) => { const v = parseFloat($(id).value.replace(/,/g, "")); return Number.isFinite(v) ? v : 0; };
const NAMES = { bbl: "Oil barrels", l: "Litres", gal: "US gallons", galuk: "UK gallons", m3: "Cubic metres" };

function calc() {
  const q = n("#qty"), u = $("#qunit").value;
  $("#qout").innerHTML = `<table>${Object.keys(NAMES).map((k) => `<tr><td>${NAMES[k]}</td><td>${fmt(convertUnit("volume", q, u, k))}</td></tr>`).join("")}</table>`;
  const p = n("#price"), r = n("#usdpkr");
  const perL = p / convertUnit("volume", 1, "bbl", "l"), perG = p / 42;
  $("#pout").innerHTML = `<div class="big">$${perL.toFixed(4)} per litre${r ? ` = Rs ${money(perL * r)} per litre` : ""}</div>
    <table><tr><td>Per US gallon</td><td>$${perG.toFixed(4)}${r ? ` · Rs ${money(perG * r)}` : ""}</td></tr>
    ${r ? `<tr><td>Per barrel</td><td>Rs ${money(p * r)}</td></tr>` : ""}</table>`;
}
$$("input, select").forEach((e) => e.addEventListener("input", calc));
calc();
loadRates().then((d) => {
  if (!$("#usdpkr").value) $("#usdpkr").value = d.rates.PKR.toFixed(2);
  $("#rsrc").textContent = `USD rate from ${d.source} (${d.updated || "today"}) — you can change it.`;
  calc();
}).catch(() => { $("#rsrc").textContent = "Enter the dollar rate yourself."; });
