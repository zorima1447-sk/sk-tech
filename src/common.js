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

// ---- Android app: links to other websites (downloads, sources) open in the phone's browser ----
if (window.Capacitor?.isNativePlatform?.()) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (/^https?:$/.test(url.protocol) && url.origin !== location.origin) {
      e.preventDefault();
      openOutside(url.href);
    }
  });
}

// ---- Android app: tell the user when a newer version is available ----
const APP_VERSION = import.meta.env.VITE_APP_VERSION;
if (APP_VERSION && window.Capacitor?.isNativePlatform?.()) checkAppUpdate();

async function checkAppUpdate() {
  const KEY = "sktech-update-check";
  try {
    const last = JSON.parse(localStorage.getItem(KEY) || "null");
    let latest = last && Date.now() - last.t < 6 * 3600 * 1000 ? last.v : null;
    if (!latest) {
      const r = await fetch("https://api.github.com/repos/zorima1447-sk/sk-tech/releases/latest", { headers: { Accept: "application/vnd.github+json" } });
      if (!r.ok) return;
      latest = String((await r.json()).tag_name || "").replace(/^v/, "");
      localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), v: latest }));
    }
    if (!newer(latest, APP_VERSION) || sessionStorage.getItem("sktech-update-hidden") === latest) return;
    const bar = document.createElement("div");
    bar.className = "update-bar";
    bar.innerHTML = `<span>🔔 New version ${latest} is available <span class="urdu" style="display:inline;color:inherit">— نیا ورژن</span></span>
      <button class="btn sm upd" type="button">Update</button>
      <button class="btn ghost sm" type="button" aria-label="Later">✕</button>`;
    bar.querySelector(".upd").onclick = () => openOutside("https://github.com/zorima1447-sk/sk-tech/releases/latest/download/SK-Tech.apk");
    bar.querySelector("button.ghost").onclick = () => { sessionStorage.setItem("sktech-update-hidden", latest); bar.remove(); };
    document.body.prepend(bar);
  } catch { /* offline: check again next time */ }
}

/** Android app: the WebView cannot download files itself, so open the link in the
 *  phone's browser (Chrome), which downloads the APK and offers to install it. */
export function openOutside(url) {
  const cap = window.Capacitor;
  try {
    if (cap?.isNativePlatform?.()) { cap.registerPlugin("Browser").open({ url }); return; }
  } catch { /* fall back below */ }
  window.open(url, "_blank");
}

/** true if version a (e.g. "1.0.12") is newer than b */
export function newer(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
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

/**
 * Save a file. Android app: Android's "Save as" screen (choose folder + name).
 * Windows app: Electron shows its "Save as" window for every download.
 * Browsers: normal download (Downloads folder) plus a message saying so.
 */
export function downloadBlob(blob, name) {
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) return saveInApp(cap, blob, name);
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast(/Electron/.test(navigator.userAgent) ? `💾 Choose where to save ${name}` : `⬇ ${name} — saved in your Downloads folder`);
}

/** Android app: write the file to the app cache, then let the user pick folder + name. */
async function saveInApp(cap, blob, name) {
  const Filesystem = cap.registerPlugin("Filesystem");
  const data = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]); r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: "CACHE" });
  try {
    const res = await cap.registerPlugin("SaveAs").save({ source: uri, name, mimeType: blob.type || "application/octet-stream" });
    toast(res.saved ? `✅ Saved: ${res.name || name}` : "Not saved (cancelled).");
    return;
  } catch (e) {
    // older app without the SaveAs plugin: offer the share sheet instead
    if (!String(e?.message || e).includes("not implemented")) { toast(String(e?.message || e)); return; }
  }
  try { await cap.registerPlugin("Share").share({ title: name, files: [uri] }); } catch { /* closed */ }
}

/** Small message at the bottom of the screen. */
export function toast(msg, ms = 4500) {
  let el = document.getElementById("sk-toast");
  if (!el) {
    el = Object.assign(document.createElement("div"), { id: "sk-toast" });
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), ms);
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
