import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { $, $$, fileDrop, downloadBlob, baseName, setStatus } from "../common.js";
import { openPdf } from "../pdfjs.js";

const status = $("#status");
const pagesEl = $("#pages");
let file = null, pdf = null, pages = [], mode = "select", selected = null, pendingImageAt = null;
const CSS_FONT = { Helvetica: "Helvetica, Arial, sans-serif", TimesRoman: "'Times New Roman', Times, serif", Courier: "'Courier New', Courier, monospace" };

fileDrop($("#drop"), { accept: "application/pdf,.pdf", onFiles: ([f]) => load(f) });
$("#restart").onclick = () => { $("#editor").hidden = true; $("#start").hidden = false; pagesEl.replaceChildren(); setStatus(status, ""); };

$$("#modes button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
function setMode(m) {
  mode = m;
  $$("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
  $("#hint").textContent = {
    select: "Drag items to move them. Select an item and press ✕ to remove it.",
    text: "Click on a page where the text should go, then type.",
    white: "Click on a page to add a white box, then drag/resize it over the text you want to hide.",
    image: "Click on a page where your signature or image should go, then choose a PNG/JPG file.",
  }[m];
}

async function load(f) {
  file = f;
  try {
    setStatus(status, "Opening PDF…");
    pdf = await openPdf(f);
    pages = [];
    pagesEl.replaceChildren();
    $("#start").hidden = true; $("#editor").hidden = false;
    for (let i = 0; i < pdf.numPages; i++) {
      const page = await pdf.getPage(i + 1);
      const p = { index: i, page, origRot: page.rotate || 0, extraRot: 0, deleted: false };
      pages.push(p);
      buildPage(p);
      await drawPage(p);
    }
    setStatus(status, "");
  } catch (e) {
    $("#start").hidden = false; $("#editor").hidden = true;
    setStatus(status, "Could not open this PDF: " + e.message, true);
  }
}

function buildPage(p) {
  const bar = document.createElement("div");
  bar.className = "pg-bar";
  bar.innerHTML = `<b>Page ${p.index + 1}</b><span><button class="btn ghost sm rot">↻ Rotate</button> <button class="btn danger sm del">🗑 Delete</button></span>`;
  const wrap = document.createElement("div");
  wrap.className = "pg";
  const canvas = document.createElement("canvas");
  const layer = document.createElement("div");
  layer.className = "layer";
  wrap.append(canvas, layer);
  pagesEl.append(bar, wrap);
  Object.assign(p, { bar, wrap, canvas, layer });

  bar.querySelector(".rot").onclick = async () => {
    if (layer.children.length && !confirm("Rotating removes the items you added on this page. Continue?")) return;
    layer.replaceChildren();
    p.extraRot = (p.extraRot + 90) % 360;
    await drawPage(p);
  };
  bar.querySelector(".del").onclick = (e) => {
    p.deleted = !p.deleted;
    wrap.classList.toggle("deleted", p.deleted);
    e.target.textContent = p.deleted ? "↩ Undo delete" : "🗑 Delete";
  };
  layer.addEventListener("pointerdown", (e) => {
    if (e.target !== layer) return;
    // stop the browser from moving focus away from the new text box we create
    if (mode !== "select") e.preventDefault();
    const r = layer.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (mode === "select") return select(null);
    if (mode === "text") addText(p, x, y);
    if (mode === "white") addWhite(p, x, y);
    if (mode === "image") { pendingImageAt = { p, x, y }; $("#imgpick").click(); }
  });
}

async function drawPage(p) {
  const rotation = (p.origRot + p.extraRot) % 360;
  const base = p.page.getViewport({ scale: 1, rotation });
  const width = Math.min(pagesEl.clientWidth || 800, 900);
  p.scale = width / base.width;
  p.viewport = p.page.getViewport({ scale: p.scale, rotation });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vp = p.page.getViewport({ scale: p.scale * dpr, rotation });
  p.canvas.width = Math.ceil(vp.width);
  p.canvas.height = Math.ceil(vp.height);
  p.wrap.style.width = p.viewport.width + "px";
  p.wrap.style.height = p.viewport.height + "px";
  p.bar.style.width = p.viewport.width + "px";
  await p.page.render({ canvas: p.canvas, viewport: vp }).promise;
}

// ---------- annotations ----------
function select(el) {
  if (selected && selected !== el) selected.classList.remove("sel");
  selected = el;
  el?.classList.add("sel");
}

function makeAnn(p, kind, x, y) {
  const el = document.createElement("div");
  el.className = `ann ${kind}`;
  el.dataset.kind = kind;
  el.style.left = x + "px"; el.style.top = y + "px";
  const x_ = document.createElement("button");
  x_.className = "x"; x_.textContent = "✕"; x_.title = "Remove"; x_.contentEditable = "false";
  x_.addEventListener("pointerdown", (e) => e.stopPropagation());
  x_.onclick = () => { el.remove(); selected = null; };
  el.append(x_);
  p.layer.append(el);
  enableDrag(el, p);
  return el;
}

function addText(p, x, y) {
  const size = Number($("#fsize").value), font = $("#ffont").value, color = $("#fcolor").value;
  const el = makeAnn(p, "text", x, y - size * p.scale * 0.6);
  const span = document.createElement("span");
  span.className = "t";
  span.contentEditable = "true";
  span.spellcheck = false;
  span.style.outline = "none";
  el.prepend(span);
  Object.assign(el.dataset, { size, font, color });
  el.style.fontSize = size * p.scale + "px";
  el.style.fontFamily = CSS_FONT[font];
  el.style.color = color;
  select(el);
  span.focus();
  span.addEventListener("blur", () => { if (!span.textContent.trim()) el.remove(); });
}

function addWhite(p, x, y) {
  const el = makeAnn(p, "white", x - 60, y - 12);
  el.style.width = "120px"; el.style.height = "24px";
  addResize(el, false);
  select(el);
  setMode("select");
}

$("#imgpick").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f || !pendingImageAt) return;
  const { p, x, y } = pendingImageAt;
  const bytes = new Uint8Array(await f.arrayBuffer());
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = Math.min(180, img.naturalWidth), h = (w * img.naturalHeight) / img.naturalWidth;
  const el = makeAnn(p, "image", x - w / 2, y - h / 2);
  el.style.width = w + "px"; el.style.height = h + "px";
  el._bytes = bytes; el._png = bytes[0] === 0x89;
  el.prepend(img);
  addResize(el, true);
  select(el);
  setMode("select");
});

function addResize(el, keepRatio) {
  const h = document.createElement("div");
  h.className = "rs";
  el.append(h);
  h.addEventListener("pointerdown", (e) => {
    e.stopPropagation(); e.preventDefault();
    const sx = e.clientX, sy = e.clientY, sw = el.offsetWidth, sh = el.offsetHeight;
    const move = (ev) => {
      let w = Math.max(10, sw + ev.clientX - sx), hh = Math.max(6, sh + ev.clientY - sy);
      if (keepRatio) hh = (w * sh) / sw;
      el.style.width = w + "px"; el.style.height = hh + "px";
    };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  });
}

function enableDrag(el, p) {
  el.addEventListener("pointerdown", (e) => {
    const editing = document.activeElement && el.contains(document.activeElement) && document.activeElement.isContentEditable;
    if (editing) return; // let the user place the cursor in the text
    e.preventDefault();
    select(el);
    const sx = e.clientX, sy = e.clientY, sl = el.offsetLeft, st = el.offsetTop;
    let moved = false;
    const move = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      el.style.left = Math.min(Math.max(sl + dx, -el.offsetWidth / 2), p.layer.clientWidth - 10) + "px";
      el.style.top = Math.min(Math.max(st + dy, -el.offsetHeight / 2), p.layer.clientHeight - 10) + "px";
    };
    const up = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up);
      if (!moved && el.dataset.kind === "text") el.querySelector(".t").focus();
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  });
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// ---------- save ----------
$("#save2").onclick = () => $("#save").click();
$("#save").onclick = async () => {
  const btn = $("#save");
  btn.disabled = true;
  try {
    if (pages.every((p) => p.deleted)) throw new Error("You deleted every page.");
    const doc = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()), { ignoreEncryption: true });
    const fonts = {};
    const font = async (name) => (fonts[name] ??= await doc.embedFont(StandardFonts[name]));
    for (const p of pages) {
      if (p.deleted) continue;
      const pg = doc.getPage(p.index);
      const total = (p.origRot + p.extraRot) % 360;
      pg.setRotation(degrees(total));
      const vp = p.viewport, s = p.scale, rot = degrees(total);
      for (const el of p.layer.querySelectorAll(".ann")) {
        const left = el.offsetLeft, top = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight;
        const [bx, by] = vp.convertToPdfPoint(left, top + h); // bottom-left as seen on screen
        if (el.dataset.kind === "white") {
          pg.drawRectangle({ x: bx, y: by, width: w / s, height: h / s, color: rgb(1, 1, 1), rotate: rot });
        } else if (el.dataset.kind === "image") {
          const img = el._png ? await doc.embedPng(el._bytes) : await doc.embedJpg(el._bytes);
          pg.drawImage(img, { x: bx, y: by, width: w / s, height: h / s, rotate: rot });
        } else if (el.dataset.kind === "text") {
          const text = el.querySelector(".t").innerText.replace(/ /g, " ");
          const size = Number(el.dataset.size), f = await font(el.dataset.font);
          const lines = text.split("\n");
          for (const [i, line] of lines.entries()) {
            if (!line) continue;
            try { f.encodeText(line); } catch {
              throw new Error(`"${line.slice(0, 20)}…" contains letters this font can't write. For now please use English letters, numbers and symbols.`);
            }
            const [x, y] = vp.convertToPdfPoint(left, top + (i * 1.2 + 0.95) * size * s);
            pg.drawText(line, { x, y, size, font: f, color: hexToRgb(el.dataset.color), rotate: rot });
          }
        }
      }
    }
    for (const p of [...pages].reverse()) if (p.deleted) doc.removePage(p.index);
    const out = await doc.save();
    downloadBlob(new Blob([out], { type: "application/pdf" }), baseName(file.name) + "-edited.pdf");
  } catch (e) {
    alert("Could not save: " + e.message);
  }
  btn.disabled = false;
};
