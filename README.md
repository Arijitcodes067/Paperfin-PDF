<p align="center"><img src="public/mark.svg" width="58" alt=""></p>

<h1 align="center">Paperfin PDF</h1>

<p align="center"><strong>33 free PDF tools that run in your browser, even offline.</strong></p>
<p align="center">
  <a href="https://paperfin-pdf.vercel.app"><strong>Open Paperfin ↗</strong></a> ·
  <a href="#all-33-tools">Browse tools</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="https://github.com/Arijitcodes067/Paperfin-PDF/issues">Report an issue</a>
</p>

Paperfin lets you edit, convert and sign PDFs without uploading documents to a processing server. It runs on Angular 20 and Tailwind CSS 4. You can use it without an account, subscription or API key.

## Try it with a scanned document

1. Open [Paperfin](https://paperfin-pdf.vercel.app) and choose **Organize PDF**. Drag the page thumbnails into order or use the arrows on a phone.
2. Choose **Organize PDF** to create the revised file. Under **Continue with this PDF**, select **OCR PDF** to reuse the result without downloading it first.
3. Select English, Hindi or Bengali. Run **OCR PDF** and download the extracted text as a TXT file.

For a searchable list of tools, press **Ctrl+K** or **⌘K**. Star the ones you use often to keep them in **Favorites**.

## All 33 tools

| Category | Tools |
| --- | --- |
| Organize | Merge PDF, Split PDF, Organize PDF, Rotate PDF, Remove pages, Extract pages, Reverse pages |
| Optimize | Compress PDF, Repair PDF, Grayscale PDF, Flatten forms, PDF report |
| Convert | PDF to Word, Word to PDF, PDF to Excel, Excel to PDF, PDF to PowerPoint, PDF to JPG, PDF to PNG, Images to PDF, PDF to text, Text to PDF, OCR PDF |
| Edit | Edit PDF, Sign PDF, Compare PDFs, Page numbers, Watermark, Crop PDF |
| Security | Protect PDF, Unlock PDF, Redact PDF, Digitally sign PDF |

## Choosing the right output

| Goal | What to choose |
| --- | --- |
| Keep text selectable in a smaller PDF | Start with the default **Compress PDF** mode. If the result would be larger, Paperfin keeps the original. Image-only modes flatten text, forms and links. |
| Edit a document in Word or PowerPoint | Choose editable text. For a closer visual match, choose page images instead. |
| Process several documents | Enable **Batch mode** before selecting files in a supported tool. Paperfin processes each file in sequence and packages the results in a ZIP. |
| Compare two versions | Select the original first. **Compare PDFs** shows removed content in red and additions in green. It matches pages by position, so inserted pages can affect later comparisons. |
| Sign a PDF | Use **Sign PDF** for a handwritten or typed mark. Use **Digitally sign PDF** with your own P12 or PFX certificate for a certificate signature. |

## Privacy and offline use

Choose **Offline** while connected and wait for **Offline ready**. This downloads approximately 23 MB of app assets, including language models. Use your browser's install menu or Add to Home Screen where supported. Browser storage limits and eviction can affect offline availability.

**Save locally** adds a result to **My files** in IndexedDB. Anyone with access to that browser profile can open saved copies. Remove individual entries in My files. Clearing site data removes saved files, settings and the offline cache. Keep a separate backup.

Synced folders are available through your device’s file picker. On supported platforms, **Share / Save to cloud** opens the system share sheet. Your chosen destination may upload files. Paperfin has no provider-specific OAuth integration.

## Output and safety notes

- **Redaction** rebuilds all pages as images with opaque rectangles applied. This discards text layers, attachments, form data, links, original annotations as interactive objects and existing signatures. Cover the entire sensitive area and inspect the exported PDF before distribution. Crop, Highlight and Watermark do not redact content.
- **Replace** paints over the chosen rectangle and writes replacement text in the rasterized copy. It does not reflow paragraphs or edit the original PDF font objects. Ordinary added text and ink are visual overlays.
- **Protect** uses qpdf with a 256-bit encryption setting. Unlock requires the current password. There is no password recovery. [qpdf documentation](https://qpdf.readthedocs.io/en/stable/cli.html#encryption-options)
- **Sign PDF** adds a drawn or typed mark. **Digitally sign PDF** uses your own PKCS#12 certificate and private key locally through [LibPDF](https://libpdf.documenso.com/docs/guides/signatures). A certificate is not supplied. Use a trusted device. Sign last and verify in a compatible PDF viewer. The app does not establish certificate trust, supply a timestamp service or validate a signer’s identity.
- Word and PowerPoint exports offer editable text or page images. Editable mode estimates layout and can omit graphics. Image mode preserves appearance at the expense of editability. Word import renders DOCX pages. Pagination, fonts and complex layouts can differ.
- Excel export infers cell boundaries from text positions. Excel import prints visible XLSX data in groups of seven columns and twenty rows. Charts, macros, formulas without cached results and original print styling may not carry over.
- Hindi and Bengali fonts are bundled for rendered text. Non-Latin TXT input produces image pages. Some operations, including the standard PDF watermark font, have narrower character support.
- Repair can rebuild some broken cross-reference tables and truncated trailers. Missing data cannot always be recovered. Always retain the original, especially for signed documents, forms and files with bookmarks.
- The browser holds inputs and results in memory. Large scans, image conversions, long batches and high-resolution exports may exceed mobile memory. Process smaller ranges when needed. Hosting and bandwidth are subject to the hosting account’s limits.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm run dev
```

The development command builds the complete static app and serves it through Vite Preview. Rebuild after changes. To deploy, run `npm run build` and serve `dist/` over HTTPS. Vercel uses the Vite preset and the headers in `vercel.json`. No environment variables or API keys are needed.

## Testing

```sh
node --test tests.mjs
npm run checks
```

Open `/checks.html` on the preview server printed by npm. This test-only page generates synthetic inputs, including a scan, disposable certificate, form and damaged PDF. It runs 40 checks across all 33 tools and additional modes. It opens exported files, checks page counts, text, pixels, Office archive contents, wrong-password rejection and local storage. The certificate test checks signature structure, not chain trust. A standard production build excludes this page.

For automated Chromium checks on a machine that permits browser launches, run

```sh
npx playwright install chromium
npm test
```

The browser suite checks representative inputs. It does not guarantee accuracy for every language, device, certificate or document. Use a fresh browser profile for test builds to avoid previously installed service workers.

## How it works

| Component | Implementation |
| --- | --- |
| Interface | Angular 20 standalone components, Tailwind CSS 4 and Vite |
| PDF processing | PDF.js renders pages, pdf-lib creates and edits documents, and qpdf runs in a WebAssembly worker |
| OCR and signing | Tesseract.js with bundled language models, plus LibPDF for certificate signing |
| Office files | ExcelJS, docx, docx-preview, html2canvas-pro and PptxGenJS |
| Offline access | A service worker caches app assets. IndexedDB stores results you explicitly save. |
