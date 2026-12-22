import { PDFDocument } from "pdf-lib";
import { reader, render } from "./engine";
import "@fontsource/noto-sans-bengali/bengali-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";

export const family =
  '"DM Sans Variable","Noto Sans Bengali","Noto Sans Devanagari",sans-serif';
export async function fonts() {
  await Promise.all([
    document.fonts.load('16px "Noto Sans Bengali"', "অ"),
    document.fonts.load('16px "Noto Sans Devanagari"', "अ"),
    document.fonts.load('16px "DM Sans Variable"'),
  ]);
}

async function canvasPage(doc, canvas) {
  const img = await doc.embedPng(
    await (
      await new Promise((resolve) => canvas.toBlob(resolve))
    ).arrayBuffer(),
  );
  const width = canvas.width / 2,
    height = canvas.height / 2;
  doc.addPage([width, height]).drawImage(img, { width, height });
  canvas.width = 0;
}
function sheet(w, h) {
  const c = document.createElement("canvas");
  c.width = w * 2;
  c.height = h * 2;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#182237";
  ctx.font = "12px " + family;
  return ctx;
}

export async function unicodePDF(text) {
  await fonts();
  const doc = await PDFDocument.create();
  let ctx = sheet(595, 842),
    y = 52;
  const line = async (s) => {
    if (y > 800) {
      await canvasPage(doc, ctx.canvas);
      ctx = sheet(595, 842);
      y = 52;
    }
    ctx.fillText(s, 40, y);
    y += 20;
  };
  for (const row of text.split(/\r?\n/)) {
    let current = "";
    for (const { segment } of new Intl.Segmenter().segment(row)) {
      if (ctx.measureText(current + segment).width > 510) {
        await line(current);
        current = "";
      }
      current += segment;
    }
    await line(current);
  }
  await canvasPage(doc, ctx.canvas);
  return doc.save();
}
export async function fromWord(f) {
  const { renderAsync } = await import("docx-preview");
  const capture = (await import("html2canvas-pro")).default;
  const out = await PDFDocument.create(),
    root = document.createElement("div");
  root.style.cssText =
    "position:absolute;left:-20000px;top:0;background:white;color:black;width:max-content;";
  document.body.append(root);
  try {
    await renderAsync(await f.arrayBuffer(), root, null, {
      inWrapper: false,
      className: "paperdoc",
      renderAltChunks: false,
      useBase64URL: true,
      ignoreLastRenderedPageBreak: false,
    });
    await fonts();
    await document.fonts.ready;
    for (const section of root.querySelectorAll("section.paperdoc")) {
      const w = section.offsetWidth,
        h =
          parseFloat(getComputedStyle(section).minHeight) ||
          section.offsetHeight;
      if (!w || !h) continue;
      for (let y = 0; y < section.scrollHeight - 1; y += h) {
        const canvas = await capture(section, {
          scale: 1.5,
          width: w,
          height: h,
          y,
          backgroundColor: "#ffffff",
          logging: false,
        });
        const img = await out.embedPng(canvas.toDataURL());
        out
          .addPage([w * 0.75, h * 0.75])
          .drawImage(img, { width: w * 0.75, height: h * 0.75 });
        canvas.width = 0;
      }
    }
    if (!out.getPageCount()) throw Error("No Word pages found.");
    return out.save();
  } finally {
    root.remove();
  }
}
async function workbook() {
  const Excel = (await import("exceljs")).default;
  return new Excel.Workbook();
}
export async function fromExcel(f) {
  const book = await workbook();
  await book.xlsx.load(await f.arrayBuffer());
  await fonts();
  const out = await PDFDocument.create();
  for (const ws of book.worksheets) {
    if (ws.state !== "visible") continue;
    const rows = [];
    ws.eachRow((r) => {
      if (!r.hidden) rows.push(r);
    });
    const columns = Array.from(
      { length: ws.columnCount },
      (_, i) => i + 1,
    ).filter((i) => !ws.getColumn(i).hidden);
    for (let start = 0; start < columns.length; start += 7) {
      const cols = columns.slice(start, start + 7),
        cw = 780 / cols.length;
      for (let r = 0; r < rows.length; r += 20) {
        const ctx = sheet(842, 595);
        ctx.font = "bold 16px " + family;
        ctx.fillText(ws.name, 30, 33);
        rows.slice(r, r + 20).forEach((row, j) =>
          cols.forEach((col, i) => {
            const cell = row.getCell(col),
              x = 30 + i * cw,
              y = 50 + 25 * j;
            ctx.fillStyle = !r && !j ? "#233e54" : j % 2 ? "#f1f5fa" : "#fff";
            ctx.fillRect(x, y, cw, 25);
            ctx.strokeStyle = "#dbe2eb";
            ctx.strokeRect(x, y, cw, 25);
            ctx.font = (cell.font?.bold ? "bold " : "") + "11px " + family;
            ctx.fillStyle = !r && !j ? "white" : "#162940";
            ctx.fillText(cell.text, x + 5, y + 16, cw - 10);
          }),
        );
        await canvasPage(out, ctx.canvas);
      }
    }
  }
  if (!out.getPageCount()) throw Error("No visible cells in this workbook.");
  return out.save();
}
function lines(items) {
  const rows = [];
  for (const t of items
    .filter((t) => t.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const y = t.transform[5];
    if (!rows.length || Math.abs(rows.at(-1).y - y) > 3)
      rows.push({ y, items: [] });
    rows.at(-1).items.push(t);
  }
  return rows.map(({ items }) => {
    const cells = [];
    let end = -Infinity;
    for (const t of items.sort((a, b) => a.transform[4] - b.transform[4])) {
      const x = t.transform[4];
      if (x - end > Math.max(t.height, 9)) cells.push({ ...t });
      else cells.at(-1).str += " " + t.str;
      end = x + t.width;
    }
    return cells;
  });
}
export async function officeExport(f, id, mode, progress) {
  const src = await reader(f);
  try {
    const book = id === "excel" ? await workbook() : null;
    const deck =
      id === "slides" ? new (await import("pptxgenjs")).default() : null;
    const word = id === "word" ? await import("docx") : null;
    const sections = [];
    let content = false;
    for (let i = 1; i <= src.numPages; i++) {
      progress("Exporting page " + i + " of " + src.numPages);
      const p = await src.getPage(i),
        v = p.getViewport({ scale: 1 });
      const rows = lines((await p.getTextContent()).items);
      const slide = deck?.addSlide();
      if (rows.length) content = true;
      if (book) {
        const ws = book.addWorksheet("Page " + i);
        for (const cells of rows)
          ws.addRow(
            cells
              .flatMap((t) => t.str.trim().split(/\s{2,}|\t/))
              .map((s) => (/^-?(0|[1-9]\d{0,12})(\.\d+)?$/.test(s) ? +s : s)),
          );
        ws.columns.forEach((col) => {
          col.width = 24;
        });
        ws.getRow(1).font = { bold: true };
      } else if (mode === "visual" || !rows.length) {
        const c = await render(p, 1.6),
          png = c.toDataURL();
        content = true;
        if (slide) {
          const k = Math.min(10 / v.width, 5.625 / v.height),
            w = k * v.width,
            h = k * v.height;
          slide.addImage({
            data: png,
            x: (10 - w) / 2,
            y: (5.625 - h) / 2,
            w,
            h,
          });
        } else {
          const k = Math.min(595 / v.width, 820 / v.height);
          sections.push({
            children: [
              new word.Paragraph({
                children: [
                  new word.ImageRun({
                    type: "png",
                    data: png,
                    transformation: {
                      width: v.width * k,
                      height: v.height * k,
                    },
                  }),
                ],
              }),
            ],
          });
        }
        c.width = 0;
      } else if (slide) {
        const k = Math.min(9.8 / v.width, 5.4 / v.height);
        for (const row of rows)
          for (const t of row) {
            const [x, y] = v.convertToViewportPoint(
              t.transform[4],
              t.transform[5],
            );
            slide.addText(t.str, {
              x: 0.1 + x * k,
              y: 0.1 + (y - t.height) * k,
              w: Math.max(0.2, (t.width + 10) * k),
              h: t.height * k * 1.3,
              fontSize: Math.max(2, t.height * k * 70),
              margin: 0,
              wrap: false,
            });
          }
      } else {
        sections.push({
          children: rows.map(
            (cells) =>
              new word.Paragraph({
                children: cells.map(
                  (t, j) =>
                    new word.TextRun({
                      text: (j ? "    " : "") + t.str,
                      size: Math.round(Math.min(72, Math.max(8, t.height)) * 2),
                      bold: t.height > 15,
                    }),
                ),
              }),
          ),
        });
      }
      p.cleanup();
    }
    if (!content) throw Error("No table text detected. Try OCR for scans.");
    if (book) return book.xlsx.writeBuffer();
    if (deck) return deck.write({ outputType: "blob" });
    return word.Packer.toBlob(new word.Document({ sections }));
  } finally {
    await src.loadingTask.destroy();
  }
}
