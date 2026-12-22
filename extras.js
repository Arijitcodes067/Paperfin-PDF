import { PDFDocument } from "pdf-lib";
import { reader, render } from "./engine";

export async function rewrite(f, id, password) {
  if (["protect", "unlock"].includes(id) && !password)
    throw Error("Enter a password.");
  if (
    id === "protect" &&
    (new TextEncoder().encode(password).length > 127 || password === "--")
  )
    throw Error("Choose another password up to 127 UTF-8 bytes.");
  const bytes = await f.arrayBuffer();
  const w = new Worker(new URL("./qpdf.worker.js", import.meta.url), {
    type: "module",
  });
  try {
    return await new Promise((resolve, reject) => {
      const fail = () =>
        reject(
          Error(
            id === "unlock"
              ? "Check your password and PDF."
              : "Could not rewrite this PDF. Check the file and try again.",
          ),
        );
      w.onerror = fail;
      w.onmessage = ({ data }) => (data ? resolve(data) : fail());
      w.postMessage({ id, password, bytes }, [bytes]);
    });
  } finally {
    w.terminate();
  }
}
export async function recognize(f, lang, progress) {
  const { createWorker } = await import("tesseract.js");
  const src = await reader(f);
  let worker;
  try {
    const base = location.origin + "/ocr/";
    let i = 1;
    worker = await createWorker(lang, 1, {
      langPath: base.slice(0, -1),
      workerPath: base + "worker.min.js",
      corePath: base + "tesseract-core-lstm.wasm.js",
      workerBlobURL: false,
      logger: (e) =>
        progress(
          "Page " +
            i +
            " · " +
            e.status +
            " " +
            Math.round(e.progress * 100) +
            "%",
        ),
    });
    const results = [];
    for (; i <= src.numPages; i++) {
      const p = await src.getPage(i),
        c = await render(p, 2.5);
      const { data } = await worker.recognize(c);
      results.push(data.text);
      c.width = 0;
      p.cleanup();
    }
    if (!results.join("").trim())
      throw Error(
        "No text detected. Try a clearer scan or a different language.",
      );
    return results.join("\n\n");
  } finally {
    await worker?.terminate();
    await src.loadingTask.destroy();
  }
}
export async function compare(files, progress) {
  if (files.length !== 2)
    throw Error("Choose two PDFs in order, original then revised.");
  const a = await reader(files[0]);
  let b;
  try {
    b = await reader(files[1]);
    const out = await PDFDocument.create();
    for (let i = 1; i <= Math.max(a.numPages, b.numPages); i++) {
      progress("Comparing page " + i);
      const pics = await Promise.all(
        [a, b].map(async (d) =>
          i > d.numPages ? null : render(await d.getPage(i), 1.3),
        ),
      );
      const w = Math.max(...pics.map((c) => c?.width || 0)),
        h = Math.max(...pics.map((c) => c?.height || 0));
      const pixels = pics.map((c) => {
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, w, h);
        if (c) ctx.drawImage(c, 0, 0);
        return ctx.getImageData(0, 0, w, h);
      });
      const [x, y] = pixels.map((img) => img.data);
      let changed =
        !pics[0] ||
        !pics[1] ||
        pics[0].width !== pics[1].width ||
        pics[0].height !== pics[1].height;
      for (let j = 0; j < x.length; j += 4) {
        if (
          Math.abs(x[j] - y[j]) > 30 ||
          Math.abs(x[j + 1] - y[j + 1]) > 30 ||
          Math.abs(x[j + 2] - y[j + 2]) > 30
        ) {
          changed = true;
          const removed =
            x[j] + x[j + 1] + x[j + 2] < y[j] + y[j + 1] + y[j + 2];
          x[j] = removed ? 218 : 0;
          x[j + 1] = removed ? 24 : 135;
          x[j + 2] = removed ? 61 : 95;
        } else for (let k = 0; k < 3; k++) x[j + k] = 165 + x[j + k] * 0.35;
      }
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      cv.getContext("2d").putImageData(pixels[0], 0, 0);
      const W = 600,
        H = (h * W) / w,
        p = out.addPage([W, H + 44]);
      p.drawText(
        "Page " +
          i +
          "   /   " +
          (!pics[0]
            ? "Added page"
            : !pics[1]
              ? "Removed page"
              : changed
                ? "Changed"
                : "No visible change") +
          "     |     Red = removed     Green = added",
        { x: 14, y: H + 16, size: 12 },
      );
      p.drawImage(await out.embedPng(cv.toDataURL()), { width: W, height: H });
    }
    return out.save();
  } finally {
    await a.loadingTask.destroy();
    await b?.loadingTask.destroy();
  }
}
