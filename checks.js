import { PDFDocument, rgb } from "pdf-lib";
import { processFiles, reader, render } from "./engine";
import { tools } from "./catalog";
import { unzipSync, strFromU8 } from "fflate";
import { library } from "./library";
const result = document.querySelector("#report");
const assert = (condition, message = "unexpected output") => {
  if (!condition) throw Error(message);
};
const testFile = (name, data) => new File([data], name);
const pdf = async (f) => PDFDocument.load(await f.arrayBuffer());
const zip = async (f) => unzipSync(new Uint8Array(await f.arrayBuffer()));
async function text(f, n = 1) {
  const d = await reader(f);
  try {
    return (await (await d.getPage(n)).getTextContent()).items
      .map((t) => t.str)
      .join(" ");
  } finally {
    await d.loadingTask.destroy();
  }
}
async function pixels(f, n = 1) {
  const d = await reader(f);
  try {
    return (await render(await d.getPage(n), 1)).getContext("2d");
  } finally {
    await d.loadingTask.destroy();
  }
}
async function start() {
  const src = await PDFDocument.create();
  for (let i = 1; i <= 2; i++) {
    const p = src.addPage([400, 500]);
    p.drawText("Paperfin Sample " + i, { size: 22, x: 40, y: 410 });
    p.drawText("Amount", { x: 40, y: 350, size: 14 });
    p.drawText("125", { x: 220, y: 350, size: 14 });
    p.drawRectangle({
      x: 50,
      y: 250,
      width: 90,
      height: 40,
      color: rgb(0.9, 0.1, 0.1),
    });
  }
  const data = await src.save({ useObjectStreams: false });
  const sample = testFile("test.pdf", data);
  const damaged = testFile("damaged.pdf", data.slice(0, -28));
  const ctx = await pixels(sample);
  const image = testFile(
    "scan.png",
    await new Promise((r) => ctx.canvas.toBlob(r)),
  );
  const form = await PDFDocument.create();
  const field = form.getForm().createTextField("label");
  field.setText("Example");
  field.addToPage(form.addPage());
  const formFile = testFile("form.pdf", await form.save());
  const mark = {
    mode: "Draw",
    page: 1,
    color: "#112233",
    points: [
      [0.05, 0.08],
      [0.8, 0.25],
    ],
    size: 22,
    text: "Test",
  };
  const run = (id, files = [sample], o = {}) =>
    processFiles({
      tool: { id },
      files,
      range: "",
      value: "Verified",
      quality: "keep",
      lang: "eng",
      margin: 10,
      angle: 90,
      marks: [mark],
      password: "test-only-123",
      ...o,
    });
  const scan = await run("images", [image]);
  const tests = {
    merge: async () =>
      assert(
        (await pdf(await run("merge", [sample, scan]))).getPageCount() === 3,
      ),
    split: async () => {
      const z = await zip(await run("split"));
      assert(
        Object.keys(z).length === 2 &&
          (await PDFDocument.load(z["page-2.pdf"])).getPageCount() === 1,
      );
    },
    compress: async () => {
      const f = await run("compress");
      assert(f.size <= sample.size && (await text(f)).includes("Sample"));
    },
    word: async () =>
      assert(
        strFromU8((await zip(await run("word")))["word/document.xml"]).includes(
          "Paperfin",
        ),
      ),
    edit: async () => {
      const f = await run("edit", [sample], {
        marks: [
          { ...mark, mode: "Highlight" },
          { ...mark, mode: "Text" },
        ],
      });
      assert(
        (await text(f)).includes("Sample") &&
          (await pixels(f)).getImageData(100, 60, 1, 1).data[2] < 255,
      );
    },
    jpg: async () =>
      assert((await zip(await run("jpg")))["page-0001.jpg"][0] === 255),
    images: async () => assert((await pdf(scan)).getPageCount() === 1),
    sign: async () =>
      assert(
        (await pixels(await run("sign"))).getImageData(20, 40, 1, 1).data[0] <
          100,
      ),
    ocr: async () =>
      assert(
        /sample/i.test(await (await run("ocr", [scan])).text()),
        "no Sample OCR match",
      ),
    certificate: async () => {
      const forge = (await import("node-forge")).default;
      const keys = forge.pki.rsa.generateKeyPair(2048);
      const cert = forge.pki.createCertificate();
      cert.publicKey = keys.publicKey;
      cert.serialNumber = "01";
      cert.validity.notBefore = new Date(Date.now() - 10000);
      cert.validity.notAfter = new Date(Date.now() + 86400000);
      const name = [{ name: "commonName", value: "Paperfin test only" }];
      cert.setSubject(name);
      cert.setIssuer(name);
      cert.sign(keys.privateKey, forge.md.sha256.create());
      const p12 = forge.pkcs12.toPkcs12Asn1(
        keys.privateKey,
        [cert],
        "test-only-123",
        { algorithm: "aes256" },
      );
      const bytes = Uint8Array.from(forge.asn1.toDer(p12).getBytes(), (c) =>
        c.charCodeAt(0),
      );
      const output = await run("certificate", [sample], {
        certificate: testFile("test.p12", bytes),
      });
      const raw = await output.text();
      assert(
        raw.includes("/ByteRange") &&
          raw.includes("/Contents") &&
          (await pdf(output)).getPageCount() === 2,
      );
    },
    protect: async () => {
      const f = await run("protect");
      let encrypted = false;
      try {
        await pdf(f);
      } catch (e) {
        encrypted =
          e.name === "EncryptedPDFError" || /encrypt/i.test(e.message);
      }
      assert(encrypted);
    },
    unlock: async () => {
      const f = await run("protect");
      assert((await text(await run("unlock", [f]))).includes("Sample"));
      let rejected = false;
      try {
        await run("unlock", [f], { password: "invalid" });
      } catch {
        rejected = true;
      }
      assert(rejected, "wrong password accepted");
    },
    redact: async () => {
      const f = await run("redact", [sample], {
        marks: [{ ...mark, mode: "Redact" }],
      });
      assert(
        !(await text(f)).trim() &&
          (await pixels(f)).getImageData(80, 80, 1, 1).data[0] === 0,
      );
    },
    excel: async () => {
      const Excel = (await import("exceljs")).default,
        book = new Excel.Workbook();
      await book.xlsx.load(await (await run("excel")).arrayBuffer());
      assert(
        book.worksheets.length === 2 &&
          book.worksheets[0].getCell("B2").value === 125,
      );
    },
    xlsx: async () =>
      assert(
        (await pdf(await run("xlsx", [await run("excel")]))).getPageCount() ===
          2,
      ),
    compare: async () =>
      assert(
        (await text(await run("compare", [sample, scan]), 2)).includes(
          "Removed page",
        ),
      ),
    repair: async () =>
      assert((await text(await run("repair", [damaged]))).includes("Sample")),
    order: async () =>
      assert(
        (
          await text(await run("order", [sample], { order: [1, 0, 1] }))
        ).includes("Sample 2"),
      ),
    rotate: async () =>
      assert(
        (await pdf(await run("rotate"))).getPage(0).getRotation().angle === 90,
      ),
    remove: async () =>
      assert(
        (await text(await run("remove", [sample], { range: "1" }))).includes(
          "Sample 2",
        ),
      ),
    extract: async () =>
      assert(
        (
          await pdf(await run("extract", [sample], { range: "2" }))
        ).getPageCount() === 1,
      ),
    docx: async () => {
      const c = await pixels(await run("docx", [await run("word")]));
      assert(
        c
          .getImageData(0, 0, c.canvas.width, c.canvas.height)
          .data.some((n) => n < 180),
        "empty DOCX render",
      );
    },
    slides: async () =>
      assert(
        strFromU8(
          (await zip(await run("slides")))["ppt/slides/slide1.xml"],
        ).includes("Sample"),
      ),
    text: async () =>
      assert((await (await run("text")).text()).includes("Sample 2")),
    txt: async () =>
      assert(
        (
          await text(await run("txt", [testFile("sample.txt", "Test")]))
        ).includes("Test"),
      ),
    number: async () =>
      assert((await text(await run("number"))).includes("1 / 2")),
    water: async () =>
      assert((await text(await run("water"))).includes("Verified")),
    crop: async () =>
      assert(
        (await pdf(await run("crop"))).getPage(0).getCropBox().width === 380,
      ),
    gray: async () => {
      const [r, g, b] = (await pixels(await run("gray"))).getImageData(
        80,
        230,
        1,
        1,
      ).data;
      assert(r === g && g === b && r < 230);
    },
    png: async () =>
      assert((await zip(await run("png")))["page-0002.png"][0] === 137),
    flat: async () =>
      assert(
        (await pdf(await run("flat", [formFile]))).getForm().getFields()
          .length === 0,
      ),
    reverse: async () =>
      assert((await text(await run("reverse"))).includes("Sample 2")),
    info: async () =>
      assert(JSON.parse(await (await run("info")).text()).pages.length === 2),
    batch: async () =>
      assert(
        Object.keys(
          await zip(await run("rotate", [sample, sample], { batch: true })),
        ).length === 2,
      ),
    replace: async () =>
      assert(
        !(
          await text(
            await run("edit", [sample], {
              marks: [{ ...mark, mode: "Replace" }],
            }),
          )
        ).trim(),
      ),
    history: async () => {
      const key = crypto.randomUUID();
      try {
        assert(
          (await library("save", key, sample)).some(
            (i) => i.id === key && i.file.size === sample.size,
          ),
        );
      } finally {
        await library("remove", key);
      }
    },
    hindiBengali: async () =>
      assert(
        (
          await pdf(await run("txt", [testFile("a.txt", "বাংলা हिन्दी")]))
        ).getPageCount() === 1,
      ),
    visualWord: async () =>
      assert(
        Object.keys(
          await zip(await run("word", [sample], { outputMode: "visual" })),
        ).some((k) => k.startsWith("word/media/") && k.endsWith(".png")),
      ),
    visualSlides: async () =>
      assert(
        Object.keys(
          await zip(await run("slides", [sample], { outputMode: "visual" })),
        ).some((k) => k.startsWith("ppt/media/") && k.endsWith(".png")),
      ),
    raster: async () =>
      assert(
        (
          await pdf(await run("compress", [sample], { quality: 1.2 }))
        ).getPageCount() === 2,
      ),
  };
  assert(
    tools.every((t) => tests[t.id]),
    "Missing tool test",
  );
  const rows = [];
  for (const [name, check] of Object.entries(tests)) {
    result.textContent = rows.join("\n") + "\nChecking " + name;
    try {
      await Promise.race([
        check(),
        new Promise((_, reject) =>
          setTimeout(() => reject(Error("Timeout")), 30000),
        ),
      ]);
      rows.push("PASS " + name);
    } catch (e) {
      rows.push("FAIL " + name + " " + e.message.slice(0, 160));
      console.error(name, e);
    }
  }
  result.textContent =
    rows.join("\n") +
    "\nFinished " +
    rows.length +
    " checks, " +
    rows.filter((r) => r.startsWith("FAIL")).length +
    " failed";
}
start().catch((e) => (result.textContent = e.stack));
