import sharp from "sharp";
for (const n of [192, 512])
  await sharp("public/mark.svg")
    .resize(n, n)
    .flatten({ background: "#faf9f5" })
    .png()
    .toFile("dist/icon" + n + ".png");
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
mkdirSync("dist/ocr", { recursive: true });
for (const lang of ["eng", "hin", "ben"]) {
  const file = lang + ".traineddata.gz";
  copyFileSync(
    "node_modules/@tesseract.js-data/" + lang + "/4.0.0_best_int/" + file,
    "dist/ocr/" + file,
  );
}
for (const path of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
])
  copyFileSync("node_modules/" + path, "dist/ocr/" + path.split("/").pop());
for (const dir of ["standard_fonts", "wasm", "cmaps"])
  cpSync("node_modules/pdfjs-dist/" + dir, "dist/" + dir, { recursive: true });
const assets = [
  "/",
  ...readdirSync("dist", { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => (x.parentPath + "/" + x.name).replace(/^dist/, "")),
];
writeFileSync(
  "dist/sw.js",
  `
const cacheName='paperfin-${randomUUID()}',files=new Set(${JSON.stringify(assets)})
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 const list=[...files]
 for(let i=0;i<list.length;i+=10)await cache.addAll(list.slice(i,i+10).map(p=>new Request(p,{cache:'reload'})))
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('paperfin-')&&k!==cacheName)await caches.delete(k)
 await self.clients.claim()
})())
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method==='GET'&&u.origin===location.origin&&files.has(u.pathname))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(u.pathname))||fetch(e.request)))
}
`,
);
