// Generates one SEO landing page per popular conversion (converters/<from>-to-<to>.html)
// plus the universal converter page. Run: node scripts/gen-converter-pages.mjs
import { writeFileSync } from "node:fs";

const N = { pdf: "PDF", word: "Word", excel: "Excel", ppt: "PowerPoint", txt: "TXT", csv: "CSV", json: "JSON", html: "HTML", jpg: "JPG", png: "PNG", md: "Markdown" };
const KIND = { pdf: "pdf", word: "docx", excel: "xlsx", ppt: "pptx", txt: "txt", csv: "csv", json: "json", html: "html", md: "md" };
const OUT = { pdf: "pdf", word: "docx", excel: "xlsx", ppt: "pptx", txt: "txt", csv: "csv", json: "json", html: "html", jpg: "jpg", png: "png", md: "md" };
const EXT = { pdf: ".pdf", word: ".docx", excel: ".xlsx", ppt: ".pptx", txt: ".txt", csv: ".csv", json: ".json", html: ".html", md: ".md" };

// [from, to, short description]
export const PAIRS = [
  ["word", "pdf", "Turn a Word document into a PDF that looks exactly like the original."],
  ["excel", "pdf", "Turn Excel sheets into a PDF with the same colours, borders and column widths."],
  ["pdf", "word", "Make a Word file that looks exactly like the PDF, or an editable one."],
  ["ppt", "pdf", "Turn PowerPoint slides into a PDF that keeps the slide design."],
  ["pdf", "ppt", "Turn every PDF page into a PowerPoint slide."],
  ["word", "txt", "Save the plain text of a Word document."],
  ["txt", "word", "Turn a text file into a Word document."],
  ["txt", "pdf", "Turn a text file into a PDF."],
  ["pdf", "txt", "Copy all the text out of a PDF."],
  ["word", "excel", "Move the tables of a Word document into Excel."],
  ["excel", "word", "Put Excel sheets into a Word document as tables."],
  ["ppt", "word", "Get the text of PowerPoint slides into Word."],
  ["word", "ppt", "Make slides from a Word document — a new slide at each heading."],
  ["excel", "csv", "Save an Excel sheet as a CSV file."],
  ["csv", "excel", "Open a CSV file as a proper Excel workbook."],
  ["excel", "json", "Turn spreadsheet rows into JSON data."],
  ["json", "excel", "Turn JSON data into an Excel sheet."],
  ["csv", "json", "Turn CSV rows into JSON."],
  ["json", "csv", "Turn JSON data into a CSV file."],
  ["html", "pdf", "Turn a saved web page (.html) into a PDF."],
  ["word", "html", "Turn a Word document into a web page."],
  ["word", "jpg", "Turn Word pages into JPG pictures."],
  ["ppt", "jpg", "Turn PowerPoint slides into JPG pictures."],
  ["excel", "ppt", "Put spreadsheet tables onto PowerPoint slides."],
  ["md", "word", "Turn a Markdown file into a Word document."],
];

const slug = (f, t) => `${f}-to-${t}`;
const body = (h1, lead, accept) => `<div class="card">
  <div class="drop" id="drop"><input type="file"><div class="ico">📂</div><b>Click to choose a file</b> or drag &amp; drop it here<div class="small muted">${accept} · Files stay on your device — nothing is uploaded.</div></div>
  <p id="info" style="margin:12px 0 0"></p>
  <div id="modebox" hidden>
    <div class="tabs" style="margin:10px 0 4px">
      <label class="pill"><input type="radio" name="mode" value="same" checked> 🎯 Same layout as original</label>
      <label class="pill"><input type="radio" name="mode" value="simple"> ✏️ Editable text</label>
    </div>
    <p class="small muted" id="mode-note"></p>
  </div>
  <div class="status" id="status"></div>
  <div class="actions" id="targets"></div>
</div>`;

function page(file, { title, desc, h1, lead, urdu, from = "", to = "", accept, extra = "" }) {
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
<main class="container"${to ? ` data-to="${to}"` : ""}${from ? ` data-from="${from}"` : ""}>
<div class="crumbs"><a href="/converters">Converters</a> › ${h1}</div>
<h1>${h1}</h1>
<p class="muted">${lead} <span class="urdu">${urdu}</span></p>
${body(h1, lead, accept)}
<!--#ad-->
${extra}
</main>
<!--#footer-->
<script type="module" src="/src/common.js"></script>
<script type="module" src="/src/tools/universal.js"></script>
</body>
</html>
`);
}

for (const [f, t, d] of PAIRS) {
  const h1 = `${N[f]} to ${N[t]}`;
  page(`converters/${slug(f, t)}.html`, {
    title: `${h1} Converter Online Free | SK Tech`,
    desc: `Convert ${N[f]} to ${N[t]} online for free. ${d} Private — your file never leaves your device.`,
    h1, lead: d, urdu: `${N[f]} فائل کو ${N[t]} میں تبدیل کریں`,
    from: KIND[f], to: OUT[t], accept: `${N[f]} (${EXT[f]})`,
    extra: `<div class="content"><h2>How to convert ${N[f]} to ${N[t]}</h2><ol><li>Choose your ${N[f]} file.</li><li>Press <b>→ ${N[t]}</b>.</li><li>The converted file downloads automatically.</li></ol><p>You can also convert the same file to other formats with the other buttons. Need something else? Try the <a href="/converters/any">Universal File Converter</a>.</p></div>`,
  });
}

page("converters/any.html", {
  title: "Universal File Converter – Word, Excel, PDF, PowerPoint, TXT, CSV | SK Tech",
  desc: "Convert any file to any format online for free: Word, Excel, PDF, PowerPoint, TXT, CSV, HTML, JSON, Markdown, JPG and PNG. No upload — runs in your browser.",
  h1: "Universal File Converter",
  lead: "Choose any document and convert it to any format: Word, Excel, PDF, PowerPoint, TXT, CSV, HTML, JSON, Markdown, JPG or PNG.",
  urdu: "کوئی بھی فائل کسی بھی فارمیٹ میں تبدیل کریں",
  accept: "PDF, Word, Excel, PowerPoint, TXT, CSV, HTML, JSON, Markdown, images",
  extra: `<div class="content"><h2>Supported files</h2>
<ul><li><b>Open:</b> PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), CSV, TXT, Markdown, HTML, JSON, JPG, PNG, WEBP, GIF.</li>
<li><b>Save as:</b> PDF, Word, Excel, PowerPoint, CSV, TXT, HTML, Markdown, JSON, JPG, PNG.</li></ul>
<p class="note">Old Office files (.doc, .xls, .ppt) must first be saved as .docx / .xlsx / .pptx. PowerPoint files are read as text, tables and pictures (animations and exact layout are not kept). PDF to Word/Excel works for PDFs with real text; scanned PDFs become pictures.</p></div>`,
});

// tiles for the converters index page
writeFileSync("partials/converter-tiles.html",
  `<a class="tile" href="/converters/any"><div class="ico">♾️</div><h3>Universal Converter</h3><p>Any document to any format.</p></a>\n` +
  PAIRS.map(([f, t, d]) => `<a class="tile" href="/converters/${slug(f, t)}"><div class="ico">🔁</div><h3>${N[f]} to ${N[t]}</h3><p>${d}</p></a>`).join("\n") + "\n");
console.log(`${PAIRS.length + 1} pages written`);
