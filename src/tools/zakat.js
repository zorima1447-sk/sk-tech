import { $, $$, num, money } from "../common.js";
function calc() {
  const gp = num("#gp"), sp = num("#sp");
  const assets = num("#cash") + num("#gold") * gp + num("#silver") * sp + num("#biz") + num("#inv") + num("#lent");
  const net = assets - num("#debt");
  const basis = $("#nis").value;
  const nisab = basis === "gold" ? 7.5 * gp : 52.5 * sp;
  if (!nisab) {
    $("#out").innerHTML = `Enter today's <b>${basis}</b> price per tola to check the nisab.`;
    return;
  }
  const due = net >= nisab ? net * 0.025 : 0;
  $("#out").innerHTML = `
    <div class="big">${due ? "Zakat due: Rs " + money(due) : "No zakat due"}</div>
    <table>
      <tr><td>Total zakatable assets</td><td>${money(assets)}</td></tr>
      <tr><td>After deducting debts</td><td>${money(net)}</td></tr>
      <tr><td>Nisab (${basis === "gold" ? "7.5 tola gold" : "52.5 tola silver"})</td><td>${money(nisab)}</td></tr>
      <tr><td>Above nisab?</td><td>${net >= nisab ? "Yes" : "No"}</td></tr>
    </table>`;
}
$$("input, select").forEach((i) => i.addEventListener("input", calc));
calc();
