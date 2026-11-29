// Compress pictures to a quality, or to "smaller than N KB".
import JSZip from "jszip";
import { $, $$, fileDrop, downloadBlob, baseName, setStatus, fmtSize } from "../common.js";

let items = [];
const list = $("#list"), status = $("#status"), go = $("#go");
const mode = () => $("input[name=mode]:checked").value;
$$("input[name=mode]").forEach((r) => r.addEventListener("change", () => {
  $("#target-box").hidden = mode() !== "target";
  $("#quality-box").hidden = mode() !== "quality";
}));
$("#q").oninput = (e) => ($("#qv").textContent = e.target.value);

function render() {
  list.replaceChildren(...items.map((it, i) => {
    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "grow"; n.textContent = it.file.name;
    const s = document.createElement("span"); s.className = "muted";
    s.textContent = it.out ? `${fmtSize(it.file.size)} → ${fmtSize(it.out.size)} ${it.note || ""}` : fmtSize(it.file.size);
    const x = document.createElement("button"); x.className = "btn danger sm"; x.textContent = "✕";
    x.onclick = () => { items.splice(i, 1); render(); };
    li.append(n, s, x);
    return li;
  }));
  go.disabled = !items.length;
}
fileDrop($("#drop"), { accept: "image/*", multiple: true, onFiles: (f) => { items.push(...f.map((file) => ({ file }))); render(); } });
$("#clear").onclick = () => { items = []; render(); setStatus(status, ""); };

function draw(bmp, maxSide, scale = 1) {
  let w = bmp.width, h = bmp.height;
  const s = Math.min(1, maxSide ? maxSide / Math.max(w, h) : 1) * scale;
  w = Math.max(1, Math.round(w * s)); h = Math.max(1, Math.round(h * s));
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // JPG has no transparency
  ctx.drawImage(bmp, 0, 0, w, h);
  return c;
}
const encode = (c, type, q) => new Promise((res) => c.toBlob(res, type, q));

/** Smallest good-looking file under `limit` bytes: search the quality, then shrink if needed. */
export async function toTarget(bmp, limit, maxSide, type) {
  for (let scale = 1; scale > 0.1; scale *= 0.8) {
    const c = draw(bmp, maxSide, scale);
    let lo = 0.3, hi = 0.92, best = null;
    const top = await encode(c, type, hi);
    if (top.size <= limit) return { blob: top, w: c.width, h: c.height };
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2, b = await encode(c, type, mid);
      if (b.size <= limit) { best = b; lo = mid; } else hi = mid;
    }
    if (best) return { blob: best, w: c.width, h: c.height };
  }
  const c = draw(bmp, maxSide, 0.1);
  return { blob: await encode(c, type, 0.3), w: c.width, h: c.height };
}

go.onclick = async () => {
  go.disabled = true;
  const type = $("#fmt").value, ext = type === "image/webp" ? "webp" : "jpg";
  const maxSide = parseInt($("#maxw").value, 10) || 0;
  const out = [];
  let before = 0, after = 0, failed = 0;
  for (const [i, it] of items.entries()) {
    setStatus(status, `Compressing ${i + 1} of ${items.length}…`);
    try {
      const bmp = await createImageBitmap(it.file);
      let r;
      if (mode() === "target") r = await toTarget(bmp, parseInt($("#target").value, 10) * 1024, maxSide, type);
      else { const c = draw(bmp, maxSide); r = { blob: await encode(c, type, $("#q").value / 100), w: c.width, h: c.height }; }
      bmp.close?.();
      // keep the original when it was already smaller and fits
      const keepOriginal = r.blob.size >= it.file.size && (mode() !== "target" || it.file.size <= parseInt($("#target").value, 10) * 1024) && /jpe?g|webp/.test(it.file.type) && it.file.type === type;
      it.out = keepOriginal ? it.file : r.blob;
      it.note = keepOriginal ? "(already small)" : `· ${r.w}×${r.h}`;
      before += it.file.size; after += it.out.size;
      out.push({ name: `${baseName(it.file.name)}-small.${ext}`, blob: it.out });
    } catch { failed++; it.note = "(could not read)"; it.out = it.file; }
    render();
  }
  if (out.length === 1) downloadBlob(out[0].blob, out[0].name);
  else if (out.length > 1) {
    const zip = new JSZip(), used = new Set();
    for (const o of out) { let n = o.name, k = 1; while (used.has(n)) n = o.name.replace(/(\.\w+)$/, ` (${k++})$1`); used.add(n); zip.file(n, o.blob); }
    downloadBlob(await zip.generateAsync({ type: "blob" }), "compressed-images.zip");
  }
  setStatus(status, out.length
    ? `Done! ${fmtSize(before)} → ${fmtSize(after)} (saved ${Math.max(0, Math.round((1 - after / before) * 100))}%)${failed ? `, ${failed} file(s) could not be read` : ""}.`
    : "No pictures could be read.", !out.length);
  go.disabled = false;
};
