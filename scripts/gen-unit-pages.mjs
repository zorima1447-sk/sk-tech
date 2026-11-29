// Generates units/<category>.html pages, the currency page and the units index.
// Run: node scripts/gen-unit-pages.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { UNITS } from "../src/convert/units.js";

mkdirSync("units", { recursive: true });
const URDU = {
  length: "لمبائی کی اکائیاں تبدیل کریں — میٹر، فٹ، انچ، گز", weight: "وزن — تولہ، سیر، من، کلو، پاؤنڈ",
  temperature: "درجہ حرارت — سیلسیس، فارن ہائیٹ", area: "زمین کا رقبہ — مرلہ، کنال، ایکڑ، مربع فٹ",
  volume: "حجم — لیٹر، گیلن", speed: "رفتار", time: "وقت", data: "ڈیٹا — ایم بی، جی بی", pressure: "دباؤ",
  energy: "توانائی — بجلی کے یونٹ", power: "طاقت — واٹ، ہارس پاور، اے سی ٹن", angle: "زاویہ",
};
const PRESET = { length: ["ft", "m"], weight: ["tola", "g"], temperature: ["c", "f"], area: ["marla", "ft2"], volume: ["l", "gal"],
  speed: ["kmh", "mph"], time: ["h", "min"], data: ["GB", "MB"], pressure: ["psi", "bar"], energy: ["kwh", "kj"], power: ["hp", "kw"], angle: ["deg", "rad"] };

function page(file, { title, desc, data, h1, lead, urdu, script, body }) {
  writeFileSync(file, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<!--#head-->
</head>
<body>
<!--#header-->
<main class="container"${data}>
<div class="crumbs"><a href="/units">Units &amp; Currency</a> › ${h1}</div>
<h1>${h1}</h1>
<p class="muted">${lead} <span class="urdu">${urdu}</span></p>
${body}
<!--#ad-->
</main>
<!--#footer-->
<script type="module" src="/src/common.js"></script>
<script type="module" src="${script}"></script>
</body>
</html>
`);
}

const converterCard = `<div class="card">
  <div class="row">
    <div><label for="val">Value</label><input id="val" inputmode="decimal" value="1"></div>
    <div><label for="from">From</label><select id="from"></select></div>
    <div style="display:flex;align-items:end"><button class="btn ghost" id="swap" type="button" style="width:100%;margin-top:8px">⇅ Swap</button></div>
    <div><label for="to">To</label><select id="to"></select></div>
  </div>
  <div class="result" id="out"></div>
</div>
<div class="card"><h2 style="margin-top:0">In every unit</h2><div class="result" style="margin-top:0"><table id="all"></table></div></div>`;

for (const [cat, c] of Object.entries(UNITS)) {
  const list = Object.values(c.units).map((u) => u[0].replace(/ \(.*\)$/, "")).slice(0, 8).join(", ");
  page(`units/${cat}.html`, {
    title: `${c.title} Converter – ${list.split(", ").slice(0, 4).join(", ")} | SK Tech`,
    desc: `Free ${c.title.toLowerCase()} converter: ${list} and more. Instant results and a full conversion table.`,
    data: ` data-cat="${cat}" data-from="${PRESET[cat][0]}" data-to="${PRESET[cat][1]}"`,
    h1: `${c.title} Converter`, lead: `Convert between ${list} and more.`, urdu: URDU[cat],
    script: "/src/tools/units.js", body: converterCard,
  });
}

page("units/currency.html", {
  title: "Currency Converter – Today's Rate USD to PKR, SAR, AED, GBP | SK Tech",
  desc: "Free currency converter with today's exchange rates: US dollar, Saudi riyal, UAE dirham, pound, euro to Pakistani rupee and 150+ currencies.",
  data: "", h1: "Currency Converter", lead: "Today's exchange rates for 150+ currencies.", urdu: "آج کے ریٹ — ڈالر، ریال، درہم، پاؤنڈ سے روپیہ",
  script: "/src/tools/currency.js",
  body: `<div class="card">
  <div class="row">
    <div><label for="amt">Amount</label><input id="amt" inputmode="decimal" value="1"></div>
    <div><label for="from">From</label><select id="from"><option>Loading…</option></select></div>
    <div style="display:flex;align-items:end"><button class="btn ghost" id="swap" type="button" style="width:100%;margin-top:8px">⇅ Swap</button></div>
    <div><label for="to">To</label><select id="to"><option>Loading…</option></select></div>
  </div>
  <label class="check" style="margin-top:14px"><input type="checkbox" id="use-mine"> Use my own (local) rate <span class="urdu" style="display:inline">— اپنا مقامی ریٹ</span></label>
  <div id="mine-box" hidden><label for="myrate" id="myrate-label">1 USD = ? PKR</label><input id="myrate" inputmode="decimal" placeholder="e.g. 285.50"></div>
  <div class="result" id="out">Loading today's rates…</div>
  <p class="small muted" id="src">Loading today's rates…</p>
</div>
<div class="card"><h2 style="margin-top:0">Popular currencies</h2><div class="result" style="margin-top:0"><table id="table"></table></div></div>`,
});

writeFileSync("units/index.html", `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Unit &amp; Currency Converter – Length, Weight, Tola, Marla, Temperature | SK Tech</title>
<meta name="description" content="Free unit converters: length, weight (tola, seer, maund), area (marla, kanal, acre), temperature, volume, speed, data, energy, plus a currency converter with today's rates.">
<!--#head-->
</head>
<body>
<!--#header-->
<main class="container">
<h1>Units &amp; Currency</h1>
<p class="muted">Convert any measurement, and money at today's rate. <span class="urdu">ہر قسم کی پیمائش اور کرنسی آج کے ریٹ پر</span></p>
<div class="grid">
  <a class="tile" href="/units/currency"><div class="ico">💱</div><h3>Currency Converter</h3><p>Today's rates or your own local rate: USD, SAR, AED, GBP to PKR.</p></a>
  <a class="tile" href="/units/oil-barrel"><div class="ico">🛢️</div><h3>Oil Barrel Converter</h3><p>Barrels to litres and gallons, $/barrel to Rs/litre.</p></a>
  <a class="tile" href="/calculators/gold-silver"><div class="ico">🥇</div><h3>Gold, Silver &amp; Copper</h3><p>Tola, masha, ratti, karat and making charges.</p></a>
${Object.entries(UNITS).map(([cat, c]) => `  <a class="tile" href="/units/${cat}"><div class="ico">${c.icon}</div><h3>${c.title}</h3><p>${Object.values(c.units).map((u) => u[0].replace(/ \(.*\)$/, "")).slice(0, 5).join(", ")}…</p></a>`).join("\n")}
</div>
<!--#ad-->
</main>
<!--#footer-->
<script type="module" src="/src/common.js"></script>
</body>
</html>
`);
console.log(`${Object.keys(UNITS).length + 2} unit pages written`);
