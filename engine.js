import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { zipSync } from "fflate";
import { pages } from "./catalog.js";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export async function reader(f) {
  const js = await import("pdfjs-dist");
  js.GlobalWorkerOptions.workerSrc = worker;
  const task = js.getDocument({
    data: new Uint8Array(await f.arrayBuffer()),
    isEvalSupported: false,
    standardFontDataUrl: "/standard_fonts/",
    cMapUrl: "/cmaps/",
    cMapPacked: true,
    wasmUrl: "/wasm/",
  });
  try {
    return await task.promise;
  } catch (e) {
    await task.destroy();
    throw e;
  }
}
export async function render(page, scale, gray = false) {
  const canvas = document.createElement("canvas");
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: Math.min(scale, 4000 / Math.max(base.width, base.height)),
  });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
  if (gray) {
    ctx.filter = "grayscale(1)";
    ctx.drawImage(canvas, 0, 0);
  }
  return canvas;
}
async function subset(src, indices) {
  if (!indices.length) throw Error("Keep at least one page.");
  const d = await PDFDocument.create();
  for (const page of await d.copyPages(src, indices)) d.addPage(page);
  return d.save();
}
import { rewrite, compare, recognize } from "./extras";
import { annotate } from "./drawing";
import { fromExcel, fromWord, officeExport, unicodePDF } from "./office";
export async function processFiles(o, progress = () => {}) {
  const {
    files,
    tool: { id },
    range,
    value,
    quality,
    angle,
  } = o;
  const f = files[0],
    name = f.name.replace(/\.[^.]+$/, "") + "-" + id;
  const file = (data, ext = "pdf") =>
    new File([data], name + "." + ext, {
      type: ext === "pdf" ? "application/pdf" : "application/octet-stream",
    });
  if (o.batch && files.length > 1) {
    const results = {};
    for (const [i, item] of files.entries()) {
      const prefix = i + 1 + " / " + files.length + " · ";
      progress(prefix + item.name);
      const result = await processFiles(
        { ...o, files: [item], batch: false },
        (s) => progress(prefix + s),
      );
      results[i + 1 + "-" + result.name.replace(/[/\\]/g, "_")] =
        new Uint8Array(await result.arrayBuffer());
    }
    return file(zipSync(results, { level: 0 }), "zip");
  }
  if (id === "certificate") {
    const { PDF, P12Signer } = await import("@libpdf/core");
    const signer = await P12Signer.create(
      new Uint8Array(await o.certificate.arrayBuffer()),
      o.password,
    );
    const doc = await PDF.load(new Uint8Array(await f.arrayBuffer()));
    const signed = await doc.sign({ signer, level: "B-B" });
    return file(signed.bytes);
  }
  if (id === "repair") {
    let repaired;
    try {
      repaired = await rewrite(f, id, "");
      if (!(await PDFDocument.load(repaired)).getPageCount()) throw Error();
    } catch {
      const bytes = new Uint8Array(await f.arrayBuffer());
      let recovered;
      try {
        recovered = await PDFDocument.load(bytes);
      } catch {
        // A truncated trailer can leave otherwise complete indirect objects intact.
        const marker = [101, 110, 100, 111, 98, 106];
        let end = bytes.length - marker.length;
        while (end > 0 && !marker.every((b, i) => bytes[end + i] === b)) end--;
        if (!end) throw Error("No complete PDF objects found.");
        recovered = await PDFDocument.load(
          bytes.subarray(0, end + marker.length),
        );
      }
      if (!recovered.getPageCount()) throw Error("No readable pages found.");
      repaired = await recovered.save();
    }
    return file(repaired);
  }
  if (
    ["protect", "unlock"].includes(id) ||
    (id === "compress" && quality === "keep")
  ) {
    const bytes = await rewrite(f, id, o.password);
    return file(
      id === "compress" && bytes.length >= f.size
        ? await f.arrayBuffer()
        : bytes,
    );
  }
  if (id === "compare") return file(await compare(files, progress));
  if (id === "ocr") return file(await recognize(f, o.lang, progress), "txt");
  if (["edit", "sign", "redact"].includes(id))
    return file(await annotate(f, o.marks, progress));
  if (id === "xlsx") return file(await fromExcel(f));
  if (id === "docx") return file(await fromWord(f));
  if (["word", "excel", "slides"].includes(id))
    return file(
      await officeExport(f, id, o.outputMode, progress),
      { word: "docx", excel: "xlsx", slides: "pptx" }[id],
    );
  const out = await PDFDocument.create(),
    archive = {};
  if (id === "merge") {
    if (files.length < 2) throw Error("Add at least two PDFs to merge.");
    for (const item of files) {
      const d = await PDFDocument.load(await item.arrayBuffer());
      for (const p of await out.copyPages(d, d.getPageIndices()))
        out.addPage(p);
    }
    return file(await out.save());
  }
  if (id === "images") {
    for (const item of files) {
      const bytes = await item.arrayBuffer();
      const img = /\.png$/i.test(item.name)
        ? await out.embedPng(bytes)
        : await out.embedJpg(bytes);
      const size = img.scaleToFit(595, 842);
      out.addPage([size.width, size.height]).drawImage(img, size);
    }
    return file(await out.save());
  }
  if (id === "txt") {
    const text = await f.text();
    if (/[^\x00-\xff]/.test(text)) return file(await unicodePDF(text));
    if (!text.trim()) throw Error("No text found.");
    const font = await out.embedFont(StandardFonts.Helvetica);
    let p = out.addPage(),
      top = 790;
    for (const row of text.replace(/\t/g, "    ").split(/\r?\n/)) {
      let line = "";
      const write = () => {
        if (top < 45) {
          p = out.addPage();
          top = 790;
        }
        p.drawText(line, { x: 45, y: top, font, size: 12 });
        top -= 17;
        line = "";
      };
      for (const token of row.match(/\S{1,35}|\s+/g) ?? []) {
        if (font.widthOfTextAtSize(line + token, 12) > 500) write();
        line += token;
      }
      write();
    }
    return file(await out.save());
  }
  if (["text", "jpg", "png", "compress", "gray"].includes(id)) {
    const src = await reader(f);
    try {
      const blocks = [];

      for (let i = 1; i <= src.numPages; i++) {
        progress("Page " + i + " of " + src.numPages);
        const p = await src.getPage(i);
        if (id === "text") {
          blocks.push(
            (await p.getTextContent()).items
              .map((t) => (t.str || "") + (t.hasEOL ? "\n" : " "))
              .join(""),
          );
          continue;
        }
        const v = p.getViewport({ scale: 1 });
        const c = await render(
          p,
          id === "compress" ? +quality : 2,
          id === "gray",
        );
        const blob = await new Promise((resolve) =>
          c.toBlob(
            resolve,
            id === "png" ? "image/png" : "image/jpeg",
            id === "compress" ? 0.42 + quality * 0.2 : 0.92,
          ),
        );
        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (id === "jpg" || id === "png") {
          if (src.numPages === 1) return file(bytes, id);
          archive["page-" + String(i).padStart(4, "0") + "." + id] = bytes;
        } else
          out
            .addPage([v.width, v.height])
            .drawImage(await out.embedJpg(bytes), {
              width: v.width,
              height: v.height,
            });
        c.width = 0;
        p.cleanup();
      }
      if (blocks.length) {
        const text = blocks.join("\n\n");
        if (!text.trim()) throw Error("No selectable text found. Try OCR PDF.");
        return file(text, "txt");
      }
      if (Object.keys(archive).length)
        return file(zipSync(archive, { level: 0 }), "zip");
      return file(await out.save());
    } finally {
      await src.loadingTask.destroy();
    }
  }
  const d = await PDFDocument.load(await f.arrayBuffer(), {
    updateMetadata: false,
  });
  const all = d.getPages(),
    sel =
      id === "order" && o.order?.length ? o.order : pages(range, all.length);
  if (id === "info")
    return file(
      JSON.stringify(
        {
          title: d.getTitle(),
          author: d.getAuthor(),
          creator: d.getCreator(),
          subject: d.getSubject(),
          pages: all.map((p) => ({
            ...p.getSize(),
            rotation: p.getRotation().angle,
          })),
        },
        null,
        2,
      ),
      "json",
    );
  if (id === "split") {
    for (const i of sel) {
      progress("Splitting page " + (i + 1));
      archive["page-" + (i + 1) + ".pdf"] = await subset(d, [i]);
    }
    return file(zipSync(archive, { level: 0 }), "zip");
  }
  if (["order", "reverse", "extract", "remove"].includes(id)) {
    if (id === "remove" && !range.trim())
      throw Error("Choose pages to remove.");
    return file(
      await subset(
        d,
        id === "remove"
          ? d.getPageIndices().filter((i) => !sel.includes(i))
          : id === "reverse"
            ? sel.reverse()
            : sel,
      ),
    );
  }
  if (id === "flat") d.getForm().flatten();
  if (id === "water" && !value.trim())
    throw Error("Enter the text to place on your PDF.");

  const font = ["number", "water"].includes(id)
    ? await d.embedFont(StandardFonts.Helvetica)
    : null;
  for (const [i, p] of all.entries()) {
    const { width: w, height: h, x: left, y: bottom } = p.getCropBox();
    if (id === "rotate" && sel.includes(i))
      p.setRotation(degrees((p.getRotation().angle + Number(angle)) % 360));
    if (id === "crop") {
      const margin = Number(o.margin);
      if (!(margin > 0 && 2 * margin < Math.min(w, h)))
        throw Error("Choose a smaller positive margin.");
      p.setCropBox(
        left + margin,
        bottom + margin,
        w - 2 * margin,
        h - 2 * margin,
      );
    }
    if (id === "number" || id === "water") {
      const label = id === "number" ? i + 1 + " / " + all.length : value;
      const rot = ((p.getRotation().angle % 360) + 360) % 360;
      const W = rot % 180 ? h : w,
        H = rot % 180 ? w : h;
      const size = Math.min(
        id === "number" ? 11 : 54,
        (W * 0.9) / font.widthOfTextAtSize(label, 1),
      );
      const width = font.widthOfTextAtSize(label, size);
      const a = (W - width) / 2;
      const b = id === "number" ? 18 : H / 2;
      const [u, v] = {
        0: [a, b],
        90: [w - b, a],
        180: [w - a, h - b],
        270: [b, h - a],
      }[rot];
      p.drawText(label, {
        font,
        size,
        x: left + u,
        y: bottom + v,
        rotate: degrees(rot),
        color: rgb(0.08, 0.13, 0.24),
        opacity: id === "water" ? 0.27 : 1,
      });
    }
  }
  return file(await d.save());
}
