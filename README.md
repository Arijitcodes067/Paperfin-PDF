# Paperfin PDF

[Open Paperfin](https://paperfin-pdf.vercel.app) · [Report an issue](https://github.com/Arijitcodes067/Paperfin-PDF/issues)

Paperfin is a free, browser-based toolkit for PDFs. Search for a tool, choose a file and download the result. To keep working, choose **Continue with this PDF** and pass the result directly to the next tool.

No account, paid API or document-processing server is required. The site serves the application, fonts, WebAssembly modules and OCR language data. Your browser does the document processing.

## 33 tools

| Category | Tools |
| --- | --- |
| Organize | Merge PDF, Split PDF, Organize PDF, Rotate PDF, Remove pages, Extract pages, Reverse pages |
| Optimize | Compress PDF, Repair PDF, Grayscale PDF, Flatten forms, PDF report |
| Convert | PDF to Word, Word to PDF, PDF to Excel, Excel to PDF, PDF to PowerPoint, PDF to JPG, PDF to PNG, Images to PDF, PDF to text, Text to PDF, OCR PDF |
| Edit | Edit PDF, Sign PDF, Compare PDFs, Page numbers, Watermark, Crop PDF |
| Security | Protect PDF, Unlock PDF, Redact PDF, Digitally sign PDF |

### Common workflows

- **Reorder a scan.** Open Organize PDF. Drag thumbnails, use the arrow buttons on a phone or type a sequence such as `3,1-2,3`. A repeated number duplicates a page.
- **Annotate a document.** Use Edit PDF to add text, draw, highlight or replace a selected region. Change pages to add more marks. Undo removes the most recent mark.
- **Read scanned pages.** Choose OCR PDF and select English, Hindi or Bengali. Download a TXT file and check names and figures manually. OCR accuracy depends on scan quality.
- **Reduce size.** Start with the default mode to retain selectable text. If optimization makes the file larger, Paperfin returns the original bytes. Image-only modes can reduce image-heavy documents further but remove text, live forms and links.
- **Process a folder of files.** Enable Batch mode before selecting multiple inputs in a supported tool. Paperfin runs one document at a time and packs results in a ZIP. Files that individually produce ZIPs keep those archives. Interactive editing, certificate signing, organizing and operations with multiple inputs have their own workflows.
- **Compare revisions.** Select the original first. The report compares matching page positions and marks visible differences in red and green. Moving or inserting a page can affect many later comparisons.
- **Find a tool again.** Star a tool to add it to Favorites. Use Ctrl+K or Cmd+K to search. Recent tools and theme preferences are stored locally.

### Saving and offline use

Choose **Offline** while connected and wait for **Offline ready**. This downloads approximately 23 MB of app assets, including language models. Use your browser's install menu or Add to Home Screen where supported. Browser storage limits and eviction can affect offline availability.

**Save locally** adds a result to **My files** in IndexedDB. Anyone with access to that browser profile can open saved copies. Remove individual entries in My files. Clearing site data removes saved files, settings and the offline cache. Keep a separate backup.

Synced folders are available through your device’s file picker. On supported platforms, **Share / Save to cloud** opens the system share sheet. Your chosen destination may upload files. Paperfin has no provider-specific OAuth integration.

### Output and safety notes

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

## Verification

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

## Implementation

Angular 20 with standalone components, Tailwind CSS 4 and Vite. PDF.js renders pages, pdf-lib assembles documents, qpdf runs in a dedicated WebAssembly worker, and Tesseract.js runs OCR locally. ExcelJS, docx, docx-preview, html2canvas-pro and PptxGenJS handle Office conversion. A generated service worker caches static assets only.
