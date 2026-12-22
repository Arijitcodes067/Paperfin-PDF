import create from "@neslinesli93/qpdf-wasm";
import wasm from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";
self.onmessage = async ({ data: { id, bytes, password } }) => {
  try {
    const q = await create({
      noInitialRun: true,
      locateFile: () => new URL(wasm, self.location.href).href,
      printErr: () => {},
      print: () => {},
    });
    q.FS.writeFile("/in.pdf", new Uint8Array(bytes));
    const opts = {
      protect: ["--encrypt", password, password, "256", "--"],
      unlock: ["--password=" + password, "--decrypt"],
      compress: [
        "--object-streams=generate",
        "--compress-streams=y",
        "--recompress-flate",
        "--compression-level=9",
        "--optimize-images",
      ],
      repair: ["--object-streams=generate"],
    }[id];
    const status = q.callMain(["/in.pdf", ...opts, "/out.pdf"]);
    if (status && status !== 3) throw Error();
    const result = q.FS.readFile("/out.pdf");
    if (!result.length) throw Error();
    self.postMessage(result, [result.buffer]);
  } catch {
    self.postMessage(null);
  }
};
