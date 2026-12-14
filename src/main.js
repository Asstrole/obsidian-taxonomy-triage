/* Taxonomy PDF Triage for Obsidian (MIT)
 *
 * Optional AI first pass that proposes taxonomy-colored highlights for PDFs,
 * keeps only quotes verified verbatim against the PDF text layer, builds
 * colored visual summary callout cards, and generates native Excalidraw
 * Visual Books (.excalidraw.md). Pure Web + Obsidian APIs (Desktop & Mobile).
 */
/* global TriageCore, VisualBookCore */
"use strict";

const {
  Plugin,
  Notice,
  Modal,
  PluginSettingTab,
  Setting,
  FuzzySuggestModal,
  TFile,
  TFolder,
  MarkdownView,
  requestUrl,
  loadPdfJs,
  normalizePath,
} = require("obsidian");

const SECRET_IDS = {
  gemini: "taxonomy-pdf-triage-gemini",
  anthropic: "taxonomy-pdf-triage-anthropic",
  openai: "taxonomy-pdf-triage-openai",
  zotero: "taxonomy-pdf-triage-zotero",
};

const DEFAULT_SETTINGS = {
  provider: "gemini", // "gemini" | "anthropic" | "openai"
  geminiModel: TriageCore.DEFAULT_GEMINI_MODEL || "gemini-3.8-flash",
  anthropicModel: TriageCore.DEFAULT_ANTHROPIC_MODEL || "claude-sonnet-5-5",
  openaiBaseURL: "http://localhost:11434/v1",
  openaiModel: "qwen2.5:7b",
  openaiJsonMode: true,
  paletteSource: "auto", // "auto" | "own"
  ownSlots: TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s)),
  enabledSlots: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
  pagesPerChunk: 4,
  overlapPages: 1,
  maxCharsPerChunk: 24000,
  maxPerPage: 3,
  skipReferences: true,
  destination: "ask", // "ask" | "active" | "companion" | "clipboard"
  summaryFolder: "",
  summaryNameTemplate: "{{basename}} AI Taxonomy Summary",
  zoteroEnabled: false,
  reuseZotFlowKey: false,
  tag: "#ai-first-pass",
  commentPrefix: true,
  // Excalidraw & Shareable PDF Visual Books
  visualBookEnabledInPreview: true,
  visualBookAlsoExportPdf: false,
  visualBookFolder: "Visual Summaries",
  visualBookFileTemplate: "VS — {{title}}",
  visualBookLayout: "bento", // "bento" | "radial" | "flow"
  visualBookTheme: "auto",   // "auto" | "dark" | "light"
  visualBookGenerateDiagram: true,
  visualBookAutoAttachZotero: true,
  visualBookZoteroTag: "🎨 Visual Book",
  visualBookInsertLinkInNote: true,
  openVisualBookAfterGenerate: true,
  // User-defined Research Objectives / Project Lenses (opt-in, empty by default)
  researchProfiles: [],
  activeResearchProfileId: "",
  migratedV130: false,
  // Fallback storage only when app.secretStorage is unavailable
  geminiApiKey: "",
  anthropicApiKey: "",
  openaiApiKey: "",
  zoteroApiKey: "",
};

function setCssVar(el, name, val) {
  if (!el) return;
  if (typeof el.setCssProps === "function") {
    el.setCssProps({ [name]: val });
  } else if (el.style && typeof el.style.setProperty === "function") {
    el.style.setProperty(name, val);
  }
}

function removeCssVar(el, name) {
  if (el && el.style && typeof el.style.removeProperty === "function") {
    el.style.removeProperty(name);
  }
}

async function httpObsidian({ url, method = "GET", headers = {}, body = undefined, responseType = "text" }) {
  const req = {
    url,
    method,
    headers,
    throw: false,
  };
  if (body !== undefined) {
    req.body = body;
    const ct = Object.keys(headers).find((k) => k.toLowerCase() === "content-type");
    if (ct) req.contentType = headers[ct];
  }
  const res = await requestUrl(req);
  const out = {
    status: res.status,
    headers: res.headers || {},
    text: "",
    json: null,
    arrayBuffer: res.arrayBuffer || null,
  };
  if (responseType !== "arraybuffer") {
    out.text = typeof res.text === "string" ? res.text : "";
    try {
      out.json = res.json || (out.text ? JSON.parse(out.text) : null);
    } catch (_) {
      out.json = null;
    }
  }
  return out;
}

// ── Modals ────────────────────────────────────────────────────────────────────

class PdfPickerModal extends FuzzySuggestModal {
  constructor(app, files, onChoose) {
    super(app);
    this.files = files;
    this.onChoose = onChoose;
    this.setPlaceholder("Select a vault PDF to analyze…");
  }
  getItems() {
    return this.files;
  }
  getItemText(file) {
    return file.path;
  }
  onChooseItem(file) {
    this.onChoose(file);
  }
}

class VaultNotePickerModal extends FuzzySuggestModal {
  constructor(app, files, onChoose) {
    super(app);
    this.files = files;
    this.onChoose = onChoose;
    this.setPlaceholder("Search vault notes to attach as framework context…");
  }
  getItems() {
    return this.files;
  }
  getItemText(file) {
    return file.path;
  }
  onChooseItem(file) {
    this.onChoose(file);
  }
}

class SimpleItemPickerModal extends FuzzySuggestModal {
  constructor(app, items, placeholder, onChoose) {
    super(app);
    this.items = items;
    this.onChoose = onChoose;
    this.setPlaceholder(placeholder || "Search…");
  }
  getItems() {
    return this.items;
  }
  getItemText(item) {
    return item.label || item.title || item.id || "";
  }
  onChooseItem(item) {
    this.onChoose(item);
  }
}

class ObjectivesGuideModal extends Modal {
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    const guide = TriageCore.RESEARCH_OBJECTIVES_GUIDE;
    contentEl.createEl("h3", { text: `🎯 ${guide.title}` });
    for (const sec of guide.sections || []) {
      const box = contentEl.createDiv({ cls: "tpt-guide-section" });
      box.createEl("h4", { text: sec.heading });
      box.createDiv({ cls: "tpt-guide-body", text: sec.body });
    }
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    actions.createEl("button", { text: "Close", cls: "mod-cta" }).addEventListener("click", () => this.close());
  }
}

class ProgressModal extends Modal {
  constructor(app, title, onCancel) {
    super(app);
    this.modalTitle = title;
    this.onCancel = onCancel;
    this.statusEl = null;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: this.modalTitle });
    const wrap = contentEl.createDiv({ cls: "tpt-progress-wrap" });
    this.statusEl = wrap.createDiv({ cls: "tpt-progress-status", text: "Preparing PDF text layer…" });
    const actions = wrap.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => {
      if (typeof this.onCancel === "function") this.onCancel();
      this.close();
    });
  }
  setStatus(text) {
    if (this.statusEl) this.statusEl.setText(text);
  }
}

class ConfirmModal extends Modal {
  constructor(app, title, message, confirmLabel, onConfirm) {
    super(app);
    this.modalTitle = title;
    this.message = message;
    this.confirmLabel = confirmLabel;
    this.onConfirm = onConfirm;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: this.modalTitle });
    contentEl.createDiv({ cls: "tpt-modal-desc", text: this.message });
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const okBtn = actions.createEl("button", { text: this.confirmLabel, cls: "mod-warning" });
    okBtn.addEventListener("click", async () => {
      okBtn.disabled = true;
      try {
        await this.onConfirm();
      } finally {
        this.close();
      }
    });
  }
}

class PaletteImportModal extends Modal {
  constructor(app, onImport) {
    super(app);
    this.onImport = onImport;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "Import Palette JSON" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Paste a shared { version: 1, slots: { ... } } Palette JSON exported from Taxonomy Note-Taker or Taxonomy PDF Triage.",
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = '{ "version": 1, "slots": { "1": { "hex": "#FFD400", "name": "Yellow", "label": "..." } } }';
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const applyBtn = actions.createEl("button", { text: "Import Palette", cls: "mod-cta" });
    applyBtn.addEventListener("click", async () => {
      try {
        const obj = JSON.parse(ta.value);
        await this.onImport(obj);
        this.close();
      } catch (e) {
        new Notice(`Import failed: ${e.message}`);
      }
    });
  }
}

class ObjectivesImportModal extends Modal {
  constructor(app, onImport) {
    super(app);
    this.onImport = onImport;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "Import Research Objectives JSON" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Paste a { version: 1, objectives: [ ... ] } JSON exported from Taxonomy PDF Triage (Obsidian or Zotero).",
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = '{ "version": 1, "objectives": [{ "id": "p1", "name": "My Project", "objective": "...", "lenses": ["Methods", "Theory"] }] }';
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const applyBtn = actions.createEl("button", { text: "Import Objectives", cls: "mod-cta" });
    applyBtn.addEventListener("click", async () => {
      try {
        const obj = JSON.parse(ta.value);
        await this.onImport(obj);
        this.close();
      } catch (e) {
        new Notice(`Import failed: ${e.message}`);
      }
    });
  }
}

class VisualBookConflictModal extends Modal {
  constructor(app, filePath, onChoice) {
    super(app);
    this.filePath = filePath;
    this.onChoice = onChoice;
    this._resolved = false;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "Visual Book Has Local Edits" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: `"${this.filePath}" already exists and appears to have manual edits (or was not created by Taxonomy PDF Triage). How would you like to proceed?`,
    });
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => {
      this._resolved = true;
      this.onChoice("cancel");
      this.close();
    });
    const copyBtn = actions.createEl("button", { text: "Save as New Versioned Copy ((2))", cls: "mod-cta" });
    copyBtn.addEventListener("click", () => {
      this._resolved = true;
      this.onChoice("copy");
      this.close();
    });
    const overwriteBtn = actions.createEl("button", { text: "Overwrite Existing", cls: "mod-warning" });
    overwriteBtn.addEventListener("click", () => {
      this._resolved = true;
      this.onChoice("overwrite");
      this.close();
    });
  }
  onClose() {
    if (!this._resolved) {
      this._resolved = true;
      this.onChoice("cancel");
    }
  }
}

class OfflineVisualBookModal extends Modal {
  constructor(app, {
    title,
    groups,
    sourceSummary,
    defaultLayout,
    defaultTheme,
    defaultExportExcalidraw = true,
    defaultExportPdf = false,
    hasExcalidraw = true,
    onConfirm,
  }) {
    super(app);
    this.docTitle = title;
    this.groups = groups;
    this.sourceSummary = sourceSummary;
    this.layout = defaultLayout || "bento";
    this.theme = defaultTheme || "auto";
    this.exportExcalidraw = Boolean(defaultExportExcalidraw);
    this.exportPdf = Boolean(defaultExportPdf);
    this.hasExcalidraw = Boolean(hasExcalidraw);
    this.onConfirm = onConfirm;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: `🎨 Offline Visual Book — ${this.docTitle}` });
    const totalQuotes = this.groups.reduce((acc, g) => acc + (g.quotes?.length || 0), 0);
    const statsBar = contentEl.createDiv({ cls: "tpt-stats-bar" });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: "Mode: Offline / Zero AI" });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Categories: ${this.groups.length}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Passages: ${totalQuotes}` });
    if (this.sourceSummary) {
      statsBar.createSpan({ cls: "tpt-stat-pill", text: `Source: ${this.sourceSummary}` });
    }

    const slotsWrap = contentEl.createDiv({ cls: "tpt-preview-slots" });
    for (const g of this.groups) {
      const card = slotsWrap.createDiv({ cls: "tpt-slot-card" });
      const head = card.createDiv({ cls: "tpt-slot-head" });
      const swatch = head.createSpan({ cls: "tpt-swatch" });
      setCssVar(swatch, "--tpt-swatch-color", g.slot.hex);
      head.createSpan({ text: `${g.slot.emoji} ${g.slot.name} (${g.quotes.length})` });
      if (g.slot.label) card.createDiv({ cls: "tpt-slot-label", text: g.slot.label });
    }

    const fmtPanel = contentEl.createDiv({ cls: "tpt-vb-panel" });
    const exRow = fmtPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const exCheck = exRow.createEl("input", { type: "checkbox" });
    exCheck.checked = this.exportExcalidraw;
    exRow.createSpan({ text: "🎨 Generate Excalidraw Visual Book (.excalidraw.md)" });

    const pdfRow = fmtPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const pdfCheck = pdfRow.createEl("input", { type: "checkbox" });
    pdfCheck.checked = this.exportPdf;
    pdfRow.createSpan({ text: "📄 Also export shareable PDF (.pdf)" });

    if (!this.hasExcalidraw) {
      fmtPanel.createDiv({
        cls: "tpt-vb-hint",
        text: "Excalidraw plugin not detected — PDF Visual Books open natively in Obsidian's built-in PDF viewer.",
      });
    }

    new Setting(contentEl)
      .setName("Canvas topology")
      .addDropdown((dd) =>
        dd
          .addOption("bento", "Scholarly Bento Dashboard")
          .addOption("radial", "Concept-Flow Hub (Mind-Map)")
          .addOption("flow", "Research Arc Storyboard (Horizontal Lanes)")
          .setValue(this.layout)
          .onChange((v) => {
            this.layout = v;
          })
      );

    new Setting(contentEl)
      .setName("Canvas theme")
      .addDropdown((dd) =>
        dd
          .addOption("auto", "Match Obsidian")
          .addOption("dark", "Dark")
          .addOption("light", "Light")
          .setValue(this.theme)
          .onChange((v) => {
            this.theme = v;
          })
      );

    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    actions.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
    const genBtn = actions.createEl("button", { text: "🎨 Generate Visual Book", cls: "mod-cta" });
    const syncGenState = () => {
      genBtn.disabled = !exCheck.checked && !pdfCheck.checked;
    };
    exCheck.addEventListener("change", syncGenState);
    pdfCheck.addEventListener("change", syncGenState);
    syncGenState();

    genBtn.addEventListener("click", async () => {
      genBtn.disabled = true;
      await this.onConfirm({
        layout: this.layout,
        theme: this.theme,
        exportExcalidraw: exCheck.checked,
        exportPdf: pdfCheck.checked,
      });
      this.close();
    });
  }
}

class TriagePreviewModal extends Modal {
  constructor(app, {
    title,
    plan,
    taxonomy,
    isZoteroMode,
    hasActiveNote,
    defaultDest,
    visualBookEnabled,
    visualBookAlsoExportPdf = false,
    hasExcalidraw = true,
    visualBookLayout,
    visualBookTheme,
    researchProfiles,
    activeResearchProfileId,
    onManageObjectives,
    onConfirm,
  }) {
    super(app);
    this.docTitle = title;
    this.plan = plan;
    this.taxonomy = taxonomy;
    this.isZoteroMode = isZoteroMode;
    this.hasActiveNote = hasActiveNote;
    this.defaultDest = defaultDest;
    this.visualBookEnabled = visualBookEnabled !== false;
    this.visualBookAlsoExportPdf = Boolean(visualBookAlsoExportPdf);
    this.hasExcalidraw = Boolean(hasExcalidraw);
    this.visualBookLayout = visualBookLayout || "bento";
    this.visualBookTheme = visualBookTheme || "auto";
    this.researchProfiles = TriageCore.normalizeResearchProfiles(researchProfiles);
    this.activeResearchProfileId = String(activeResearchProfileId || "");
    this.onManageObjectives = typeof onManageObjectives === "function" ? onManageObjectives : null;
    this.selectedProfileIds = new Set(
      this.researchProfiles.filter((p) => p.enabled !== false).map((p) => p.id)
    );
    if (!this.selectedProfileIds.size && this.activeResearchProfileId && this.researchProfiles.some((p) => p.id === this.activeResearchProfileId)) {
      this.selectedProfileIds.add(this.activeResearchProfileId);
    }
    this.onConfirm = onConfirm;
    this.selectedSlots = new Set(
      (taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => s.num)
    );
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: `Taxonomy PDF Triage — ${this.docTitle}` });

    const statsBar = contentEl.createDiv({ cls: "tpt-stats-bar" });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Pages scanned: ${this.plan.pagesScanned}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Chunks: ${this.plan.chunks}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Verified: ${this.plan.stats.verified}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Skipped: ${this.plan.stats.skipped}` });

    const slotsWrap = contentEl.createDiv({ cls: "tpt-preview-slots" });
    for (const s of this.taxonomy.slots || []) {
      const slotHl = (this.plan.highlights || []).filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const card = slotsWrap.createDiv({ cls: "tpt-slot-card" });
      const head = card.createDiv({ cls: "tpt-slot-head" });
      const cb = head.createEl("input", { type: "checkbox" });
      cb.checked = this.selectedSlots.has(s.num);
      cb.addEventListener("change", () => {
        if (cb.checked) this.selectedSlots.add(s.num);
        else this.selectedSlots.delete(s.num);
      });

      const swatch = head.createSpan({ cls: "tpt-swatch" });
      setCssVar(swatch, "--tpt-swatch-color", s.hex);
      head.createSpan({ text: `${s.emoji} ${s.name} (${slotHl.length})` });
      if (s.label) {
        card.createDiv({ cls: "tpt-slot-label", text: s.label });
      }

      const ul = card.createEl("ul", { cls: "tpt-quote-list" });
      for (const h of slotHl.slice(0, 3)) {
        const li = ul.createEl("li", { cls: "tpt-quote-item" });
        const preview = h.text.length > 160 ? h.text.slice(0, 157) + "…" : h.text;
        li.createSpan({ text: `“${preview}” ` });
        const reloc = h.relocatedFrom ? ` (relocated from p. ${h.relocatedFrom})` : "";
        li.createSpan({ cls: "tpt-quote-page", text: `— p. ${h.pageLabel}${reloc}` });
      }
      if (slotHl.length > 3) {
        ul.createEl("li", { cls: "tpt-quote-page", text: `…and ${slotHl.length - 3} more verified passage(s)` });
      }
    }

    if (!this.plan.highlights || !this.plan.highlights.length) {
      slotsWrap.createDiv({
        cls: "tpt-modal-desc",
        text: "No passages passed verbatim verification. If this is a scanned PDF without an embedded text layer, OCR it first.",
      });
    }

    if (this.plan.skipped && this.plan.skipped.length) {
      const details = contentEl.createEl("details", { cls: "tpt-skipped-details" });
      details.createEl("summary", { text: `Skipped / unverified proposals (${this.plan.skipped.length})` });
      const sul = details.createEl("ul", { cls: "tpt-skipped-list" });
      for (const sk of this.plan.skipped) {
        const q = (sk.quote || "").slice(0, 100);
        sul.createEl("li", { text: `[${sk.reason}] p.${sk.page || "?"} (slot ${sk.slot || "?"}): ${q}` });
      }
    }

    let chosenDest = this.defaultDest;
    if (chosenDest === "ask" || (chosenDest === "active" && !this.hasActiveNote)) {
      chosenDest = this.hasActiveNote ? "active" : "companion";
    }

    new Setting(contentEl)
      .setName("Summary destination")
      .addDropdown((dd) => {
        dd.addOption("active", "Insert into active note");
        dd.addOption("companion", "Create companion note");
        dd.addOption("clipboard", "Copy to clipboard");
        if (!this.hasActiveNote) {
          const opt = dd.selectEl.querySelector('option[value="active"]');
          if (opt) opt.disabled = true;
        }
        dd.setValue(chosenDest);
        dd.onChange((v) => {
          chosenDest = v;
        });
      });

    const objSetting = new Setting(contentEl)
      .setName("Research objectives / project lenses")
      .setDesc("Check one or more objectives to generate color-coded 🎯 Why It Matters blocks (conceptual synthesis anchored to verified highlights).");
    if (this.onManageObjectives) {
      objSetting.addButton((b) =>
        b.setButtonText("⚙️ Manage / Create…").onClick(() => {
          const prevIds = new Set(this.researchProfiles.map((p) => p.id));
          this.onManageObjectives((updated) => {
            this.researchProfiles = TriageCore.normalizeResearchProfiles(updated);
            const validIds = new Set(this.researchProfiles.map((p) => p.id));
            for (const id of [...this.selectedProfileIds]) {
              if (!validIds.has(id)) this.selectedProfileIds.delete(id);
            }
            for (const p of this.researchProfiles) {
              if (p.enabled !== false && !prevIds.has(p.id)) this.selectedProfileIds.add(p.id);
            }
            renderPreviewObjectives();
          });
        })
      );
    }
    objSetting.addButton((b) =>
      b.setButtonText("? Guide").onClick(() => {
        new ObjectivesGuideModal(this.app).open();
      })
    );

    const objBox = contentEl.createDiv({ cls: "tpt-obj-check-list" });
    const renderPreviewObjectives = () => {
      objBox.empty();
      if (!this.researchProfiles.length) {
        objBox.createDiv({
          cls: "tpt-modal-desc",
          text: "None configured yet — click “⚙️ Manage / Create…” to define frameworks or working constructs.",
        });
        return;
      }
      for (const p of this.researchProfiles) {
        const row = objBox.createDiv({ cls: "tpt-obj-check-row" });
        const cb = row.createEl("input", { type: "checkbox" });
        cb.checked = this.selectedProfileIds.has(p.id);
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedProfileIds.add(p.id);
          else this.selectedProfileIds.delete(p.id);
        });
        const sw = row.createSpan({ cls: "tpt-swatch" });
        setCssVar(sw, "--tpt-swatch-color", p.color || TriageCore.DEFAULT_OBJECTIVE_COLOR);
        const metaBits = [];
        if (p.lensEntries?.length) metaBits.push(`${p.lensEntries.length} lens${p.lensEntries.length === 1 ? "" : "es"}`);
        if (p.sources?.length) metaBits.push(`${p.sources.length} source${p.sources.length === 1 ? "" : "s"}`);
        if (p.contextBrief) metaBits.push("primed");
        const suffix = metaBits.length ? ` (${metaBits.join(", ")})` : "";
        row.createSpan({ text: `${p.name}${suffix}` });
      }
    };
    renderPreviewObjectives();

    // Excalidraw & Shareable PDF Visual Book controls
    const vbPanel = contentEl.createDiv({ cls: "tpt-vb-panel" });
    const vbRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const vbCheck = vbRow.createEl("input", { type: "checkbox" });
    vbCheck.checked = this.visualBookEnabled;
    vbRow.createSpan({ text: "🎨 Also generate Excalidraw Visual Book (.excalidraw.md)" });

    const pdfRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const pdfCheck = pdfRow.createEl("input", { type: "checkbox" });
    pdfCheck.checked = this.visualBookAlsoExportPdf;
    pdfRow.createSpan({ text: "📄 Also export shareable PDF (.pdf)" });

    if (!this.hasExcalidraw) {
      vbPanel.createDiv({
        cls: "tpt-vb-hint",
        text: "Excalidraw plugin not detected — PDF Visual Books open natively in Obsidian's built-in PDF viewer.",
      });
    }

    let vbLayout = this.visualBookLayout;
    let vbTheme = this.visualBookTheme;

    const vbControls = vbPanel.createDiv({ cls: "tpt-vb-controls" });
    const layGrp = vbControls.createDiv({ cls: "tpt-vb-control-group" });
    layGrp.createSpan({ text: "Layout:" });
    const laySel = layGrp.createEl("select", { cls: "dropdown" });
    for (const [val, lbl] of [
      ["bento", "Scholarly Bento"],
      ["radial", "Concept Hub"],
      ["flow", "Research Flow"],
    ]) {
      const opt = laySel.createEl("option", { value: val, text: lbl });
      if (val === vbLayout) opt.selected = true;
    }
    laySel.addEventListener("change", () => {
      vbLayout = laySel.value;
    });

    const thmGrp = vbControls.createDiv({ cls: "tpt-vb-control-group" });
    thmGrp.createSpan({ text: "Theme:" });
    const thmSel = thmGrp.createEl("select", { cls: "dropdown" });
    for (const [val, lbl] of [
      ["auto", "Match Obsidian"],
      ["dark", "Dark"],
      ["light", "Light"],
    ]) {
      const opt = thmSel.createEl("option", { value: val, text: lbl });
      if (val === vbTheme) opt.selected = true;
    }
    thmSel.addEventListener("change", () => {
      vbTheme = thmSel.value;
    });

    const payloadFor = (action, forceVb = false) => {
      let genEx = vbCheck.checked;
      let genPdf = pdfCheck.checked;
      if (forceVb && !genEx && !genPdf) {
        if (this.hasExcalidraw) genEx = true;
        else genPdf = true;
      }
      const chosenProfileIds = [...this.selectedProfileIds];
      return {
        action,
        destination: chosenDest,
        includeSlots: [...this.selectedSlots],
        generateVisualBook: genEx,
        generatePdf: genPdf,
        visualBookLayout: vbLayout,
        visualBookTheme: vbTheme,
        profileId: chosenProfileIds[0] || "",
        profileIds: chosenProfileIds,
      };
    };

    const hasHighlights = Boolean(this.plan.highlights && this.plan.highlights.length);
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    const vbOnlyBtn = actions.createEl("button", {
      text: "🎨 Visual Book only",
    });
    vbOnlyBtn.disabled = !hasHighlights;
    vbOnlyBtn.addEventListener("click", async () => {
      vbOnlyBtn.disabled = true;
      await this.onConfirm(payloadFor("visual-book-only", true));
      this.close();
    });

    const summaryOnlyBtn = actions.createEl("button", {
      text: "Build colored summary only (no PDF highlights)",
    });
    summaryOnlyBtn.disabled = !hasHighlights;
    summaryOnlyBtn.addEventListener("click", async () => {
      summaryOnlyBtn.disabled = true;
      await this.onConfirm(payloadFor("summary", false));
      this.close();
    });

    const applyBtn = actions.createEl("button", {
      text: "Apply highlights + build colored summary",
      cls: "mod-cta",
    });
    if (!this.isZoteroMode) {
      applyBtn.disabled = true;
      applyBtn.title = "PDF highlights require Zotero mode";
    } else if (!hasHighlights) {
      applyBtn.disabled = true;
    }
    applyBtn.addEventListener("click", async () => {
      applyBtn.disabled = true;
      await this.onConfirm(payloadFor("apply", false));
      this.close();
    });
  }
}

// ── Settings Tab ──────────────────────────────────────────────────────────────

class ResearchObjectivesModal extends Modal {
  constructor(app, plugin, onDone = null) {
    super(app);
    this.plugin = plugin;
    this.onDone = typeof onDone === "function" ? onDone : null;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl?.addClass?.("tpt-obj-modal");
    contentEl.createEl("h2", { text: "🎯 Research Objectives / Project Lenses" });
    this.editorWrap = contentEl.createDiv();
    const rerender = () => {
      this.editorWrap.empty();
      this.plugin.renderResearchObjectivesEditor(this.editorWrap, rerender);
    };
    rerender();

    const footer = contentEl.createDiv({ cls: "tpt-batch-footer" });
    footer.createSpan({
      cls: "tpt-modal-desc",
      text: "Changes save automatically and sync immediately to Batch & Preview.",
    });
    const doneBtn = footer.createEl("button", { cls: "mod-cta", text: "Done" });
    doneBtn.addEventListener("click", () => this.close());
  }

  onClose() {
    this.contentEl.empty();
    if (this.onDone) {
      try {
        this.onDone(this.plugin.settings.researchProfiles);
      } catch (_) {}
    }
  }
}

class BatchTriageModal extends Modal {
  constructor(app, plugin, opts) {
    super(app);
    this.plugin = plugin;
    this.opts = opts || {};
    this.running = false;
    this.paused = false;
    this.cancelled = false;
    this.timerId = null;
    this.startTimeMs = 0;
    this.rows = [];
    this.selectedSlots = new Set();
    this.selectedProfileIds = new Set();
    this.totals = {
      done: 0,
      total: 0,
      highlights: 0,
      notes: 0,
      visuals: 0,
      skipped: 0,
      errors: 0,
    };
  }

  formatElapsed(ms) {
    const secs = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl?.addClass?.("tpt-batch-modal");

    const targets = Array.isArray(this.opts.targets) ? this.opts.targets : [];
    const taxonomy = this.plugin.resolveActiveTaxonomy();
    const cfg = this.plugin.getLlmConfig();
    const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
    const profiles = TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles);

    const head = contentEl.createDiv({ cls: "tpt-batch-head" });
    const titleWrap = head.createDiv({ cls: "tpt-batch-title-wrap" });
    titleWrap.createEl("h2", {
      text: this.opts.title || `🧠 Batch Taxonomy PDF Triage (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
    });
    titleWrap.createDiv({
      cls: "tpt-modal-desc",
      text: "Sequential 1-by-1 processing with verbatim verification, retry backoff, scanned-PDF detection, and non-destructive Visual Book saving.",
    });
    head.createSpan({ cls: "tpt-pill tpt-batch-model-pill", text: `${cfg.provider} · ${cfg.model}` });

    // Overall Progress Panel
    const progPanel = contentEl.createDiv({ cls: "tpt-batch-prog-panel" });
    const progTop = progPanel.createDiv({ cls: "tpt-batch-prog-top" });
    this.statusLineEl = progTop.createSpan({
      text: targets.length
        ? `Ready — ${targets.length} PDF(s) queued${targets.filter((t) => t.alreadyTriaged).length ? ` (${targets.filter((t) => t.alreadyTriaged).length} already triaged)` : ""}.`
        : "No PDFs found.",
    });
    this.elapsedEl = progTop.createSpan({ cls: "tpt-modal-desc", text: "00:00" });
    this.progBarEl = progPanel.createEl("progress", { cls: "tpt-batch-progress" });
    this.progBarEl.max = 100;
    this.progBarEl.value = 0;

    const totRow = progPanel.createDiv({ cls: "tpt-batch-totals" });
    this.totEls = {
      done: this.makePill(totRow, "Done", `0/${targets.length}`),
      highlights: this.makePill(totRow, "Highlights", "0"),
      notes: this.makePill(totRow, "Notes", "0"),
      visuals: this.makePill(totRow, "Visuals", "0"),
      skipped: this.makePill(totRow, "Skipped", "0"),
      errors: this.makePill(totRow, "Errors", "0"),
    };

    // Config Panel
    this.cfgEl = contentEl.createDiv({ cls: "tpt-batch-config" });
    const row1 = this.cfgEl.createDiv({ cls: "tpt-batch-cfg-row" });

    const modeLbl = row1.createEl("label", { cls: "tpt-batch-field" });
    modeLbl.createSpan({ text: "Mode: " });
    this.modeSel = modeLbl.createEl("select");
    for (const [val, txt] of [
      ["summary+visuals", "Summary Note + Visual Book(s)"],
      ["summary", "Summary Note Only"],
      ["visuals", "Visual Book(s) Only (No Summary Note)"],
    ]) {
      const opt = this.modeSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.modeSel.value = this.opts.modeHint || "summary+visuals";

    const delayLbl = row1.createEl("label", { cls: "tpt-batch-field" });
    delayLbl.createSpan({ text: "Pacing: " });
    this.delaySel = delayLbl.createEl("select");
    for (const [val, txt] of [
      ["0", "0s (Local / Ollama)"],
      ["1000", "1s between PDFs"],
      ["2000", "2s between PDFs (Cloud)"],
      ["4000", "4s (Conservative)"],
    ]) {
      const opt = this.delaySel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.delaySel.value = TriageCore.isLocalLLM(cfg) ? "0" : "2000";

    const skipLbl = row1.createEl("label", { cls: "tpt-batch-check" });
    this.skipCb = skipLbl.createEl("input", { type: "checkbox" });
    this.skipCb.checked = true;
    skipLbl.createSpan({ text: "⏭ Skip already-triaged PDFs" });

    const row2 = this.cfgEl.createDiv({ cls: "tpt-batch-cfg-row" });
    const excLbl = row2.createEl("label", { cls: "tpt-batch-check" });
    this.excCb = excLbl.createEl("input", { type: "checkbox" });
    this.excCb.checked = hasExcalidraw ? this.plugin.settings.visualBookEnabledInPreview !== false : false;
    excLbl.createSpan({ text: hasExcalidraw ? "🎨 Excalidraw (.excalidraw.md)" : "🎨 Excalidraw (plugin not installed)" });

    const pdfLbl = row2.createEl("label", { cls: "tpt-batch-check" });
    this.pdfCb = pdfLbl.createEl("input", { type: "checkbox" });
    this.pdfCb.checked = !hasExcalidraw ? true : !!this.plugin.settings.visualBookAlsoExportPdf;
    pdfLbl.createSpan({ text: "📄 Shareable PDF (.pdf)" });

    const layLbl = row2.createEl("label", { cls: "tpt-batch-field" });
    layLbl.createSpan({ text: "Layout: " });
    this.layoutSel = layLbl.createEl("select");
    for (const [val, txt] of [
      ["bento", "Scholarly Bento"],
      ["radial", "Concept Hub"],
      ["flow", "Research Flow"],
    ]) {
      const opt = this.layoutSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.layoutSel.value = this.plugin.settings.visualBookLayout || "bento";

    const thmLbl = row2.createEl("label", { cls: "tpt-batch-field" });
    thmLbl.createSpan({ text: "Theme: " });
    this.themeSel = thmLbl.createEl("select");
    for (const [val, txt] of [
      ["auto", "Auto"],
      ["dark", "Dark"],
      ["light", "Light"],
    ]) {
      const opt = this.themeSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.themeSel.value = this.plugin.settings.visualBookTheme || "auto";

    // Taxonomy Slot Chips
    this.selectedSlots = new Set((taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));
    const slotsSub = this.cfgEl.createDiv({ cls: "tpt-batch-sub" });
    slotsSub.createDiv({ cls: "tpt-profile-sublabel", text: "Active Taxonomy Categories" });
    const slotWrap = slotsSub.createDiv({ cls: "tpt-batch-chips" });
    for (const s of taxonomy.slots || []) {
      const chip = slotWrap.createEl("label", { cls: "tpt-batch-chip" });
      const cb = chip.createEl("input", { type: "checkbox" });
      cb.checked = this.selectedSlots.has(String(s.num));
      cb.addEventListener("change", () => {
        if (cb.checked) this.selectedSlots.add(String(s.num));
        else this.selectedSlots.delete(String(s.num));
      });
      const sw = chip.createSpan({ cls: "tpt-swatch" });
      setCssVar(sw, "--tpt-swatch-color", s.hex || "#FFD400");
      chip.createSpan({ text: s.name || `Slot ${s.num}` });
    }

    // Multi-Color Research Objectives (always visible + Manage/Create dialog button)
    this.selectedProfileIds = new Set(profiles.filter((p) => p && p.enabled !== false).map((p) => String(p.id || "")));
    const objSub = this.cfgEl.createDiv({ cls: "tpt-batch-sub" });
    const objHead = objSub.createDiv({ cls: "tpt-batch-prog-top" });
    objHead.createSpan({ cls: "tpt-profile-sublabel", text: "🎯 Research Objectives / Project Lenses" });
    const objBtns = objHead.createDiv({ cls: "tpt-batch-qbtns" });
    this.btnManageObj = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "⚙️ Manage / Create Objectives…" });
    const guideBtn = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "? Guide" });
    guideBtn.addEventListener("click", () => new ObjectivesGuideModal(this.app).open());
    this.objWrapEl = objSub.createDiv({ cls: "tpt-batch-chips" });

    this.renderObjectivesChips = (list, { autoSelectNew = false, prevIds = null } = {}) => {
      const norm = TriageCore.normalizeResearchProfiles(list);
      const validIds = new Set(norm.map((p) => p.id));
      for (const id of [...this.selectedProfileIds]) {
        if (!validIds.has(id)) this.selectedProfileIds.delete(id);
      }
      if (autoSelectNew) {
        for (const p of norm) {
          if (p.enabled !== false && (!prevIds || !prevIds.has(p.id))) {
            this.selectedProfileIds.add(p.id);
          }
        }
      }
      this.objWrapEl.empty();
      if (!norm.length) {
        this.objWrapEl.createSpan({
          cls: "tpt-modal-desc",
          text: "None configured yet — click “⚙️ Manage / Create Objectives…” to add frameworks or working constructs.",
        });
        return;
      }
      for (const p of norm) {
        const chip = this.objWrapEl.createEl("label", { cls: "tpt-batch-chip" });
        const cb = chip.createEl("input", { type: "checkbox" });
        cb.checked = this.selectedProfileIds.has(String(p.id || ""));
        cb.disabled = this.running;
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedProfileIds.add(String(p.id || ""));
          else this.selectedProfileIds.delete(String(p.id || ""));
        });
        const sw = chip.createSpan({ cls: "tpt-swatch" });
        setCssVar(sw, "--tpt-swatch-color", p.color || "#FFD400");
        const meta = [];
        const lCount = Array.isArray(p.lensEntries) ? p.lensEntries.length : (Array.isArray(p.lenses) ? p.lenses.length : 0);
        if (lCount) meta.push(`${lCount}L`);
        if (p.contextBrief) meta.push("primed");
        chip.createSpan({ text: `${p.name || p.id}${meta.length ? ` (${meta.join(", ")})` : ""}` });
      }
    };
    this.renderObjectivesChips(profiles);
    this.btnManageObj.addEventListener("click", () => {
      const prevIds = new Set(TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles).map((p) => p.id));
      this.plugin.openResearchObjectivesModal((updated) => {
        this.renderObjectivesChips(updated, { autoSelectNew: true, prevIds });
      });
    });

    // Queue Header & Rows
    const qBar = contentEl.createDiv({ cls: "tpt-batch-qbar" });
    this.queueCountEl = qBar.createSpan({ cls: "tpt-profile-sublabel" });
    const qBtns = qBar.createDiv({ cls: "tpt-batch-qbtns" });
    this.btnClearTriage = qBtns.createEl("button", { cls: "tpt-mini-btn tpt-err-btn", text: "🗑️ Clear Triage (Selected)" });
    this.btnClearTriage.title = "Move companion summaries and untouched auto-generated Visual Books for checked PDFs to Obsidian Trash (preserves hand-edited canvases)";
    this.btnSelAll = qBtns.createEl("button", { cls: "tpt-mini-btn", text: "Select All" });
    this.btnSelUntriaged = qBtns.createEl("button", { cls: "tpt-mini-btn", text: "Untriaged Only" });
    this.btnSelNone = qBtns.createEl("button", { cls: "tpt-mini-btn", text: "Select None" });

    const rowsEl = contentEl.createDiv({ cls: "tpt-batch-rows" });
    this.rows = [];
    for (const t of targets) {
      const rowEl = rowsEl.createDiv({ cls: "tpt-brow is-queued" });
      const top = rowEl.createDiv({ cls: "tpt-brow-top" });
      const cb = top.createEl("input", { type: "checkbox" });
      cb.checked = true;
      const meta = top.createDiv({ cls: "tpt-brow-meta" });
      const titleEl = meta.createDiv({ cls: "tpt-brow-title", text: t.file.basename });
      titleEl.title = t.file.path;
      meta.createDiv({ cls: "tpt-brow-sub", text: t.file.path });
      let badgeEl = null;
      if (t.alreadyTriaged) {
        badgeEl = top.createSpan({ cls: "tpt-batch-badge is-triaged", text: "Triaged" });
        const parts = [];
        if (t.hasSummary) parts.push("Summary note");
        if (t.hasExcalidraw) parts.push("Excalidraw");
        if (t.hasPdfVisual) parts.push("PDF Visual Book");
        badgeEl.title = `Existing: ${parts.join(", ")}`;
      }
      const statusEl = top.createSpan({ cls: "tpt-brow-status", text: "⏳ Queued" });
      const errBtnEl = top.createEl("button", { cls: "tpt-mini-btn tpt-err-btn", text: "Details…" });
      errBtnEl.hidden = true;

      const bottom = rowEl.createDiv({ cls: "tpt-brow-bottom" });
      const progEl = bottom.createEl("progress", { cls: "tpt-brow-prog" });
      progEl.max = 100;
      progEl.value = 0;
      const detailEl = bottom.createSpan({ cls: "tpt-brow-detail", text: "" });

      const rec = {
        target: t,
        checked: true,
        state: "queued",
        errorInfo: null,
        rowEl,
        cbEl: cb,
        badgeEl,
        statusEl,
        errBtnEl,
        progEl,
        detailEl,
      };
      const showErr = () => {
        if (!rec.errorInfo) return;
        const info = rec.errorInfo;
        const report = [
          `File: ${info.path}`,
          `Model: ${info.model}`,
          `Error: ${info.message}`,
          info.stack ? `\nStack:\n${info.stack}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        const m = new Modal(this.app);
        m.onOpen = () => {
          m.contentEl.empty();
          m.contentEl.createEl("h3", { text: `Batch Error Details — ${info.title}` });
          const pre = m.contentEl.createEl("pre", { cls: "tpt-err-pre", text: report });
          pre.setAttribute("tabindex", "0");
          const acts = m.contentEl.createDiv({ cls: "tpt-modal-actions" });
          acts.createEl("button", { text: "Copy Error Details" }).addEventListener("click", async () => {
            try {
              await navigator.clipboard.writeText(report);
              new Notice("Copied batch error details to clipboard.");
            } catch (_) {}
          });
          acts.createEl("button", { cls: "mod-cta", text: "Close" }).addEventListener("click", () => m.close());
        };
        m.open();
      };
      errBtnEl.addEventListener("click", showErr);
      statusEl.addEventListener("click", () => {
        if (rec.state === "error") showErr();
      });
      detailEl.addEventListener("click", () => {
        if (rec.state === "error") showErr();
      });
      cb.addEventListener("change", () => {
        rec.checked = cb.checked;
        this.updateQueueHeader();
      });
      this.rows.push(rec);
    }

    if (!targets.length) {
      rowsEl.createDiv({ cls: "tpt-modal-desc", text: "No PDF files found in this selection or folder." });
    }

    // Footer Actions
    const footer = contentEl.createDiv({ cls: "tpt-batch-footer" });
    const leftActs = footer.createDiv({ cls: "tpt-batch-acts" });
    this.btnPause = leftActs.createEl("button", { text: "⏸ Pause" });
    this.btnPause.hidden = true;
    this.btnStop = leftActs.createEl("button", { cls: "mod-warning", text: "⏹ Stop" });
    this.btnStop.hidden = true;
    this.btnRetry = leftActs.createEl("button", { text: "↻ Retry Failed" });
    this.btnRetry.hidden = true;

    const rightActs = footer.createDiv({ cls: "tpt-batch-acts" });
    this.btnClose = rightActs.createEl("button", { text: "Close" });
    this.btnStart = rightActs.createEl("button", { cls: "mod-cta", text: "▶ Start Batch" });

    this.skipCb.addEventListener("change", () => this.updateQueueHeader());
    this.btnClearTriage.addEventListener("click", async () => {
      if (this.running) return;
      const checkedRows = this.rows.filter((r) => r.checked);
      if (!checkedRows.length) return;
      this.btnClearTriage.disabled = true;
      try {
        const res = await this.plugin.runInteractiveClearAllTriage(
          checkedRows.map((r) => r.target.file),
          `${checkedRows.length} selected queue PDF${checkedRows.length === 1 ? "" : "s"}`
        );
        if (res && !res.cancelled) {
          for (const r of checkedRows) {
            const fresh = this.plugin.detectPdfTriageState(r.target.file);
            Object.assign(r.target, fresh);
            if (!r.target.alreadyTriaged && r.badgeEl) {
              r.badgeEl.remove();
              r.badgeEl = null;
            }
            this.setRowState(r, "queued", "⏳ Queued", res.deletedTotal > 0 ? "Triage cleared — ready to re-run" : "", 0);
          }
          this.statusLineEl.setText(
            res.deletedTotal > 0
              ? `Moved ${res.deletedTotal} AI triage file(s) to Trash${res.keptHandEdited ? ` (${res.keptHandEdited} hand-edited canvas preserved)` : ""} — ready to re-run.`
              : `No untouched AI triage files found for ${checkedRows.length} selected PDF(s).`
          );
          this.updateQueueHeader();
        }
      } finally {
        if (!this.running) this.updateQueueHeader();
      }
    });
    this.btnSelAll.addEventListener("click", () => {
      for (const r of this.rows) {
        r.checked = true;
        r.cbEl.checked = true;
      }
      this.updateQueueHeader();
    });
    this.btnSelUntriaged.addEventListener("click", () => {
      for (const r of this.rows) {
        r.checked = !r.target.alreadyTriaged;
        r.cbEl.checked = r.checked;
      }
      this.updateQueueHeader();
    });
    this.btnSelNone.addEventListener("click", () => {
      for (const r of this.rows) {
        r.checked = false;
        r.cbEl.checked = false;
      }
      this.updateQueueHeader();
    });

    this.btnStart.addEventListener("click", () => { this.runBatch(); });
    this.btnPause.addEventListener("click", () => {
      if (!this.running) return;
      this.paused = !this.paused;
      this.btnPause.setText(this.paused ? "▶ Resume" : "⏸ Pause");
    });
    this.btnStop.addEventListener("click", () => {
      if (!this.running) return;
      this.cancelled = true;
      this.paused = false;
      this.statusLineEl.setText("Stopping after current step…");
    });
    this.btnRetry.addEventListener("click", () => {
      if (this.running) return;
      const failed = this.rows.filter((r) => r.state === "error");
      if (!failed.length) return;
      for (const r of this.rows) {
        r.checked = r.state === "error";
        r.cbEl.checked = r.checked;
      }
      this.updateQueueHeader();
      this.runBatch(failed);
    });
    this.btnClose.addEventListener("click", () => {
      this.cancelled = true;
      this.paused = false;
      this.close();
    });

    this.totals.total = targets.length;
    this.updateQueueHeader();
  }

  makePill(parent, label, initial) {
    const pill = parent.createSpan({ cls: "tpt-pill" });
    pill.createSpan({ text: `${label}: ` });
    return pill.createEl("strong", { text: initial });
  }

  updateTotalsUI() {
    this.totEls.done.setText(`${this.totals.done}/${this.totals.total}`);
    this.totEls.highlights.setText(String(this.totals.highlights));
    this.totEls.notes.setText(String(this.totals.notes));
    this.totEls.visuals.setText(String(this.totals.visuals));
    this.totEls.skipped.setText(String(this.totals.skipped));
    this.totEls.errors.setText(String(this.totals.errors));
  }

  updateQueueHeader() {
    const checked = this.rows.filter((r) => r.checked);
    const triaged = checked.filter((r) => r.target.alreadyTriaged).length;
    const extra = this.skipCb?.checked && triaged > 0 ? ` (${triaged} already triaged will be skipped)` : "";
    this.queueCountEl.setText(`Queue: ${checked.length} of ${this.rows.length} PDF(s) selected${extra}`);
    if (!this.running) {
      this.btnStart.setText(`▶ Start Batch (${checked.length} PDF${checked.length === 1 ? "" : "s"})`);
      this.btnStart.disabled = checked.length === 0;
      if (this.btnClearTriage) this.btnClearTriage.disabled = checked.length === 0;
    }
  }

  setControlsDisabled(disabled) {
    for (const el of [
      this.modeSel,
      this.delaySel,
      this.skipCb,
      this.excCb,
      this.pdfCb,
      this.layoutSel,
      this.themeSel,
      this.btnManageObj,
      this.btnClearTriage,
      this.btnSelAll,
      this.btnSelUntriaged,
      this.btnSelNone,
    ]) {
      if (el) el.disabled = disabled;
    }
    this.cfgEl?.querySelectorAll?.("input[type='checkbox']")?.forEach?.((cb) => {
      cb.disabled = disabled;
    });
    for (const r of this.rows) {
      if (r.cbEl) r.cbEl.disabled = disabled;
    }
  }

  setRowState(r, state, statusText, detailText, pct) {
    r.state = state;
    r.rowEl.className = `tpt-brow is-${state}`;
    if (statusText != null) r.statusEl.setText(statusText);
    if (detailText != null) {
      r.detailEl.setText(detailText);
      r.detailEl.title = detailText;
    }
    if (r.errBtnEl) r.errBtnEl.hidden = state !== "error";
    if (pct != null) r.progEl.value = Math.max(0, Math.min(100, Math.round(pct)));
  }

  async sleepStep(ms) {
    const deadline = Date.now() + Math.max(0, Number(ms) || 0);
    while (Date.now() < deadline) {
      if (this.cancelled) return;
      await new Promise((res) => setTimeout(res, Math.min(120, Math.max(10, deadline - Date.now()))));
    }
  }

  async waitWhilePaused(completed, total) {
    if (!this.paused || this.cancelled) return;
    this.statusLineEl.setText(`Paused at ${completed} of ${total} — click Resume to continue.`);
    while (this.paused && !this.cancelled) {
      await new Promise((res) => setTimeout(res, 150));
    }
  }

  async runBatch(targetRows) {
    if (this.running) return;
    const queue = Array.isArray(targetRows) ? targetRows : this.rows.filter((r) => r.checked);
    if (!queue.length) return;

    let cfg;
    try {
      cfg = this.plugin.getLlmConfig();
      this.plugin.ensureLlmReady(cfg);
    } catch (e) {
      new Notice(e.message);
      this.statusLineEl.setText(e.message);
      return;
    }

    const mode = this.modeSel.value || "summary+visuals";
    const delayMs = Math.max(0, Number(this.delaySel.value || 0) || 0);
    const skipTriaged = !!this.skipCb.checked;
    let genExc = mode !== "summary" && !!this.excCb.checked;
    let genPdf = mode !== "summary" && !!this.pdfCb.checked;
    if (mode === "visuals" && !genExc && !genPdf) {
      genPdf = true;
      this.pdfCb.checked = true;
    }
    const layout = this.layoutSel.value || "bento";
    const theme = this.themeSel.value || "auto";
    const includeSlots = [...this.selectedSlots];
    const profileIds = [...this.selectedProfileIds];
    const activeProfiles = this.plugin.getActiveResearchProfiles(profileIds);
    const taxonomy = this.plugin.resolveActiveTaxonomy();

    this.plugin.settings.visualBookLayout = layout;
    this.plugin.settings.visualBookTheme = theme;
    if (mode !== "summary") {
      this.plugin.settings.visualBookAlsoExportPdf = !!genPdf;
    }
    await this.plugin.saveSettings();

    this.running = true;
    this.paused = false;
    this.cancelled = false;
    this.startTimeMs = Date.now();
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => {
      if (this.elapsedEl) this.elapsedEl.setText(this.formatElapsed(Date.now() - this.startTimeMs));
    }, 500);

    this.totals = {
      done: 0,
      total: queue.length,
      highlights: 0,
      notes: 0,
      visuals: 0,
      skipped: 0,
      errors: 0,
    };
    this.updateTotalsUI();
    for (const r of queue) this.setRowState(r, "queued", "⏳ Queued", "", 0);

    this.setControlsDisabled(true);
    this.btnStart.disabled = true;
    this.btnPause.hidden = false;
    this.btnPause.setText("⏸ Pause");
    this.btnStop.hidden = false;
    this.btnRetry.hidden = true;
    this.progBarEl.value = 0;

    try {
      for (let i = 0; i < queue.length; i++) {
        await this.waitWhilePaused(i, queue.length);
        if (this.cancelled) {
          for (let j = i; j < queue.length; j++) {
            this.setRowState(queue[j], "skipped", "⏹ Stopped", "Batch stopped by user", 0);
          }
          break;
        }

        const r = queue[i];
        const pdfFile = r.target.file;
        const idxLabel = `${i + 1}/${queue.length}`;
        this.statusLineEl.setText(`Processing ${idxLabel}: ${pdfFile.basename}`);
        try {
          r.rowEl.scrollIntoView?.({ block: "nearest" });
        } catch (_) {}

        if (skipTriaged && r.target.alreadyTriaged) {
          this.totals.skipped++;
          this.totals.done++;
          this.setRowState(r, "skipped", "⏭ Skipped", "Already triaged (existing summary or Visual Book)", 100);
          this.updateTotalsUI();
          this.progBarEl.value = Math.round(((i + 1) / queue.length) * 100);
          continue;
        }

        this.setRowState(r, "running", "🔄 Extracting…", "Reading PDF text layer via PDF.js", 10);
        try {
          const buf = await this.app.vault.readBinary(pdfFile);
          const pages = await this.plugin.extractPagesFromBuffer(buf);
          const textCheck = TriageCore.hasExtractableText(pages);
          if (!textCheck.hasText) {
            this.totals.skipped++;
            this.totals.done++;
            this.setRowState(r, "skipped", "⏭ No Text", "No extractable text layer (scanned/image-only PDF — run OCR first)", 100);
            this.updateTotalsUI();
            this.progBarEl.value = Math.round(((i + 1) / queue.length) * 100);
            continue;
          }

          const plan = await TriageCore.runTriage({
            pages,
            taxonomy,
            opts: Object.assign(
              TriageCore.effectiveChunkOpts(cfg, {
                pagesPerChunk: this.plugin.settings.pagesPerChunk,
                overlapPages: this.plugin.settings.overlapPages,
                maxCharsPerChunk: this.plugin.settings.maxCharsPerChunk,
                maxPerPage: this.plugin.settings.maxPerPage,
                skipReferences: this.plugin.settings.skipReferences !== false,
              }),
              { activeProfiles }
            ),
            isCancelled: () => this.cancelled,
            onProgress: ({ chunkIndex, totalChunks }) => {
              const pct = 15 + Math.round(((chunkIndex + 1) / Math.max(1, totalChunks)) * 45);
              this.setRowState(
                r,
                "running",
                `🔄 Chunk ${chunkIndex + 1}/${totalChunks}`,
                `Verifying verbatim passages (chunk ${chunkIndex + 1}/${totalChunks})`,
                pct
              );
              this.progBarEl.value = Math.min(99, Math.round(((i + pct / 100) / queue.length) * 100));
            },
            llm: (prompt) =>
              TriageCore.callLLM(cfg, prompt, httpObsidian, {
                isCancelled: () => this.cancelled,
                onRetry: ({ attempt, maxRetries, delayMs, status }) => {
                  const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
                  this.setRowState(r, "running", `⏳ Retry ${attempt}/${maxRetries}`, `HTTP ${status || "net"} — waiting ${sec}s`, 30);
                },
              }),
          });

          if (!plan.highlights || !plan.highlights.length) {
            this.totals.skipped++;
            this.totals.done++;
            this.setRowState(r, "skipped", "⏭ Skipped", "0 passages passed verbatim verification", 100);
            this.updateTotalsUI();
            this.progBarEl.value = Math.round(((i + 1) / queue.length) * 100);
            continue;
          }

          const wantAnyVisual = Boolean(genExc || genPdf);
          const needSynth =
            (wantAnyVisual && this.plugin.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0;
          let synthesis = { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [] };
          if (needSynth) {
            this.setRowState(r, "running", "🔄 Synthesizing…", "Synthesizing thesis & research objectives", 68);
            synthesis = await this.plugin.runOptionalSynthesis({
              cfg,
              title: pdfFile.basename,
              plan,
              taxonomy,
              includeSlots,
              activeProfiles,
              quiet: true,
              isCancelled: () => this.cancelled,
              onRetry: ({ attempt, maxRetries, delayMs, status }) => {
                const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
                this.setRowState(r, "running", `⏳ Synth retry ${attempt}/${maxRetries}`, `HTTP ${status || "net"} — waiting ${sec}s`, 72);
              },
            });
          }

          this.plugin.syncBodyCssVars(
            synthesis.projectConnectionsList?.length ? synthesis.projectConnectionsList : activeProfiles
          );

          let visualLinks = [];
          let visualCount = 0;
          if (wantAnyVisual) {
            this.setRowState(r, "running", "🔄 Visuals…", "Generating Visual Book file(s)", 82);
            const noteMeta = this.plugin.extractMetadataFromNote(null, pdfFile.basename);
            const vbInput = VisualBookCore.buildVisualBookFromPlan({
              plan,
              taxonomy,
              title: noteMeta.title || pdfFile.basename,
              subtitle: noteMeta.subtitle,
              citekey: noteMeta.citekey,
              citation: noteMeta.citation,
              sourceNotePath: "",
              pdfPath: pdfFile.path,
              zoteroParentKey: "",
              zoteroLibPath: "library",
              thesis: synthesis.thesis,
              modelLabel: `${cfg.provider} (${cfg.model})`,
              dateISO: new Date().toISOString().slice(0, 10),
              diagram: this.plugin.settings.visualBookGenerateDiagram !== false ? synthesis.diagram : null,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              includeSlots,
              linkFor: (h) => `[[${pdfFile.path}#page=${h.pageIndex + 1}]]`,
            });
            const vbRes = await this.plugin.generateAndSaveVisualBook({
              vbInput,
              layout,
              theme,
              sourceNote: null,
              zCtx: null,
              titleMeta: noteMeta,
              generateExcalidraw: genExc,
              generatePdf: genPdf,
              openAfter: false,
              quiet: true,
              nonInteractive: true,
            });
            visualLinks = vbRes?.visualLinks || [];
            if (vbRes?.excalidrawFile) visualCount++;
            if (vbRes?.pdfFile) visualCount++;
          }

          let wroteNote = false;
          if (mode !== "visuals") {
            this.setRowState(r, "running", "🔄 Saving Note…", "Writing companion taxonomy summary", 94);
            await this.plugin.emitVaultSummary({
              pdfFile,
              activeNote: null,
              plan,
              taxonomy,
              cfg,
              destination: "companion",
              includeSlots,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              visualLinks,
              openAfter: false,
              quiet: true,
            });
            wroteNote = true;
          }

          const keptHl = (plan.highlights || []).filter((h) => includeSlots.includes(String(h.slot))).length;
          this.totals.done++;
          this.totals.highlights += keptHl;
          if (wroteNote) this.totals.notes++;
          this.totals.visuals += visualCount;
          r.target.alreadyTriaged = true;

          const bits = [`${keptHl} verified quotes`];
          if (wroteNote) bits.push("note");
          if (visualCount) bits.push(`${visualCount} visual${visualCount === 1 ? "" : "s"}`);
          this.setRowState(r, "done", "✅ Done", bits.join(" · "), 100);
        } catch (err) {
          if (this.cancelled || /cancelled/i.test(err?.message || "")) {
            this.setRowState(r, "skipped", "⏹ Stopped", "Cancelled", 0);
            for (let j = i + 1; j < queue.length; j++) {
              this.setRowState(queue[j], "skipped", "⏹ Stopped", "Batch stopped by user", 0);
            }
            break;
          }
          this.totals.errors++;
          this.totals.done++;
          const msg = err?.message || String(err);
          r.errorInfo = {
            title: pdfFile.basename,
            path: pdfFile.path,
            model: `${cfg.provider} · ${cfg.model}`,
            message: msg,
            stack: err?.stack ? String(err.stack).slice(0, 900) : "",
          };
          this.setRowState(r, "error", "⚠️ Error", msg, 100);
        }

        this.updateTotalsUI();
        this.progBarEl.value = Math.round(((i + 1) / queue.length) * 100);

        if (!this.cancelled && delayMs > 0 && i < queue.length - 1) {
          this.statusLineEl.setText(`Pacing ${(delayMs / 1000).toFixed(1).replace(/\.0$/, "")}s before next PDF…`);
          await this.sleepStep(delayMs);
        }
      }
    } finally {
      this.running = false;
      this.paused = false;
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      if (this.elapsedEl && this.startTimeMs) {
        this.elapsedEl.setText(this.formatElapsed(Date.now() - this.startTimeMs));
      }
      this.setControlsDisabled(false);
      this.btnPause.hidden = true;
      this.btnStop.hidden = true;
      this.updateQueueHeader();
      const failedCount = this.rows.filter((r) => r.state === "error").length;
      this.btnRetry.hidden = failedCount === 0;
      this.btnRetry.setText(`↻ Retry Failed (${failedCount})`);
      this.statusLineEl.setText(
        this.cancelled
          ? `Stopped after ${this.totals.done}/${this.totals.total} PDF(s) — ${this.totals.notes} notes, ${this.totals.visuals} visuals, ${this.totals.errors} errors.`
          : `Batch complete (${this.totals.done}/${this.totals.total}) — ${this.totals.highlights} verified quotes, ${this.totals.notes} notes, ${this.totals.visuals} visuals, ${this.totals.skipped} skipped, ${this.totals.errors} errors.`
      );
    }
  }

  onClose() {
    this.cancelled = true;
    this.paused = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.contentEl.empty();
  }
}

class TaxonomyTriageSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl).setName("Privacy").setHeading();
    const priv = containerEl.createDiv({ cls: "tpt-privacy-box" });
    priv.createDiv({
      text: "PDF text is sent to your chosen endpoint ONLY when you explicitly run an Analyze command. Nothing runs automatically in the background.",
    });
    priv.createDiv({
      text: "To keep PDFs 100% local on your own machine, select OpenAI-Compatible and point the Base URL to Ollama (http://localhost:11434/v1) or LM Studio.",
    });
    if (!this.plugin.hasSecretStorage()) {
      priv.createDiv({
        text: "Note: This Obsidian version does not expose secretStorage; API keys are stored in the plugin's local data.json.",
      });
    }

    new Setting(containerEl).setName("AI provider").setHeading();

    new Setting(containerEl)
      .setName("Provider")
      .setDesc("Choose Google Gemini, Anthropic Claude, or an OpenAI-compatible / local Ollama / LM Studio / OpenRouter / Groq endpoint.")
      .addDropdown((dd) =>
        dd
          .addOption("gemini", "Google Gemini API")
          .addOption("anthropic", "Anthropic Claude API")
          .addOption("openai", "OpenAI-compatible / Local Ollama / LM Studio / OpenRouter / Groq")
          .setValue(this.plugin.settings.provider)
          .onChange(async (v) => {
            this.plugin.settings.provider = v;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    if (this.plugin.settings.provider === "gemini") {
      new Setting(containerEl)
        .setName("Gemini API key")
        .setDesc("Stored in Obsidian secretStorage when available.")
        .addText((t) => {
          t.inputEl.type = "password";
          t.setPlaceholder("AIza... or AQ....")
            .setValue(this.plugin.getSecret(SECRET_IDS.gemini, "geminiApiKey"))
            .onChange(async (v) => {
              await this.plugin.setSecret(SECRET_IDS.gemini, "geminiApiKey", v.trim());
            });
        });

      const curGem = this.plugin.settings.geminiModel || TriageCore.DEFAULT_GEMINI_MODEL;
      const isGemPreset = TriageCore.GEMINI_MODEL_PRESETS.some((m) => m.id === curGem);
      new Setting(containerEl)
        .setName("Gemini model preset")
        .setDesc("Pick a recommended Gemini tier or fetch live models enabled on your API key.")
        .addDropdown((dd) => {
          for (const m of TriageCore.GEMINI_MODEL_PRESETS) dd.addOption(m.id, m.label);
          if (!isGemPreset) dd.addOption(curGem, `Custom (${curGem})`);
          dd.setValue(curGem).onChange(async (v) => {
            this.plugin.settings.geminiModel = v;
            await this.plugin.saveSettings();
            this.display();
          });
        })
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No compatible models returned by endpoint.");
              } else {
                new SimpleItemPickerModal(
                  this.app,
                  list.map((m) => ({ id: m.id, label: m.label === m.id ? m.id : `${m.id} — ${m.label}` })),
                  "Select a live Gemini model…",
                  async (chosen) => {
                    this.plugin.settings.geminiModel = chosen.id;
                    await this.plugin.saveSettings();
                    this.display();
                    new Notice(`Selected model: ${chosen.id}`);
                  }
                ).open();
              }
            } catch (e) {
              new Notice(`Fetch models failed: ${e.message}`);
            } finally {
              b.setDisabled(false);
            }
          })
        );

      new Setting(containerEl)
        .setName("Custom Gemini model ID")
        .addText((t) =>
          t
            .setPlaceholder(TriageCore.DEFAULT_GEMINI_MODEL)
            .setValue(this.plugin.settings.geminiModel)
            .onChange(async (v) => {
              this.plugin.settings.geminiModel = v.trim() || TriageCore.DEFAULT_GEMINI_MODEL;
              await this.plugin.saveSettings();
            })
        );
    } else if (this.plugin.settings.provider === "anthropic") {
      new Setting(containerEl)
        .setName("Anthropic API key")
        .setDesc("Stored in Obsidian secretStorage when available.")
        .addText((t) => {
          t.inputEl.type = "password";
          t.setPlaceholder("sk-ant-...")
            .setValue(this.plugin.getSecret(SECRET_IDS.anthropic, "anthropicApiKey"))
            .onChange(async (v) => {
              await this.plugin.setSecret(SECRET_IDS.anthropic, "anthropicApiKey", v.trim());
            });
        });

      const curAnth = this.plugin.settings.anthropicModel || TriageCore.DEFAULT_ANTHROPIC_MODEL;
      const isAnthPreset = TriageCore.ANTHROPIC_MODEL_PRESETS.some((m) => m.id === curAnth);
      new Setting(containerEl)
        .setName("Claude model preset")
        .addDropdown((dd) => {
          for (const m of TriageCore.ANTHROPIC_MODEL_PRESETS) dd.addOption(m.id, m.label);
          if (!isAnthPreset) dd.addOption(curAnth, `Custom (${curAnth})`);
          dd.setValue(curAnth).onChange(async (v) => {
            this.plugin.settings.anthropicModel = v;
            await this.plugin.saveSettings();
            this.display();
          });
        })
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No models returned by Anthropic API.");
              } else {
                new SimpleItemPickerModal(
                  this.app,
                  list.map((m) => ({ id: m.id, label: m.label === m.id ? m.id : `${m.id} — ${m.label}` })),
                  "Select a Claude model…",
                  async (chosen) => {
                    this.plugin.settings.anthropicModel = chosen.id;
                    await this.plugin.saveSettings();
                    this.display();
                    new Notice(`Selected model: ${chosen.id}`);
                  }
                ).open();
              }
            } catch (e) {
              new Notice(`Fetch models failed: ${e.message}`);
            } finally {
              b.setDisabled(false);
            }
          })
        );

      new Setting(containerEl)
        .setName("Custom Claude model ID")
        .addText((t) =>
          t
            .setPlaceholder(TriageCore.DEFAULT_ANTHROPIC_MODEL)
            .setValue(this.plugin.settings.anthropicModel)
            .onChange(async (v) => {
              this.plugin.settings.anthropicModel = v.trim() || TriageCore.DEFAULT_ANTHROPIC_MODEL;
              await this.plugin.saveSettings();
            })
        );
    } else {
      const presetRow = containerEl.createDiv({ cls: "tpt-preset-row" });
      presetRow.createSpan({ cls: "tpt-profile-sublabel", text: "Quick presets:" });
      for (const ep of TriageCore.OPENAI_ENDPOINT_PRESETS) {
        const btn = presetRow.createEl("button", { text: ep.label });
        btn.addEventListener("click", async () => {
          this.plugin.settings.openaiBaseURL = ep.baseURL;
          this.plugin.settings.openaiModel = ep.model;
          await this.plugin.saveSettings();
          this.display();
          new Notice(`Applied ${ep.label} preset (${ep.baseURL}).`);
        });
      }

      new Setting(containerEl)
        .setName("Base URL")
        .setDesc("Example: http://localhost:11434/v1 (Ollama), http://localhost:1234/v1 (LM Studio), https://api.openai.com/v1, or https://openrouter.ai/api/v1")
        .addText((t) =>
          t
            .setPlaceholder("http://localhost:11434/v1")
            .setValue(this.plugin.settings.openaiBaseURL)
            .onChange(async (v) => {
              this.plugin.settings.openaiBaseURL = v.trim() || "http://localhost:11434/v1";
              await this.plugin.saveSettings();
            })
        );

      new Setting(containerEl)
        .setName("API key (optional for local Ollama / LM Studio)")
        .addText((t) => {
          t.inputEl.type = "password";
          t.setPlaceholder("Leave empty for local Ollama")
            .setValue(this.plugin.getSecret(SECRET_IDS.openai, "openaiApiKey"))
            .onChange(async (v) => {
              await this.plugin.setSecret(SECRET_IDS.openai, "openaiApiKey", v.trim());
            });
        });

      new Setting(containerEl)
        .setName("Model ID")
        .addText((t) =>
          t
            .setPlaceholder("qwen2.5:7b")
            .setValue(this.plugin.settings.openaiModel)
            .onChange(async (v) => {
              this.plugin.settings.openaiModel = v.trim() || "qwen2.5:7b";
              await this.plugin.saveSettings();
            })
        )
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No models returned by endpoint.");
              } else {
                new SimpleItemPickerModal(
                  this.app,
                  list.map((m) => ({ id: m.id, label: m.label || m.id })),
                  "Select a model from this endpoint…",
                  async (chosen) => {
                    this.plugin.settings.openaiModel = chosen.id;
                    await this.plugin.saveSettings();
                    this.display();
                    new Notice(`Selected model: ${chosen.id}`);
                  }
                ).open();
              }
            } catch (e) {
              new Notice(`Fetch models failed: ${e.message}`);
            } finally {
              b.setDisabled(false);
            }
          })
        );

      new Setting(containerEl)
        .setName("Request JSON object mode")
        .setDesc("Sends response_format: { type: \"json_object\" }.")
        .addToggle((tg) =>
          tg.setValue(this.plugin.settings.openaiJsonMode).onChange(async (v) => {
            this.plugin.settings.openaiJsonMode = v;
            await this.plugin.saveSettings();
          })
        );
    }

    new Setting(containerEl)
      .setName("Test connection")
      .setDesc("Sends a tiny test prompt to verify your endpoint and credentials.")
      .addButton((b) =>
        b.setButtonText("Test connection").onClick(async () => {
          b.setDisabled(true);
          b.setButtonText("Testing…");
          try {
            await this.plugin.testConnection();
            new Notice("Taxonomy PDF Triage: connection succeeded.");
          } catch (e) {
            new Notice(`Connection test failed: ${e.message}`);
          } finally {
            b.setDisabled(false);
            b.setButtonText("Test connection");
          }
        })
      );

    // ── Semantic Taxonomy ──────────────────────────────────────────────────
    new Setting(containerEl).setName("Semantic taxonomy").setHeading();

    const tax = this.plugin.resolveActiveTaxonomy();
    const isInherited = tax.source === "taxonomy-notetaker";

    new Setting(containerEl)
      .setName("Palette source")
      .setDesc(
        isInherited
          ? "Currently inheriting live palette from Taxonomy Note-Taker."
          : "Using built-in palette (Taxonomy Note-Taker not detected or overridden)."
      )
      .addDropdown((dd) =>
        dd
          .addOption("auto", "Auto-inherit from Taxonomy Note-Taker")
          .addOption("own", "Use built-in / custom palette below")
          .setValue(this.plugin.settings.paletteSource)
          .onChange(async (v) => {
            this.plugin.settings.paletteSource = v;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    containerEl.createDiv({
      cls: "tpt-palette-source",
      text: isInherited
        ? "Live slots from Taxonomy Note-Taker (toggle which slots participate in AI triage):"
        : "Built-in slots (customize hex, name, semantic meaning, and AI participation):",
    });

    if (isInherited) {
      for (const slot of tax.slots) {
        new Setting(containerEl)
          .setName(`${slot.emoji} Slot ${slot.num}: ${slot.name}`)
          .setDesc(`${slot.hex} — ${slot.label || "(no meaning set)"}`)
          .addToggle((tg) =>
            tg.setValue(slot.enabled).onChange(async (v) => {
              this.plugin.setSlotEnabled(slot.num, v);
              await this.plugin.saveSettings();
            })
          );
      }
    } else {
      for (let i = 0; i < this.plugin.settings.ownSlots.length; i++) {
        const slot = this.plugin.settings.ownSlots[i];
        const enabled = this.plugin.settings.enabledSlots.includes(String(slot.num));
        const row = new Setting(containerEl).setName(`Slot ${slot.num}`);
        row.addColorPicker((cp) =>
          cp.setValue(TriageCore.validHex(slot.hex, "#FFD400")).onChange(async (v) => {
            slot.hex = v.toUpperCase();
            slot.emoji = TriageCore.nearestEmoji(slot.hex);
            await this.plugin.saveSettings();
          })
        );
        row.addText((t) =>
          t
            .setPlaceholder("Category name")
            .setValue(slot.name)
            .onChange(async (v) => {
              slot.name = v;
              await this.plugin.saveSettings();
            })
        );
        row.addText((t) =>
          t
            .setPlaceholder("Semantic meaning")
            .setValue(slot.label)
            .onChange(async (v) => {
              slot.label = v;
              await this.plugin.saveSettings();
            })
        );
        row.addToggle((tg) =>
          tg.setTooltip("Include in AI triage").setValue(enabled).onChange(async (v) => {
            this.plugin.setSlotEnabled(slot.num, v);
            await this.plugin.saveSettings();
          })
        );
      }
    }

    new Setting(containerEl)
      .setName("Palette JSON sync")
      .setDesc("Compatible with Taxonomy Note-Taker { version: 1, slots: { ... } } JSON.")
      .addButton((b) =>
        b.setButtonText("Copy palette JSON").onClick(async () => {
          await this.plugin.copyPaletteJson();
        })
      )
      .addButton((b) =>
        b.setButtonText("Import palette JSON…").onClick(() => {
          new PaletteImportModal(this.app, async (obj) => {
            await this.plugin.importPaletteJson(obj);
            this.display();
          }).open();
        })
      )
      .addButton((b) =>
        b.setButtonText("Reset defaults").onClick(async () => {
          this.plugin.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
          this.plugin.settings.enabledSlots = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
          await this.plugin.saveSettings();
          this.display();
          new Notice("Reset built-in taxonomy palette to defaults.");
        })
      );

    // ── Long Document Chunking ─────────────────────────────────────────────
    new Setting(containerEl).setName("Long documents").setHeading();

    new Setting(containerEl)
      .setName("Pages per chunk")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.pagesPerChunk)).onChange(async (v) => {
          const n = parseInt(v, 10);
          if (n > 0) {
            this.plugin.settings.pagesPerChunk = n;
            await this.plugin.saveSettings();
          }
        })
      );

    new Setting(containerEl)
      .setName("Overlap pages between chunks")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.overlapPages)).onChange(async (v) => {
          const n = parseInt(v, 10);
          if (n >= 0) {
            this.plugin.settings.overlapPages = n;
            await this.plugin.saveSettings();
          }
        })
      );

    new Setting(containerEl)
      .setName("Max characters per chunk")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.maxCharsPerChunk)).onChange(async (v) => {
          const n = parseInt(v, 10);
          if (n >= 1000) {
            this.plugin.settings.maxCharsPerChunk = n;
            await this.plugin.saveSettings();
          }
        })
      );

    new Setting(containerEl)
      .setName("Max highlights per page")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.maxPerPage)).onChange(async (v) => {
          const n = parseInt(v, 10);
          if (n >= 1) {
            this.plugin.settings.maxPerPage = n;
            await this.plugin.saveSettings();
          }
        })
      );

    new Setting(containerEl)
      .setName("Skip pure References / Bibliography tail pages")
      .setDesc("Automatically skips pure reference-list pages at the end of articles while keeping Discussion/Future Directions pages before References.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.skipReferences !== false).onChange(async (v) => {
          this.plugin.settings.skipReferences = v;
          await this.plugin.saveSettings();
        })
      );

    // ── Summary Output ─────────────────────────────────────────────────────
    new Setting(containerEl).setName("Summary output").setHeading();

    new Setting(containerEl)
      .setName("Default destination")
      .addDropdown((dd) =>
        dd
          .addOption("ask", "Ask in preview modal")
          .addOption("active", "Insert into active note")
          .addOption("companion", "Create companion summary note")
          .addOption("clipboard", "Copy to clipboard")
          .setValue(this.plugin.settings.destination)
          .onChange(async (v) => {
            this.plugin.settings.destination = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Companion summary folder")
      .setDesc("Leave blank to auto-use ZotFlow's sourceNoteFolder (if loaded) or the PDF's folder.")
      .addText((t) =>
        t
          .setPlaceholder("(Auto)")
          .setValue(this.plugin.settings.summaryFolder)
          .onChange(async (v) => {
            this.plugin.settings.summaryFolder = v.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Companion note name template")
      .addText((t) =>
        t
          .setPlaceholder("{{basename}} AI Taxonomy Summary")
          .setValue(this.plugin.settings.summaryNameTemplate)
          .onChange(async (v) => {
            this.plugin.settings.summaryNameTemplate = v.trim() || "{{basename}} AI Taxonomy Summary";
            await this.plugin.saveSettings();
          })
      );

    // ── Optional Zotero Cloud / ZotFlow Integration ────────────────────────
    new Setting(containerEl).setName("Zotero integration (optional)").setHeading();

    new Setting(containerEl)
      .setName("Enable Zotero PDF highlight mode")
      .setDesc("Allows pushing verified #ai-first-pass annotations via the Zotero Web API v3.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.zoteroEnabled).onChange(async (v) => {
          this.plugin.settings.zoteroEnabled = v;
          await this.plugin.saveSettings();
          this.display();
        })
      );

    if (this.plugin.settings.zoteroEnabled) {
      new Setting(containerEl)
        .setName("Reuse ZotFlow's Zotero API key (if configured)")
        .addToggle((tg) =>
          tg.setValue(this.plugin.settings.reuseZotFlowKey).onChange(async (v) => {
            this.plugin.settings.reuseZotFlowKey = v;
            await this.plugin.saveSettings();
          })
        );

      new Setting(containerEl)
        .setName("Zotero Web API key")
        .setDesc("Required unless reusing ZotFlow's configured API key.")
        .addText((t) => {
          t.inputEl.type = "password";
          t.setPlaceholder("Zotero API key with write access")
            .setValue(this.plugin.getSecret(SECRET_IDS.zotero, "zoteroApiKey"))
            .onChange(async (v) => {
              await this.plugin.setSecret(SECRET_IDS.zotero, "zoteroApiKey", v.trim());
            });
        });

      new Setting(containerEl)
        .setName("AI annotation tag")
        .addText((t) =>
          t
            .setPlaceholder("#ai-first-pass")
            .setValue(this.plugin.settings.tag)
            .onChange(async (v) => {
              this.plugin.settings.tag = v.trim() || "#ai-first-pass";
              await this.plugin.saveSettings();
            })
        );

      new Setting(containerEl)
        .setName("Prefix annotation comments with [AI]")
        .addToggle((tg) =>
          tg.setValue(this.plugin.settings.commentPrefix).onChange(async (v) => {
            this.plugin.settings.commentPrefix = v;
            await this.plugin.saveSettings();
          })
        );
    }

    // ── Excalidraw Visual Books ────────────────────────────────────────────
    new Setting(containerEl).setName("Excalidraw Visual Books").setHeading();

    const hasExcalidrawInstalled = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
    if (!hasExcalidrawInstalled) {
      containerEl.createDiv({
        cls: "tpt-modal-desc",
        text: "Tip: Excalidraw plugin is not currently installed — enable Shareable PDF Visual Books (.pdf) below to view vector Visual Books natively in Obsidian's built-in PDF viewer.",
      });
    }

    new Setting(containerEl)
      .setName("Also export shareable PDF Visual Book (.pdf)")
      .setDesc(
        hasExcalidrawInstalled
          ? "Exports a crisp, infinitely sharp vector PDF poster alongside (or instead of) the Excalidraw canvas."
          : "Exports a self-contained vector PDF Visual Book that opens natively in Obsidian's built-in PDF viewer (zero Excalidraw plugin required)."
      )
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.visualBookAlsoExportPdf).onChange(async (v) => {
          this.plugin.settings.visualBookAlsoExportPdf = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Visual Book folder")
      .setDesc("Vault folder where generated .excalidraw.md and .pdf Visual Books are saved.")
      .addText((t) =>
        t
          .setPlaceholder("Visual Summaries")
          .setValue(this.plugin.settings.visualBookFolder)
          .onChange(async (v) => {
            this.plugin.settings.visualBookFolder = v.trim() || "Visual Summaries";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Visual Book filename template")
      .setDesc("Supported tokens: {{title}}, {{citekey}}, {{year}}, {{author}}. Extension .excalidraw.md is appended automatically.")
      .addText((t) =>
        t
          .setPlaceholder("VS — {{title}}")
          .setValue(this.plugin.settings.visualBookFileTemplate)
          .onChange(async (v) => {
            this.plugin.settings.visualBookFileTemplate = v.trim() || "VS — {{title}}";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Default canvas topology")
      .addDropdown((dd) =>
        dd
          .addOption("bento", "Scholarly Bento Dashboard (2-column masonry)")
          .addOption("radial", "Concept-Flow Hub (central hub + curved arrows)")
          .addOption("flow", "Research Arc Storyboard (horizontal lanes)")
          .setValue(this.plugin.settings.visualBookLayout)
          .onChange(async (v) => {
            this.plugin.settings.visualBookLayout = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Canvas theme")
      .addDropdown((dd) =>
        dd
          .addOption("auto", "Match Obsidian theme")
          .addOption("dark", "Dark canvas")
          .addOption("light", "Light paper canvas")
          .setValue(this.plugin.settings.visualBookTheme)
          .onChange(async (v) => {
            this.plugin.settings.visualBookTheme = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Generate AI Conceptual Synthesis mini-diagram")
      .setDesc("Runs one compact synthesis pass over verified highlights to produce a Core Thesis and 3–5 concept pill diagram.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.visualBookGenerateDiagram).onChange(async (v) => {
          this.plugin.settings.visualBookGenerateDiagram = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Open Visual Book after generating")
      .setDesc("Automatically opens the generated .excalidraw.md canvas in a new split tab.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.openVisualBookAfterGenerate).onChange(async (v) => {
          this.plugin.settings.openVisualBookAfterGenerate = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Insert Visual Book link banner in source note")
      .setDesc("Upserts a compact 🎨 [[Visual Book]] banner using TNT_VISUAL_BOOK_LINK markers when triggered from a Markdown note.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.visualBookInsertLinkInNote).onChange(async (v) => {
          this.plugin.settings.visualBookInsertLinkInNote = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Auto-attach clickable Visual Book link in Zotero")
      .setDesc("When Zotero integration is enabled, creates or updates an idempotent linked_url child attachment opening this Visual Book via obsidian://open.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.visualBookAutoAttachZotero).onChange(async (v) => {
          this.plugin.settings.visualBookAutoAttachZotero = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Zotero Visual Book tag")
      .addText((t) =>
        t
          .setPlaceholder("🎨 Visual Book")
          .setValue(this.plugin.settings.visualBookZoteroTag)
          .onChange(async (v) => {
            this.plugin.settings.visualBookZoteroTag = v.trim() || "🎨 Visual Book";
            await this.plugin.saveSettings();
          })
      );

    // ── Research Objectives / Project Lenses (Opt-In, Multi-Color & Source-Primed) ──
    new Setting(containerEl).setName("Research objectives / project lenses").setHeading();
    this.plugin.renderResearchObjectivesEditor(containerEl, () => this.display());
  }
}

// ── Main Plugin ───────────────────────────────────────────────────────────────

class TaxonomyPdfTriagePlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.addSettingTab(new TaxonomyTriageSettingTab(this.app, this));

    this.addCommand({
      id: "analyze-active-pdf",
      name: "Analyze PDF (AI first pass)",
      callback: () => this.runActiveAnalysis(),
    });

    this.addCommand({
      id: "analyze-and-build-visual-book",
      name: "🎨 Analyze PDF & Generate Excalidraw Visual Book",
      callback: () => this.runActiveAnalysis({ forceVisualBook: true }),
    });

    this.addCommand({
      id: "build-visual-book-offline",
      name: "🎨 Build Excalidraw Visual Book from Existing Highlights (Offline / No AI)",
      callback: () =>
        this.buildOfflineVisualBook().catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
          new Notice(`Offline Visual Book failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "analyze-vault-pdf",
      name: "Analyze a vault PDF…",
      callback: () => this.openVaultPdfPicker(),
    });

    this.addCommand({
      id: "batch-analyze-vault-pdfs",
      name: "🧠 Batch Analyze Vault PDFs…",
      callback: () => {
        const pdfs = this.collectAllVaultPdfs();
        if (!pdfs.length) {
          new Notice("No PDF files found in this vault.");
          return;
        }
        this.openBatchTriageModal(pdfs, `🧠 Batch Analyze Vault PDFs (${pdfs.length} PDF${pdfs.length === 1 ? "" : "s"})`);
      },
    });

    this.addCommand({
      id: "clear-triage-active-note",
      name: "🗑️ Undo / Strip AI Triage Blocks from Active Note",
      checkCallback: (checking) => {
        const active = this.getActiveMarkdownFile(null);
        if (!active) return false;
        if (!checking) {
          this.stripAiBlocksFromNote(active).catch((e) => {
            console.error("[Taxonomy PDF Triage]", e);
            new Notice(`Strip failed: ${e.message}`);
          });
        }
        return true;
      },
    });

    this.addCommand({
      id: "clear-all-triage-vault-pdfs",
      name: "🗑️ Undo / Clear All Triage Assets for Vault PDFs…",
      callback: () => {
        const pdfs = this.collectAllVaultPdfs();
        if (!pdfs.length) {
          new Notice("No PDF files found in this vault.");
          return;
        }
        this.runInteractiveClearAllTriage(pdfs, `all ${pdfs.length} vault PDF(s)`).catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
          new Notice(`Clear failed: ${e.message}`);
        });
      },
    });

    this.addCommand({
      id: "clear-ai-highlights-zotero",
      name: "Clear [AI] first-pass highlights on this Zotero PDF",
      checkCallback: (checking) => {
        if (!this.settings.zoteroEnabled) return false;
        const target = this.resolveZoteroContext();
        if (!target) return false;
        if (!checking) {
          this.clearZoteroHighlights(target).catch((e) => {
            console.error("[Taxonomy PDF Triage]", e);
            new Notice(`Clear failed: ${e.message}`);
          });
        }
        return true;
      },
    });

    this.addCommand({
      id: "copy-palette-json",
      name: "Copy taxonomy palette JSON",
      callback: () => this.copyPaletteJson(),
    });

    this.addCommand({
      id: "import-palette-json",
      name: "Import taxonomy palette JSON…",
      callback: () => {
        new PaletteImportModal(this.app, (obj) => this.importPaletteJson(obj)).open();
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension && file.extension.toLowerCase() === "pdf") {
          menu.addItem((item) => {
            item
              .setTitle("Analyze with Taxonomy PDF Triage")
              .setIcon("highlighter")
              .onClick(() => this.analyzeVaultPdf(file));
          });
          menu.addItem((item) => {
            item
              .setTitle("🎨 Generate Excalidraw Visual Book")
              .setIcon("layout-dashboard")
              .onClick(() => this.analyzeVaultPdf(file, null, { forceVisualBook: true }));
          });
          menu.addItem((item) => {
            item
              .setTitle("🗑️ Undo / Clear Triage Assets for This PDF…")
              .setIcon("trash")
              .onClick(() =>
                this.runInteractiveClearAllTriage([file], file.basename).catch((e) => {
                  console.error("[Taxonomy PDF Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (file instanceof TFolder) {
          const folderPdfs = this.collectPdfsInFolder(file);
          if (folderPdfs.length > 0) {
            menu.addItem((item) => {
              item
                .setTitle(`🧠 Batch Analyze PDFs in Folder (${folderPdfs.length})…`)
                .setIcon("layers")
                .onClick(() =>
                  this.openBatchTriageModal(
                    folderPdfs,
                    `🧠 Batch Analyze Folder: ${file.name || file.path} (${folderPdfs.length} PDF${folderPdfs.length === 1 ? "" : "s"})`
                  )
                );
            });
            menu.addItem((item) => {
              item
                .setTitle(`🗑️ Undo / Clear All Triage Assets in Folder (${folderPdfs.length})…`)
                .setIcon("trash")
                .onClick(() =>
                  this.runInteractiveClearAllTriage(
                    folderPdfs,
                    `folder “${file.name || file.path}” (${folderPdfs.length} PDF${folderPdfs.length === 1 ? "" : "s"})`
                  ).catch((e) => {
                    console.error("[Taxonomy PDF Triage]", e);
                    new Notice(`Clear failed: ${e.message}`);
                  })
                );
            });
          }
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("files-menu", (menu, files) => {
        const pdfs = (Array.isArray(files) ? files : []).filter(
          (f) => f instanceof TFile && f.extension && f.extension.toLowerCase() === "pdf"
        );
        if (pdfs.length >= 2) {
          menu.addItem((item) => {
            item
              .setTitle(`🧠 Batch Analyze ${pdfs.length} Selected PDFs…`)
              .setIcon("layers")
              .onClick(() =>
                this.openBatchTriageModal(pdfs, `🧠 Batch Analyze ${pdfs.length} Selected PDFs`)
              );
          });
          menu.addItem((item) => {
            item
              .setTitle(`🗑️ Undo / Clear All Triage Assets (${pdfs.length} PDFs)…`)
              .setIcon("trash")
              .onClick(() =>
                this.runInteractiveClearAllTriage(pdfs, `${pdfs.length} selected PDFs`).catch((e) => {
                  console.error("[Taxonomy PDF Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        }
      })
    );

    // Optional ZotLit entrypoints (passive workspace listeners — zero hard dependency on ZotLit)
    this.registerEvent(
      this.app.workspace.on("zotlit:item-menu", (menu, info) => {
        const parsed = TriageCore.parseZotLitIndexedKey(info?.indexedKey);
        if (!parsed) return;
        const zCtx = this.buildZoteroContextFromKey(parsed.key, parsed.groupID, null);
        menu.addItem((item) => {
          item
            .setTitle("🧠 Analyze PDF with Taxonomy PDF Triage")
            .setIcon("highlighter")
            .onClick(() => this.analyzeZoteroPdf(zCtx));
        });
        menu.addItem((item) => {
          item
            .setTitle("🎨 Generate Excalidraw Visual Book")
            .setIcon("layout-dashboard")
            .onClick(() => this.analyzeZoteroPdf(zCtx, { forceVisualBook: true }));
        });
        menu.addItem((item) => {
          item
            .setTitle("🎨 Build Offline Visual Book (From Zotero Highlights)")
            .setIcon("palette")
            .onClick(() =>
              this.buildOfflineVisualBook({ zCtx }).catch((e) => {
                console.error("[Taxonomy PDF Triage]", e);
                new Notice(`Offline Visual Book failed: ${e.message}`);
              })
            );
        });
        if (this.settings.zoteroEnabled) {
          menu.addItem((item) => {
            item
              .setTitle("🧹 Clear [AI] First-Pass Highlights on This PDF")
              .setIcon("eraser")
              .onClick(() =>
                this.clearZoteroHighlights(zCtx).catch((e) => {
                  console.error("[Taxonomy PDF Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("zotlit:attachments-menu", (menu, info) => {
        const atts = Array.isArray(info?.attachments) ? info.attachments : [];
        const first = atts.find((a) => a && (a.indexedKey || a.openPath));
        if (!first) return;
        const triggerAttachment = (forceVisualBook) => {
          if (first.openPath) {
            const vf = this.app.vault.getAbstractFileByPath(first.openPath);
            if (vf instanceof TFile && vf.extension?.toLowerCase() === "pdf") {
              this.analyzeVaultPdf(vf, null, { forceVisualBook });
              return;
            }
          }
          const parsed = TriageCore.parseZotLitIndexedKey(first.indexedKey);
          if (parsed) {
            const zCtx = this.buildZoteroContextFromKey(parsed.key, parsed.groupID, null, true, first.label || parsed.key);
            this.analyzeZoteroPdf(zCtx, { forceVisualBook });
          }
        };
        menu.addItem((item) => {
          item
            .setTitle("🧠 Analyze PDF with Taxonomy PDF Triage")
            .setIcon("highlighter")
            .onClick(() => triggerAttachment(false));
        });
        menu.addItem((item) => {
          item
            .setTitle("🎨 Generate Excalidraw Visual Book")
            .setIcon("layout-dashboard")
            .onClick(() => triggerAttachment(true));
        });
      })
    );

    // Obsidian URI protocol handler for 1-click trigger from Zotero 7 Desktop
    if (typeof this.registerObsidianProtocolHandler === "function") {
      this.registerObsidianProtocolHandler("taxonomy-triage", async (params) => {
        await this.handleProtocolAction(params);
      });
    }

    this.app.workspace.onLayoutReady(() => {
      this.syncBodyCssVars();
    });
  }

  onunload() {
    for (let i = 1; i <= 9; i++) {
      removeCssVar(document.body, `--tpt-slot-${i}-rgb`);
    }
    for (let i = 1; i <= 6; i++) {
      removeCssVar(document.body, `--tpt-obj-${i}-rgb`);
    }
  }

  async loadSettings() {
    const saved = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
    let dirty = false;
    if (!this.settings.migratedV130) {
      if (this.settings.geminiModel === "gemini-2.5-flash" || this.settings.geminiModel === "gemini-3.5-flash-lite") {
        this.settings.geminiModel = TriageCore.DEFAULT_GEMINI_MODEL;
      }
      if (saved.pagesPerChunk === 8 && saved.maxCharsPerChunk === 60000) {
        this.settings.pagesPerChunk = 4;
        this.settings.maxCharsPerChunk = 24000;
      }
      if (saved.maxPerPage === 2) {
        this.settings.maxPerPage = 3;
      }
      this.settings.migratedV130 = true;
      dirty = true;
    }
    if (!Array.isArray(this.settings.ownSlots) || !this.settings.ownSlots.length) {
      this.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
    }
    if (!Array.isArray(this.settings.enabledSlots)) {
      this.settings.enabledSlots = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
    }
    this.settings.researchProfiles = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
    if (dirty) {
      try {
        await this.saveData(this.settings);
      } catch (_) {}
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.syncBodyCssVars();
  }

  hasSecretStorage() {
    return !!(
      this.app.secretStorage &&
      typeof this.app.secretStorage.getSecret === "function" &&
      typeof this.app.secretStorage.setSecret === "function"
    );
  }

  getSecret(secretId, fallbackKey) {
    if (this.hasSecretStorage()) {
      const val = this.app.secretStorage.getSecret(secretId);
      if (val) return String(val);
    }
    return String(this.settings[fallbackKey] || "");
  }

  async setSecret(secretId, fallbackKey, val) {
    if (this.hasSecretStorage()) {
      await this.app.secretStorage.setSecret(secretId, val);
      this.settings[fallbackKey] = "";
    } else {
      this.settings[fallbackKey] = val;
    }
    await this.saveSettings();
  }

  getZoteroApiKey() {
    if (this.settings.reuseZotFlowKey) {
      const zf = this.app.plugins?.plugins?.zotflow;
      const runtimeKey = zf?.settings?.zoteroapikey;
      if (runtimeKey) return String(runtimeKey);
      const secKey = this.app.secretStorage?.getSecret?.("zoteroapikey");
      if (secKey) return String(secKey);
    }
    return this.getSecret(SECRET_IDS.zotero, "zoteroApiKey");
  }

  resolveActiveTaxonomy() {
    const tntSlots = this.settings.paletteSource === "auto"
      ? (this.app.plugins?.plugins?.["taxonomy-notetaker"]?.settings?.slots ?? null)
      : null;
    const external = Array.isArray(tntSlots) ? tntSlots : null;
    return TriageCore.resolveTaxonomy({
      external,
      own: this.settings.ownSlots,
      enabled: this.settings.enabledSlots,
    });
  }

  setSlotEnabled(num, isEnabled) {
    const set = new Set((this.settings.enabledSlots || []).map(String));
    if (isEnabled) set.add(String(num));
    else set.delete(String(num));
    this.settings.enabledSlots = [...set];
  }

  syncBodyCssVars(activeObjectives = null) {
    const tax = this.resolveActiveTaxonomy();
    for (const s of tax.slots) {
      const [r, g, b] = TriageCore.hexToRgb(s.hex);
      setCssVar(document.body, `--tpt-slot-${s.num}-rgb`, `${r}, ${g}, ${b}`);
    }
    const objList = Array.isArray(activeObjectives) && activeObjectives.length
      ? activeObjectives
      : TriageCore.normalizeResearchProfiles(this.settings.researchProfiles).filter((p) => p.enabled !== false);
    for (let i = 0; i < 6; i++) {
      const prof = objList[i];
      if (prof && prof.color) {
        const [r, g, b] = TriageCore.hexToRgb(prof.color);
        setCssVar(document.body, `--tpt-obj-${i + 1}-rgb`, `${r}, ${g}, ${b}`);
      } else {
        removeCssVar(document.body, `--tpt-obj-${i + 1}-rgb`);
      }
    }
  }

  async copyPaletteJson() {
    const tax = this.resolveActiveTaxonomy();
    const json = JSON.stringify(
      TriageCore.buildPaletteJSON(tax.slots, { researchProfiles: this.settings.researchProfiles }),
      null,
      2
    );
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json);
      new Notice("Copied taxonomy palette JSON to clipboard.");
    }
  }

  async importPaletteJson(obj) {
    const parsed = TriageCore.parsePaletteJSON(obj);
    const next = TriageCore.DEFAULT_SLOTS.map((def) => {
      const inc = parsed[def.num];
      if (!inc) return Object.assign({}, def);
      return Object.assign({}, def, {
        hex: inc.hex,
        name: inc.name || def.name,
        label: inc.label,
        emoji: TriageCore.nearestEmoji(inc.hex),
      });
    });
    this.settings.ownSlots = next;
    this.settings.paletteSource = "own";
    if (obj && Array.isArray(obj.objectives) && obj.objectives.length) {
      this.settings.researchProfiles = TriageCore.normalizeResearchProfiles(obj.objectives);
      if (
        this.settings.researchProfiles.length &&
        !this.settings.researchProfiles.some((p) => p.id === this.settings.activeResearchProfileId)
      ) {
        this.settings.activeResearchProfileId = this.settings.researchProfiles[0].id;
      }
    }
    await this.saveSettings();
    new Notice("Imported palette JSON into Taxonomy PDF Triage.");
  }

  async copyObjectivesJson() {
    const json = JSON.stringify(TriageCore.buildObjectivesJSON(this.settings.researchProfiles), null, 2);
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json);
      new Notice("Copied Research Objectives JSON to clipboard.");
    }
  }

  async importObjectivesJson(obj) {
    const parsed = TriageCore.parseObjectivesJSON(obj);
    this.settings.researchProfiles = parsed;
    if (parsed.length && !parsed.some((p) => p.id === this.settings.activeResearchProfileId)) {
      this.settings.activeResearchProfileId = parsed[0].id;
    } else if (!parsed.length) {
      this.settings.activeResearchProfileId = "";
    }
    await this.saveSettings();
    new Notice(`Imported ${parsed.length} research profile(s).`);
  }

  openResearchObjectivesModal(onDone = null) {
    const modal = new ResearchObjectivesModal(this.app, this, onDone);
    modal.open();
    return modal;
  }

  renderResearchObjectivesEditor(containerEl, onRefresh) {
    const refresh = typeof onRefresh === "function" ? onRefresh : () => {};
    containerEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Define one or more research frameworks or working constructs. Pass 1 captures verbatim PDF highlights; Pass 2 performs conceptual synthesis bridging the paper's verified evidence to each checked objective inside its own color-coded 🎯 Why It Matters block (your framework terms do NOT need to appear verbatim in the target PDF).",
    });

    const profiles = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
    this.settings.researchProfiles = profiles;

    new Setting(containerEl)
      .setName("Manage research objectives")
      .setDesc("Attach vault notes or Zotero items to prime frameworks, assign a distinct color per objective, and sync via JSON.")
      .addButton((b) =>
        b.setButtonText("? Guide & Example").onClick(() => {
          new ObjectivesGuideModal(this.app).open();
        })
      )
      .addButton((b) =>
        b.setButtonText("+ Add objective").onClick(async () => {
          const palette = ["#FFD400", "#2EA8E5", "#E56EEE", "#5FB236", "#F19837", "#FF6666"];
          const nextId = `prof_${Date.now().toString(36)}`;
          const newProf = {
            id: nextId,
            name: `Research Objective ${profiles.length + 1}`,
            enabled: true,
            color: palette[profiles.length % palette.length],
            objective: "",
            contextBrief: "",
            sources: [],
            lensEntries: [],
            lenses: [],
          };
          this.settings.researchProfiles.push(newProf);
          if (!this.settings.activeResearchProfileId) {
            this.settings.activeResearchProfileId = nextId;
          }
          await this.saveSettings();
          refresh();
        })
      )
      .addButton((b) =>
        b.setButtonText("Copy objectives JSON").onClick(async () => {
          await this.copyObjectivesJson();
        })
      )
      .addButton((b) =>
        b.setButtonText("Import objectives JSON…").onClick(() => {
          new ObjectivesImportModal(this.app, async (obj) => {
            await this.importObjectivesJson(obj);
            refresh();
          }).open();
        })
      );

    for (let idx = 0; idx < profiles.length; idx++) {
      const prof = profiles[idx];
      const card = containerEl.createDiv({ cls: "tpt-profile-card" });
      const head = card.createDiv({ cls: "tpt-profile-head" });

      const enCb = head.createEl("input", { type: "checkbox" });
      enCb.checked = prof.enabled !== false;
      enCb.title = "Include this objective during triage & synthesis";
      enCb.addEventListener("change", async () => {
        prof.enabled = enCb.checked;
        await this.saveSettings();
      });

      const colInp = head.createEl("input", { type: "color", cls: "tpt-profile-color-input" });
      colInp.value = TriageCore.validHex(prof.color, TriageCore.DEFAULT_OBJECTIVE_COLOR);
      colInp.title = "Block accent color in Summary Notes & Visual Books";
      colInp.addEventListener("change", async () => {
        prof.color = colInp.value.toUpperCase();
        await this.saveSettings();
      });

      const nameInp = head.createEl("input", {
        type: "text",
        cls: "tpt-profile-name-input",
        placeholder: "Objective name (e.g., Theoretical Framework, Grant Proposal)",
      });
      nameInp.value = prof.name || "";
      nameInp.addEventListener("change", async () => {
        prof.name = nameInp.value.trim() || `Project ${idx + 1}`;
        await this.saveSettings();
      });

      const delBtn = head.createEl("button", { text: "Delete" });
      delBtn.addEventListener("click", async () => {
        this.settings.researchProfiles.splice(idx, 1);
        if (this.settings.activeResearchProfileId === prof.id) {
          this.settings.activeResearchProfileId = this.settings.researchProfiles[0]?.id || "";
        }
        await this.saveSettings();
        refresh();
      });

      card.createDiv({ cls: "tpt-profile-sublabel", text: "Research goal / overarching framework" });
      const objArea = card.createEl("textarea", {
        cls: "tpt-profile-textarea",
        placeholder: "Overarching research goal, core question, or conceptual framework…",
      });
      objArea.value = prof.objective || "";
      objArea.addEventListener("change", async () => {
        prof.objective = objArea.value.trim();
        await this.saveSettings();
      });

      card.createDiv({
        cls: "tpt-profile-sublabel",
        text: "Analytical lenses & working construct definitions (one per line: Lens Name: what to investigate)",
      });
      const lensArea = card.createEl("textarea", {
        cls: "tpt-profile-lenses-input",
        placeholder: "Historical: Origin, provenance, and creator link\nCategorical: Conformity to expected type or genre\nWorking Construct: Clear definition of your novel lens…",
      });
      lensArea.value = TriageCore.formatLensLines(prof.lensEntries && prof.lensEntries.length ? prof.lensEntries : prof.lenses);
      lensArea.addEventListener("change", async () => {
        prof.lensEntries = TriageCore.parseLensLines(lensArea.value);
        prof.lenses = prof.lensEntries.map((l) => l.name);
        await this.saveSettings();
      });

      card.createDiv({
        cls: "tpt-profile-sublabel",
        text: "Context sources (attach framework notes or Zotero items to prime conceptual synthesis)",
      });
      const srcWrap = card.createDiv({ cls: "tpt-profile-sources" });
      const sources = Array.isArray(prof.sources) ? prof.sources : [];
      if (!sources.length) {
        srcWrap.createSpan({ cls: "tpt-modal-desc", text: "No reference notes or items attached yet." });
      } else {
        sources.forEach((src, sIdx) => {
          const chip = srcWrap.createSpan({ cls: "tpt-source-chip" });
          const icon = src.kind === "obsidian-note" ? "📝" : "📚";
          chip.createSpan({ text: `${icon} ${src.title || src.path || src.key}` });
          const rm = chip.createEl("button", { cls: "tpt-source-chip-remove", text: "×" });
          rm.title = "Remove context source";
          rm.addEventListener("click", async () => {
            prof.sources.splice(sIdx, 1);
            await this.saveSettings();
            refresh();
          });
        });
      }

      const actRow = card.createDiv({ cls: "tpt-profile-actions" });
      const addNoteBtn = actRow.createEl("button", { text: "+ Attach Vault Note…" });
      addNoteBtn.addEventListener("click", () => {
        const mdFiles = this.app.vault.getMarkdownFiles();
        new VaultNotePickerModal(this.app, mdFiles, async (file) => {
          await this.attachVaultNoteToProfile(prof, file);
          refresh();
        }).open();
      });

      const addZotBtn = actRow.createEl("button", { text: "+ Attach Zotero Item…" });
      addZotBtn.addEventListener("click", async () => {
        addZotBtn.disabled = true;
        try {
          const items = await this.searchZoteroLocalItems(prof.name || prof.objective || "");
          if (!items.length) {
            new Notice("No Zotero items found via Zotero Local API (ensure Zotero Desktop is running with local API enabled).");
          } else {
            new SimpleItemPickerModal(this.app, items, "Select a Zotero item/note as framework context…", async (picked) => {
              await this.attachZoteroLocalItemToProfile(prof, picked);
              refresh();
            }).open();
          }
        } catch (e) {
          new Notice(`Zotero lookup failed: ${e.message}`);
        } finally {
          addZotBtn.disabled = false;
        }
      });

      const autoFindBtn = actRow.createEl("button", { text: "🔎 Auto-Find Notes" });
      autoFindBtn.addEventListener("click", async () => {
        const added = await this.autoFindVaultSourcesForProfile(prof);
        if (added > 0) {
          new Notice(`Attached ${added} matching vault note(s) to "${prof.name}".`);
          refresh();
        } else {
          new Notice("No additional matching vault notes found for this objective's keywords.");
        }
      });

      const distillBtn = actRow.createEl("button", { text: "✨ Distill Sources into Framework Brief" });
      distillBtn.addEventListener("click", async () => {
        distillBtn.disabled = true;
        distillBtn.setText("Distilling…");
        try {
          await this.distillProfileFrameworkBrief(prof);
          new Notice(`Updated Framework Brief for "${prof.name}".`);
          refresh();
        } catch (e) {
          new Notice(`Distillation failed: ${e.message}`);
        } finally {
          distillBtn.disabled = false;
          distillBtn.setText("✨ Distill Sources into Framework Brief");
        }
      });

      card.createDiv({
        cls: "tpt-profile-sublabel",
        text: "Primed Framework Brief (editable — sent directly to synthesis on every triage)",
      });
      const briefArea = card.createEl("textarea", {
        cls: "tpt-profile-textarea",
        placeholder: "Attach source notes/articles and click '✨ Distill Sources into Framework Brief', or paste a concise 200-350 word definition of your framework and working constructs here…",
      });
      briefArea.value = prof.contextBrief || "";
      briefArea.addEventListener("change", async () => {
        prof.contextBrief = briefArea.value.trim();
        await this.saveSettings();
      });
    }
  }

  getResearchProfileById(profileId) {
    const id = String(profileId || "").trim();
    if (!id) return null;
    const list = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
    const found = list.find((p) => p && p.id === id);
    if (!found) return null;
    if (!found.objective && !found.contextBrief && !found.lensEntries.length && !found.sources.length) {
      return null;
    }
    return found;
  }

  getActiveResearchProfiles(selectedIds = null) {
    const list = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
    const idSet = Array.isArray(selectedIds) ? new Set(selectedIds.map(String)) : null;
    return list.filter((p) => {
      const active = idSet ? idSet.has(p.id) : p.enabled !== false;
      return active && (p.objective || p.contextBrief || p.lensEntries.length || p.sources.length);
    });
  }

  async attachVaultNoteToProfile(prof, file) {
    if (!prof || !(file instanceof TFile)) return;
    const raw = await this.app.vault.cachedRead(file);
    const cleaned = String(raw || "").replace(/^---[\s\S]*?---\s*/, "").replace(/\s+/g, " ").trim();
    const sources = Array.isArray(prof.sources) ? prof.sources : (prof.sources = []);
    const exists = sources.find((s) => s.kind === "obsidian-note" && s.path === file.path);
    const entry = {
      kind: "obsidian-note",
      key: "",
      path: file.path,
      title: file.basename,
      excerpt: cleaned.slice(0, 3500),
    };
    if (exists) Object.assign(exists, entry);
    else sources.push(entry);
    await this.saveSettings();
  }

  async searchZoteroLocalItems(query = "") {
    const q = String(query || "").trim();
    const url = q
      ? `http://localhost:23119/api/users/0/items/top?limit=40&q=${encodeURIComponent(q.slice(0, 60))}`
      : "http://localhost:23119/api/users/0/items/top?limit=40&sort=dateModified&direction=desc";
    const res = await httpObsidian({ url, method: "GET" });
    if (res.status < 200 || res.status >= 300 || !Array.isArray(res.json)) return [];
    return res.json
      .filter((it) => it && it.data && it.data.itemType !== "attachment")
      .map((it) => {
        const d = it.data;
        const c0 = Array.isArray(d.creators) && d.creators[0] ? (d.creators[0].lastName || d.creators[0].name || "") : "";
        const yr = /\b(19|20)\d{2}\b/.exec(String(d.date || ""))?.[0] || "";
        const title = d.itemType === "note"
          ? String(d.note || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 72) || "Zotero Note"
          : String(d.title || it.key).trim();
        const label = c0 ? `${c0}${yr ? " (" + yr + ")" : ""} — ${title}` : title;
        return { key: it.key, itemType: d.itemType, title, label, data: d };
      });
  }

  async attachZoteroLocalItemToProfile(prof, picked) {
    if (!prof || !picked || !picked.key) return;
    const d = picked.data || {};
    const parts = [];
    if (d.title) parts.push(`Title: ${d.title}`);
    if (d.abstractNote) parts.push(`Abstract: ${d.abstractNote}`);
    if (d.note) parts.push(String(d.note).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    try {
      const chRes = await httpObsidian({
        url: `http://localhost:23119/api/users/0/items/${encodeURIComponent(picked.key)}/children?limit=25`,
        method: "GET",
      });
      if (chRes.status >= 200 && chRes.status < 300 && Array.isArray(chRes.json)) {
        for (const ch of chRes.json) {
          if (ch?.data?.itemType === "note" && ch.data.note) {
            const plain = String(ch.data.note).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            if (plain) parts.push(`Note: ${plain.slice(0, 1200)}`);
          }
        }
      }
    } catch (_) {}
    const sources = Array.isArray(prof.sources) ? prof.sources : (prof.sources = []);
    const kind = picked.itemType === "note" ? "zotero-note" : "zotero-item";
    const exists = sources.find((s) => s.key === picked.key);
    const entry = {
      kind,
      key: picked.key,
      path: "",
      title: picked.label || picked.title || picked.key,
      excerpt: parts.join("\n").slice(0, 3800),
    };
    if (exists) Object.assign(exists, entry);
    else sources.push(entry);
    await this.saveSettings();
  }

  async autoFindVaultSourcesForProfile(prof) {
    const rawText = [prof.name, prof.objective, ...(prof.lenses || [])].join(" ").toLowerCase();
    const stop = new Set(["about", "across", "their", "these", "those", "framework", "research", "project", "objective", "study", "paper", "article", "using", "through", "within", "between"]);
    const tokens = [...new Set(rawText.match(/[a-z0-9]{4,}/g) || [])].filter((t) => !stop.has(t));
    if (!tokens.length) return 0;

    const existingPaths = new Set((prof.sources || []).map((s) => s.path).filter(Boolean));
    const scored = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (existingPaths.has(f.path) || f.path.endsWith(".excalidraw.md")) continue;
      const hay = f.basename.toLowerCase();
      let hits = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) hits++;
      }
      if (hits > 0) scored.push({ file: f, hits });
    }
    scored.sort((a, b) => b.hits - a.hits);
    let added = 0;
    for (const item of scored.slice(0, 3)) {
      await this.attachVaultNoteToProfile(prof, item.file);
      added++;
    }
    return added;
  }

  async distillProfileFrameworkBrief(prof) {
    const cfg = this.getLlmConfig();
    this.ensureLlmReady(cfg);
    const sourceBlocks = [];
    for (const src of Array.isArray(prof.sources) ? prof.sources : []) {
      let text = src.excerpt || "";
      if (src.kind === "obsidian-note" && src.path) {
        const f = this.app.vault.getAbstractFileByPath(src.path);
        if (f instanceof TFile) {
          const full = await this.app.vault.cachedRead(f);
          text = String(full || "").replace(/^---[\s\S]*?---\s*/, "").trim();
        }
      }
      sourceBlocks.push({ title: src.title || src.path || src.key, text });
    }
    const prompt = TriageCore.buildFrameworkPrimerPrompt(prof, sourceBlocks);
    const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian);
    const res = TriageCore.parseFrameworkPrimerResponse(raw);
    if (res.contextBrief) prof.contextBrief = res.contextBrief;
    if ((!prof.lensEntries || !prof.lensEntries.length) && res.suggestedLenses.length) {
      prof.lensEntries = res.suggestedLenses;
      prof.lenses = res.suggestedLenses.map((l) => l.name);
    }
    await this.saveSettings();
    return res;
  }

  getLlmConfig() {
    const provider = this.settings.provider || "gemini";
    if (provider === "gemini") {
      return {
        provider: "gemini",
        apiKey: this.getSecret(SECRET_IDS.gemini, "geminiApiKey"),
        model: this.settings.geminiModel || TriageCore.DEFAULT_GEMINI_MODEL,
      };
    }
    if (provider === "anthropic") {
      return {
        provider: "anthropic",
        apiKey: this.getSecret(SECRET_IDS.anthropic, "anthropicApiKey"),
        model: this.settings.anthropicModel || TriageCore.DEFAULT_ANTHROPIC_MODEL,
      };
    }
    return {
      provider: "openai",
      baseURL: this.settings.openaiBaseURL || "http://localhost:11434/v1",
      apiKey: this.getSecret(SECRET_IDS.openai, "openaiApiKey"),
      model: this.settings.openaiModel || "qwen2.5:7b",
      jsonMode: !!this.settings.openaiJsonMode,
    };
  }

  ensureLlmReady(cfg) {
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      throw new Error("Set your Gemini API key in Taxonomy PDF Triage settings first.");
    }
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      throw new Error("Set your Anthropic API key in Taxonomy PDF Triage settings first.");
    }
    if (cfg.provider === "openai" && !cfg.baseURL) {
      throw new Error("Set an OpenAI-compatible Base URL in Taxonomy PDF Triage settings first.");
    }
  }

  async fetchLiveModels() {
    const cfg = this.getLlmConfig();
    return TriageCore.listProviderModels(cfg, httpObsidian);
  }

  async testConnection() {
    const cfg = this.getLlmConfig();
    this.ensureLlmReady(cfg);
    const tinyPrompt = {
      system: "Return valid JSON only.",
      user: "Return {\"ok\":true}.",
      schema: {
        type: "OBJECT",
        properties: { ok: { type: "BOOLEAN" } },
        required: ["ok"],
      },
    };
    await TriageCore.callLLM(cfg, tinyPrompt, httpObsidian);
  }

  // ── Target Resolution (Vault PDFs + ZotFlow + ZotLit) ─────────────────────

  getDefaultZoteroLibraryId() {
    const zf = this.app.plugins?.plugins?.zotflow;
    const cfg = zf?.settings?.librariesConfig;
    if (cfg && typeof cfg === "object") {
      const ids = Object.keys(cfg).filter((k) => /^\d+$/.test(k));
      if (ids.length) return ids[0];
    }
    return "";
  }

  buildZoteroContextFromKey(key, groupOrLibId = null, sourceNoteFile = null, attachmentOnly = false, title = "") {
    const lib = groupOrLibId != null && String(groupOrLibId).trim() !== ""
      ? String(groupOrLibId).trim()
      : this.getDefaultZoteroLibraryId();
    return {
      mode: "zotero",
      libraryID: lib,
      key: String(key || "").trim().toUpperCase(),
      attachmentOnly: !!attachmentOnly,
      title: String(title || sourceNoteFile?.basename || key || "Zotero PDF"),
      sourceNoteFile: sourceNoteFile || null,
    };
  }

  resolveZoteroContext() {
    const leafView = this.app.workspace.getMostRecentLeaf?.()?.view;
    const vType = leafView?.getViewType?.();

    // 1. ZotFlow PDF Reader tab
    if (vType === "zotflow-zotero-reader-view") {
      const st = leafView.getState?.() || {};
      if (st.itemKey) {
        return this.buildZoteroContextFromKey(
          st.itemKey,
          st.libraryID || "",
          null,
          true,
          leafView.getDisplayText?.() || String(st.itemKey)
        );
      }
    }

    // 2. ZotFlow standalone child-note tab (resolve its parent item automatically)
    if (vType === "zotflow-note-editor-view") {
      const ni = leafView.noteItem;
      if (ni && ni.parentItem) {
        return this.buildZoteroContextFromKey(
          ni.parentItem,
          ni.libraryID || "",
          null,
          false,
          ni.title || String(ni.parentItem)
        );
      }
    }

    // 3. Active Markdown literature note (ZotFlow OR ZotLit frontmatter & body links)
    const mdFile = this.app.workspace.getActiveFile();
    if (mdFile && mdFile.extension === "md") {
      const cache = this.app.metadataCache.getFileCache(mdFile);
      const fm = cache?.frontmatter;
      const zKey = fm && (fm["zotero-key"] || fm["item-key"] || fm["zotero_key"]);
      if (zKey && /^[A-Z0-9]{8}$/i.test(String(zKey).trim())) {
        const libId = fm["library-id"] !== undefined ? String(fm["library-id"]) : this.getDefaultZoteroLibraryId();
        return this.buildZoteroContextFromKey(
          zKey,
          libId,
          mdFile,
          false,
          String(fm.title || mdFile.basename)
        );
      }
      // Fallback: inspect ZotLit/ZotFlow PDF links in note body (cache links)
      const allLinks = [...(cache?.links || []), ...(cache?.embeds || [])];
      for (const ref of allLinks) {
        const raw = String(ref.original || ref.link || "");
        const mZf = /obsidian:\/\/zotflow\?[^)\s]*type=open-attachment[^)\s]*key=([A-Z0-9]{8})/i.exec(raw);
        if (mZf) {
          const mLib = /libraryID=(\d+)/i.exec(raw);
          return this.buildZoteroContextFromKey(mZf[1], mLib ? mLib[1] : "", mdFile, true, mdFile.basename);
        }
        const mZot = /zotero:\/\/open-pdf\/(?:library|groups\/(\d+))\/items\/([A-Z0-9]{8})/i.exec(raw);
        if (mZot) {
          return this.buildZoteroContextFromKey(mZot[2], mZot[1] || "", mdFile, true, mdFile.basename);
        }
      }
    }
    return null;
  }

  async readZotFlowPdfFromIndexedDB(zCtx) {
    if (typeof indexedDB === "undefined" || !zCtx || !zCtx.key) return null;
    try {
      if (typeof indexedDB.databases === "function") {
        const dbs = await indexedDB.databases();
        if (!Array.isArray(dbs) || !dbs.some((d) => d && d.name === "zotflow-dev")) return null;
      }
    } catch (_) {
      return null;
    }

    return await new Promise((resolve) => {
      let req;
      try {
        req = indexedDB.open("zotflow-dev");
      } catch (_) {
        resolve(null);
        return;
      }
      req.onupgradeneeded = (ev) => {
        try { ev.target.transaction.abort(); } catch (_) {}
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        const done = (val) => {
          try { db.close(); } catch (_) {}
          resolve(val);
        };
        try {
          if (!db.objectStoreNames.contains("items") || !db.objectStoreNames.contains("files")) {
            done(null);
            return;
          }
          const storeNames = ["items", "files"];
          if (db.objectStoreNames.contains("libraries")) storeNames.push("libraries");
          const tx = db.transaction(storeNames, "readonly");
          const itemsStore = tx.objectStore("items");
          const filesStore = tx.objectStore("files");
          const libsStore = storeNames.includes("libraries") ? tx.objectStore("libraries") : null;

          const getRec = (store, key) =>
            new Promise((res) => {
              const r = store.get(key);
              r.onsuccess = () => res(r.result || null);
              r.onerror = () => res(null);
            });

          (async () => {
            const candidateLibs = [];
            const addCand = (val) => {
              const n = Number(val);
              if (Number.isFinite(n) && n > 1 && !candidateLibs.includes(n)) candidateLibs.push(n);
            };
            addCand(zCtx.libraryID);
            addCand(this.getDefaultZoteroLibraryId());
            if (libsStore) {
              const allLibs = await new Promise((res) => {
                const r = libsStore.getAll();
                r.onsuccess = () => res(Array.isArray(r.result) ? r.result : []);
                r.onerror = () => res([]);
              });
              for (const l of allLibs) addCand(l && (l.id ?? l.libraryID));
            }
            if (!candidateLibs.length) {
              done(null);
              return;
            }

            let attRec = null;
            let matchedLib = candidateLibs[0];
            for (const libNum of candidateLibs) {
              const direct = await getRec(itemsStore, [libNum, zCtx.key]);
              if (direct && direct.itemType === "attachment" && !direct.trashed) {
                attRec = direct;
                matchedLib = libNum;
                break;
              }
              let children = [];
              if (itemsStore.indexNames.contains("[libraryID+parentItem+itemType+trashed]")) {
                children = await new Promise((res) => {
                  const r = itemsStore.index("[libraryID+parentItem+itemType+trashed]").getAll([libNum, zCtx.key, "attachment", 0]);
                  r.onsuccess = () => res(Array.isArray(r.result) ? r.result : []);
                  r.onerror = () => res([]);
                });
              } else {
                const all = await new Promise((res) => {
                  const r = itemsStore.getAll();
                  r.onsuccess = () => res(Array.isArray(r.result) ? r.result : []);
                  r.onerror = () => res([]);
                });
                children = all.filter(
                  (x) => x && Number(x.libraryID) === libNum && x.parentItem === zCtx.key && x.itemType === "attachment" && !x.trashed
                );
              }
              const pdfChild = children.find((a) => {
                const ct = String(a.raw?.data?.contentType || "").toLowerCase();
                const fn = String(a.raw?.data?.filename || a.raw?.data?.title || "");
                return ct === "application/pdf" || /\.pdf$/i.test(fn);
              });
              if (pdfChild) {
                attRec = pdfChild;
                matchedLib = libNum;
                break;
              }
            }

            if (!attRec) {
              done(null);
              return;
            }
            const fileRec = await getRec(filesStore, [matchedLib, attRec.key]);
            const rawBuf = fileRec?.buffer;
            let arrayBuffer = null;
            if (rawBuf instanceof ArrayBuffer) {
              arrayBuffer = rawBuf;
            } else if (rawBuf && rawBuf.buffer instanceof ArrayBuffer) {
              arrayBuffer = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
            } else if (typeof Blob !== "undefined" && rawBuf instanceof Blob) {
              arrayBuffer = await rawBuf.arrayBuffer();
            }
            done({
              attKey: attRec.key,
              parentKey: attRec.parentItem || attRec.raw?.data?.parentItem || (!zCtx.attachmentOnly ? zCtx.key : ""),
              title: attRec.raw?.data?.title || attRec.title || zCtx.title || attRec.key,
              libraryID: String(matchedLib),
              arrayBuffer,
            });
          })().catch(() => done(null));
        } catch (_) {
          done(null);
        }
      };
    });
  }

  findLinkedPdfInMarkdown(mdFile) {
    if (!mdFile || mdFile.extension !== "md") return null;
    const cache = this.app.metadataCache.getFileCache(mdFile);
    const refs = [...(cache?.embeds || []), ...(cache?.links || [])];
    for (const ref of refs) {
      const linkPath = String(ref.link || "").split("#")[0];
      if (!linkPath) continue;
      const dest = this.app.metadataCache.getFirstLinkpathDest(linkPath, mdFile.path);
      if (dest instanceof TFile && dest.extension.toLowerCase() === "pdf") {
        return dest;
      }
    }
    return null;
  }

  async runActiveAnalysis({ forceVisualBook = false } = {}) {
    const activeView = this.app.workspace.getMostRecentLeaf?.()?.view;
    const activeFile = activeView?.file || this.app.workspace.getActiveFile();

    if (activeFile instanceof TFile && activeFile.extension.toLowerCase() === "pdf") {
      return this.analyzeVaultPdf(activeFile, null, { forceVisualBook });
    }

    const vType = activeView?.getViewType?.();
    if (vType === "zotflow-zotero-reader-view" || vType === "zotflow-note-editor-view") {
      const zCtx = this.resolveZoteroContext();
      if (zCtx) return this.analyzeZoteroPdf(zCtx, { forceVisualBook });
    }

    if (activeFile instanceof TFile && activeFile.extension === "md") {
      const linkedPdf = this.findLinkedPdfInMarkdown(activeFile);
      if (linkedPdf) {
        return this.analyzeVaultPdf(linkedPdf, activeFile, { forceVisualBook });
      }
      const zCtx = this.resolveZoteroContext();
      if (zCtx) return this.analyzeZoteroPdf(zCtx, { forceVisualBook });
    }

    return this.openVaultPdfPicker({ forceVisualBook });
  }

  isGeneratedVisualBookPdf(file) {
    if (!(file instanceof TFile) || String(file.extension || "").toLowerCase() !== "pdf") return false;
    const vbFolder = normalizePath(String(this.settings.visualBookFolder || "Visual Summaries").trim() || "");
    if (vbFolder && (file.path === vbFolder || file.path.startsWith(`${vbFolder}/`))) return true;
    return false;
  }

  collectAllVaultPdfs() {
    const files = this.app.vault.getFiles ? this.app.vault.getFiles() : [];
    return files
      .filter((f) => f instanceof TFile && String(f.extension || "").toLowerCase() === "pdf" && !this.isGeneratedVisualBookPdf(f))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  collectPdfsInFolder(folder) {
    if (!(folder instanceof TFolder)) return [];
    const prefix = folder.path ? `${normalizePath(folder.path)}/` : "";
    const files = this.app.vault.getFiles ? this.app.vault.getFiles() : [];
    const out = [];
    for (const f of files) {
      if (!(f instanceof TFile) || String(f.extension || "").toLowerCase() !== "pdf") continue;
      if (this.isGeneratedVisualBookPdf(f)) continue;
      if (!prefix || f.path.startsWith(prefix)) out.push(f);
    }
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  resolveVaultCompanionPath(pdfFile) {
    const folder = this.resolveSummaryFolder(pdfFile.parent?.path || "");
    const baseName = TriageCore.sanitizeFileName(
      (this.settings.summaryNameTemplate || "{{basename}} AI Taxonomy Summary").replace(/\{\{basename\}\}/g, pdfFile.basename)
    );
    return normalizePath(folder ? `${folder}/${baseName}.md` : `${baseName}.md`);
  }

  detectPdfTriageState(pdfFile) {
    const companionPath = this.resolveVaultCompanionPath(pdfFile);
    const hasSummary = this.app.vault.getAbstractFileByPath(companionPath) instanceof TFile;
    const { fullPath } = this.resolveVisualBookPath({ title: pdfFile.basename });
    const hasExcalidraw = this.app.vault.getAbstractFileByPath(fullPath) instanceof TFile;
    const pdfVisualPath = fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
    const hasPdfVisual = this.app.vault.getAbstractFileByPath(pdfVisualPath) instanceof TFile;
    return {
      file: pdfFile,
      hasSummary,
      hasExcalidraw,
      hasPdfVisual,
      alreadyTriaged: hasSummary || hasExcalidraw || hasPdfVisual,
    };
  }

  async trashVaultFileSafely(file) {
    if (!(file instanceof TFile)) return;
    if (this.app.fileManager && typeof this.app.fileManager.trashFile === "function") {
      await this.app.fileManager.trashFile(file);
    } else if (this.app.vault && typeof this.app.vault.trash === "function") {
      await this.app.vault.trash(file, true);
    } else if (this.app.vault && typeof this.app.vault.delete === "function") {
      await this.app.vault.delete(file);
    }
  }

  async inspectTriageAssetsForPdfs(pdfFiles) {
    const list = (Array.isArray(pdfFiles) ? pdfFiles : []).filter(
      (f) => f instanceof TFile && String(f.extension || "").toLowerCase() === "pdf"
    );
    const seen = new Set();
    const summaries = [];
    const untouchedExcalidraw = [];
    const handEditedExcalidraw = [];
    const pdfVisuals = [];

    for (const pdfFile of list) {
      const compPath = this.resolveVaultCompanionPath(pdfFile);
      const compFile = this.app.vault.getAbstractFileByPath(compPath);
      if (compFile instanceof TFile && !seen.has(compFile.path)) {
        seen.add(compFile.path);
        summaries.push(compFile);
      }

      const { fullPath } = this.resolveVisualBookPath({ title: pdfFile.basename });
      const excFile = this.app.vault.getAbstractFileByPath(fullPath);
      if (excFile instanceof TFile && !seen.has(excFile.path)) {
        seen.add(excFile.path);
        let untouched = false;
        try {
          const content = await this.app.vault.read(excFile);
          untouched = Boolean(VisualBookCore.isUntouchedAutoGenerated(content)?.untouched);
        } catch (_) {
          untouched = false;
        }
        if (untouched) untouchedExcalidraw.push(excFile);
        else handEditedExcalidraw.push(excFile);
      }

      const pdfVbPath = fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
      const pdfVbFile = this.app.vault.getAbstractFileByPath(pdfVbPath);
      if (pdfVbFile instanceof TFile && !seen.has(pdfVbFile.path)) {
        seen.add(pdfVbFile.path);
        pdfVisuals.push(pdfVbFile);
      }
    }

    return {
      summaries,
      untouchedExcalidraw,
      handEditedExcalidraw,
      pdfVisuals,
      removableTotal: summaries.length + untouchedExcalidraw.length + pdfVisuals.length,
    };
  }

  async clearTriageAssetsForPdfs(pdfFiles) {
    const inv = await this.inspectTriageAssetsForPdfs(pdfFiles);
    for (const f of inv.summaries) await this.trashVaultFileSafely(f);
    for (const f of inv.untouchedExcalidraw) await this.trashVaultFileSafely(f);
    for (const f of inv.pdfVisuals) await this.trashVaultFileSafely(f);
    return {
      deletedSummaries: inv.summaries.length,
      deletedExcalidraw: inv.untouchedExcalidraw.length,
      deletedPdfVisuals: inv.pdfVisuals.length,
      keptHandEdited: inv.handEditedExcalidraw.length,
      deletedTotal: inv.removableTotal,
    };
  }

  async runInteractiveClearAllTriage(pdfFiles, scopeLabel = "") {
    const list = (Array.isArray(pdfFiles) ? pdfFiles : []).filter(
      (f) => f instanceof TFile && String(f.extension || "").toLowerCase() === "pdf"
    );
    if (!list.length) return { cancelled: true, deletedTotal: 0 };
    const inv = await this.inspectTriageAssetsForPdfs(list);
    const label = scopeLabel || (list.length === 1 ? list[0].basename : `${list.length} PDF(s)`);
    if (inv.removableTotal === 0) {
      const extra = inv.handEditedExcalidraw.length
        ? ` (${inv.handEditedExcalidraw.length} hand-edited Excalidraw canvas preserved).`
        : ".";
      new Notice(`No auto-generated triage files found for ${label}${extra}`);
      return { cancelled: false, deletedTotal: 0, keptHandEdited: inv.handEditedExcalidraw.length };
    }

    const parts = [];
    if (inv.summaries.length) parts.push(`${inv.summaries.length} companion summary note(s)`);
    if (inv.untouchedExcalidraw.length) parts.push(`${inv.untouchedExcalidraw.length} untouched Excalidraw Visual Book(s)`);
    if (inv.pdfVisuals.length) parts.push(`${inv.pdfVisuals.length} PDF Visual Book(s)`);
    const handNote = inv.handEditedExcalidraw.length
      ? ` ${inv.handEditedExcalidraw.length} hand-edited Excalidraw canvas(es) will be preserved untouched.`
      : "";
    const msg = `Move ${parts.join(", ")} for ${label} to Obsidian Trash? All source PDFs and manual notes stay untouched.${handNote}`;

    return await new Promise((resolve) => {
      let acted = false;
      const modal = new ConfirmModal(
        this.app,
        "Undo / Clear All Triage Assets",
        msg,
        `Move ${inv.removableTotal} file(s) to Trash`,
        async () => {
          acted = true;
          const res = await this.clearTriageAssetsForPdfs(list);
          new Notice(
            `Moved ${res.deletedTotal} AI triage file(s) to Trash` +
              (res.keptHandEdited ? ` (${res.keptHandEdited} hand-edited canvas preserved).` : ".")
          );
          resolve(Object.assign({ cancelled: false }, res));
        }
      );
      const origClose = modal.onClose.bind(modal);
      modal.onClose = () => {
        origClose();
        if (!acted) resolve({ cancelled: true, deletedTotal: 0 });
      };
      modal.open();
    });
  }

  async stripAiBlocksFromNote(noteFile) {
    if (!(noteFile instanceof TFile)) return false;
    let changed = false;
    await this.app.vault.process(noteFile, (content) => {
      let next = String(content || "");
      const sumRe = new RegExp(
        `\\n*${TriageCore.SUMMARY_START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${TriageCore.SUMMARY_END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n*`,
        "g"
      );
      const banRe = new RegExp(
        `\\n*${TriageCore.VISUAL_BOOK_LINK_START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${TriageCore.VISUAL_BOOK_LINK_END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n*`,
        "g"
      );
      const stripped = next.replace(sumRe, "\n\n").replace(banRe, "\n\n").replace(/\n{3,}/g, "\n\n").trim();
      if (stripped !== next.trim()) {
        changed = true;
        return stripped ? stripped + "\n" : "";
      }
      return content;
    });
    if (changed) {
      new Notice(`Removed AI triage blocks from ${noteFile.basename}.`);
    } else {
      new Notice(`No AI triage blocks found in ${noteFile.basename}.`);
    }
    return changed;
  }

  openBatchTriageModal(pdfFiles, title = "") {
    const list = (Array.isArray(pdfFiles) ? pdfFiles : []).filter(
      (f) => f instanceof TFile && String(f.extension || "").toLowerCase() === "pdf"
    );
    if (!list.length) {
      new Notice("No PDF files available for batch analysis.");
      return null;
    }
    const targets = list.map((f) => this.detectPdfTriageState(f));
    const modal = new BatchTriageModal(this.app, this, { title, targets });
    modal.open();
    return modal;
  }

  openVaultPdfPicker({ forceVisualBook = false } = {}) {
    const pdfs = this.collectAllVaultPdfs();
    if (!pdfs.length) {
      new Notice("No PDF files found in this vault.");
      return;
    }
    new PdfPickerModal(this.app, pdfs, (file) => {
      this.analyzeVaultPdf(file, null, { forceVisualBook });
    }).open();
  }

  // ── PDF Extraction via Obsidian loadPdfJs() ───────────────────────────────

  async extractPagesFromBuffer(arrayBuffer) {
    const pdfjs = await loadPdfJs();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const doc = await loadingTask.promise;
    try {
      let labels = null;
      try {
        if (typeof doc.getPageLabels === "function") {
          labels = await doc.getPageLabels();
        }
      } catch (_) {
        labels = null;
      }

      const pages = [];
      for (let i = 0; i < doc.numPages; i++) {
        const page = await doc.getPage(i + 1);
        const textContent = await page.getTextContent();
        const label = Array.isArray(labels) && labels[i] != null && String(labels[i]).trim() !== ""
          ? String(labels[i])
          : String(i + 1);
        pages.push({
          pageIndex: i,
          label,
          view: Array.isArray(page.view) ? [...page.view] : [0, 0, 612, 792],
          items: TriageCore.itemsFromTextContent(textContent),
        });
      }
      return pages;
    } finally {
      try {
        await doc.destroy();
      } catch (_) {
        /* ignore */
      }
    }
  }

  // ── Analysis Workflows ────────────────────────────────────────────────────

  getActiveMarkdownFile(preferred = null) {
    if (preferred instanceof TFile && preferred.extension === "md") return preferred;
    const mdView = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (mdView?.file) return mdView.file;
    const active = this.app.workspace.getActiveFile();
    if (active instanceof TFile && active.extension === "md") return active;
    return null;
  }

  async analyzeVaultPdf(pdfFile, preferredNote = null, { forceVisualBook = false } = {}) {
    let cfg;
    try {
      cfg = this.getLlmConfig();
      this.ensureLlmReady(cfg);
    } catch (e) {
      new Notice(e.message);
      return;
    }

    const taxonomy = this.resolveActiveTaxonomy();
    let cancelled = false;
    const progress = new ProgressModal(this.app, `Analyzing ${pdfFile.basename}`, () => {
      cancelled = true;
    });
    progress.open();

    try {
      progress.setStatus("Reading PDF text layer via PDF.js…");
      const buf = await this.app.vault.readBinary(pdfFile);
      const pages = await this.extractPagesFromBuffer(buf);

      const pass1Profiles = this.getActiveResearchProfiles();
      const plan = await TriageCore.runTriage({
        pages,
        taxonomy,
        opts: Object.assign(
          TriageCore.effectiveChunkOpts(cfg, {
            pagesPerChunk: this.settings.pagesPerChunk,
            overlapPages: this.settings.overlapPages,
            maxCharsPerChunk: this.settings.maxCharsPerChunk,
            maxPerPage: this.settings.maxPerPage,
            skipReferences: this.settings.skipReferences !== false,
          }),
          { activeProfiles: pass1Profiles }
        ),
        isCancelled: () => cancelled,
        onProgress: ({ chunkIndex, totalChunks }) => {
          progress.setStatus(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
        },
        llm: (prompt) =>
          TriageCore.callLLM(cfg, prompt, httpObsidian, {
            isCancelled: () => cancelled,
            onRetry: ({ attempt, maxRetries, delayMs, status }) => {
              const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
              progress.setStatus(`Rate limited (${status || "net"}) — retry ${attempt}/${maxRetries} in ${sec}s…`);
            },
          }),
      });

      progress.close();
      if (cancelled) return;

      const activeNote = this.getActiveMarkdownFile(preferredNote);
      const zCtx = activeNote ? this.resolveZoteroContext() : null;
      const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
      new TriagePreviewModal(this.app, {
        title: pdfFile.basename,
        plan,
        taxonomy,
        isZoteroMode: false,
        hasActiveNote: !!activeNote,
        defaultDest: this.settings.destination,
        visualBookEnabled: forceVisualBook ? hasExcalidraw : this.settings.visualBookEnabledInPreview !== false,
        visualBookAlsoExportPdf: forceVisualBook && !hasExcalidraw ? true : !!this.settings.visualBookAlsoExportPdf,
        hasExcalidraw,
        visualBookLayout: this.settings.visualBookLayout,
        visualBookTheme: this.settings.visualBookTheme,
        researchProfiles: this.settings.researchProfiles,
        activeResearchProfileId: this.settings.activeResearchProfileId,
        onManageObjectives: (onUpdated) => this.openResearchObjectivesModal(onUpdated),
        onConfirm: async ({
          action,
          destination,
          includeSlots,
          generateVisualBook,
          generatePdf,
          visualBookLayout,
          visualBookTheme,
          profileIds,
        }) => {
          if (action !== "visual-book-only") {
            this.settings.visualBookEnabledInPreview = !!generateVisualBook;
            this.settings.visualBookAlsoExportPdf = !!generatePdf;
          }
          this.settings.visualBookLayout = visualBookLayout || this.settings.visualBookLayout;
          this.settings.visualBookTheme = visualBookTheme || this.settings.visualBookTheme;
          await this.saveSettings();

          const wantAnyVisual = Boolean(generateVisualBook || generatePdf);
          const activeProfiles = this.getActiveResearchProfiles(profileIds);
          const needSynthesis =
            (wantAnyVisual && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0;
          const synthesis = needSynthesis
            ? await this.runOptionalSynthesis({
                cfg,
                title: pdfFile.basename,
                plan,
                taxonomy,
                includeSlots,
                activeProfiles,
              })
            : { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [] };

          this.syncBodyCssVars(synthesis.projectConnectionsList?.length ? synthesis.projectConnectionsList : activeProfiles);

          let visualLinks = [];
          if (wantAnyVisual) {
            const noteMeta = this.extractMetadataFromNote(activeNote, pdfFile.basename);
            const vbInput = VisualBookCore.buildVisualBookFromPlan({
              plan,
              taxonomy,
              title: noteMeta.title || pdfFile.basename,
              subtitle: noteMeta.subtitle,
              citekey: noteMeta.citekey,
              citation: noteMeta.citation,
              sourceNotePath: activeNote ? activeNote.path : "",
              pdfPath: pdfFile.path,
              zoteroParentKey: noteMeta.zoteroKey || (zCtx && !zCtx.attachmentOnly ? zCtx.key : ""),
              zoteroLibPath: "library",
              thesis: synthesis.thesis,
              modelLabel: `${cfg.provider} (${cfg.model})`,
              dateISO: new Date().toISOString().slice(0, 10),
              diagram: this.settings.visualBookGenerateDiagram !== false ? synthesis.diagram : null,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              includeSlots,
              linkFor: (h) => `[[${pdfFile.path}#page=${h.pageIndex + 1}]]`,
            });
            const vbRes = await this.generateAndSaveVisualBook({
              vbInput,
              layout: visualBookLayout,
              theme: visualBookTheme,
              sourceNote: activeNote,
              zCtx,
              titleMeta: noteMeta,
              generateExcalidraw: !!generateVisualBook,
              generatePdf: !!generatePdf,
            });
            visualLinks = vbRes?.visualLinks || [];
          }

          if (action !== "visual-book-only") {
            await this.emitVaultSummary({
              pdfFile,
              activeNote,
              plan,
              taxonomy,
              cfg,
              destination,
              includeSlots,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              visualLinks,
            });
          }
        },
      }).open();
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy PDF Triage]", e);
        new Notice(`Analysis failed: ${e.message}`);
      }
    }
  }

  async analyzeZoteroPdf(zCtx, { forceVisualBook = false } = {}) {
    let cfg;
    const zApiKey = this.settings.zoteroEnabled ? this.getZoteroApiKey() : "";
    try {
      cfg = this.getLlmConfig();
      this.ensureLlmReady(cfg);
    } catch (e) {
      new Notice(e.message);
      return;
    }

    const taxonomy = this.resolveActiveTaxonomy();
    let cancelled = false;
    const progress = new ProgressModal(this.app, `Analyzing ${zCtx.title}`, () => {
      cancelled = true;
    });
    progress.open();

    try {
      progress.setStatus("Checking ZotFlow local PDF cache…");
      const cached = await this.readZotFlowPdfFromIndexedDB(zCtx);
      let attKey = cached?.attKey || (zCtx.attachmentOnly ? zCtx.key : "");
      let docTitle = cached?.title || zCtx.title || attKey;
      let buf = cached?.arrayBuffer || null;
      let libPrefix = "";
      let canPushHighlights = !!(this.settings.zoteroEnabled && zApiKey);

      if (canPushHighlights) {
        try {
          const keyInfo = await TriageCore.zoteroGetKeyInfo(httpObsidian, zApiKey);
          const userID = String(keyInfo?.userID || "");
          libPrefix = TriageCore.libPrefixFor(zCtx.libraryID || cached?.libraryID || userID, userID);
          if (!attKey) {
            progress.setStatus("Resolving Zotero attachment via Web API…");
            const att = await TriageCore.zoteroFindPdfAttachment(httpObsidian, {
              apiKey: zApiKey,
              libPrefix,
              key: zCtx.key,
            });
            if (att) {
              attKey = att.key || att.data?.key;
              docTitle = att.data?.title || docTitle;
            }
          }
        } catch (apiErr) {
          if (!buf) throw apiErr;
          canPushHighlights = false;
        }
      }

      if (!libPrefix) {
        const defaultLib = this.getDefaultZoteroLibraryId();
        const curLib = String(zCtx.libraryID || cached?.libraryID || defaultLib || "");
        libPrefix = curLib && defaultLib && curLib !== defaultLib ? `groups/${curLib}` : `users/${curLib || "0"}`;
      }

      if (!buf) {
        if (!zApiKey) {
          throw new Error(
            "PDF is not cached in ZotFlow yet. Open the PDF once in ZotFlow (to cache it locally) or enable Zotero integration + API key in Taxonomy PDF Triage settings."
          );
        }
        if (!attKey) throw new Error("No PDF attachment found for this Zotero item.");
        progress.setStatus("Downloading PDF from Zotero Cloud…");
        try {
          buf = await TriageCore.zoteroDownloadFile(httpObsidian, {
            apiKey: zApiKey,
            libPrefix,
            attKey,
          });
        } catch (dlErr) {
          if (/404/.test(String(dlErr?.message || ""))) {
            throw new Error(
              "PDF file is not synced to Zotero Cloud (404) and not in ZotFlow's IndexedDB cache. Run Taxonomy PDF Triage directly inside Zotero 7 (works on all local PDFs), or copy the PDF into your vault."
            );
          }
          throw dlErr;
        }
      }
      if (cancelled) return;

      progress.setStatus("Extracting PDF text layer…");
      const pages = await this.extractPagesFromBuffer(buf);

      const pass1Profiles = this.getActiveResearchProfiles();
      const plan = await TriageCore.runTriage({
        pages,
        taxonomy,
        opts: Object.assign(
          TriageCore.effectiveChunkOpts(cfg, {
            pagesPerChunk: this.settings.pagesPerChunk,
            overlapPages: this.settings.overlapPages,
            maxCharsPerChunk: this.settings.maxCharsPerChunk,
            maxPerPage: this.settings.maxPerPage,
            skipReferences: this.settings.skipReferences !== false,
          }),
          { activeProfiles: pass1Profiles }
        ),
        isCancelled: () => cancelled,
        onProgress: ({ chunkIndex, totalChunks }) => {
          progress.setStatus(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
        },
        llm: (prompt) =>
          TriageCore.callLLM(cfg, prompt, httpObsidian, {
            isCancelled: () => cancelled,
            onRetry: ({ attempt, maxRetries, delayMs, status }) => {
              const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
              progress.setStatus(`Rate limited (${status || "net"}) — retry ${attempt}/${maxRetries} in ${sec}s…`);
            },
          }),
      });

      progress.close();
      if (cancelled) return;

      const activeNote = this.getActiveMarkdownFile(zCtx.sourceNoteFile);
      const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
      new TriagePreviewModal(this.app, {
        title: docTitle,
        plan,
        taxonomy,
        isZoteroMode: canPushHighlights,
        hasActiveNote: !!activeNote,
        defaultDest: this.settings.destination,
        visualBookEnabled: forceVisualBook ? hasExcalidraw : this.settings.visualBookEnabledInPreview !== false,
        visualBookAlsoExportPdf: forceVisualBook && !hasExcalidraw ? true : !!this.settings.visualBookAlsoExportPdf,
        hasExcalidraw,
        visualBookLayout: this.settings.visualBookLayout,
        visualBookTheme: this.settings.visualBookTheme,
        researchProfiles: this.settings.researchProfiles,
        activeResearchProfileId: this.settings.activeResearchProfileId,
        onManageObjectives: (onUpdated) => this.openResearchObjectivesModal(onUpdated),
        onConfirm: async ({
          action,
          destination,
          includeSlots,
          generateVisualBook,
          generatePdf,
          visualBookLayout,
          visualBookTheme,
          profileIds,
        }) => {
          if (action !== "visual-book-only") {
            this.settings.visualBookEnabledInPreview = !!generateVisualBook;
            this.settings.visualBookAlsoExportPdf = !!generatePdf;
          }
          this.settings.visualBookLayout = visualBookLayout || this.settings.visualBookLayout;
          this.settings.visualBookTheme = visualBookTheme || this.settings.visualBookTheme;
          await this.saveSettings();

          let annKeyMap = new Map();
          let createdCount = 0;
          let dupSkipped = 0;
          if (action === "apply" && canPushHighlights) {
            const res = await this.pushZoteroHighlights({
              apiKey: zApiKey,
              libPrefix,
              attKey,
              plan,
              taxonomy,
              includeSlots,
            });
            annKeyMap = res.annKeyMap;
            createdCount = res.createdCount;
            dupSkipped = res.dupSkipped;
          }

          const wantAnyVisual = Boolean(generateVisualBook || generatePdf);
          const activeProfiles = this.getActiveResearchProfiles(profileIds);
          const needSynthesis =
            (wantAnyVisual && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0;
          const synthesis = needSynthesis
            ? await this.runOptionalSynthesis({
                cfg,
                title: docTitle,
                plan,
                taxonomy,
                includeSlots,
                activeProfiles,
              })
            : { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [] };

          this.syncBodyCssVars(synthesis.projectConnectionsList?.length ? synthesis.projectConnectionsList : activeProfiles);

          let visualLinks = [];
          if (wantAnyVisual) {
            const noteMeta = this.extractMetadataFromNote(activeNote, docTitle);
            const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";
            const parentKey = await this.resolveZoteroParentKey(zCtx, { apiKey: zApiKey, libPrefix, cachedParentKey: cached?.parentKey });
            const vbInput = VisualBookCore.buildVisualBookFromPlan({
              plan,
              taxonomy,
              title: noteMeta.title || docTitle,
              subtitle: noteMeta.subtitle,
              citekey: noteMeta.citekey,
              citation: noteMeta.citation,
              sourceNotePath: activeNote ? activeNote.path : "",
              pdfPath: attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}` : "",
              zoteroParentKey: parentKey || noteMeta.zoteroKey || "",
              zoteroLibPath: zPrefix,
              thesis: synthesis.thesis,
              modelLabel: `${cfg.provider} (${cfg.model})`,
              dateISO: new Date().toISOString().slice(0, 10),
              diagram: this.settings.visualBookGenerateDiagram !== false ? synthesis.diagram : null,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              includeSlots,
              linkFor: (h) => {
                const annKey = action === "apply" && canPushHighlights ? annKeyMap.get(h.id) : null;
                return annKey
                  ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}&annotation=${annKey}`
                  : `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}`;
              },
            });
            const vbRes = await this.generateAndSaveVisualBook({
              vbInput,
              layout: visualBookLayout,
              theme: visualBookTheme,
              sourceNote: activeNote,
              zCtx: Object.assign({}, zCtx, { parentKey: parentKey || zCtx.parentKey || "" }),
              libPrefixOverride: libPrefix,
              titleMeta: noteMeta,
              generateExcalidraw: !!generateVisualBook,
              generatePdf: !!generatePdf,
            });
            visualLinks = vbRes?.visualLinks || [];
          }

          if (action !== "visual-book-only") {
            await this.emitZoteroSummary({
              zCtx,
              attKey,
              libPrefix,
              docTitle,
              activeNote,
              plan,
              taxonomy,
              cfg,
              destination,
              includeSlots,
              annKeyMap,
              withAnnLinks: action === "apply" && canPushHighlights,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              visualLinks,
            });
            if (action === "apply" && canPushHighlights) {
              new Notice(`Applied ${createdCount} AI highlight(s) to Zotero (${dupSkipped} already present).`);
            }
          }
        },
      }).open();
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy PDF Triage]", e);
        new Notice(`Zotero analysis failed: ${e.message}`);
      }
    }
  }

  async pushZoteroHighlights({ apiKey, libPrefix, attKey, plan, taxonomy, includeSlots }) {
    const slotMap = new Map((taxonomy.slots || []).map((s) => [String(s.num), s]));
    const includeSet = new Set((includeSlots || []).map(String));
    const existingRes = await httpObsidian({
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(attKey)}/children?itemType=annotation`,
      method: "GET",
      headers: { "Zotero-API-Key": apiKey, "Zotero-API-Version": "3" },
    });
    const existingKeysByPageText = new Set();
    if (Array.isArray(existingRes.json)) {
      for (const ch of existingRes.json) {
        try {
          const pos = JSON.parse(ch.data?.annotationPosition || "{}");
          const txt = String(ch.data?.annotationText || "").trim();
          if (txt) existingKeysByPageText.add(`${pos.pageIndex ?? 0}::${txt}`);
        } catch (_) {
          /* ignore */
        }
      }
    }

    const toCreate = [];
    const targetHighlights = [];
    let dupSkipped = 0;

    for (const h of plan.highlights || []) {
      if (!includeSet.has(String(h.slot))) continue;
      const sig = `${h.pageIndex}::${String(h.text || "").trim()}`;
      if (existingKeysByPageText.has(sig)) {
        dupSkipped++;
        continue;
      }
      const slot = slotMap.get(String(h.slot));
      if (!slot) continue;
      toCreate.push(
        TriageCore.buildWebAnnotation(h, slot, {
          parentKey: attKey,
          tag: this.settings.tag || "#ai-first-pass",
          commentPrefix: this.settings.commentPrefix !== false,
        })
      );
      targetHighlights.push(h);
    }

    const created = toCreate.length
      ? await TriageCore.zoteroCreateItems(httpObsidian, { apiKey, libPrefix, items: toCreate })
      : {};
    const annKeyMap = new Map();
    for (let i = 0; i < targetHighlights.length; i++) {
      if (created[i]) annKeyMap.set(targetHighlights[i].id, created[i]);
    }

    this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
    return { annKeyMap, createdCount: Object.keys(created).length, dupSkipped };
  }

  async clearZoteroHighlights(zCtx) {
    const zApiKey = this.getZoteroApiKey();
    if (!zApiKey) throw new Error("Set your Zotero API key in settings.");
    const keyInfo = await TriageCore.zoteroGetKeyInfo(httpObsidian, zApiKey);
    const libPrefix = TriageCore.libPrefixFor(zCtx.libraryID, String(keyInfo?.userID || ""));
    const att = await TriageCore.zoteroFindPdfAttachment(httpObsidian, {
      apiKey: zApiKey,
      libPrefix,
      key: zCtx.key,
    });
    if (!att) throw new Error("No PDF attachment found for this Zotero item.");
    const attKey = att.key || att.data?.key;
    const tag = this.settings.tag || "#ai-first-pass";
    const { keys, version } = await TriageCore.zoteroListTaggedChildKeys(httpObsidian, {
      apiKey: zApiKey,
      libPrefix,
      attKey,
      tag,
    });
    if (!keys.length) {
      new Notice(`No ${tag} annotations found on this PDF.`);
      return;
    }
    new ConfirmModal(
      this.app,
      "Clear [AI] First-Pass Highlights",
      `Delete ${keys.length} annotation(s) tagged ${tag} from this Zotero PDF? Manual highlights will remain untouched.`,
      `Delete ${keys.length} AI highlight(s)`,
      async () => {
        const deleted = await TriageCore.zoteroDeleteItems(httpObsidian, {
          apiKey: zApiKey,
          libPrefix,
          keys,
          version,
        });
        this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
        new Notice(`Cleared ${deleted} ${tag} highlight(s).`);
      }
    ).open();
  }

  // ── Summary Writers ───────────────────────────────────────────────────────

  resolveSummaryFolder(fallbackDir = "") {
    const configured = String(this.settings.summaryFolder || "").trim();
    if (configured) return normalizePath(configured);
    const zfFolder = this.app.plugins?.plugins?.zotflow?.settings?.sourceNoteFolder;
    if (zfFolder && String(zfFolder).trim()) return normalizePath(String(zfFolder).trim());
    return fallbackDir ? normalizePath(fallbackDir) : "";
  }

  async ensureFolder(folderPath) {
    if (!folderPath) return;
    const parts = normalizePath(folderPath).split("/").filter(Boolean);
    let cur = "";
    for (const part of parts) {
      cur = cur ? `${cur}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(cur)) {
        try {
          await this.app.vault.createFolder(cur);
        } catch (_) {
          /* already exists */
        }
      }
    }
  }

  async writeSummaryToDestination({ destination, activeNote, companionPath, sourceLink, cfg, buildBlock, openAfter = true, quiet = false }) {
    this.syncBodyCssVars();

    if (destination === "clipboard") {
      const block = buildBlock("");
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(block);
        if (!quiet) new Notice("Copied colored taxonomy summary to clipboard.");
      }
      return;
    }

    if (destination === "active" && activeNote instanceof TFile) {
      const block = buildBlock(activeNote.path);
      let replaced = false;
      await this.app.vault.process(activeNote, (content) => {
        const next = TriageCore.upsertSummaryBlock(content, block);
        if (next !== null) {
          replaced = true;
          return next;
        }
        return content;
      });
      if (!replaced) {
        const mdView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (mdView && mdView.file?.path === activeNote.path && mdView.editor) {
          const cur = mdView.editor.getCursor();
          mdView.editor.replaceRange("\n" + block + "\n", cur);
        } else {
          await this.app.vault.process(activeNote, (content) =>
            content ? `${content.replace(/\s+$/, "")}\n\n${block}\n` : `${block}\n`
          );
        }
      }
      if (!quiet) new Notice(`Saved colored taxonomy summary in ${activeNote.basename}.`);
      return;
    }

    // Companion note
    const normPath = normalizePath(companionPath);
    const parentDir = normPath.includes("/") ? normPath.slice(0, normPath.lastIndexOf("/")) : "";
    await this.ensureFolder(parentDir);

    const block = buildBlock(normPath);
    const existing = this.app.vault.getAbstractFileByPath(normPath);
    if (existing instanceof TFile) {
      await this.app.vault.process(existing, (content) => {
        const next = TriageCore.upsertSummaryBlock(content, block);
        if (next !== null) return next;
        return content ? `${content.replace(/\s+$/, "")}\n\n${block}\n` : `${block}\n`;
      });
      if (openAfter) await this.app.workspace.openLinkText(normPath, "", false);
      if (!quiet) new Notice(`Updated companion summary note: ${existing.basename}`);
      return;
    }

    const fm = [
      "---",
      `source-pdf: "${sourceLink.replace(/"/g, '\\"')}"`,
      `generated: ${new Date().toISOString().slice(0, 10)}`,
      `ai-provider: ${cfg.provider}`,
      `ai-model: ${cfg.model}`,
      "tags:",
      "  - ai-first-pass",
      "---",
      "",
      block,
      "",
    ].join("\n");
    const created = await this.app.vault.create(normPath, fm);
    if (openAfter) await this.app.workspace.openLinkText(created.path, "", false);
    if (!quiet) new Notice(`Created companion summary note: ${created.basename}`);
  }

  async emitVaultSummary({ pdfFile, activeNote, plan, taxonomy, cfg, destination, includeSlots, projectConnections = null, projectConnectionsList = null, visualLinks = null, openAfter = true, quiet = false }) {
    const companionPath = this.resolveVaultCompanionPath(pdfFile);

    await this.writeSummaryToDestination({
      destination,
      activeNote,
      companionPath,
      sourceLink: `[[${pdfFile.path}]]`,
      cfg,
      openAfter,
      quiet,
      buildBlock: (notePath) =>
        TriageCore.formatObsidianSummary(plan, taxonomy, {
          title: pdfFile.basename,
          provider: cfg.provider,
          model: cfg.model,
          includeSlots,
          projectConnections,
          projectConnectionsList,
          visualLinks,
          linkFor: (h) =>
            this.app.fileManager.generateMarkdownLink(
              pdfFile,
              notePath || "",
              `#page=${h.pageIndex + 1}`,
              `p. ${h.pageLabel}`
            ),
        }),
    });
  }

  async emitZoteroSummary({ zCtx, attKey, libPrefix, docTitle, activeNote, plan, taxonomy, cfg, destination, includeSlots, annKeyMap, withAnnLinks, projectConnections = null, projectConnectionsList = null, visualLinks = null }) {
    const folder = this.resolveSummaryFolder("");
    const baseName = TriageCore.sanitizeFileName(
      (this.settings.summaryNameTemplate || "{{basename}} AI Taxonomy Summary").replace(/\{\{basename\}\}/g, docTitle)
    );
    const companionPath = folder ? `${folder}/${baseName}.md` : `${baseName}.md`;
    const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";

    await this.writeSummaryToDestination({
      destination,
      activeNote,
      companionPath,
      sourceLink: `zotero://open-pdf/${zPrefix}/items/${attKey}`,
      cfg,
      buildBlock: () =>
        TriageCore.formatObsidianSummary(plan, taxonomy, {
          title: docTitle,
          provider: cfg.provider,
          model: cfg.model,
          includeSlots,
          projectConnections,
          projectConnectionsList,
          visualLinks,
          linkFor: (h) => {
            const annKey = withAnnLinks ? annKeyMap.get(h.id) : null;
            const url = annKey
              ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}&annotation=${annKey}`
              : `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}`;
            return `[p. ${h.pageLabel}](${url})`;
          },
        }),
    });
  }

  // ── Excalidraw Visual Books, Offline Mode, Zotero Linking & Protocol Handler ──

  resolveEffectiveVisualBookTheme(pref) {
    const p = String(pref || this.settings.visualBookTheme || "auto").toLowerCase();
    if (p === "dark" || p === "light") return p;
    try {
      if (typeof document !== "undefined" && document.body?.classList?.contains?.("theme-light")) {
        return "light";
      }
    } catch (_) {}
    return "dark";
  }

  extractMetadataFromNote(mdFile, fallbackTitle = "") {
    const cleanFallback = String(fallbackTitle || mdFile?.basename || "Untitled").replace(/\.pdf$/i, "").trim();
    const out = {
      title: cleanFallback,
      subtitle: "",
      citekey: "",
      year: "",
      author: "",
      citation: "",
      zoteroKey: "",
    };
    const yrFromName = /\b(19|20)\d{2}\b/.exec(cleanFallback);
    if (yrFromName) out.year = yrFromName[0];

    if (mdFile instanceof TFile) {
      if (/^@[A-Za-z0-9_:-]+$/.test(mdFile.basename)) {
        out.citekey = mdFile.basename.slice(1);
      }
      const fm = this.app.metadataCache?.getFileCache?.(mdFile)?.frontmatter;
      if (fm && typeof fm === "object") {
        if (fm.title) out.title = String(fm.title).trim();
        const ck = fm.citekey || fm["citation-key"] || fm["zotero-citekey"];
        if (ck) out.citekey = String(ck).replace(/^@/, "").trim();
        const yr = fm.year || fm.date;
        if (yr) {
          const ym = /\b(19|20)\d{2}\b/.exec(String(yr));
          if (ym) out.year = ym[0];
        }
        const rawAuth = fm.author || fm.authors || fm.creator;
        if (Array.isArray(rawAuth) && rawAuth.length) {
          out.author = String(rawAuth[0]).split(",")[0].trim();
        } else if (typeof rawAuth === "string" && rawAuth.trim()) {
          out.author = rawAuth.split(/[,;&]/)[0].trim();
        }
        if (fm.citation || fm.reference) {
          out.citation = String(fm.citation || fm.reference).trim();
        }
        const zk = fm["zotero-key"] || fm["item-key"] || fm["zotero_key"];
        if (zk && /^[A-Z0-9]{8}$/i.test(String(zk).trim())) {
          out.zoteroKey = String(zk).trim().toUpperCase();
        }
        const subParts = [];
        if (out.author) subParts.push(out.author);
        if (out.year) subParts.push(out.year);
        if (fm.journal || fm.publicationTitle) subParts.push(String(fm.journal || fm.publicationTitle).trim());
        if (subParts.length) out.subtitle = subParts.join(" · ");
      }
    }
    return out;
  }

  resolveVisualBookPath({ title = "Document", citekey = "", year = "", author = "" } = {}) {
    const folder = normalizePath(String(this.settings.visualBookFolder || "Visual Summaries").trim() || "Visual Summaries");
    const tpl = String(this.settings.visualBookFileTemplate || "VS — {{title}}").trim() || "VS — {{title}}";
    const cleanTitle = String(title || "Document").replace(/\.pdf$/i, "").trim().slice(0, 96);
    let stem = tpl
      .replace(/\{\{title\}\}/g, cleanTitle)
      .replace(/\{\{citekey\}\}/g, String(citekey || "").replace(/^@/, "").trim())
      .replace(/\{\{year\}\}/g, String(year || "").trim())
      .replace(/\{\{author\}\}/g, String(author || "").trim())
      .replace(/\(\s*\)/g, "")
      .replace(/\s{2,}/g, " ")
      .replace(/[-—–\s]+$/, "")
      .trim();
    stem = stem.replace(/\.excalidraw(?:\.md)?$/i, "");
    const safeStem = TriageCore.sanitizeFileName(stem || `VS — ${cleanTitle}`);
    const fullPath = folder ? normalizePath(`${folder}/${safeStem}.excalidraw.md`) : normalizePath(`${safeStem}.excalidraw.md`);
    return { fullPath, shortTitle: safeStem };
  }

  async runOptionalSynthesis({ cfg, title, plan, taxonomy, includeSlots, activeProfile = null, activeProfiles = null, quiet = false, isCancelled = null, onRetry = null }) {
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHl = (plan?.highlights || []).filter((h) => !includeSet || includeSet.has(String(h.slot)));
    if (!filteredHl.length) {
      return { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [], objectiveDiagnostics: [] };
    }

    const filteredTw = (plan?.takeaways || []).filter((t) => !includeSet || includeSet.has(String(t.slot)));
    if (!quiet) new Notice("Synthesizing conceptual overview & research objective connections…", 3500);
    try {
      const prompt = TriageCore.buildSynthesisPrompt({
        title,
        highlights: filteredHl,
        takeaways: filteredTw,
        taxonomy,
        activeProfile,
        activeProfiles,
      });
      const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian, { isCancelled, onRetry });
      const parsed = TriageCore.parseAndValidateSynthesis(raw, {
        highlights: filteredHl,
        taxonomy,
        activeProfile,
        activeProfiles,
      });
      const emptyObjs = (parsed.objectiveDiagnostics || []).filter((d) => d.kept === 0);
      if (!quiet && emptyObjs.length) {
        new Notice(
          `Research Objective(s) with 0 grounded connections: ${emptyObjs.map((d) => d.projectTitle).join(", ")}. Tip: attach a reference note or distill a Framework Brief in Settings.`,
          6000
        );
      }
      return parsed;
    } catch (e) {
      if (isCancelled && isCancelled()) throw e;
      console.warn("[Taxonomy PDF Triage] Synthesis pass skipped:", e);
      if (!quiet) new Notice(`Conceptual synthesis skipped: ${e.message || e}`, 5000);
      return { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [], objectiveDiagnostics: [] };
    }
  }

  async writeVisualBookSafely(targetPath, markdown, { nonInteractive = false } = {}) {
    const normPath = normalizePath(targetPath);
    const parentDir = normPath.includes("/") ? normPath.slice(0, normPath.lastIndexOf("/")) : "";
    await this.ensureFolder(parentDir);

    const existing = this.app.vault.getAbstractFileByPath(normPath);
    if (existing instanceof TFile) {
      const curContent = await this.app.vault.read(existing);
      const guard = VisualBookCore.isUntouchedAutoGenerated(curContent);
      if (guard.untouched) {
        await this.app.vault.modify(existing, markdown);
        return { file: existing, status: "updated" };
      }

      const choice = nonInteractive
        ? "copy"
        : await new Promise((resolve) => {
            new VisualBookConflictModal(this.app, normPath, resolve).open();
          });
      if (choice === "cancel") {
        return { file: null, status: "cancelled" };
      }
      if (choice === "overwrite") {
        await this.app.vault.modify(existing, markdown);
        return { file: existing, status: "overwritten" };
      }

      // Save as new versioned copy: Name (2).excalidraw.md, (3), ...
      const baseNoExt = normPath.replace(/\.excalidraw\.md$/i, "");
      let n = 2;
      let nextPath = `${baseNoExt} (${n}).excalidraw.md`;
      while (this.app.vault.getAbstractFileByPath(nextPath) && n < 99) {
        n++;
        nextPath = `${baseNoExt} (${n}).excalidraw.md`;
      }
      const createdCopy = await this.app.vault.create(nextPath, markdown);
      return { file: createdCopy, status: "created-copy" };
    }

    const created = await this.app.vault.create(normPath, markdown);
    return { file: created, status: "created" };
  }

  async writeVisualBookPdfSafely(targetPdfPath, pdfBytes) {
    const normPath = normalizePath(targetPdfPath);
    const parentDir = normPath.includes("/") ? normPath.slice(0, normPath.lastIndexOf("/")) : "";
    await this.ensureFolder(parentDir);

    const buf =
      pdfBytes instanceof Uint8Array
        ? pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength)
        : pdfBytes;
    const existing = this.app.vault.getAbstractFileByPath(normPath);
    if (existing instanceof TFile) {
      await this.app.vault.modifyBinary(existing, buf);
      return { file: existing, status: "updated" };
    }
    const created = await this.app.vault.createBinary(normPath, buf);
    return { file: created, status: "created" };
  }

  buildVisualOutputLinks({ excalidrawFile = null, pdfFile = null } = {}) {
    const links = [];
    if (excalidrawFile instanceof TFile) {
      const targetNoMd = excalidrawFile.path.replace(/\.md$/i, "");
      links.push({
        label: "Excalidraw Visual Book",
        markdownLink: `🎨 [[${targetNoMd}|Excalidraw Visual Book]]`,
      });
    }
    if (pdfFile instanceof TFile) {
      links.push({
        label: "PDF Visual Book",
        markdownLink: `📄 [[${pdfFile.path}|PDF Visual Book]]`,
      });
    }
    return links;
  }

  async upsertVisualBookBannerInNote(noteFile, filesOrSingle) {
    if (!this.settings.visualBookInsertLinkInNote || !(noteFile instanceof TFile)) {
      return;
    }
    let excalidrawFile = null;
    let pdfFile = null;
    if (filesOrSingle instanceof TFile) {
      if (filesOrSingle.path.toLowerCase().endsWith(".pdf")) pdfFile = filesOrSingle;
      else excalidrawFile = filesOrSingle;
    } else if (filesOrSingle && typeof filesOrSingle === "object") {
      excalidrawFile = filesOrSingle.excalidrawFile instanceof TFile ? filesOrSingle.excalidrawFile : null;
      pdfFile = filesOrSingle.pdfFile instanceof TFile ? filesOrSingle.pdfFile : null;
    }
    const parts = [];
    if (excalidrawFile) {
      const targetNoMd = excalidrawFile.path.replace(/\.md$/i, "");
      parts.push(`🎨 [[${targetNoMd}|Visual Book (Excalidraw): ${excalidrawFile.basename.replace(/\.excalidraw$/i, "")}]]`);
    }
    if (pdfFile) {
      parts.push(`📄 [[${pdfFile.path}|Visual Book (PDF): ${pdfFile.basename}]]`);
    }
    if (!parts.length) return;
    await this.app.vault.process(noteFile, (content) =>
      TriageCore.upsertVisualBookLinkBanner(content, parts.join("  ·  "))
    );
  }

  async resolveZoteroParentKey(zCtx, { apiKey = "", libPrefix = "", cachedParentKey = "" } = {}) {
    if (cachedParentKey && /^[A-Z0-9]{8}$/i.test(cachedParentKey)) {
      return String(cachedParentKey).toUpperCase();
    }
    if (!zCtx || !zCtx.key) return "";
    if (zCtx.parentKey && /^[A-Z0-9]{8}$/i.test(zCtx.parentKey)) {
      return String(zCtx.parentKey).toUpperCase();
    }
    if (!zCtx.attachmentOnly) {
      return String(zCtx.key).toUpperCase();
    }
    // zCtx.key is an attachment key — resolve parentItem via Web API if available
    if (apiKey && libPrefix) {
      try {
        const item = await TriageCore.zoteroGetItem(httpObsidian, {
          apiKey,
          libPrefix,
          key: zCtx.key,
        });
        const p = item?.data?.parentItem || item?.parentItem;
        if (p && /^[A-Z0-9]{8}$/i.test(String(p))) return String(p).toUpperCase();
      } catch (_) {}
    }
    return "";
  }

  async attachVisualBookToZotero({ zCtx, vbFile, shortTitle, libPrefixOverride = "" }) {
    if (!this.settings.zoteroEnabled || !this.settings.visualBookAutoAttachZotero) {
      return null;
    }
    const zApiKey = this.getZoteroApiKey();
    if (!zApiKey || !zCtx || !vbFile) return null;

    let libPrefix = libPrefixOverride;
    if (!libPrefix) {
      const keyInfo = await TriageCore.zoteroGetKeyInfo(httpObsidian, zApiKey);
      libPrefix = TriageCore.libPrefixFor(zCtx.libraryID, String(keyInfo?.userID || ""));
    }
    const parentKey = await this.resolveZoteroParentKey(zCtx, { apiKey: zApiKey, libPrefix });
    if (!parentKey) return null;

    const vaultName = this.app.vault.getName?.() || "";
    const deepUrl = `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(vbFile.path)}`;
    const tag = String(this.settings.visualBookZoteroTag || "🎨 Visual Book").trim() || "🎨 Visual Book";
    const res = await TriageCore.zoteroUpsertVisualBookAttachment(httpObsidian, {
      apiKey: zApiKey,
      libPrefix,
      parentKey,
      title: shortTitle,
      url: deepUrl,
      tag,
    });
    this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
    return Object.assign({ parentKey }, res);
  }

  async openVisualBookFile(vbFile) {
    if (!(vbFile instanceof TFile)) return;
    if (this.settings.openVisualBookAfterGenerate !== false) {
      try {
        const leaf = this.app.workspace.getLeaf?.("split") || this.app.workspace.getLeaf?.("tab");
        if (leaf && typeof leaf.openFile === "function") {
          await leaf.openFile(vbFile);
        } else {
          await this.app.workspace.openLinkText(vbFile.path, "", true);
        }
      } catch (_) {
        await this.app.workspace.openLinkText(vbFile.path, "", true);
      }
    }
  }

  async generateAndSaveVisualBook({
    vbInput,
    layout,
    theme,
    sourceNote = null,
    zCtx = null,
    libPrefixOverride = "",
    titleMeta = {},
    generateExcalidraw = true,
    generatePdf = false,
    openAfter = true,
    quiet = false,
    nonInteractive = false,
  }) {
    if (!generateExcalidraw && !generatePdf) {
      return { excalidrawFile: null, pdfFile: null, visualLinks: [] };
    }
    const effTheme = this.resolveEffectiveVisualBookTheme(theme);
    const effLayout = layout || this.settings.visualBookLayout || "bento";

    const { fullPath, shortTitle } = this.resolveVisualBookPath({
      title: titleMeta.title || vbInput.title,
      citekey: titleMeta.citekey || vbInput.citekey,
      year: titleMeta.year,
      author: titleMeta.author,
    });

    let excalidrawFile = null;
    if (generateExcalidraw) {
      const rendered = VisualBookCore.renderVisualBookFile(vbInput, {
        layout: effLayout,
        theme: effTheme,
      });
      const writeRes = await this.writeVisualBookSafely(fullPath, rendered.markdown, { nonInteractive });
      if (writeRes.file) {
        excalidrawFile = writeRes.file;
      } else if (!generatePdf) {
        if (!quiet) new Notice("Visual Book generation cancelled.");
        return { excalidrawFile: null, pdfFile: null, visualLinks: [] };
      }
    }

    let pdfFile = null;
    if (generatePdf) {
      const pdfTargetPath = excalidrawFile
        ? excalidrawFile.path.replace(/\.excalidraw\.md$/i, ".pdf")
        : fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
      const pdfRes = VisualBookCore.renderVisualBookPDF(vbInput, {
        layout: effLayout,
        theme: effTheme,
        obsidianVaultName: this.app.vault.getName?.() || "",
      });
      const pdfWrite = await this.writeVisualBookPdfSafely(pdfTargetPath, pdfRes.bytes);
      pdfFile = pdfWrite.file;
    }

    const visualLinks = this.buildVisualOutputLinks({ excalidrawFile, pdfFile });

    if (sourceNote instanceof TFile && (excalidrawFile || pdfFile)) {
      try {
        await this.upsertVisualBookBannerInNote(sourceNote, { excalidrawFile, pdfFile });
      } catch (e) {
        console.warn("[Taxonomy PDF Triage] Could not insert Visual Book banner:", e);
      }
    }

    const primaryFileForZotero = excalidrawFile || pdfFile;
    let zRes = null;
    if (primaryFileForZotero && zCtx && this.settings.zoteroEnabled && this.settings.visualBookAutoAttachZotero) {
      try {
        zRes = await this.attachVisualBookToZotero({
          zCtx,
          vbFile: primaryFileForZotero,
          shortTitle: primaryFileForZotero.basename.replace(/\.excalidraw$/i, "") || shortTitle,
          libPrefixOverride,
        });
      } catch (e) {
        console.warn("[Taxonomy PDF Triage] Zotero Visual Book link failed:", e);
        if (!quiet) new Notice(`Visual Book saved, but Zotero linking failed: ${e.message}`, 5000);
      }
    }

    const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
    if (openAfter) {
      if (excalidrawFile && hasExcalidraw) {
        await this.openVisualBookFile(excalidrawFile);
      } else if (pdfFile) {
        await this.openVisualBookFile(pdfFile);
      } else if (excalidrawFile) {
        await this.openVisualBookFile(excalidrawFile);
      }
    }

    if (!quiet) {
      const savedLabels = [];
      if (excalidrawFile) savedLabels.push(excalidrawFile.path);
      if (pdfFile) savedLabels.push(pdfFile.path);
      const baseMsg = zRes
        ? `Created Visual Book (${savedLabels.join(" + ")}) and linked it to Zotero item ${zRes.parentKey}.`
        : `Saved Visual Book: ${savedLabels.join(" + ")}`;
      if (excalidrawFile && !hasExcalidraw && !pdfFile) {
        new Notice(`${baseMsg} (Install Excalidraw to edit the canvas, or enable PDF export for native viewing.)`, 6000);
      } else {
        new Notice(baseMsg, 4500);
      }
    }
    return { excalidrawFile, pdfFile, visualLinks };
  }

  // ── Offline / Zero-AI Annotation Readers & Visual Book Builder ────────────

  async readZotFlowAnnotationsFromIndexedDB(zCtx) {
    if (typeof indexedDB === "undefined" || !zCtx || !zCtx.key) return [];
    try {
      if (typeof indexedDB.databases === "function") {
        const dbs = await indexedDB.databases();
        if (!Array.isArray(dbs) || !dbs.some((d) => d && d.name === "zotflow-dev")) return [];
      }
    } catch (_) {
      return [];
    }

    return await new Promise((resolve) => {
      let req;
      try {
        req = indexedDB.open("zotflow-dev");
      } catch (_) {
        resolve([]);
        return;
      }
      req.onupgradeneeded = (ev) => {
        try { ev.target.transaction.abort(); } catch (_) {}
      };
      req.onerror = () => resolve([]);
      req.onsuccess = () => {
        const db = req.result;
        const done = (val) => {
          try { db.close(); } catch (_) {}
          resolve(val);
        };
        try {
          if (!db.objectStoreNames.contains("items")) {
            done([]);
            return;
          }
          const storeNames = ["items"];
          if (db.objectStoreNames.contains("libraries")) storeNames.push("libraries");
          const tx = db.transaction(storeNames, "readonly");
          const store = tx.objectStore("items");
          const libsStore = storeNames.includes("libraries") ? tx.objectStore("libraries") : null;
          const toPromise = (r) =>
            new Promise((res) => {
              r.onsuccess = () => res(r.result || []);
              r.onerror = () => res([]);
            });

          (async () => {
            const candidateLibs = [];
            const addCand = (v) => {
              const n = Number(v);
              if (Number.isFinite(n) && n > 1 && !candidateLibs.includes(n)) candidateLibs.push(n);
            };
            addCand(zCtx.libraryID);
            addCand(this.getDefaultZoteroLibraryId());
            if (libsStore) {
              const allLibs = await toPromise(libsStore.getAll());
              for (const l of allLibs) addCand(l && (l.id ?? l.libraryID));
            }
            if (!candidateLibs.length) {
              done([]);
              return;
            }
            const getChildren = async (libNum, pKey, itemType) => {
              try {
                if (store.indexNames.contains("[libraryID+parentItem+itemType+trashed]")) {
                  return await toPromise(
                    store.index("[libraryID+parentItem+itemType+trashed]").getAll([libNum, pKey, itemType, 0])
                  );
                }
              } catch (_) {}
              const all = await toPromise(store.getAll());
              return all.filter(
                (x) => x && Number(x.libraryID) === libNum && x.parentItem === pKey && x.itemType === itemType && !x.trashed
              );
            };

            for (const libNum of candidateLibs) {
              let rawAnns = [];
              if (zCtx.attachmentOnly) {
                rawAnns = await getChildren(libNum, zCtx.key, "annotation");
              } else {
                let atts = await getChildren(libNum, zCtx.key, "attachment");
                const pdfAtts = atts.filter((a) => {
                  const ct = String(a.raw?.data?.contentType || "").toLowerCase();
                  const fn = String(a.raw?.data?.filename || a.raw?.data?.title || "");
                  return ct === "application/pdf" || /\.pdf$/i.test(fn);
                });
                for (const att of pdfAtts) {
                  rawAnns.push(...(await getChildren(libNum, att.key, "annotation")));
                }
                if (!rawAnns.length) {
                  rawAnns = await getChildren(libNum, zCtx.key, "annotation");
                }
              }
              if (rawAnns.length) {
                done(rawAnns);
                return;
              }
            }
            done([]);
          })().catch(() => done([]));
        } catch (_) {
          done([]);
        }
      };
    });
  }

  async readZoteroLocalApiAnnotations(zCtx) {
    if (!zCtx || !zCtx.key) return [];
    const base =
      zCtx.libraryID && zCtx.libraryID !== "1" && zCtx.libraryID !== this.getDefaultZoteroLibraryId()
        ? `http://localhost:23119/api/groups/${encodeURIComponent(zCtx.libraryID)}`
        : "http://localhost:23119/api/users/0";
    const getJson = async (url) => {
      try {
        const res = await httpObsidian({ url, method: "GET" });
        return res.status >= 200 && res.status < 300 ? res.json : null;
      } catch (_) {
        return null;
      }
    };
    if (zCtx.attachmentOnly) {
      const anns = await getJson(`${base}/items/${encodeURIComponent(zCtx.key)}/children?itemType=annotation&limit=100`);
      return Array.isArray(anns) ? anns : [];
    }
    const atts = await getJson(`${base}/items/${encodeURIComponent(zCtx.key)}/children?itemType=attachment&limit=50`);
    const pdfs = Array.isArray(atts)
      ? atts.filter((a) => {
          const ct = String(a?.data?.contentType || "").toLowerCase();
          const fn = String(a?.data?.filename || a?.data?.title || "");
          return ct === "application/pdf" || /\.pdf$/i.test(fn);
        })
      : [];
    const out = [];
    for (const att of pdfs) {
      if (!att?.key) continue;
      const anns = await getJson(`${base}/items/${encodeURIComponent(att.key)}/children?itemType=annotation&limit=100`);
      if (Array.isArray(anns)) out.push(...anns);
    }
    if (!out.length) {
      const direct = await getJson(`${base}/items/${encodeURIComponent(zCtx.key)}/children?itemType=annotation&limit=100`);
      if (Array.isArray(direct)) out.push(...direct);
    }
    return out;
  }

  convertZoteroAnnotationsToGroups(rawAnns, taxonomy, { libraryID = "", isLocalApi = false, zLibPath = "library" } = {}) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const sorted = (rawAnns || [])
      .filter((rec) => rec && !rec.trashed)
      .slice()
      .sort((a, b) => {
        const da = a.raw?.data || a.data || a;
        const db = b.raw?.data || b.data || b;
        return String(da.annotationSortIndex || "").localeCompare(String(db.annotationSortIndex || ""));
      });

    const groupsMap = new Map();
    for (const rec of sorted) {
      const d = rec.raw?.data || rec.data || rec;
      const text = String(d.annotationText || "").replace(/\s+/g, " ").trim();
      const comment = String(d.annotationComment || "").replace(/\s+/g, " ").trim();
      const finalText = text || comment;
      if (!finalText) continue;
      const reason = text ? comment : "";

      let pageIndex = 0;
      try {
        const pos = typeof d.annotationPosition === "string" ? JSON.parse(d.annotationPosition) : d.annotationPosition;
        if (pos && Number.isInteger(pos.pageIndex) && pos.pageIndex >= 0) pageIndex = pos.pageIndex;
      } catch (_) {}
      const pageLabel = String(d.annotationPageLabel || "").trim() || String(pageIndex + 1);
      const hex = VisualBookCore.parseColorHexLoose(d.annotationColor || "") || "#64748B";
      const slot = VisualBookCore.matchHexToActiveSlot(hex, "", slots) || {
        num: "custom",
        hex,
        name: hex,
        label: "Manual Highlight",
        emoji: "🎨",
      };

      const annKey = rec.key || d.key || "";
      const attKey = rec.parentItem || d.parentItem || "";
      const libNum = rec.libraryID || libraryID;
      let linkUrl = "";
      if (!isLocalApi && libNum && annKey) {
        linkUrl = `obsidian://zotflow?type=open-annotation&libraryID=${encodeURIComponent(String(libNum))}&key=${encodeURIComponent(String(annKey))}`;
      } else if (attKey) {
        linkUrl = annKey
          ? `zotero://open-pdf/${zLibPath}/items/${attKey}?page=${pageIndex + 1}&annotation=${annKey}`
          : `zotero://open-pdf/${zLibPath}/items/${attKey}?page=${pageIndex + 1}`;
      }

      const gKey = String(slot.num || slot.hex);
      if (!groupsMap.has(gKey)) {
        groupsMap.set(gKey, {
          slot: { num: slot.num, hex: slot.hex, name: slot.name, label: slot.label, emoji: slot.emoji },
          takeaways: [],
          quotes: [],
        });
      }
      groupsMap.get(gKey).quotes.push({ text: finalText, reason, pageLabel, linkUrl });
    }

    const order = slots.map((s) => String(s.num));
    return [...groupsMap.values()].sort((a, b) => {
      const ia = order.indexOf(String(a.slot.num));
      const ib = order.indexOf(String(b.slot.num));
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return String(a.slot.name).localeCompare(String(b.slot.name));
    });
  }

  async buildOfflineVisualBook({ zCtx = null, preferredNote = null } = {}) {
    const taxonomy = this.resolveActiveTaxonomy();
    const activeNote = this.getActiveMarkdownFile(preferredNote);
    const resolvedZCtx = zCtx || this.resolveZoteroContext();

    let noteGroups = [];
    if (activeNote instanceof TFile && !zCtx) {
      const content = await this.app.vault.cachedRead(activeNote);
      noteGroups = VisualBookCore.extractMarkdownHighlightsForOfflineBook(content, taxonomy, {
        fallbackLinkUrl: `[[${activeNote.path}]]`,
      });
    }

    let zGroups = [];
    let sourceLabel = "";
    if (resolvedZCtx) {
      const zfAnns = await this.readZotFlowAnnotationsFromIndexedDB(resolvedZCtx);
      if (zfAnns.length) {
        zGroups = this.convertZoteroAnnotationsToGroups(zfAnns, taxonomy, {
          libraryID: resolvedZCtx.libraryID || this.getDefaultZoteroLibraryId(),
          isLocalApi: false,
        });
        sourceLabel = "ZotFlow PDF Annotations";
      } else {
        const localAnns = await this.readZoteroLocalApiAnnotations(resolvedZCtx);
        if (localAnns.length) {
          zGroups = this.convertZoteroAnnotationsToGroups(localAnns, taxonomy, {
            isLocalApi: true,
          });
          sourceLabel = "Zotero Local API Annotations";
        }
      }
    }

    const groups = noteGroups.length ? noteGroups : zGroups;
    if (noteGroups.length && zGroups.length) {
      sourceLabel = "Active Note Highlights";
    } else if (noteGroups.length) {
      sourceLabel = "Active Note Highlights";
    }

    if (!groups.length) {
      new Notice(
        "No existing color-coded highlights found in the active note, ZotFlow cache, or Zotero Local API."
      );
      return;
    }

    const noteMeta = this.extractMetadataFromNote(activeNote, resolvedZCtx?.title || activeNote?.basename || "Document");
    const totalQuotes = groups.reduce((acc, g) => acc + g.quotes.length, 0);
    const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);

    new OfflineVisualBookModal(this.app, {
      title: noteMeta.title,
      groups,
      sourceSummary: sourceLabel,
      defaultLayout: this.settings.visualBookLayout,
      defaultTheme: this.settings.visualBookTheme,
      defaultExportExcalidraw: hasExcalidraw,
      defaultExportPdf: !hasExcalidraw ? true : !!this.settings.visualBookAlsoExportPdf,
      hasExcalidraw,
      onConfirm: async ({ layout, theme, exportExcalidraw, exportPdf }) => {
        this.settings.visualBookLayout = layout;
        this.settings.visualBookTheme = theme;
        this.settings.visualBookAlsoExportPdf = !!exportPdf;
        await this.saveSettings();

        const linkedPdf = activeNote ? this.findLinkedPdfInMarkdown(activeNote) : null;
        const vbInput = {
          title: noteMeta.title,
          subtitle: noteMeta.subtitle,
          citekey: noteMeta.citekey,
          citation: noteMeta.citation,
          sourceNotePath: activeNote ? activeNote.path : "",
          pdfPath: linkedPdf ? linkedPdf.path : "",
          zoteroParentKey: noteMeta.zoteroKey || (resolvedZCtx && !resolvedZCtx.attachmentOnly ? resolvedZCtx.key : ""),
          zoteroLibPath: "library",
          thesis: "",
          modelLabel: "",
          dateISO: new Date().toISOString().slice(0, 10),
          stats: { verified: totalQuotes, skipped: 0, pagesScanned: 0, mode: "offline" },
          groups,
        };
        await this.generateAndSaveVisualBook({
          vbInput,
          layout,
          theme,
          sourceNote: activeNote,
          zCtx: resolvedZCtx,
          titleMeta: noteMeta,
          generateExcalidraw: !!exportExcalidraw,
          generatePdf: !!exportPdf,
        });
      },
    }).open();
  }

  /**
   * Public Layer 1 handoff API called by obsidian-taxonomy-notetaker (1.4.0+)
   * from TaxonomyDigestModal to export filtered Digest passages as an Excalidraw
   * and/or Shareable PDF Visual Book with full topology, theme & Zotero link support.
   */
  async generateVisualBookFromDigest({
    title = "",
    groups = [],
    sourceNote = null,
    zCtx = null,
    citekey = "",
    subtitle = "",
    citation = "",
    pdfPath = "",
  } = {}) {
    const cleanGroups = (Array.isArray(groups) ? groups : []).filter(
      (g) => g && g.slot && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    if (!cleanGroups.length) {
      new Notice("No coded passages available to build a Visual Book.");
      return null;
    }

    const activeNote = sourceNote instanceof TFile ? sourceNote : this.getActiveMarkdownFile(null);
    const resolvedZCtx = zCtx || (activeNote ? this.resolveZoteroContext() : null);
    const noteMeta = this.extractMetadataFromNote(activeNote, title || resolvedZCtx?.title || activeNote?.basename || "Digest Visual Book");
    const finalMeta = Object.assign({}, noteMeta, {
      title: String(title || "").trim() || noteMeta.title,
      citekey: String(citekey || "").replace(/^@/, "").trim() || noteMeta.citekey,
      subtitle: String(subtitle || "").trim() || noteMeta.subtitle,
      citation: String(citation || "").trim() || noteMeta.citation,
    });
    const totalQuotes = cleanGroups.reduce((acc, g) => acc + (g.quotes?.length || 0), 0);
    const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);

    return await new Promise((resolve) => {
      let handled = false;
      const modal = new OfflineVisualBookModal(this.app, {
        title: finalMeta.title,
        groups: cleanGroups,
        sourceSummary: "Taxonomy Digest (Layer 1)",
        defaultLayout: this.settings.visualBookLayout,
        defaultTheme: this.settings.visualBookTheme,
        defaultExportExcalidraw: hasExcalidraw,
        defaultExportPdf: !hasExcalidraw ? true : !!this.settings.visualBookAlsoExportPdf,
        hasExcalidraw,
        onConfirm: async ({ layout, theme, exportExcalidraw, exportPdf }) => {
          handled = true;
          this.settings.visualBookLayout = layout;
          this.settings.visualBookTheme = theme;
          this.settings.visualBookAlsoExportPdf = !!exportPdf;
          await this.saveSettings();

          const linkedPdf = pdfPath || (activeNote ? this.findLinkedPdfInMarkdown(activeNote)?.path || "" : "");
          const vbInput = {
            title: finalMeta.title,
            subtitle: finalMeta.subtitle,
            citekey: finalMeta.citekey,
            citation: finalMeta.citation,
            sourceNotePath: activeNote ? activeNote.path : "",
            pdfPath: linkedPdf,
            zoteroParentKey: finalMeta.zoteroKey || (resolvedZCtx && !resolvedZCtx.attachmentOnly ? resolvedZCtx.key : ""),
            zoteroLibPath: "library",
            thesis: "",
            modelLabel: "",
            dateISO: new Date().toISOString().slice(0, 10),
            stats: { verified: totalQuotes, skipped: 0, pagesScanned: 0, mode: "offline" },
            groups: cleanGroups,
          };
          const res = await this.generateAndSaveVisualBook({
            vbInput,
            layout,
            theme,
            sourceNote: activeNote,
            zCtx: resolvedZCtx,
            titleMeta: finalMeta,
            generateExcalidraw: !!exportExcalidraw,
            generatePdf: !!exportPdf,
          });
          resolve(res);
        },
      });
      const origClose = modal.onClose.bind(modal);
      modal.onClose = () => {
        origClose();
        if (!handled) resolve(null);
      };
      modal.open();
    });
  }

  findExistingVisualBookByZoteroKey(zoteroKey) {
    const target = String(zoteroKey || "").trim().toUpperCase();
    if (!target) return null;
    const files = this.app.vault.getFiles ? this.app.vault.getFiles() : [];
    for (const f of files) {
      if (!f || !String(f.path || "").toLowerCase().endsWith(".excalidraw.md")) continue;
      const fm = this.app.metadataCache?.getFileCache?.(f)?.frontmatter;
      const zk = fm && String(fm.zotero_key || fm["zotero-key"] || "").trim().toUpperCase();
      if (zk && zk === target) return f;
    }
    return null;
  }

  async handleProtocolAction(params) {
    const p = params && typeof params === "object" ? params : {};
    const action = String(p.action || "").trim().toLowerCase();
    if (action !== "visual-book") {
      new Notice(`Taxonomy PDF Triage: unsupported URI action "${action || "(none)"}".`);
      return;
    }
    const rawKey = String(p.key || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(rawKey)) {
      new Notice("Taxonomy PDF Triage: valid Zotero item key is required.");
      return;
    }
    const openExisting = String(p.openExisting || "").trim().toLowerCase();
    if (openExisting === "1" || openExisting === "true") {
      const existing = this.findExistingVisualBookByZoteroKey(rawKey);
      if (existing) {
        await this.openVisualBookFile(existing);
        new Notice(`🎨 Opened Visual Book: ${existing.basename}`);
        return;
      }
    }

    const libID = String(p.libraryID || "").trim();
    const mode = String(p.mode || "ai").trim().toLowerCase();
    const zCtx = this.buildZoteroContextFromKey(rawKey, libID, null, false, rawKey);
    if (mode === "offline") {
      await this.buildOfflineVisualBook({ zCtx });
    } else {
      await this.analyzeZoteroPdf(zCtx, { forceVisualBook: true });
    }
  }
}

module.exports = TaxonomyPdfTriagePlugin;
