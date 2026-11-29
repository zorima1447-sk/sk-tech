// SK Tech for Windows: the website's tools packed into a desktop app (works offline).
// Updates: checks GitHub Releases on start, downloads in the background, then asks to restart.
const { app, BrowserWindow, protocol, net, shell, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "app"); // the built website (APP_BUILD=1)

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath).replace(/\/+$/, "") || "/";
  for (const cand of [clean, clean + ".html", path.posix.join(clean, "index.html")]) {
    const file = path.normalize(path.join(ROOT, cand));
    if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  return null;
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 380, minHeight: 500,
    title: "SK Tech", icon: path.join(__dirname, "icon.png"), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // links to other websites open in the normal browser
  const external = (url) => !url.startsWith("app://");
  win.webContents.setWindowOpenHandler(({ url }) => { if (external(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (external(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.loadURL("app://sk/index.html");
}

function setupUpdates() {
  if (!app.isPackaged) return;
  let autoUpdater;
  try { ({ autoUpdater } = require("electron-updater")); } catch { return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-downloaded", async (info) => {
    const { response } = await dialog.showMessageBox(win, {
      type: "info", buttons: ["Restart now / ابھی", "Later / بعد میں"], defaultId: 0, cancelId: 1,
      title: "Update ready",
      message: `SK Tech ${info.version} is ready.`,
      detail: "Restart now to use the new version. (It will also be installed automatically the next time you close the app.)",
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
  autoUpdater.on("error", () => { /* offline or GitHub unreachable: try again next start */ });
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 6 * 3600 * 1000);
}

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const file = resolveFile(new URL(req.url).pathname);
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response("Not found", { status: 404 });
  });
  createWindow();
  setupUpdates();
  app.on("activate", () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
