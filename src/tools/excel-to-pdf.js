import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { $, fileDrop, downloadBlob, baseName, setStatus } from "../common.js";

let file = null;
const status = $("#status"), go = $("#go");
fileDrop($("#drop"), {
  accept: ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv",
  onFiles: ([f]) => { file = f; go.disabled = false; setStatus(status, `Selected: ${f.name}`); },
});

function cellText(cell) {
  const v = cell.value;
  if (v == null) return "";
  if (v instanceof Date) return v.toLocaleDateString();
  if (typeof v === "object") {
    if ("result" in v) return v.result == null ? "" : String(v.result instanceof Date ? v.result.toLocaleDateString() : v.result);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("error" in v) return String(v.error);
  }
  return cell.text ?? String(v);
}

function sheetRows(ws) {
  const rows = [];
  let maxCol = 0;
  ws.eachRow({ includeEmpty: true }, (row) => {
    const r = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => { r[col - 1] = cellText(cell); });
    rows.push(r);
    maxCol = Math.max(maxCol, r.length);
  });
  // drop empty trailing rows and columns
  while (rows.length && rows[rows.length - 1].every((c) => !c)) rows.pop();
  return { rows: rows.map((r) => Array.from({ length: maxCol }, (_, i) => r[i] ?? "")), maxCol };
}

go.onclick = async () => {
  go.disabled = true;
  try {
    setStatus(status, "Reading spreadsheet…");
    const wb = new ExcelJS.Workbook();
    const buf = await file.arrayBuffer();
    if (/\.csv$/i.test(file.name)) {
      const text = new TextDecoder().decode(buf).replace(/^﻿/, "");
      const ws = wb.addWorksheet("Sheet1");
      parseCsv(text).forEach((r) => ws.addRow(r));
    } else {
      await wb.xlsx.load(buf);
    }
    let sheets = wb.worksheets.filter((ws) => ws.state !== "hidden");
    if ($("#sheets").value === "first") sheets = sheets.slice(0, 1);
    const size = $("#size").value, orientSel = $("#orient").value;
    let doc = null;
    for (const ws of sheets) {
      const { rows, maxCol } = sheetRows(ws);
      if (!rows.length) continue;
      const orientation = orientSel === "auto" ? (maxCol > 6 ? "l" : "p") : orientSel;
      if (!doc) doc = new jsPDF({ orientation, unit: "pt", format: size });
      else doc.addPage(size, orientation);
      doc.setFontSize(12);
      doc.text(ws.name, 30, 26);
      autoTable(doc, {
        head: [rows[0]], body: rows.slice(1), startY: 36, margin: { left: 24, right: 24, top: 30 },
        styles: { fontSize: maxCol > 12 ? 6 : maxCol > 8 ? 7 : 9, cellPadding: 3, overflow: "linebreak" },
        headStyles: { fillColor: [11, 92, 213] },
        theme: "grid",
      });
    }
    if (!doc) throw new Error("The spreadsheet is empty.");
    downloadBlob(doc.output("blob"), baseName(file.name) + ".pdf");
    setStatus(status, `Done! ${sheets.length} sheet(s) converted.`);
  } catch (e) {
    setStatus(status, "Could not convert: " + e.message, true);
  }
  go.disabled = false;
};

/** Small CSV parser (handles quotes, commas and new lines inside quotes). */
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  const sep = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows;
}
