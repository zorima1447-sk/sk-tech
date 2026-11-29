// Readers: turn any supported file into one simple document model.
//
// doc = {
//   name, kind,                      // file base name, detected input kind
//   blocks: [                         // the document content, in order
//     { t: "h", level, text } | { t: "p", text, bold } | { t: "li", items, ordered }
//     | { t: "table", rows } | { t: "img", src, w, h } | { t: "br" }   // br = page / slide break
//   ],
//   sheets: [{ name, rows }] | null,  // tabular view (spreadsheets, CSV, PDF tables)
//   pdf: pdf.js document | null,      // original PDF, for page images
// }
import { baseName } from "../common.js";

export const KINDS = {
  pdf: ["pdf"], docx: ["docx"], xlsx: ["xlsx", "xlsm"], csv: ["csv", "tsv"], pptx: ["pptx"],
  txt: ["txt", "text", "log"], md: ["md", "markdown"], html: ["html", "htm"], json: ["json"],
  image: ["jpg", "jpeg", "png", "webp", "gif", "bmp"],
};
export const LABEL = {
  pdf: "PDF", docx: "Word", xlsx: "Excel", csv: "CSV", pptx: "PowerPoint", txt: "Text",
  md: "Markdown", html: "HTML", json: "JSON", image: "Image",
};
export const ACCEPT = Object.values(KINDS).flat().map((e) => "." + e).join(",");

export function detectKind(file) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  for (const [k, exts] of Object.entries(KINDS)) if (exts.includes(ext)) return k;
  if (file.type.startsWith("image/")) return "image";
  if (["doc", "xls", "ppt", "rtf", "odt", "ods", "odp"].includes(ext)) {
    throw new Error(`Old .${ext} files are not supported. Open the file and use “Save As” to save it as .docx / .xlsx / .pptx first.`);
  }
  throw new Error(`.${ext || "?"} files are not supported yet.`);
}

export async function readFile(file, onProgress = () => {}) {
  const kind = detectKind(file);
  const doc = { name: baseName(file.name), kind, blocks: [], sheets: null, pdf: null, file };
  await READERS[kind](file, doc, onProgress);
  if (!doc.sheets) doc.sheets = sheetsFromBlocks(doc.blocks);
  return doc;
}

const READERS = {
  async pdf(file, doc, onProgress) {
    const { openPdf } = await import("../pdfjs.js");
    const { pageToRows } = await import("./pdftext.js");
    const pdf = await openPdf(file);
    doc.pdf = pdf;
    doc.sheets = [];
    let anyText = false;
    for (let n = 1; n <= pdf.numPages; n++) {
      onProgress(`Reading page ${n} of ${pdf.numPages}…`);
      const rows = pageToRows((await (await pdf.getPage(n)).getTextContent()).items);
      if (rows.length) anyText = true;
      if (n > 1) doc.blocks.push({ t: "br" });
      let table = null;
      for (const r of rows) {
        const cells = Array.from(r, (c) => c ?? "");
        if (cells.filter(Boolean).length >= 2) {
          if (!table) { table = { t: "table", rows: [] }; doc.blocks.push(table); }
          table.rows.push(cells);
        } else {
          table = null;
          doc.blocks.push({ t: "p", text: cells.filter(Boolean).join(" ") });
        }
      }
      doc.sheets.push({ name: `Page ${n}`, rows: rows.map((r) => Array.from(r, (c) => c ?? "")) });
    }
    doc.scanned = !anyText;
  },

  async docx(file, doc) {
    const mammoth = (await import("mammoth/mammoth.browser.js")).default;
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    doc.blocks = await htmlToBlocks(value);
  },

  async html(file, doc) {
    doc.blocks = await htmlToBlocks(await file.text());
  },

  async xlsx(file, doc) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    doc.sheets = wb.worksheets.filter((ws) => ws.state !== "hidden").map((ws) => ({ name: ws.name, rows: sheetRows(ws) }))
      .filter((s) => s.rows.length); // skip empty sheets
    if (!doc.sheets.length) doc.sheets = [{ name: "Sheet1", rows: [] }];
    doc.sheets.forEach((s, i) => {
      if (i) doc.blocks.push({ t: "br" });
      doc.blocks.push({ t: "h", level: 2, text: s.name });
      if (s.rows.length) doc.blocks.push({ t: "table", rows: s.rows });
    });
  },

  async csv(file, doc) {
    const text = (await file.text()).replace(/^﻿/, "");
    const rows = parseCsv(text, /\.tsv$/i.test(file.name) ? "\t" : undefined);
    doc.sheets = [{ name: doc.name.slice(0, 31) || "Sheet1", rows }];
    doc.blocks = [{ t: "table", rows }];
  },

  async json(file, doc) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { throw new Error("This JSON file is not valid: " + e.message); }
    const rows = jsonToRows(data);
    if (rows) { doc.sheets = [{ name: "Data", rows }]; doc.blocks = [{ t: "table", rows }]; }
    else doc.blocks = JSON.stringify(data, null, 2).split("\n").map((text) => ({ t: "p", text }));
  },

  async txt(file, doc) {
    doc.blocks = (await file.text()).replace(/\r/g, "").split("\n").map((text) => ({ t: "p", text }));
  },

  async md(file, doc) {
    doc.blocks = markdownToBlocks(await file.text());
  },

  async image(file, doc) {
    const src = await fileToDataUrl(file);
    doc.blocks = [await imageBlock(src)];
  },

  async pptx(file, doc, onProgress) {
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xml = async (p) => new DOMParser().parseFromString(await zip.file(p).async("text"), "application/xml");
    const pres = await xml("ppt/presentation.xml");
    const presRels = await xml("ppt/_rels/presentation.xml.rels");
    const relTarget = (rels, id) => [...rels.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === id)?.getAttribute("Target");
    const slideIds = [...pres.getElementsByTagName("p:sldId")].map((s) => s.getAttribute("r:id"));
    for (const [i, rid] of slideIds.entries()) {
      onProgress(`Reading slide ${i + 1} of ${slideIds.length}…`);
      const path = "ppt/" + relTarget(presRels, rid).replace(/^\/?ppt\//, "");
      const slide = await xml(path);
      const relsPath = path.replace(/slides\/(slide\d+\.xml)$/, "slides/_rels/$1.rels");
      const rels = zip.file(relsPath) ? await xml(relsPath) : null;
      if (i) doc.blocks.push({ t: "br" });
      let titled = false;
      for (const sp of slide.getElementsByTagName("p:sp")) {
        const ph = sp.getElementsByTagName("p:ph")[0];
        const isTitle = ph && /title/i.test(ph.getAttribute("type") || "");
        const paras = [...sp.getElementsByTagName("a:p")]
          .map((p) => [...p.getElementsByTagName("a:t")].map((t) => t.textContent).join(""))
          .filter((s) => s.trim());
        if (!paras.length) continue;
        if (isTitle && !titled) { doc.blocks.push({ t: "h", level: 1, text: paras.join(" ") }); titled = true; }
        else if (paras.length > 1) doc.blocks.push({ t: "li", items: paras, ordered: false });
        else doc.blocks.push({ t: "p", text: paras[0] });
      }
      for (const tbl of slide.getElementsByTagName("a:tbl")) {
        const rows = [...tbl.getElementsByTagName("a:tr")].map((tr) =>
          [...tr.getElementsByTagName("a:tc")].map((tc) => [...tc.getElementsByTagName("a:t")].map((t) => t.textContent).join(" ")));
        if (rows.length) doc.blocks.push({ t: "table", rows });
      }
      if (rels) {
        for (const blip of slide.getElementsByTagName("a:blip")) {
          const target = relTarget(rels, blip.getAttribute("r:embed"));
          if (!target) continue;
          const media = "ppt/" + target.replace(/^\.\.\//, "");
          const f = zip.file(media);
          if (!f || !/\.(png|jpe?g|gif|bmp|webp)$/i.test(media)) continue;
          const ext = media.split(".").pop().toLowerCase().replace("jpg", "jpeg");
          const src = `data:image/${ext};base64,` + (await f.async("base64"));
          try { doc.blocks.push(await imageBlock(src)); } catch { /* skip unreadable image */ }
        }
      }
    }
  },
};

// ---------- helpers ----------
export function parseCsv(text, sep) {
  const first = text.split("\n")[0];
  sep ??= (first.match(/\t/g) || []).length > Math.max((first.match(/,/g) || []).length, (first.match(/;/g) || []).length) ? "\t"
    : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows;
}

function cellText(cell) {
  const v = cell.value;
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v) return v.result == null ? "" : v.result instanceof Date ? v.result.toISOString().slice(0, 10) : String(v.result);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("error" in v) return String(v.error);
  }
  return String(v);
}

function sheetRows(ws) {
  const rows = [];
  let maxCol = 0;
  ws.eachRow({ includeEmpty: true }, (row, n) => {
    const r = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => { r[col - 1] = cellText(cell); });
    rows[n - 1] = r;
    maxCol = Math.max(maxCol, r.length);
  });
  const out = Array.from(rows, (r) => Array.from({ length: maxCol }, (_, i) => (r && r[i]) ?? ""));
  while (out.length && out[out.length - 1].every((c) => !c)) out.pop();
  return out;
}

function jsonToRows(data) {
  if (Array.isArray(data) && data.length && data.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
    const keys = [...new Set(data.flatMap(Object.keys))];
    return [keys, ...data.map((o) => keys.map((k) => fmtJson(o[k])))];
  }
  if (Array.isArray(data) && data.every(Array.isArray)) return data.map((r) => r.map(fmtJson));
  if (data && typeof data === "object" && !Array.isArray(data)) return [["Key", "Value"], ...Object.entries(data).map(([k, v]) => [k, fmtJson(v)])];
  return null;
}
const fmtJson = (v) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** One "Content" sheet in reading order: text in column A, tables keep their columns. */
function sheetsFromBlocks(blocks) {
  const rows = [];
  for (const b of blocks) {
    if (b.t === "h" || b.t === "p") { if (b.text.trim()) rows.push([b.text]); }
    else if (b.t === "li") b.items.forEach((it, i) => rows.push([(b.ordered ? `${i + 1}. ` : "• ") + it]));
    else if (b.t === "table") { b.rows.forEach((r) => rows.push([...r])); rows.push([]); }
    else if (b.t === "br" && rows.length && rows[rows.length - 1].length) rows.push([]);
  }
  while (rows.length && !rows[rows.length - 1].length) rows.pop();
  return [{ name: "Content", rows }];
}

/** Plain text lines of the document (tables as tab-separated, null = break). */
export function blocksToLines(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.t === "h" || b.t === "p") out.push(b.text);
    else if (b.t === "li") b.items.forEach((it, i) => out.push((b.ordered ? `${i + 1}. ` : "• ") + it));
    else if (b.t === "table") b.rows.forEach((r) => out.push(r.join("\t")));
    else if (b.t === "br") out.push(null);
  }
  return out;
}

export async function htmlToBlocks(html) {
  const dom = new DOMParser().parseFromString(html, "text/html");
  const blocks = [];
  const text = (el) => el.textContent.replace(/\s+/g, " ").trim();
  async function walk(node) {
    for (const el of node.children) {
      const tag = el.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) { const t = text(el); if (t) blocks.push({ t: "h", level: +tag[1], text: t }); }
      else if (tag === "p" || tag === "blockquote" || tag === "pre") {
        for (const img of el.querySelectorAll("img")) await pushImg(img);
        const t = tag === "pre" ? el.textContent : text(el);
        if (t.trim()) {
          const bold = el.children.length === 1 && /^(strong|b)$/i.test(el.children[0].tagName) && text(el.children[0]) === t;
          if (tag === "pre") t.split("\n").forEach((line) => blocks.push({ t: "p", text: line }));
          else blocks.push({ t: "p", text: t, bold });
        }
      } else if (tag === "ul" || tag === "ol") {
        const items = [...el.children].filter((c) => c.tagName === "LI").map(text).filter(Boolean);
        if (items.length) blocks.push({ t: "li", items, ordered: tag === "ol" });
      } else if (tag === "table") {
        const rows = [...el.querySelectorAll("tr")].map((tr) => [...tr.children].map(text));
        if (rows.length) blocks.push({ t: "table", rows });
      } else if (tag === "img") await pushImg(el);
      else if (tag === "hr") blocks.push({ t: "br" });
      else if (["script", "style", "head", "noscript", "template"].includes(tag)) continue;
      else if (el.children.length) await walk(el);
      else { const t = text(el); if (t) blocks.push({ t: "p", text: t }); }
    }
  }
  async function pushImg(img) {
    const src = img.getAttribute("src") || "";
    if (!src.startsWith("data:image/")) return; // only embedded images (nothing is fetched)
    try { blocks.push(await imageBlock(src)); } catch { /* ignore broken images */ }
  }
  await walk(dom.body);
  return blocks;
}

export function markdownToBlocks(md) {
  const blocks = [];
  const lines = md.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m;
    const clean = (s) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").replace(/`(.+?)`/g, "$1").replace(/\[(.+?)\]\(.+?\)/g, "$1");
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) blocks.push({ t: "h", level: m[1].length, text: clean(m[2]) });
    else if (/^\s*([-*+]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l), items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) items.push(clean(lines[i++].replace(/^\s*([-*+]|\d+\.)\s+/, "")));
      i--; blocks.push({ t: "li", items, ordered });
    } else if (/^\s*\|.*\|\s*$/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i].trim().slice(1, -1).split("|").map((c) => clean(c.trim())));
        i++;
      }
      i--; blocks.push({ t: "table", rows });
    } else if (/^\s*(---+|\*\*\*+)\s*$/.test(l)) blocks.push({ t: "br" });
    else blocks.push({ t: "p", text: clean(l) });
  }
  return blocks;
}

export function fileToDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result); r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

/** Normalise any image to PNG or JPEG (so every writer can use it) and measure it. */
export async function imageBlock(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight;
  if (/^data:image\/(png|jpeg|jpg);/.test(src)) return { t: "img", src: src.replace("image/jpg;", "image/jpeg;"), w, h };
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  c.getContext("2d").drawImage(img, 0, 0);
  return { t: "img", src: c.toDataURL("image/png"), w, h };
}
