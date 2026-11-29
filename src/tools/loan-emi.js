import { $, $$, num, money } from "../common.js";
function calc() {
  const p = num("#p"), n = Math.round(num("#n")), r = num("#r") / 1200;
  if (!p || !n) { $("#out").textContent = "Enter the loan amount and duration."; $("#sched").innerHTML = ""; return; }
  const emi = r ? (p * r * (1 + r) ** n) / ((1 + r) ** n - 1) : p / n;
  const total = emi * n;
  $("#out").innerHTML = `<div class="big">Monthly instalment: Rs ${money(emi)}</div>
    <table><tr><td>Total interest / markup</td><td>${money(total - p)}</td></tr><tr><td>Total payment</td><td>${money(total)}</td></tr></table>`;
  let bal = p, rows = "";
  for (let m = 1; m <= Math.min(n, 600); m++) {
    const int = bal * r, prin = emi - int;
    bal = Math.max(0, bal - prin);
    rows += `<tr><td>${m}</td><td>${money(emi)}</td><td>${money(prin)}</td><td>${money(int)}</td><td>${money(bal)}</td></tr>`;
  }
  $("#sched").innerHTML = `<table style="width:100%;font-size:14px;border-collapse:collapse"><thead><tr><th>Month</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table>`;
}
$$("input").forEach((i) => i.addEventListener("input", calc));
calc();
