# Paperfin PDF

A browser-based PDF toolbox built with Angular, Tailwind CSS and Vite. Files stay in memory on your device. Local storage holds theme, favorites and recent tool IDs only.

Use Node 22.12+ or 24. Run `npm install`, then `npm run dev`. Run `npm run build` for the tests and static production build in dist. Vercel can import this repository using the Vite preset.

## Working with documents

- Combine PDFs or images, extract ranges, reorder pages with a list like `3,1-2,3`, split to ZIP, rotate, reverse or remove pages.
- Add typed text or a visual signature, stamp a watermark, crop the visible area, number pages or flatten filled forms. Cropping does not redact content. Editing a signed document can invalidate signatures.
- Export images, text, text-only Word files, image-based slides or a JSON report. DOCX and TXT imports use plain Western European text. Scans need separate OCR for text extraction.
- Grayscale and compression render pages as images. Some documents grow in size. Keep originals and check results, especially forms, links and annotations.

Unencrypted files only. Available memory limits document size. No accounts, upload endpoint or paid API.
