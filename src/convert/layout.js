// "Same layout" conversions: draw Word / Excel / PowerPoint files exactly as they look,
// then turn the drawn pages into PDF pages, pictures or Word pages.

/** An off-screen box the renderers can draw into (must be in the page to be measured). */
function stage(width) {
  const el = document.createElement("div");
  el.style.cssText = `position:fixed;left:-20000px;top:0;width:${width ? width + "px" : "auto"};background:#fff;z-index:-1;`;
  document.body.append(el);
  return el;
}

async function snap(el, scale = 2) {
  const { toCanvas } = await import("html-to-image");
  // html-to-image can miss images the first time; one warm-up pass fixes it
  try { await toCanvas(el, { pixelRatio: 0.1, backgroundColor: "#fff", skipFonts: false }); } catch { /* ignore */ }
  return toCanvas(el, { pixelRatio: scale, backgroundColor: "#fff", cacheBust: false });
}

/** Word: one picture per page, with the page size in points. */
export async function renderDocxPages(file, onProgress = () => {}) {
  const { renderAsync } = await import("docx-preview");
  const box = stage();
  try {
    onProgress("Laying out the document…");
    await renderAsync(await file.arrayBuffer(), box, box, {
      className: "docx", inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: false,
      renderHeaders: true, renderFooters: true, renderFootnotes: true, renderEndnotes: true,
      useBase64URL: true, experimental: true,
    });
    if (document.fonts?.ready) await document.fonts.ready;
    const pages = [...box.querySelectorAll("section.docx")];
    if (!pages.length) throw new Error("This Word file has no pages to show.");
    const out = [];
    for (const [i, p] of pages.entries()) {
      onProgress(`Drawing page ${i + 1} of ${pages.length}…`);
      p.style.margin = "0"; p.style.boxShadow = "none";
      out.push({ canvas: await snap(p), wPt: p.offsetWidth * 0.75, hPt: p.offsetHeight * 0.75 });
    }
    return out;
  } finally { box.remove(); }
}

/** Some apps list parts in [Content_Types].xml that are not in the file; the renderer
 *  then gives up on every slide. Drop those entries first. */
async function cleanPptx(file) {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const ct = zip.file("[Content_Types].xml");
  if (!ct) return file.arrayBuffer();
  const xml = await ct.async("text");
  const fixed = xml.replace(/<Override [^>]*PartName="\/([^"]+)"[^>]*\/>/g, (m, part) => (zip.file(part) ? m : ""));
  if (fixed === xml) return file.arrayBuffer();
  zip.file("[Content_Types].xml", fixed);
  return zip.generateAsync({ type: "arraybuffer" });
}

/** PowerPoint: one picture per slide. */
export async function renderPptxSlides(file, onProgress = () => {}) {
  const { init } = await import("pptx-preview");
  const W = 1280, H = 720;
  const box = stage(W);
  try {
    onProgress("Laying out the slides…");
    const viewer = init(box, { width: W, height: H, mode: "list" });
    await viewer.preview(await cleanPptx(file));
    await new Promise((r) => setTimeout(r, 300)); // let charts / images finish drawing
    const slides = [...box.querySelectorAll(".pptx-preview-slide-wrapper")];
    if (!slides.length) throw new Error("This presentation could not be drawn.");
    const out = [];
    for (const [i, s] of slides.entries()) {
      onProgress(`Drawing slide ${i + 1} of ${slides.length}…`);
      s.style.margin = "0";
      out.push({ canvas: await snap(s), wPt: s.offsetWidth * 0.75, hPt: s.offsetHeight * 0.75 });
    }
    try { viewer.destroy(); } catch { /* ignore */ }
    return out;
  } finally { box.remove(); }
}

// ---------- Excel: draw each sheet as a styled table ----------
const THEME = ["FFFFFF", "000000", "E7E6E6", "44546A", "4472C4", "ED7D31", "A5A5A5", "FFC000", "5B9BD5", "70AD47"];
function color(c, fallback = "") {
  if (!c) return fallback;
  let hex = c.argb ? c.argb.slice(-6) : c.theme !== undefined ? THEME[c.theme] : c.indexed === 64 ? "" : "";
  if (!hex) return fallback;
  if (c.tint) {
    const t = c.tint, n = parseInt(hex, 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t));
    hex = ch.map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  return "#" + hex;
}
const BORDER = { thin: "1px solid", hair: "1px solid", dotted: "1px dotted", dashed: "1px dashed", medium: "2px solid", mediumDashed: "2px dashed", thick: "3px solid", double: "3px double" };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

function cellValue(cell) {
  let v = cell.value;
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) v = v.result;
    else if ("richText" in v) return v.richText.map((r) => r.text).join("");
    else if ("text" in v) return String(v.text);
    else if ("error" in v) return v.error;
  }
  if (v == null) return "";
  if (v instanceof Date) return v.toLocaleDateString();
  if (typeof v === "number") {
    const f = cell.numFmt || "";
    if (f.includes("%")) return (v * 100).toFixed((f.split(".")[1] || "").replace(/[^0]/g, "").length) + "%";
    const dec = (f.match(/\.(0+)/) || [, ""])[1].length;
    if (f.includes("#,##") || f.includes(",")) return v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    if (dec) return v.toFixed(dec);
    return String(Math.round(v * 1e10) / 1e10);
  }
  return String(v);
}

function sheetHtml(ws) {
  const rows = ws.actualRowCount ? ws.rowCount : 0, cols = ws.columnCount;
  if (!rows || !cols) return null;
  const covered = new Set(), span = {};
  for (const m of ws.model.merges || []) {
    const [a, b] = m.split(":").map((r) => ws.getCell(r));
    span[`${a.row},${a.col}`] = [b.row - a.row + 1, b.col - a.col + 1];
    for (let r = a.row; r <= b.row; r++) for (let c = a.col; c <= b.col; c++) if (r !== a.row || c !== a.col) covered.add(`${r},${c}`);
  }
  let html = `<table style="border-collapse:collapse;table-layout:fixed;font-family:Calibri,Arial,sans-serif;font-size:11pt;background:#fff"><colgroup>`;
  for (let c = 1; c <= cols; c++) html += `<col style="width:${Math.round((ws.getColumn(c).width || 8.43) * 7 + 5)}px">`;
  html += "</colgroup>";
  for (let r = 1; r <= rows; r++) {
    const row = ws.getRow(r);
    if (row.hidden) continue;
    html += `<tr style="height:${Math.round((row.height || 15) * 4 / 3)}px">`;
    for (let c = 1; c <= cols; c++) {
      if (covered.has(`${r},${c}`)) continue;
      const cell = ws.getCell(r, c), st = cell.style || {}, f = st.font || {}, al = st.alignment || {}, b = st.border || {};
      const [rs, cs] = span[`${r},${c}`] || [1, 1];
      const text = cellValue(cell);
      const isNum = typeof (cell.value?.result ?? cell.value) === "number";
      const css = [
        "padding:1px 4px", "overflow:hidden", al.wrapText ? "white-space:pre-wrap" : "white-space:nowrap",
        `text-align:${al.horizontal && al.horizontal !== "general" ? al.horizontal.replace("centerContinuous", "center") : isNum ? "right" : "left"}`,
        `vertical-align:${al.vertical === "middle" ? "middle" : al.vertical === "top" ? "top" : "bottom"}`,
        f.bold ? "font-weight:bold" : "", f.italic ? "font-style:italic" : "", f.underline ? "text-decoration:underline" : "",
        f.size ? `font-size:${f.size}pt` : "", f.name ? `font-family:'${f.name}',Calibri,Arial,sans-serif` : "",
        `color:${color(f.color, "#000")}`,
        st.fill?.type === "pattern" && st.fill.pattern === "solid" ? `background:${color(st.fill.fgColor, "#fff")}` : "",
        ...["top", "right", "bottom", "left"].map((s) => b[s]?.style ? `border-${s}:${BORDER[b[s].style] || "1px solid"} ${color(b[s].color, "#000")}` : ""),
      ].filter(Boolean).join(";");
      html += `<td${rs > 1 ? ` rowspan="${rs}"` : ""}${cs > 1 ? ` colspan="${cs}"` : ""} style="${css}">${esc(text)}</td>`;
    }
    html += "</tr>";
  }
  return html + "</table>";
}

/** Excel: one picture per visible sheet (cut into pages later). */
export async function renderXlsxSheets(file, onProgress = () => {}) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const out = [];
  for (const ws of wb.worksheets.filter((w) => w.state !== "hidden")) {
    const html = sheetHtml(ws);
    if (!html) continue;
    onProgress(`Drawing sheet “${ws.name}”…`);
    const box = stage();
    try {
      box.innerHTML = `<div style="padding:0;display:inline-block">${html}</div>`;
      const t = box.firstElementChild;
      out.push({ canvas: await snap(t), wPt: t.offsetWidth * 0.75, hPt: t.offsetHeight * 0.75, sheet: true });
    } finally { box.remove(); }
  }
  if (!out.length) throw new Error("The spreadsheet is empty.");
  return out;
}

// ---------- outputs ----------
/** Pictures -> PDF. Pages keep their size; sheets are fitted to A4 width and split into pages. */
export async function picturesToPdf(pics) {
  const { jsPDF } = await import("jspdf");
  let pdf = null;
  const add = (w, h) => { const o = w > h ? "l" : "p"; if (!pdf) pdf = new jsPDF({ unit: "pt", format: [w, h], orientation: o }); else pdf.addPage([w, h], o); };
  for (const p of pics) {
    const c = p.canvas;
    if (!p.sheet) {
      add(p.wPt, p.hPt);
      pdf.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, p.wPt, p.hPt);
      continue;
    }
    // spreadsheet: A4, landscape when wide, 30 pt margins, scaled to fit the width
    const land = p.wPt > 540;
    const [PW, PH] = land ? [841.89, 595.28] : [595.28, 841.89], M = 30;
    const scale = Math.min(1, (PW - 2 * M) / p.wPt);
    const pxPerPt = c.width / p.wPt, sliceH = Math.floor(((PH - 2 * M) / scale) * pxPerPt);
    for (let y = 0; y < c.height; y += sliceH) {
      const h = Math.min(sliceH, c.height - y);
      const part = Object.assign(document.createElement("canvas"), { width: c.width, height: h });
      part.getContext("2d").drawImage(c, 0, y, c.width, h, 0, 0, c.width, h);
      add(PW, PH);
      pdf.addImage(part.toDataURL("image/png"), "PNG", M, M, p.wPt * scale, (h / pxPerPt) * scale);
    }
  }
  return pdf.output("blob");
}

/** Pictures -> image files. */
export async function picturesToImages(pics, type, name) {
  const ext = type === "image/png" ? "png" : "jpg";
  const files = await Promise.all(pics.map(async (p, i) => ({
    name: `${name}-${pics.length > 1 ? String(i + 1).padStart(3, "0") : "1"}.${ext}`,
    blob: await new Promise((r) => {
      const c = p.canvas;
      if (ext === "jpg") { const x = c.getContext("2d"); x.globalCompositeOperation = "destination-over"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
      c.toBlob(r, type, 0.92);
    }),
  })));
  return files.length === 1 ? files[0].blob : { files };
}

/** Pictures (e.g. PDF pages) -> Word document with one full page per picture. */
export async function picturesToDocx(pics) {
  const D = await import("docx");
  const sections = pics.map((p) => {
    const bytes = Uint8Array.from(atob(p.canvas.toDataURL("image/jpeg", 0.9).split(",")[1]), (ch) => ch.charCodeAt(0));
    const twip = (pt) => Math.round(pt * 20);
    return {
      properties: { page: { size: { width: twip(p.wPt), height: twip(p.hPt), orientation: p.wPt > p.hPt ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT }, margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 } } },
      children: [new D.Paragraph({ spacing: { before: 0, after: 0, line: 240 }, children: [new D.ImageRun({ data: bytes, type: "jpg", transformation: { width: Math.round(p.wPt * 4 / 3) - 1, height: Math.round(p.hPt * 4 / 3) - 2 } })] })],
    };
  });
  return D.Packer.toBlob(new D.Document({ creator: "SK Tech", sections }));
}

/** PDF pages -> pictures with their real size. */
export async function renderPdfPages(pdf, onProgress = () => {}) {
  const { renderPage } = await import("../pdfjs.js");
  const out = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    onProgress(`Drawing page ${n} of ${pdf.numPages}…`);
    const page = await pdf.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    out.push({ canvas: await renderPage(page, 2), wPt: vp.width, hPt: vp.height });
  }
  return out;
}
