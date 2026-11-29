import JSZip from "jszip";
import { $, $$, fileDrop, downloadBlob, baseName, setStatus, fmtSize } from "../common.js";
import { compressPdf } from "../convert/pdf-compress.js";

let files = [];
const list = $("#list"), status = $("#status"), go = $("#go");
const NOTES = {
  low: "Pictures slightly smaller, best quality. Text stays real text.",
  medium: "Good balance of size and quality. Text stays real text.",
  high: "Smallest file that still keeps real, selectable text.",
  pages: "Every page becomes a compressed picture — smallest files, text can no longer be selected.",
};
const level = () => $("input[name=level]:checked").value;
const showNote = () => ($("#level-note").textContent = NOTES[level()]);
$$("input[name=level]").forEach((r) => r.addEventListener("change", showNote));
showNote();

function render() {
  list.replaceChildren(...files.map((f, i) => {
    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "grow"; n.textContent = f.file.name;
    const s = document.createElement("span"); s.className = "muted";
    s.textContent = f.out ? `${fmtSize(f.file.size)} → ${fmtSize(f.out.size)} (${f.saved})` : fmtSize(f.file.size);
    const x = document.createElement("button"); x.className = "btn danger sm"; x.textContent = "✕";
    x.onclick = () => { files.splice(i, 1); render(); };
    li.append(n, s, x);
    return li;
  }));
  go.disabled = !files.length;
}
fileDrop($("#drop"), { accept: "application/pdf,.pdf", multiple: true, onFiles: (f) => { files.push(...f.map((file) => ({ file }))); render(); } });
$("#clear").onclick = () => { files = []; render(); setStatus(status, ""); };

go.onclick = async () => {
  go.disabled = true;
  const results = [];
  let before = 0, after = 0;
  for (const [i, f] of files.entries()) {
    try {
      const { bytes, info } = await compressPdf(f.file, level(), (m) => setStatus(status, `(${i + 1}/${files.length}) ${f.file.name}: ${m}`));
      // never hand back a bigger file
      const smaller = bytes.length < f.file.size;
      const blob = smaller ? new Blob([bytes], { type: "application/pdf" }) : f.file;
      f.out = blob;
      f.saved = smaller ? `−${Math.round((1 - blob.size / f.file.size) * 100)}%` : "already small";
      f.info = info;
      before += f.file.size; after += blob.size;
      results.push({ name: `${baseName(f.file.name)}-compressed.pdf`, blob });
    } catch (e) {
      f.saved = "could not compress: " + e.message;
    }
    render();
  }
  if (results.length === 1) downloadBlob(results[0].blob, results[0].name);
  else if (results.length > 1) {
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.name, r.blob));
    downloadBlob(await zip.generateAsync({ type: "blob" }), "compressed-pdfs.zip");
  }
  setStatus(status, results.length
    ? `Done! ${fmtSize(before)} → ${fmtSize(after)} (saved ${Math.max(0, Math.round((1 - after / before) * 100))}%). ${files.length === 1 ? files[0].info || "" : ""}`
    : "Nothing could be compressed.", !results.length);
  go.disabled = false;
};
