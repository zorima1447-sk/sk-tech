// Make PDFs smaller in the browser.
//  - "images" levels: re-compress the pictures inside the PDF (text stays real text)
//  - "pages": turn every page into a compressed JPEG (best for scanned PDFs)
import { PDFDocument, PDFName, PDFRawStream, PDFNumber, PDFArray, PDFDict, PDFRef } from "pdf-lib";
import { inflate } from "pako";

export const LEVELS = {
  low: { maxDim: 2400, quality: 0.82, label: "Light — best quality" },
  medium: { maxDim: 1700, quality: 0.7, label: "Recommended" },
  high: { maxDim: 1150, quality: 0.55, label: "Strong — smallest with real text" },
};

const N = (s) => PDFName.of(s);
const num = (d, k) => { const v = d.get(N(k)); return v instanceof PDFNumber ? v.asNumber() : undefined; };

function filters(dict) {
  const f = dict.get(N("Filter"));
  if (!f) return [];
  if (f instanceof PDFArray) return f.asArray().map((x) => x.toString());
  return [f.toString()];
}

function colorComponents(doc, dict) {
  let cs = dict.get(N("ColorSpace"));
  if (cs instanceof PDFRef) cs = doc.context.lookup(cs);
  const s = cs?.toString() || "";
  if (s === "/DeviceRGB" || s === "/CalRGB") return 3;
  if (s === "/DeviceGray" || s === "/CalGray") return 1;
  if (cs instanceof PDFArray && cs.get(0)?.toString() === "/ICCBased") {
    const prof = doc.context.lookup(cs.get(1));
    const n = prof?.dict ? num(prof.dict, "N") : undefined;
    if (n === 3 || n === 1) return n;
  }
  return 0; // CMYK, Indexed, Lab ... left untouched
}

/** Undo the PNG "predictor" row filters some PDFs use for Flate images. */
function unpredict(data, width, comps, bpc, predictor) {
  if (!predictor || predictor < 10) return data;
  const bpp = Math.max(1, (comps * bpc) / 8), rowLen = Math.ceil((width * comps * bpc) / 8);
  const rows = Math.floor(data.length / (rowLen + 1));
  const out = new Uint8Array(rows * rowLen);
  let prev = new Uint8Array(rowLen);
  for (let r = 0; r < rows; r++) {
    const type = data[r * (rowLen + 1)], src = data.subarray(r * (rowLen + 1) + 1, (r + 1) * (rowLen + 1));
    const cur = out.subarray(r * rowLen, (r + 1) * rowLen);
    for (let i = 0; i < rowLen; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (type === 1) v += a;
      else if (type === 2) v += b;
      else if (type === 3) v += (a + b) >> 1;
      else if (type === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  return out;
}

async function toCanvas(bitmapOrPixels, w, h, maxDim) {
  const s = Math.min(1, maxDim / Math.max(w, h));
  const W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  if (bitmapOrPixels instanceof ImageData) {
    const tmp = Object.assign(document.createElement("canvas"), { width: w, height: h });
    tmp.getContext("2d").putImageData(bitmapOrPixels, 0, 0);
    ctx.drawImage(tmp, 0, 0, W, H);
  } else ctx.drawImage(bitmapOrPixels, 0, 0, W, H);
  return c;
}

const jpegBytes = (canvas, q) => new Promise((res) => canvas.toBlob(async (b) => res(new Uint8Array(await b.arrayBuffer())), "image/jpeg", q));

async function recompressImages(doc, { maxDim, quality }, onProgress) {
  const images = [];
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream && obj.dict.get(N("Subtype"))?.toString() === "/Image") images.push([ref, obj]);
  }
  let done = 0, changed = 0;
  for (const [ref, obj] of images) {
    onProgress(`Compressing picture ${++done} of ${images.length}…`);
    try {
      const d = obj.dict;
      if (d.get(N("ImageMask"))?.toString() === "true" || d.has(N("Decode"))) continue;
      const w = num(d, "Width"), h = num(d, "Height"), bpc = num(d, "BitsPerComponent") ?? 8;
      const comps = colorComponents(doc, d), f = filters(d);
      if (!w || !h || !comps || bpc !== 8 || w * h < 64 * 64) continue;
      let canvas;
      if (f.length === 1 && f[0] === "/DCTDecode") {
        const bmp = await createImageBitmap(new Blob([obj.contents], { type: "image/jpeg" }));
        canvas = await toCanvas(bmp, w, h, maxDim);
        bmp.close?.();
      } else if (f.length === 1 && f[0] === "/FlateDecode") {
        let parms = d.get(N("DecodeParms"));
        if (parms instanceof PDFRef) parms = doc.context.lookup(parms);
        const predictor = parms instanceof PDFDict ? num(parms, "Predictor") : undefined;
        const raw = unpredict(inflate(obj.contents), w, comps, 8, predictor);
        if (raw.length < w * h * comps) continue;
        const px = new ImageData(w, h);
        for (let i = 0, j = 0; i < w * h; i++, j += comps) {
          const k = i * 4;
          if (comps === 3) { px.data[k] = raw[j]; px.data[k + 1] = raw[j + 1]; px.data[k + 2] = raw[j + 2]; }
          else { px.data[k] = px.data[k + 1] = px.data[k + 2] = raw[j]; }
          px.data[k + 3] = 255;
        }
        canvas = await toCanvas(px, w, h, maxDim);
      } else continue;
      const bytes = await jpegBytes(canvas, quality);
      if (bytes.length >= obj.contents.length * 0.9) continue; // not worth it
      const nd = d.clone(doc.context);
      nd.set(N("Filter"), N("DCTDecode"));
      nd.set(N("Width"), PDFNumber.of(canvas.width));
      nd.set(N("Height"), PDFNumber.of(canvas.height));
      nd.set(N("ColorSpace"), N("DeviceRGB"));
      nd.set(N("BitsPerComponent"), PDFNumber.of(8));
      nd.delete(N("DecodeParms"));
      nd.set(N("Length"), PDFNumber.of(bytes.length));
      doc.context.assign(ref, PDFRawStream.of(nd, bytes));
      changed++;
    } catch { /* leave this picture as it is */ }
  }
  return { total: images.length, changed };
}

async function pagesAsImages(file, onProgress) {
  const { openPdf, renderPage } = await import("../pdfjs.js");
  const src = await openPdf(file);
  const out = await PDFDocument.create();
  for (let n = 1; n <= src.numPages; n++) {
    onProgress(`Compressing page ${n} of ${src.numPages}…`);
    const page = await src.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    const c = await renderPage(page, 1.4); // ~100 DPI
    const img = await out.embedJpg(await jpegBytes(c, 0.6));
    out.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
    c.width = c.height = 0;
  }
  return out.save({ useObjectStreams: true });
}

/** level: "low" | "medium" | "high" | "pages". Returns { bytes, info }. */
export async function compressPdf(file, level, onProgress = () => {}) {
  if (level === "pages") return { bytes: await pagesAsImages(file, onProgress), info: "Every page was saved as a compressed picture." };
  const doc = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()), { ignoreEncryption: true, updateMetadata: false });
  const r = await recompressImages(doc, LEVELS[level], onProgress);
  onProgress("Saving…");
  const bytes = await doc.save({ useObjectStreams: true });
  return { bytes, info: r.total ? `${r.changed} of ${r.total} pictures made smaller.` : "This PDF has no pictures — only its structure could be packed tighter." };
}
