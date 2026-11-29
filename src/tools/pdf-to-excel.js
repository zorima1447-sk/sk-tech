import ExcelJS from "exceljs";
import { $, fileDrop, downloadBlob, baseName, setStatus } from "../common.js";
import { openPdf } from "../pdfjs.js";

let file = null;
const status = $("#status"), go = $("#go");
fileDrop($("#drop"), {
  accept: "application/pdf,.pdf",
  onFiles: ([f]) => { file = f; go.disabled = false; setStatus(status, `Selected: ${f.name}`); },
});

/** Group the text pieces of one page into rows (by height) and columns (by gaps). */
export function pageToRows(items) {
  const pieces = items
    .filter((it) => it.str && it.str.trim())
    .map((it) => ({ text: it.str.trim(), x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 10 }));
  pieces.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const p of pieces) {
    const row = rows.find((r) => Math.abs(r.y - p.y) <= Math.max(2, p.h * 0.45));
    if (row) row.items.push(p); else rows.push({ y: p.y, items: [p] });
  }
  rows.sort((a, b) => b.y - a.y);
  // column starts: cluster the x positions of all pieces
  const xs = pieces.map((p) => p.x).sort((a, b) => a - b);
  const cols = [];
  for (const x of xs) if (!cols.length || x - cols[cols.length - 1] > 12) cols.push(x);
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x);
    const cells = [];
    let lastEnd = -Infinity, lastCol = -1;
    for (const p of r.items) {
      let col = 0;
      for (let i = 0; i < cols.length; i++) if (p.x >= cols[i] - 3) col = i;
      // pieces that touch the previous one belong to the same cell (split words)
      if (lastCol >= 0 && p.x - lastEnd < 4) col = lastCol;
      if (col <= lastCol && col !== lastCol) col = lastCol + 1;
      cells[col] = cells[col] ? cells[col] + (p.x - lastEnd < 4 ? "" : " ") + p.text : p.text;
      lastEnd = p.x + p.w; lastCol = col;
    }
    return cells;
  });
}

function toValue(s) {
  if (s == null) return null;
  const t = s.replace(/,/g, "");
  return /^-?\d+(\.\d+)?$/.test(t) && t.length < 16 ? Number(t) : s;
}

go.onclick = async () => {
  go.disabled = true;
  try {
    const pdf = await openPdf(file);
    const wb = new ExcelJS.Workbook();
    const one = $("#mode").value === "one";
    let sheet = one ? wb.addWorksheet("PDF") : null;
    let textFound = false;
    for (let n = 1; n <= pdf.numPages; n++) {
      setStatus(status, `Reading page ${n} of ${pdf.numPages}…`);
      const page = await pdf.getPage(n);
      const rows = pageToRows((await page.getTextContent()).items);
      if (rows.length) textFound = true;
      if (!one) sheet = wb.addWorksheet(`Page ${n}`);
      for (const r of rows) sheet.addRow(Array.from(r, toValue));
      if (one && n < pdf.numPages) sheet.addRow([]);
    }
    if (!textFound) throw new Error("No text found — this looks like a scanned PDF (picture only).");
    wb.worksheets.forEach((ws) => ws.columns.forEach((c) => {
      let w = 8; c.eachCell?.({ includeEmpty: false }, (cell) => { w = Math.max(w, String(cell.value ?? "").length + 2); });
      c.width = Math.min(w, 60);
    }));
    const buf = await wb.xlsx.writeBuffer();
    downloadBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), baseName(file.name) + ".xlsx");
    setStatus(status, `Done! ${pdf.numPages} page(s) converted.`);
  } catch (e) {
    setStatus(status, "Could not convert: " + e.message, true);
  }
  go.disabled = false;
};
