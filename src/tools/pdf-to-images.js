import JSZip from "jszip";
import { $, fileDrop, downloadBlob, baseName, setStatus } from "../common.js";
import { openPdf, renderPage, canvasToBlob } from "../pdfjs.js";

let file = null;
const status = $("#status"), go = $("#go");
fileDrop($("#drop"), {
  accept: "application/pdf,.pdf",
  onFiles: ([f]) => { file = f; go.disabled = false; setStatus(status, `Selected: ${f.name}`); },
});

go.onclick = async () => {
  go.disabled = true;
  try {
    const pdf = await openPdf(file);
    const type = $("#fmt").value, scale = Number($("#dpi").value);
    const ext = type === "image/png" ? "png" : "jpg";
    const name = baseName(file.name);
    const zip = new JSZip();
    let single = null;
    for (let n = 1; n <= pdf.numPages; n++) {
      setStatus(status, `Converting page ${n} of ${pdf.numPages}…`);
      const canvas = await renderPage(await pdf.getPage(n), scale);
      const blob = await canvasToBlob(canvas, type, 0.92);
      canvas.width = canvas.height = 0; // free memory
      if (pdf.numPages === 1) single = blob;
      else zip.file(`${name}-page-${String(n).padStart(3, "0")}.${ext}`, blob);
    }
    if (single) downloadBlob(single, `${name}.${ext}`);
    else downloadBlob(await zip.generateAsync({ type: "blob" }), `${name}-images.zip`);
    setStatus(status, `Done! ${pdf.numPages} page(s) converted.`);
  } catch (e) {
    setStatus(status, "Could not convert: " + e.message, true);
  }
  go.disabled = false;
};
