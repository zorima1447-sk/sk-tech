// QR code generator: link, text, WhatsApp, WiFi, phone, email, contact card, small files.
import QRCode from "qrcode";
import { $, $$, downloadBlob, fmtSize } from "../common.js";

const FILE_LIMIT = 2000; // bytes of text that still make a phone-readable QR code
let kind = "url", fileText = "";

const FORMS = {
  url: `<label for="f-url">Website or file link</label><input id="f-url" placeholder="https://example.com or a Google Drive link" autocomplete="off">`,
  text: `<label for="f-text">Text</label><textarea id="f-text" rows="4" placeholder="Any text"></textarea>`,
  wa: `<div class="row"><div><label for="f-wa">WhatsApp number</label><input id="f-wa" inputmode="tel" placeholder="0300 1234567"></div></div>
       <label for="f-wamsg">Message (optional)</label><textarea id="f-wamsg" rows="2" placeholder="Assalam o Alaikum, I want to order…"></textarea>`,
  wifi: `<div class="row"><div><label for="f-ssid">WiFi name</label><input id="f-ssid" autocomplete="off"></div>
       <div><label for="f-pass">Password</label><input id="f-pass" autocomplete="off"></div>
       <div><label for="f-sec">Security</label><select id="f-sec"><option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">No password</option></select></div></div>`,
  tel: `<label for="f-tel">Phone number</label><input id="f-tel" inputmode="tel" placeholder="0300 1234567">`,
  email: `<div class="row"><div><label for="f-to">Email address</label><input id="f-to" inputmode="email" placeholder="info@example.com"></div>
       <div><label for="f-sub">Subject (optional)</label><input id="f-sub"></div></div>
       <label for="f-body">Message (optional)</label><textarea id="f-body" rows="2"></textarea>`,
  vcard: `<div class="row"><div><label for="v-name">Full name</label><input id="v-name"></div>
       <div><label for="v-tel">Phone</label><input id="v-tel" inputmode="tel"></div>
       <div><label for="v-mail">Email</label><input id="v-mail" inputmode="email"></div>
       <div><label for="v-org">Company</label><input id="v-org"></div>
       <div><label for="v-web">Website</label><input id="v-web"></div></div>`,
  file: `<div class="drop" id="f-drop"><input type="file"><div class="ico">📁</div><b>Choose a file</b><div class="small muted">Small text files (up to ${FILE_LIMIT / 1000} KB) go straight into the QR code.</div></div>
       <p class="note" id="f-msg" hidden></p>
       <label for="f-link">…or paste the share link of a bigger file (Google Drive, Dropbox)</label><input id="f-link" placeholder="https://drive.google.com/…" autocomplete="off">`,
};

const val = (id) => ($(id)?.value || "").trim();
/** Pakistani local numbers (03xx…) -> international digits (923xx…) */
const intl = (n) => { let d = n.replace(/[^\d+]/g, "").replace(/^\+/, ""); if (/^03\d{9}$/.test(d)) d = "92" + d.slice(1); if (/^0092/.test(d)) d = d.slice(2); return d; };
const wifiEsc = (s) => s.replace(/([\\;,:"])/g, "\\$1");

function content() {
  switch (kind) {
    case "url": { const u = val("#f-url"); return u && !/^[a-z]+:/i.test(u) ? "https://" + u : u; }
    case "text": return $("#f-text")?.value || "";
    case "wa": { const n = intl(val("#f-wa")); if (!n) return ""; const m = val("#f-wamsg"); return `https://wa.me/${n}${m ? "?text=" + encodeURIComponent(m) : ""}`; }
    case "wifi": { const s = val("#f-ssid"); if (!s) return ""; const t = $("#f-sec").value; return `WIFI:T:${t};S:${wifiEsc(s)};${t === "nopass" ? "" : `P:${wifiEsc($("#f-pass").value)};`};`; }
    case "tel": { const n = val("#f-tel"); return n ? "tel:+" + intl(n) : ""; }
    case "email": { const to = val("#f-to"); if (!to) return ""; const q = new URLSearchParams(); if (val("#f-sub")) q.set("subject", val("#f-sub")); if (val("#f-body")) q.set("body", val("#f-body")); const qs = q.toString().replace(/\+/g, "%20"); return `mailto:${to}${qs ? "?" + qs : ""}`; }
    case "vcard": {
      const name = val("#v-name"); if (!name) return "";
      return ["BEGIN:VCARD", "VERSION:3.0", `N:;${name}`, `FN:${name}`, val("#v-tel") && `TEL;TYPE=CELL:${val("#v-tel")}`, val("#v-mail") && `EMAIL:${val("#v-mail")}`,
        val("#v-org") && `ORG:${val("#v-org")}`, val("#v-web") && `URL:${val("#v-web")}`, "END:VCARD"].filter(Boolean).join("\n");
    }
    case "file": return val("#f-link") || fileText;
    default: return "";
  }
}

const opts = () => ({ width: +$("#size").value, margin: 2, errorCorrectionLevel: $("#ecl").value, color: { dark: $("#fg").value, light: $("#bg").value } });

async function draw() {
  const text = content();
  const ok = !!text;
  $("#png").disabled = $("#svg").disabled = !ok;
  if (!ok) { $("#qr").getContext("2d").clearRect(0, 0, $("#qr").width, $("#qr").height); $("#qinfo").textContent = "Fill in the details above."; return; }
  try {
    await QRCode.toCanvas($("#qr"), text, opts());
    $("#qinfo").textContent = `${text.length} characters · scan with any phone camera`;
  } catch {
    $("#png").disabled = $("#svg").disabled = true;
    $("#qinfo").textContent = "Too much data for one QR code — shorten the text, choose “Low” error correction, or use a link.";
  }
}

function setKind(k) {
  kind = k; fileText = "";
  $$("#kinds button").forEach((b) => b.classList.toggle("on", b.dataset.k === k));
  $("#form").innerHTML = FORMS[k];
  $$("#form input, #form textarea, #form select").forEach((e) => e.addEventListener("input", draw));
  if (k === "file") setupFile();
  draw();
}

function setupFile() {
  const drop = $("#f-drop"), input = drop.querySelector("input");
  drop.onclick = (e) => { if (e.target !== input) input.click(); };
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    const msg = $("#f-msg"); msg.hidden = false;
    const isText = /^text\/|json|xml|csv|vcard|calendar/.test(f.type) || /\.(txt|csv|json|vcf|ics|md|html?)$/i.test(f.name);
    if (isText && f.size <= FILE_LIMIT) {
      fileText = await f.text();
      msg.textContent = `✅ “${f.name}” (${fmtSize(f.size)}) is inside the QR code. Scanning it shows the file's text.`;
    } else {
      fileText = "";
      msg.textContent = `“${f.name}” is ${fmtSize(f.size)} — too big to fit inside a QR code (only ~${FILE_LIMIT / 1000} KB of text fits). Upload it to Google Drive or Dropbox, set sharing to “Anyone with the link”, and paste the link below.`;
    }
    draw();
  };
}

$$("#kinds button").forEach((b) => b.addEventListener("click", () => setKind(b.dataset.k)));
["#fg", "#bg", "#size", "#ecl"].forEach((id) => $(id).addEventListener("input", draw));
$("#png").onclick = () => $("#qr").toBlob((b) => downloadBlob(b, `qr-${kind}.png`), "image/png");
$("#svg").onclick = async () => downloadBlob(new Blob([await QRCode.toString(content(), { ...opts(), type: "svg" })], { type: "image/svg+xml" }), `qr-${kind}.svg`);
setKind("url");
