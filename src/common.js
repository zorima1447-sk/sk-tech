// Shared behaviour for every page: menu, active tab, app install, offline support.
const btn = document.querySelector(".menu-btn");
const nav = document.querySelector(".nav");
btn?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(open));
});
const path = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "").replace(/\/$/, "") || "/";
document.querySelectorAll(".nav a").forEach((a) => {
  const n = a.dataset.nav;
  if (n === "/" ? path === "/" : path === n || path.startsWith(n + "/")) a.classList.add("active");
});
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

// ---- helpers used by the tools ----
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export function num(id) {
  const v = parseFloat(String($(id).value).replace(/,/g, ""));
  return Number.isFinite(v) ? v : 0;
}

export function money(n, digits = 2) {
  return Number(n).toLocaleString("en-PK", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function baseName(name) { return name.replace(/\.[^.]+$/, ""); }

export function setStatus(el, msg, isError = false) {
  el.textContent = msg;
  el.classList.toggle("err", isError);
}

/** Turn a .drop element into a file picker with drag & drop. */
export function fileDrop(el, { accept, multiple = false, onFiles }) {
  const input = el.querySelector("input[type=file]");
  if (accept) input.accept = accept;
  input.multiple = multiple;
  el.addEventListener("click", (e) => { if (e.target !== input) input.click(); });
  el.addEventListener("dragover", (e) => { e.preventDefault(); el.classList.add("over"); });
  el.addEventListener("dragleave", () => el.classList.remove("over"));
  el.addEventListener("drop", (e) => {
    e.preventDefault(); el.classList.remove("over");
    const files = [...e.dataTransfer.files];
    if (files.length) onFiles(multiple ? files : [files[0]]);
  });
  input.addEventListener("change", () => { if (input.files.length) onFiles([...input.files]); input.value = ""; });
}

export function fmtSize(bytes) {
  return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
}
