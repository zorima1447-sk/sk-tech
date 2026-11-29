import { $, $$, num, money } from "../common.js";

function calc() {
  const q = num("#qty"), buy = num("#buy"), sell = num("#sell");
  const c = num("#comm") / 100, s = num("#sst") / 100, g = num("#cgt") / 100;
  const buyValue = q * buy, sellValue = q * sell;
  const buyCharges = buyValue * c * (1 + s);
  const sellCharges = sellValue * c * (1 + s);
  const totalCost = buyValue + buyCharges;
  const netSell = sellValue - sellCharges;
  const gross = netSell - totalCost;
  const cgt = gross > 0 ? gross * g : 0;
  const net = gross - cgt;
  const breakEven = q > 0 ? totalCost / (q * (1 - c * (1 + s))) : 0;
  const pct = totalCost > 0 ? (net / totalCost) * 100 : 0;
  const cls = net >= 0 ? "pos" : "neg";
  $("#out").innerHTML = `
    <div class="big ${cls}">${net >= 0 ? "Profit" : "Loss"}: Rs ${money(Math.abs(net))} <small>(${pct.toFixed(2)}%)</small></div>
    <table>
      <tr><td>Buy value</td><td>${money(buyValue)}</td></tr>
      <tr><td>Commission + tax on buying</td><td>${money(buyCharges)}</td></tr>
      <tr><td>Total cost</td><td>${money(totalCost)}</td></tr>
      <tr><td>Sell value</td><td>${money(sellValue)}</td></tr>
      <tr><td>Commission + tax on selling</td><td>${money(sellCharges)}</td></tr>
      <tr><td>Profit before CGT</td><td>${money(gross)}</td></tr>
      <tr><td>Capital gains tax</td><td>${money(cgt)}</td></tr>
      <tr><td>Break-even sell price</td><td>${money(breakEven, 4)}</td></tr>
    </table>`;
}
$$("input").forEach((i) => i.addEventListener("input", calc));
calc();
