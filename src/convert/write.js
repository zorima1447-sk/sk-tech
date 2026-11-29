// Writers: turn the document model (see read.js) into the chosen output format.
import { blocksToLines } from "./read.js";

export const OUTPUTS = {
  pdf: { label: "PDF", ext: "pdf", mime: "application/pdf" },
  docx: { label: "Word", ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  xlsx: { label: "Excel", ext: "xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pptx: { label: "PowerPoint", ext: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  csv: { label: "CSV", ext: "csv", mime: "text/csv" },
  txt: { label: "Text (TXT)", ext: "txt", mime: "text/plain" },
  html: { label: "HTML", ext: "html", mime: "text/html" },
  md: { label: "Markdown", ext: "md", mime: "text/markdown" },
  json: { label: "JSON", ext: "json", mime: "application/json" },
  jpg: { label: "JPG image", ext: "jpg", mime: "image/jpeg" },
  png: { label: "PNG image", ext: "png", mime: "image/png" },
};

/** Which outputs make sense for an input kind. */
export function targetsFor(kind, doc) {
  const all = Object.keys(OUTPUTS);
  if (kind === "image") return ["pdf", "docx", "pptx", "jpg", "png"];
  if (doc?.scanned) return ["pptx", "jpg", "png", "docx"];
  const same = { pdf: "pdf", docx: "docx", xlsx: "xlsx", pptx: "pptx", csv: "csv", txt: "txt", html: "html", md: "md", json: "json" }[kind];
  return all.filter((o) => o !== same);
}

/** Conversions that can keep the exact look of the original. */
export const SAME_LAYOUT = { docx: ["pdf", "jpg", "png"], xlsx: ["pdf", "jpg", "png"], pptx: ["pdf", "jpg", "png"], pdf: ["docx"] };
export const hasSameLayout = (kind, to) => (SAME_LAYOUT[kind] || []).includes(to);

async function sameLayout(doc, to, onProgress) {
  const L = await import("./layout.js");
  let pics;
  if (doc.kind === "pdf") pics = await L.renderPdfPages(doc.pdf, onProgress);
  else if (doc.kind === "docx") pics = await L.renderDocxPages(doc.file, onProgress);
  else if (doc.kind === "xlsx") pics = await L.renderXlsxSheets(doc.file, onProgress);
  else pics = await L.renderPptxSlides(doc.file, onProgress);
  onProgress("Saving…");
  if (to === "pdf") return L.picturesToPdf(pics);
  if (to === "docx") return L.picturesToDocx(pics);
  return L.picturesToImages(pics, to === "png" ? "image/png" : "image/jpeg", doc.name);
}

/** mode "same" keeps the original look where possible; "simple" gives editable text. */
export async function convert(doc, to, onProgress = () => {}, mode = "same") {
  const out = OUTPUTS[to];
  let res, note = "";
  if (mode === "same" && hasSameLayout(doc.kind, to)) {
    try { res = await sameLayout(doc, to, onProgress); }
    catch (e) {
      // could not draw this file exactly: still give the user a simple version
      note = `The exact layout could not be kept for this file (${e.message}), so a simple version was made.`;
      res = await WRITERS[to](doc, onProgress);
    }
  } else res = await WRITERS[to](doc, onProgress);
  if (res.files) return { ...res, note }; // several files (images) -> zip handled by caller
  return { blob: res instanceof Blob ? res : new Blob([res], { type: out.mime }), name: `${doc.name}.${out.ext}`, note };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const csvCell = (v) => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const dataToBytes = (src) => Uint8Array.from(atob(src.split(",")[1]), (c) => c.charCodeAt(0));
const padRows = (rows) => { const n = Math.max(1, ...rows.map((r) => r.length)); return rows.map((r) => Array.from({ length: n }, (_, i) => String(r[i] ?? ""))); };

const WRITERS = {
  txt: (doc) => blocksToLines(doc.blocks).map((l) => (l === null ? "\n" : l)).join("\n") + "\n",

  md(doc) {
    const out = [];
    for (const b of doc.blocks) {
      if (b.t === "h") out.push("#".repeat(Math.min(b.level, 6)) + " " + b.text, "");
      else if (b.t === "p") out.push(b.bold ? `**${b.text}**` : b.text, "");
      else if (b.t === "li") { b.items.forEach((it, i) => out.push((b.ordered ? `${i + 1}. ` : "- ") + it)); out.push(""); }
      else if (b.t === "table") {
        const rows = padRows(b.rows).map((r) => r.map((c) => c.replace(/\|/g, "\\|")));
        out.push("| " + rows[0].join(" | ") + " |", "|" + rows[0].map(() => " --- |").join(""));
        rows.slice(1).forEach((r) => out.push("| " + r.join(" | ") + " |"));
        out.push("");
      } else if (b.t === "img") out.push(`![image](${b.src})`, "");
      else if (b.t === "br") out.push("---", "");
    }
    return out.join("\n");
  },

  html(doc) {
    const body = doc.blocks.map((b) => {
      if (b.t === "h") return `<h${Math.min(b.level, 6)}>${esc(b.text)}</h${Math.min(b.level, 6)}>`;
      if (b.t === "p") return b.text ? `<p>${b.bold ? `<strong>${esc(b.text)}</strong>` : esc(b.text)}</p>` : "";
      if (b.t === "li") { const tag = b.ordered ? "ol" : "ul"; return `<${tag}>${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</${tag}>`; }
      if (b.t === "table") { const [h, ...r] = padRows(b.rows); return `<table><thead><tr>${h.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${r.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; }
      if (b.t === "img") return `<p><img src="${b.src}" width="${Math.min(b.w, 800)}" alt=""></p>`;
      if (b.t === "br") return "<hr>";
      return "";
    }).join("\n");
    return `<!doctype html>\n<html><head><meta charset="utf-8"><title>${esc(doc.name)}</title>
<style>body{font-family:Arial,sans-serif;max-width:900px;margin:30px auto;padding:0 16px;line-height:1.5}table{border-collapse:collapse;margin:12px 0}td,th{border:1px solid #bbb;padding:4px 8px}th{background:#eef}img{max-width:100%}</style>
</head><body>\n${body}\n</body></html>\n`;
  },

  csv(doc) {
    const rows = doc.sheets[0]?.rows || [];
    return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  },

  json(doc) {
    const toObjects = (rows) => {
      if (rows.length < 2 || rows[0].length < 2) return rows.map((r) => (r.length === 1 ? r[0] : r));
      const head = rows[0].map((h, i) => String(h || `Column ${i + 1}`));
      return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
    };
    const data = doc.sheets.length === 1 ? toObjects(doc.sheets[0].rows) : Object.fromEntries(doc.sheets.map((s) => [s.name, toObjects(s.rows)]));
    return JSON.stringify(data, null, 2);
  },

  async xlsx(doc) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const used = new Set();
    for (const s of doc.sheets) {
      let name = (s.name || "Sheet").replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet", k = 2;
      while (used.has(name.toLowerCase())) name = `${name.slice(0, 27)} (${k++})`;
      used.add(name.toLowerCase());
      const ws = wb.addWorksheet(name);
      for (const r of s.rows) ws.addRow(r.map(toValue));
      ws.columns.forEach((c) => {
        let w = 8; c.eachCell?.({ includeEmpty: false }, (cell) => { w = Math.max(w, String(cell.value ?? "").length + 2); });
        c.width = Math.min(w, 60);
      });
    }
    if (!doc.sheets.length) wb.addWorksheet("Sheet1");
    return new Blob([await wb.xlsx.writeBuffer()], { type: OUTPUTS.xlsx.mime });
  },

  async docx(doc, onProgress) {
    const D = await import("docx");
    const children = [];
    const HL = [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3, D.HeadingLevel.HEADING_4, D.HeadingLevel.HEADING_5, D.HeadingLevel.HEADING_6];
    // scanned PDF: no text inside, so put each page in as a picture
    const blocks = doc.scanned && doc.pdf ? await pdfPageImages(doc, "image/jpeg", 1.5, onProgress) : doc.blocks;
    for (const b of blocks) {
      if (b.t === "h") children.push(new D.Paragraph({ text: b.text, heading: HL[Math.min(b.level, 6) - 1] }));
      else if (b.t === "p") children.push(new D.Paragraph({ children: [new D.TextRun({ text: b.text, bold: !!b.bold })] }));
      else if (b.t === "li") b.items.forEach((it, i) => children.push(b.ordered ? new D.Paragraph({ text: `${i + 1}. ${it}`, indent: { left: 360 } }) : new D.Paragraph({ text: it, bullet: { level: 0 } })));
      else if (b.t === "table") {
        const rows = padRows(b.rows);
        children.push(new D.Table({
          width: { size: 100, type: D.WidthType.PERCENTAGE },
          rows: rows.map((r, ri) => new D.TableRow({
            tableHeader: ri === 0,
            children: r.map((c) => new D.TableCell({ children: [new D.Paragraph({ children: [new D.TextRun({ text: c, bold: ri === 0 })] })] })),
          })),
        }), new D.Paragraph(""));
      } else if (b.t === "img") {
        const maxW = 600, scale = Math.min(1, maxW / b.w);
        children.push(new D.Paragraph({ children: [new D.ImageRun({
          data: dataToBytes(b.src), type: b.src.startsWith("data:image/png") ? "png" : "jpg",
          transformation: { width: Math.round(b.w * scale), height: Math.round(b.h * scale) },
        })] }));
      } else if (b.t === "br") children.push(new D.Paragraph({ children: [new D.PageBreak()] }));
    }
    const out = new D.Document({ creator: "SK Tech", title: doc.name, sections: [{ children: children.length ? children : [new D.Paragraph("")] }] });
    return D.Packer.toBlob(out);
  },

  async pdf(doc, onProgress) {
    const { jsPDF } = await import("jspdf");
    const { autoTable } = await import("jspdf-autotable");
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(), M = 48, maxW = W - M * 2;
    let y = M;
    const need = (h) => { if (y + h > H - M) { pdf.addPage(); y = M; } };
    const write = (text, size, style = "normal", indent = 0) => {
      pdf.setFont("helvetica", style); pdf.setFontSize(size);
      for (const line of pdf.splitTextToSize(text || " ", maxW - indent)) {
        need(size * 1.3); pdf.text(line, M + indent, y + size); y += size * 1.35;
      }
    };
    onProgress("Building PDF…");
    for (const b of doc.blocks) {
      if (b.t === "h") { y += 6; write(b.text, [22, 18, 15, 13, 12, 12][Math.min(b.level, 6) - 1], "bold"); y += 4; }
      else if (b.t === "p") write(b.text, 11, b.bold ? "bold" : "normal");
      else if (b.t === "li") b.items.forEach((it, i) => write((b.ordered ? `${i + 1}. ` : "•  ") + it, 11, "normal", 12));
      else if (b.t === "table") {
        const rows = padRows(b.rows), cols = rows[0].length;
        autoTable(pdf, {
          head: [rows[0]], body: rows.slice(1), startY: y + 4, margin: { left: M, right: M },
          styles: { fontSize: cols > 10 ? 6 : cols > 6 ? 8 : 10, cellPadding: 3, overflow: "linebreak" },
          headStyles: { fillColor: [11, 92, 213] }, theme: "grid",
        });
        y = pdf.lastAutoTable.finalY + 10;
      } else if (b.t === "img") {
        // pixels -> points (x0.75), then shrink to fit the page
        let w = Math.min(b.w * 0.75, maxW), h = (b.h * w) / b.w;
        if (h > H - M * 2) { w *= (H - M * 2) / h; h = H - M * 2; }
        need(h + 6);
        pdf.addImage(b.src, b.src.startsWith("data:image/png") ? "PNG" : "JPEG", M, y, w, h);
        y += h + 8;
      } else if (b.t === "br") { if (y > M) { pdf.addPage(); y = M; } }
    }
    return pdf.output("blob");
  },

  async pptx(doc, onProgress) {
    const PptxGenJS = (await import("pptxgenjs")).default;
    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
    const SW = 13.33, SH = 7.5;
    const fit = (w, h, boxW, boxH) => { const s = Math.min(boxW / w, boxH / h); return { w: w * s, h: h * s }; };
    if (doc.pdf) {
      // PDF -> one slide per page, as a sharp picture (keeps the exact look)
      const texts = (doc.sheets || []).map((sh) => sh.rows.map((r) => r.filter(Boolean).join("  ")).join("\n"));
      for (const [i, img] of (await pdfPageImages(doc, "image/jpeg", 2, onProgress)).entries()) {
        const s = pptx.addSlide(), { w, h } = fit(img.w, img.h, SW, SH);
        s.addImage({ data: img.src.slice(5), x: (SW - w) / 2, y: (SH - h) / 2, w, h });
        if (texts[i]) s.addNotes(texts[i]); // page text in the speaker notes (searchable)
      }
      return pptx.write({ outputType: "blob" });
    }
    // other documents: a new slide at every heading or page break
    const slides = [];
    let cur = null;
    const start = (title = "") => { cur = { title, items: [] }; slides.push(cur); };
    for (const b of doc.blocks) {
      if (b.t === "br") { cur = null; continue; }
      if (b.t === "h" && b.level <= 2) { start(b.text); continue; }
      if (!cur) start(slides.length ? "" : doc.name);
      cur.items.push(b);
    }
    if (!slides.length) start(doc.name);
    for (const sl of slides) {
      const groups = [];
      let lines = [];
      const flushText = () => { if (lines.length) { groups.push({ kind: "text", lines }); lines = []; } };
      for (const b of sl.items) {
        if (b.t === "p" && b.text.trim()) lines.push({ text: b.text, options: { bullet: false, bold: !!b.bold, breakLine: true } });
        else if (b.t === "h") lines.push({ text: b.text, options: { bold: true, fontSize: 20, breakLine: true } });
        else if (b.t === "li") b.items.forEach((it) => lines.push({ text: it, options: { bullet: true, breakLine: true } }));
        else if (b.t === "table") { flushText(); groups.push({ kind: "table", rows: padRows(b.rows) }); }
        else if (b.t === "img") { flushText(); groups.push({ kind: "img", b }); }
      }
      flushText();
      let first = true;
      const newSlide = () => {
        const s = pptx.addSlide();
        if (sl.title) s.addText(first ? sl.title : `${sl.title} (cont.)`, { x: 0.5, y: 0.3, w: SW - 1, h: 0.9, fontSize: 30, bold: true, color: "0B5CD5" });
        first = false;
        return s;
      };
      if (!groups.length) newSlide();
      for (const g of groups) {
        if (g.kind === "text") {
          for (let i = 0; i < g.lines.length; i += 12) {
            const chunk = g.lines.slice(i, i + 12);
            chunk[chunk.length - 1] = { ...chunk[chunk.length - 1], options: { ...chunk[chunk.length - 1].options, breakLine: false } };
            newSlide().addText(chunk, { x: 0.6, y: 1.3, w: SW - 1.2, h: SH - 1.8, fontSize: 18, valign: "top", fit: "shrink" });
          }
        } else if (g.kind === "table") {
          for (let i = 1; i < Math.max(g.rows.length, 2); i += 12) {
            const rows = [g.rows[0], ...g.rows.slice(i, i + 12)].map((r, ri) => r.map((c) => ({ text: c, options: ri === 0 ? { bold: true, fill: { color: "E8F0FE" } } : {} })));
            newSlide().addTable(rows, { x: 0.5, y: 1.3, w: SW - 1, fontSize: g.rows[0].length > 6 ? 10 : 14, border: { type: "solid", color: "BBBBBB", pt: 1 } });
          }
        } else {
          const { w, h } = fit(g.b.w, g.b.h, SW - 1, SH - 1.8);
          newSlide().addImage({ data: g.b.src.slice(5), x: (SW - w) / 2, y: 1.3, w, h });
        }
      }
    }
    return pptx.write({ outputType: "blob" });
  },

  jpg: (doc, p) => toImages(doc, "image/jpeg", p),
  png: (doc, p) => toImages(doc, "image/png", p),
};

function toValue(s) {
  const t = String(s ?? "").replace(/,/g, "");
  return /^-?\d+(\.\d+)?$/.test(t) && t.length < 16 && !/^0\d/.test(t) ? Number(t) : s;
}

async function pdfPageImages(doc, type, scale, onProgress) {
  const { renderPage } = await import("../pdfjs.js");
  const out = [];
  for (let n = 1; n <= doc.pdf.numPages; n++) {
    onProgress(`Rendering page ${n} of ${doc.pdf.numPages}…`);
    const c = await renderPage(await doc.pdf.getPage(n), scale);
    out.push({ t: "img", src: c.toDataURL(type, 0.9), w: c.width, h: c.height });
    c.width = c.height = 0;
  }
  return out;
}

async function toImages(doc, type, onProgress) {
  const ext = type === "image/png" ? "png" : "jpg";
  if (doc.kind === "image") {
    const b = doc.blocks[0], img = new Image();
    img.src = b.src; await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: b.w, height: b.h });
    const ctx = c.getContext("2d");
    if (ext === "jpg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, b.w, b.h); }
    ctx.drawImage(img, 0, 0);
    return new Promise((res) => c.toBlob(res, type, 0.92));
  }
  let d = doc;
  if (!doc.pdf) {
    // make a PDF first, then turn its pages into pictures
    const pdfBlob = await WRITERS.pdf(doc, onProgress);
    const { openPdf } = await import("../pdfjs.js");
    d = { ...doc, pdf: await openPdf(new File([pdfBlob], "tmp.pdf")) };
  }
  const pages = await pdfPageImages(d, type, 2, onProgress);
  if (pages.length === 1) return fetch(pages[0].src).then((r) => r.blob());
  return { files: await Promise.all(pages.map(async (p, i) => ({ name: `${doc.name}-page-${String(i + 1).padStart(3, "0")}.${ext}`, blob: await (await fetch(p.src)).blob() }))) };
}
