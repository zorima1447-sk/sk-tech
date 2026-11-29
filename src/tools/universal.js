// Universal converter page. A page may preset a target with <main data-to="pdf" data-from="docx">.
import JSZip from "jszip";
import { $, fileDrop, downloadBlob, setStatus, fmtSize } from "../common.js";
import { readFile, detectKind, ACCEPT, KINDS, LABEL } from "../convert/read.js";
import { convert, targetsFor, OUTPUTS, SAME_LAYOUT } from "../convert/write.js";

const main = $("main");
const preset = main.dataset.to || "";
const fromKind = main.dataset.from || "";
const status = $("#status"), info = $("#info"), btns = $("#targets");
let doc = null, busy = false;

fileDrop($("#drop"), {
  accept: fromKind ? KINDS[fromKind].map((e) => "." + e).join(",") : ACCEPT,
  onFiles: ([f]) => load(f),
});

async function load(file) {
  btns.replaceChildren(); doc = null;
  try {
    const kind = detectKind(file);
    info.innerHTML = `<b></b> <span class="muted">${LABEL[kind]} · ${fmtSize(file.size)}</span>`;
    info.querySelector("b").textContent = file.name;
    setStatus(status, "Reading file…");
    doc = await readFile(file, (m) => setStatus(status, m));
    const targets = targetsFor(kind, doc);
    // "same layout" choice only where it applies
    const same = (SAME_LAYOUT[kind] || []).filter((t) => targets.includes(t));
    $("#modebox").hidden = !same.length;
    $("#mode-note").textContent = same.length
      ? `Same layout works for: ${same.map((t) => OUTPUTS[t].label).join(", ")}. ` + (kind === "pdf"
        ? "Word pages will look exactly like the PDF (as pictures, not editable). Choose “Editable text” to edit the words."
        : "The pages keep the fonts, colours, tables and margins of your file (text in the PDF is a picture, not selectable).")
      : "";
    setStatus(status, doc.scanned
      ? "This PDF has no text inside (scanned pages), so it can only become pictures, PowerPoint or Word with pictures."
      : "Choose the format you want:");
    // preset target first and big
    const order = preset && targets.includes(preset) ? [preset, ...targets.filter((t) => t !== preset)] : targets;
    for (const t of order) {
      const b = document.createElement("button");
      b.className = t === preset ? "btn" : "btn ghost";
      b.textContent = `→ ${OUTPUTS[t].label}`;
      b.onclick = () => run(t);
      btns.append(b);
    }
    if (preset && !targets.includes(preset)) setStatus(status, `This file cannot be turned into ${OUTPUTS[preset].label}. Choose another format:`, true);
  } catch (e) {
    setStatus(status, e.message, true);
  }
}

async function run(to) {
  if (busy || !doc) return;
  busy = true;
  btns.querySelectorAll("button").forEach((b) => (b.disabled = true));
  try {
    setStatus(status, `Converting to ${OUTPUTS[to].label}…`);
    const mode = document.querySelector("input[name=mode]:checked")?.value || "same";
    const res = await convert(doc, to, (m) => setStatus(status, m), mode);
    if (res.files) {
      const zip = new JSZip();
      res.files.forEach((f) => zip.file(f.name, f.blob));
      downloadBlob(await zip.generateAsync({ type: "blob" }), `${doc.name}-${OUTPUTS[to].ext}.zip`);
      setStatus(status, `Done! ${res.files.length} ${OUTPUTS[to].label} files in a ZIP.`);
    } else {
      downloadBlob(res.blob, res.name);
      setStatus(status, `Done! ${res.name} (${fmtSize(res.blob.size)}) downloaded. You can pick another format too.`);
    }
    if (res.note) setStatus(status, status.textContent + " " + res.note);
    const nonLatin = /[^\u0000-ÿ–-…€]/.test(JSON.stringify(doc.blocks.filter((b) => b.t !== "img")));
    if (to === "pdf" && nonLatin) {
      setStatus(status, status.textContent + " Note: Urdu/Arabic and some special letters are not supported in PDF output yet — use Word output for those.");
    }
  } catch (e) {
    setStatus(status, "Could not convert: " + e.message, true);
  }
  busy = false;
  btns.querySelectorAll("button").forEach((b) => (b.disabled = false));
}
