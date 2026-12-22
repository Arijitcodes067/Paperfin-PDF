import { reader, render } from "./engine";
import { PDFDocument } from "pdf-lib";
import { family, fonts } from "./office";

export function paint(canvas, marks, num) {
  const ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  for (const m of marks.filter((m) => m.page === num)) {
    const [x, y] = m.points[0],
      [u, v] = m.points.at(-1);
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = m.color;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.lineWidth = (w * m.size) / 3000;
    if (m.mode === "Draw") {
      ctx.beginPath();
      ctx.moveTo(x * w, y * h);
      for (const [a, b] of m.points) ctx.lineTo(a * w, b * h);
      ctx.stroke();
    } else if (["Highlight", "Redact", "Replace"].includes(m.mode)) {
      const l = Math.min(x, u) * w,
        t = Math.min(y, v) * h,
        bw = Math.abs(x - u) * w,
        bh = Math.abs(y - v) * h;
      ctx.fillStyle =
        m.mode === "Highlight"
          ? "#ffdf365e"
          : m.mode === "Replace"
            ? "white"
            : "black";
      ctx.fillRect(
        Math.floor(l),
        Math.floor(t),
        Math.ceil(bw) + 1,
        Math.ceil(bh) + 1,
      );
      if (m.mode === "Replace") {
        ctx.fillStyle = m.color;
        ctx.font = bh * 0.77 + "px " + family;
        ctx.fillText(m.text, l, t + bh * 0.8, bw);
      }
    } else {
      const size = (m.size * w) / 595;
      ctx.font =
        m.mode === "Signature"
          ? "italic " + size + "px Georgia,serif"
          : size + "px " + family;
      const tw = Math.min(w * 0.96, ctx.measureText(m.text).width);
      ctx.fillText(
        m.text,
        Math.min(x * w, w - tw),
        Math.max(size, Math.min(h - size * 0.2, y * h)),
        w * 0.96,
      );
    }
    ctx.restore();
  }
}
export async function annotate(f, marks, progress) {
  if (!marks.length) throw Error("Add a mark to the preview first.");
  await fonts();
  const rebuild = marks.some(
    (m) => m.mode === "Redact" || m.mode === "Replace",
  );
  const out = rebuild
    ? await PDFDocument.create()
    : await PDFDocument.load(await f.arrayBuffer());
  const doc = await reader(f);
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      if (!rebuild && !marks.some((m) => m.page === i)) continue;
      progress("Saving page " + i + " of " + doc.numPages);
      const p = await doc.getPage(i),
        v = p.getViewport({ scale: 1 });
      const c = rebuild ? await render(p, 2) : document.createElement("canvas");
      if (!rebuild) {
        const k = Math.min(2, 4000 / Math.max(v.width, v.height));
        c.width = Math.ceil(v.width * k);
        c.height = Math.ceil(v.height * k);
      }
      paint(c, marks, i);
      const img = await out.embedPng(
        await (await new Promise((r) => c.toBlob(r))).arrayBuffer(),
      );
      if (rebuild)
        out
          .addPage([v.width, v.height])
          .drawImage(img, { width: v.width, height: v.height });
      else {
        const page = out.getPage(i - 1),
          { x, y, width, height } = page.getCropBox(),
          rot = (page.getRotation().angle + 360) % 360;
        const { degrees } = await import("pdf-lib");
        page.drawImage(img, {
          x: x + ([90, 180].includes(rot) ? width : 0),
          y: y + ([180, 270].includes(rot) ? height : 0),
          width: rot % 180 ? height : width,
          height: rot % 180 ? width : height,
          rotate: degrees(rot),
        });
      }
      c.width = 0;
      p.cleanup();
    }
    return await out.save();
  } finally {
    await doc.loadingTask.destroy();
  }
}
