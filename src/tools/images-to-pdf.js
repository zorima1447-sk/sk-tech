import { PDFDocument } from "pdf-lib";
import { $, fileDrop, downloadBlob, setStatus, fmtSize } from "../common.js";

let files = [];
const list = $("#list"), status = $("#status"), go = $("#go");
const SIZES = { a4: [595.28, 841.89], letter: [612, 792] };

function render() {
  list.replaceChildren(...files.map((f, i) => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.className = "grow"; name.textContent = `${i + 1}. ${f.name}`;
    const size = document.createElement("span");
    size.className = "muted"; size.textContent = fmtSize(f.size);
    const mk = (t, fn, cls = "ghost") => { const b = document.createElement("button"); b.className = `btn ${cls} sm`; b.textContent = t; b.onclick = fn; return b; };
    li.append(name, size,
      mk("↑", () => { if (i) { [files[i - 1], files[i]] = [files[i], files[i - 1]]; render(); } }),
      mk("↓", () => { if (i < files.length - 1) { [files[i + 1], files[i]] = [files[i], files[i + 1]]; render(); } }),
      mk("✕", () => { files.splice(i, 1); render(); }, "danger"));
    return li;
  }));
  go.disabled = !files.length;
}
fileDrop($("#drop"), { accept: "image/*", multiple: true, onFiles: (f) => { files.push(...f); render(); } });
$("#clear").onclick = () => { files = []; render(); setStatus(status, ""); };

/** JPG and PNG go in as they are; other formats are converted to JPG first. */
async function embed(pdf, file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (isJpg) return pdf.embedJpg(bytes);
  if (isPng) return pdf.embedPng(bytes);
  const bmp = await createImageBitmap(file);
  const c = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height });
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
  return pdf.embedJpg(new Uint8Array(await blob.arrayBuffer()));
}

go.onclick = async () => {
  go.disabled = true;
  try {
    const pdf = await PDFDocument.create();
    const sizeSel = $("#size").value, margin = Number($("#margin").value);
    for (const [i, f] of files.entries()) {
      setStatus(status, `Adding image ${i + 1} of ${files.length}…`);
      const img = await embed(pdf, f);
      if (sizeSel === "image") {
        const page = pdf.addPage([img.width + margin * 2, img.height + margin * 2]);
        page.drawImage(img, { x: margin, y: margin, width: img.width, height: img.height });
      } else {
        let [pw, ph] = SIZES[sizeSel];
        if (img.width > img.height) [pw, ph] = [ph, pw]; // landscape photo -> landscape page
        const page = pdf.addPage([pw, ph]);
        const s = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height);
        const w = img.width * s, h = img.height * s;
        page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
    }
    downloadBlob(new Blob([await pdf.save()], { type: "application/pdf" }), "images.pdf");
    setStatus(status, `Done! PDF with ${files.length} page(s) created.`);
  } catch (e) {
    setStatus(status, "Could not create PDF: " + e.message, true);
  }
  go.disabled = false;
};
