import ExcelJS from "exceljs";
import { $, fileDrop, downloadBlob, baseName, setStatus } from "../common.js";
import { openPdf } from "../pdfjs.js";
import { pageToRows } from "../convert/pdftext.js";

let file = null;
const status = $("#status"), go = $("#go");
fileDrop($("#drop"), {
  accept: "application/pdf,.pdf",
  onFiles: ([f]) => { file = f; go.disabled = false; setStatus(status, `Selected: ${f.name}`); },
});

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
