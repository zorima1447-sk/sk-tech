import { $, $$, num, money } from "../common.js";
const f = (n) => money(n, Number.isInteger(n) ? 0 : 2);
function calc() {
  $("#r1").innerHTML = `<span class="big">${f((num("#a1") / 100) * num("#a2"))}</span>`;
  const b2 = num("#b2");
  $("#r2").innerHTML = `<span class="big">${b2 ? f((num("#b1") / b2) * 100) : 0}%</span>`;
  const c1 = num("#c1"), ch = c1 ? ((num("#c2") - c1) / Math.abs(c1)) * 100 : 0;
  $("#r3").innerHTML = `<span class="big ${ch >= 0 ? "pos" : "neg"}">${ch >= 0 ? "▲ +" : "▼ "}${f(ch)}%</span>`;
  const d1 = num("#d1"), save = (d1 * num("#d2")) / 100;
  $("#r4").innerHTML = `<span class="big">${f(d1 - save)}</span> <span class="muted">(you save ${f(save)})</span>`;
}
$$("input").forEach((i) => i.addEventListener("input", calc));
calc();
