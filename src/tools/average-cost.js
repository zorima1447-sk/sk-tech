import { $, money } from "../common.js";

const body = $("#lots tbody");
function addRow(shares = "", price = "") {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td style="padding:4px 6px 4px 0"><input inputmode="decimal" class="sh" placeholder="shares" value="${shares}"></td>
    <td style="padding:4px 6px 4px 0"><input inputmode="decimal" class="pr" placeholder="price" value="${price}"></td>
    <td><button class="btn danger sm" aria-label="Remove">✕</button></td>`;
  tr.querySelector("button").onclick = () => { tr.remove(); calc(); };
  tr.querySelectorAll("input").forEach((i) => i.addEventListener("input", calc));
  body.append(tr);
}
const val = (el) => { const v = parseFloat(el.value.replace(/,/g, "")); return Number.isFinite(v) ? v : 0; };

let avg = 0, total = 0;
function calc() {
  let shares = 0, cost = 0;
  body.querySelectorAll("tr").forEach((tr) => {
    const s = val(tr.querySelector(".sh")), p = val(tr.querySelector(".pr"));
    shares += s; cost += s * p;
  });
  total = shares; avg = shares ? cost / shares : 0;
  $("#out").innerHTML = `<div class="big">Average price: ${money(avg, 4)}</div>
    <table><tr><td>Total shares</td><td>${money(shares, 0)}</td></tr><tr><td>Total invested</td><td>${money(cost)}</td></tr></table>`;
  target();
}
function target() {
  const m = val($("#tprice")), t = val($("#target"));
  const out = $("#out2");
  if (!m || !t || !avg) { out.textContent = "Enter a market price and a target average."; return; }
  if (!((m < t && t < avg) || (m > t && t > avg))) {
    out.textContent = "The target average must be between the market price and your current average.";
    return;
  }
  const need = (total * (avg - t)) / (t - m);
  out.innerHTML = `Buy <b>${money(Math.ceil(need), 0)}</b> more shares at ${money(m)} (about Rs ${money(Math.ceil(need) * m)}) to bring your average to ${money(t)}.`;
}
$("#add").onclick = () => addRow();
$("#tprice").addEventListener("input", target);
$("#target").addEventListener("input", target);
addRow(500, 120); addRow(500, 100);
calc();
