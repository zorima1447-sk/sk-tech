import { $, } from "../common.js";
import { UNITS, convertUnit, fmt } from "../convert/units.js";

const cat = $("main").dataset.cat;
const def = UNITS[cat];
const keys = Object.keys(def.units);
const from = $("#from"), to = $("#to"), val = $("#val");
for (const sel of [from, to]) {
  sel.replaceChildren(...keys.map((k) => new Option(def.units[k][0], k)));
}
from.value = $("main").dataset.from || keys[0];
to.value = $("main").dataset.to || keys[1];

function calc() {
  const v = parseFloat(val.value.replace(/,/g, ""));
  if (!Number.isFinite(v)) { $("#out").textContent = "Enter a number."; $("#all").replaceChildren(); return; }
  const r = convertUnit(cat, v, from.value, to.value);
  $("#out").innerHTML = `<div class="big">${fmt(v)} ${def.units[from.value][0]} = ${fmt(r)} ${def.units[to.value][0]}</div>`;
  $("#all").innerHTML = keys.map((k) => `<tr><td>${def.units[k][0]}</td><td>${fmt(convertUnit(cat, v, from.value, k))}</td></tr>`).join("");
}
$("#swap").onclick = () => { [from.value, to.value] = [to.value, from.value]; calc(); };
[val, from, to].forEach((e) => e.addEventListener("input", calc));
calc();
