import { $, $$ } from "../common.js";

// Direct download links for the installers (set in Vercel: VITE_EXE_URL, VITE_APK_URL).
// Defaults: the newest GitHub Release (built automatically by .github/workflows/apps.yml).
const REL = "https://github.com/zorima1447-sk/sk-tech/releases/latest/download/";
const LINKS = {
  exe: import.meta.env.VITE_EXE_URL || REL + "SK-Tech-Setup.exe",
  apk: import.meta.env.VITE_APK_URL || REL + "SK-Tech.apk",
};
$$(".dl").forEach((el) => {
  const url = LINKS[el.dataset.kind];
  if (url) el.querySelector("a").href = url;
  else el.innerHTML = `<p class="small muted">⏳ ${el.dataset.kind === "exe" ? ".exe installer" : ".apk file"} coming soon — use “Install” below meanwhile.</p>`;
});

// Show the visitor's own device first.
const ua = navigator.userAgent;
const os = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios"
  : /Android/.test(ua) ? "android" : /Windows/.test(ua) ? "windows" : "";
const mine = os && $(`[data-os="${os}"]`);
if (mine) { mine.style.borderColor = "var(--blue)"; mine.parentElement.prepend(mine); }

// Browser install (Chrome / Edge / Android).
let deferred = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; });
addEventListener("appinstalled", () => { $("#msg").textContent = "✅ SK Tech is installed. You can open it from your apps."; });
$$(".install").forEach((b) => b.addEventListener("click", async () => {
  if (matchMedia("(display-mode: standalone)").matches) { $("#msg").textContent = "SK Tech is already installed on this device."; return; }
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; return; }
  b.nextElementSibling.style.fontWeight = "600";
  $("#msg").textContent = "Use your browser menu to install (see the steps under the button).";
}));
