import JSZip from "jszip";
import { $, fileDrop, downloadBlob, baseName, setStatus, fmtSize } from "../common.js";

let files = [];
const list = $("#list"), status = $("#status"), go = $("#go");
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function render() {
  list.replaceChildren(...files.map((f, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="grow"></span><span class="muted">${fmtSize(f.size)}</span>`;
    li.firstChild.textContent = f.name;
    const x = document.createElement("button");
    x.className = "btn danger sm"; x.textContent = "✕";
    x.onclick = () => { files.splice(i, 1); render(); };
    li.append(x);
    return li;
  }));
  go.disabled = !files.length;
}

fileDrop($("#drop"), { accept: "image/*", multiple: true, onFiles: (f) => { files.push(...f); render(); } });
$("#clear").onclick = () => { files = []; render(); setStatus(status, ""); };
$("#q").oninput = (e) => ($("#qv").textContent = e.target.value);

async function convert(file, type, quality, maxW) {
  const bmp = await createImageBitmap(file);
  let w = bmp.width, h = bmp.height;
  if (maxW && w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = c.getContext("2d");
  if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); } // JPG has no transparency
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("not supported"))), type, quality));
}

go.onclick = async () => {
  const type = $("#fmt").value, quality = $("#q").value / 100;
  const maxW = parseInt($("#w").value, 10) || 0;
  go.disabled = true;
  const out = [];
  let failed = 0;
  for (const [i, f] of files.entries()) {
    setStatus(status, `Converting ${i + 1} of ${files.length}…`);
    try { out.push({ name: `${baseName(f.name)}.${EXT[type]}`, blob: await convert(f, type, quality, maxW) }); }
    catch { failed++; }
  }
  if (out.length === 1) downloadBlob(out[0].blob, out[0].name);
  else if (out.length > 1) {
    const zip = new JSZip();
    const used = new Set();
    for (const o of out) {
      let n = o.name, k = 1;
      while (used.has(n)) n = o.name.replace(/(\.\w+)$/, ` (${k++})$1`);
      used.add(n); zip.file(n, o.blob);
    }
    downloadBlob(await zip.generateAsync({ type: "blob" }), "converted-images.zip");
  }
  const total = out.reduce((s, o) => s + o.blob.size, 0);
  setStatus(status, failed
    ? `Done: ${out.length} converted, ${failed} could not be read (unsupported format).`
    : `Done! ${out.length} image(s), ${fmtSize(total)} in total.`, failed > 0 && !out.length);
  go.disabled = false;
};
