import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { $, $$, fileDrop, downloadBlob, baseName, setStatus, fmtSize } from "../common.js";

$$("#tabs button").forEach((b) => b.addEventListener("click", () => {
  $$("#tabs button").forEach((x) => x.classList.toggle("on", x === b));
  $("#merge").hidden = b.dataset.t !== "merge";
  $("#split").hidden = b.dataset.t !== "split";
}));

const load = async (f) => PDFDocument.load(new Uint8Array(await f.arrayBuffer()), { ignoreEncryption: true });

// ---------- merge ----------
let mfiles = [];
const mlist = $("#mlist"), mstatus = $("#mstatus");
function renderM() {
  mlist.replaceChildren(...mfiles.map((f, i) => {
    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "grow"; n.textContent = `${i + 1}. ${f.name}`;
    const s = document.createElement("span"); s.className = "muted"; s.textContent = fmtSize(f.size);
    const mk = (t, fn, c = "ghost") => { const b = document.createElement("button"); b.className = `btn ${c} sm`; b.textContent = t; b.onclick = fn; return b; };
    li.append(n, s,
      mk("↑", () => { if (i) { [mfiles[i - 1], mfiles[i]] = [mfiles[i], mfiles[i - 1]]; renderM(); } }),
      mk("↓", () => { if (i < mfiles.length - 1) { [mfiles[i + 1], mfiles[i]] = [mfiles[i], mfiles[i + 1]]; renderM(); } }),
      mk("✕", () => { mfiles.splice(i, 1); renderM(); }, "danger"));
    return li;
  }));
  $("#mgo").disabled = mfiles.length < 2;
  setStatus(mstatus, mfiles.length === 1 ? "Add at least one more PDF." : "");
}
fileDrop($("#mdrop"), { accept: "application/pdf,.pdf", multiple: true, onFiles: (f) => { mfiles.push(...f); renderM(); } });
$("#mgo").onclick = async () => {
  $("#mgo").disabled = true;
  try {
    const out = await PDFDocument.create();
    for (const [i, f] of mfiles.entries()) {
      setStatus(mstatus, `Adding ${i + 1} of ${mfiles.length}: ${f.name}`);
      const src = await load(f);
      (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
    }
    downloadBlob(new Blob([await out.save()], { type: "application/pdf" }), "merged.pdf");
    setStatus(mstatus, `Done! ${out.getPageCount()} pages in merged.pdf`);
  } catch (e) { setStatus(mstatus, "Could not merge: " + e.message, true); }
  $("#mgo").disabled = false;
};

// ---------- split ----------
let sfile = null, sdoc = null;
const sstatus = $("#sstatus");
fileDrop($("#sdrop"), {
  accept: "application/pdf,.pdf",
  onFiles: async ([f]) => {
    try {
      sfile = f; sdoc = await load(f);
      setStatus(sstatus, `${f.name}: ${sdoc.getPageCount()} pages`);
      $("#range").placeholder = `1-${sdoc.getPageCount()}`;
      $("#sgo").disabled = false;
    } catch (e) { setStatus(sstatus, "Could not open: " + e.message, true); }
  },
});

/** "1-3, 5" -> [0,1,2,4] (0-based, in the order typed, no duplicates). */
export function parseRange(text, count) {
  const out = [];
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) throw new Error(`"${part}" is not a valid page or range`);
    let a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b < 1 || a > count || b > count) throw new Error(`Pages must be between 1 and ${count}`);
    const step = a <= b ? 1 : -1;
    for (let i = a; i !== b + step; i += step) if (!out.includes(i - 1)) out.push(i - 1);
  }
  return out;
}

$("#sgo").onclick = async () => {
  $("#sgo").disabled = true;
  try {
    const count = sdoc.getPageCount();
    const idx = $("#range").value.trim() ? parseRange($("#range").value, count) : sdoc.getPageIndices();
    if (!idx.length) throw new Error("Choose at least one page.");
    const name = baseName(sfile.name);
    if ($("#smode").value === "range") {
      const out = await PDFDocument.create();
      (await out.copyPages(sdoc, idx)).forEach((p) => out.addPage(p));
      downloadBlob(new Blob([await out.save()], { type: "application/pdf" }), `${name}-pages.pdf`);
      setStatus(sstatus, `Done! ${idx.length} page(s) extracted.`);
    } else {
      const zip = new JSZip();
      for (const i of idx) {
        const out = await PDFDocument.create();
        const [p] = await out.copyPages(sdoc, [i]);
        out.addPage(p);
        zip.file(`${name}-page-${String(i + 1).padStart(3, "0")}.pdf`, await out.save());
      }
      downloadBlob(await zip.generateAsync({ type: "blob" }), `${name}-pages.zip`);
      setStatus(sstatus, `Done! ${idx.length} separate PDF(s) in the ZIP.`);
    }
  } catch (e) { setStatus(sstatus, "Could not split: " + e.message, true); }
  $("#sgo").disabled = false;
};
