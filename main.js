import { library } from "./library";
import "zone.js";
import "@angular/compiler";
import {
  Component,
  provideZoneChangeDetection,
  ChangeDetectorRef,
  inject,
} from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { FormsModule } from "@angular/forms";
import { tools, groups, pages } from "./catalog";
import template from "./app.html?raw";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";

class App {
  cd = inject(ChangeDetectorRef);
  groups = groups;
  tools = tools;
  group = 0;
  q = "";
  files = [];
  fav = [];
  dark = false;
  recent = [];
  saved = [];
  offline = "Offline";
  prompt = null;
  drawer = false;
  note = "";
  async cache() {
    if (this.prompt) {
      await this.prompt.prompt();
      this.prompt = null;
      return;
    }
    if (this.offline === "Offline ready") {
      this.note =
        "Use the browser install menu or Add to Home Screen to install Paperfin.";
      return;
    }
    this.offline = "Saving…";
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const worker = reg.installing;
      if (worker)
        worker.onstatechange = () => {
          if (worker.state === "redundant") {
            this.offline = "Retry offline";
            this.cd.detectChanges();
          }
        };
      await navigator.serviceWorker.ready;
      this.offline = "Offline ready";
    } catch {
      this.offline = "Retry offline";
    }
    this.cd.detectChanges();
  }
  async history(action = "list", key = Date.now(), value) {
    try {
      this.saved = await library(action, key, value);
      if (action === "save") this.notice = "Saved to this browser";
    } catch {
      this.note = this.notice =
        "Browser storage unavailable. Download instead.";
    }
    this.cd.detectChanges();
  }
  download(file) {
    const a = document.createElement("a");
    a.download = file.name;
    a.href = URL.createObjectURL(file);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  async share() {
    try {
      await navigator.share({ files: [this.result] });
    } catch (e) {
      if (e.name !== "AbortError")
        this.notice = "Use Download and select your synced folder.";
    }
  }
  get shareable() {
    return this.result && navigator.canShare?.({ files: [this.result] });
  }
  constructor() {
    navigator.serviceWorker
      ?.getRegistration()
      .then((r) => {
        if (r?.active) {
          this.offline = "Offline ready";
          this.cd.detectChanges();
        }
      })
      .catch(() => {});
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      this.prompt = e;
    });

    try {
      Object.assign(this, JSON.parse(localStorage.getItem("paperfin") || "{}"));
    } catch {}
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k" && !this.tool) {
        e.preventDefault();
        document.querySelector("#search")?.focus();
      }
    });
  }
  save() {
    const { dark, fav, recent } = this;
    try {
      localStorage.setItem("paperfin", JSON.stringify({ dark, fav, recent }));
    } catch {}
  }
  star(t) {
    this.fav = this.fav.includes(t.id)
      ? this.fav.filter((a) => a !== t.id)
      : [...this.fav, t.id];
    this.save();
  }
  get shown() {
    return tools.filter(
      (t) =>
        (!this.group ||
          this.group === t.group ||
          (this.group === 5 && this.fav.includes(t.id))) &&
        (t.name + " " + t.desc + " " + t.id)
          .toLowerCase()
          .includes(this.q.trim().toLowerCase()),
    );
  }
  select(g) {
    this.group = g;
    this.q = "";
  }
  open(t, files = []) {
    this.reset();
    this.tool = t;
    this.value = "";
    this.range = "";
    this.angle = 90;
    this.margin = 25;
    this.quality = "keep";
    this.pageNo = 1;
    this.certificate = null;
    this.password = "";
    this.lang = "eng";
    this.outputMode = "editable";
    this.batch = false;
    this.notice = "";
    this.color = "#182e5e";
    this.penSize = t.id === "sign" ? 26 : 18;
    this.mode =
      t.id === "sign" ? "Draw" : t.id === "redact" ? "Redact" : "Text";
    this.drawer = false;
    this.recent = [t.id, ...this.recent.filter((id) => id !== t.id)].slice(
      0,
      4,
    );
    this.save();
    document.querySelector("dialog").showModal();
    if (files.length) this.add(files);
  }
  reset() {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url =
      this.result =
      this.preview =
      this.error =
      this.busy =
      this.count =
      this.tool =
        null;
    this.files = [];
    this.ticket = {};
    this.order = [];
    this.marks = [];
    this.thumbs = [];
    this.base = null;
    this.current = null;
    this.password = "";
    this.certificate = null;
  }
  get placement() {
    return ["edit", "sign", "redact"].includes(this.tool?.id);
  }
  get canBatch() {
    return (
      !this.tool.multi &&
      !this.placement &&
      !["order", "compare", "certificate"].includes(this.tool.id)
    );
  }
  get many() {
    return this.tool.multi || this.batch;
  }
  changeBatch() {
    this.batch = !this.batch;
    this.files = [];
    this.count = null;
    this.ticket = {};
    this.error = "";
  }
  reorder(i, j) {
    if (
      !Number.isInteger(i) ||
      i < 0 ||
      i >= this.order.length ||
      j < 0 ||
      j >= this.order.length
    )
      return;
    this.order.splice(j, 0, ...this.order.splice(i, 1));
    this.sync();
  }
  sync() {
    this.range = this.order.map((i) => i + 1).join(",");
    this.error = "";
  }
  arrange() {
    try {
      this.order = pages(this.range, this.count);
      this.error = "";
    } catch (e) {
      this.error = e.message;
    }
  }
  paint() {
    const canvas = document.getElementById("editor");
    if (!canvas || !this.base) return;
    canvas.width = this.base.width;
    canvas.height = this.base.height;
    canvas.getContext("2d").drawImage(this.base, 0, 0);
    this.draw(
      canvas,
      this.current ? [...this.marks, this.current] : this.marks,
      this.pageNo,
    );
  }
  point(e) {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(
      (n) => Math.max(0, Math.min(1, n)),
    );
  }
  start(e) {
    if (this.busy || this.current) return;
    this.error = "";
    if (
      ["Text", "Signature", "Replace"].includes(this.mode) &&
      !this.value.trim()
    ) {
      this.error = "Type text first, then place it on the page.";
      this.cd.detectChanges();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    this.current = {
      pointer: e.pointerId,
      page: this.pageNo,
      mode: this.mode,
      text: this.value,
      size: this.penSize,
      color: this.color,
      points: [this.point(e)],
    };
    this.paint();
  }
  trace(e) {
    if (this.current?.pointer !== e.pointerId) return;
    if (this.mode === "Draw") this.current.points.push(this.point(e));
    else this.current.points[1] = this.point(e);
    this.paint();
  }
  stop(e) {
    if (this.current?.pointer !== e.pointerId) return;
    this.trace(e);
    const m = this.current;
    if (
      ["Redact", "Replace", "Highlight"].includes(m.mode) &&
      m.points[0].some((n, i) => Math.abs(n - m.points.at(-1)[i]) < 0.002)
    )
      this.error = "Drag a rectangle over the area.";
    else this.marks.push(m);
    this.current = null;
    this.paint();
    this.cd.detectChanges();
  }
  add(input) {
    const list = Array.from(input);
    if (!list.length) return;
    this.error = "";
    if (
      list.some(
        (f) =>
          !this.tool.accept
            .split(",")
            .some((ext) => f.name.toLowerCase().endsWith(ext)),
      )
    ) {
      this.error = "Choose " + this.tool.accept + " files.";
      return;
    }
    if (!this.many && list.length > 1) {
      this.error = "Choose one file at a time.";
      return;
    }
    this.marks = [];
    this.thumbs = [];
    this.order = [];
    this.range = "";
    this.count = null;
    this.files = this.many ? [...this.files, ...list] : list;
    this.pageNo = 1;
    this.inspect();
  }
  async inspect() {
    const ticket = (this.ticket = {});
    this.preview = null;
    this.error = "";
    this.base = null;
    if (
      this.tool.accept !== ".pdf" ||
      this.many ||
      ["protect", "unlock", "repair"].includes(this.tool.id) ||
      !this.files.length
    )
      return;
    const f = this.files[0];
    let doc;
    try {
      const { reader, render } = await import("./engine");
      doc = await reader(f);
      if (ticket !== this.ticket) return;
      this.count = doc.numPages;
      if (this.tool.id === "order") {
        this.order = pages("", this.count);
        this.sync();
        for (let i = 1; i <= this.count && ticket === this.ticket; i++) {
          const page = await doc.getPage(i),
            c = await render(page, 150 / page.getViewport({ scale: 1 }).width);
          if (ticket !== this.ticket) return;
          this.thumbs.push(c.toDataURL("image/jpeg", 0.75));
          page.cleanup();
          c.width = 0;
          this.cd.detectChanges();
        }
      }
      if (
        this.placement &&
        Number.isInteger(this.pageNo) &&
        this.pageNo > 0 &&
        this.pageNo <= this.count
      ) {
        const { paint } = await import("./drawing");
        this.draw = paint;
        await (await import("./office")).fonts();
        const canvas = await render(await doc.getPage(this.pageNo), 1.6);
        if (ticket === this.ticket) {
          this.preview = true;
          this.base = canvas;
          this.cd.detectChanges();
          this.paint();
        }
      }
    } catch {
      if (this.ticket === ticket)
        this.error =
          "Preview unavailable. Check that the PDF opens without a password.";
    } finally {
      this.cd.detectChanges();
      await doc?.loadingTask.destroy();
    }
  }
  move(i, j) {
    this.files.splice(j, 0, ...this.files.splice(i, 1));
  }
  size(n) {
    return n < 1048576
      ? Math.ceil(n / 1024) + " KB"
      : (n / 1048576).toFixed(2) + " MB";
  }
  async run() {
    this.busy = "Working…";
    this.error = "";
    try {
      if (this.tool.id === "order") {
        this.arrange();
        if (this.error) throw Error(this.error);
      }
      const { processFiles } = await import("./engine");
      this.result = await processFiles(this, (s) => {
        this.busy = s;
        this.cd.detectChanges();
      });
      this.password = "";
      this.certificate = null;
      this.url = URL.createObjectURL(this.result);
    } catch (e) {
      this.error =
        this.tool.id === "certificate"
          ? "Check the certificate, password and PDF, then try again."
          : ["protect", "unlock"].includes(this.tool.id)
            ? e.message
            : /WinAnsi/.test(e.message)
              ? "Use Western European text for this tool."
              : /encrypt|password/i.test(e.message)
                ? "Choose a PDF without password protection."
                : e.message.slice(0, 180);
    } finally {
      this.busy = "";
      this.cd.detectChanges();
    }
  }
}
Component({
  selector: "paper-app",
  standalone: true,
  imports: [FormsModule],
  template,
})(App);
bootstrapApplication(App, { providers: [provideZoneChangeDetection()] });
