/* Taxonomy Triage for Obsidian (MIT)
 *
 * Optional AI first pass that proposes taxonomy-colored highlights for PDFs,
 * keeps only quotes verified verbatim against the PDF text layer, builds
 * colored visual summary callout cards, and generates native Excalidraw
 * Visual Books (.excalidraw.md). Pure Web + Obsidian APIs (Desktop & Mobile).
 */
/* global TriageCore, VisualBookCore, CommandCenterCore, createCommandCenterViewClass, createResearchRadarViewClass */
"use strict";

const {
  Plugin,
  ItemView = class {},
  Notice,
  Modal,
  Menu = null,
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

const VIEW_TYPE_COMMAND_CENTER = "taxonomy-command-center";
const VIEW_TYPE_RESEARCH_RADAR = "taxonomy-research-radar";

const SECRET_IDS = {
  gemini: "taxonomy-pdf-triage-gemini",
  anthropic: "taxonomy-pdf-triage-anthropic",
  openai: "taxonomy-pdf-triage-openai",
  frontier: "taxonomy-pdf-triage-frontier",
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
  visualBookLayout: "bento", // "bento" | "radial" | "flow" | "slides"
  visualBookTheme: "auto",   // "auto" | "dark" | "light"
  visualBookExportMarpMd: true,
  visualBookGenerateDiagram: true,
  visualBookAutoAttachZotero: true,
  visualBookZoteroTag: "🎨 Visual Book",
  visualBookInsertLinkInNote: true,
  openVisualBookAfterGenerate: true,
  visualBookIncludeTaxonomyKey: false,
  visualBookIncludeObjectiveBrief: false,
  // Summary Documentation & Batch Reports (v1.6.0)
  noteIncludeTaxonomyKey: "off",      // "off" | "top" | "bottom"
  noteIncludeObjectiveBrief: "off",   // "off" | "top" | "bottom"
  objectivesFolder: "_Research_Objectives",
  triageReportsFolder: "_Triage_Reports",
  // v1.16.0 Team & IRR: coder identity for multi-coder bundles & #coder-<id> notes
  coderId: "",
  irrAdjudications: {},
  // v1.17.0 8-Chart Analytics Gallery, Tab 7 NotebookLM Studio & Handyman's Workbench
  activeAnalyticsChartId: "coding_balance",
  analyticsVelocityBucket: "auto",
  notebooklmLedgers: [],
  activeNotebooklmLedgerId: "",
  showHandymanMottos: true,
  handymanMottoIndex: 0,
  saveBatchReportMd: true,
  exportLiteratureMatrix: true,
  hydrateFrontmatter: true,
  enableReadingTiers: true,
  exportAdvisorBriefHtml: false,
  exportDefenseQADeck: false,
  exportRefiQdaBridge: false,
  // User-defined Research Objectives / Project Lenses (opt-in, empty by default)
  researchProfiles: [],
  activeResearchProfileId: "",
  // v1.13.0 Researcher Suite Command Center (Study Packs, Snapshots, Named Palettes)
  savedPacks: [],
  workspaceSnapshots: [],
  savedPalettes: [],
  activeStudyPackId: "",
  // v1.15.0 Dual-Tier Frontier Reasoning Model & Run Provenance Ledger
  frontierEnabled: false,
  frontierProvider: "gemini",
  frontierModel: "",
  frontierApiKey: "",
  frontierBaseUrl: "",
  defaultHighCognitionTier: "bulk", // "bulk" | "frontier"
  runLedger: {},
  // Markdown AI Semantic Highlighting ("Zing" + Batch .md Triage)
  mdHighlightStyle: "layered", // "layered" | "highlight" | "text" | "underline"
  mdHighlightDensity: "balanced", // "sparse" | "balanced" | "thorough"
  mdLayeredMode: "same-color", // "same-color" | "cross-code"
  mdIncludeTooltips: true,
  mdPermitLayering: false,
  lastBatchCheckpoint: null,
  migratedV130: false,
  // v1.10.0 Creative Craft, Atelier Collector Themes, Milestones & Studio Focus Chime
  atelierUnlocked: false,
  showAtelierThemes: true,
  totalTriagedCount: 0,
  shownMilestones: [],
  enableMilestoneShimmer: true,
  focusChimeEnabled: false,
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

function setObsTip(el, text, pos = "top") {
  if (!el || typeof el.setAttribute !== "function") return;
  el.removeAttribute?.("title");
  const clean = String(text || "").trim();
  if (clean) {
    el.setAttribute("aria-label", clean);
    el.setAttribute("data-tooltip-position", pos);
  } else {
    el.removeAttribute?.("aria-label");
    el.removeAttribute?.("data-tooltip-position");
  }
}

function synthesizeStudioFocusChime() {
  try {
    const g = typeof window !== "undefined" ? window : globalThis;
    const Ctx = g && (g.AudioContext || g.webkitAudioContext);
    if (typeof Ctx !== "function") return false;
    const ctx = new Ctx();
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const playRhodesDyad = (freqs, startOffset, durationSec, peakGain) => {
      const t0 = now + startOffset;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, t0);
      master.gain.linearRampToValueAtTime(peakGain, t0 + 0.018);
      master.gain.exponentialRampToValueAtTime(0.0008, t0 + durationSec);
      master.connect(ctx.destination);
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t0);
        const bodyGain = ctx.createGain();
        bodyGain.gain.setValueAtTime(0.5, t0);
        osc.connect(bodyGain);
        bodyGain.connect(master);
        osc.start(t0);
        osc.stop(t0 + durationSec + 0.04);

        // Subtle Rhodes bell tine harmonic (rapid 90ms decay)
        const tine = ctx.createOscillator();
        tine.type = "triangle";
        tine.frequency.setValueAtTime(f * 3, t0);
        const tineGain = ctx.createGain();
        tineGain.gain.setValueAtTime(0.045, t0);
        tineGain.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.095);
        tine.connect(tineGain);
        tineGain.connect(master);
        tine.start(t0);
        tine.stop(t0 + 0.12);
      }
    };
    // Warm 2-note pentatonic cadence: C5+G5 -> E5+A5
    playRhodesDyad([523.25, 783.99], 0.0, 1.05, 0.11);
    playRhodesDyad([659.25, 880.0], 0.21, 1.35, 0.12);
    if (typeof setTimeout === "function") {
      setTimeout(() => {
        try {
          if (typeof ctx.close === "function") ctx.close();
        } catch (_) {}
      }, 1800);
    }
    return true;
  } catch (_) {
    return false;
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

class MultiSelectContextSourceModal extends Modal {
  constructor(
    app,
    {
      title = "Select Context Sources",
      objectiveName = "",
      placeholder = "Type to search…",
      subtitleText = "",
      attachedBadgeText = "✓ Attached",
      attachedCountLabel = "attached",
      emptyText = "No matching sources found. Try a shorter keyword or author surname.",
      hintText = "Drag bottom-right corner of list to expand · Double-click to attach immediately",
      commitVerb = "Attached",
      commitTargetName = "",
      filterTabs = null,
      existingIds = [],
      initialQuery = "",
      onSearch,
      onAttachItems,
    } = {}
  ) {
    super(app);
    this.modalTitle = title;
    this.objectiveName = objectiveName;
    this.placeholder = placeholder;
    this.subtitleText = subtitleText;
    this.attachedBadgeText = attachedBadgeText;
    this.attachedCountLabel = attachedCountLabel;
    this.emptyText = emptyText;
    this.hintText = hintText;
    this.commitVerb = commitVerb;
    this.commitTargetName = commitTargetName;
    this.filterTabs = Array.isArray(filterTabs) && filterTabs.length ? filterTabs : null;
    this.activeFilter = this.filterTabs ? this.filterTabs[0].id : "all";
    this.attachedIds = new Set(Array.isArray(existingIds) ? existingIds.filter(Boolean) : []);
    this.initialQuery = String(initialQuery || "");
    this.onSearch = onSearch;
    this.onAttachItems = onAttachItems;
    this.selectedIds = new Set();
    this.itemById = new Map();
    this.visibleItems = [];
    this.lastAnchorIdx = -1;
    this.debounceId = null;
    this.searchSeq = 0;
    this.busy = false;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl?.addClass("tpt-source-picker-modal");

    const head = contentEl.createDiv({ cls: "tpt-picker-head" });
    head.createEl("h3", { text: this.modalTitle });
    if (this.objectiveName) {
      head.createSpan({ cls: "tpt-picker-obj-badge", text: `Objective: ${this.objectiveName}` });
    }
    contentEl.createDiv({
      cls: "tpt-picker-sub",
      text:
        this.subtitleText ||
        "Search live below. Click, Ctrl/Cmd+Click, or Shift+Click multiple items, then click + Add Selected to attach without closing.",
    });

    const bar = contentEl.createDiv({ cls: "tpt-picker-bar" });
    this.queryInput = bar.createEl("input", {
      type: "text",
      cls: "tpt-picker-input",
      placeholder: this.placeholder,
    });
    this.queryInput.value = this.initialQuery;
    const clearBtn = bar.createEl("button", { text: "✕", cls: "tpt-mini-btn" });
    setObsTip(clearBtn, "Clear search query");
    const searchBtn = bar.createEl("button", { text: "🔍 Search", cls: "tpt-mini-btn" });
    setObsTip(searchBtn, "Run search immediately");

    if (this.filterTabs) {
      const fWrap = contentEl.createDiv({ cls: "tpt-picker-filters" });
      this.filterBtnEls = [];
      for (const tab of this.filterTabs) {
        const fb = fWrap.createEl("button", {
          cls: `tpt-picker-filter-pill${tab.id === this.activeFilter ? " is-active" : ""}`,
          text: tab.label,
        });
        if (tab.tip) setObsTip(fb, tab.tip);
        fb.addEventListener("click", () => {
          this.activeFilter = tab.id;
          for (const entry of this.filterBtnEls) {
            entry.el.toggleClass("is-active", entry.id === this.activeFilter);
          }
          this.runSearch(this.queryInput.value);
        });
        this.filterBtnEls.push({ id: tab.id, el: fb });
      }
    }

    const tools = contentEl.createDiv({ cls: "tpt-picker-tools" });
    this.countEl = tools.createSpan({ cls: "tpt-picker-count", text: "Loading…" });
    const rightTools = tools.createDiv({ cls: "tpt-picker-tool-btns" });
    const selAllBtn = rightTools.createEl("button", { text: "Select All", cls: "tpt-mini-btn" });
    setObsTip(selAllBtn, "Select all visible items that are not already added");
    const selNoneBtn = rightTools.createEl("button", { text: "Clear", cls: "tpt-mini-btn" });
    setObsTip(selNoneBtn, "Clear current selection checkboxes");

    this.statusEl = contentEl.createDiv({ cls: "tpt-picker-status" });
    this.statusEl.hidden = true;

    this.listEl = contentEl.createDiv({ cls: "tpt-picker-list" });

    const foot = contentEl.createDiv({ cls: "tpt-picker-footer" });
    foot.createSpan({
      cls: "tpt-picker-hint",
      text: this.hintText,
    });
    const acts = foot.createDiv({ cls: "tpt-picker-actions" });
    this.addBtn = acts.createEl("button", { text: "+ Add Selected", cls: "mod-cta" });
    this.addBtn.disabled = true;
    setObsTip(this.addBtn, "Add checked items and keep this picker open to search for more");
    this.addCloseBtn = acts.createEl("button", { text: "Add & Close" });
    this.addCloseBtn.disabled = true;
    setObsTip(this.addCloseBtn, "Add checked items and return immediately");
    const doneBtn = acts.createEl("button", { text: "Done" });
    setObsTip(doneBtn, "Close picker");

    this.queryInput.addEventListener("input", () => {
      if (this.debounceId) window.clearTimeout(this.debounceId);
      this.debounceId = window.setTimeout(() => this.runSearch(this.queryInput.value), 180);
    });
    this.queryInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        if (this.debounceId) window.clearTimeout(this.debounceId);
        this.runSearch(this.queryInput.value);
      }
    });
    clearBtn.addEventListener("click", () => {
      this.queryInput.value = "";
      this.queryInput.focus();
      this.runSearch("");
    });
    searchBtn.addEventListener("click", () => {
      if (this.debounceId) window.clearTimeout(this.debounceId);
      this.runSearch(this.queryInput.value);
    });
    selAllBtn.addEventListener("click", () => {
      for (const it of this.visibleItems) {
        if (!this.attachedIds.has(it.id)) this.selectedIds.add(it.id);
      }
      this.renderList();
    });
    selNoneBtn.addEventListener("click", () => {
      this.selectedIds.clear();
      this.renderList();
    });
    this.addBtn.addEventListener("click", () => this.commitAttach([...this.selectedIds], false));
    this.addCloseBtn.addEventListener("click", () => this.commitAttach([...this.selectedIds], true));
    doneBtn.addEventListener("click", () => this.close());

    this.runSearch(this.initialQuery);
    window.setTimeout(() => {
      try {
        this.queryInput?.focus();
      } catch (_) {}
    }, 40);
  }

  setStatus(msg, isError = false) {
    if (!this.statusEl) return;
    this.statusEl.hidden = !msg;
    this.statusEl.setText(msg || "");
    this.statusEl.toggleClass("is-error", Boolean(isError));
  }

  updateFooter() {
    const n = this.selectedIds.size;
    if (this.addBtn) {
      this.addBtn.disabled = this.busy || n === 0;
      this.addBtn.setText(this.busy ? "Adding…" : n > 0 ? `+ Add Selected (${n})` : "+ Add Selected");
    }
    if (this.addCloseBtn) {
      this.addCloseBtn.disabled = this.busy || n === 0;
      this.addCloseBtn.setText(n > 0 ? `Add (${n}) & Close` : "Add & Close");
    }
    if (this.countEl) {
      const selBit = n > 0 ? ` · ${n} selected` : "";
      const attBit = this.attachedIds.size > 0 ? ` · ${this.attachedIds.size} ${this.attachedCountLabel}` : "";
      this.countEl.setText(`${this.visibleItems.length} result${this.visibleItems.length === 1 ? "" : "s"}${selBit}${attBit}`);
    }
  }

  async runSearch(q) {
    if (typeof this.onSearch !== "function") return;
    const seq = ++this.searchSeq;
    if (this.countEl) this.countEl.setText("Searching…");
    try {
      const res = await this.onSearch(String(q || "").trim(), this.activeFilter);
      if (seq !== this.searchSeq) return;
      const items = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
      const notice = !Array.isArray(res) && res?.notice ? String(res.notice) : "";
      const isErr = !Array.isArray(res) && Boolean(res?.isError);
      this.setStatus(notice, isErr);
      this.visibleItems = items;
      for (const it of this.visibleItems) this.itemById.set(it.id, it);
      this.lastAnchorIdx = -1;
      this.renderList();
    } catch (e) {
      if (seq !== this.searchSeq) return;
      this.setStatus(`Search unavailable: ${e?.message || e}`, true);
    }
  }

  renderList() {
    if (!this.listEl) return;
    this.listEl.empty();
    if (!this.visibleItems.length) {
      this.listEl.createDiv({
        cls: "tpt-picker-empty",
        text: this.emptyText,
      });
      this.updateFooter();
      return;
    }

    this.visibleItems.forEach((it, idx) => {
      const isSel = this.selectedIds.has(it.id);
      const isAtt = this.attachedIds.has(it.id);
      const row = this.listEl.createDiv({
        cls: `tpt-pick-row${isSel ? " is-selected" : ""}${isAtt ? " is-attached" : ""}`,
      });
      const cb = row.createEl("input", { type: "checkbox", cls: "tpt-pick-cb" });
      cb.checked = isSel;
      cb.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (cb.checked) this.selectedIds.add(it.id);
        else this.selectedIds.delete(it.id);
        this.lastAnchorIdx = idx;
        this.renderList();
      });

      row.createSpan({ cls: "tpt-pick-icon", text: it.icon || "📝" });
      const body = row.createDiv({ cls: "tpt-pick-body" });
      body.createDiv({ cls: "tpt-pick-title", text: it.title || it.label || it.id });
      if (it.subtitle) {
        body.createDiv({ cls: "tpt-pick-meta", text: it.subtitle });
      }
      if (isAtt) {
        row.createSpan({ cls: "tpt-pick-badge", text: this.attachedBadgeText });
      }

      row.addEventListener("click", (ev) => {
        if (ev.shiftKey && this.lastAnchorIdx >= 0 && this.lastAnchorIdx < this.visibleItems.length) {
          const lo = Math.min(this.lastAnchorIdx, idx);
          const hi = Math.max(this.lastAnchorIdx, idx);
          for (let i = lo; i <= hi; i++) this.selectedIds.add(this.visibleItems[i].id);
        } else {
          if (this.selectedIds.has(it.id)) this.selectedIds.delete(it.id);
          else this.selectedIds.add(it.id);
          this.lastAnchorIdx = idx;
        }
        this.renderList();
      });

      row.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        this.commitAttach([it.id], false);
      });
    });

    this.updateFooter();
  }

  async commitAttach(ids, closeAfter) {
    const items = [...new Set(ids)].map((id) => this.itemById.get(id)).filter(Boolean);
    if (!items.length || this.busy) return;
    this.busy = true;
    this.updateFooter();
    try {
      let res = null;
      if (typeof this.onAttachItems === "function") {
        res = await this.onAttachItems(items);
      }
      if (res && Array.isArray(res.addedIds)) {
        for (const id of res.addedIds) this.attachedIds.add(id);
      }
      for (const it of items) {
        if (it.kind !== "folder") this.attachedIds.add(it.id);
        this.selectedIds.delete(it.id);
      }
      this.renderList();
      if (res && res.summary) {
        this.setStatus(res.summary);
      } else {
        const targetBit = this.commitTargetName || this.objectiveName || "objective";
        this.setStatus(
          `✅ ${this.commitVerb} ${items.length} item${items.length === 1 ? "" : "s"} to "${targetBit}". Refine your search to add more or click Done.`
        );
      }
      if (closeAfter) {
        this.close();
      } else {
        try {
          this.queryInput?.focus();
        } catch (_) {}
      }
    } catch (e) {
      this.setStatus(`Action failed: ${e?.message || e}`, true);
    } finally {
      this.busy = false;
      this.updateFooter();
    }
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

class AuditDetailsModal extends Modal {
  constructor(app, title, audit) {
    super(app);
    this.docTitle = title;
    this.audit = audit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    const a = this.audit || {};
    const healthy = a.ok === true || a.status === "healthy";
    const bodyCov = a.bodyCovered ?? a.coveredBodyPages ?? 0;
    const covPct = Math.round(a.bodyCoveragePct ?? a.coveragePct ?? 0);
    const maxGap = a.maxGap ?? a.longestGapPages ?? 0;
    const topSlot = a.dominantSlot || a.topSlot || "";
    const topSlotPct = a.dominantPct ?? a.topSlotPct;
    contentEl.createEl("h3", { text: `Self-Audit Health — ${this.docTitle}` });
    const lines = [
      `Status: ${a.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks flagged")}`,
      `Verified: ${a.verified || 0} · Skipped: ${a.skipped || 0} · Verbatim Precision: ${a.precisionPct != null ? a.precisionPct + "%" : "n/a"}`,
    ];
    if (a.bodyPages > 0) {
      lines.push(`Body Page Coverage: ${bodyCov}/${a.bodyPages} (${covPct}%) · Longest Gap: ${maxGap} page(s)`);
    }
    if (topSlot && topSlotPct != null) {
      lines.push(`Top Slot Share: ${topSlot} (${Math.round(topSlotPct)}%)`);
    }
    if (a.autoHealedChunks > 0) {
      lines.push(`Auto-Healed Thin Chunks: ${a.autoHealedChunks}`);
    }
    if (Array.isArray(a.warnings) && a.warnings.length) {
      lines.push("", "Flags:");
      for (const w of a.warnings) lines.push(`• [${w.severity || "warn"}] ${w.message}`);
    } else {
      lines.push("", "All automated quality checks passed with zero flags.");
    }
    const text = lines.join("\n");
    const pre = contentEl.createEl("pre", { cls: "tpt-err-pre", text });
    pre.setAttribute("tabindex", "0");
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    actions.createEl("button", { text: "Copy Report" }).addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        new Notice("Copied self-audit details to clipboard.");
      } catch (_) {}
    });
    actions.createEl("button", { text: "Close", cls: "mod-cta" }).addEventListener("click", () => this.close());
  }
}

class QuickStartModal extends Modal {
  constructor(app, plugin = null) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "🧠 Taxonomy Triage — 60-Second Quick Start" });
    const sections = [
      [
        "1. Instant Zero-Download Live Playground",
        "Click '🧪 Try 60-Second Live Playground' below to open a temporary CC-BY 4.0 sandbox note pre-loaded with 3 short academic paragraphs so you can test Alt+1..9 coding, ✨ AI Zing, Offline Visual Books, and collector themes right now — zero downloads or API key required for offline visuals.",
      ],
      [
        "2. Two-Pass Verbatim Workflow",
        "Pass 1 reads each PDF chunk-by-chunk and verifies every quote verbatim against the PDF text layer using your active color taxonomy. Pass 2 synthesizes structured colored callouts, color-coded 🎯 Why It Matters blocks for each checked Research Objective, and Excalidraw / Shareable PDF Visual Books.",
      ],
      [
        "3. Visual Book Layouts & Collector Atelier Themes",
        "• Scholarly Bento: Multi-column grid of color-coded cards — great for fast scanning.\n• Concept Hub: Central thesis hub with radial spokes — great for theory & conceptual mapping.\n• Research Flow: Left-to-right pipeline (Context → Methods → Findings → Gaps) — great for empirical studies.\n• Seminar Slide Deck (16:9): Paginated 5-slide committee presentation PDF + Marp / Obsidian Slides .md.\n• Scholar Easter Egg (Epoché!): Press Alt+Shift+E (or rapid-click ✨ 5×) to unlock 4 collector Atelier themes (1890s Cyanotype, Illuminated Parchment, Swiss Bauhaus, Obsidian Synthwave).",
      ],
      [
        "4. Execution Controls (Pacing, 🎯 Re-Synthesize & Focus Chime)",
        "• Pacing: Pause inserted between consecutive PDFs to avoid cloud API rate limits (HTTP 429). Use 0s for local Ollama models, 2s+ for Gemini or Claude.\n• 🎯 Re-Synthesize: Reuse existing verified highlights and rebuild ONLY the Summary Note & Visual Books with updated Objectives or a different Model in seconds.\n• Studio Focus Chime: Click the ✅ COMPLETE badge after a batch (or toggle in Settings) for a gentle WebAudio Rhodes pentatonic chime when background runs finish.",
      ],
      [
        "5. 5 Built-In Discipline Methodology Presets",
        "Click '📚 Browse Discipline Presets…' to load ready-made 9-slot codebooks + 2 pre-primed Research Objectives for Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, or Biomedical synthesis.",
      ],
    ];
    for (const [heading, body] of sections) {
      contentEl.createEl("h4", { text: heading });
      contentEl.createDiv({ cls: "tpt-modal-desc tpt-preline", text: body });
    }
    const linkRow = contentEl.createDiv({ cls: "tpt-modal-desc" });
    const relLink = linkRow.createEl("a", {
      text: "📦 Open CC-BY PDF Starter Pack & Walkthrough Video (Shared Companion Releases)",
      href: "https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest",
    });
    relLink.setAttribute("target", "_blank");
    relLink.setAttribute("rel", "noopener noreferrer");
    const acts = contentEl.createDiv({ cls: "tpt-modal-actions" });
    if (this.plugin) {
      const presetBtn = acts.createEl("button", { text: "📚 Browse Discipline Presets…" });
      presetBtn.addEventListener("click", () => {
        this.close();
        this.plugin.openDisciplinePresetsModal();
      });
      const playBtn = acts.createEl("button", { text: "🧪 Try 60-Second Live Playground" });
      playBtn.addEventListener("click", async () => {
        this.close();
        await this.plugin.launchLivePlayground();
      });
    }
    acts.createEl("button", { cls: "mod-cta", text: "Got It" }).addEventListener("click", () => this.close());
  }
}

class DisciplinePresetGalleryModal extends Modal {
  constructor(app, plugin, { onComplete = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.onComplete = typeof onComplete === "function" ? onComplete : null;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl?.addClass?.("tpt-preset-modal");
    contentEl.createEl("h2", { text: "📚 Curated Discipline Methodology Presets" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Zero-PII starter packs with 9 tailored semantic color slots and 2 pre-primed Research Objectives. Import the full pack, only the Research Objectives, or only the 9-color Taxonomy.",
    });

    const gallery = contentEl.createDiv({ cls: "tpt-preset-gallery" });
    const packs = typeof TriageCore.getBuiltinDisciplinePacks === "function" ? TriageCore.getBuiltinDisciplinePacks() : [];

    for (const pack of packs) {
      const card = gallery.createDiv({ cls: "tpt-preset-card" });
      const head = card.createDiv({ cls: "tpt-preset-head" });
      head.createDiv({ cls: "tpt-preset-title", text: `${pack.icon || "📚"} ${pack.title}` });
      head.createSpan({ cls: "tpt-stat-pill", text: `${(pack.slots || []).length} slots · ${(pack.objectives || []).length} objectives` });
      if (pack.summary) {
        card.createDiv({ cls: "tpt-preset-desc", text: pack.summary });
      }

      const slotsRow = card.createDiv({ cls: "tpt-preset-slots" });
      for (const s of pack.slots || []) {
        const chip = slotsRow.createSpan({ cls: "tpt-preset-slot-chip" });
        const dot = chip.createSpan({ cls: "tpt-preset-slot-dot" });
        setCssVar(dot, "--tpt-swatch-color", s.hex || "#FFD400");
        chip.createSpan({ text: `${s.num}. ${s.name}` });
        setObsTip(chip, `${s.hex} — ${s.label || s.name}`);
      }

      const objsRow = card.createDiv({ cls: "tpt-preset-objs" });
      for (const obj of pack.objectives || []) {
        const oChip = objsRow.createSpan({ cls: "tpt-preset-obj-chip" });
        const oDot = oChip.createSpan({ cls: "tpt-preset-slot-dot" });
        setCssVar(oDot, "--tpt-swatch-color", obj.color || "#FFD400");
        const lCount = Array.isArray(obj.lensEntries) ? obj.lensEntries.length : 0;
        oChip.createSpan({ text: `🎯 ${obj.name}${lCount ? ` (${lCount} lenses)` : ""}` });
        setObsTip(oChip, obj.objective || obj.name);
      }

      const actRow = card.createDiv({ cls: "tpt-preset-card-actions" });
      const applyPack = async (scope) => {
        try {
          const md = TriageCore.buildDisciplinePackMarkdown(pack.id);
          await this.plugin.importMethodologyText(md, { scope });
          if (scope !== "objectives") {
            await this.plugin.syncPaletteAcrossSuite({ pushOwn: true });
          }
          if (this.onComplete) this.onComplete(this.plugin.settings.researchProfiles);
          this.close();
        } catch (e) {
          new Notice(`Preset import failed: ${e.message}`);
        }
      };
      actRow.createEl("button", { text: "Import Full Pack", cls: "mod-cta" }).addEventListener("click", () => applyPack("both"));
      actRow.createEl("button", { text: "Objectives Only" }).addEventListener("click", () => applyPack("objectives"));
      actRow.createEl("button", { text: "Taxonomy Only" }).addEventListener("click", () => applyPack("palette"));
    }

    const footer = contentEl.createDiv({ cls: "tpt-modal-actions" });
    footer.createEl("button", { text: "Close" }).addEventListener("click", () => this.close());
  }
}

class MethodologyImportModal extends Modal {
  constructor(app, plugin, { defaultScope = "ask", onComplete = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.defaultScope = defaultScope;
    this.onComplete = typeof onComplete === "function" ? onComplete : null;
    this.loadedArchiveBytes = null;
    this.loadedArchiveName = "";
    this.loadedArchiveParsed = null;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "📂 Import Shared Taxonomy (.md / Pack / JSON / .qdc / .qdpx)" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Load any saved Objective .md note, Taxonomy Codebook .md, Full Methodology Pack, Batch Triage Report, Palette JSON, or a colleague's REFI-QDA Codebook (.qdc) / Project (.qdpx) from NVivo, ATLAS.ti, MAXQDA, or Taguette.",
    });

    const pickRow = contentEl.createDiv({ cls: "tpt-profile-actions" });
    const pickBtn = pickRow.createEl("button", { text: "📄 Pick Vault .md Note…" });
    const pickFileBtn = pickRow.createEl("button", { text: "🔬 Load .qdc / .qdpx / .json File…" });
    setObsTip(pickFileBtn, "Import a colleague's REFI-QDA Codebook (.qdc), REFI-QDA Project (.qdpx), Markdown Codebook, or Palette JSON from disk (works offline on Desktop & Mobile)");
    const fileInput = pickRow.createEl("input", { type: "file", cls: "tpt-hidden-file-input" });
    fileInput.accept = ".qdc,.qdpx,.qde,.xml,.md,.json,.txt";
    fileInput.hidden = true;

    const presetGalleryBtn = pickRow.createEl("button", { text: "📚 Browse 5 Discipline Presets…" });
    presetGalleryBtn.addEventListener("click", () => {
      const doneCb = this.onComplete;
      this.close();
      this.plugin.openDisciplinePresetsModal(doneCb);
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = "Paste Research Objective Markdown, Taxonomy Codebook Markdown, REFI-QDA .qdc/.qde XML, Full Methodology Pack, or JSON — or click a file picker button above…";

    const statusEl = contentEl.createDiv({ cls: "tpt-modal-desc" });
    const previewEl = contentEl.createDiv({ cls: "tpt-import-preview" });
    previewEl.hidden = true;

    const hasNoteTaker = Boolean(this.app.plugins?.plugins?.["taxonomy-notetaker"]);
    let syncNtCb = null;
    if (hasNoteTaker) {
      const syncRow = contentEl.createEl("label", { cls: "tpt-batch-check" });
      syncNtCb = syncRow.createEl("input", { type: "checkbox" });
      syncNtCb.checked = true;
      syncRow.createSpan({ text: "🔗 Also sync imported taxonomy slots to Taxonomy Note-Taker (tnt-palette-v1)" });
    }

    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });

    const renderSlotPreview = (parsed) => {
      previewEl.empty();
      const slots = parsed && parsed.palette && Array.isArray(parsed.palette.slots) ? parsed.palette.slots : [];
      if (!slots.length) {
        previewEl.hidden = true;
        return;
      }
      previewEl.hidden = false;
      const head = previewEl.createDiv({ cls: "tpt-import-preview-head" });
      const refiMeta = parsed.refiQda || (parsed.kind === "refi-qda-archive" ? parsed : null);
      const originTxt = refiMeta && refiMeta.origin ? ` · Origin: ${refiMeta.origin}` : "";
      head.setText(
        `Confirmation Preview — ${slots.length} Taxonomy Slot${slots.length === 1 ? "" : "s"} mapped${originTxt}`
      );
      for (const s of slots) {
        const row = previewEl.createDiv({ cls: "tpt-import-preview-row" });
        const dot = row.createSpan({ cls: "tpt-preset-slot-dot" });
        setCssVar(dot, "--tpt-swatch-color", s.hex || "#38BDF8");
        row.createSpan({ cls: "tpt-import-preview-slot", text: `Slot ${s.num}` });
        row.createSpan({ cls: "tpt-import-preview-name", text: s.name || `Slot ${s.num}` });
        row.createSpan({ cls: "tpt-import-preview-hex", text: s.hex || "" });
        if (s.label) {
          row.createSpan({ cls: "tpt-import-preview-desc", text: s.label });
        }
      }
      if (refiMeta && refiMeta.overflowCount > 0) {
        const warn = previewEl.createDiv({ cls: "tpt-import-preview-warn" });
        warn.setText(
          `Note: Mapped top 9 of ${refiMeta.totalTopLevelCodes} top-level REFI-QDA codes (${refiMeta.overflowCount} additional code${refiMeta.overflowCount === 1 ? "" : "s"} omitted: ${(refiMeta.overflowNames || []).slice(0, 4).join(", ")}${refiMeta.overflowCount > 4 ? "…" : ""}).`
        );
      }
    };

    const renderButtons = () => {
      actions.empty();
      actions.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());

      let parsed = null;
      const raw = ta.value.trim();
      const usingArchive = Boolean(this.loadedArchiveParsed && !raw);
      if (usingArchive) {
        parsed = this.loadedArchiveParsed;
      } else if (raw) {
        this.loadedArchiveBytes = null;
        this.loadedArchiveParsed = null;
        try {
          parsed = TriageCore.parseMethodologyPack(raw);
        } catch (_) {
          parsed = null;
        }
      }
      renderSlotPreview(parsed);

      const hasObj = Boolean(parsed && parsed.objectives && parsed.objectives.length);
      const hasPal = Boolean(parsed && parsed.palette && parsed.palette.slots && parsed.palette.slots.length);
      const doSyncNt = Boolean(syncNtCb && syncNtCb.checked);

      const runImport = async (scope) => {
        try {
          if (usingArchive && this.loadedArchiveBytes) {
            await this.plugin.importRefiQdaBinary(this.loadedArchiveBytes, {
              scope,
              syncNoteTaker: doSyncNt,
            });
          } else {
            await this.plugin.importMethodologyText(ta.value, {
              scope,
              syncNoteTaker: doSyncNt,
            });
          }
          if (this.onComplete) this.onComplete();
          this.close();
        } catch (e) {
          new Notice(`Import failed: ${e.message}`);
        }
      };

      if (hasObj && hasPal) {
        statusEl.setText(
          `${usingArchive ? `[${this.loadedArchiveName}] ` : ""}Detected ${parsed.objectives.length} Research Objective(s) AND ${parsed.palette.slots.length} Taxonomy Color Slot(s) (${parsed.kind}).`
        );
        actions.createEl("button", { text: "Taxonomy Only" }).addEventListener("click", () => runImport("palette"));
        actions.createEl("button", { text: "Objectives Only" }).addEventListener("click", () => runImport("objectives"));
        actions.createEl("button", { text: "Import Both (Full Pack)", cls: "mod-cta" }).addEventListener("click", () => runImport("both"));
      } else {
        if (hasObj) statusEl.setText(`${usingArchive ? `[${this.loadedArchiveName}] ` : ""}Detected ${parsed.objectives.length} Research Objective(s) (${parsed.kind}).`);
        else if (hasPal) statusEl.setText(`${usingArchive ? `[${this.loadedArchiveName}] ` : ""}Detected ${parsed.palette.slots.length} Taxonomy Color Slot(s) (${parsed.kind}).`);
        else statusEl.setText(raw ? "Unrecognized format — check Markdown block, REFI-QDA XML (.qdc/.qde), or JSON syntax." : "");

        const impBtn = actions.createEl("button", { text: "Confirm & Import", cls: "mod-cta" });
        impBtn.disabled = !(raw || usingArchive) || (!hasObj && !hasPal);
        impBtn.addEventListener("click", () => runImport(this.defaultScope));
      }
    };

    pickBtn.addEventListener("click", () => {
      const files = this.plugin.listMethodologyVaultNotes();
      new VaultNotePickerModal(this.app, files, async (file) => {
        this.loadedArchiveBytes = null;
        this.loadedArchiveParsed = null;
        const text = await this.app.vault.cachedRead(file);
        ta.value = text;
        renderButtons();
      }).open();
    });

    pickFileBtn.addEventListener("click", () => {
      fileInput.value = "";
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
        if (isZip || /\.qdpx$/i.test(file.name)) {
          const parsedArchive = TriageCore.parseRefiQdaArchive(bytes);
          this.loadedArchiveBytes = bytes;
          this.loadedArchiveName = file.name;
          this.loadedArchiveParsed = parsedArchive;
          ta.value = "";
          renderButtons();
        } else {
          this.loadedArchiveBytes = null;
          this.loadedArchiveParsed = null;
          const text = await file.text();
          ta.value = text;
          renderButtons();
        }
      } catch (e) {
        this.loadedArchiveBytes = null;
        this.loadedArchiveParsed = null;
        statusEl.setText(`Could not read ${file.name}: ${e.message || e}`);
        new Notice(`Failed to read file: ${e.message || e}`);
      }
    });

    ta.addEventListener("input", renderButtons);
    renderButtons();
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
      text: "Paste a shared { version: 1, slots: { ... } } Palette JSON exported from Taxonomy Note-Taker or Taxonomy Triage.",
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
      text: "Paste a { version: 1, objectives: [ ... ] } JSON exported from Taxonomy Triage (Obsidian or Zotero).",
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
      text: `"${this.filePath}" already exists and appears to have manual edits (or was not created by Taxonomy Triage). How would you like to proceed?`,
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
    themeOptions = null,
    defaultExportExcalidraw = true,
    defaultExportPdf = false,
    defaultIncludeTaxonomyKey = false,
    hasExcalidraw = true,
    onConfirm,
  }) {
    super(app);
    this.docTitle = title;
    this.groups = groups;
    this.sourceSummary = sourceSummary;
    this.layout = defaultLayout || "bento";
    this.theme = defaultTheme || "auto";
    this.themeOptions = Array.isArray(themeOptions) && themeOptions.length
      ? themeOptions
      : [
          ["auto", "Match Obsidian"],
          ["dark", "Dark"],
          ["light", "Light"],
        ];
    this.exportExcalidraw = Boolean(defaultExportExcalidraw);
    this.exportPdf = Boolean(defaultExportPdf);
    this.includeTaxonomyKey = Boolean(defaultIncludeTaxonomyKey);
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
      head.createSpan({ text: `${g.slot.name} (${g.quotes.length})` });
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

    const keyRow = fmtPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const keyCheck = keyRow.createEl("input", { type: "checkbox" });
    keyCheck.checked = this.includeTaxonomyKey;
    keyRow.createSpan({ text: "🎨 Include Color Taxonomy Key card" });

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
      .addDropdown((dd) => {
        for (const [val, lbl] of this.themeOptions) {
          dd.addOption(val, lbl);
        }
        dd.setValue(this.theme).onChange((v) => {
          this.theme = v;
        });
      });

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
        includeTaxonomyKey: keyCheck.checked,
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
    exportAdvisorBriefHtml = false,
    exportDefenseQADeck = false,
    exportRefiQdaBridge = false,
    visualBookIncludeTaxonomyKey = false,
    visualBookIncludeObjectiveBrief = false,
    hasExcalidraw = true,
    visualBookLayout,
    visualBookTheme,
    themeOptions = null,
    researchProfiles,
    activeResearchProfileId,
    onManageObjectives,
    onBrowsePresets = null,
    onOpenCommandCenter = null,
    onExportRefiQdaNow = null,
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
    this.exportAdvisorBriefHtml = Boolean(exportAdvisorBriefHtml);
    this.exportDefenseQADeck = Boolean(exportDefenseQADeck);
    this.exportRefiQdaBridge = Boolean(exportRefiQdaBridge);
    this.onExportRefiQdaNow = typeof onExportRefiQdaNow === "function" ? onExportRefiQdaNow : null;
    this.visualBookIncludeTaxonomyKey = Boolean(visualBookIncludeTaxonomyKey);
    this.visualBookIncludeObjectiveBrief = Boolean(visualBookIncludeObjectiveBrief);
    this.hasExcalidraw = Boolean(hasExcalidraw);
    this.visualBookLayout = visualBookLayout || "bento";
    this.visualBookTheme = visualBookTheme || "auto";
    this.themeOptions = Array.isArray(themeOptions) && themeOptions.length
      ? themeOptions
      : [
          ["auto", "Match Obsidian"],
          ["dark", "Dark"],
          ["light", "Light"],
        ];
    this.researchProfiles = TriageCore.normalizeResearchProfiles(researchProfiles).filter((p) => !p.archived);
    this.activeResearchProfileId = String(activeResearchProfileId || "");
    this.onManageObjectives = typeof onManageObjectives === "function" ? onManageObjectives : null;
    this.onBrowsePresets = typeof onBrowsePresets === "function" ? onBrowsePresets : null;
    this.onOpenCommandCenter = typeof onOpenCommandCenter === "function" ? onOpenCommandCenter : null;
    this.selectedProfileIds = new Set(
      this.researchProfiles.filter((p) => p.enabledInPreview !== false && p.enabled !== false).map((p) => p.id)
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
    const prevHead = contentEl.createDiv({ cls: "tpt-preview-head-bar" });
    prevHead.createEl("h3", { text: `Taxonomy Triage — ${this.docTitle}` });
    if (this.onOpenCommandCenter) {
      const ccBtn = prevHead.createEl("button", { cls: "tpt-mini-btn", text: "🎛️ Command Center" });
      setObsTip(ccBtn, "Open the full-tab Researcher Suite Command Center");
      ccBtn.addEventListener("click", () => {
        this.onOpenCommandCenter();
      });
    }

    const statsBar = contentEl.createDiv({ cls: "tpt-stats-bar" });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Pages scanned: ${this.plan.pagesScanned}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Chunks: ${this.plan.chunks}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Verified: ${this.plan.stats.verified}` });
    statsBar.createSpan({ cls: "tpt-stat-pill", text: `Skipped: ${this.plan.stats.skipped}` });
    if (this.plan.audit) {
      const a = this.plan.audit;
      const aBtn = statsBar.createEl("button", {
        cls: `tpt-stat-pill tpt-audit-btn ${a.ok ? "tpt-audit-ok" : "tpt-audit-warn"}`,
        text: a.summaryBadge || (a.ok ? "✅ Healthy" : "⚠️ Checks"),
      });
      aBtn.addEventListener("click", () => new AuditDetailsModal(this.app, this.docTitle, a).open());
    }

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
      head.createSpan({ text: `${s.name} (${slotHl.length})` });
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
            this.researchProfiles = TriageCore.normalizeResearchProfiles(updated).filter((p) => !p.archived);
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
    if (this.onBrowsePresets) {
      objSetting.addButton((b) =>
        b.setButtonText("📚 Presets…").onClick(() => {
          const prevIds = new Set(this.researchProfiles.map((p) => p.id));
          this.onBrowsePresets((updated) => {
            this.researchProfiles = TriageCore.normalizeResearchProfiles(updated).filter((p) => !p.archived);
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

    const htmlBriefRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const htmlBriefCheck = htmlBriefRow.createEl("input", { type: "checkbox" });
    htmlBriefCheck.checked = this.exportAdvisorBriefHtml;
    htmlBriefRow.createSpan({ text: "🌐 Export Standalone HTML Brief (.html)" });
    setObsTip(htmlBriefRow, "Save a 100% offline OLED dark-mode interactive HTML brief (with slot filters, search, collapsible verbatim quotes, and zoomable SVG Visual Book) to share with advisors or co-authors");

    const qaRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const qaCheck = qaRow.createEl("input", { type: "checkbox" });
    qaCheck.checked = this.exportDefenseQADeck;
    qaRow.createSpan({ text: "🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv)" });
    setObsTip(qaRow, "Generate verbatim-grounded Qualifying Exam / Defense / Viva Q&A cards (Obsidian Spaced Repetition #flashcards/triage .md + Anki .tsv) strictly anchored to surviving Pass 1 highlight IDs and printed page numbers");

    const refiRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const refiCheck = refiRow.createEl("input", { type: "checkbox" });
    refiCheck.checked = this.exportRefiQdaBridge;
    refiRow.createSpan({ text: "🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)" });
    setObsTip(refiRow, "Export a standards-compliant REFI-QDA 1.0 archive (.qdpx) for NVivo, ATLAS.ti, MAXQDA, and Taguette plus a clean flat Coded Excerpts table (.csv) for R, SPSS, or Excel");

    const docChecksRow = vbPanel.createDiv({ cls: "tpt-vb-controls" });
    const visKeyLbl = docChecksRow.createEl("label", { cls: "tpt-vb-control-group" });
    const visKeyCheck = visKeyLbl.createEl("input", { type: "checkbox" });
    visKeyCheck.checked = this.visualBookIncludeTaxonomyKey;
    visKeyLbl.createSpan({ text: "🎨 Color Key in Visuals" });

    const visBriefLbl = docChecksRow.createEl("label", { cls: "tpt-vb-control-group" });
    const visBriefCheck = visBriefLbl.createEl("input", { type: "checkbox" });
    visBriefCheck.checked = this.visualBookIncludeObjectiveBrief;
    visBriefLbl.createSpan({ text: "📋 Objective Brief in Visuals" });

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
      ["slides", "🎞️ Seminar Slide Deck (16:9)"],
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
    for (const [val, lbl] of this.themeOptions) {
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
        exportAdvisorBriefHtml: htmlBriefCheck.checked,
        exportDefenseQADeck: qaCheck.checked,
        exportRefiQdaBridge: refiCheck.checked,
        visualBookIncludeTaxonomyKey: visKeyCheck.checked,
        visualBookIncludeObjectiveBrief: visBriefCheck.checked,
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

    if (this.onExportRefiQdaNow) {
      const refiNowBtn = actions.createEl("button", { text: "🔬 Export .qdpx / .csv" });
      refiNowBtn.disabled = !hasHighlights;
      setObsTip(refiNowBtn, "Immediately save a REFI-QDA 1.0 (.qdpx) package for NVivo/ATLAS.ti/MAXQDA/Taguette and a flat Coded Excerpts table (.csv) to your vault export folder");
      refiNowBtn.addEventListener("click", async () => {
        refiNowBtn.disabled = true;
        try {
          await this.onExportRefiQdaNow({
            includeSlots: [...this.selectedSlots],
            profileIds: [...this.selectedProfileIds],
          });
        } finally {
          refiNowBtn.disabled = !hasHighlights;
        }
      });
    }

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
      setObsTip(applyBtn, "PDF highlights require Zotero mode");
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
    const hasMarkdown = targets.some((t) => t.kind === "markdown");
    const allMarkdown = targets.length > 0 && targets.every((t) => t.kind === "markdown");
    this.hasMarkdown = hasMarkdown;
    this.allMarkdown = allMarkdown;
    this.itemNoun = allMarkdown ? "note" : hasMarkdown ? "file" : "PDF";
    const itemPlural = allMarkdown ? "notes" : hasMarkdown ? "files" : "PDFs";
    const taxonomy = this.plugin.resolveActiveTaxonomy();
    const cfg = this.plugin.getLlmConfig();
    const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
    const profiles = TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles);

    const head = contentEl.createDiv({ cls: "tpt-batch-head" });
    const titleWrap = head.createDiv({ cls: "tpt-batch-title-wrap" });
    this.headerTitleEl = titleWrap.createEl("h2", {
      text:
        this.opts.title ||
        `🧠 Taxonomy Triage (${targets.length} ${targets.length === 1 ? this.itemNoun : itemPlural})`,
    });
    this.headerDescEl = titleWrap.createDiv({
      cls: "tpt-modal-desc",
      text: allMarkdown
        ? "Sequential 1-by-1 Markdown semantic highlighting with verbatim verification, syntax-safe wrapping, self-audit, and reversible AI spans."
        : "Sequential 1-by-1 processing with verbatim verification, self-audit, retry backoff, scanned-PDF detection, and non-destructive Visual Book saving.",
    });

    // Live Provider & Model Switcher (auto-fetches local Ollama models & hides cloud presets when local)
    this.fetchedModelsByProvider = { gemini: [], anthropic: [], openai: [] };
    const swWrap = head.createDiv({ cls: "tpt-batch-switcher" });
    this.studyPackSel = swWrap.createEl("select", { cls: "tpt-study-pack-select" });
    setObsTip(this.studyPackSel, "Switch Study Profile / Methodology Pack (auto-snapshots your previous workspace and arms this study's palette, objectives, and output defaults)");
    this.populateStudyPackSelect = () => {
      if (!this.studyPackSel) return;
      this.studyPackSel.empty();
      const curOpt = this.studyPackSel.createEl("option", { value: "", text: "📦 Study Pack…" });
      curOpt.selected = !this.plugin.settings.activeStudyPackId;
      const allPacks = CommandCenterCore.listUnifiedPacks({
        savedPacks: this.plugin.settings.savedPacks || [],
        builtinPacks:
          typeof TriageCore.getBuiltinDisciplinePacks === "function"
            ? TriageCore.getBuiltinDisciplinePacks()
            : TriageCore.BUILTIN_DISCIPLINE_PACKS || [],
      });
      for (const p of allPacks) {
        const o = this.studyPackSel.createEl("option", {
          value: p.id,
          text: `${p.icon || "📦"} ${p.name}${p.builtIn ? " (Preset)" : ""}`,
        });
        if (this.plugin.settings.activeStudyPackId && this.plugin.settings.activeStudyPackId === p.id) {
          o.selected = true;
        }
      }
      this._availableStudyPacks = allPacks;
    };
    this.populateStudyPackSelect();

    const ccOpenBtn = swWrap.createEl("button", { cls: "tpt-mini-btn", text: "🎛️ Command Center" });
    setObsTip(ccOpenBtn, "Open the Researcher Suite Command Center tab to manage Research Objectives, Methodology Packs, Palettes, and Share Kits");
    ccOpenBtn.addEventListener("click", () => {
      this.plugin.activateCommandCenterView("objectives");
    });

    const sparkleBtn = swWrap.createEl("button", { cls: "tpt-mini-btn tpt-sparkle-btn", text: "✨" });
    setObsTip(sparkleBtn, "AI Triage Studio (Easter egg: rapid-click 5× or press Alt+Shift+E for Epoché!)");
    sparkleBtn.addEventListener("click", () => {
      this.plugin.recordSparkleClick(this.modalEl || this.contentEl, () => {
        if (typeof this.populateThemeSelect === "function") this.populateThemeSelect();
      });
    });
    const quickStartBtn = swWrap.createEl("button", { cls: "tpt-mini-btn tpt-help-btn", text: "? Quick Start" });
    setObsTip(quickStartBtn, "Open a plain-English 60-second walkthrough of the Live Playground, Pass 1 & 2, Visual Layouts, Pacing, and Presets");
    quickStartBtn.addEventListener("click", () => new QuickStartModal(this.app, this.plugin).open());

    this.provSel = swWrap.createEl("select");
    setObsTip(this.provSel, "Switch which AI provider processes this run (Gemini, Claude, or OpenAI-compatible / Local Ollama)");
    for (const [val, txt] of [
      ["gemini", "Gemini"],
      ["anthropic", "Claude"],
      ["openai", "OpenAI / Local"],
    ]) {
      const opt = this.provSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.modelSel = swWrap.createEl("select");
    setObsTip(this.modelSel, "Choose the active AI model (for local Ollama, only models installed on your machine are listed)");
    this.btnFetchModels = swWrap.createEl("button", { cls: "tpt-mini-btn", text: "↻" });
    setObsTip(this.btnFetchModels, "Refresh the live list of available models from your active provider (or installed Ollama models)");

    this.populateBatchModelSelect = async () => {
      const c = this.plugin.getLlmConfig();
      const prov = c.provider || "gemini";
      const isLocal = prov === "openai" && TriageCore.isLocalLLM(c);
      this.provSel.value = prov;
      this.modelSel.empty();
      const seen = new Set();
      const pushOpt = (id, label) => {
        const clean = String(id || "").trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        const o = this.modelSel.createEl("option", { text: label || clean });
        o.value = clean;
      };
      const fetched = this.fetchedModelsByProvider[prov] || [];
      if (isLocal) {
        if (fetched.length > 0) {
          for (const m of fetched) pushOpt(m.id, m.label || m.id);
          const curInstalled = fetched.some((m) => String(m.id || "").trim() === String(c.model || "").trim());
          if (!curInstalled) {
            this.plugin.settings.openaiModel = String(fetched[0].id || "").trim();
            await this.plugin.saveSettings();
          }
        } else {
          pushOpt(c.model, c.model);
        }
      } else {
        pushOpt(c.model, c.model);
        for (const m of fetched) pushOpt(m.id, m.label || m.id);
        if (prov === "gemini") {
          for (const p of TriageCore.GEMINI_MODEL_PRESETS || []) pushOpt(p.id, p.label);
        } else if (prov === "anthropic") {
          for (const p of TriageCore.ANTHROPIC_MODEL_PRESETS || []) pushOpt(p.id, p.label);
        } else {
          for (const p of TriageCore.OPENAI_ENDPOINT_PRESETS || []) {
            if (p.model && !/localhost|127\.0\.0\.1/i.test(String(p.baseURL || ""))) {
              pushOpt(p.model, `${p.model} (${p.label})`);
            }
          }
        }
      }
      const nextCur = this.plugin.getLlmConfig().model;
      this.modelSel.value = seen.has(nextCur) ? nextCur : (this.modelSel.options[0]?.value || "");
    };
    this.populateBatchModelSelect();

    const fetchAndPopulate = async ({ silent = false } = {}) => {
      if (this.running) return;
      this.btnFetchModels.disabled = true;
      if (!silent && this.statusLineEl) this.statusLineEl.setText("Fetching live models from active provider…");
      try {
        const list = await this.plugin.fetchLiveModels();
        const c = this.plugin.getLlmConfig();
        this.fetchedModelsByProvider[c.provider] = Array.isArray(list) ? list : [];
        await this.populateBatchModelSelect();
        if (!silent && this.statusLineEl) {
          if (TriageCore.isLocalLLM(c) && list.length <= 1) {
            this.statusLineEl.setText(
              `Found ${list.length} local model(s). Local Ollama only lists pulled models — run "ollama pull <model>" in terminal to add more.`
            );
          } else {
            this.statusLineEl.setText(`Loaded ${list.length} live model(s) for ${c.provider}.`);
          }
        }
      } catch (e) {
        if (!silent && this.statusLineEl) this.statusLineEl.setText(`Fetch models failed: ${e.message}`);
      } finally {
        this.btnFetchModels.disabled = false;
      }
    };

    if (cfg.provider === "openai" && TriageCore.isLocalLLM(cfg)) {
      fetchAndPopulate({ silent: true });
    }

    this.provSel.addEventListener("change", async () => {
      if (this.running) return;
      this.plugin.settings.provider = this.provSel.value;
      await this.plugin.saveSettings();
      await this.populateBatchModelSelect();
      const c = this.plugin.getLlmConfig();
      if (this.delaySel) this.delaySel.value = TriageCore.isLocalLLM(c) ? "0" : "2000";
      if (this.statusLineEl) this.statusLineEl.setText(`Switched active provider to ${c.provider} · ${c.model}.`);
      if (c.provider === "openai" && TriageCore.isLocalLLM(c)) {
        fetchAndPopulate({ silent: true });
      }
    });
    this.modelSel.addEventListener("change", async () => {
      if (this.running) return;
      const m = this.modelSel.value;
      const prov = this.plugin.settings.provider || "gemini";
      if (prov === "gemini") this.plugin.settings.geminiModel = m;
      else if (prov === "anthropic") this.plugin.settings.anthropicModel = m;
      else this.plugin.settings.openaiModel = m;
      await this.plugin.saveSettings();
      if (this.statusLineEl) this.statusLineEl.setText(`Switched active model to ${prov} · ${m}.`);
    });
    this.btnFetchModels.addEventListener("click", () => fetchAndPopulate({ silent: false }));

    // Overall Progress & Green Completion Panel
    this.progPanelEl = contentEl.createDiv({ cls: "tpt-batch-prog-panel" });
    this.progPanelEl.createDiv({ cls: "tpt-prog-kicker", text: "Triage Progress" });
    this.completeBannerEl = this.progPanelEl.createDiv({ cls: "tpt-complete-banner" });
    this.completeBannerEl.hidden = true;
    this.completeBadgeEl = this.completeBannerEl.createSpan({ cls: "tpt-complete-badge is-clickable", text: "✅ COMPLETE" });
    this.syncCompleteBadgeChimeState = (kind = "ok") => {
      if (!this.completeBadgeEl) return;
      const chimeIcon = this.plugin.settings.focusChimeEnabled ? " 🔔" : " 🔕";
      this.completeBadgeEl.setText(kind === "ok" ? `✅ COMPLETE${chimeIcon}` : `⚠️ FINISHED WITH ISSUES${chimeIcon}`);
      setObsTip(
        this.completeBadgeEl,
        this.plugin.settings.focusChimeEnabled
          ? "Studio Focus Chime ON (plays warm WebAudio Rhodes chord when batches finish — click to mute)"
          : "Studio Focus Chime muted (click to enable warm WebAudio Rhodes chord on batch completion)"
      );
    };
    this.completeBadgeEl.addEventListener("click", async () => {
      this.plugin.settings.focusChimeEnabled = !this.plugin.settings.focusChimeEnabled;
      await this.plugin.saveSettings();
      const isWarn = this.progPanelEl?.classList?.contains?.("is-complete-warn");
      this.syncCompleteBadgeChimeState(isWarn ? "warn" : "ok");
      if (this.plugin.settings.focusChimeEnabled) {
        this.plugin.playStudioFocusChime({ force: true });
        new Notice("🔔 Studio Focus Chime enabled for batch completion.");
      } else {
        new Notice("🔕 Studio Focus Chime muted.");
      }
    });
    this.completeTextEl = this.completeBannerEl.createSpan({ cls: "tpt-complete-text", text: "" });
    this.milestoneAphorismEl = this.completeBannerEl.createDiv({ cls: "tpt-milestone-aphorism" });
    this.milestoneAphorismEl.hidden = true;

    const progTop = this.progPanelEl.createDiv({ cls: "tpt-batch-prog-top" });
    const initialTriagedCount = targets.filter((t) => t.alreadyTriaged).length;
    this.statusLineEl = progTop.createSpan({
      text: !targets.length
        ? `No ${itemPlural} found.`
        : initialTriagedCount === targets.length
        ? `Ready — all ${targets.length} ${this.itemNoun}(s) are already triaged. Click 🎯 Re-Synthesize to reuse highlights with new Objectives/Model, or uncheck Skip.`
        : `Ready — ${targets.length} ${this.itemNoun}(s) queued${initialTriagedCount ? ` (${initialTriagedCount} already triaged)` : ""}.`,
    });
    this.elapsedEl = progTop.createSpan({ cls: "tpt-modal-desc", text: "00:00" });
    const progTrack = this.progPanelEl.createDiv({ cls: "tpt-bar-track" });
    this.progFillEl = progTrack.createDiv({ cls: "tpt-bar-fill" });

    const totRow = this.progPanelEl.createDiv({ cls: "tpt-batch-totals" });
    this.totEls = {
      done: this.makePill(totRow, "Done", `0/${targets.length}`),
      highlights: this.makePill(totRow, "Highlights", "0"),
      notes: this.makePill(totRow, "Notes", "0"),
      visuals: this.makePill(totRow, "Visuals", "0"),
      skipped: this.makePill(totRow, "Skipped", "0"),
      errors: this.makePill(totRow, "Errors", "0"),
    };
    this.preflightEl = this.progPanelEl.createDiv({ cls: "tpt-preflight-bar", text: "" });
    setObsTip(this.preflightEl, "Estimated LLM calls, tokens, runtime, and approximate API cost before starting (updated live as you change selection, model, mode, or pacing)");

    // Crash-Safe Batch Checkpoint Resume Banner (shown whenever an interrupted batch has remaining items)
    this.resumeBannerEl = contentEl.createDiv({ cls: "tpt-resume-banner" });
    this.resumeBannerEl.hidden = true;
    const cp = this.plugin.settings.lastBatchCheckpoint;
    if (cp && Array.isArray(cp.remainingPaths) && cp.remainingPaths.length > 0) {
      const remFiles = cp.remainingPaths
        .map((p) => this.app.vault.getAbstractFileByPath(p))
        .filter((f) => f instanceof TFile);
      if (remFiles.length > 0) {
        this.resumeBannerEl.hidden = false;
        this.resumeBannerEl.createSpan({
          cls: "tpt-resume-text",
          text: `⏯️ Interrupted batch (${cp.scope || "Previous run"} · ${String(cp.updatedAt || "").slice(0, 16).replace("T", " ")}) — ${remFiles.length} remaining`,
        });
        const rBtns = this.resumeBannerEl.createDiv({ cls: "tpt-resume-btns" });
        const btnRes = rBtns.createEl("button", { cls: "tpt-mini-btn tpt-resume-btn", text: `▶ Resume ${remFiles.length} Remaining` });
        btnRes.type = "button";
        btnRes.addEventListener("click", async () => {
          if (this.running) return;
          this.resumeBannerEl.hidden = true;
          this.rowsEl.empty();
          this.rows = [];
          for (const f of remFiles) {
            const ext = String(f.extension || "").toLowerCase();
            const tgt =
              ext === "md"
                ? await this.plugin.detectMarkdownTriageState(f)
                : Object.assign({ kind: "pdf" }, this.plugin.detectPdfTriageState(f));
            this.appendQueueRow(tgt);
          }
          if (cp.mode && this.modeSel) this.modeSel.value = cp.mode;
          this.syncQueueCapabilities();
          this.runBatch();
        });
        const btnDisc = rBtns.createEl("button", { cls: "tpt-mini-btn", text: "Discard" });
        btnDisc.type = "button";
        btnDisc.addEventListener("click", async () => {
          this.plugin.settings.lastBatchCheckpoint = null;
          await this.plugin.saveSettings();
          this.resumeBannerEl.hidden = true;
        });
      }
    }

    // Dedicated Frosted-Glass TRIAGE QUEUE Card (Orange accent → turns Emerald Green on completion!)
    this.queueCardEl = contentEl.createDiv({ cls: "tpt-queue-card" });
    this.queueCardEl.createDiv({ cls: "tpt-queue-kicker", text: "Triage Queue" });
    const qBar = this.queueCardEl.createDiv({ cls: "tpt-batch-qbar" });
    this.queueCountEl = qBar.createSpan({ cls: "tpt-profile-sublabel" });
    const qBtns = qBar.createDiv({ cls: "tpt-batch-qbtns" });
    this.btnAddToQueue = qBtns.createEl("button", { cls: "tpt-mini-btn tpt-add-queue-btn", text: "+ Add to Triage…" });
    setObsTip(this.btnAddToQueue, "Search and multi-select additional PDFs, Markdown notes, or folders from your vault to add to this Triage Queue without closing");
    this.btnClearTriage = qBtns.createEl("button", { cls: "tpt-mini-btn tpt-err-btn", text: "🗑️ Clear Triage (Selected)" });
    setObsTip(this.btnClearTriage, `Strip AI inline highlights and move untouched auto-generated triage summaries/Visual Books for checked ${itemPlural} to Obsidian Trash (preserves manual highlights and hand-edited canvases)`);
    this.btnSelAll = qBtns.createEl("button", { cls: "tpt-mini-btn", text: "Select All" });
    setObsTip(this.btnSelAll, `Check every ${this.itemNoun} in the queue`);
    this.btnSelUntriaged = qBtns.createEl("button", { cls: "tpt-mini-btn", text: "Untriaged Only" });
    setObsTip(this.btnSelUntriaged, `Check only ${itemPlural} that do not yet have AI triage outputs`);
    this.btnSelNone = qBtns.createEl("button", { cls: "tpt-mini-btn", text: "Select None" });
    setObsTip(this.btnSelNone, `Uncheck every ${this.itemNoun} in the queue`);

    this.rowsEl = this.queueCardEl.createDiv({ cls: "tpt-batch-rows" });
    this.rows = [];
    this.emptyQueueEl = null;

    for (const t of targets) {
      this.appendQueueRow(t);
    }

    if (!targets.length) {
      this.emptyQueueEl = this.rowsEl.createDiv({
        cls: "tpt-modal-desc",
        text: `No ${itemPlural} queued yet. Click "+ Add to Triage…" above to add PDFs, Markdown notes, or folders.`,
      });
    }

    // Scope Panel (Active Taxonomy Categories)
    this.scopeEl = contentEl.createDiv({ cls: "tpt-batch-config" });

    // Active Taxonomy Category Toggle Pills (checkbox-free sleek glowing dots)
    this.selectedSlots = new Set((taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));
    const slotsSub = this.scopeEl.createDiv({ cls: "tpt-batch-sub tpt-no-top-border" });
    const slotsHead = slotsSub.createDiv({ cls: "tpt-batch-prog-top" });
    const allSlots = taxonomy.slots || [];
    const slotTitleWrap = slotsHead.createDiv({ cls: "tpt-slot-title-wrap" });
    const slotLbl = slotTitleWrap.createSpan({
      cls: "tpt-profile-sublabel",
      text: `Active Taxonomy Categories (${this.selectedSlots.size}/${allSlots.length})`,
    });
    setObsTip(slotLbl, "Click any colored pill to include (glowing) or exclude (dimmed) that category");
    const syncBadgeWrap = slotTitleWrap.createSpan({ cls: "tpt-sync-badge-wrap" });
    const slotQuick = slotsHead.createDiv({ cls: "tpt-batch-qbtns" });
    const btnSlotAll = slotQuick.createEl("button", { cls: "tpt-mini-btn tpt-pill-link", text: "All" });
    const btnSlotNone = slotQuick.createEl("button", { cls: "tpt-mini-btn tpt-pill-link", text: "None" });
    const slotWrap = slotsSub.createDiv({ cls: "tpt-cat-pills" });
    let activeSlotList = allSlots.slice();
    const slotPillRefs = [];
    const syncSlotPills = () => {
      slotLbl.setText(`Active Taxonomy Categories (${this.selectedSlots.size}/${activeSlotList.length})`);
      for (const { num, btn } of slotPillRefs) {
        const active = this.selectedSlots.has(num);
        btn.toggleClass("is-active", active);
        btn.toggleClass("is-muted", !active);
        btn.setAttribute("aria-pressed", String(active));
      }
    };
    const renderSlotPillsFromTax = (taxObj) => {
      activeSlotList = (taxObj && taxObj.slots ? taxObj.slots : []).slice();
      slotWrap.empty();
      slotPillRefs.length = 0;
      for (const s of activeSlotList) {
        const num = String(s.num);
        const hex = s.hex || "#FFD400";
        const pill = slotWrap.createEl("button", { cls: "tpt-cat-pill" });
        pill.type = "button";
        setCssVar(pill, "--tpt-pill-border", hex);
        const dot = pill.createSpan({ cls: "tpt-cat-dot" });
        setCssVar(dot, "--tpt-swatch-color", hex);
        pill.createSpan({ text: s.name || `Slot ${num}` });
        setObsTip(pill, `${s.name || `Slot ${num}`}${s.label ? ` — ${s.label}` : ""} (click to include/exclude)`);
        pill.addEventListener("click", () => {
          if (this.running) return;
          if (this.selectedSlots.has(num)) this.selectedSlots.delete(num);
          else this.selectedSlots.add(num);
          syncSlotPills();
        });
        slotPillRefs.push({ num, btn: pill });
      }
      syncSlotPills();
    };
    const renderPaletteSyncBadge = () => {
      syncBadgeWrap.empty();
      const sync = this.plugin.getPaletteSyncStatus();
      const badge = syncBadgeWrap.createSpan({
        cls: `tpt-sync-badge is-${sync.status}`,
        text: sync.badgeText,
      });
      if (sync.diffs && sync.diffs.length) {
        setObsTip(
          badge,
          sync.diffs
            .map((d) => `Slot ${d.num}: local ${d.localHex || "—"} (${d.localName}) vs Note-Taker ${d.ntHex || "—"} (${d.ntName})`)
            .join("\n")
        );
      } else {
        setObsTip(badge, sync.badgeText);
      }
      if (sync.status === "drifted") {
        const syncBtn = syncBadgeWrap.createEl("button", { cls: "tpt-mini-btn tpt-sync-now-btn", text: "Sync Now" });
        syncBtn.type = "button";
        setObsTip(syncBtn, "Sync Triage palette immediately with Taxonomy Note-Taker and re-enable live inheritance");
        syncBtn.addEventListener("click", async () => {
          if (this.running) return;
          const updatedTax = await this.plugin.syncPaletteFromNoteTaker();
          renderSlotPillsFromTax(updatedTax);
          renderPaletteSyncBadge();
          if (typeof this.renderMdStyleSample === "function") this.renderMdStyleSample();
        });
      }
    };
    renderSlotPillsFromTax(taxonomy);
    renderPaletteSyncBadge();
    btnSlotAll.addEventListener("click", () => {
      if (this.running) return;
      for (const s of activeSlotList) this.selectedSlots.add(String(s.num));
      syncSlotPills();
    });
    btnSlotNone.addEventListener("click", () => {
      if (this.running) return;
      this.selectedSlots.clear();
      syncSlotPills();
    });

    // Multi-Color Research Objectives — Dedicated Rounded Card
    const preArmedIds = Array.isArray(this.opts.preArmedProfileIds) && this.opts.preArmedProfileIds.length
      ? new Set(this.opts.preArmedProfileIds.map((x) => String(x || "")).filter(Boolean))
      : null;
    this.selectedProfileIds = preArmedIds
      ? new Set(profiles.filter((p) => p && !p.archived && preArmedIds.has(String(p.id || ""))).map((p) => String(p.id || "")))
      : new Set(
          profiles.filter((p) => p && !p.archived && p.enabledInBatch !== false && p.enabled !== false).map((p) => String(p.id || ""))
        );
    this.objCardEl = contentEl.createDiv({ cls: "tpt-batch-config tpt-objectives-card" });
    const objSub = this.objCardEl.createDiv({ cls: "tpt-batch-sub tpt-no-top-border" });
    const objHead = objSub.createDiv({ cls: "tpt-batch-prog-top" });
    const objLbl = objHead.createSpan({ cls: "tpt-profile-sublabel tpt-obj-kicker", text: "🎯 Research Objectives / Project Lenses" });
    setObsTip(objLbl, "Checked Research Objectives generate color-coded 'Why It Matters' synthesis blocks grounded in each paper's verified evidence");
    const objBtns = objHead.createDiv({ cls: "tpt-batch-qbtns" });
    this.btnPresetsObj = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "📚 Browse Discipline Presets…" });
    setObsTip(this.btnPresetsObj, "Browse 5 zero-PII starter Methodology Packs (Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, Biomedical)");
    this.btnPresetsObj.addEventListener("click", () => {
      const prevIds = new Set(TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles).map((p) => p.id));
      this.plugin.openDisciplinePresetsModal((updated) => {
        this.renderObjectivesChips(updated, { autoSelectNew: true, prevIds });
      });
    });
    this.btnManageObj = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "⚙️ Manage / Create / Import Objectives…" });
    setObsTip(this.btnManageObj, "Open the full Research Objectives editor to create, edit, duplicate, archive, export, or import frameworks and Methodology Packs");
    const guideBtn = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "? Guide" });
    setObsTip(guideBtn, "Show a worked example explaining how Pass 1 highlights connect to Pass 2 Research Objective synthesis");
    guideBtn.addEventListener("click", () => new ObjectivesGuideModal(this.app).open());
    this.objWrapEl = objSub.createDiv({ cls: "tpt-batch-chips" });

    this.renderObjectivesChips = (list, { autoSelectNew = false, prevIds = null } = {}) => {
      const norm = TriageCore.normalizeResearchProfiles(list).filter((p) => !p.archived);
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
          text: "None configured yet — click “⚙️ Manage / Create / Import Objectives…” to add frameworks or working constructs.",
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
    this._syncFromCommandCenter = () => {
      if (this.running) return;
      const freshTax = this.plugin.resolveActiveTaxonomy();
      this.selectedSlots = new Set((freshTax.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));
      renderSlotPillsFromTax(freshTax);
      renderPaletteSyncBadge();
      const freshProfs = TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles);
      this.selectedProfileIds = new Set(
        freshProfs.filter((p) => p && !p.archived && p.enabledInBatch !== false && p.enabled !== false).map((p) => String(p.id || ""))
      );
      this.renderObjectivesChips(freshProfs);
      this.populateStudyPackSelect();
      if (typeof this.renderMdStyleSample === "function") this.renderMdStyleSample();
    };
    if (this.studyPackSel) {
      this.studyPackSel.addEventListener("change", async () => {
        if (this.running) return;
        const pickedId = this.studyPackSel.value;
        if (!pickedId) return;
        const pack = (this._availableStudyPacks || []).find((p) => p.id === pickedId);
        if (!pack) return;
        await this.plugin.installStudyPack(pack, "full");
        if (this.layoutSel && pack.batchDefaults?.layout) this.layoutSel.value = pack.batchDefaults.layout;
        if (this.themeSel && pack.batchDefaults?.theme) this.themeSel.value = pack.batchDefaults.theme;
        if (this.advisorBriefCb && pack.batchDefaults?.outputs) {
          this.advisorBriefCb.checked = Boolean(pack.batchDefaults.outputs.advisorBriefHtml);
        }
        if (this.defenseQaCb && pack.batchDefaults?.outputs) {
          this.defenseQaCb.checked = Boolean(pack.batchDefaults.outputs.defenseQADeck);
        }
        if (this.refiQdaCb && pack.batchDefaults?.outputs) {
          this.refiQdaCb.checked = Boolean(pack.batchDefaults.outputs.refiQdaBridge);
        }
        this._syncFromCommandCenter();
        new Notice(`📦 Armed Study Pack “${pack.name}” (previous workspace snapshotted).`);
      });
    }
    this._unsubCommandCenter = this.plugin.onCommandCenterChange(() => {
      this._syncFromCommandCenter();
    });
    this.btnManageObj.addEventListener("click", () => {
      const prevIds = new Set(TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles).map((p) => p.id));
      this.plugin.openResearchObjectivesModal((updated) => {
        this.renderObjectivesChips(updated, { autoSelectNew: true, prevIds });
      });
    });

    // Lower Control Deck directly above Start / Re-Synthesize (Outputs separated from Execution)
    this.cfgEl = contentEl.createDiv({ cls: "tpt-lower-deck" });

    const outDeck = this.cfgEl.createDiv({ cls: "tpt-deck-section tpt-deck-outputs" });
    this.outDeckLabelEl = outDeck.createDiv({
      cls: "tpt-deck-label",
      text: hasMarkdown ? "Markdown Coding Style & Visual Outputs" : "Outputs & Visual Book Style",
    });

    // When only PDFs are queued, keep Markdown Coding Style & Live Preview discoverable via a compact toggle bar
    this.showMdStyleWhenPdfOnly = false;
    this.mdStyleToggleBarEl = outDeck.createDiv({ cls: "tpt-note-style-toggle-bar" });
    this.mdStyleToggleBarEl.hidden = hasMarkdown;
    this.mdStyleToggleBarEl.createSpan({
      cls: "tpt-muted",
      text: "📝 Markdown Coding Style & Live Preview (PDF-only queue — PDFs use native color annotations; applies when .md notes are queued)",
    });
    this.mdStyleToggleBtnEl = this.mdStyleToggleBarEl.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn",
      text: "▸ Configure Note Defaults",
    });
    this.mdStyleToggleBtnEl.addEventListener("click", () => {
      this.showMdStyleWhenPdfOnly = !this.showMdStyleWhenPdfOnly;
      if (this.mdStyleSectionEl) this.mdStyleSectionEl.hidden = !this.hasMarkdown && !this.showMdStyleWhenPdfOnly;
      this.mdStyleToggleBtnEl.setText(this.showMdStyleWhenPdfOnly ? "▾ Hide Note Defaults" : "▸ Configure Note Defaults");
    });

    // Always build Markdown Coding Style deck (shown automatically when >=1 Markdown note is queued, or on-demand for PDF-only queues)
    this.mdStyleSectionEl = outDeck.createDiv({ cls: "tpt-md-style-deck" });
    this.mdStyleSectionEl.hidden = !hasMarkdown && !this.showMdStyleWhenPdfOnly;
    {
      const mdRow = this.mdStyleSectionEl.createDiv({ cls: "tpt-batch-cfg-row tpt-md-style-row" });
      const stLbl = mdRow.createEl("label", { cls: "tpt-batch-field" });
      setObsTip(stLbl, "How AI semantic highlights are styled directly inside Markdown notes");
      stLbl.createSpan({ text: "Style: " });
      this.mdStyleSel = stLbl.createEl("select");
      for (const [val, txt] of [
        ["layered", "✨ Layered (Highlight + Underline)"],
        ["highlight", "🖍️ Highlights"],
        ["text", "🎨 Text Color"],
        ["underline", "🖊️ Underlines"],
      ]) {
        const opt = this.mdStyleSel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.mdStyleSel.value = this.plugin.settings.mdHighlightStyle || "layered";

      const layModeLbl = mdRow.createEl("label", { cls: "tpt-batch-field" });
      setObsTip(layModeLbl, "Same-Color underlines anchor phrases in the matching highlight color; Cross-Code underlines overlapping secondary categories in a contrasting color");
      layModeLbl.createSpan({ text: "Layered: " });
      this.mdLayeredSel = layModeLbl.createEl("select");
      for (const [val, txt] of [
        ["same-color", "Same-Color Emphasis"],
        ["cross-code", "Cross-Category Dual-Code"],
      ]) {
        const opt = this.mdLayeredSel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.mdLayeredSel.value = this.plugin.settings.mdLayeredMode || "same-color";
      const syncMdLayerVis = () => {
        layModeLbl.hidden = this.mdStyleSel.value !== "layered";
      };
      this.mdStyleSel.addEventListener("change", syncMdLayerVis);
      syncMdLayerVis();

      const denLbl = mdRow.createEl("label", { cls: "tpt-batch-field" });
      setObsTip(denLbl, "Controls how much of each paragraph is highlighted (prevents rainbow walls of color)");
      denLbl.createSpan({ text: "Density: " });
      this.mdDensitySel = denLbl.createEl("select");
      for (const [val, txt] of [
        ["sparse", "Sparse (15–25%)"],
        ["balanced", "Balanced (30–45%)"],
        ["thorough", "Thorough (50–65%)"],
      ]) {
        const opt = this.mdDensitySel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.mdDensitySel.value = this.plugin.settings.mdHighlightDensity || "balanced";

      // Consistent 7-second Hover Sample Eye Icon beside Density (mirrors Note-Taker AI Zing bar)
      const eyeBtn = mdRow.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-batch-eye-btn", text: "👁" });
      setObsTip(eyeBtn, "Hover or click to pop up a 7-second Live Style Sample overlay (consistent with Note-Taker Zing bar)");

      // Spacious 2-Column Layout: Options stacked cleanly on the Left, Live Style Preview breathing on the Right
      const optPreviewGrid = this.mdStyleSectionEl.createDiv({ cls: "tpt-md-options-preview-grid" });
      const optionsCol = optPreviewGrid.createDiv({ cls: "tpt-md-options-col" });

      const tipLbl = optionsCol.createEl("label", { cls: "tpt-batch-check tpt-md-opt-item" });
      setObsTip(tipLbl, "Embed AI category + rationale in each span's hover tooltip (title attribute) with zero visible prose clutter");
      this.mdTipCb = tipLbl.createEl("input", { type: "checkbox" });
      this.mdTipCb.checked = this.plugin.settings.mdIncludeTooltips !== false;
      const tipCopy = tipLbl.createDiv({ cls: "tpt-md-opt-copy" });
      tipCopy.createSpan({ cls: "tpt-md-opt-title", text: "💬 Hover Rationales" });
      tipCopy.createSpan({ cls: "tpt-md-opt-hint", text: "Tooltip category + reason" });

      const layerManLbl = optionsCol.createEl("label", { cls: "tpt-batch-check tpt-md-opt-item" });
      setObsTip(layerManLbl, "Allow AI coding to layer orthogonally (e.g., colored underline over manual highlight, or highlight inside manual text color) without modifying or deleting your existing manual highlights");
      this.mdPermitLayerCb = layerManLbl.createEl("input", { type: "checkbox" });
      this.mdPermitLayerCb.checked = !!this.plugin.settings.mdPermitLayering;
      const layerCopy = layerManLbl.createDiv({ cls: "tpt-md-opt-copy" });
      layerCopy.createSpan({ cls: "tpt-md-opt-title", text: "🔀 Layer Over Manual" });
      layerCopy.createSpan({ cls: "tpt-md-opt-hint", text: "Preserve existing manual colors" });

      // Live Visual Sample Preview on the Right reflecting Style / Layered / Density with active palette colors
      const sampleBox = optPreviewGrid.createDiv({ cls: "tpt-md-sample-box" });
      const sampleHead = sampleBox.createDiv({ cls: "tpt-md-sample-head" });
      const sampleText = sampleBox.createDiv({ cls: "tpt-md-sample-text" });
      const sampleFoot = sampleBox.createDiv({ cls: "tpt-md-sample-foot" });
      const activeSlots = (taxonomy.slots || []).filter((s) => s && s.enabled !== false);
      const slotA = activeSlots[0] || { num: 1, name: "Core Claim", hex: "#FFD400" };
      const slotB = activeSlots[3] || activeSlots[1] || { num: 4, name: "Methods & Evidence", hex: "#3B82F6" };
      const slotC = activeSlots[2] || activeSlots[1] || { num: 3, name: "Gaps & Tension", hex: "#EF4444" };
      const hexRgba = (hex, a) => {
        const c = String(hex || "#FFD400").replace("#", "");
        if (c.length !== 6) return `rgba(255, 212, 0, ${a})`;
        const r = parseInt(c.slice(0, 2), 16);
        const g = parseInt(c.slice(2, 4), 16);
        const b = parseInt(c.slice(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      };
      const populateSampleContent = (headEl, bodyEl, footEl) => {
        const st = this.mdStyleSel.value;
        const lm = this.mdLayeredSel.value;
        const den = this.mdDensitySel.value;
        const modeTag =
          st === "layered"
            ? lm === "cross-code"
              ? `✨ Layered · ⇄ Cross-Code · ${den}`
              : `✨ Layered · == Same-Color · ${den}`
            : `${st === "highlight" ? "🖍️ Highlights" : st === "text" ? "🎨 Text Color" : "🖊️ Underlines"} · ${den}`;
        headEl.setText(`LIVE STYLE PREVIEW — ${modeTag.toUpperCase()}`);
        bodyEl.empty();

        const makeSpan = (parent, text, slot, role) => {
          const sp = parent.createSpan({ cls: "tpt-sample-span", text });
          if (role === "hl" || role === "layered-base") {
            sp.addClass("is-hl");
            setCssVar(sp, "--tpt-sample-bg", hexRgba(slot.hex, 0.28));
          } else if (role === "text") {
            sp.addClass("is-text");
            setCssVar(sp, "--tpt-sample-fg", slot.hex);
          } else if (role === "ul") {
            sp.addClass("is-ul");
            setCssVar(sp, "--tpt-sample-ul", slot.hex);
          }
          setObsTip(sp, `${slot.name} (Slot ${slot.num})`);
          return sp;
        };

        bodyEl.appendText("In this study, ");
        if (st === "layered") {
          const wrap = makeSpan(bodyEl, "", slotA, "layered-base");
          wrap.appendText("provenance cues ");
          makeSpan(
            wrap,
            lm === "cross-code" ? "shape empirical trust" : "shape authenticity judgments",
            lm === "cross-code" ? slotB : slotA,
            "ul"
          );
          wrap.appendText(" across observers");
        } else {
          makeSpan(bodyEl, "provenance cues shape authenticity judgments", slotA, st === "highlight" ? "hl" : st === "text" ? "text" : "ul");
        }

        if (den === "sparse") {
          bodyEl.appendText(", while qualitative field studies remain under-explored.");
        } else if (den === "balanced") {
          bodyEl.appendText(", while ");
          makeSpan(
            bodyEl,
            "qualitative field studies remain scarce",
            slotC,
            st === "highlight" || st === "layered" ? "hl" : st === "text" ? "text" : "ul"
          );
          bodyEl.appendText(" across domains.");
        } else {
          bodyEl.appendText(" (");
          makeSpan(
            bodyEl,
            "N = 240, p < .01",
            slotB,
            st === "text" ? "text" : st === "underline" ? "ul" : "hl"
          );
          bodyEl.appendText("), yet ");
          makeSpan(
            bodyEl,
            "longitudinal replication remains absent",
            slotC,
            st === "highlight" || st === "layered" ? "hl" : st === "text" ? "text" : "ul"
          );
          bodyEl.appendText(".");
        }

        if (footEl) {
          footEl.empty();
          const shownKeys =
            den === "sparse" && !(st === "layered" && lm === "cross-code")
              ? [slotA]
              : st === "layered" && lm === "cross-code"
              ? den === "sparse"
                ? [slotA, slotB]
                : [slotA, slotB, slotC]
              : den === "thorough"
              ? [slotA, slotB, slotC]
              : [slotA, slotC];
          const seen = new Set();
          for (const sl of shownKeys) {
            if (!sl || seen.has(sl.num)) continue;
            seen.add(sl.num);
            const chip = footEl.createSpan({ cls: "tpt-md-sample-key" });
            const dot = chip.createSpan({ cls: "tpt-swatch-dot" });
            setCssVar(dot, "--tpt-dot-color", sl.hex || "#FFD400");
            chip.appendText(sl.name || `Slot ${sl.num}`);
          }
        }
      };

      const hideEyePopover = () => {
        if (this._eyeFadeTimer) { window.clearTimeout(this._eyeFadeTimer); this._eyeFadeTimer = null; }
        if (this._eyeRemoveTimer) { window.clearTimeout(this._eyeRemoveTimer); this._eyeRemoveTimer = null; }
        if (this._eyePopoverEl) { this._eyePopoverEl.remove(); this._eyePopoverEl = null; }
        eyeBtn.removeClass("is-active");
      };
      this._hideEyePopover = hideEyePopover;

      const showEyePopover = (autoFadeMs = 7000) => {
        hideEyePopover();
        const doc = eyeBtn.ownerDocument || document;
        const win = doc.defaultView || window;
        const pop = doc.createElement("div");
        pop.className = "tpt-batch-eye-popover";
        const pHeadRow = pop.createDiv({ cls: "tpt-batch-eye-headrow" });
        const pHead = pHeadRow.createDiv({ cls: "tpt-md-sample-head" });
        const pClose = pHeadRow.createEl("button", { type: "button", cls: "tpt-batch-eye-close", text: "×" });
        pClose.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); hideEyePopover(); });
        const pBody = pop.createDiv({ cls: "tpt-md-sample-text" });
        const pFoot = pop.createDiv({ cls: "tpt-md-sample-foot" });
        populateSampleContent(pHead, pBody, pFoot);

        const scheduleFade = (ms) => {
          if (this._eyeFadeTimer) window.clearTimeout(this._eyeFadeTimer);
          if (this._eyeRemoveTimer) window.clearTimeout(this._eyeRemoveTimer);
          this._eyeFadeTimer = window.setTimeout(() => {
            if (this._eyePopoverEl !== pop) return;
            pop.addClass("is-fading");
            this._eyeRemoveTimer = window.setTimeout(() => {
              if (this._eyePopoverEl === pop) hideEyePopover();
            }, 360);
          }, ms);
        };
        pop.addEventListener("mouseenter", () => {
          if (this._eyeFadeTimer) { window.clearTimeout(this._eyeFadeTimer); this._eyeFadeTimer = null; }
          if (this._eyeRemoveTimer) { window.clearTimeout(this._eyeRemoveTimer); this._eyeRemoveTimer = null; }
          pop.removeClass("is-fading");
        });
        pop.addEventListener("mouseleave", () => scheduleFade(2800));

        doc.body.appendChild(pop);
        this._eyePopoverEl = pop;
        eyeBtn.addClass("is-active");
        const br = eyeBtn.getBoundingClientRect();
        const pw = pop.offsetWidth || 380;
        const ph = pop.offsetHeight || 110;
        const left = Math.max(10, Math.min(win.innerWidth - pw - 10, br.left + br.width / 2 - pw / 2));
        let top = br.top - ph - 8;
        if (top < 10) top = Math.min(win.innerHeight - ph - 10, br.bottom + 8);
        pop.style.left = `${Math.round(left)}px`;
        pop.style.top = `${Math.round(top)}px`;
        scheduleFade(autoFadeMs);
      };

      eyeBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (this._eyePopoverEl) hideEyePopover();
        else showEyePopover(7000);
      });
      eyeBtn.addEventListener("mouseenter", () => {
        if (!this._eyePopoverEl) showEyePopover(7000);
      });

      const renderSamplePreview = () => {
        populateSampleContent(sampleHead, sampleText, sampleFoot);
        if (this._eyePopoverEl) showEyePopover(7000);
      };
      this.mdStyleSel.addEventListener("change", renderSamplePreview);
      this.mdLayeredSel.addEventListener("change", renderSamplePreview);
      this.mdDensitySel.addEventListener("change", renderSamplePreview);
      renderSamplePreview();
    }

    const row2 = outDeck.createDiv({ cls: "tpt-batch-cfg-row" });
    const excLbl = row2.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(excLbl, "Generate an editable Excalidraw Visual Book canvas (.excalidraw.md) in your vault");
    this.excCb = excLbl.createEl("input", { type: "checkbox" });
    this.excCb.checked = hasExcalidraw ? this.plugin.settings.visualBookEnabledInPreview !== false : false;
    excLbl.createSpan({ text: hasExcalidraw ? "🎨 Excalidraw (.excalidraw.md)" : "🎨 Excalidraw (plugin not installed)" });

    const pdfLbl = row2.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(pdfLbl, "Export a crisp, infinitely scalable single-page vector PDF Visual Book (.pdf) that opens natively in Obsidian");
    this.pdfCb = pdfLbl.createEl("input", { type: "checkbox" });
    this.pdfCb.checked = !hasExcalidraw ? true : !!this.plugin.settings.visualBookAlsoExportPdf;
    pdfLbl.createSpan({ text: "📄 Shareable PDF (.pdf)" });

    const layField = row2.createDiv({ cls: "tpt-batch-field tpt-layout-field" });
    const layTxt = layField.createSpan({ text: "Layout:" });
    setObsTip(layTxt, "Hover or click 👁 to visually preview Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck");
    this.layoutSel = layField.createEl("select");
    setObsTip(this.layoutSel, "Choose Visual Book diagram layout: Scholarly Bento (grid), Concept Hub (radial), Research Flow (pipeline), or 16:9 Seminar Slide Deck");
    for (const [val, txt] of [
      ["bento", "Scholarly Bento"],
      ["radial", "Concept Hub"],
      ["flow", "Research Flow"],
      ["slides", "🎞️ Seminar Slide Deck (16:9)"],
    ]) {
      const opt = this.layoutSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.layoutSel.value = this.plugin.settings.visualBookLayout || "bento";
    const eyeBtn = layField.createEl("button", { cls: "tpt-mini-btn tpt-eye-btn", text: "👁" });
    setObsTip(eyeBtn, "Hover or click to preview Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck layouts");
    const layoutPop = layField.createDiv({ cls: "tpt-layout-popover" });
    layoutPop.hidden = true;
    this.bindLayoutPreviewPopover(layField, layoutPop, eyeBtn);

    const thmLbl = row2.createEl("label", { cls: "tpt-batch-field" });
    setObsTip(thmLbl, "Choose Auto, Dark, Light, or unlocked Atelier Collector themes for Visual Books");
    thmLbl.createSpan({ text: "Theme: " });
    this.themeSel = thmLbl.createEl("select");
    this.populateThemeSelect = () => {
      if (!this.themeSel) return;
      const cur = this.themeSel.value || this.plugin.settings.visualBookTheme || "auto";
      this.themeSel.empty();
      const opts = this.plugin.getVisualBookThemeOptions({ shortAuto: true, currentTheme: cur });
      const valid = new Set(opts.map(([v]) => v));
      for (const [val, txt] of opts) {
        const opt = this.themeSel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.themeSel.value = valid.has(cur) ? cur : "auto";
    };
    this.populateThemeSelect();

    const rowDocs = outDeck.createDiv({ cls: "tpt-batch-cfg-row" });
    const visKeyLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(visKeyLbl, "Embed a compact Color Taxonomy Key legend card inside generated Visual Books");
    this.visKeyCb = visKeyLbl.createEl("input", { type: "checkbox" });
    this.visKeyCb.checked = !!this.plugin.settings.visualBookIncludeTaxonomyKey;
    visKeyLbl.createSpan({ text: "🎨 Color Key in Visuals" });

    const visBriefLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(visBriefLbl, "Embed your Research Objective framework brief card inside generated Visual Books");
    this.visBriefCb = visBriefLbl.createEl("input", { type: "checkbox" });
    this.visBriefCb.checked = !!this.plugin.settings.visualBookIncludeObjectiveBrief;
    visBriefLbl.createSpan({ text: "📋 Objective Brief in Visuals" });

    const repLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(repLbl, "Automatically save a Full Batch Triage Run Report (.md) with model details, Self-Audit table, PRISMA scorecard, and reloadable Methodology Pack");
    this.saveReportCb = repLbl.createEl("input", { type: "checkbox" });
    this.saveReportCb.checked = this.plugin.settings.saveBatchReportMd !== false;
    repLbl.createSpan({ text: "📊 Save Triage Report (.md)" });

    const matLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(matLbl, "Emit Living Literature Matrix (.csv + Obsidian .base database) and vector PRISMA Screening Summary (.svg) in _Triage_Reports/");
    this.exportMatrixCb = matLbl.createEl("input", { type: "checkbox" });
    this.exportMatrixCb.checked = this.plugin.settings.exportLiteratureMatrix !== false;
    matLbl.createSpan({ text: "🗂️ Literature Matrix (.base/.csv) + PRISMA SVG" });

    const fmLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(fmLbl, "Non-destructively upsert tpt_reading_tier, tpt_thesis, tpt_methods, tpt_findings_count, tpt_open_gaps & tpt_lens_alignment into note YAML frontmatter");
    this.hydrateFmCb = fmLbl.createEl("input", { type: "checkbox" });
    this.hydrateFmCb.checked = this.plugin.settings.hydrateFrontmatter !== false;
    fmLbl.createSpan({ text: "🏷️ Hydrate Frontmatter" });

    const htmlBriefLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(htmlBriefLbl, "Save a 100% offline OLED dark-mode interactive Advisor / Committee HTML Brief (.html) with clickable slot filter pills, live search, PRISMA summary, and zoomable embedded SVG Visual Book");
    this.exportHtmlBriefCb = htmlBriefLbl.createEl("input", { type: "checkbox" });
    this.exportHtmlBriefCb.checked = !!this.plugin.settings.exportAdvisorBriefHtml;
    htmlBriefLbl.createSpan({ text: "🌐 Export Standalone HTML Brief (.html)" });

    const qaLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(qaLbl, "Generate verbatim-grounded Qualifying Exam / Defense / Viva Q&A Deck (Obsidian Spaced Repetition .md + Anki .tsv) strictly anchored to surviving Pass 1 highlight IDs and page citations");
    this.exportDefenseQACb = qaLbl.createEl("input", { type: "checkbox" });
    this.exportDefenseQACb.checked = !!this.plugin.settings.exportDefenseQADeck;
    qaLbl.createSpan({ text: "🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv)" });

    const refiLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(refiLbl, "Save a standards-compliant REFI-QDA 1.0 project archive (.qdpx) for NVivo, ATLAS.ti, MAXQDA, and Taguette alongside a flat Coded Excerpts CSV (.csv) in _Triage_Reports/");
    this.exportRefiQdaCb = refiLbl.createEl("input", { type: "checkbox" });
    this.exportRefiQdaCb.checked = !!this.plugin.settings.exportRefiQdaBridge;
    refiLbl.createSpan({ text: "🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)" });

    const runDeck = this.cfgEl.createDiv({ cls: "tpt-deck-section tpt-deck-run" });
    runDeck.createDiv({ cls: "tpt-deck-label", text: "Run Execution" });
    const row1 = runDeck.createDiv({ cls: "tpt-batch-cfg-row" });

    const modeLbl = row1.createEl("label", { cls: "tpt-batch-field" });
    setObsTip(modeLbl, "Choose whether to run full Pass 1 + Pass 2, fast Pass 2 Re-Synthesize (reusing existing quotes), Summary only, or Visuals only");
    modeLbl.createSpan({ text: "Mode: " });
    this.modeSel = modeLbl.createEl("select");
    this.rebuildModeOptions(this.opts.modeHint || (allMarkdown ? "inline-only" : "summary+visuals"));
    this.modeSel.addEventListener("change", () => {
      const isResynth = this.modeSel.value === "resynthesize-objectives";
      if (this.skipCb && !this.running) this.skipCb.disabled = isResynth;
      this.updateQueueHeader();
    });

    const delayLbl = row1.createEl("label", { cls: "tpt-batch-field" });
    const delayTip = `Pause duration inserted between consecutive ${itemPlural} to avoid cloud API rate limits (HTTP 429). Use 0s for local Ollama, 2s+ for cloud APIs.`;
    setObsTip(delayLbl, delayTip);
    delayLbl.createSpan({ text: "Pacing: " });
    this.delaySel = delayLbl.createEl("select");
    setObsTip(this.delaySel, delayTip);
    for (const [val, txt] of [
      ["0", "0s (Local / Ollama)"],
      ["1000", `1s between ${itemPlural}`],
      ["2000", `2s between ${itemPlural} (Cloud)`],
      ["4000", "4s (Conservative)"],
    ]) {
      const opt = this.delaySel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.delaySel.value = TriageCore.isLocalLLM(cfg) ? "0" : "2000";

    const skipLbl = row1.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(skipLbl, "When checked, full runs skip files that already have AI highlights, triage summaries, or visuals. Uncheck to re-run, or click 🎯 Re-Synthesize.");
    this.skipCb = skipLbl.createEl("input", { type: "checkbox" });
    this.skipCb.checked = true;
    this.skipLblTextEl = skipLbl.createSpan({ text: allMarkdown ? "⏭ Skip already-triaged notes" : hasMarkdown ? "⏭ Skip already-triaged files" : "⏭ Skip already-triaged PDFs" });

    // Footer Actions
    const footer = contentEl.createDiv({ cls: "tpt-batch-footer" });
    const leftActs = footer.createDiv({ cls: "tpt-batch-acts" });
    if (typeof this.opts.onSingleInteractivePreview === "function") {
      this.btnSinglePreview = leftActs.createEl("button", { text: "🔍 Step-by-Step Preview…" });
      setObsTip(this.btnSinglePreview, "Run Pass 1 first and inspect or accept/reject individual highlights one-by-one before saving");
      this.btnSinglePreview.addEventListener("click", () => {
        if (this.running) return;
        this.close();
        this.opts.onSingleInteractivePreview();
      });
    }
    this.btnPause = leftActs.createEl("button", { text: "⏸ Pause" });
    this.btnPause.hidden = true;
    this.btnStop = leftActs.createEl("button", { cls: "mod-warning", text: "⏹ Stop" });
    this.btnStop.hidden = true;
    this.btnRetry = leftActs.createEl("button", { text: "↻ Retry Failed" });
    this.btnRetry.hidden = true;
    this.btnOpenReport = leftActs.createEl("button", { text: "📄 Open Triage Report" });
    this.btnOpenReport.hidden = true;
    this.lastSavedReportPath = "";
    this.btnOpenReport.addEventListener("click", async () => {
      if (this.lastSavedReportPath) {
        await this.app.workspace.openLinkText(this.lastSavedReportPath, "", true);
      }
    });

    this.btnOpenMatrix = leftActs.createEl("button", { text: "🗂️ Open Matrix (.base)" });
    this.btnOpenMatrix.hidden = true;
    this.lastSavedBasePath = "";
    this.btnOpenMatrix.addEventListener("click", async () => {
      if (this.lastSavedBasePath) {
        await this.app.workspace.openLinkText(this.lastSavedBasePath, "", true);
      }
    });

    this.btnExportNotebookLM = leftActs.createEl("button", { text: "📚 NotebookLM Packet (.md)" });
    this.btnExportNotebookLM.hidden = true;
    setObsTip(this.btnExportNotebookLM, "Export clean flat Markdown stripping UI callout chrome while strictly preserving [p. X | @citekey] verbatim anchors");
    this.lastBatchItems = [];
    this.lastBatchTaxonomy = null;
    this.lastBatchScope = "";
    this.btnExportNotebookLM.addEventListener("click", async () => {
      if (!this.lastBatchItems.length) return;
      try {
        const hasLens = this.lastBatchItems.some((it) => {
          const list = it.synthesis?.projectConnectionsList || it.plan?.projectConnectionsList || [];
          return list.some((blk) => Array.isArray(blk.items) && blk.items.length);
        });
        const file = await this.plugin.saveNotebookLMPacketMarkdown({
          items: this.lastBatchItems,
          taxonomy: this.lastBatchTaxonomy || this.plugin.resolveActiveTaxonomy(),
          scopeName: this.lastBatchScope || "Batch Synthesis",
          groupBy: hasLens ? "lens" : "slot",
          openAfter: true,
        });
        new Notice(`Saved NotebookLM Anchor Packet: ${file.path}`);
      } catch (e) {
        new Notice(`NotebookLM export failed: ${e.message}`);
      }
    });

    this.btnExportHtmlBrief = leftActs.createEl("button", { text: "🌐 Advisor Brief (.html)" });
    this.btnExportHtmlBrief.hidden = true;
    setObsTip(this.btnExportHtmlBrief, "Export a 100% offline interactive Advisor / Committee HTML Brief (.html) with OLED dark default, Light toggle, slot filters, search, and zoomable SVG Visual Book");
    this.lastBatchReportData = null;
    this.btnExportHtmlBrief.addEventListener("click", async () => {
      if (!this.lastBatchReportData) return;
      try {
        const allItems = Array.isArray(this.lastBatchReportData.items) ? this.lastBatchReportData.items : [];
        const doneItems = allItems.filter((it) => it && it.status === "done");
        const singleMode = doneItems.length === 1 && allItems.length === 1;
        const file = await this.plugin.saveAdvisorBriefHTML(
          singleMode ? doneItems[0] : this.lastBatchReportData,
          {
            scopeName: singleMode ? doneItems[0].title || this.lastBatchScope || "Document" : this.lastBatchScope || "Batch Triage",
            isBatch: !singleMode,
            layout: this.lastBatchReportData.layout || this.plugin.settings.visualBookLayout || "bento",
            theme: this.lastBatchReportData.theme || this.plugin.settings.visualBookTheme || "dark",
            taxonomy: this.lastBatchTaxonomy || this.plugin.resolveActiveTaxonomy(),
            activeProfiles: this.lastBatchReportData.activeProfiles || [],
            provider: this.lastBatchReportData.provider || "",
            model: this.lastBatchReportData.model || "",
          }
        );
        new Notice(`Saved Standalone Advisor Brief: ${file.path}`);
      } catch (e) {
        new Notice(`HTML Brief export failed: ${e.message}`);
      }
    });

    this.btnExportDefenseQA = leftActs.createEl("button", { text: "🎓 Defense Q&A (.md / .tsv)" });
    this.btnExportDefenseQA.hidden = true;
    setObsTip(this.btnExportDefenseQA, "Export verbatim-grounded Qualifying Exam / Defense / Viva Q&A Deck as Obsidian Spaced Repetition Markdown (.md) and Anki (.tsv)");
    this.btnExportDefenseQA.addEventListener("click", async () => {
      if (!this.lastBatchItems.length) return;
      try {
        const res = await this.plugin.saveDefenseQADeckFiles(
          { items: this.lastBatchItems },
          {
            scopeName: this.lastBatchScope || "Batch Defense Prep",
            taxonomy: this.lastBatchTaxonomy || this.plugin.resolveActiveTaxonomy(),
            activeProfiles: this.lastBatchReportData?.activeProfiles || [],
            useLlm: false,
            openAfter: true,
          }
        );
        new Notice(`Saved Defense Q&A Deck (${res.deck.cards.length} cards): ${res.mdFile.path} & ${res.tsvFile.path}`);
      } catch (e) {
        new Notice(`Defense Q&A export failed: ${e.message}`);
      }
    });

    this.btnExportRefiQda = leftActs.createEl("button", { text: "🔬 REFI-QDA (.qdpx / .csv)" });
    this.btnExportRefiQda.hidden = true;
    setObsTip(this.btnExportRefiQda, "Export a standards-compliant REFI-QDA 1.0 project (.qdpx) for NVivo, ATLAS.ti, MAXQDA & Taguette plus a flat Coded Excerpts table (.csv) to your vault export folder");
    this.btnExportRefiQda.addEventListener("click", async () => {
      if (!this.lastBatchItems.length) return;
      try {
        const res = await this.plugin.saveRefiQdaBridgeFiles(
          { items: this.lastBatchItems },
          {
            scopeName: this.lastBatchScope || "Batch QDA Project",
            taxonomy: this.lastBatchTaxonomy || this.plugin.resolveActiveTaxonomy(),
            activeProfiles: this.lastBatchReportData?.activeProfiles || [],
          }
        );
        new Notice(
          `Saved REFI-QDA Bridge (${res.qdpxRes.stats.selectionCount} selections, ${res.rows.length} excerpts): ${res.qdpxFile.path} & ${res.csvFile.path}`
        );
      } catch (e) {
        new Notice(`REFI-QDA export failed: ${e.message}`);
      }
    });

    const rightActs = footer.createDiv({ cls: "tpt-batch-acts" });
    this.btnClose = rightActs.createEl("button", { text: "Close" });
    this.btnResynth = rightActs.createEl("button", { cls: "tpt-resynth-btn", text: "🎯 Re-Synthesize" });
    this.btnResynth.hidden = true;
    this.btnStart = rightActs.createEl("button", { cls: "mod-cta", text: "▶ Start Batch" });

    this.skipCb.addEventListener("change", () => this.updateQueueHeader());
    this.btnAddToQueue.addEventListener("click", () => {
      if (this.running) return;
      this.openAddToQueuePicker();
    });
    this.btnClearTriage.addEventListener("click", async () => {
      if (this.running) return;
      const checkedRows = this.rows.filter((r) => r.checked);
      if (!checkedRows.length) return;
      this.btnClearTriage.disabled = true;
      try {
        const res = await this.plugin.runInteractiveClearAllTriage(
          checkedRows.map((r) => r.target.file),
          `${checkedRows.length} selected queue ${this.itemNoun}${checkedRows.length === 1 ? "" : "s"}`
        );
        if (res && !res.cancelled) {
          for (const r of checkedRows) {
            const fresh =
              r.target.kind === "markdown"
                ? await this.plugin.detectMarkdownTriageState(r.target.file)
                : this.plugin.detectPdfTriageState(r.target.file);
            Object.assign(r.target, fresh);
            if (!r.target.alreadyTriaged && r.badgeEl) {
              r.badgeEl.remove();
              r.badgeEl = null;
            }
            this.setRowState(r, "queued", "⏳ Queued", res.deletedTotal > 0 ? "Triage cleared — ready to re-run" : "", 0);
          }
          this.statusLineEl.setText(
            res.deletedTotal > 0
              ? `Cleared ${res.deletedTotal} AI triage item(s)${res.keptHandEdited ? ` (${res.keptHandEdited} hand-edited canvas preserved)` : ""} — ready to re-run.`
              : `No untouched AI triage outputs found for ${checkedRows.length} selected ${this.itemNoun}(s).`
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
    this.btnResynth.addEventListener("click", () => {
      if (this.running) return;
      const triagedRows = this.rows.filter((r) => r.checked && r.target.alreadyTriaged);
      if (!triagedRows.length) return;
      if (this.modeSel) this.modeSel.value = "resynthesize-objectives";
      if (this.skipCb) this.skipCb.disabled = true;
      this.updateQueueHeader();
      this.runBatch(triagedRows);
    });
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

  appendQueueRow(t) {
    if (!this.rowsEl || !t?.file) return null;
    if (this.emptyQueueEl) {
      this.emptyQueueEl.remove();
      this.emptyQueueEl = null;
    }
    const rowEl = this.rowsEl.createDiv({ cls: "tpt-brow is-queued" });
    const top = rowEl.createDiv({ cls: "tpt-brow-top" });
    const cb = top.createEl("input", { type: "checkbox" });
    cb.checked = true;
    const meta = top.createDiv({ cls: "tpt-brow-meta" });
    const titleEl = meta.createDiv({ cls: "tpt-brow-title", text: t.file.basename });
    setObsTip(titleEl, t.file.path);
    meta.createDiv({ cls: "tpt-brow-sub", text: t.file.path });
    if (t.kind === "markdown") {
      const mdPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-md", text: "MD" });
      setObsTip(mdPill, "Markdown note");
    }
    let badgeEl = null;
    if (t.alreadyTriaged) {
      badgeEl = top.createSpan({ cls: "tpt-batch-badge is-triaged", text: "Triaged" });
      const parts = [];
      if (t.hasInlineAI) parts.push("Inline AI highlights");
      if (t.hasSummary) parts.push("Summary block/note");
      if (t.hasExcalidraw) parts.push("Excalidraw");
      if (t.hasPdfVisual) parts.push("PDF Visual Book");
      setObsTip(badgeEl, `Existing: ${parts.join(", ")}`);
    }
    const tierBadgeEl = top.createSpan({ cls: "tpt-tier-pill" });
    tierBadgeEl.hidden = true;
    const auditBtnEl = top.createEl("button", { cls: "tpt-mini-btn tpt-audit-btn" });
    auditBtnEl.hidden = true;
    const statusEl = top.createSpan({ cls: "tpt-brow-status", text: "⏳ Queued" });
    const errBtnEl = top.createEl("button", { cls: "tpt-mini-btn tpt-err-btn", text: "Details…" });
    errBtnEl.hidden = true;
    const rmBtnEl = top.createEl("button", { cls: "tpt-mini-btn tpt-brow-rm", text: "×" });
    setObsTip(rmBtnEl, "Remove from queue (does not delete file from vault)");

    const bottom = rowEl.createDiv({ cls: "tpt-brow-bottom" });
    const rTrack = bottom.createDiv({ cls: "tpt-brow-bar-track" });
    const progFillEl = rTrack.createDiv({ cls: "tpt-brow-bar-fill" });
    const sparkEl = bottom.createDiv({ cls: "tpt-row-sparkbar" });
    sparkEl.hidden = true;
    const detailEl = bottom.createSpan({ cls: "tpt-brow-detail", text: "" });

    const rec = {
      target: t,
      checked: true,
      state: "queued",
      errorInfo: null,
      auditInfo: null,
      rowEl,
      cbEl: cb,
      badgeEl,
      tierBadgeEl,
      auditBtnEl,
      statusEl,
      errBtnEl,
      rmBtnEl,
      progFillEl,
      sparkEl,
      detailEl,
    };
    auditBtnEl.addEventListener("click", () => {
      if (rec.auditInfo) new AuditDetailsModal(this.app, t.file.basename, rec.auditInfo).open();
    });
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
    rmBtnEl.addEventListener("click", () => {
      if (this.running) return;
      const idx = this.rows.indexOf(rec);
      if (idx >= 0) this.rows.splice(idx, 1);
      rowEl.remove();
      if (!this.rows.length && this.rowsEl) {
        this.emptyQueueEl = this.rowsEl.createDiv({
          cls: "tpt-modal-desc",
          text: 'Queue is empty. Click "+ Add to Triage…" above to add PDFs, Markdown notes, or folders.',
        });
      }
      this.syncQueueCapabilities();
    });
    this.rows.push(rec);
    return rec;
  }

  rebuildModeOptions(preferredVal) {
    if (!this.modeSel) return;
    const prev = preferredVal || this.modeSel.value;
    this.modeSel.empty();
    const modeOptions = this.hasMarkdown
      ? [
          ["inline-only", "✨ Inline Markdown Highlights Only (Zing Notes)"],
          ["inline+summary", "✨ Inline Highlights + Summary Callout / Visuals"],
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
        ]
      : [
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Summary Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
        ];
    for (const [val, txt] of modeOptions) {
      const opt = this.modeSel.createEl("option", { text: txt });
      opt.value = val;
    }
    const valid = modeOptions.some(([v]) => v === prev);
    this.modeSel.value = valid ? prev : this.allMarkdown ? "inline-only" : "summary+visuals";
  }

  syncQueueCapabilities({ addedCount = 0 } = {}) {
    const targets = this.rows.map((r) => r.target);
    this.hasMarkdown = targets.some((t) => t.kind === "markdown");
    this.allMarkdown = targets.length > 0 && targets.every((t) => t.kind === "markdown");
    this.itemNoun = this.allMarkdown ? "note" : this.hasMarkdown ? "file" : "PDF";
    const itemPlural = this.allMarkdown ? "notes" : this.hasMarkdown ? "files" : "PDFs";

    if (this.mdStyleToggleBarEl) this.mdStyleToggleBarEl.hidden = this.hasMarkdown;
    if (this.mdStyleSectionEl) this.mdStyleSectionEl.hidden = !this.hasMarkdown && !this.showMdStyleWhenPdfOnly;
    if (this.outDeckLabelEl) {
      this.outDeckLabelEl.setText(this.hasMarkdown ? "Markdown Coding Style & Visual Outputs" : "Outputs & Visual Book Style");
    }
    if (this.skipLblTextEl) {
      this.skipLblTextEl.setText(
        this.allMarkdown ? "⏭ Skip already-triaged notes" : this.hasMarkdown ? "⏭ Skip already-triaged files" : "⏭ Skip already-triaged PDFs"
      );
    }
    if (this.headerTitleEl) {
      this.headerTitleEl.setText(
        `🧠 Taxonomy Triage (${targets.length} ${targets.length === 1 ? this.itemNoun : itemPlural})`
      );
    }
    if (this.headerDescEl) {
      this.headerDescEl.setText(
        this.allMarkdown
          ? "Sequential 1-by-1 Markdown semantic highlighting with verbatim verification, syntax-safe wrapping, self-audit, and reversible AI spans."
          : "Sequential 1-by-1 processing with verbatim verification, self-audit, retry backoff, scanned-PDF detection, and non-destructive Visual Book saving."
      );
    }
    this.rebuildModeOptions();
    this.totals.total = this.rows.length;
    this.updateTotalsUI();
    if (addedCount > 0) {
      this.setCompletionVisual(null);
      if (this.statusLineEl) {
        this.statusLineEl.setText(
          `Added ${addedCount} ${addedCount === 1 ? "file" : "files"} to queue — ${this.rows.length} total ready.`
        );
      }
    }
    this.updateQueueHeader();
  }

  openAddToQueuePicker() {
    if (this.running) return;
    const pdfs = this.plugin.collectAllVaultPdfs().sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));
    const mds = this.app.vault
      .getMarkdownFiles()
      .filter((f) => !/\.excalidraw\.md$/i.test(f.path))
      .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));

    const folderCounts = new Map();
    const bumpFolder = (file, kind) => {
      let cur = file.parent;
      while (cur && cur.path && cur.path !== "/") {
        let entry = folderCounts.get(cur.path);
        if (!entry) {
          entry = { folder: cur, pdfs: 0, mds: 0 };
          folderCounts.set(cur.path, entry);
        }
        if (kind === "pdf") entry.pdfs++;
        else entry.mds++;
        cur = cur.parent;
      }
    };
    for (const f of pdfs) bumpFolder(f, "pdf");
    for (const f of mds) bumpFolder(f, "md");
    const folderItems = [...folderCounts.values()]
      .sort((a, b) => a.folder.path.localeCompare(b.folder.path))
      .map(({ folder, pdfs: pN, mds: mN }) => {
        const parts = [];
        if (pN) parts.push(`${pN} PDF${pN === 1 ? "" : "s"}`);
        if (mN) parts.push(`${mN} note${mN === 1 ? "" : "s"}`);
        return {
          id: `folder:${folder.path}`,
          kind: "folder",
          icon: "📁",
          title: folder.name,
          subtitle: `${folder.path} · ${parts.join(", ")}`,
          folder,
        };
      });

    const pdfItems = pdfs.map((f) => ({
      id: f.path,
      kind: "pdf",
      icon: "📄",
      title: f.basename,
      subtitle: `${f.parent?.path && f.parent.path !== "/" ? f.parent.path : "Vault root"} · PDF`,
      file: f,
    }));
    const mdItems = mds.map((f) => ({
      id: f.path,
      kind: "md",
      icon: "📝",
      title: f.basename,
      subtitle: `${f.parent?.path && f.parent.path !== "/" ? f.parent.path : "Vault root"} · Markdown`,
      file: f,
    }));

    const existingIds = this.rows.map((r) => r.target.file.path);

    new MultiSelectContextSourceModal(this.app, {
      title: "➕ Add PDFs, Notes, or Folders to Triage Queue",
      placeholder: "Search vault PDFs, Markdown notes, or folders by name or path…",
      subtitleText:
        "Filter by All, PDFs, Notes (.md), or Folders. Select multiple items (Click, Ctrl/Cmd+Click, or Shift+Click) and click + Add Selected to queue them without closing.",
      attachedBadgeText: "✓ In Queue",
      attachedCountLabel: "in queue",
      emptyText: "No matching PDFs, Markdown notes, or folders found.",
      hintText: "Drag bottom-right corner of list to expand · Double-click any item to add immediately",
      commitVerb: "Added",
      commitTargetName: "Triage Queue",
      existingIds,
      filterTabs: [
        { id: "all", label: `All (${pdfItems.length + mdItems.length})`, tip: "Show all vault PDFs and Markdown notes" },
        { id: "pdf", label: `📄 PDFs (${pdfItems.length})`, tip: "Show only PDF documents (excludes generated Visual Book PDFs)" },
        { id: "md", label: `📝 Notes (.md) (${mdItems.length})`, tip: "Show only Markdown notes (excludes .excalidraw.md canvases)" },
        { id: "folder", label: `📁 Folders (${folderItems.length})`, tip: "Pick an entire folder to queue all PDFs and Markdown notes inside it" },
      ],
      onSearch: async (q, filterId) => {
        const terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
        let pool;
        if (filterId === "pdf") pool = pdfItems;
        else if (filterId === "md") pool = mdItems;
        else if (filterId === "folder") pool = folderItems;
        else {
          pool = [...pdfItems, ...mdItems].sort(
            (a, b) => (b.file?.stat?.mtime || 0) - (a.file?.stat?.mtime || 0)
          );
        }
        const matched = terms.length
          ? pool.filter((it) => {
              const hay = `${it.title} ${it.subtitle} ${it.id}`.toLowerCase();
              return terms.every((t) => hay.includes(t));
            })
          : pool;
        return matched.slice(0, 180);
      },
      onAttachItems: async (picked) => {
        const existingSet = new Set(this.rows.map((r) => r.target.file.path));
        const toAdd = [];
        const enqueueFile = (f) => {
          if (!(f instanceof TFile)) return;
          const ext = String(f.extension || "").toLowerCase();
          if (ext === "pdf" && this.plugin.isGeneratedVisualBookPdf(f)) return;
          if (ext === "md" && /\.excalidraw\.md$/i.test(f.path)) return;
          if (ext !== "pdf" && ext !== "md") return;
          if (existingSet.has(f.path)) return;
          existingSet.add(f.path);
          toAdd.push(f);
        };
        const walkFolder = (folder) => {
          for (const ch of folder?.children || []) {
            if (ch instanceof TFile) enqueueFile(ch);
            else if (ch instanceof TFolder) walkFolder(ch);
          }
        };
        for (const it of picked) {
          if (it.kind === "folder" && it.folder) walkFolder(it.folder);
          else if (it.file) enqueueFile(it.file);
        }
        const addedIds = [];
        for (const f of toAdd) {
          const ext = String(f.extension || "").toLowerCase();
          const target =
            ext === "md"
              ? await this.plugin.detectMarkdownTriageState(f)
              : Object.assign({ kind: "pdf" }, this.plugin.detectPdfTriageState(f));
          this.appendQueueRow(target);
          addedIds.push(f.path);
        }
        if (addedIds.length > 0) {
          this.syncQueueCapabilities({ addedCount: addedIds.length });
        }
        const skipped = Math.max(0, picked.length - addedIds.length);
        return {
          addedIds,
          summary:
            addedIds.length > 0
              ? `✅ Added ${addedIds.length} file${addedIds.length === 1 ? "" : "s"} to the Triage Queue (now ${this.rows.length} total). Search to add more or click Done.`
              : `ℹ️ All selected item${skipped === 1 ? " is" : "s are"} already in the Triage Queue.`,
        };
      },
    }).open();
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
    const untriaged = checked.length - triaged;
    const isResynth = this.modeSel?.value === "resynthesize-objectives";
    const skipTriaged = !isResynth && !!this.skipCb?.checked;
    const effectiveNormal = skipTriaged ? untriaged : checked.length;

    const noun = this.itemNoun || "PDF";
    const plural = (n) => `${n} ${noun}${n === 1 ? "" : "s"}`;
    const extra = isResynth
      ? " (reusing existing highlights — Pass 2 synthesis only)"
      : skipTriaged && triaged > 0 && untriaged === 0
      ? ` (all ${triaged} already triaged — click 🎯 Re-Synthesize below or uncheck Skip)`
      : skipTriaged && triaged > 0
      ? ` (${untriaged} untriaged · ${triaged} triaged will be skipped)`
      : "";
    this.queueCountEl.setText(`Queue: ${checked.length} of ${this.rows.length} ${noun}(s) selected${extra}`);

    if (!this.running) {
      if (isResynth) {
        if (this.btnResynth) this.btnResynth.hidden = true;
        this.btnStart.className = "mod-cta";
        this.btnStart.setText(`🎯 Re-Synthesize (${plural(checked.length)})`);
        this.btnStart.disabled = checked.length === 0;
        setObsTip(this.btnStart, "Reuse existing verified highlights and re-run Pass 2 synthesis + Visual Books");
      } else if (triaged > 0) {
        if (this.btnResynth) {
          this.btnResynth.hidden = false;
          this.btnResynth.disabled = false;
          this.btnResynth.setText(`🎯 Re-Synthesize (${triaged} Triaged)`);
          setObsTip(this.btnResynth, `Reuse existing verified highlights on the ${triaged} already-triaged ${noun}(s) and rebuild Summary Notes + Visual Books with your current Objectives & Model`);
        }
        if (skipTriaged && effectiveNormal === 0) {
          if (this.btnResynth) this.btnResynth.className = "mod-cta";
          this.btnStart.className = "";
          this.btnStart.setText("▶ Start Batch (0 untriaged)");
          this.btnStart.disabled = true;
          setObsTip(this.btnStart, `All selected ${noun}s are already triaged. Click 🎯 Re-Synthesize or uncheck 'Skip already-triaged' to re-run.`);
        } else {
          if (this.btnResynth) this.btnResynth.className = "tpt-resynth-btn";
          this.btnStart.className = "mod-cta";
          this.btnStart.setText(
            skipTriaged
              ? `▶ Start Batch (${effectiveNormal} Untriaged)`
              : `▶ Start Batch (${plural(checked.length)})`
          );
          this.btnStart.disabled = effectiveNormal === 0;
          setObsTip(this.btnStart, "");
        }
      } else {
        if (this.btnResynth) this.btnResynth.hidden = true;
        this.btnStart.className = "mod-cta";
        this.btnStart.setText(`▶ Start Batch (${plural(checked.length)})`);
        this.btnStart.disabled = checked.length === 0;
        setObsTip(this.btnStart, "");
      }
      if (this.btnClearTriage) this.btnClearTriage.disabled = checked.length === 0;
    }
    this.updatePreflightEstimate();
  }

  updatePreflightEstimate() {
    if (!this.preflightEl) return;
    const checked = this.rows.filter((r) => r.checked);
    const isResynth = this.modeSel?.value === "resynthesize-objectives";
    const skipTriaged = !isResynth && !!this.skipCb?.checked;
    const activeRows = skipTriaged ? checked.filter((r) => !r.target.alreadyTriaged) : checked;
    const pdfRows = activeRows.filter((r) => r.target.kind !== "markdown");
    const noteRows = activeRows.filter((r) => r.target.kind === "markdown");
    const totalBytes = pdfRows.reduce((acc, r) => acc + Number(r.target.file?.stat?.size || 0), 0);
    const cfg = this.plugin.getLlmConfig();
    const est = TriageCore.estimateBatchPreflight({
      itemCount: activeRows.length,
      pdfCount: pdfRows.length,
      noteCount: noteRows.length,
      totalBytes,
      pagesPerChunk: this.plugin.settings.pagesPerChunk || 4,
      provider: cfg.provider,
      model: cfg.model,
      isLocal: TriageCore.isLocalLLM(cfg),
      delayMs: Number(this.delaySel?.value || 0),
      mode: this.modeSel?.value || "summary+visuals",
      activeProfileCount: this.selectedProfileIds ? this.selectedProfileIds.size : 0,
    });
    this.preflightEl.setText(est.summaryText);
  }

  setRowSparkbar(rec, bySlot, slots) {
    if (!rec || !rec.sparkEl) return;
    rec.sparkEl.empty();
    const entries = [];
    let total = 0;
    const slotList = Array.isArray(slots) && slots.length ? slots : TriageCore.DEFAULT_SLOTS;
    for (const s of slotList) {
      const cnt = Number((bySlot && bySlot[String(s.num)]) || 0);
      if (cnt > 0) {
        entries.push({ num: String(s.num), name: s.name || `Slot ${s.num}`, hex: s.hex || "#FFD400", count: cnt });
        total += cnt;
      }
    }
    if (!total) {
      rec.sparkEl.hidden = true;
      return;
    }
    rec.sparkEl.hidden = false;
    const tip = entries.map((e) => `${e.name}: ${e.count} (${Math.round((100 * e.count) / total)}%)`).join(" · ");
    setObsTip(rec.sparkEl, `Taxonomy distribution (${total} total): ${tip}`);
    for (const e of entries) {
      const seg = rec.sparkEl.createSpan({ cls: "tpt-spark-seg" });
      seg.style.width = `${Math.max(4, (100 * e.count) / total)}%`;
      seg.style.backgroundColor = e.hex;
    }
  }

  setControlsDisabled(disabled) {
    for (const el of [
      this.provSel,
      this.modelSel,
      this.btnFetchModels,
      this.modeSel,
      this.delaySel,
      this.skipCb,
      this.excCb,
      this.pdfCb,
      this.visKeyCb,
      this.visBriefCb,
      this.saveReportCb,
      this.layoutSel,
      this.themeSel,
      this.mdStyleSel,
      this.mdLayeredSel,
      this.mdDensitySel,
      this.mdTipCb,
      this.mdPermitLayerCb,
      this.btnPresetsObj,
      this.btnManageObj,
      this.btnAddToQueue,
      this.btnClearTriage,
      this.btnSinglePreview,
      this.btnSelAll,
      this.btnSelUntriaged,
      this.btnSelNone,
    ]) {
      if (el) el.disabled = disabled;
    }
    this.scopeEl?.querySelectorAll?.("input[type='checkbox'], button")?.forEach?.((el) => {
      el.disabled = disabled;
    });
    this.objCardEl?.querySelectorAll?.("input[type='checkbox']")?.forEach?.((cb) => {
      cb.disabled = disabled;
    });
    this.cfgEl?.querySelectorAll?.("input[type='checkbox']")?.forEach?.((cb) => {
      cb.disabled = disabled;
    });
    for (const r of this.rows) {
      if (r.cbEl) r.cbEl.disabled = disabled;
      if (r.rmBtnEl) r.rmBtnEl.disabled = disabled;
    }
  }

  buildLayoutSchematicSVG(layoutKey) {
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs = {}) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      return n;
    };
    const svg = mk("svg", { viewBox: "0 0 150 84", class: "tpt-layout-svg" });
    if (layoutKey === "bento") {
      svg.appendChild(mk("rect", { x: 6, y: 5, width: 138, height: 13, rx: 3, fill: "#263449", stroke: "#60a5fa", "stroke-width": 1 }));
      svg.appendChild(mk("rect", { x: 12, y: 9, width: 68, height: 4, rx: 2, fill: "#93c5fd" }));
      const cells = [
        [6, 22, 43, 21, "#FFD400"], [53, 22, 43, 21, "#F19837"], [100, 22, 44, 21, "#5FB236"],
        [6, 47, 43, 19, "#2EA8E5"], [53, 47, 43, 19, "#A28AE5"], [100, 47, 44, 19, "#E56EEE"],
      ];
      for (const [x, y, w, h, c] of cells) {
        svg.appendChild(mk("rect", { x, y, width: w, height: h, rx: 3, fill: "#1e2634", stroke: c, "stroke-width": 1.1 }));
        svg.appendChild(mk("circle", { cx: x + 6, cy: y + 6, r: 2.3, fill: c }));
        svg.appendChild(mk("rect", { x: x + 11, y: y + 4.5, width: w - 16, height: 3, rx: 1.5, fill: "#cbd5e1", opacity: 0.7 }));
        svg.appendChild(mk("rect", { x: x + 5, y: y + 11, width: w - 12, height: 2.2, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
      }
      svg.appendChild(mk("rect", { x: 6, y: 70, width: 138, height: 9, rx: 2.5, fill: "#2f2a15", stroke: "#eab308", "stroke-width": 1 }));
    } else if (layoutKey === "radial") {
      const cx = 75;
      const cy = 42;
      const nodes = [
        [24, 15, "#FFD400"], [75, 11, "#F19837"], [126, 15, "#5FB236"],
        [24, 69, "#2EA8E5"], [75, 73, "#A28AE5"], [126, 69, "#E56EEE"],
      ];
      for (const [nx, ny, c] of nodes) {
        svg.appendChild(mk("line", { x1: cx, y1: cy, x2: nx, y2: ny, stroke: c, "stroke-width": 1.2, opacity: 0.65 }));
      }
      for (const [nx, ny, c] of nodes) {
        svg.appendChild(mk("rect", { x: nx - 18, y: ny - 8, width: 36, height: 16, rx: 3.5, fill: "#1e2634", stroke: c, "stroke-width": 1.2 }));
        svg.appendChild(mk("circle", { cx: nx - 12, cy: ny, r: 2.2, fill: c }));
        svg.appendChild(mk("rect", { x: nx - 7, y: ny - 1.5, width: 20, height: 3, rx: 1.2, fill: "#cbd5e1", opacity: 0.75 }));
      }
      svg.appendChild(mk("rect", { x: cx - 22, y: cy - 11, width: 44, height: 22, rx: 6, fill: "#1e3a5f", stroke: "#38bdf8", "stroke-width": 1.6 }));
      svg.appendChild(mk("rect", { x: cx - 14, y: cy - 2, width: 28, height: 4, rx: 2, fill: "#e0f2fe" }));
    } else if (layoutKey === "slides") {
      // 16:9 widescreen slide frame with header accent, 2 panels, true-color dots, and 5-slide strip
      svg.appendChild(mk("rect", { x: 8, y: 5, width: 134, height: 60, rx: 4, fill: "#131b26", stroke: "#38bdf8", "stroke-width": 1.3 }));
      svg.appendChild(mk("rect", { x: 8, y: 5, width: 134, height: 4, rx: 1, fill: "#38bdf8" }));
      svg.appendChild(mk("rect", { x: 14, y: 13, width: 58, height: 4, rx: 1.5, fill: "#e2e8f0" }));
      svg.appendChild(mk("rect", { x: 118, y: 12, width: 18, height: 6, rx: 3, fill: "#1e3a5f", stroke: "#38bdf8", "stroke-width": 0.7 }));
      svg.appendChild(mk("rect", { x: 14, y: 22, width: 58, height: 35, rx: 3, fill: "#1e2634", stroke: "#5FB236", "stroke-width": 1.1 }));
      svg.appendChild(mk("circle", { cx: 20, cy: 28, r: 2.3, fill: "#5FB236" }));
      svg.appendChild(mk("rect", { x: 25, y: 26.5, width: 38, height: 3, rx: 1.2, fill: "#cbd5e1", opacity: 0.8 }));
      svg.appendChild(mk("rect", { x: 18, y: 35, width: 48, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.55 }));
      svg.appendChild(mk("rect", { x: 18, y: 42, width: 42, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
      svg.appendChild(mk("rect", { x: 78, y: 22, width: 58, height: 35, rx: 3, fill: "#1e2634", stroke: "#E56EEE", "stroke-width": 1.1 }));
      svg.appendChild(mk("circle", { cx: 84, cy: 28, r: 2.3, fill: "#E56EEE" }));
      svg.appendChild(mk("rect", { x: 89, y: 26.5, width: 38, height: 3, rx: 1.2, fill: "#cbd5e1", opacity: 0.8 }));
      svg.appendChild(mk("rect", { x: 82, y: 35, width: 48, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.55 }));
      svg.appendChild(mk("rect", { x: 82, y: 42, width: 40, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
      // 5 paginated thumbnail dots underneath
      const dotColors = ["#38bdf8", "#9933FF", "#5FB236", "#E56EEE", "#0D9488"];
      for (let i = 0; i < 5; i++) {
        svg.appendChild(mk("rect", { x: 18 + i * 24, y: 70, width: 18, height: 9, rx: 2, fill: i === 0 ? "#1e3a5f" : "#1e2634", stroke: dotColors[i], "stroke-width": 1 }));
      }
    } else {
      svg.appendChild(mk("rect", { x: 6, y: 5, width: 138, height: 11, rx: 3, fill: "#263449", stroke: "#60a5fa", "stroke-width": 1 }));
      const cols = [[6, "#999999"], [42, "#2EA8E5"], [78, "#5FB236"], [114, "#E56EEE"]];
      for (let i = 0; i < cols.length; i++) {
        const [x, c] = cols[i];
        svg.appendChild(mk("rect", { x, y: 22, width: 30, height: 41, rx: 3, fill: "#1e2634", stroke: c, "stroke-width": 1.2 }));
        svg.appendChild(mk("circle", { cx: x + 6, cy: 28, r: 2.3, fill: c }));
        svg.appendChild(mk("rect", { x: x + 10, y: 26.5, width: 16, height: 3, rx: 1, fill: "#cbd5e1", opacity: 0.75 }));
        svg.appendChild(mk("rect", { x: x + 4, y: 35, width: 22, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.5 }));
        svg.appendChild(mk("rect", { x: x + 4, y: 42, width: 19, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
        if (i < cols.length - 1) {
          const ax = x + 31;
          svg.appendChild(mk("line", { x1: ax, y1: 42, x2: ax + 9, y2: 42, stroke: "#38bdf8", "stroke-width": 1.4 }));
          svg.appendChild(mk("polygon", { points: `${ax + 10},42 ${ax + 6},39.5 ${ax + 6},44.5`, fill: "#38bdf8" }));
        }
      }
      svg.appendChild(mk("rect", { x: 6, y: 68, width: 138, height: 11, rx: 2.5, fill: "#2f2a15", stroke: "#eab308", "stroke-width": 1 }));
    }
    return svg;
  }

  bindLayoutPreviewPopover(field, pop, eyeBtn) {
    const specs = [
      { key: "bento", name: "Scholarly Bento", desc: "Structured multi-column grid of color-coded cards. Best for fast scanning & balanced summaries." },
      { key: "radial", name: "Concept Hub", desc: "Central thesis node radiating spokes to evidence clusters. Best for theory & conceptual mapping." },
      { key: "flow", name: "Research Flow", desc: "Left-to-right pipeline (Context → Methods → Findings → Gaps). Best for empirical studies." },
      { key: "slides", name: "Seminar Slide Deck", desc: "Paginated 5-slide 16:9 committee PDF + Marp Slides .md (Thesis, Methods, Findings, Gaps, Why It Matters)." },
    ];
    let hideTimer = null;
    const render = () => {
      const cur = this.layoutSel?.value || "bento";
      pop.empty();
      pop.createDiv({ cls: "tpt-layout-pop-title", text: "Visual Book Diagram Layouts (click any style to select)" });
      const grid = pop.createDiv({ cls: "tpt-layout-pop-grid" });
      for (const sp of specs) {
        const card = grid.createDiv({ cls: `tpt-layout-card${sp.key === cur ? " is-selected" : ""}` });
        card.appendChild(this.buildLayoutSchematicSVG(sp.key));
        card.createDiv({ cls: "tpt-layout-card-name", text: (sp.key === cur ? "✓ " : "") + sp.name });
        card.createDiv({ cls: "tpt-layout-card-desc", text: sp.desc });
        card.addEventListener("click", () => {
          if (this.running) return;
          if (this.layoutSel) this.layoutSel.value = sp.key;
          render();
          pop.hidden = true;
        });
      }
    };
    const show = () => {
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      render();
      pop.hidden = false;
    };
    const hideLater = () => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { pop.hidden = true; }, 180);
    };
    field.addEventListener("mouseenter", show);
    field.addEventListener("mouseleave", hideLater);
    pop.addEventListener("mouseenter", show);
    pop.addEventListener("mouseleave", hideLater);
    eyeBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (pop.hidden) show();
      else pop.hidden = true;
    });
    this.layoutSel.addEventListener("change", () => {
      if (!pop.hidden) render();
    });
  }

  setOverallProgress(pct) {
    if (this.progFillEl) {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
      setCssVar(this.progFillEl, "--tpt-prog-pct", `${clamped}%`);
    }
  }

  setCompletionVisual(kind, bannerText) {
    if (!this.progPanelEl) return;
    this.progPanelEl.removeClass("is-complete-ok", "is-complete-warn");
    if (this.queueCardEl) this.queueCardEl.removeClass("is-complete-ok", "is-complete-warn");
    if (!kind) {
      if (this.completeBannerEl) {
        this.completeBannerEl.hidden = true;
        this.completeBannerEl.removeClass("is-milestone-shimmer");
      }
      if (this.milestoneAphorismEl) this.milestoneAphorismEl.hidden = true;
      return;
    }
    const cls = kind === "ok" ? "is-complete-ok" : "is-complete-warn";
    this.progPanelEl.addClass(cls);
    if (this.queueCardEl) this.queueCardEl.addClass(cls);
    if (this.completeBannerEl) this.completeBannerEl.hidden = false;
    if (typeof this.syncCompleteBadgeChimeState === "function") {
      this.syncCompleteBadgeChimeState(kind);
    } else if (this.completeBadgeEl) {
      this.completeBadgeEl.setText(kind === "ok" ? "✅ COMPLETE" : "⚠️ FINISHED WITH ISSUES");
    }
    if (this.completeTextEl) this.completeTextEl.setText(bannerText || "");
  }

  triggerMilestoneBannerShimmer(aphorismText) {
    if (!this.completeBannerEl || !aphorismText) return;
    try {
      this.completeBannerEl.querySelectorAll?.(".tpt-milestone-svg")?.forEach?.((n) => n.remove());
      if (typeof document !== "undefined" && typeof document.createElementNS === "function") {
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 360 44");
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("class", "tpt-milestone-svg");
        const path = document.createElementNS(NS, "path");
        path.setAttribute("d", "M 12 32 L 78 12 L 154 28 L 236 10 L 312 26 L 348 14");
        path.setAttribute("class", "tpt-milestone-path");
        svg.appendChild(path);
        for (const [cx, cy] of [[12, 32], [78, 12], [154, 28], [236, 10], [312, 26], [348, 14]]) {
          const star = document.createElementNS(NS, "circle");
          star.setAttribute("cx", String(cx));
          star.setAttribute("cy", String(cy));
          star.setAttribute("r", "2.4");
          star.setAttribute("class", "tpt-milestone-star");
          svg.appendChild(star);
        }
        this.completeBannerEl.appendChild(svg);
        if (typeof setTimeout === "function") {
          setTimeout(() => {
            try {
              svg.remove();
            } catch (_) {}
          }, 2250);
        }
      }
      this.completeBannerEl.removeClass("is-milestone-shimmer");
      void this.completeBannerEl.offsetWidth;
      this.completeBannerEl.addClass("is-milestone-shimmer");
    } catch (_) {}

    if (this.milestoneAphorismEl) {
      this.milestoneAphorismEl.empty();
      this.milestoneAphorismEl.hidden = false;
      this.milestoneAphorismEl.createSpan({ cls: "tpt-milestone-aphorism-text", text: `✦ ${aphorismText}` });
      const disBtn = this.milestoneAphorismEl.createEl("button", { cls: "tpt-mini-btn tpt-milestone-dismiss", text: "×" });
      setObsTip(disBtn, "Dismiss milestone note");
      disBtn.addEventListener("click", () => {
        this.milestoneAphorismEl.hidden = true;
      });
    }
  }

  setRowAuditBadge(r, audit) {
    r.auditInfo = audit || null;
    if (!r.auditBtnEl) return;
    if (!audit) {
      r.auditBtnEl.hidden = true;
      return;
    }
    const healthy = audit.ok === true || audit.status === "healthy";
    r.auditBtnEl.hidden = false;
    r.auditBtnEl.setText(audit.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks"));
    r.auditBtnEl.className = `tpt-mini-btn tpt-audit-btn ${healthy ? "tpt-audit-ok" : "tpt-audit-warn"}`;
  }

  setRowTierBadge(r, tier) {
    if (!r || !r.tierBadgeEl) return;
    if (!tier || !tier.tier) {
      r.tierBadgeEl.hidden = true;
      return;
    }
    r.tierBadgeEl.hidden = false;
    r.tierBadgeEl.setText(tier.tier === 1 ? "🔥 T1" : tier.tier === 2 ? "⚡ T2" : "💤 T3");
    r.tierBadgeEl.className = `tpt-tier-pill is-t${tier.tier}`;
    setObsTip(r.tierBadgeEl, `${tier.label} — ${tier.rationale || ""}`);
  }

  setRowState(r, state, statusText, detailText, pct) {
    r.state = state;
    r.rowEl.className = `tpt-brow is-${state}`;
    if (statusText != null) r.statusEl.setText(statusText);
    if (detailText != null) {
      r.detailEl.setText(detailText);
      setObsTip(r.detailEl, detailText);
    }
    if (r.errBtnEl) r.errBtnEl.hidden = state !== "error";
    if (pct != null && r.progFillEl) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      setCssVar(r.progFillEl, "--tpt-prog-pct", `${clamped}%`);
    }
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

    const mode = this.modeSel.value || (this.allMarkdown ? "inline-only" : "summary+visuals");
    const isResynth = mode === "resynthesize-objectives";
    const isInlineOnly = mode === "inline-only";
    const isInlineAndSummary = mode === "inline+summary";
    const delayMs = Math.max(0, Number(this.delaySel.value || 0) || 0);
    const skipTriaged = !isResynth && !!this.skipCb.checked;
    let genExc = !isInlineOnly && mode !== "summary" && !!this.excCb.checked;
    let genPdf = !isInlineOnly && mode !== "summary" && !!this.pdfCb.checked;
    if (mode === "visuals" && !genExc && !genPdf) {
      genPdf = true;
      this.pdfCb.checked = true;
    }
    const mdStyle = this.mdStyleSel?.value || this.plugin.settings.mdHighlightStyle || "layered";
    const mdLayered = this.mdLayeredSel?.value || this.plugin.settings.mdLayeredMode || "same-color";
    const mdDensity = this.mdDensitySel?.value || this.plugin.settings.mdHighlightDensity || "balanced";
    const mdTooltips = this.mdTipCb ? !!this.mdTipCb.checked : this.plugin.settings.mdIncludeTooltips !== false;
    const mdPermitLayering = this.mdPermitLayerCb ? !!this.mdPermitLayerCb.checked : !!this.plugin.settings.mdPermitLayering;
    const layout = this.layoutSel.value || "bento";
    const theme = this.themeSel.value || "auto";
    const includeVisKey = !!this.visKeyCb?.checked;
    const includeVisBrief = !!this.visBriefCb?.checked;
    const saveReportMd = !!this.saveReportCb?.checked;
    const exportMatrix = !!this.exportMatrixCb?.checked;
    const hydrateFm = !!this.hydrateFmCb?.checked;
    const exportHtmlBrief = !!this.exportHtmlBriefCb?.checked;
    const exportDefenseQA = !!this.exportDefenseQACb?.checked;
    const exportRefiQda = !!this.exportRefiQdaCb?.checked;
    const includeSlots = [...this.selectedSlots];
    const profileIds = [...this.selectedProfileIds];
    const activeProfiles = this.plugin.getActiveResearchProfiles(profileIds);
    const taxonomy = this.plugin.resolveActiveTaxonomy();

    this.plugin.settings.visualBookLayout = layout;
    this.plugin.settings.visualBookTheme = theme;
    this.plugin.settings.visualBookIncludeTaxonomyKey = includeVisKey;
    this.plugin.settings.visualBookIncludeObjectiveBrief = includeVisBrief;
    this.plugin.settings.saveBatchReportMd = saveReportMd;
    this.plugin.settings.exportLiteratureMatrix = exportMatrix;
    this.plugin.settings.hydrateFrontmatter = hydrateFm;
    this.plugin.settings.exportAdvisorBriefHtml = exportHtmlBrief;
    this.plugin.settings.exportDefenseQADeck = exportDefenseQA;
    this.plugin.settings.exportRefiQdaBridge = exportRefiQda;
    if (this.hasMarkdown) {
      this.plugin.settings.mdHighlightStyle = mdStyle;
      this.plugin.settings.mdLayeredMode = mdLayered;
      this.plugin.settings.mdHighlightDensity = mdDensity;
      this.plugin.settings.mdIncludeTooltips = mdTooltips;
      this.plugin.settings.mdPermitLayering = mdPermitLayering;
    }
    if (!isInlineOnly && mode !== "summary") {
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
    const reportItems = [];
    const aggregateBySlot = {};
    let totalVerified = 0;
    let totalSkippedProposals = 0;

    this.updateTotalsUI();
    for (const r of queue) {
      this.setRowAuditBadge(r, null);
      this.setRowState(r, "queued", "⏳ Queued", "", 0);
    }

    this.setCompletionVisual(null, "");
    this.setControlsDisabled(true);
    this.btnStart.disabled = true;
    if (this.btnResynth) this.btnResynth.disabled = true;
    this.btnPause.hidden = false;
    this.btnPause.setText("⏸ Pause");
    this.btnStop.hidden = false;
    this.btnRetry.hidden = true;
    if (this.btnOpenReport) this.btnOpenReport.hidden = true;
    if (this.btnOpenMatrix) this.btnOpenMatrix.hidden = true;
    if (this.btnExportNotebookLM) this.btnExportNotebookLM.hidden = true;
    if (this.btnExportHtmlBrief) this.btnExportHtmlBrief.hidden = true;
    if (this.btnExportDefenseQA) this.btnExportDefenseQA.hidden = true;
    if (this.btnExportRefiQda) this.btnExportRefiQda.hidden = true;
    this.lastBatchItems = [];
    this.lastBatchReportData = null;
    this.setOverallProgress(0);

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
          reportItems.push({ title: pdfFile.basename, status: "skipped", error: "Already triaged", pagesScanned: 0, verified: 0, skipped: 0 });
          this.updateTotalsUI();
          this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
          continue;
        }

        try {
          if (r.target.kind === "markdown") {
            const mdFile = pdfFile;
            const mdRes = await this.plugin.processBatchMarkdownNote({
              mdFile,
              cfg,
              taxonomy,
              mode,
              mdStyle,
              mdLayered,
              mdDensity,
              mdTooltips,
              mdPermitLayering,
              includeSlots,
              activeProfiles,
              genExc,
              genPdf,
              layout,
              theme,
              includeVisKey,
              includeVisBrief,
              isCancelled: () => this.cancelled,
              onProgress: (statusText, detailText, pct) => {
                this.setRowState(r, "running", statusText, detailText, pct);
                this.setOverallProgress(Math.min(99, Math.round(((i + pct / 100) / queue.length) * 100)));
              },
            });
            if (mdRes.skipped) {
              this.totals.skipped++;
              this.totals.done++;
              this.setRowState(r, "skipped", "⏭ Skipped", mdRes.reason || "No verifiable prose spans", 100);
              reportItems.push({ title: mdFile.basename, kind: "note", status: "skipped", error: mdRes.reason || "Skipped", pagesScanned: mdRes.chunksScanned || 0, verified: 0, skipped: mdRes.droppedCount || 0, bySlot: {}, slotCounts: {} });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }
            if (mdRes.audit) this.setRowAuditBadge(r, mdRes.audit);
            totalVerified += mdRes.appliedCount || 0;
            totalSkippedProposals += mdRes.droppedCount || 0;
            const itemBySlot = {};
            if (mdRes.bySlot && Object.keys(mdRes.bySlot).length) {
              for (const [k, v] of Object.entries(mdRes.bySlot)) {
                itemBySlot[k] = (itemBySlot[k] || 0) + Number(v || 0);
                aggregateBySlot[k] = (aggregateBySlot[k] || 0) + Number(v || 0);
              }
            } else {
              for (const sp of mdRes.spans || []) {
                const k = String(sp.slot);
                itemBySlot[k] = (itemBySlot[k] || 0) + 1;
                aggregateBySlot[k] = (aggregateBySlot[k] || 0) + 1;
              }
            }
            this.totals.done++;
            this.totals.highlights += mdRes.appliedCount || 0;
            if (mdRes.wroteSummary) this.totals.notes++;
            this.totals.visuals += mdRes.visualCount || 0;
            r.target.alreadyTriaged = true;
            const bits = [];
            if (mdRes.wroteInline) bits.push(`${mdRes.appliedCount} inline spans (${mdStyle})`);
            else bits.push(`${mdRes.appliedCount} quotes`);
            if (mdRes.wroteSummary) bits.push("summary");
            if (mdRes.visualCount) bits.push(`${mdRes.visualCount} visual${mdRes.visualCount === 1 ? "" : "s"}`);
            this.setRowState(r, "done", "✅ Done", bits.join(" · "), 100);
            this.setRowSparkbar(r, itemBySlot, taxonomy.slots);
            const mdNoteMeta = this.plugin.extractMetadataFromNote(mdFile, mdFile.basename);
            const mdTier = TriageCore.computeReadingTier(mdRes.plan, {
              synthesis: mdRes.synthesis || null,
              activeProfiles,
              audit: mdRes.audit || null,
              taxonomy,
            });
            this.setRowTierBadge(r, mdTier);
            const mdReportItem = {
              title: mdNoteMeta.title || mdFile.basename,
              citekey: mdNoteMeta.citekey || "",
              year: mdNoteMeta.year || "",
              citation: mdNoteMeta.citation || "",
              pdfPath: mdFile.path,
              sourceKind: "markdown",
              kind: "note",
              status: "done",
              pagesScanned: mdRes.chunksScanned || 1,
              verified: mdRes.appliedCount || 0,
              skipped: mdRes.droppedCount || 0,
              noteCreated: Boolean(mdRes.wroteSummary),
              visualsCreated: Number(mdRes.visualCount || 0),
              bySlot: itemBySlot,
              slotCounts: itemBySlot,
              audit: mdRes.audit || null,
              tier: mdTier,
              plan: mdRes.plan || null,
              synthesis: mdRes.synthesis || null,
            };
            if (hydrateFm) {
              try {
                const mRow = TriageCore.extractLiteratureMatrixRow(mdReportItem, { taxonomy, activeProfiles });
                await this.plugin.hydrateNoteFrontmatter(mdFile, mRow);
              } catch (_) {}
            }
            reportItems.push(mdReportItem);
            this.updateTotalsUI();
            this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
            if (delayMs > 0 && i < queue.length - 1 && !this.cancelled) {
              this.statusLineEl.setText(`Pacing (${Math.round(delayMs / 1000)}s) before next file…`);
              await this.sleepStep(delayMs);
            }
            continue;
          }

          let plan = null;
          let pages = [];
          if (isResynth) {
            this.setRowState(r, "running", "🔄 Reusing…", "Reading existing verified highlights from summary note", 25);
            plan = await this.plugin.buildPlanFromCompanionNote(pdfFile, taxonomy);
            if (!plan || !plan.highlights.length) {
              this.totals.skipped++;
              this.totals.done++;
              this.setRowState(r, "skipped", "⏭ Skipped", "No existing companion summary highlights to re-synthesize", 100);
              reportItems.push({ title: pdfFile.basename, status: "skipped", error: "No existing companion highlights", pagesScanned: 0, verified: 0, skipped: 0 });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }
          } else {
            this.setRowState(r, "running", "🔄 Extracting…", "Reading PDF text layer via PDF.js", 10);
            const buf = await this.app.vault.readBinary(pdfFile);
            pages = await this.plugin.extractPagesFromBuffer(buf);
            const textCheck = TriageCore.hasExtractableText(pages);
            if (!textCheck.hasText) {
              this.totals.skipped++;
              this.totals.done++;
              this.setRowState(r, "skipped", "⏭ No Text", "No extractable text layer (scanned/image-only PDF — run OCR first)", 100);
              reportItems.push({ title: pdfFile.basename, status: "skipped", error: "No text layer", pagesScanned: pages.length, verified: 0, skipped: 0 });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }

            plan = await TriageCore.runTriage({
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
                this.setOverallProgress(Math.min(99, Math.round(((i + pct / 100) / queue.length) * 100)));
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
              reportItems.push({ title: pdfFile.basename, status: "skipped", error: "0 verified passages", pagesScanned: pages.length, verified: 0, skipped: plan.skipped?.length || 0 });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }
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

          const audit = TriageCore.auditTriagePlan(plan, { pages, taxonomy, synthesis, activeProfiles });
          plan.audit = audit;
          this.setRowAuditBadge(r, audit);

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
              taxonomyKeySlots: taxonomy.slots,
              objectiveBriefs: activeProfiles,
              includeTaxonomyKey: includeVisKey,
              includeObjectiveBrief: includeVisBrief,
              includeSlots,
              linkFor: (h) => `[[${pdfFile.path}#page=${h.pageIndex + 1}]]`,
            });
            const vbRes = await this.plugin.generateAndSaveVisualBook({
              vbInput,
              layout,
              theme,
              includeTaxonomyKey: includeVisKey,
              includeObjectiveBrief: includeVisBrief,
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
          let summaryNoteFile = null;
          if (mode !== "visuals") {
            this.setRowState(r, "running", "🔄 Saving Note…", "Writing companion taxonomy summary", 94);
            summaryNoteFile = await this.plugin.emitVaultSummary({
              pdfFile,
              activeNote: null,
              plan,
              taxonomy,
              cfg,
              destination: "companion",
              includeSlots,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              activeProfiles,
              audit,
              visualLinks,
              openAfter: false,
              quiet: true,
            });
            wroteNote = true;
          }

          const keptHl = (plan.highlights || []).filter((h) => includeSlots.includes(String(h.slot))).length;
          totalVerified += keptHl;
          totalSkippedProposals += plan.skipped?.length || 0;
          const bySlot = (plan.stats && plan.stats.bySlot) || audit.bySlot || {};
          for (const [k, v] of Object.entries(bySlot)) {
            aggregateBySlot[k] = (aggregateBySlot[k] || 0) + (Number(v) || 0);
          }

          this.totals.done++;
          this.totals.highlights += keptHl;
          if (wroteNote) this.totals.notes++;
          this.totals.visuals += visualCount;
          r.target.alreadyTriaged = true;

          const pdfMeta = this.plugin.extractMetadataFromNote(summaryNoteFile, pdfFile.basename);
          const tier = TriageCore.computeReadingTier(plan, { synthesis, activeProfiles, audit, taxonomy });
          this.setRowTierBadge(r, tier);

          const bits = [isResynth ? `reused ${keptHl} quotes` : `${keptHl} verified quotes`];
          if (wroteNote) bits.push("note");
          if (visualCount) bits.push(`${visualCount} visual${visualCount === 1 ? "" : "s"}`);
          this.setRowState(r, "done", "✅ Done", bits.join(" · "), 100);
          this.setRowSparkbar(r, bySlot, taxonomy.slots);
          const pdfReportItem = {
            title: pdfMeta.title || pdfFile.basename,
            citekey: pdfMeta.citekey || "",
            year: pdfMeta.year || "",
            citation: pdfMeta.citation || "",
            pdfPath: pdfFile.path,
            kind: "pdf",
            status: "done",
            pagesScanned: plan.pagesScanned || pages.length || 0,
            verified: keptHl,
            skipped: plan.skipped?.length || 0,
            noteCreated: wroteNote,
            visualsCreated: visualCount,
            bySlot,
            slotCounts: bySlot,
            audit,
            tier,
            plan,
            synthesis,
          };
          if (hydrateFm && summaryNoteFile instanceof TFile) {
            try {
              const mRow = TriageCore.extractLiteratureMatrixRow(pdfReportItem, { taxonomy, activeProfiles });
              await this.plugin.hydrateNoteFrontmatter(summaryNoteFile, mRow);
            } catch (_) {}
          }
          if (summaryNoteFile instanceof TFile) {
            try {
              await this.plugin.recordRunLedgerForFile(summaryNoteFile, {
                plan,
                synthesis,
                taxonomy,
                cfg,
                modelTier: cfg.tier || "bulk",
                activeProfiles,
                readingTier: tier,
                audit,
                pass2Only: isResynth,
                outputAssets: visualLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
              });
            } catch (_) {}
          }
          reportItems.push(pdfReportItem);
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
          reportItems.push({ title: pdfFile.basename, kind: r.target.isMarkdown ? "note" : "pdf", status: "error", error: msg, pagesScanned: 0, verified: 0, skipped: 0, bySlot: {}, slotCounts: {} });
        }

        this.updateTotalsUI();
        this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));

        // Persist crash-safe batch checkpoint after every item
        try {
          const remPaths = queue.slice(i + 1).map((x) => x.target?.file?.path).filter(Boolean);
          this.plugin.settings.lastBatchCheckpoint = remPaths.length
            ? {
                scope: String(this.opts.title || "Batch Triage"),
                mode,
                updatedAt: new Date().toISOString(),
                remainingPaths: remPaths,
              }
            : null;
          await this.plugin.saveSettings();
        } catch (_) {}

        if (!this.cancelled && delayMs > 0 && i < queue.length - 1) {
          this.statusLineEl.setText(`Pacing ${(delayMs / 1000).toFixed(1).replace(/\.0$/, "")}s before next PDF…`);
          await this.sleepStep(delayMs);
        }
      }
    } finally {
      const elapsedMs = this.startTimeMs ? Date.now() - this.startTimeMs : 0;
      this.running = false;
      this.paused = false;
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      if (this.elapsedEl && this.startTimeMs) {
        this.elapsedEl.setText(this.formatElapsed(elapsedMs));
      }
      this.setControlsDisabled(false);
      if (this.skipCb) this.skipCb.disabled = this.modeSel?.value === "resynthesize-objectives";
      this.btnPause.hidden = true;
      this.btnStop.hidden = true;
      this.updateQueueHeader();
      const failedCount = this.rows.filter((r) => r.state === "error").length;
      if (!this.cancelled && failedCount === 0) {
        this.plugin.settings.lastBatchCheckpoint = null;
        await this.plugin.saveSettings();
      }
      this.btnRetry.hidden = failedCount === 0;
      this.btnRetry.setText(`↻ Retry Failed (${failedCount})`);

      let savedReportFile = null;
      const scopeName = String(this.opts.title || "Batch Triage").replace(/^🧠\s*Batch\s+Analyze\s*/i, "").trim();
      const processedCount = reportItems.filter((it) => it.status === "done" || it.status === "error").length;
      const doneItems = reportItems.filter((it) => it.status === "done");
      this.lastBatchItems = doneItems;
      this.lastBatchTaxonomy = taxonomy;
      this.lastBatchScope = scopeName;
      const batchReportPayload = {
        scopeName,
        dateISO: new Date().toISOString().slice(0, 10),
        timestampISO: new Date().toISOString(),
        pluginVersion: this.plugin.manifest?.version || "1.12.0",
        provider: cfg.provider,
        model: cfg.model,
        mode,
        layout,
        theme,
        elapsedMs,
        cancelled: this.cancelled,
        includePrismaScorecard: true,
        totals: {
          done: this.totals.done,
          total: this.totals.total,
          highlights: this.totals.highlights,
          verified: totalVerified,
          skippedProposals: totalSkippedProposals,
          notes: this.totals.notes,
          visuals: this.totals.visuals,
          skipped: this.totals.skipped,
          errors: this.totals.errors,
        },
        aggregateBySlot,
        items: reportItems,
        taxonomy,
        activeProfiles,
      };
      this.lastBatchReportData = processedCount > 0 ? batchReportPayload : null;
      if (this.btnExportNotebookLM && doneItems.length > 0) {
        this.btnExportNotebookLM.hidden = false;
      }
      if (this.btnExportHtmlBrief && doneItems.length > 0) {
        this.btnExportHtmlBrief.hidden = false;
      }
      if (this.btnExportDefenseQA && doneItems.length > 0) {
        this.btnExportDefenseQA.hidden = false;
      }
      if (this.btnExportRefiQda && doneItems.length > 0) {
        this.btnExportRefiQda.hidden = false;
      }

      if (saveReportMd && processedCount > 0) {
        try {
          savedReportFile = await this.plugin.saveBatchTriageReportMarkdown(batchReportPayload);
          if (savedReportFile && this.btnOpenReport) {
            this.lastSavedReportPath = savedReportFile.path;
            this.btnOpenReport.hidden = false;
          }
        } catch (e) {
          console.warn("[Taxonomy Triage] Failed saving batch report:", e);
        }
      }

      let savedHtmlBriefFile = null;
      if (exportHtmlBrief && doneItems.length > 0) {
        try {
          const singleMode = doneItems.length === 1 && reportItems.length === 1;
          savedHtmlBriefFile = await this.plugin.saveAdvisorBriefHTML(
            singleMode ? doneItems[0] : batchReportPayload,
            {
              scopeName,
              isBatch: !singleMode,
              layout,
              theme,
              taxonomy,
              activeProfiles,
              provider: cfg.provider,
              model: cfg.model,
            }
          );
        } catch (e) {
          console.warn("[Taxonomy Triage] Failed saving Advisor HTML Brief:", e);
        }
      }

      let savedDefenseQAFiles = null;
      if (exportDefenseQA && doneItems.length > 0) {
        try {
          savedDefenseQAFiles = await this.plugin.saveDefenseQADeckFiles(
            doneItems.length === 1 ? doneItems[0] : { items: doneItems },
            {
              scopeName,
              taxonomy,
              activeProfiles,
              pdfPath: doneItems.length === 1 ? doneItems[0].pdfPath || "" : "",
              cfg,
              useLlm: doneItems.length === 1 && !this.cancelled,
              openAfter: false,
            }
          );
        } catch (e) {
          console.warn("[Taxonomy Triage] Failed saving Defense Q&A Deck:", e);
        }
      }

      let savedRefiQdaFiles = null;
      if (exportRefiQda && doneItems.length > 0) {
        try {
          savedRefiQdaFiles = await this.plugin.saveRefiQdaBridgeFiles(
            { items: doneItems },
            {
              scopeName,
              taxonomy,
              activeProfiles,
            }
          );
        } catch (e) {
          console.warn("[Taxonomy Triage] Failed saving REFI-QDA Bridge:", e);
        }
      }

      if (exportMatrix && processedCount > 0) {
        try {
          const matRes = await this.plugin.saveLiteratureMatrixAndPrisma({
            items: reportItems,
            taxonomy,
            activeProfiles,
            scopeName,
            theme: this.plugin.resolveEffectiveVisualBookTheme(theme),
          });
          if (matRes?.baseFile && this.btnOpenMatrix) {
            this.lastSavedBasePath = matRes.baseFile.path;
            this.btnOpenMatrix.hidden = false;
          }
        } catch (e) {
          console.warn("[Taxonomy Triage] Failed saving Literature Matrix / PRISMA SVG:", e);
        }
      }

      const noun = this.itemNoun || "PDF";
      const nounPlural = noun === "note" ? "notes" : noun === "file" ? "files" : "PDFs";
      const rptNote = [
        savedReportFile ? `Saved report: ${savedReportFile.path}` : "",
        savedHtmlBriefFile ? `HTML Brief: ${savedHtmlBriefFile.path}` : "",
        savedDefenseQAFiles?.mdFile ? `Q&A Deck: ${savedDefenseQAFiles.mdFile.path}` : "",
        savedRefiQdaFiles?.qdpxFile ? `REFI-QDA: ${savedRefiQdaFiles.qdpxFile.path}` : "",
      ].filter(Boolean).join(" · ");
      const rptSuffix = rptNote ? ` · ${rptNote}` : "";
      this.statusLineEl.setText(
        this.cancelled
          ? `Stopped after ${this.totals.done}/${this.totals.total} ${noun}(s) — ${this.totals.notes} notes, ${this.totals.visuals} visuals, ${this.totals.errors} errors.${rptSuffix}`
          : `Batch complete (${this.totals.done}/${this.totals.total}) — ${this.totals.highlights} verified quotes, ${this.totals.notes} notes, ${this.totals.visuals} visuals, ${this.totals.skipped} skipped, ${this.totals.errors} errors.${rptSuffix}`
      );
      if (!this.cancelled && processedCount > 0) {
        if (this.totals.errors === 0) {
          const hlPart = isResynth
            ? `${totalVerified} quotes reused`
            : `${this.totals.highlights} verified quotes`;
          this.setCompletionVisual(
            "ok",
            `${this.totals.done}/${this.totals.total} ${this.totals.total === 1 ? noun : nounPlural} finished · ${hlPart} · ${this.totals.notes} note${this.totals.notes === 1 ? "" : "s"} · ${this.totals.visuals} visual${this.totals.visuals === 1 ? "" : "s"}`
          );
        } else {
          this.setCompletionVisual(
            "warn",
            `${this.totals.done - this.totals.errors}/${this.totals.total} succeeded · ${this.totals.errors} error${this.totals.errors === 1 ? "" : "s"} (click Details… on red rows)`
          );
        }
        if (doneItems.length > 0) {
          const ms = await this.plugin.recordTriagedPapersAndCheckMilestone(doneItems.length, { showNotice: false });
          if (ms && ms.aphorism) {
            this.triggerMilestoneBannerShimmer(ms.aphorism);
          }
        }
        if (this.plugin.settings.focusChimeEnabled) {
          this.plugin.playStudioFocusChime();
        }
      }
    }
  }

  onClose() {
    this.cancelled = true;
    this.paused = false;
    if (typeof this._hideEyePopover === "function") {
      this._hideEyePopover();
      this._hideEyePopover = null;
    }
    if (typeof this._unsubCommandCenter === "function") {
      this._unsubCommandCenter();
      this._unsubCommandCenter = null;
    }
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

  renderSuiteHealthStrip(containerEl) {
    const status = this.plugin.getSuiteHealthStatus();
    const strip = containerEl.createDiv({ cls: "tpt-suite-strip" });
    const top = strip.createDiv({ cls: "tpt-suite-strip-top" });
    const pills = top.createDiv({ cls: "tpt-suite-pills" });
    for (const comp of status.companions) {
      const pill = pills.createSpan({
        cls: `tpt-suite-pill${comp.active ? " is-active" : ""}`,
      });
      pill.createSpan({ cls: "tpt-suite-dot" });
      pill.createSpan({
        text: `${comp.label}${comp.version ? ` v${comp.version}` : ""}`,
      });
      setObsTip(pill, comp.tooltip);
    }
    top.createSpan({
      cls: "tpt-suite-provider",
      text: `AI Provider: ${status.providerSummary}`,
    });

    const acts = strip.createDiv({ cls: "tpt-suite-actions" });
    const ccBtn = acts.createEl("button", {
      type: "button",
      cls: "mod-cta tpt-mini-btn",
      text: "🎛️ Command Center",
    });
    setObsTip(ccBtn, "Open the full-tab Researcher Suite Command Center (Objectives matrix, Study Packs, Palette Drift, Colleague Share Kits & Suite Cockpit)");
    ccBtn.addEventListener("click", () => {
      this.plugin.activateCommandCenterView("objectives");
    });

    const sparkleBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn tpt-sparkle-btn",
      text: "✨",
    });
    setObsTip(
      sparkleBtn,
      this.plugin.isAtelierUnlocked()
        ? "Atelier Collector Themes unlocked! (Click 5× or press Alt+Shift+E to shimmer)"
        : "Researcher Suite Studio (Easter egg: rapid-click 5× or press Alt+Shift+E for Epoché!)"
    );
    sparkleBtn.addEventListener("click", () => {
      this.plugin.recordSparkleClick(strip, () => this.display());
    });

    const syncBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn",
      text: "🔄 Sync Palette Across Suite",
    });
    setObsTip(syncBtn, "Synchronize your 9-slot semantic color palette across Note-Taker, PDF Triage, and Constellation");
    syncBtn.addEventListener("click", async () => {
      const n = await this.plugin.syncPaletteAcrossSuite();
      new Notice(
        n > 0
          ? `Synced 9-slot taxonomy palette across ${n} companion plugin${n === 1 ? "" : "s"}.`
          : "Palette ready (install Taxonomy Note-Taker or Constellation for cross-suite sync)."
      );
      this.display();
    });

    const presetBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn",
      text: "📚 Discipline Presets",
    });
    setObsTip(presetBtn, "Browse 5 zero-PII starter Methodology Packs (Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, Biomedical)");
    presetBtn.addEventListener("click", () => {
      this.plugin.openDisciplinePresetsModal(() => this.display());
    });

    const playBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn",
      text: "🧪 Try 60-Second Live Playground",
    });
    setObsTip(playBtn, "Create & open a temporary CC-BY 4.0 sandbox note pre-loaded with 3 short academic paragraphs — zero downloads required");
    playBtn.addEventListener("click", async () => {
      await this.plugin.launchLivePlayground();
    });

    const qsBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn tpt-help-btn",
      text: "? Quick Start",
    });
    qsBtn.addEventListener("click", () => {
      new QuickStartModal(this.app, this.plugin).open();
    });
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    const settingsBrand = containerEl.createDiv({ cls: "tpt-settings-brand" });
    const logoHost = settingsBrand.createDiv({ cls: "tpt-logo-graphic" });
    if (typeof DOMParser === "function") {
      try {
        const isLight = typeof document !== "undefined" && document.body && document.body.classList.contains("theme-light");
        const bg = isLight ? "#f8fafc" : "#0b101b";
        const cell = isLight ? "#ffffff" : "#111827";
        const stroke = isLight ? "#cbd5e1" : "#24324a";
        const muted = isLight ? "#64748b" : "#94a3b8";
        const acc = isLight ? "#0284c7" : "#38bdf8";
        const amber = isLight ? "#d97706" : "#fbbf24";
        const pink = isLight ? "#db2777" : "#ec4899";
        const ok = isLight ? "#059669" : "#34d399";
        const gradId = `tpt-settings-logo-hub-${isLight ? "light" : "dark"}`;
        const hubTop = isLight ? "#0ea5e9" : "#38bdf8";
        const hubBottom = isLight ? "#075985" : "#0369a1";
        const svgMarkup = [
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 46" width="76" height="46" role="img" aria-label="Taxonomy Triage logo">`,
          `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">`,
          `<stop offset="0" stop-color="${hubTop}"/><stop offset="1" stop-color="${hubBottom}"/>`,
          `</linearGradient></defs>`,
          `<rect x="0.5" y="0.5" width="75" height="45" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
          `<rect x="5" y="5" width="28" height="36" rx="7" fill="url(#${gradId})"/>`,
          `<path d="M12.5 12 H22.5 L26 15.5 V34 H12.5 Z" fill="#ffffff" opacity="0.22" stroke="#ffffff" stroke-width="1.35" stroke-linejoin="round"/>`,
          `<path d="M22.5 12 V15.5 H26" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>`,
          `<rect x="15" y="19.5" width="8.5" height="2.2" rx="1.1" fill="#ffffff" opacity="0.95"/>`,
          `<rect x="15" y="24" width="6.5" height="2.2" rx="1.1" fill="#ffffff" opacity="0.78"/>`,
          `<rect x="15" y="28.5" width="8" height="2.2" rx="1.1" fill="#ffffff" opacity="0.62"/>`,
          `<path d="M33 17 C36.5 17 36.5 14.5 40 14.5 M33 29 C36.5 29 36.5 34 40 34" fill="none" stroke="${acc}" stroke-width="1.25" stroke-linecap="round" opacity="0.82"/>`,
          `<circle cx="36.2" cy="23" r="1.4" fill="${acc}"/>`,
          `<rect x="40" y="5" width="31" height="19.5" rx="4.5" fill="${cell}" stroke="${acc}" stroke-opacity="0.55"/>`,
          `<rect x="44" y="9.2" width="16" height="2.8" rx="1.4" fill="${acc}"/>`,
          `<rect x="44" y="14" width="21" height="2.8" rx="1.4" fill="${amber}"/>`,
          `<rect x="44" y="18.8" width="13" height="2.8" rx="1.4" fill="${pink}"/>`,
          `<rect x="40" y="27.5" width="31" height="13.5" rx="4.5" fill="${cell}" stroke="${ok}" stroke-opacity="0.5"/>`,
          `<rect x="44" y="32" width="15" height="2.6" rx="1.3" fill="${muted}" opacity="0.75"/>`,
          `<rect x="44" y="36.2" width="10" height="2.1" rx="1.05" fill="${acc}" opacity="0.6"/>`,
          `<circle cx="65.2" cy="34.25" r="2.6" fill="${ok}"/>`,
          `</svg>`,
        ].join("");
        const parsed = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
        if (parsed?.documentElement?.nodeName?.toLowerCase() === "svg") {
          logoHost.appendChild(document.importNode(parsed.documentElement, true));
        }
      } catch (_) {}
    }
    settingsBrand.createEl("h2", { text: "Taxonomy Triage" });

    this.renderSuiteHealthStrip(containerEl);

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

    const fleetPlugin = this.plugin.getVaultFleetSyncPlugin();
    if (fleetPlugin && typeof fleetPlugin.openSecretsTab === "function") {
      const relayInfo =
        typeof fleetPlugin.getSecretRelayStatus === "function"
          ? fleetPlugin.getSecretRelayStatus()
          : null;
      const descText =
        relayInfo && relayInfo.pullableCount > 0
          ? `${relayInfo.pullableCount} shared key(s) ready to pull from Vault Fleet Sync into this vault's SecretStorage.`
          : "API keys are stored per-vault in Obsidian SecretStorage. Use Vault Fleet Sync → Secrets & keys to copy keys across your local vaults without storing them in vault files.";
      const fleetRow = new Setting(containerEl)
        .setName("Cross-vault API key sync (Vault Fleet Sync)")
        .setDesc(descText);
      if (
        relayInfo &&
        relayInfo.pullableCount > 0 &&
        typeof fleetPlugin.pullSharedSecretsIntoCurrentVault === "function"
      ) {
        fleetRow.addButton((b) =>
          b
            .setButtonText(`↓ Pull keys (${relayInfo.pullableCount})`)
            .setCta()
            .onClick(() => {
              fleetPlugin.pullSharedSecretsIntoCurrentVault({
                silent: false,
                force: true,
              });
              this.display();
            })
        );
      }
      fleetRow.addButton((b) =>
        b.setButtonText("🔑 Open Secrets & keys").onClick(async () => {
          await fleetPlugin.openSecretsTab();
        })
      );
    }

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
              const cfg = this.plugin.getLlmConfig();
              const localHint =
                TriageCore.isLocalLLM(cfg) && list.length <= 1
                  ? " Local Ollama only lists models pulled on this machine — run 'ollama pull qwen2.5:14b' in terminal to add more."
                  : "";
              if (!list.length) {
                new Notice("No models returned by endpoint." + localHint, 6000);
              } else {
                if (localHint) new Notice(`Found ${list.length} local model(s).${localHint}`, 6000);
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
            new Notice("Taxonomy Triage: connection succeeded.");
          } catch (e) {
            new Notice(`Connection test failed: ${e.message}`);
          } finally {
            b.setDisabled(false);
            b.setButtonText("Test connection");
          }
        })
      );

    // ── Dual-Tier Frontier Reasoning Model (Collapsible, Optional) ─────────
    const frontierDetails = containerEl.createEl("details", { cls: "tpt-frontier-details" });
    if (this.plugin.settings.frontierEnabled) frontierDetails.open = true;
    const frontierSum = frontierDetails.createEl("summary", {
      cls: "tpt-frontier-summary",
      text: `🧠 Frontier Reasoning Model (Dual-Tier Escalation) — ${
        this.plugin.settings.frontierEnabled && this.plugin.settings.frontierModel
          ? `${this.plugin.settings.frontierProvider || this.plugin.settings.provider} · ${this.plugin.settings.frontierModel}`
          : "Optional (Standard model used by default)"
      }`,
    });
    setObsTip(
      frontierSum,
      "Keep a fast, inexpensive model for bulk Pass 1 PDF scanning and escalate on demand to a frontier reasoning model for Diagnostic Critique, Neoteric Spark, and Surgical Pass-2 Re-Synthesis."
    );
    const fBody = frontierDetails.createDiv({ cls: "tpt-frontier-body" });

    new Setting(fBody)
      .setName("Enable Frontier reasoning tier")
      .setDesc("Unlocks live ⚡ Standard | 🧠 Frontier escalation pills in Authoring Studio 2.0 and Surgical Pass-2 Re-Synthesis. Automatically falls back to your Standard model if unconfigured.")
      .addToggle((tg) =>
        tg.setValue(Boolean(this.plugin.settings.frontierEnabled)).onChange(async (v) => {
          this.plugin.settings.frontierEnabled = v;
          await this.plugin.saveSettings();
          this.display();
        })
      );

    new Setting(fBody)
      .setName("Frontier provider")
      .setDesc("Same provider as Standard inherits your primary API key automatically when Frontier API key is left blank.")
      .addDropdown((dd) =>
        dd
          .addOption("gemini", "Google Gemini API")
          .addOption("anthropic", "Anthropic Claude API")
          .addOption("openai", "OpenAI-compatible / Local Ollama / OpenRouter / Groq")
          .setValue(this.plugin.settings.frontierProvider || this.plugin.settings.provider || "gemini")
          .onChange(async (v) => {
            this.plugin.settings.frontierProvider = v;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    const fProv = this.plugin.settings.frontierProvider || this.plugin.settings.provider || "gemini";
    new Setting(fBody)
      .setName("Frontier model ID")
      .setDesc("e.g., gemini-3.5-pro, claude-opus-4-6, o3, or a larger local Ollama model.")
      .addText((t) =>
        t
          .setPlaceholder(
            fProv === "anthropic"
              ? "claude-opus-4-6"
              : fProv === "openai"
              ? "o3 or qwen2.5:32b"
              : "gemini-3.5-pro"
          )
          .setValue(this.plugin.settings.frontierModel || "")
          .onChange(async (v) => {
            this.plugin.settings.frontierModel = v.trim();
            await this.plugin.saveSettings();
          })
      )
      .addButton((b) =>
        b.setButtonText("↻ Fetch models").onClick(async () => {
          b.setDisabled(true);
          try {
            const list = await this.plugin.fetchLiveModelsForTier("frontier");
            if (!list.length) {
              new Notice("No compatible models returned by Frontier endpoint.");
            } else {
              new SimpleItemPickerModal(
                this.app,
                list.map((m) => ({ id: m.id, label: m.label === m.id ? m.id : `${m.id} — ${m.label}` })),
                "Select a Frontier reasoning model…",
                async (chosen) => {
                  this.plugin.settings.frontierModel = chosen.id;
                  this.plugin.settings.frontierEnabled = true;
                  await this.plugin.saveSettings();
                  this.display();
                  new Notice(`Selected Frontier model: ${chosen.id}`);
                }
              ).open();
            }
          } catch (e) {
            new Notice(`Fetch Frontier models failed: ${e.message}`);
          } finally {
            b.setDisabled(false);
          }
        })
      );

    new Setting(fBody)
      .setName("Frontier API key (optional when matching primary provider)")
      .setDesc("Stored in Obsidian secretStorage when available. Leave blank to inherit your primary key for the same provider.")
      .addText((t) => {
        t.inputEl.type = "password";
        t.setPlaceholder("Leave blank to inherit primary provider key")
          .setValue(this.plugin.getSecret(SECRET_IDS.frontier, "frontierApiKey"))
          .onChange(async (v) => {
            await this.plugin.setSecret(SECRET_IDS.frontier, "frontierApiKey", v.trim());
          });
      });

    if (fProv === "openai") {
      new Setting(fBody)
        .setName("Frontier Base URL (optional when matching primary)")
        .setDesc("Example: https://api.openai.com/v1, https://openrouter.ai/api/v1, or http://localhost:11434/v1")
        .addText((t) =>
          t
            .setPlaceholder(this.plugin.settings.openaiBaseURL || "http://localhost:11434/v1")
            .setValue(this.plugin.settings.frontierBaseUrl || "")
            .onChange(async (v) => {
              this.plugin.settings.frontierBaseUrl = v.trim();
              await this.plugin.saveSettings();
            })
        );
    }

    new Setting(fBody)
      .setName("Default tier for high-cognition actions")
      .setDesc("Choose whether Critique, Neoteric Spark, and Surgical Pass-2 Re-Synthesis default to ⚡ Standard or 🧠 Frontier.")
      .addDropdown((dd) =>
        dd
          .addOption("bulk", "⚡ Standard (Fast Bulk Model)")
          .addOption("frontier", "🧠 Frontier (Reasoning Escalation)")
          .setValue(this.plugin.settings.defaultHighCognitionTier || "bulk")
          .onChange(async (v) => {
            this.plugin.settings.defaultHighCognitionTier = v === "frontier" ? "frontier" : "bulk";
            await this.plugin.saveSettings();
          })
      )
      .addButton((b) =>
        b.setButtonText("Test Frontier").onClick(async () => {
          b.setDisabled(true);
          b.setButtonText("Testing…");
          try {
            const info = await this.plugin.testConnectionForTier("frontier");
            new Notice(
              info.fallbackUsed
                ? `Frontier fallback active (${info.fallbackReason}) — verified Standard model ${info.model}.`
                : `🧠 Frontier connection succeeded (${info.provider} · ${info.model}).`
            );
          } catch (e) {
            new Notice(`Frontier test failed: ${e.message}`);
          } finally {
            b.setDisabled(false);
            b.setButtonText("Test Frontier");
          }
        })
      );

    // ── Semantic Taxonomy ──────────────────────────────────────────────────
    new Setting(containerEl).setName("Semantic taxonomy").setHeading();

    const tax = this.plugin.resolveActiveTaxonomy();
    const isInherited = tax.source === "taxonomy-notetaker";
    const syncStatus = this.plugin.getPaletteSyncStatus();

    const syncBanner = containerEl.createDiv({ cls: `tpt-sync-banner is-${syncStatus.status}` });
    syncBanner.createSpan({ cls: "tpt-sync-banner-text", text: syncStatus.badgeText });
    if (syncStatus.status === "drifted") {
      const diffDetail = syncStatus.diffs
        .slice(0, 4)
        .map((d) => `Slot ${d.num}: ${d.localHex || "—"} vs ${d.ntHex || "—"}`)
        .join(" · ");
      syncBanner.createSpan({ cls: "tpt-sync-banner-detail", text: diffDetail });
      const btnSyncNow = syncBanner.createEl("button", { cls: "tpt-mini-btn tpt-sync-now-btn", text: "Sync Now" });
      btnSyncNow.type = "button";
      btnSyncNow.addEventListener("click", async () => {
        await this.plugin.syncPaletteFromNoteTaker();
        new Notice("Synced palette from Taxonomy Note-Taker.");
        this.display();
      });
    }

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

    const palSyncSetting = new Setting(containerEl)
      .setName("Palette sync & shareable codebook")
      .setDesc("Export a human-readable & reloadable Taxonomy Codebook (.md), REFI-QDA Codebook (.qdc), or Palette JSON, or import from .md Codebook, Methodology Pack, Triage Report, REFI-QDA (.qdc / .qdpx), or JSON.");
    palSyncSetting.settingEl.addClass("tpt-settings-stacked-item");
    const palActionBar = containerEl.createDiv({ cls: "tpt-settings-btn-bar" });
    const addPalActionBtn = (label, tip, handler) => {
      const btn = palActionBar.createEl("button", { type: "button", text: label });
      if (tip) setObsTip(btn, tip);
      btn.addEventListener("click", handler);
      return btn;
    };
    addPalActionBtn("📄 Export codebook (.md)", "Save a reloadable Markdown Taxonomy Codebook to your vault", async () => {
      await this.plugin.exportPaletteCodebookMarkdown();
    });
    addPalActionBtn("🔬 Export REFI-QDA (.qdc)", "Export standard REFI-QDA Codebook XML for ATLAS.ti, NVivo & MAXQDA", async () => {
      await this.plugin.exportRefiQdaCodebookQdc();
    });
    addPalActionBtn("📋 Copy palette JSON", "Copy active taxonomy palette JSON to clipboard", async () => {
      await this.plugin.copyPaletteJson();
    });
    addPalActionBtn("📚 Discipline Presets…", "Browse curated academic discipline methodology packs", () => {
      this.plugin.openDisciplinePresetsModal(() => this.display());
    });
    addPalActionBtn("📂 Import Shared Taxonomy (.md / .qdc / .qdpx)…", "Import codebook or methodology pack from Markdown, REFI-QDA, or JSON", () => {
      new MethodologyImportModal(this.app, this.plugin, {
        defaultScope: "ask",
        onComplete: () => this.display(),
      }).open();
    });
    addPalActionBtn("↺ Reset defaults", "Restore the default 9-slot academic taxonomy palette", async () => {
      this.plugin.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
      this.plugin.settings.enabledSlots = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
      await this.plugin.saveSettings();
      this.display();
      new Notice("Reset built-in taxonomy palette to defaults.");
    });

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
    // ── Markdown AI Semantic Highlighting ("Zing") ──────────────────────────
    new Setting(containerEl).setName('Markdown AI Semantic Highlighting ("Zing")').setHeading();
    containerEl.createEl("p", {
      cls: "tpt-settings-note",
      text: "Applies verbatim-verified semantic highlighting directly inside Markdown notes (via Note-Taker's below-selection Zing bar, Command Palette, or right-clicking Markdown notes/folders). Protects frontmatter, code blocks, LaTeX, links, and existing manual highlights.",
    });

    new Setting(containerEl)
      .setName("Default Markdown highlighting style")
      .setDesc("Layered Study Style pairs soft highlights with bright colored underlines on anchor phrases (matching the Note-Taker visual hierarchy).")
      .addDropdown((dd) => {
        dd.addOption("layered", "✨ Layered Study Style (Highlight + Underline)");
        dd.addOption("highlight", "🖍️ Highlights Only");
        dd.addOption("text", "🎨 Semantic Text Color");
        dd.addOption("underline", "🖊️ Subtle Underlines");
        dd.setValue(this.plugin.settings.mdHighlightStyle || "layered");
        dd.onChange(async (val) => {
          this.plugin.settings.mdHighlightStyle = val;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Default Layered underline mode")
      .setDesc("Same-Color Emphasis underlines key anchor phrases in the matching highlight color. Cross-Category Dual-Coding uses a second category's color when two meanings overlap.")
      .addDropdown((dd) => {
        dd.addOption("same-color", "Same-Color Emphasis (Default)");
        dd.addOption("cross-code", "Cross-Category Dual-Coding");
        dd.setValue(this.plugin.settings.mdLayeredMode || "same-color");
        dd.onChange(async (val) => {
          this.plugin.settings.mdLayeredMode = val;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Default coding density")
      .setDesc("Controls how much prose is highlighted to keep notes scannable without turning paragraphs into walls of color.")
      .addDropdown((dd) => {
        dd.addOption("sparse", "Sparse (~15–25% · high-signal snippets)");
        dd.addOption("balanced", "Balanced (~30–45% · recommended)");
        dd.addOption("thorough", "Thorough (~50–65% · dense qualitative coding)");
        dd.setValue(this.plugin.settings.mdHighlightDensity || "balanced");
        dd.onChange(async (val) => {
          this.plugin.settings.mdHighlightDensity = val;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Embed hover rationales (title attribute)")
      .setDesc("Stores the AI category and brief reason in each tag's HTML title attribute so hovering shows why a phrase was coded with zero prose clutter.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.mdIncludeTooltips !== false).onChange(async (val) => {
          this.plugin.settings.mdIncludeTooltips = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Permit layering over existing manual highlights")
      .setDesc("When enabled, AI coding inspects text inside your manual highlights and layers orthogonally (e.g., colored underline over manual highlight, or highlight inside manual text color) without modifying your manual tags. Clear [AI] still removes only AI layers.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.mdPermitLayering).onChange(async (val) => {
          this.plugin.settings.mdPermitLayering = val;
          await this.plugin.saveSettings();
        })
      );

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

    new Setting(containerEl)
      .setName("Color Taxonomy Key in summary notes")
      .setDesc("Optionally include a collapsible Color Taxonomy Key legend callout in generated Markdown summaries.")
      .addDropdown((dd) =>
        dd
          .addOption("off", "Off")
          .addOption("top", "Top of summary")
          .addOption("bottom", "Bottom of summary")
          .setValue(this.plugin.settings.noteIncludeTaxonomyKey || "off")
          .onChange(async (v) => {
            this.plugin.settings.noteIncludeTaxonomyKey = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Research Objective Brief in summary notes")
      .setDesc("Optionally embed the active Research Objective(s) and primed brief inside generated summaries for methodological transparency.")
      .addDropdown((dd) =>
        dd
          .addOption("off", "Off")
          .addOption("top", "Top of summary")
          .addOption("bottom", "Bottom of summary")
          .setValue(this.plugin.settings.noteIncludeObjectiveBrief || "off")
          .onChange(async (v) => {
            this.plugin.settings.noteIncludeObjectiveBrief = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Saved Research Objectives folder")
      .setDesc("Vault folder for reloadable Research Objective (.md) notes and exported Methodology Packs.")
      .addText((t) =>
        t
          .setPlaceholder("_Research_Objectives")
          .setValue(this.plugin.settings.objectivesFolder || "_Research_Objectives")
          .onChange(async (v) => {
            this.plugin.settings.objectivesFolder = v.trim() || "_Research_Objectives";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Auto-save Full Batch Triage Reports (.md)")
      .setDesc("Saves a complete Markdown Run Report (LLM model, per-PDF self-audit table, and embedded reloadable Methodology Pack) after every batch run.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.saveBatchReportMd !== false).onChange(async (v) => {
          this.plugin.settings.saveBatchReportMd = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Batch Triage Reports folder")
      .addText((t) =>
        t
          .setPlaceholder("_Triage_Reports")
          .setValue(this.plugin.settings.triageReportsFolder || "_Triage_Reports")
          .onChange(async (v) => {
            this.plugin.settings.triageReportsFolder = v.trim() || "_Triage_Reports";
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
        .setName("Coder ID (Team & IRR)")
        .setDesc("2 to 12 letters or digits (for example, your initials). Stamps REFI-QDA exports and your IRR coding bundles so teammates' codings stay separate.")
        .addText((t) =>
          t
            .setPlaceholder("e.g. initials")
            .setValue(this.plugin.settings.coderId || "")
            .onChange(async (v) => {
              this.plugin.settings.coderId = CommandCenterCore.normalizeCoderId(v);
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
          .addOption("slides", "🎞️ Seminar / Committee Slide Deck (5-slide 16:9 PDF + Marp .md)")
          .setValue(this.plugin.settings.visualBookLayout)
          .onChange(async (v) => {
            this.plugin.settings.visualBookLayout = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Also export Marp / Obsidian Slides (.md) for Slide Deck layout")
      .setDesc("When Seminar Slide Deck (16:9) is selected, saves a companion Marp / Obsidian Slides presentation (.md) alongside the 16:9 vector PDF.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.visualBookExportMarpMd !== false).onChange(async (v) => {
          this.plugin.settings.visualBookExportMarpMd = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Auto-export Living Literature Matrix (.csv + .base) & PRISMA SVG")
      .setDesc("On batch completion, automatically writes a structured CSV matrix, Obsidian Bases (.base) database, and vector PRISMA screening summary card to _Triage_Reports/.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.exportLiteratureMatrix !== false).onChange(async (v) => {
          this.plugin.settings.exportLiteratureMatrix = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Hydrate note YAML frontmatter for Obsidian Bases")
      .setDesc("Non-destructively upserts tpt_reading_tier, tpt_thesis, tpt_methods, tpt_findings_count, tpt_open_gaps, tpt_lens_alignment, and tpt_audit_health into triaged notes.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.hydrateFrontmatter !== false).onChange(async (v) => {
          this.plugin.settings.hydrateFrontmatter = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Export Standalone Interactive Advisor HTML Brief (.html) by default")
      .setDesc("Saves a 100% offline OLED near-black (#05070a) HTML brief with Light/Dark toggle, clickable slot filter pills, live search, collapsible verbatim quotes, and embedded zoomable SVG Visual Book to _Triage_Reports/.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.exportAdvisorBriefHtml).onChange(async (v) => {
          this.plugin.settings.exportAdvisorBriefHtml = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Export Defense / Exam Prep Q&A Deck (.md + Anki .tsv) by default")
      .setDesc("Generates verbatim-grounded Qualifying Exam / Defense / Viva Q&A cards (Obsidian Spaced Repetition #flashcards/triage .md and Anki .tsv) anchored to surviving Pass 1 highlight IDs and printed pages.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.exportDefenseQADeck).onChange(async (v) => {
          this.plugin.settings.exportDefenseQADeck = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Export REFI-QDA Project (.qdpx) & Coded Excerpts (.csv) by default")
      .setDesc("Saves a standards-compliant REFI-QDA 1.0 (.qdpx) archive for NVivo, ATLAS.ti, MAXQDA, and Taguette alongside a clean flat Coded Excerpts table (.csv) in _Triage_Reports/.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.exportRefiQdaBridge).onChange(async (v) => {
          this.plugin.settings.exportRefiQdaBridge = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Canvas theme")
      .setDesc(
        this.plugin.isAtelierUnlocked()
          ? "Includes 4 unlocked Atelier Collector Visual Book themes (Cyanotype, Parchment, Bauhaus, Synthwave)."
          : "Choose Match Obsidian, Dark, or Light (press Alt+Shift+E or rapid-click ✨ 5× to unlock 4 collector Atelier themes)."
      )
      .addDropdown((dd) => {
        for (const [val, lbl] of this.plugin.getVisualBookThemeOptions({
          currentTheme: this.plugin.settings.visualBookTheme,
        })) {
          dd.addOption(val, lbl);
        }
        dd.setValue(this.plugin.settings.visualBookTheme).onChange(async (v) => {
          this.plugin.settings.visualBookTheme = v;
          await this.plugin.saveSettings();
        });
      });

    if (this.plugin.isAtelierUnlocked()) {
      new Setting(containerEl)
        .setName("Show Atelier Collector Visual Book themes")
        .setDesc("Display the 4 museum-grade Atelier themes (1890s Cyanotype, Illuminated Parchment, Swiss Bauhaus, Obsidian Synthwave) in theme pickers.")
        .addToggle((tg) =>
          tg.setValue(this.plugin.settings.showAtelierThemes !== false).onChange(async (v) => {
            this.plugin.settings.showAtelierThemes = v;
            if (!v && VisualBookCore.ATELIER_THEME_IDS.includes(String(this.plugin.settings.visualBookTheme || "").toLowerCase())) {
              this.plugin.settings.visualBookTheme = "auto";
            }
            await this.plugin.saveSettings();
            this.plugin.propagateAtelierStateToSuite(true, v);
            this.display();
          })
        );
    }

    new Setting(containerEl)
      .setName("Milestone Constellation Shimmer & scholarly aphorisms")
      .setDesc(
        `Traces a subtle 2-second golden constellation shimmer across the completion banner on your 10th, 50th, and 100th triaged paper (total triaged so far: ${Number(this.plugin.settings.totalTriagedCount) || 0}).`
      )
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.enableMilestoneShimmer !== false).onChange(async (v) => {
          this.plugin.settings.enableMilestoneShimmer = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Studio Focus Chime on batch completion")
      .setDesc("Synthesizes a quiet, pure-WebAudio 2-note Rhodes pentatonic chord when a background batch completes (zero audio files; muted by default; also toggleable by clicking the ✅ COMPLETE badge).")
      .addButton((b) =>
        b.setButtonText("▶ Preview Chime").onClick(() => {
          this.plugin.playStudioFocusChime({ force: true });
        })
      )
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.focusChimeEnabled).onChange(async (v) => {
          this.plugin.settings.focusChimeEnabled = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Show Handyman's Workbench workshop mottos")
      .setDesc('Displays subtle rotating workshop mottos (such as "Measure twice, cite once.") inside Handyman\'s Workbench.')
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.showHandymanMottos !== false).onChange(async (v) => {
          this.plugin.settings.showHandymanMottos = v;
          await this.plugin.saveSettings();
          this.plugin.notifyCommandCenterChanged("handyman-mottos-toggle");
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
      .setName("Include Color Taxonomy Key card in Visual Books")
      .setDesc("Adds a compact museum-style Color Taxonomy Key pill strip to Excalidraw & PDF Visual Books.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.visualBookIncludeTaxonomyKey).onChange(async (v) => {
          this.plugin.settings.visualBookIncludeTaxonomyKey = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Include Research Objective Brief card in Visual Books")
      .setDesc("Adds a color-accented Research Objective Context card documenting the active goal, framework brief, and lenses inside Visual Books.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.visualBookIncludeObjectiveBrief).onChange(async (v) => {
          this.plugin.settings.visualBookIncludeObjectiveBrief = v;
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
    this._ccListeners = new Set();
    this._lastCorpusSaturationItems = [];
    this._lastVaultResearchAssets = [];
    await this.loadSettings();

    this.addSettingTab(new TaxonomyTriageSettingTab(this.app, this));

    // v1.13.0–v1.18.0 Researcher Suite Command Center + Live Right-Sidebar Research Radar
    if (typeof this.registerView === "function" && typeof createCommandCenterViewClass === "function") {
      const CommandCenterView = createCommandCenterViewClass({
        ItemView,
        Modal,
        Notice,
        TFile,
        TriageCore,
        CommandCenterCore,
        setCssVar,
        setObsTip,
        VIEW_TYPE_COMMAND_CENTER,
      });
      this.registerView(VIEW_TYPE_COMMAND_CENTER, (leaf) => new CommandCenterView(leaf, this));
    }

    if (typeof this.registerView === "function" && typeof createResearchRadarViewClass === "function") {
      const ResearchRadarView = createResearchRadarViewClass({
        ItemView,
        Notice,
        TFile,
        TriageCore,
        CommandCenterCore,
        setCssVar,
        setObsTip,
        VIEW_TYPE_RESEARCH_RADAR,
      });
      this.registerView(VIEW_TYPE_RESEARCH_RADAR, (leaf) => new ResearchRadarView(leaf, this));
    }

    if (typeof this.addRibbonIcon === "function") {
      this.addRibbonIcon("layout-dashboard", "Open Researcher Suite Command Center", () => {
        this.activateCommandCenterView();
      });
      this.addRibbonIcon("radar", "Open Research Radar (Right Sidebar)", () => {
        this.activateResearchRadarView();
      });
    }

    this.addCommand({
      id: "open-command-center",
      name: "🎛️ Open Researcher Suite Command Center",
      callback: () => this.activateCommandCenterView(),
    });

    this.addCommand({
      id: "open-research-radar",
      name: "📡 Open Research Radar (Right Sidebar)",
      callback: () => this.activateResearchRadarView(),
    });

    this.addCommand({
      id: "open-research-assets-hub",
      name: "🗂️ Open Research Assets & Triage Analytics",
      callback: () => this.activateCommandCenterView("assets"),
    });

    this.addCommand({
      id: "open-handyman-workbench",
      name: "🔧 Open Handyman's Workbench (Diagnostics & Safe Repairs)",
      callback: async () => {
        const view = await this.activateCommandCenterView("cockpit");
        if (view && typeof view.openHandymanWorkbenchModal === "function") {
          view.openHandymanWorkbenchModal({ autoSweep: true });
        }
      },
    });

    this.setupStatusBarStudySwitcher();
    this.registerWithSuiteRegistry();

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
          console.error("[Taxonomy Triage]", e);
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
            console.error("[Taxonomy Triage]", e);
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
          console.error("[Taxonomy Triage]", e);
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
            console.error("[Taxonomy Triage]", e);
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
      name: "📂 Import Shared Taxonomy, REFI-QDA (.qdc/.qdpx), Objective, or Pack…",
      callback: () => {
        new MethodologyImportModal(this.app, this, { defaultScope: "ask" }).open();
      },
    });

    this.addCommand({
      id: "export-refi-qda-codebook",
      name: "🔬 Export REFI-QDA Codebook (.qdc) for NVivo / ATLAS.ti / MAXQDA",
      callback: () =>
        this.exportRefiQdaCodebookQdc().catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`REFI-QDA codebook export failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "export-methodology-pack",
      name: "📦 Export Full Research Methodology Pack (.md)",
      callback: () =>
        this.exportMethodologyPackMarkdown().catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`Export failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "manage-research-objectives",
      name: "🎯 Manage Research Objectives / Project Lenses…",
      callback: () => this.openResearchObjectivesModal(),
    });

    this.addCommand({
      id: "browse-discipline-presets",
      name: "📚 Browse Discipline Methodology Presets…",
      callback: () => this.openDisciplinePresetsModal(),
    });

    this.addCommand({
      id: "launch-live-playground",
      name: "🧪 Launch 60-Second Live Playground (Zero-Download Sandbox)",
      callback: () =>
        this.launchLivePlayground().catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`Playground failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "unlock-atelier-epoche",
      name: "✨ Epoché: Unlock Atelier Collector Visual Book Themes",
      hotkeys: [{ modifiers: ["Alt", "Shift"], key: "E" }],
      callback: () => {
        this.unlockAtelierThemes();
      },
    });

    this.addCommand({
      id: "zing-selected-markdown",
      name: "✨ AI Zing Selected Text (Semantic Highlight)",
      editorCallback: (editor, view) =>
        this.zingActiveSelection({ editor, view }).catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`AI Zing failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "triage-active-markdown-note",
      name: "📝 AI Highlight & Triage Active Markdown Note…",
      callback: () => {
        const md = this.getActiveMarkdownFile();
        if (!md) {
          new Notice("Open a Markdown note first.");
          return;
        }
        this.openBatchTriageModal([md], `📝 Triage Note: ${md.basename}`, { modeHint: "inline-only" });
      },
    });

    this.addCommand({
      id: "open-run-history-active-note",
      name: "🕰️ Run History, Diff & Surgical Pass-2 Re-Synthesize (Active Note)…",
      callback: () => {
        const md = this.getActiveMarkdownFile();
        if (!md) {
          new Notice("Open a triaged Markdown note first.");
          return;
        }
        this.openRunHistoryDiffModal(md);
      },
    });

    this.addCommand({
      id: "open-command-center-notebooklm",
      name: "📓 Open NotebookLM Studio & Grounded Prompt Workbench",
      callback: () => {
        this.activateCommandCenterView("notebooklm");
      },
    });

    this.addCommand({
      id: "clear-ai-markdown-highlights",
      name: "🧹 Clear [AI] Markdown Highlights in Active Note",
      callback: () => {
        const md = this.getActiveMarkdownFile();
        if (!md) {
          new Notice("Open a Markdown note first.");
          return;
        }
        this.clearAIMarkdownHighlightsInNote(md).catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`Clear failed: ${e.message}`);
        });
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension && file.extension.toLowerCase() === "pdf") {
          menu.addItem((item) => {
            item
              .setTitle("Analyze with Taxonomy Triage")
              .setIcon("highlighter")
              .onClick(() =>
                this.openBatchTriageModal([file], `🧠 Triage PDF: ${file.basename}`, {
                  onSingleInteractivePreview: () => this.analyzeVaultPdf(file),
                })
              );
          });
          menu.addItem((item) => {
            item
              .setTitle("🎨 Generate Excalidraw Visual Book")
              .setIcon("layout-dashboard")
              .onClick(() => this.analyzeVaultPdf(file, null, { forceVisualBook: true }));
          });
          menu.addItem((item) => {
            item
              .setTitle("📡 Inspect in Research Radar")
              .setIcon("radar")
              .onClick(() => this.activateResearchRadarView(file));
          });
          menu.addItem((item) => {
            item
              .setTitle("🗑️ Undo / Clear Triage Assets for This PDF…")
              .setIcon("trash")
              .onClick(() =>
                this.runInteractiveClearAllTriage([file], file.basename).catch((e) => {
                  console.error("[Taxonomy Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (file instanceof TFile && file.extension && file.extension.toLowerCase() === "md" && !/\.excalidraw\.md$/i.test(file.path)) {
          if (this.isNoteTriagedFast(file)) {
            menu.addItem((item) => {
              item
                .setTitle("🔄 Surgical Pass-2 Re-Synthesize")
                .setIcon("refresh-cw")
                .onClick(() => this.openRunHistoryDiffModal(file));
            });
            menu.addItem((item) => {
              item
                .setTitle("📡 Inspect in Research Radar")
                .setIcon("radar")
                .onClick(() => this.activateResearchRadarView(file));
            });
          }
          menu.addItem((item) => {
            item
              .setTitle("✨ AI Highlight & Triage Markdown Note…")
              .setIcon("sparkles")
              .onClick(() =>
                this.openBatchTriageModal([file], `📝 Triage Note: ${file.basename}`, { modeHint: "inline-only" })
              );
          });
          menu.addItem((item) => {
            item
              .setTitle("🧹 Clear [AI] Markdown Highlights in This Note")
              .setIcon("eraser")
              .onClick(() =>
                this.clearAIMarkdownHighlightsInNote(file).catch((e) => {
                  console.error("[Taxonomy Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (file instanceof TFolder) {
          const folderPdfs = this.collectPdfsInFolder(file);
          const folderMds = this.collectMarkdownInFolder(file);
          menu.addItem((item) => {
            item
              .setTitle("▶ Triage Folder in Command Center")
              .setIcon("sliders-horizontal")
              .onClick(() => this.activateCommandCenterView("objectives", { folderPath: file.path }));
          });
          menu.addItem((item) => {
            item
              .setTitle("📓 Compile Folder NotebookLM Packet")
              .setIcon("book-open")
              .onClick(() =>
                this.compileFolderNotebookLMPacket(file).catch((e) => {
                  console.error("[Taxonomy Triage]", e);
                  new Notice(`NotebookLM packet failed: ${e.message}`);
                })
              );
          });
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
                    console.error("[Taxonomy Triage]", e);
                    new Notice(`Clear failed: ${e.message}`);
                  })
                );
            });
          }
          if (folderMds.length > 0) {
            menu.addItem((item) => {
              item
                .setTitle(`✨ Batch AI Highlight Markdown Notes in Folder (${folderMds.length})…`)
                .setIcon("sparkles")
                .onClick(() =>
                  this.openBatchTriageModal(
                    folderMds,
                    `📝 Batch Highlight Folder: ${file.name || file.path} (${folderMds.length} note${folderMds.length === 1 ? "" : "s"})`,
                    { modeHint: "inline-only" }
                  )
                );
            });
          }
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("files-menu", (menu, files) => {
        const list = Array.isArray(files) ? files : [];
        const pdfs = list.filter((f) => f instanceof TFile && f.extension && f.extension.toLowerCase() === "pdf");
        const mds = list.filter(
          (f) => f instanceof TFile && f.extension && f.extension.toLowerCase() === "md" && !/\.excalidraw\.md$/i.test(f.path)
        );
        if (pdfs.length >= 2 && mds.length === 0) {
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
                  console.error("[Taxonomy Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (mds.length >= 2 && pdfs.length === 0) {
          menu.addItem((item) => {
            item
              .setTitle(`✨ Batch AI Highlight ${mds.length} Selected Markdown Notes…`)
              .setIcon("sparkles")
              .onClick(() =>
                this.openBatchTriageModal(mds, `📝 Batch Highlight ${mds.length} Selected Notes`, {
                  modeHint: "inline-only",
                })
              );
          });
          menu.addItem((item) => {
            item
              .setTitle(`🧹 Undo / Clear [AI] Triage on ${mds.length} Selected Notes…`)
              .setIcon("eraser")
              .onClick(() =>
                this.runInteractiveClearAllTriage(mds, `${mds.length} selected Markdown notes`).catch((e) => {
                  console.error("[Taxonomy Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (pdfs.length + mds.length >= 2 && pdfs.length > 0 && mds.length > 0) {
          const mixed = [...pdfs, ...mds];
          menu.addItem((item) => {
            item
              .setTitle(`🧠 Batch Triage ${mixed.length} Selected Files (${pdfs.length} PDF + ${mds.length} MD)…`)
              .setIcon("layers")
              .onClick(() =>
                this.openBatchTriageModal(
                  mixed,
                  `🧠 Batch Triage ${mixed.length} Files (${pdfs.length} PDF + ${mds.length} MD)`,
                  { modeHint: "inline+summary" }
                )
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
            .setTitle("🧠 Analyze PDF with Taxonomy Triage")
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
                console.error("[Taxonomy Triage]", e);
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
                  console.error("[Taxonomy Triage]", e);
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
            .setTitle("🧠 Analyze PDF with Taxonomy Triage")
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
      this.refreshStatusBarStudySwitcher();
      this.registerStandaloneZingDiscoverability();
    });
  }

  hasTaxonomyNoteTakerActive() {
    const plugins = this.app?.plugins?.plugins || {};
    return Boolean(plugins["taxonomy-notetaker"] || plugins["obsidian-taxonomy-notetaker"]);
  }

  hideStandaloneZingPill() {
    if (this._standaloneZingTimer) {
      clearTimeout(this._standaloneZingTimer);
      this._standaloneZingTimer = null;
    }
    if (this._standaloneZingPill) {
      try {
        this._standaloneZingPill.remove();
      } catch (_) {}
      this._standaloneZingPill = null;
    }
  }

  registerStandaloneZingDiscoverability() {
    if (this._standaloneZingRegistered) return;
    this._standaloneZingRegistered = true;

    // 1. Native Editor Context Menu entry whenever text (>= 10 chars) is selected in Markdown
    if (typeof this.registerEvent === "function" && this.app?.workspace?.on) {
      this.registerEvent(
        this.app.workspace.on("editor-menu", (menu, editor, view) => {
          if (this.hasTaxonomyNoteTakerActive()) return;
          const sel = editor && typeof editor.getSelection === "function" ? String(editor.getSelection() || "") : "";
          if (sel.trim().length < 10) return;
          menu.addSeparator();
          menu.addItem((item) =>
            item
              .setTitle("✨ AI Zing Selected Text (Taxonomy Highlight)")
              .setIcon("sparkles")
              .onClick(() => {
                this.zingActiveSelection({ editor, view }).catch((e) => {
                  new Notice(`AI Zing failed: ${e.message}`);
                });
              })
          );
        })
      );
    }

    // 2. Lightweight floating "✨ AI Zing" pill on Markdown selection ONLY when Taxonomy Note-Taker is NOT installed
    if (typeof this.registerDomEvent === "function" && typeof document !== "undefined") {
      this.registerDomEvent(document, "mouseup", (evt) => {
        if (this.settings.showStandaloneZingPill === false) return;
        if (this.hasTaxonomyNoteTakerActive()) {
          this.hideStandaloneZingPill();
          return;
        }
        if (evt.target?.closest?.(".tpt-standalone-zing-pill")) return;
        const cmEl = evt.target?.closest?.(".cm-editor");
        if (!cmEl) {
          this.hideStandaloneZingPill();
          return;
        }
        if (this._standaloneZingTimer) clearTimeout(this._standaloneZingTimer);
        this._standaloneZingTimer = setTimeout(() => {
          this._standaloneZingTimer = null;
          if (this.hasTaxonomyNoteTakerActive()) return;
          const mdView = this.app.workspace.getActiveViewOfType(MarkdownView);
          const ed = mdView?.editor;
          const sel = ed && typeof ed.getSelection === "function" ? String(ed.getSelection() || "") : "";
          if (sel.trim().length < 10) {
            this.hideStandaloneZingPill();
            return;
          }
          const win = cmEl.ownerDocument?.defaultView || window;
          const doc = cmEl.ownerDocument || document;
          const domSel = win?.getSelection?.();
          if (!domSel || domSel.rangeCount === 0 || domSel.isCollapsed) {
            this.hideStandaloneZingPill();
            return;
          }
          const rect = domSel.getRangeAt(0).getBoundingClientRect();
          if (!rect || (rect.width === 0 && rect.height === 0)) return;
          this.hideStandaloneZingPill();
          const pill = doc.createElement("button");
          pill.type = "button";
          pill.className = "tpt-standalone-zing-pill";
          pill.textContent = "✨ AI Zing";
          setObsTip(pill, "Semantically highlight this selection using your Taxonomy palette (install Taxonomy Note-Taker for full Alt+1..9 manual toolbar)");
          pill.addEventListener("mousedown", (e) => e.preventDefault());
          pill.addEventListener("click", () => {
            this.hideStandaloneZingPill();
            this.zingActiveSelection({ editor: ed, view: mdView }).catch((e) => {
              new Notice(`AI Zing failed: ${e.message}`);
            });
          });
          doc.body.appendChild(pill);
          const pw = pill.offsetWidth || 92;
          const ph = pill.offsetHeight || 28;
          const left = Math.max(8, Math.min(win.innerWidth - pw - 8, rect.left + rect.width / 2 - pw / 2));
          const top = rect.top - ph - 8 > 8 ? rect.top - ph - 8 : rect.bottom + 8;
          pill.style.left = `${Math.round(left)}px`;
          pill.style.top = `${Math.round(top)}px`;
          this._standaloneZingPill = pill;
        }, 50);
      });
      this.registerDomEvent(document, "keydown", () => {
        if (this._standaloneZingPill) this.hideStandaloneZingPill();
      });
    }
  }

  onunload() {
    this.hideStandaloneZingPill();
    this.unregisterFromSuiteRegistry();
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
    this.settings.totalTriagedCount = Math.max(0, Math.floor(Number(this.settings.totalTriagedCount) || 0));
    if (!Array.isArray(this.settings.shownMilestones)) {
      this.settings.shownMilestones = [];
    }
    if (globalThis.__ASSTROLE_ATELIER_UNLOCKED__ === true && !this.settings.atelierUnlocked) {
      this.settings.atelierUnlocked = true;
      dirty = true;
    } else if (this.settings.atelierUnlocked) {
      globalThis.__ASSTROLE_ATELIER_UNLOCKED__ = true;
    }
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

  getVaultFleetSyncPlugin() {
    return this.app?.plugins?.plugins?.["vault-fleet-sync"] || null;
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
    const localFallback = String(this.settings[fallbackKey] || "");
    if (localFallback) return localFallback;

    // Optional on-demand pull if Vault Fleet Sync is installed and user enabled its local relay
    if (this.hasSecretStorage()) {
      const now = Date.now();
      if (!this._lastFleetSecretPullMs || now - this._lastFleetSecretPullMs > 5000) {
        this._lastFleetSecretPullMs = now;
        try {
          const fleet = this.getVaultFleetSyncPlugin();
          if (fleet && typeof fleet.pullSharedSecretsIntoCurrentVault === "function") {
            const pulled = fleet.pullSharedSecretsIntoCurrentVault({
              secretIds: [secretId],
              silent: true,
              force: false,
            });
            if (pulled && Array.isArray(pulled.pulledIds) && pulled.pulledIds.includes(secretId)) {
              const refreshed = this.app.secretStorage.getSecret(secretId);
              if (refreshed) return String(refreshed);
            }
          }
        } catch (_) {
          // Non-fatal: continue with empty key
        }
      }
    }
    return "";
  }

  async setSecret(secretId, fallbackKey, val) {
    if (this.hasSecretStorage()) {
      await this.app.secretStorage.setSecret(secretId, val);
      this.settings[fallbackKey] = "";
    } else {
      this.settings[fallbackKey] = val;
    }
    await this.saveSettings();
    if (val && this.hasSecretStorage()) {
      try {
        const fleet = this.getVaultFleetSyncPlugin();
        if (
          fleet &&
          typeof fleet.getSecretRelayStatus === "function" &&
          typeof fleet.pushCurrentVaultSecretsToRelay === "function"
        ) {
          const st = fleet.getSecretRelayStatus();
          if (st && st.enabled && st.autoPushOnSave && !st.currentVaultExcluded) {
            fleet.pushCurrentVaultSecretsToRelay([secretId], { silent: true });
          }
        }
      } catch (_) {
        // Non-fatal
      }
    }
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

  getPaletteSyncStatus() {
    const ntSlots = this.app.plugins?.plugins?.["taxonomy-notetaker"]?.settings?.slots ?? null;
    const tax = this.resolveActiveTaxonomy();
    return TriageCore.comparePalettes(tax.slots, Array.isArray(ntSlots) ? ntSlots : null, {
      paletteSource: this.settings.paletteSource || "auto",
    });
  }

  async syncPaletteFromNoteTaker() {
    const ntSlots = this.app.plugins?.plugins?.["taxonomy-notetaker"]?.settings?.slots ?? null;
    if (Array.isArray(ntSlots) && ntSlots.length) {
      this.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((def, i) => {
        const inc = ntSlots.find((s) => s && String(s.num) === def.num) || ntSlots[i];
        if (!inc) return Object.assign({}, def);
        const hex = TriageCore.validHex(inc.hex, def.hex);
        return Object.assign({}, def, {
          hex,
          name: String(inc.name || def.name),
          label: String(inc.label || ""),
          emoji: TriageCore.nearestEmoji(hex),
        });
      });
    }
    this.settings.paletteSource = "auto";
    await this.saveSettings();
    this.syncBodyCssVars();
    return this.resolveActiveTaxonomy();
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
    new Notice("Imported palette JSON into Taxonomy Triage.");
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

  listMethodologyVaultNotes() {
    const files = this.app.vault.getMarkdownFiles ? this.app.vault.getMarkdownFiles() : [];
    const objFolder = normalizePath(String(this.settings.objectivesFolder || "_Research_Objectives").trim());
    const rptFolder = normalizePath(String(this.settings.triageReportsFolder || "_Triage_Reports").trim());
    const scored = [];
    for (const f of files) {
      if (f.path.endsWith(".excalidraw.md")) continue;
      let score = 0;
      const fm = this.app.metadataCache?.getFileCache?.(f)?.frontmatter;
      if (fm && typeof fm.tpt_schema === "string") score += 100;
      if (objFolder && (f.path === objFolder || f.path.startsWith(`${objFolder}/`))) score += 50;
      if (rptFolder && (f.path === rptFolder || f.path.startsWith(`${rptFolder}/`))) score += 40;
      if (/objective|methodology|codebook|triage report/i.test(f.basename)) score += 20;
      scored.push({ file: f, score });
    }
    scored.sort((a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path));
    return scored.map((s) => s.file);
  }

  async writeVaultMarkdownFile(folder, filename, content, { openAfter = false } = {}) {
    const normFolder = normalizePath(String(folder || "").trim());
    await this.ensureFolder(normFolder);
    const cleanName = TriageCore.sanitizeFileName(String(filename || "Export").replace(/\.md$/i, "")) + ".md";
    const fullPath = normalizePath(normFolder ? `${normFolder}/${cleanName}` : cleanName);
    const existing = this.app.vault.getAbstractFileByPath(fullPath);
    let file;
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, content);
      file = existing;
    } else {
      file = await this.app.vault.create(fullPath, content);
    }
    if (openAfter && file) {
      await this.app.workspace.openLinkText(file.path, "", true);
    }
    return file;
  }

  async saveObjectiveMarkdown(prof, { openAfter = true } = {}) {
    const md = TriageCore.formatResearchObjectiveMD(prof);
    const file = await this.writeVaultMarkdownFile(
      this.settings.objectivesFolder || "_Research_Objectives",
      `Objective — ${prof.name || "Research Objective"}`,
      md,
      { openAfter }
    );
    new Notice(`Saved reloadable Research Objective: ${file.path}`);
    return file;
  }

  async exportPaletteCodebookMarkdown({ openAfter = true } = {}) {
    const tax = this.resolveActiveTaxonomy();
    const md = TriageCore.formatTaxonomyCodebookMD(tax.slots, {
      title: "Semantic Highlighting Taxonomy Codebook",
    });
    const file = await this.writeVaultMarkdownFile(
      this.settings.objectivesFolder || "_Research_Objectives",
      "Taxonomy Codebook",
      md,
      { openAfter }
    );
    new Notice(`Exported Taxonomy Codebook: ${file.path}`);
    return file;
  }

  async exportMethodologyPackMarkdown({ openAfter = true } = {}) {
    const tax = this.resolveActiveTaxonomy();
    const profiles = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles).filter((p) => !p.archived);
    const md = TriageCore.formatMethodologyPackMD({
      title: "Research Methodology Pack",
      taxonomy: tax,
      profiles,
    });
    const file = await this.writeVaultMarkdownFile(
      this.settings.objectivesFolder || "_Research_Objectives",
      `Methodology Pack (${new Date().toISOString().slice(0, 10)})`,
      md,
      { openAfter }
    );
    new Notice(`Exported Full Methodology Pack (${tax.slots.length} slots + ${profiles.length} objectives): ${file.path}`);
    return file;
  }

  async saveBatchTriageReportMarkdown(reportData) {
    const md = TriageCore.formatBatchTriageReportMD(reportData);
    const dateISO = reportData.dateISO || new Date().toISOString().slice(0, 10);
    const stamp = new Date().toISOString().slice(11, 16).replace(":", "");
    const fname = `Triage Report — ${reportData.scopeName || "Batch"} (${dateISO} ${stamp})`;
    return this.writeVaultMarkdownFile(
      this.settings.triageReportsFolder || "_Triage_Reports",
      fname,
      md,
      { openAfter: false }
    );
  }

  async writeVaultTextFileWithExt(folder, filename, ext, content, { openAfter = false } = {}) {
    const normFolder = normalizePath(String(folder || "").trim());
    await this.ensureFolder(normFolder);
    const cleanExt = String(ext || ".txt").startsWith(".") ? ext : `.${ext}`;
    const stem = TriageCore.sanitizeFileName(String(filename || "Export").replace(new RegExp(`\\${cleanExt}$`, "i"), ""));
    const fullPath = normalizePath(normFolder ? `${normFolder}/${stem}${cleanExt}` : `${stem}${cleanExt}`);
    const existing = this.app.vault.getAbstractFileByPath(fullPath);
    let file;
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, content);
      file = existing;
    } else {
      file = await this.app.vault.create(fullPath, content);
    }
    if (openAfter && file) {
      await this.app.workspace.openLinkText(file.path, "", true);
    }
    return file;
  }

  async hydrateNoteFrontmatter(file, matrixRow) {
    if (!(file instanceof TFile) || !matrixRow) return;
    const props = {
      tpt_reading_tier: matrixRow.reading_tier,
      tpt_thesis: matrixRow.thesis,
      tpt_methods: matrixRow.methods,
      tpt_findings_count: Number(matrixRow.findings_count || 0),
      tpt_open_gaps: matrixRow.open_gaps,
      tpt_lens_alignment: matrixRow.lens_alignment,
      tpt_audit_health: matrixRow.audit_health,
    };
    if (matrixRow.citekey) props.citekey = matrixRow.citekey;
    if (matrixRow.year) props.year = matrixRow.year;
    await this.app.vault.process(file, (content) => TriageCore.upsertFrontmatterProperties(content, props));
  }

  async saveLiteratureMatrixAndPrisma({ items = [], taxonomy = null, activeProfiles = null, scopeName = "Batch", theme = "dark" } = {}) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const dateISO = new Date().toISOString().slice(0, 10);
    const safeScope = String(scopeName || "Batch").trim() || "Batch";
    const rows = items
      .filter((it) => it && it.status === "done")
      .map((it) => TriageCore.extractLiteratureMatrixRow(it, { taxonomy, activeProfiles }));

    let csvFile = null;
    let baseFile = null;
    let prismaSvgFile = null;
    if (rows.length) {
      const csv = TriageCore.formatLiteratureMatrixCSV(rows, { delimiter: "," });
      csvFile = await this.writeVaultTextFileWithExt(folder, `Literature Matrix — ${safeScope} (${dateISO})`, ".csv", csv);
      const baseYaml = TriageCore.formatObsidianLiteratureBase({
        scopeName: `Literature Matrix — ${safeScope}`,
        dateISO,
      });
      baseFile = await this.writeVaultTextFileWithExt(folder, `Literature Matrix — ${safeScope}`, ".base", baseYaml);
    }
    const prismaStats = TriageCore.summarizePrismaScreening(items);
    if (prismaStats.identified > 0) {
      const svgRes = TriageCore.renderPrismaFlowSVG(prismaStats, {
        theme,
        title: "PRISMA Screening Summary",
        scopeName: safeScope,
        dateISO,
      });
      prismaSvgFile = await this.writeVaultTextFileWithExt(folder, `PRISMA Summary — ${safeScope} (${dateISO})`, ".svg", svgRes.svg);
    }
    return { csvFile, baseFile, prismaSvgFile, rows, prismaStats };
  }

  async saveNotebookLMPacketMarkdown({ items = [], taxonomy = null, scopeName = "Synthesis Packet", groupBy = "lens", openAfter = true } = {}) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const dateISO = new Date().toISOString().slice(0, 10);
    const md = TriageCore.formatNotebookLMPacketMD(items, taxonomy, { groupBy, scopeName, dateISO });
    return this.writeVaultMarkdownFile(folder, `NotebookLM Packet — ${scopeName} (${dateISO})`, md, { openAfter });
  }

  async saveAdvisorBriefHTML(
    data,
    {
      scopeName = "",
      isBatch = false,
      visualBookSvg = "",
      layout = "bento",
      theme = "dark",
      taxonomy = null,
      activeProfiles = [],
      provider = "",
      model = "",
      linkFor = null,
    } = {}
  ) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const dateISO = (data && data.dateISO) || new Date().toISOString().slice(0, 10);
    const effTax = taxonomy || (data && data.taxonomy) || this.resolveActiveTaxonomy();
    const effTheme = this.resolveEffectiveVisualBookTheme(theme || this.settings.visualBookTheme || "dark");
    const html = TriageCore.renderAdvisorBriefHTML(data, {
      mode: isBatch ? "batch" : "single",
      taxonomy: effTax,
      activeProfiles,
      provider,
      model,
      dateISO,
      visualBookSvg,
      visualBookCore: VisualBookCore,
      layout: layout || this.settings.visualBookLayout || "bento",
      visualTheme: effTheme,
      includeColorKey: true,
      includeObjectiveBriefs: true,
      linkFor,
    });
    const baseLabel = String(scopeName || (data && (data.scopeName || data.title)) || "Triage").trim();
    const filename = `Advisor Brief — ${baseLabel} (${dateISO})`;
    return this.writeVaultTextFileWithExt(folder, filename, ".html", html, { openAfter: false });
  }

  async saveDefenseQADeckFiles(
    data,
    {
      scopeName = "",
      taxonomy = null,
      activeProfiles = [],
      pdfPath = "",
      linkFor = null,
      cfg = null,
      useLlm = false,
      openAfter = false,
    } = {}
  ) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const dateISO = new Date().toISOString().slice(0, 10);
    const effTax = taxonomy || (data && data.taxonomy) || this.resolveActiveTaxonomy();
    const llmFn =
      useLlm && cfg
        ? (prompt) => TriageCore.callLLM(cfg, prompt, httpObsidian)
        : null;
    const deck = await TriageCore.generateDefenseQADeck(data, {
      taxonomy: effTax,
      activeProfiles,
      llm: llmFn,
      offlineOnly: !llmFn,
      linkFor,
      pdfPath,
    });
    const baseLabel = String(scopeName || (data && (data.scopeName || data.title)) || "Defense Prep").trim();
    const md = TriageCore.formatDefenseQAMarkdown(deck, effTax, {
      scopeName: baseLabel,
      dateISO,
      pdfPath,
    });
    const tsv = TriageCore.formatDefenseQAAnkiTSV(deck, effTax, { pdfPath });
    const mdFile = await this.writeVaultMarkdownFile(folder, `Defense Q&A — ${baseLabel} (${dateISO})`, md, { openAfter });
    const tsvFile = await this.writeVaultTextFileWithExt(folder, `Defense Q&A Anki — ${baseLabel} (${dateISO})`, ".tsv", tsv, { openAfter: false });
    return { mdFile, tsvFile, deck };
  }

  async writeVaultBinaryFileWithExt(folder, filename, ext, bytes) {
    const normFolder = normalizePath(String(folder || "").trim());
    await this.ensureFolder(normFolder);
    const cleanExt = String(ext || ".bin").startsWith(".") ? ext : `.${ext}`;
    const stem = TriageCore.sanitizeFileName(String(filename || "Export").replace(new RegExp(`\\${cleanExt}$`, "i"), ""));
    const fullPath = normalizePath(normFolder ? `${normFolder}/${stem}${cleanExt}` : `${stem}${cleanExt}`);
    const buf =
      bytes instanceof Uint8Array
        ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
        : bytes;
    const existing = this.app.vault.getAbstractFileByPath(fullPath);
    if (existing instanceof TFile) {
      await this.app.vault.modifyBinary(existing, buf);
      return existing;
    }
    return this.app.vault.createBinary(fullPath, buf);
  }

  async saveRefiQdaBridgeFiles(
    data,
    {
      scopeName = "",
      taxonomy = null,
      activeProfiles = [],
      pdfPath = "",
      linkFor = null,
      dateISO = "",
    } = {}
  ) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const effDate = dateISO || (data && data.dateISO) || new Date().toISOString().slice(0, 10);
    const effTax = taxonomy || (data && data.taxonomy) || this.resolveActiveTaxonomy();
    const baseLabel = String(scopeName || (data && (data.scopeName || data.title)) || "QDA Project").trim();
    const qdpxRes = TriageCore.exportRefiQdaQDPX(data, {
      projectName: baseLabel,
      scopeName: baseLabel,
      taxonomy: effTax,
      activeProfiles,
      linkFor,
      dateISO: effDate,
      origin: `Taxonomy Triage for Obsidian ${this.manifest?.version || ""}`.trim(),
      coderId: this.getCoderId(),
    });
    const rows = TriageCore.buildCodedExcerptsRows(data, {
      taxonomy: effTax,
      activeProfiles,
      linkFor,
    });
    const csv = TriageCore.formatCodedExcerptsCSV(rows, { delimiter: "," });
    const qdpxFile = await this.writeVaultBinaryFileWithExt(
      folder,
      `REFI-QDA — ${baseLabel} (${effDate})`,
      ".qdpx",
      qdpxRes.bytes
    );
    const csvFile = await this.writeVaultTextFileWithExt(
      folder,
      `Coded Excerpts — ${baseLabel} (${effDate})`,
      ".csv",
      csv,
      { openAfter: false }
    );
    return { qdpxFile, csvFile, qdpxRes, rows, pdfPath };
  }

  async exportRefiQdaCodebookQdc() {
    const tax = this.resolveActiveTaxonomy();
    const profiles = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles).filter((p) => !p.archived && p.enabled !== false);
    const dateISO = new Date().toISOString().slice(0, 10);
    const xml = TriageCore.buildRefiQdaCodebookXML(tax, {
      activeProfiles: profiles,
      origin: `Taxonomy Triage for Obsidian ${this.manifest?.version || ""}`.trim(),
      dateISO,
    });
    const file = await this.writeVaultTextFileWithExt(
      this.settings.objectivesFolder || "_Research_Objectives",
      `Taxonomy Codebook (${dateISO})`,
      ".qdc",
      xml,
      { openAfter: false }
    );
    new Notice(`Exported REFI-QDA Codebook (.qdc): ${file.path}`);
    return file;
  }

  async applyParsedMethodologyObject(parsed, { scope = "both", syncNoteTaker = false } = {}) {
    const hasPal = Boolean(parsed && parsed.palette && parsed.palette.slots && parsed.palette.slots.length);
    const hasObj = Boolean(parsed && parsed.objectives && parsed.objectives.length);
    const importPal = hasPal && scope !== "objectives";
    const importObj = hasObj && scope !== "palette";

    let importedObjectives = 0;
    let importedSlots = 0;
    if (importObj) {
      const existing = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
      const merged = existing.slice();
      for (const inc of parsed.objectives) {
        const clean = Object.assign({}, inc, { archived: false });
        const idx = merged.findIndex((p) => p.id === clean.id);
        if (idx >= 0) merged[idx] = clean;
        else merged.push(clean);
        importedObjectives++;
      }
      this.settings.researchProfiles = merged;
      if (parsed.objectives[0]?.id && !this.settings.activeResearchProfileId) {
        this.settings.activeResearchProfileId = parsed.objectives[0].id;
      }
    }
    if (importPal) {
      const palPayload =
        parsed.palette.raw && parsed.palette.raw.slots
          ? parsed.palette.raw
          : TriageCore.buildPaletteJSON(parsed.palette.slots);
      const parsedMap = TriageCore.parsePaletteJSON(palPayload);
      this.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((def) => {
        const inc = parsedMap[def.num];
        if (!inc) return Object.assign({}, def);
        return Object.assign({}, def, {
          hex: inc.hex,
          name: inc.name || def.name,
          label: inc.label,
          emoji: TriageCore.nearestEmoji(inc.hex),
        });
      });
      if (parsed.kind === "refi-qda-codebook" || parsed.kind === "refi-qda-archive") {
        const activeNums = parsed.palette.slots.map((s) => String(s.num));
        if (activeNums.length) this.settings.enabledSlots = activeNums;
      }
      this.settings.paletteSource = "own";
      importedSlots = parsed.palette.slots.length;
    }
    await this.saveSettings();
    if (importPal && syncNoteTaker) {
      try {
        await this.syncPaletteAcrossSuite({ pushOwn: true });
      } catch (_) {}
    }
    const parts = [];
    if (importedObjectives) parts.push(`${importedObjectives} research objective(s)`);
    if (importedSlots) parts.push(`${importedSlots} taxonomy slot(s)`);
    new Notice(`Imported ${parts.join(" and ") || "0 items"} (from ${parsed.kind}).`);
    return {
      kind: parsed.kind,
      importedObjectives,
      importedSlots,
      overflowCount: Number(parsed.overflowCount || parsed.refiQda?.overflowCount || 0),
    };
  }

  async importRefiQdaBinary(bytes, { scope = "both", syncNoteTaker = true } = {}) {
    const parsed = TriageCore.parseRefiQdaArchive(bytes);
    return this.applyParsedMethodologyObject(parsed, { scope, syncNoteTaker });
  }

  async importMethodologyText(rawText, { scope = "both", syncNoteTaker = false } = {}) {
    const parsed = TriageCore.parseMethodologyPack(rawText);
    return this.applyParsedMethodologyObject(parsed, { scope, syncNoteTaker });
  }

  async buildPlanFromCompanionNote(pdfFile, taxonomy) {
    const compPath = this.resolveVaultCompanionPath(pdfFile);
    const compFile = this.app.vault.getAbstractFileByPath(compPath);
    if (!(compFile instanceof TFile)) return null;
    const content = await this.app.vault.cachedRead(compFile);
    const groups = VisualBookCore.extractMarkdownHighlightsForOfflineBook(content, taxonomy, {
      fallbackLinkUrl: `[[${pdfFile.path}]]`,
    });
    const highlights = [];
    const bySlot = {};
    let idx = 0;
    for (const g of groups) {
      const slotNum = String(g.slot?.num || "1");
      if (!/^[1-9]$/.test(slotNum)) continue;
      for (const q of g.quotes || []) {
        const pageNum = Math.max(1, parseInt(String(q.pageLabel || "1").replace(/[^\d]/g, ""), 10) || 1);
        idx++;
        highlights.push({
          id: `reuse_${idx}`,
          slot: slotNum,
          pageIndex: pageNum - 1,
          pageLabel: q.pageLabel || String(pageNum),
          text: q.text,
          reason: q.reason || "",
          linkUrl: String(q.linkUrl || "").trim(),
          rects: [],
          sortIndex: "",
        });
        bySlot[slotNum] = (bySlot[slotNum] || 0) + 1;
      }
    }
    const maxPage = highlights.reduce((m, h) => Math.max(m, (h.pageIndex || 0) + 1), 0);
    return {
      pagesScanned: maxPage,
      chunks: 0,
      highlights,
      skipped: [],
      takeaways: [],
      reusedExisting: true,
      stats: { verified: highlights.length, skipped: 0, bySlot, droppedTakeaways: 0, autoHealedChunks: 0 },
    };
  }

  renderResearchObjectivesEditor(containerEl, onRefresh) {
    const refresh = typeof onRefresh === "function" ? onRefresh : () => {};
    if (!this._expandedObjectiveIds) this._expandedObjectiveIds = new Set();
    if (typeof this._showArchivedObjectives !== "boolean") this._showArchivedObjectives = false;

    containerEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Define reusable research frameworks or working constructs. Pass 1 captures verbatim PDF highlights; Pass 2 performs conceptual synthesis bridging verified evidence to each checked objective in its own color-coded 🎯 Why It Matters block. Save any objective as a reloadable Markdown note, archive past objectives, or export a full Research Methodology Pack.",
    });

    const profiles = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
    this.settings.researchProfiles = profiles;
    const archivedCount = profiles.filter((p) => p.archived).length;

    const toolbar = containerEl.createDiv({ cls: "tpt-profile-actions" });
    const guideBtn = toolbar.createEl("button", { text: "? Guide & Example" });
    setObsTip(guideBtn, "Open a worked example explaining how Research Objectives connect verified highlights to conceptual lenses");
    guideBtn.addEventListener("click", () => {
      new ObjectivesGuideModal(this.app).open();
    });
    const addBtn = toolbar.createEl("button", { cls: "mod-cta", text: "+ Add Objective" });
    setObsTip(addBtn, "Create a new Research Objective / Project Lens card with its own accent color and framework brief");
    addBtn.addEventListener("click", async () => {
      const palette = ["#FFD400", "#2EA8E5", "#E56EEE", "#5FB236", "#F19837", "#FF6666"];
      const nextId = `prof_${Date.now().toString(36)}`;
      this.settings.researchProfiles.push({
        id: nextId,
        name: `Research Objective ${profiles.length + 1}`,
        enabled: true,
        archived: false,
        color: palette[profiles.length % palette.length],
        objective: "",
        contextBrief: "",
        sources: [],
        lensEntries: [],
        lenses: [],
      });
      if (!this.settings.activeResearchProfileId) this.settings.activeResearchProfileId = nextId;
      await this.saveSettings();
      refresh();
    });
    const presetBtn = toolbar.createEl("button", { text: "📚 Browse Discipline Presets…" });
    setObsTip(presetBtn, "Browse 5 zero-PII starter Methodology Packs (Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, Biomedical)");
    presetBtn.addEventListener("click", () => {
      this.openDisciplinePresetsModal(() => refresh());
    });
    const impBtn = toolbar.createEl("button", { text: "📂 Import (.md / Note / Pack / JSON)…" });
    setObsTip(impBtn, "Import an Objective (.md), Full Methodology Pack, Batch Report, or JSON — selectively import Objectives, Taxonomy, or Both");
    impBtn.addEventListener("click", () => {
      new MethodologyImportModal(this.app, this, {
        defaultScope: "ask",
        onComplete: () => refresh(),
      }).open();
    });
    const expPackBtn = toolbar.createEl("button", { text: "📦 Export Methodology Pack (.md)" });
    setObsTip(expPackBtn, "Save your active Color Taxonomy + all active Research Objectives as one reloadable Markdown file for sharing or archival");
    expPackBtn.addEventListener("click", async () => {
      await this.exportMethodologyPackMarkdown();
    });
    const copyJsonBtn = toolbar.createEl("button", { text: "Copy JSON" });
    setObsTip(copyJsonBtn, "Copy raw Research Objectives JSON to your clipboard for quick transfer to Zotero");
    copyJsonBtn.addEventListener("click", async () => {
      await this.copyObjectivesJson();
    });

    if (archivedCount > 0 || this._showArchivedObjectives) {
      const archLbl = toolbar.createEl("label", { cls: "tpt-archived-toggle" });
      const archCb = archLbl.createEl("input", { type: "checkbox" });
      archCb.checked = this._showArchivedObjectives;
      archCb.addEventListener("change", () => {
        this._showArchivedObjectives = archCb.checked;
        refresh();
      });
      archLbl.createSpan({ text: `Show Archived (${archivedCount})` });
    }

    const visibleEntries = profiles
      .map((prof, idx) => ({ prof, idx }))
      .filter(({ prof }) => this._showArchivedObjectives || !prof.archived);

    if (!visibleEntries.length) {
      containerEl.createDiv({
        cls: "tpt-privacy-box",
        text: profiles.length
          ? "All saved objectives are archived. Toggle “Show Archived” above to restore one, or click “+ Add Objective”."
          : "No Research Objectives configured yet. Click “+ Add Objective” or “📂 Import (.md / Note / Pack / JSON)…” to load a saved objective.",
      });
      return;
    }

    for (const { prof, idx } of visibleEntries) {
      const isExpanded = this._expandedObjectiveIds.has(prof.id);
      const card = containerEl.createDiv({
        cls: `tpt-profile-card${prof.archived ? " is-archived" : ""}${isExpanded ? " is-expanded" : ""}`,
      });
      const head = card.createDiv({ cls: "tpt-profile-head" });

      const enCb = head.createEl("input", { type: "checkbox" });
      enCb.checked = !prof.archived && prof.enabled !== false;
      enCb.disabled = Boolean(prof.archived);
      setObsTip(enCb, prof.archived ? "Restore before enabling" : "Include this objective during triage & synthesis");
      enCb.addEventListener("change", async () => {
        prof.enabled = enCb.checked;
        await this.saveSettings();
      });

      const colInp = head.createEl("input", { type: "color", cls: "tpt-profile-color-input" });
      colInp.value = TriageCore.validHex(prof.color, TriageCore.DEFAULT_OBJECTIVE_COLOR);
      setObsTip(colInp, "Block accent color in Summary Notes & Visual Books");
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

      if (prof.archived) {
        head.createSpan({ cls: "tpt-archived-pill", text: "Archived" });
      }

      const expBtn = head.createEl("button", { cls: "tpt-mini-btn", text: isExpanded ? "⤡ Compact" : "⤢ Expand" });
      setObsTip(expBtn, "Toggle taller editing areas for reading and writing longer frameworks and briefs");
      expBtn.addEventListener("click", () => {
        if (this._expandedObjectiveIds.has(prof.id)) this._expandedObjectiveIds.delete(prof.id);
        else this._expandedObjectiveIds.add(prof.id);
        refresh();
      });

      const dupBtn = head.createEl("button", { cls: "tpt-mini-btn", text: "📋 Duplicate" });
      setObsTip(dupBtn, "Clone this objective into a new editable preset");
      dupBtn.addEventListener("click", async () => {
        const clone = JSON.parse(JSON.stringify(prof));
        clone.id = `prof_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
        clone.name = `${prof.name || "Objective"} (Copy)`;
        clone.archived = false;
        clone.enabled = true;
        this.settings.researchProfiles.splice(idx + 1, 0, clone);
        await this.saveSettings();
        refresh();
      });

      const archBtn = head.createEl("button", { cls: "tpt-mini-btn", text: prof.archived ? "♻️ Restore" : "📦 Archive" });
      setObsTip(archBtn, prof.archived ? "Restore this objective to your active triage list" : "Hide from active triage checkboxes while keeping it safely archived for reuse");
      archBtn.addEventListener("click", async () => {
        const nextArch = !prof.archived;
        prof.archived = nextArch;
        prof.enabled = !nextArch;
        await this.saveSettings();
        refresh();
      });

      const delBtn = head.createEl("button", { cls: "tpt-mini-btn", text: "Delete" });
      setObsTip(delBtn, "Permanently delete this Research Objective card (use Archive if you want to reuse it later)");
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
          setObsTip(rm, "Remove context source");
          rm.addEventListener("click", async () => {
            prof.sources.splice(sIdx, 1);
            await this.saveSettings();
            refresh();
          });
        });
      }

      const actRow = card.createDiv({ cls: "tpt-profile-actions" });
      const addNoteBtn = actRow.createEl("button", { text: "+ Attach Vault Note(s)…" });
      setObsTip(addNoteBtn, "Search and multi-select one or more Markdown notes from your Obsidian vault without closing the dialog");
      addNoteBtn.addEventListener("click", () => {
        const mdFiles = this.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime);
        const existingIds = (prof.sources || []).filter((s) => s.kind === "obsidian-note" && s.path).map((s) => s.path);
        new MultiSelectContextSourceModal(this.app, {
          title: "🔎 Search & Attach Vault Notes",
          objectiveName: prof.name || "Research Objective",
          placeholder: "Filter vault notes by title or folder path…",
          existingIds,
          onSearch: async (q) => {
            const terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
            const matched = terms.length
              ? mdFiles.filter((f) => {
                  const hay = f.path.toLowerCase();
                  return terms.every((t) => hay.includes(t));
                })
              : mdFiles;
            return matched.slice(0, 120).map((f) => ({
              id: f.path,
              icon: "📝",
              title: f.basename,
              subtitle: f.parent?.path && f.parent.path !== "/" ? f.parent.path : "Vault root",
              file: f,
            }));
          },
          onAttachItems: async (picked) => {
            for (const item of picked) {
              if (item.file) await this.attachVaultNoteToProfile(prof, item.file);
            }
            refresh();
          },
        }).open();
      });

      const addZotBtn = actRow.createEl("button", { text: "+ Attach Zotero Item(s)…" });
      setObsTip(addZotBtn, "Search your running Zotero Desktop library live (or Zotero-linked vault literature notes) and multi-select without closing");
      addZotBtn.addEventListener("click", () => {
        this.openProfileZoteroSourcePicker(prof, () => refresh());
      });

      const autoFindBtn = actRow.createEl("button", { text: "🔎 Auto-Find Notes" });
      setObsTip(autoFindBtn, "Automatically scan your vault for notes matching the author names and keywords in this objective");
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
      setObsTip(distillBtn, "Use your active AI model to synthesize your attached sources and lenses into a crisp 200-350 word Primed Framework Brief");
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
        text: "Primed Framework Brief (editable — sent directly to synthesis on every triage; drag corner or click ⤢ Expand)",
      });
      const briefArea = card.createEl("textarea", {
        cls: "tpt-profile-brief-input",
        placeholder: "Attach source notes/articles and click '✨ Distill Sources into Framework Brief', or paste a concise 200-350 word definition of your framework and working constructs here…",
      });
      briefArea.value = prof.contextBrief || "";
      briefArea.addEventListener("change", async () => {
        prof.contextBrief = briefArea.value.trim();
        await this.saveSettings();
      });

      const docRow = card.createDiv({ cls: "tpt-profile-doc-actions" });
      const saveObjBtn = docRow.createEl("button", { cls: "tpt-mini-btn", text: "📄 Save Objective (.md)" });
      setObsTip(saveObjBtn, "Save this Research Objective as a human-readable, reloadable Markdown file inside your vault");
      saveObjBtn.addEventListener("click", async () => {
        await this.saveObjectiveMarkdown(prof, { openAfter: true });
      });
      const copyObjBtn = docRow.createEl("button", { cls: "tpt-mini-btn", text: "📋 Copy Objective (.md)" });
      setObsTip(copyObjBtn, "Copy this objective as a reloadable Markdown document to your clipboard");
      copyObjBtn.addEventListener("click", async () => {
        try {
          const md = TriageCore.formatResearchObjectiveMD(prof);
          await navigator.clipboard.writeText(md);
          new Notice(`Copied "${prof.name}" Markdown to clipboard.`);
        } catch (e) {
          new Notice(`Copy failed: ${e.message}`);
        }
      });
    }
  }

  getResearchProfileById(profileId) {
    const id = String(profileId || "").trim();
    if (!id) return null;
    const list = TriageCore.normalizeResearchProfiles(this.settings.researchProfiles);
    const found = list.find((p) => p && p.id === id && !p.archived);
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
      if (p.archived) return false;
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

  getZoteroLocalApiHeaders() {
    return {
      "Zotero-Allowed-Request": "1",
      "Zotero-API-Version": "3",
    };
  }

  searchVaultZoteroFallbackNotes(query = "") {
    const q = String(query || "").trim().toLowerCase();
    const out = [];
    const mdFiles = this.app.vault.getMarkdownFiles() || [];
    for (const f of mdFiles) {
      const cache = this.app.metadataCache.getFileCache(f) || {};
      const fm = cache.frontmatter || {};
      const zKey = String(fm.zotero_key || fm.zoteroKey || fm["zotero-key"] || "").trim();
      const citekey = String(fm.citekey || fm.citationKey || fm["citation-key"] || "").trim();
      const isLit = Boolean(zKey || citekey || /^@/.test(f.basename));
      if (!isLit) continue;
      const title = String(fm.title || f.basename || "").trim();
      const author = Array.isArray(fm.authors) ? String(fm.authors[0] || "") : String(fm.author || "");
      const yr = /\b(19|20)\d{2}\b/.exec(String(fm.year || fm.date || f.basename || ""))?.[0] || "";
      const hay = `${title} ${author} ${yr} ${citekey} ${zKey} ${f.path}`.toLowerCase();
      if (q && !hay.includes(q)) continue;
      const label = author ? `${author}${yr ? ` (${yr})` : ""} — ${title}` : citekey ? `${citekey} — ${title}` : title;
      out.push({
        id: f.path,
        icon: "📄",
        title: label,
        subtitle: `Vault Literature Note · ${f.parent?.path && f.parent.path !== "/" ? f.parent.path : "Vault root"}${zKey ? ` · Zotero ${zKey}` : ""}`,
        fallbackFile: f,
        mtime: f.stat?.mtime || 0,
      });
    }
    out.sort((a, b) => (b.mtime || 0) - (a.mtime || 0));
    return out.slice(0, 60);
  }

  async searchZoteroLocalItems(query = "") {
    const q = String(query || "").trim();
    const headers = this.getZoteroLocalApiHeaders();
    const urls = q
      ? [
          `http://localhost:23119/api/users/0/items/top?limit=40&q=${encodeURIComponent(q.slice(0, 60))}`,
          `http://localhost:23119/api/users/0/items?limit=40&q=${encodeURIComponent(q.slice(0, 60))}`,
        ]
      : [
          "http://localhost:23119/api/users/0/items/top?limit=25&sort=dateModified&direction=desc",
          "http://localhost:23119/api/users/0/items/top?limit=25",
        ];
    let lastErr = null;
    for (const url of urls) {
      try {
        const res = await httpObsidian({ url, method: "GET", headers });
        if (res.status >= 200 && res.status < 300 && Array.isArray(res.json)) {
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
        lastErr = new Error(`HTTP ${res.status || 0}`);
      } catch (e) {
        lastErr = e;
      }
    }
    if (lastErr) throw lastErr;
    return [];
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
        headers: this.getZoteroLocalApiHeaders(),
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

  getTierLlmConfig(requestedTier = "bulk") {
    const rawSettings = {
      provider: this.settings.provider || "gemini",
      geminiModel: this.settings.geminiModel || TriageCore.DEFAULT_GEMINI_MODEL,
      geminiApiKey: this.getSecret(SECRET_IDS.gemini, "geminiApiKey"),
      anthropicModel: this.settings.anthropicModel || TriageCore.DEFAULT_ANTHROPIC_MODEL,
      anthropicApiKey: this.getSecret(SECRET_IDS.anthropic, "anthropicApiKey"),
      openaiBaseURL: this.settings.openaiBaseURL || "http://localhost:11434/v1",
      openaiModel: this.settings.openaiModel || "qwen2.5:7b",
      openaiApiKey: this.getSecret(SECRET_IDS.openai, "openaiApiKey"),
      openaiJsonMode: !!this.settings.openaiJsonMode,
      frontierEnabled: Boolean(this.settings.frontierEnabled),
      frontierProvider: this.settings.frontierProvider || this.settings.provider || "gemini",
      frontierModel: String(this.settings.frontierModel || "").trim(),
      frontierApiKey: this.getSecret(SECRET_IDS.frontier, "frontierApiKey"),
      frontierBaseUrl: String(this.settings.frontierBaseUrl || "").trim(),
    };
    return CommandCenterCore.resolveModelTierConfig(rawSettings, requestedTier);
  }

  getFrontierTierInfo() {
    const bulk = this.getTierLlmConfig("bulk");
    const frontier = this.getTierLlmConfig("frontier");
    return {
      bulk,
      frontier,
      frontierConfigured: Boolean(frontier.isEscalated && !frontier.fallbackUsed),
      defaultHighCognitionTier: this.settings.defaultHighCognitionTier === "frontier" && frontier.isEscalated ? "frontier" : "bulk",
    };
  }

  getLlmConfig(requestedTier = "bulk") {
    return this.getTierLlmConfig(requestedTier);
  }

  ensureLlmReady(cfg) {
    const fleet = this.getVaultFleetSyncPlugin();
    const fleetHint =
      fleet && typeof fleet.openSecretsTab === "function"
        ? " (or sync it across vaults via Vault Fleet Sync → Secrets & keys)"
        : "";
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      throw new Error(`Set your Gemini API key in Taxonomy Triage settings first${fleetHint}.`);
    }
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      throw new Error(`Set your Anthropic API key in Taxonomy Triage settings first${fleetHint}.`);
    }
    if (cfg.provider === "openai" && !cfg.baseURL && !cfg.baseUrl) {
      throw new Error("Set an OpenAI-compatible Base URL in Taxonomy Triage settings first.");
    }
  }

  async fetchLiveModels() {
    const cfg = this.getLlmConfig("bulk");
    return TriageCore.listProviderModels(cfg, httpObsidian);
  }

  async fetchLiveModelsForTier(tier = "frontier") {
    const fProv = this.settings.frontierProvider || this.settings.provider || "gemini";
    const resolved = this.getTierLlmConfig(tier);
    const cfg = {
      provider: fProv,
      apiKey:
        this.getSecret(SECRET_IDS.frontier, "frontierApiKey") ||
        (fProv === "gemini"
          ? this.getSecret(SECRET_IDS.gemini, "geminiApiKey")
          : fProv === "anthropic"
          ? this.getSecret(SECRET_IDS.anthropic, "anthropicApiKey")
          : this.getSecret(SECRET_IDS.openai, "openaiApiKey")),
      baseURL:
        String(this.settings.frontierBaseUrl || "").trim() ||
        resolved.baseURL ||
        this.settings.openaiBaseURL ||
        "http://localhost:11434/v1",
      model: String(this.settings.frontierModel || resolved.model || "").trim(),
    };
    return TriageCore.listProviderModels(cfg, httpObsidian);
  }

  async testConnection() {
    return this.testConnectionForTier("bulk");
  }

  async testConnectionForTier(tier = "bulk") {
    const cfg = this.getTierLlmConfig(tier);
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
    return cfg;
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
    const rptFolder = normalizePath(String(this.settings.triageReportsFolder || "_Triage_Reports").trim() || "");
    if (rptFolder && (file.path === rptFolder || file.path.startsWith(`${rptFolder}/`))) return true;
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

  isGeneratedMarkdownArtifact(mdFile) {
    if (!(mdFile instanceof TFile)) return true;
    const p = normalizePath(mdFile.path || "");
    if (/\.excalidraw\.md$/i.test(p)) return true;
    for (const dirSetting of [
      this.settings.visualBookFolder || "Visual Summaries",
      this.settings.triageReportsFolder || "_Triage_Reports",
      this.settings.objectivesFolder || "_Research_Objectives",
    ]) {
      const norm = normalizePath(String(dirSetting || "").trim());
      if (norm && (p === norm || p.startsWith(`${norm}/`))) return true;
    }
    return false;
  }

  collectMarkdownInFolder(folder) {
    if (!(folder instanceof TFolder)) return [];
    const prefix = folder.path ? `${normalizePath(folder.path)}/` : "";
    const files = this.app.vault.getMarkdownFiles ? this.app.vault.getMarkdownFiles() : [];
    const out = [];
    for (const f of files) {
      if (!(f instanceof TFile) || String(f.extension || "").toLowerCase() !== "md") continue;
      if (this.isGeneratedMarkdownArtifact(f)) continue;
      if (!prefix || f.path.startsWith(prefix)) out.push(f);
    }
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  async detectMarkdownTriageState(mdFile) {
    let hasInlineAI = false;
    let hasSummary = false;
    try {
      const content = await this.app.vault.cachedRead(mdFile);
      hasInlineAI = TriageCore.hasAIMarkdownHighlights(content);
      hasSummary = String(content || "").includes(TriageCore.SUMMARY_START);
    } catch (_) {}
    const { fullPath } = this.resolveVisualBookPath({ title: mdFile.basename });
    const hasExcalidraw = this.app.vault.getAbstractFileByPath(fullPath) instanceof TFile;
    const pdfVisualPath = fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
    const hasPdfVisual = this.app.vault.getAbstractFileByPath(pdfVisualPath) instanceof TFile;
    return {
      file: mdFile,
      kind: "markdown",
      hasInlineAI,
      hasSummary,
      hasExcalidraw,
      hasPdfVisual,
      alreadyTriaged: hasInlineAI || hasSummary || hasExcalidraw || hasPdfVisual,
    };
  }

  getNoteTakerHighlightStyleDefaults(noteView = null) {
    const nt = this.app.plugins?.plugins?.["taxonomy-notetaker"];
    const fmt = String(nt?.settings?.highlightFormat || "auto").toLowerCase();
    const alpha = String(nt?.settings?.backgroundAlpha || "80").trim();
    const isZfNote = noteView?.getViewType?.() === "zotflow-note-editor-view";
    const highlightFormat = fmt === "span" || (fmt === "auto" && isZfNote) ? "span" : "mark";
    return { highlightFormat, backgroundAlpha: alpha };
  }

  // ── Public Layer-1 Bridge API (Consumed by obsidian-taxonomy-notetaker 1.6.0+) ──

  getMarkdownCodingStatus() {
    const cfg = this.getLlmConfig();
    return {
      available: true,
      provider: cfg.provider,
      model: cfg.model,
      isLocal: TriageCore.isLocalLLM(cfg),
      style: this.settings.mdHighlightStyle || "layered",
      density: this.settings.mdHighlightDensity || "balanced",
      layeredMode: this.settings.mdLayeredMode || "same-color",
      includeTooltips: this.settings.mdIncludeTooltips !== false,
      permitLayeringOnManual: !!this.settings.mdPermitLayering,
    };
  }

  stripAIMarkdownHighlights(text) {
    return TriageCore.stripAIMarkdownHighlights(text);
  }

  hasAIMarkdownHighlights(text) {
    return TriageCore.hasAIMarkdownHighlights(text);
  }

  async autoHighlightMarkdownSelection({
    text,
    taxonomy = null,
    style = null,
    density = null,
    layeredMode = null,
    includeTooltips = null,
    permitLayeringOnManual = null,
    highlightFormat = null,
    backgroundAlpha = null,
    includeSlots = null,
    isWholeNote = false,
    isCancelled = null,
    onProgress = null,
  } = {}) {
    const cfg = this.getLlmConfig();
    this.ensureLlmReady(cfg);
    const activeTax = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy : this.resolveActiveTaxonomy();
    const ntStyle = this.getNoteTakerHighlightStyleDefaults();
    const t0 = Date.now();
    const res = await TriageCore.runMarkdownTriage({
      text: String(text || ""),
      taxonomy: activeTax,
      llmConfig: cfg,
      http: httpObsidian,
      style: style || this.settings.mdHighlightStyle || "layered",
      density: density || this.settings.mdHighlightDensity || "balanced",
      layeredMode: layeredMode || this.settings.mdLayeredMode || "same-color",
      includeTooltips: includeTooltips != null ? Boolean(includeTooltips) : this.settings.mdIncludeTooltips !== false,
      permitLayeringOnManual:
        permitLayeringOnManual != null ? Boolean(permitLayeringOnManual) : !!this.settings.mdPermitLayering,
      highlightFormat: highlightFormat || ntStyle.highlightFormat,
      backgroundAlpha: backgroundAlpha || ntStyle.backgroundAlpha,
      includeSlots,
      isWholeNote: Boolean(isWholeNote),
      isCancelled,
      onProgress,
    });
    return Object.assign(res, {
      modelLabel: `${cfg.provider} · ${cfg.model}`,
      elapsedMs: Date.now() - t0,
    });
  }

  async clearAIMarkdownHighlightsInNote(noteFile) {
    if (!(noteFile instanceof TFile)) return false;
    let changed = false;
    await this.app.vault.process(noteFile, (content) => {
      if (!TriageCore.hasAIMarkdownHighlights(content)) return content;
      const stripped = TriageCore.stripAIMarkdownHighlights(content);
      if (stripped !== content) {
        changed = true;
        return stripped;
      }
      return content;
    });
    if (changed) {
      new Notice(`Cleared [AI] semantic highlights from ${noteFile.basename} (manual highlights preserved).`);
    } else {
      new Notice(`No [AI] semantic highlights found in ${noteFile.basename}.`);
    }
    return changed;
  }

  async zingActiveSelection({ editor = null, view = null, style = null, density = null, layeredMode = null } = {}) {
    const mdView = view || this.app.workspace.getActiveViewOfType(MarkdownView);
    const ed = editor || mdView?.editor;
    if (!ed) {
      new Notice("Open a Markdown note and select a paragraph to AI-highlight.");
      return null;
    }
    const sel = ed.getSelection();
    if (!sel || sel.trim().length < 10) {
      new Notice("Select at least one sentence or paragraph to AI Zing.");
      return null;
    }
    const cfg = this.getLlmConfig();
    this.ensureLlmReady(cfg);
    const ntStyle = this.getNoteTakerHighlightStyleDefaults(mdView);
    const loading = new Notice(`✨ AI coding selection with ${cfg.model}…`, 0);
    try {
      const res = await this.autoHighlightMarkdownSelection({
        text: sel,
        style: style || this.settings.mdHighlightStyle || "layered",
        density: density || this.settings.mdHighlightDensity || "balanced",
        layeredMode: layeredMode || this.settings.mdLayeredMode || "same-color",
        includeTooltips: this.settings.mdIncludeTooltips !== false,
        highlightFormat: ntStyle.highlightFormat,
        backgroundAlpha: ntStyle.backgroundAlpha,
        isWholeNote: false,
      });
      loading.hide();
      if (!res.appliedCount) {
        new Notice("AI found 0 verbatim-verifiable spans in the selection (existing highlights & syntax are preserved).");
        return res;
      }
      ed.replaceSelection(res.text);
      new Notice(`✨ Coded ${res.appliedCount} span${res.appliedCount === 1 ? "" : "s"} (${(res.elapsedMs / 1000).toFixed(1)}s) — press Ctrl+Z to undo.`);
      return res;
    } catch (e) {
      loading.hide();
      throw e;
    }
  }

  async processBatchMarkdownNote({
    mdFile,
    cfg,
    taxonomy,
    mode = "inline-only",
    mdStyle = "layered",
    mdLayered = "same-color",
    mdDensity = "balanced",
    mdTooltips = true,
    mdPermitLayering = false,
    includeSlots = null,
    activeProfiles = [],
    genExc = false,
    genPdf = false,
    layout = "bento",
    theme = "auto",
    includeVisKey = false,
    includeVisBrief = false,
    isCancelled = null,
    onProgress = null,
  } = {}) {
    const report = (st, det, pct) => {
      if (typeof onProgress === "function") onProgress(st, det, pct);
    };
    const isResynth = mode === "resynthesize-objectives";
    const isInlineOnly = mode === "inline-only";
    const wantInlineWrite = isInlineOnly || mode === "inline+summary";
    const wantSummary = mode === "inline+summary" || mode === "summary+visuals" || mode === "summary" || isResynth;
    const wantVisuals = !isInlineOnly && mode !== "summary" && Boolean(genExc || genPdf);

    report("🔄 Reading…", "Reading Markdown note", 10);
    const rawContent = await this.app.vault.read(mdFile);
    if (!rawContent || rawContent.trim().length < 20) {
      return { skipped: true, reason: "Note is empty or too short", chunksScanned: 0, droppedCount: 0 };
    }

    let plan = null;
    let spans = [];
    let appliedCount = 0;
    let droppedCount = 0;
    let chunksScanned = 1;
    let wroteInline = false;

    if (isResynth) {
      report("🔄 Reusing…", "Reading existing coded highlights from Markdown note", 25);
      const offline = VisualBookCore.extractMarkdownHighlightsForOfflineBook(rawContent, taxonomy, {
        fallbackLinkUrl: `[[${mdFile.path}]]`,
      });
      const offlineGroups = Array.isArray(offline) ? offline : offline?.groups || [];
      const reusedHl = [];
      let idx = 1;
      for (const grp of offlineGroups) {
        for (const q of grp.quotes || []) {
          reusedHl.push({
            id: `m${idx++}`,
            slot: String(grp.slot.num),
            pageIndex: 0,
            pageLabel: q.pageLabel || "Note",
            text: q.text,
            reason: q.reason || "",
            rects: [],
          });
        }
      }
      if (!reusedHl.length) {
        return { skipped: true, reason: "No existing coded highlights found in note to re-synthesize", chunksScanned: 1, droppedCount: 0 };
      }
      plan = {
        highlights: reusedHl,
        takeaways: [],
        skipped: [],
        pagesScanned: 1,
        bodyPages: 1,
        totalPages: 1,
        sourceKind: "markdown",
        audit: {
          ok: true,
          status: "healthy",
          verified: reusedHl.length,
          skipped: 0,
          precisionPct: 100,
          slotsUsed: new Set(reusedHl.map((h) => h.slot)).size,
          warnings: [],
          summaryBadge: `✅ Healthy · ${reusedHl.length} reused`,
        },
      };
      appliedCount = reusedHl.length;
    } else {
      const ntStyle = this.getNoteTakerHighlightStyleDefaults();
      const mdRes = await TriageCore.runMarkdownTriage({
        text: rawContent,
        taxonomy,
        llmConfig: cfg,
        http: httpObsidian,
        style: mdStyle,
        density: mdDensity,
        layeredMode: mdLayered,
        includeTooltips: mdTooltips,
        permitLayeringOnManual: Boolean(mdPermitLayering),
        highlightFormat: ntStyle.highlightFormat,
        backgroundAlpha: ntStyle.backgroundAlpha,
        includeSlots,
        isWholeNote: true,
        isCancelled,
        onProgress: ({ chunkIndex, totalChunks, message }) => {
          const pct = 15 + Math.round((chunkIndex / Math.max(1, totalChunks)) * 45);
          report(`🔄 Section ${chunkIndex}/${totalChunks}`, message, pct);
        },
      });
      plan = mdRes.plan;
      spans = mdRes.spans || [];
      appliedCount = mdRes.appliedCount || 0;
      droppedCount = mdRes.droppedCount || 0;
      chunksScanned = mdRes.chunksScanned || 1;

      if (!appliedCount) {
        return { skipped: true, reason: "0 verbatim prose spans matched", chunksScanned, droppedCount };
      }

      if (wantInlineWrite && mdRes.text !== rawContent) {
        report("✨ Highlighting…", `Writing ${appliedCount} verbatim span(s) into note`, 64);
        await this.app.vault.modify(mdFile, mdRes.text);
        wroteInline = true;
      }
    }

    const needSynth =
      !isInlineOnly &&
      ((wantVisuals && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0);
    let synthesis = { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [] };
    if (needSynth) {
      report("🔄 Synthesizing…", "Synthesizing thesis & research objectives", 74);
      synthesis = await this.runOptionalSynthesis({
        cfg,
        title: mdFile.basename,
        plan,
        taxonomy,
        includeSlots,
        activeProfiles,
        quiet: true,
        isCancelled,
      });
    }

    this.syncBodyCssVars(
      synthesis.projectConnectionsList?.length ? synthesis.projectConnectionsList : activeProfiles
    );

    let visualLinks = [];
    let visualCount = 0;
    if (wantVisuals) {
      report("🔄 Visuals…", "Generating Visual Book file(s)", 84);
      const noteMeta = this.extractMetadataFromNote(mdFile, mdFile.basename);
      const vbInput = VisualBookCore.buildVisualBookFromPlan({
        plan,
        taxonomy,
        title: noteMeta.title || mdFile.basename,
        subtitle: noteMeta.subtitle || mdFile.path,
        citekey: noteMeta.citekey,
        citation: noteMeta.citation,
        sourceNotePath: mdFile.path,
        pdfPath: "",
        zoteroParentKey: "",
        zoteroLibPath: "library",
        thesis: synthesis.thesis,
        modelLabel: `${cfg.provider} (${cfg.model})`,
        dateISO: new Date().toISOString().slice(0, 10),
        diagram: this.settings.visualBookGenerateDiagram !== false ? synthesis.diagram : null,
        projectConnections: synthesis.projectConnections,
        projectConnectionsList: synthesis.projectConnectionsList,
        taxonomyKeySlots: taxonomy.slots,
        objectiveBriefs: activeProfiles,
        includeTaxonomyKey: includeVisKey,
        includeObjectiveBrief: includeVisBrief,
        includeSlots,
        linkFor: (h) => `[[${mdFile.path}|${h.pageLabel || "Note"}]]`,
      });
      const vbRes = await this.generateAndSaveVisualBook({
        vbInput,
        layout,
        theme,
        includeTaxonomyKey: includeVisKey,
        includeObjectiveBrief: includeVisBrief,
        sourceNote: mdFile,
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

    let wroteSummary = false;
    if (wantSummary) {
      report("🔄 Saving Summary…", "Upserting AI Taxonomy Summary callout block", 94);
      const mdSummary = TriageCore.formatObsidianSummary(plan, taxonomy, {
        title: mdFile.basename,
        provider: cfg.provider,
        model: cfg.model,
        includeSlots,
        projectConnections: synthesis.projectConnections,
        projectConnectionsList: synthesis.projectConnectionsList,
        visualLinks,
        includeTaxonomyKey: this.settings.noteIncludeTaxonomyKey || "off",
        includeObjectiveBrief: this.settings.noteIncludeObjectiveBrief || "off",
        activeProfiles,
        audit: plan.audit,
        linkFor: (h) => `[[${mdFile.path}|${h.pageLabel || "Note"}]]`,
      });
      await this.app.vault.process(mdFile, (cur) => TriageCore.upsertSummaryBlock(cur, mdSummary));
      wroteSummary = true;
      try {
        const mdTier = TriageCore.computeReadingTier(plan, { synthesis, activeProfiles, audit: plan.audit, taxonomy });
        await this.recordRunLedgerForFile(mdFile, {
          plan,
          synthesis,
          taxonomy,
          cfg,
          modelTier: cfg.tier || "bulk",
          activeProfiles,
          readingTier: mdTier,
          audit: plan.audit,
          pass2Only: isResynth,
          summaryBlock: mdSummary,
          outputAssets: visualLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
        });
      } catch (_) {}
    }

    const bySlot = {};
    if (spans && spans.length) {
      for (const sp of spans) {
        if (sp && sp.slot != null) {
          const k = String(sp.slot);
          bySlot[k] = (bySlot[k] || 0) + 1;
        }
      }
    } else if (plan && Array.isArray(plan.highlights)) {
      for (const h of plan.highlights) {
        if (h && h.slot != null) {
          const k = String(h.slot);
          bySlot[k] = (bySlot[k] || 0) + 1;
        }
      }
    }
    return {
      skipped: false,
      appliedCount,
      droppedCount,
      spans,
      bySlot,
      slotCounts: bySlot,
      plan,
      synthesis,
      audit: plan.audit,
      chunksScanned,
      wroteInline,
      wroteSummary,
      visualCount,
    };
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
    const compAbstract = this.app.vault.getAbstractFileByPath(companionPath);
    const summaryFile = compAbstract instanceof TFile ? compAbstract : null;
    const hasSummary = Boolean(summaryFile);
    const { fullPath } = this.resolveVisualBookPath({ title: pdfFile.basename });
    const excAbstract = this.app.vault.getAbstractFileByPath(fullPath);
    const excalidrawFile = excAbstract instanceof TFile ? excAbstract : null;
    const hasExcalidraw = Boolean(excalidrawFile);
    const pdfVisualPath = fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
    const pdfVisAbstract = this.app.vault.getAbstractFileByPath(pdfVisualPath);
    const pdfVisualFile = pdfVisAbstract instanceof TFile ? pdfVisAbstract : null;
    const hasPdfVisual = Boolean(pdfVisualFile);
    return {
      file: pdfFile,
      hasSummary,
      hasExcalidraw,
      hasPdfVisual,
      summaryFile,
      visualBookFile: excalidrawFile || pdfVisualFile || null,
      pdfVisualFile,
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

  async runInteractiveClearAllTriage(files, scopeLabel = "") {
    const allFiles = (Array.isArray(files) ? files : []).filter((f) => f instanceof TFile);
    const pdfList = allFiles.filter((f) => String(f.extension || "").toLowerCase() === "pdf");
    const mdList = allFiles.filter((f) => String(f.extension || "").toLowerCase() === "md" && !/\.excalidraw\.md$/i.test(f.path));
    if (!pdfList.length && !mdList.length) return { cancelled: true, deletedTotal: 0 };

    const inv = await this.inspectTriageAssetsForPdfs(pdfList);
    const mdInlineFiles = [];
    const mdSummaryFiles = [];
    for (const mdFile of mdList) {
      try {
        const content = await this.app.vault.cachedRead(mdFile);
        if (TriageCore.hasAIMarkdownHighlights(content)) mdInlineFiles.push(mdFile);
        if (String(content || "").includes(TriageCore.SUMMARY_START) || String(content || "").includes(TriageCore.VISUAL_BOOK_LINK_START)) {
          mdSummaryFiles.push(mdFile);
        }
      } catch (_) {}
      const { fullPath } = this.resolveVisualBookPath({ title: mdFile.basename });
      const excFile = this.app.vault.getAbstractFileByPath(fullPath);
      if (excFile instanceof TFile && !inv.untouchedExcalidraw.includes(excFile) && !inv.handEditedExcalidraw.includes(excFile)) {
        let untouched = false;
        try {
          const c = await this.app.vault.read(excFile);
          untouched = Boolean(VisualBookCore.isUntouchedAutoGenerated(c)?.untouched);
        } catch (_) {}
        if (untouched) inv.untouchedExcalidraw.push(excFile);
        else inv.handEditedExcalidraw.push(excFile);
      }
      const pdfVbFile = this.app.vault.getAbstractFileByPath(fullPath.replace(/\.excalidraw\.md$/i, ".pdf"));
      if (pdfVbFile instanceof TFile && !inv.pdfVisuals.includes(pdfVbFile)) {
        inv.pdfVisuals.push(pdfVbFile);
      }
    }
    const mdCleanCount = new Set([...mdInlineFiles, ...mdSummaryFiles].map((f) => f.path)).size;
    const totalRemovable = inv.summaries.length + inv.untouchedExcalidraw.length + inv.pdfVisuals.length + mdCleanCount;
    const label = scopeLabel || (allFiles.length === 1 ? allFiles[0].basename : `${allFiles.length} file(s)`);
    if (totalRemovable === 0) {
      const extra = inv.handEditedExcalidraw.length
        ? ` (${inv.handEditedExcalidraw.length} hand-edited Excalidraw canvas preserved).`
        : ".";
      new Notice(`No auto-generated triage outputs found for ${label}${extra}`);
      return { cancelled: false, deletedTotal: 0, keptHandEdited: inv.handEditedExcalidraw.length };
    }

    const parts = [];
    if (mdInlineFiles.length) parts.push(`strip [AI] inline highlights from ${mdInlineFiles.length} Markdown note(s)`);
    if (mdSummaryFiles.length) parts.push(`remove AI summary/banner blocks from ${mdSummaryFiles.length} Markdown note(s)`);
    if (inv.summaries.length) parts.push(`trash ${inv.summaries.length} companion summary note(s)`);
    if (inv.untouchedExcalidraw.length) parts.push(`trash ${inv.untouchedExcalidraw.length} untouched Excalidraw Visual Book(s)`);
    if (inv.pdfVisuals.length) parts.push(`trash ${inv.pdfVisuals.length} PDF Visual Book(s)`);
    const handNote = inv.handEditedExcalidraw.length
      ? ` ${inv.handEditedExcalidraw.length} hand-edited Excalidraw canvas(es) will be preserved untouched.`
      : "";
    const msg = `Undo AI triage for ${label} (${parts.join("; ")})? All source PDFs, source notes, and manual highlights remain completely untouched.${handNote}`;

    return await new Promise((resolve) => {
      let acted = false;
      const modal = new ConfirmModal(
        this.app,
        "Undo / Clear All Triage Assets",
        msg,
        `Clear ${totalRemovable} item(s)`,
        async () => {
          acted = true;
          for (const f of inv.summaries) await this.trashVaultFileSafely(f);
          for (const f of inv.untouchedExcalidraw) await this.trashVaultFileSafely(f);
          for (const f of inv.pdfVisuals) await this.trashVaultFileSafely(f);
          const mdTargets = [...new Set([...mdInlineFiles, ...mdSummaryFiles])];
          for (const mdFile of mdTargets) {
            await this.app.vault.process(mdFile, (content) => {
              let next = TriageCore.stripAIMarkdownHighlights(content);
              const sumRe = new RegExp(
                `\\n*${TriageCore.SUMMARY_START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${TriageCore.SUMMARY_END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n*`,
                "g"
              );
              const banRe = new RegExp(
                `\\n*${TriageCore.VISUAL_BOOK_LINK_START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${TriageCore.VISUAL_BOOK_LINK_END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n*`,
                "g"
              );
              next = next.replace(sumRe, "\n\n").replace(banRe, "\n\n").replace(/\n{3,}/g, "\n\n");
              return next;
            });
          }
          new Notice(
            `Cleared ${totalRemovable} AI triage item(s)` +
              (inv.handEditedExcalidraw.length ? ` (${inv.handEditedExcalidraw.length} hand-edited canvas preserved).` : ".")
          );
          resolve({
            cancelled: false,
            deletedTotal: totalRemovable,
            keptHandEdited: inv.handEditedExcalidraw.length,
          });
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

  async openBatchTriageModal(files, title = "", extraOpts = {}) {
    const list = (Array.isArray(files) ? files : []).filter((f) => {
      if (!(f instanceof TFile)) return false;
      const ext = String(f.extension || "").toLowerCase();
      if (ext === "pdf") return true;
      if (ext === "md" && !/\.excalidraw\.md$/i.test(f.path)) return true;
      return false;
    });
    if (!list.length) {
      new Notice("No PDF or Markdown files available for batch analysis.");
      return null;
    }
    const targets = [];
    for (const f of list) {
      const ext = String(f.extension || "").toLowerCase();
      if (ext === "md") {
        targets.push(await this.detectMarkdownTriageState(f));
      } else {
        targets.push(Object.assign({ kind: "pdf" }, this.detectPdfTriageState(f)));
      }
    }
    const modal = new BatchTriageModal(this.app, this, Object.assign({ title, targets }, extraOpts || {}));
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
      plan.audit = TriageCore.auditTriagePlan(plan, { pages, taxonomy });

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
        exportAdvisorBriefHtml: !!this.settings.exportAdvisorBriefHtml,
        exportDefenseQADeck: !!this.settings.exportDefenseQADeck,
        exportRefiQdaBridge: !!this.settings.exportRefiQdaBridge,
        visualBookIncludeTaxonomyKey: !!this.settings.visualBookIncludeTaxonomyKey,
        visualBookIncludeObjectiveBrief: !!this.settings.visualBookIncludeObjectiveBrief,
        hasExcalidraw,
        visualBookLayout: this.settings.visualBookLayout,
        visualBookTheme: this.settings.visualBookTheme,
        themeOptions: this.getVisualBookThemeOptions({ currentTheme: this.settings.visualBookTheme }),
        researchProfiles: this.settings.researchProfiles,
        activeResearchProfileId: this.settings.activeResearchProfileId,
        onManageObjectives: (onUpdated) => this.openResearchObjectivesModal(onUpdated),
        onBrowsePresets: (onUpdated) => this.openDisciplinePresetsModal(onUpdated),
        onOpenCommandCenter: () => this.activateCommandCenterView("objectives"),
        onExportRefiQdaNow: async ({ includeSlots, profileIds }) => {
          const noteMeta = this.extractMetadataFromNote(activeNote, pdfFile.basename);
          const filteredPlan = Object.assign({}, plan, {
            highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
            takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
          });
          const activeProfs = this.getActiveResearchProfiles(profileIds);
          const qdaRes = await this.saveRefiQdaBridgeFiles(
            {
              title: noteMeta.title || pdfFile.basename,
              citekey: noteMeta.citekey,
              year: noteMeta.year,
              pdfPath: pdfFile.path,
              plan: filteredPlan,
              pages,
              taxonomy,
            },
            {
              scopeName: noteMeta.title || pdfFile.basename,
              taxonomy,
              activeProfiles: activeProfs,
              pdfPath: pdfFile.path,
            }
          );
          new Notice(`Saved REFI-QDA Bridge (${qdaRes.rows.length} excerpts): ${qdaRes.qdpxFile.path} & ${qdaRes.csvFile.path}`);
        },
        onConfirm: async ({
          action,
          destination,
          includeSlots,
          generateVisualBook,
          generatePdf,
          exportAdvisorBriefHtml,
          exportDefenseQADeck,
          exportRefiQdaBridge,
          visualBookIncludeTaxonomyKey,
          visualBookIncludeObjectiveBrief,
          visualBookLayout,
          visualBookTheme,
          profileIds,
        }) => {
          if (action !== "visual-book-only") {
            this.settings.visualBookEnabledInPreview = !!generateVisualBook;
            this.settings.visualBookAlsoExportPdf = !!generatePdf;
          }
          this.settings.exportAdvisorBriefHtml = !!exportAdvisorBriefHtml;
          this.settings.exportDefenseQADeck = !!exportDefenseQADeck;
          this.settings.exportRefiQdaBridge = !!exportRefiQdaBridge;
          this.settings.visualBookLayout = visualBookLayout || this.settings.visualBookLayout;
          this.settings.visualBookTheme = visualBookTheme || this.settings.visualBookTheme;
          this.settings.visualBookIncludeTaxonomyKey = !!visualBookIncludeTaxonomyKey;
          this.settings.visualBookIncludeObjectiveBrief = !!visualBookIncludeObjectiveBrief;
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

          const finalAudit = TriageCore.auditTriagePlan(plan, { pages, taxonomy, synthesis, activeProfiles });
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
              taxonomyKeySlots: taxonomy.slots,
              objectiveBriefs: activeProfiles,
              includeTaxonomyKey: !!visualBookIncludeTaxonomyKey,
              includeObjectiveBrief: !!visualBookIncludeObjectiveBrief,
              includeSlots,
              linkFor: (h) => `[[${pdfFile.path}#page=${h.pageIndex + 1}]]`,
            });
            const vbRes = await this.generateAndSaveVisualBook({
              vbInput,
              layout: visualBookLayout,
              theme: visualBookTheme,
              includeTaxonomyKey: !!visualBookIncludeTaxonomyKey,
              includeObjectiveBrief: !!visualBookIncludeObjectiveBrief,
              sourceNote: activeNote,
              zCtx,
              titleMeta: noteMeta,
              generateExcalidraw: !!generateVisualBook,
              generatePdf: !!generatePdf,
            });
            visualLinks = vbRes?.visualLinks || [];
          }

          if (action !== "visual-book-only") {
            const writtenFile = await this.emitVaultSummary({
              pdfFile,
              activeNote,
              plan,
              taxonomy,
              cfg,
              destination,
              includeSlots,
              projectConnections: synthesis.projectConnections,
              projectConnectionsList: synthesis.projectConnectionsList,
              activeProfiles,
              audit: finalAudit,
              visualLinks,
            });
            if (writtenFile instanceof TFile) {
              try {
                const tier = TriageCore.computeReadingTier(plan, { synthesis, activeProfiles, audit: finalAudit, taxonomy });
                await this.recordRunLedgerForFile(writtenFile, {
                  plan,
                  synthesis,
                  taxonomy,
                  cfg,
                  modelTier: cfg.tier || "bulk",
                  activeProfiles,
                  readingTier: tier,
                  audit: finalAudit,
                  pass2Only: false,
                  outputAssets: visualLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
                });
              } catch (_) {}
            }
          }
          if (exportAdvisorBriefHtml) {
            try {
              const noteMeta = this.extractMetadataFromNote(activeNote, pdfFile.basename);
              const filteredPlan = Object.assign({}, plan, {
                highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
                takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
              });
              const briefFile = await this.saveAdvisorBriefHTML(
                {
                  title: noteMeta.title || pdfFile.basename,
                  subtitle: noteMeta.subtitle,
                  citekey: noteMeta.citekey,
                  year: noteMeta.year,
                  citation: noteMeta.citation,
                  plan: filteredPlan,
                  synthesis,
                  audit: finalAudit,
                  taxonomy,
                  activeProfiles,
                  provider: cfg.provider,
                  model: cfg.model,
                },
                {
                  scopeName: noteMeta.title || pdfFile.basename,
                  isBatch: false,
                  layout: visualBookLayout,
                  theme: visualBookTheme,
                  taxonomy,
                  activeProfiles,
                  provider: cfg.provider,
                  model: cfg.model,
                }
              );
              new Notice(`Saved Standalone Advisor HTML Brief: ${briefFile.path}`);
            } catch (briefErr) {
              console.warn("[Taxonomy Triage] Failed saving Advisor HTML Brief:", briefErr);
            }
          }
          if (exportDefenseQADeck) {
            try {
              const noteMeta = this.extractMetadataFromNote(activeNote, pdfFile.basename);
              const filteredPlan = Object.assign({}, plan, {
                highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
                takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
              });
              const qaRes = await this.saveDefenseQADeckFiles(
                {
                  title: noteMeta.title || pdfFile.basename,
                  citekey: noteMeta.citekey,
                  year: noteMeta.year,
                  citation: noteMeta.citation,
                  plan: filteredPlan,
                  synthesis,
                  taxonomy,
                },
                {
                  scopeName: noteMeta.title || pdfFile.basename,
                  taxonomy,
                  activeProfiles,
                  pdfPath: pdfFile.path,
                  cfg,
                  useLlm: true,
                  openAfter: false,
                }
              );
              new Notice(`Saved Defense Q&A Deck (${qaRes.deck.cards.length} cards): ${qaRes.mdFile.path} & ${qaRes.tsvFile.path}`);
            } catch (qaErr) {
              console.warn("[Taxonomy Triage] Failed saving Defense Q&A Deck:", qaErr);
            }
          }
          if (exportRefiQdaBridge) {
            try {
              const noteMeta = this.extractMetadataFromNote(activeNote, pdfFile.basename);
              const filteredPlan = Object.assign({}, plan, {
                highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
                takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
              });
              const qdaRes = await this.saveRefiQdaBridgeFiles(
                {
                  title: noteMeta.title || pdfFile.basename,
                  citekey: noteMeta.citekey,
                  year: noteMeta.year,
                  pdfPath: pdfFile.path,
                  plan: filteredPlan,
                  pages,
                  synthesis,
                  taxonomy,
                },
                {
                  scopeName: noteMeta.title || pdfFile.basename,
                  taxonomy,
                  activeProfiles,
                  pdfPath: pdfFile.path,
                }
              );
              new Notice(`Saved REFI-QDA Bridge (${qdaRes.rows.length} excerpts): ${qdaRes.qdpxFile.path} & ${qdaRes.csvFile.path}`);
            } catch (qdaErr) {
              console.warn("[Taxonomy Triage] Failed saving REFI-QDA Bridge:", qdaErr);
            }
          }
          await this.recordTriagedPapersAndCheckMilestone(1, { showNotice: true });
          if (this.settings.focusChimeEnabled) {
            this.playStudioFocusChime();
          }
        },
      }).open();
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy Triage]", e);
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
            "PDF is not cached in ZotFlow yet. Open the PDF once in ZotFlow (to cache it locally) or enable Zotero integration + API key in Taxonomy Triage settings."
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
              "PDF file is not synced to Zotero Cloud (404) and not in ZotFlow's IndexedDB cache. Run Taxonomy Triage directly inside Zotero 7 (works on all local PDFs), or copy the PDF into your vault."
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
      plan.audit = TriageCore.auditTriagePlan(plan, { pages, taxonomy });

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
        exportAdvisorBriefHtml: !!this.settings.exportAdvisorBriefHtml,
        exportDefenseQADeck: !!this.settings.exportDefenseQADeck,
        exportRefiQdaBridge: !!this.settings.exportRefiQdaBridge,
        visualBookIncludeTaxonomyKey: !!this.settings.visualBookIncludeTaxonomyKey,
        visualBookIncludeObjectiveBrief: !!this.settings.visualBookIncludeObjectiveBrief,
        hasExcalidraw,
        visualBookLayout: this.settings.visualBookLayout,
        visualBookTheme: this.settings.visualBookTheme,
        themeOptions: this.getVisualBookThemeOptions({ currentTheme: this.settings.visualBookTheme }),
        researchProfiles: this.settings.researchProfiles,
        activeResearchProfileId: this.settings.activeResearchProfileId,
        onManageObjectives: (onUpdated) => this.openResearchObjectivesModal(onUpdated),
        onBrowsePresets: (onUpdated) => this.openDisciplinePresetsModal(onUpdated),
        onOpenCommandCenter: () => this.activateCommandCenterView("objectives"),
        onExportRefiQdaNow: async ({ includeSlots, profileIds }) => {
          const noteMeta = this.extractMetadataFromNote(activeNote, docTitle);
          const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";
          const filteredPlan = Object.assign({}, plan, {
            highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
            takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
          });
          const activeProfs = this.getActiveResearchProfiles(profileIds);
          const qdaRes = await this.saveRefiQdaBridgeFiles(
            {
              title: noteMeta.title || docTitle,
              citekey: noteMeta.citekey,
              year: noteMeta.year,
              provenanceUri: attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}` : "",
              plan: filteredPlan,
              pages,
              taxonomy,
            },
            {
              scopeName: noteMeta.title || docTitle,
              taxonomy,
              activeProfiles: activeProfs,
              linkFor: (h) =>
                attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}` : "",
            }
          );
          new Notice(`Saved REFI-QDA Bridge (${qdaRes.rows.length} excerpts): ${qdaRes.qdpxFile.path} & ${qdaRes.csvFile.path}`);
        },
        onConfirm: async ({
          action,
          destination,
          includeSlots,
          generateVisualBook,
          generatePdf,
          exportAdvisorBriefHtml,
          exportDefenseQADeck,
          exportRefiQdaBridge,
          visualBookIncludeTaxonomyKey,
          visualBookIncludeObjectiveBrief,
          visualBookLayout,
          visualBookTheme,
          profileIds,
        }) => {
          if (action !== "visual-book-only") {
            this.settings.visualBookEnabledInPreview = !!generateVisualBook;
            this.settings.visualBookAlsoExportPdf = !!generatePdf;
          }
          this.settings.exportAdvisorBriefHtml = !!exportAdvisorBriefHtml;
          this.settings.exportDefenseQADeck = !!exportDefenseQADeck;
          this.settings.exportRefiQdaBridge = !!exportRefiQdaBridge;
          this.settings.visualBookLayout = visualBookLayout || this.settings.visualBookLayout;
          this.settings.visualBookTheme = visualBookTheme || this.settings.visualBookTheme;
          this.settings.visualBookIncludeTaxonomyKey = !!visualBookIncludeTaxonomyKey;
          this.settings.visualBookIncludeObjectiveBrief = !!visualBookIncludeObjectiveBrief;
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

          const finalAudit = TriageCore.auditTriagePlan(plan, { pages, taxonomy, synthesis, activeProfiles });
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
              taxonomyKeySlots: taxonomy.slots,
              objectiveBriefs: activeProfiles,
              includeTaxonomyKey: !!visualBookIncludeTaxonomyKey,
              includeObjectiveBrief: !!visualBookIncludeObjectiveBrief,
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
              includeTaxonomyKey: !!visualBookIncludeTaxonomyKey,
              includeObjectiveBrief: !!visualBookIncludeObjectiveBrief,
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
            const writtenZFile = await this.emitZoteroSummary({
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
              activeProfiles,
              audit: finalAudit,
              visualLinks,
            });
            if (writtenZFile instanceof TFile) {
              try {
                const tier = TriageCore.computeReadingTier(plan, { synthesis, activeProfiles, audit: finalAudit, taxonomy });
                await this.recordRunLedgerForFile(writtenZFile, {
                  plan,
                  synthesis,
                  taxonomy,
                  cfg,
                  modelTier: cfg.tier || "bulk",
                  activeProfiles,
                  readingTier: tier,
                  audit: finalAudit,
                  pass2Only: false,
                  outputAssets: visualLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
                });
              } catch (_) {}
            }
            if (action === "apply" && canPushHighlights) {
              new Notice(`Applied ${createdCount} AI highlight(s) to Zotero (${dupSkipped} already present).`);
            }
          }
          if (exportAdvisorBriefHtml) {
            try {
              const noteMeta = this.extractMetadataFromNote(activeNote, docTitle);
              const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";
              const filteredPlan = Object.assign({}, plan, {
                highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
                takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
              });
              const briefFile = await this.saveAdvisorBriefHTML(
                {
                  title: noteMeta.title || docTitle,
                  subtitle: noteMeta.subtitle,
                  citekey: noteMeta.citekey,
                  year: noteMeta.year,
                  citation: noteMeta.citation,
                  plan: filteredPlan,
                  synthesis,
                  audit: finalAudit,
                  taxonomy,
                  activeProfiles,
                  provider: cfg.provider,
                  model: cfg.model,
                },
                {
                  scopeName: noteMeta.title || docTitle,
                  isBatch: false,
                  layout: visualBookLayout,
                  theme: visualBookTheme,
                  taxonomy,
                  activeProfiles,
                  provider: cfg.provider,
                  model: cfg.model,
                  linkFor: (h) => {
                    const annKey = action === "apply" && canPushHighlights ? annKeyMap.get(h.id) : null;
                    return annKey
                      ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}&annotation=${annKey}`
                      : attKey
                      ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}`
                      : "";
                  },
                }
              );
              new Notice(`Saved Standalone Advisor HTML Brief: ${briefFile.path}`);
            } catch (briefErr) {
              console.warn("[Taxonomy Triage] Failed saving Zotero Advisor HTML Brief:", briefErr);
            }
          }
          if (exportDefenseQADeck) {
            try {
              const noteMeta = this.extractMetadataFromNote(activeNote, docTitle);
              const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";
              const filteredPlan = Object.assign({}, plan, {
                highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
                takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
              });
              const qaRes = await this.saveDefenseQADeckFiles(
                {
                  title: noteMeta.title || docTitle,
                  citekey: noteMeta.citekey,
                  year: noteMeta.year,
                  citation: noteMeta.citation,
                  plan: filteredPlan,
                  synthesis,
                  taxonomy,
                },
                {
                  scopeName: noteMeta.title || docTitle,
                  taxonomy,
                  activeProfiles,
                  linkFor: (h) => {
                    const annKey = action === "apply" && canPushHighlights ? annKeyMap.get(h.id) : null;
                    return annKey
                      ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}&annotation=${annKey}`
                      : attKey
                      ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}`
                      : "";
                  },
                  cfg,
                  useLlm: true,
                  openAfter: false,
                }
              );
              new Notice(`Saved Defense Q&A Deck (${qaRes.deck.cards.length} cards): ${qaRes.mdFile.path} & ${qaRes.tsvFile.path}`);
            } catch (qaErr) {
              console.warn("[Taxonomy Triage] Failed saving Zotero Defense Q&A Deck:", qaErr);
            }
          }
          if (exportRefiQdaBridge) {
            try {
              const noteMeta = this.extractMetadataFromNote(activeNote, docTitle);
              const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";
              const filteredPlan = Object.assign({}, plan, {
                highlights: (plan.highlights || []).filter((h) => !includeSlots?.length || includeSlots.includes(String(h.slot))),
                takeaways: (plan.takeaways || []).filter((t) => !includeSlots?.length || includeSlots.includes(String(t.slot))),
              });
              const qdaRes = await this.saveRefiQdaBridgeFiles(
                {
                  title: noteMeta.title || docTitle,
                  citekey: noteMeta.citekey,
                  year: noteMeta.year,
                  provenanceUri: attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}` : "",
                  plan: filteredPlan,
                  pages,
                  synthesis,
                  taxonomy,
                },
                {
                  scopeName: noteMeta.title || docTitle,
                  taxonomy,
                  activeProfiles,
                  linkFor: (h) => {
                    const annKey = action === "apply" && canPushHighlights ? annKeyMap.get(h.id) : null;
                    return annKey
                      ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}&annotation=${annKey}`
                      : attKey
                      ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}`
                      : "";
                  },
                }
              );
              new Notice(`Saved REFI-QDA Bridge (${qdaRes.rows.length} excerpts): ${qdaRes.qdpxFile.path} & ${qdaRes.csvFile.path}`);
            } catch (qdaErr) {
              console.warn("[Taxonomy Triage] Failed saving Zotero REFI-QDA Bridge:", qdaErr);
            }
          }
          await this.recordTriagedPapersAndCheckMilestone(1, { showNotice: true });
          if (this.settings.focusChimeEnabled) {
            this.playStudioFocusChime();
          }
        },
      }).open();
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy Triage]", e);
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
      return activeNote;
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
      return existing;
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
    return created;
  }

  async emitVaultSummary({ pdfFile, activeNote, plan, taxonomy, cfg, destination, includeSlots, projectConnections = null, projectConnectionsList = null, activeProfiles = null, audit = null, visualLinks = null, openAfter = true, quiet = false }) {
    const companionPath = this.resolveVaultCompanionPath(pdfFile);

    return this.writeSummaryToDestination({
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
          activeProfiles,
          audit,
          includeTaxonomyKey: this.settings.noteIncludeTaxonomyKey || "off",
          includeObjectiveBrief: this.settings.noteIncludeObjectiveBrief || "off",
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

  async emitZoteroSummary({ zCtx, attKey, libPrefix, docTitle, activeNote, plan, taxonomy, cfg, destination, includeSlots, annKeyMap, withAnnLinks, projectConnections = null, projectConnectionsList = null, activeProfiles = null, audit = null, visualLinks = null }) {
    const folder = this.resolveSummaryFolder("");
    const baseName = TriageCore.sanitizeFileName(
      (this.settings.summaryNameTemplate || "{{basename}} AI Taxonomy Summary").replace(/\{\{basename\}\}/g, docTitle)
    );
    const companionPath = folder ? `${folder}/${baseName}.md` : `${baseName}.md`;
    const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";

    return this.writeSummaryToDestination({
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
          activeProfiles,
          audit,
          includeTaxonomyKey: this.settings.noteIncludeTaxonomyKey || "off",
          includeObjectiveBrief: this.settings.noteIncludeObjectiveBrief || "off",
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
    if (
      p === "dark" ||
      p === "light" ||
      p === "cyanotype" ||
      p === "parchment" ||
      p === "bauhaus" ||
      p === "synthwave"
    ) {
      return p;
    }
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
      console.warn("[Taxonomy Triage] Synthesis pass skipped:", e);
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
    includeTaxonomyKey = null,
    includeObjectiveBrief = null,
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
    const effKey = includeTaxonomyKey !== null ? !!includeTaxonomyKey : Boolean(vbInput && vbInput.includeTaxonomyKey);
    const effBrief = includeObjectiveBrief !== null ? !!includeObjectiveBrief : Boolean(vbInput && vbInput.includeObjectiveBrief);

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
        includeTaxonomyKey: effKey,
        includeObjectiveBrief: effBrief,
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
        includeTaxonomyKey: effKey,
        includeObjectiveBrief: effBrief,
        obsidianVaultName: this.app.vault.getName?.() || "",
      });
      const pdfWrite = await this.writeVisualBookPdfSafely(pdfTargetPath, pdfRes.bytes);
      pdfFile = pdfWrite.file;
    }

    let marpSlidesFile = null;
    if (effLayout === "slides" && this.settings.visualBookExportMarpMd !== false) {
      try {
        const slidesMd = VisualBookCore.renderSlideDeckMarpMD(vbInput, { theme: effTheme });
        const marpPath = (excalidrawFile ? excalidrawFile.path : fullPath).replace(/\.excalidraw\.md$/i, " (Slides).md");
        const marpFolder = marpPath.includes("/") ? marpPath.slice(0, marpPath.lastIndexOf("/")) : "";
        const marpName = marpPath.includes("/") ? marpPath.slice(marpPath.lastIndexOf("/") + 1) : marpPath;
        marpSlidesFile = await this.writeVaultMarkdownFile(marpFolder, marpName, slidesMd.markdown, { openAfter: false });
      } catch (e) {
        console.warn("[Taxonomy Triage] Marp slides export failed:", e);
      }
    }

    const visualLinks = this.buildVisualOutputLinks({ excalidrawFile, pdfFile });
    if (marpSlidesFile) {
      visualLinks.push({
        label: "🎞️ Slides (.md)",
        markdownLink: `[[${marpSlidesFile.path}|🎞️ Seminar Slides (.md)]]`,
      });
    }

    if (sourceNote instanceof TFile && (excalidrawFile || pdfFile)) {
      try {
        await this.upsertVisualBookBannerInNote(sourceNote, { excalidrawFile, pdfFile });
      } catch (e) {
        console.warn("[Taxonomy Triage] Could not insert Visual Book banner:", e);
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
        console.warn("[Taxonomy Triage] Zotero Visual Book link failed:", e);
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
      themeOptions: this.getVisualBookThemeOptions({ currentTheme: this.settings.visualBookTheme }),
      defaultExportExcalidraw: hasExcalidraw,
      defaultExportPdf: !hasExcalidraw ? true : !!this.settings.visualBookAlsoExportPdf,
      defaultIncludeTaxonomyKey: !!this.settings.visualBookIncludeTaxonomyKey,
      hasExcalidraw,
      onConfirm: async ({ layout, theme, exportExcalidraw, exportPdf, includeTaxonomyKey }) => {
        this.settings.visualBookLayout = layout;
        this.settings.visualBookTheme = theme;
        this.settings.visualBookAlsoExportPdf = !!exportPdf;
        this.settings.visualBookIncludeTaxonomyKey = !!includeTaxonomyKey;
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
          taxonomyKeySlots: taxonomy.slots,
          includeTaxonomyKey: !!includeTaxonomyKey,
        };
        await this.generateAndSaveVisualBook({
          vbInput,
          layout,
          theme,
          includeTaxonomyKey: !!includeTaxonomyKey,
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
        themeOptions: this.getVisualBookThemeOptions({ currentTheme: this.settings.visualBookTheme }),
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
      new Notice(`Taxonomy Triage: unsupported URI action "${action || "(none)"}".`);
      return;
    }
    const rawKey = String(p.key || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(rawKey)) {
      new Notice("Taxonomy Triage: valid Zotero item key is required.");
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

  // ── v1.10.0 Atelier Collector Themes, Milestones, Focus Chime, Presets & Playground ──

  isAtelierUnlocked() {
    return Boolean(this.settings.atelierUnlocked || globalThis.__ASSTROLE_ATELIER_UNLOCKED__);
  }

  isAtelierThemesVisible(currentTheme = "") {
    const cur = String(currentTheme || "").toLowerCase();
    const atelierIds = Array.isArray(VisualBookCore.ATELIER_THEME_IDS)
      ? VisualBookCore.ATELIER_THEME_IDS
      : ["cyanotype", "parchment", "bauhaus", "synthwave"];
    if (atelierIds.includes(cur)) return true;
    return this.isAtelierUnlocked() && this.settings.showAtelierThemes !== false;
  }

  getVisualBookThemeOptions({ shortAuto = false, currentTheme = "" } = {}) {
    const opts = [
      ["auto", shortAuto ? "Auto" : "Match Obsidian theme"],
      ["dark", shortAuto ? "Dark" : "Dark canvas"],
      ["light", shortAuto ? "Light" : "Light paper canvas"],
    ];
    if (this.isAtelierThemesVisible(currentTheme)) {
      opts.push(
        ["cyanotype", "📐 1890s Blueprint Cyanotype"],
        ["parchment", "📜 Illuminated Manuscript Parchment"],
        ["bauhaus", "🟥 Swiss Bauhaus Grid"],
        ["synthwave", "🌃 Obsidian Synthwave"]
      );
    }
    return opts;
  }

  propagateAtelierStateToSuite(unlocked, showThemes = true) {
    if (unlocked) globalThis.__ASSTROLE_ATELIER_UNLOCKED__ = true;
    const plugins = this.app?.plugins?.plugins || {};
    for (const id of ["taxonomy-notetaker", "taxonomy-constellation"]) {
      const p = plugins[id];
      if (p && p.settings) {
        p.settings.atelierUnlocked = Boolean(unlocked);
        p.settings.showAtelierThemes = Boolean(showThemes);
        if (typeof p.saveSettings === "function") {
          Promise.resolve(p.saveSettings()).catch(() => {});
        }
      }
    }
  }

  playPrismaticShimmer(targetEl = null) {
    const el =
      targetEl ||
      (typeof document !== "undefined" && typeof document.querySelector === "function"
        ? document.querySelector(".tpt-suite-strip")
        : null);
    if (!el || !el.classList) return;
    el.classList.remove("is-prismatic-shimmer");
    void el.offsetWidth;
    el.classList.add("is-prismatic-shimmer");
    if (typeof setTimeout === "function") {
      setTimeout(() => {
        try {
          el.classList.remove("is-prismatic-shimmer");
        } catch (_) {}
      }, 1550);
    }
  }

  async unlockAtelierThemes({ targetEl = null, silent = false } = {}) {
    const wasUnlocked = this.isAtelierUnlocked();
    this.settings.atelierUnlocked = true;
    this.settings.showAtelierThemes = true;
    await this.saveSettings();
    this.propagateAtelierStateToSuite(true, true);
    this.playPrismaticShimmer(targetEl);
    if (!silent) {
      new Notice(
        wasUnlocked
          ? "✨ Epoché! Atelier Collector Themes active (1890s Cyanotype · Illuminated Parchment · Swiss Bauhaus · Obsidian Synthwave)."
          : "✨ Epoché! Unlocked 4 Atelier Collector Visual Book Themes across the Researcher Suite!",
        5500
      );
    }
    return true;
  }

  recordSparkleClick(targetEl = null, onUnlocked = null) {
    const now = Date.now();
    this._sparkleTapTimes = (this._sparkleTapTimes || []).filter((t) => now - t <= 2200);
    this._sparkleTapTimes.push(now);
    if (this._sparkleTapTimes.length >= 5) {
      this._sparkleTapTimes = [];
      this.unlockAtelierThemes({ targetEl })
        .then(() => {
          if (typeof onUnlocked === "function") onUnlocked();
        })
        .catch(() => {});
      return true;
    }
    return false;
  }

  playStudioFocusChime({ force = false } = {}) {
    if (!force && !this.settings.focusChimeEnabled) return false;
    return synthesizeStudioFocusChime();
  }

  async recordTriagedPapersAndCheckMilestone(addedCount = 1, { showNotice = false } = {}) {
    const inc = Math.max(0, Math.floor(Number(addedCount) || 0));
    if (!inc) return null;
    const prev = Math.max(0, Math.floor(Number(this.settings.totalTriagedCount) || 0));
    const next = prev + inc;
    this.settings.totalTriagedCount = next;
    const shown = Array.isArray(this.settings.shownMilestones) ? this.settings.shownMilestones : [];
    const hit =
      typeof TriageCore.resolveTriageMilestone === "function"
        ? TriageCore.resolveTriageMilestone(prev, next, shown, next)
        : null;
    if (hit && !shown.includes(hit.milestone)) {
      this.settings.shownMilestones = [...shown, hit.milestone];
    }
    await this.saveSettings();
    if (!hit || this.settings.enableMilestoneShimmer === false) return null;
    if (showNotice && hit.aphorism) {
      new Notice(`✦ ${hit.aphorism}`, 6500);
    }
    return hit;
  }

  openDisciplinePresetsModal(onComplete = null) {
    const modal = new DisciplinePresetGalleryModal(this.app, this, { onComplete });
    modal.open();
    return modal;
  }

  getSuiteHealthStatus() {
    const plugins = this.app?.plugins?.plugins || {};
    const bridgePlugin =
      plugins["zotlit-zotflow-bridge"] ||
      plugins["obsidian-zotlit-zotflow-bridge"] ||
      plugins["zotflow"] ||
      null;
    const ntPlugin = plugins["taxonomy-notetaker"] || null;
    const constPlugin = plugins["taxonomy-constellation"] || null;

    const companions = [
      {
        id: "bridge",
        label: "Bridge",
        active: Boolean(bridgePlugin),
        version: bridgePlugin?.manifest?.version || "",
        tooltip: bridgePlugin
          ? "Zotero ⇄ Obsidian literature bridge active"
          : "Optional: install ZotLit + ZotFlow Bridge for 1-click Zotero 7 PDF & note deep-links",
      },
      {
        id: "notetaker",
        label: "Note-Taker",
        active: Boolean(ntPlugin),
        version: ntPlugin?.manifest?.version || "",
        tooltip: ntPlugin
          ? "Taxonomy Note-Taker active (floating 9-slot semantic palette & Summary Cards)"
          : "Optional: install Taxonomy Note-Taker for Alt+1..9 live manual coding & below-selection ✨ Zing bar",
      },
      {
        id: "triage",
        label: "Triage",
        active: true,
        version: this.manifest?.version || "1.10.0",
        tooltip: "Taxonomy Triage active (verbatim PDF & Markdown triage, Visual Books, Literature Matrix)",
      },
      {
        id: "constellation",
        label: "Constellation",
        active: Boolean(constPlugin),
        version: constPlugin?.manifest?.version || "",
        tooltip: constPlugin
          ? "Taxonomy Constellation active (cross-corpus Louvain clusters, Swanson A-B-C bridges & 5-Zone Murals)"
          : "Optional: install Taxonomy Constellation for cross-corpus synthesis & Swanson bridge discovery",
      },
    ];

    const cfg = this.getLlmConfig();
    let providerSummary = "";
    if (cfg.provider === "anthropic") {
      providerSummary = `Anthropic Claude (${cfg.model})`;
    } else if (cfg.provider === "openai") {
      providerSummary = `${TriageCore.isLocalLLM(cfg) ? "Local LLM" : "OpenAI-Compatible"} (${cfg.model})`;
    } else {
      providerSummary = `Google Gemini (${cfg.model})`;
    }
    return { companions, providerSummary };
  }

  async syncPaletteAcrossSuite({ pushOwn = false } = {}) {
    const plugins = this.app?.plugins?.plugins || {};
    const nt = plugins["taxonomy-notetaker"];
    let synced = 0;

    if (nt && !pushOwn && this.settings.paletteSource === "auto" && Array.isArray(nt.settings?.slots)) {
      await this.syncPaletteFromNoteTaker();
      synced++;
    } else if (nt && Array.isArray(nt.settings?.slots)) {
      const tax = this.resolveActiveTaxonomy();
      for (const s of tax.slots) {
        const dst = nt.settings.slots.find((x) => String(x.num) === String(s.num));
        if (dst) {
          dst.hex = s.hex;
          dst.name = s.name;
          dst.label = s.label || "";
        }
      }
      if (typeof nt.saveSettings === "function") await nt.saveSettings();
      synced++;
    }

    const constellation = plugins["taxonomy-constellation"];
    if (constellation) {
      const tax = this.resolveActiveTaxonomy();
      const payload = TriageCore.buildPaletteJSON(tax.slots, { researchProfiles: this.settings.researchProfiles });
      if (typeof constellation.refreshCompanionPalette === "function") {
        await constellation.refreshCompanionPalette(payload);
      }
      synced++;
    }
    return synced;
  }

  async launchLivePlayground() {
    const tax = this.resolveActiveTaxonomy();
    const md =
      typeof TriageCore.buildPlaygroundSampleMarkdown === "function"
        ? TriageCore.buildPlaygroundSampleMarkdown({ taxonomy: tax })
        : "# 🧪 60-Second Researcher Suite Playground\n";
    const file = await this.writeVaultMarkdownFile(
      "_Taxonomy_Playground",
      "60-Second Researcher Suite Playground",
      md,
      { openAfter: true }
    );
    new Notice("🧪 Opened 60-Second Live Playground — try Alt+1..9, ✨ Zing, Offline Visual Book, or Alt+Shift+E!");
    return file;
  }

  // ── v1.13.0 Researcher Suite Command Center Engine & Suite Registry ─────────

  getSuiteRegistry() {
    const host = typeof window !== "undefined" ? window : globalThis;
    if (!host || typeof CommandCenterCore?.createSuiteRegistryAdapter !== "function") return null;
    return CommandCenterCore.createSuiteRegistryAdapter(host, "__researcherSuiteRegistry");
  }

  registerWithSuiteRegistry() {
    const reg = this.getSuiteRegistry();
    if (!reg) return;
    try {
      reg.registerPlugin({
        id: "taxonomy-pdf-triage",
        name: "Taxonomy Triage",
        layer: 2,
        version: this.manifest?.version || "1.18.2",
        getHealth: () => this.getSuiteHealthStatus(),
        getPalette: () => this.resolveActiveTaxonomy(),
        applyPalette: async (slots) => {
          await this.applyPaletteLocally(slots);
        },
        getAssetFolders: () => [
          this.settings.triageReportsFolder || "_Triage_Reports",
          this.settings.visualBookFolder || "Visual Summaries",
          this.settings.objectivesFolder || "_Research_Objectives",
        ],
        getActions: () => [
          {
            label: "▶ Open Batch Queue",
            tooltip: "Open Batch Triage Queue for all vault PDFs",
            run: () => {
              const pdfs = this.collectAllVaultPdfs();
              this.openBatchTriageModal(pdfs, `🧠 Batch Analyze Vault PDFs (${pdfs.length} PDF${pdfs.length === 1 ? "" : "s"})`);
            },
          },
          {
            label: "⚙️ Settings",
            tooltip: "Open Taxonomy Triage Settings",
            run: () => this.openOwnSettingsTab(),
          },
        ],
      });
    } catch (_) {}
  }

  unregisterFromSuiteRegistry() {
    const reg = this.getSuiteRegistry();
    if (!reg) return;
    try {
      reg.unregisterPlugin("taxonomy-pdf-triage");
    } catch (_) {}
  }

  onCommandCenterChange(cb) {
    if (!this._ccListeners) this._ccListeners = new Set();
    if (typeof cb !== "function") return () => {};
    this._ccListeners.add(cb);
    return () => this._ccListeners.delete(cb);
  }

  notifyCommandCenterChanged(reason = "") {
    this.refreshStatusBarStudySwitcher();
    if (!this._ccListeners) return;
    for (const fn of [...this._ccListeners]) {
      try {
        fn(reason);
      } catch (_) {}
    }
  }

  async activateCommandCenterView(tab = null, opts = null) {
    const ws = this.app?.workspace;
    if (!ws) return null;
    const existing = typeof ws.getLeavesOfType === "function" ? ws.getLeavesOfType(VIEW_TYPE_COMMAND_CENTER) : [];
    let leaf = existing.length ? existing[0] : null;
    if (!leaf) {
      leaf = typeof ws.getLeaf === "function" ? ws.getLeaf("tab") : null;
      if (leaf && typeof leaf.setViewState === "function") {
        await leaf.setViewState({ type: VIEW_TYPE_COMMAND_CENTER, active: true });
      }
    }
    if (leaf && typeof ws.revealLeaf === "function") {
      await ws.revealLeaf(leaf);
    }
    const view = leaf?.view || null;
    if (view && typeof view.selectTab === "function" && (tab || opts)) {
      view.selectTab(tab || view.activeTab || "objectives", opts);
    }
    return view;
  }

  async activateResearchRadarView(targetFile = null) {
    const ws = this.app?.workspace;
    if (!ws) return null;
    const existing = typeof ws.getLeavesOfType === "function" ? ws.getLeavesOfType(VIEW_TYPE_RESEARCH_RADAR) : [];
    let leaf = existing.length ? existing[0] : null;
    if (!leaf) {
      leaf =
        typeof ws.getRightLeaf === "function"
          ? ws.getRightLeaf(false)
          : typeof ws.getLeaf === "function"
          ? ws.getLeaf("split")
          : null;
      if (leaf && typeof leaf.setViewState === "function") {
        await leaf.setViewState({ type: VIEW_TYPE_RESEARCH_RADAR, active: true });
      }
    }
    if (leaf && typeof ws.revealLeaf === "function") {
      await ws.revealLeaf(leaf);
    }
    const view = leaf?.view || null;
    if (targetFile instanceof TFile && view && typeof view.setTargetFile === "function") {
      view.setTargetFile(targetFile);
    }
    return view;
  }

  setupStatusBarStudySwitcher() {
    if (typeof this.addStatusBarItem !== "function") return;
    try {
      const el = this.addStatusBarItem();
      if (!el) return;
      el.addClass?.("mod-clickable");
      el.addClass?.("tpt-status-pill");
      this._statusBarEl = el;
      el.addEventListener?.("click", (ev) => {
        this.openStatusBarStudyMenu(ev);
      });
      this.refreshStatusBarStudySwitcher();
    } catch (_) {}
  }

  getActiveStudySummaryMeta() {
    const profiles = CommandCenterCore.normalizeCommandCenterObjectives(this.settings?.researchProfiles || []).filter(
      (p) => !p.archived
    );
    const activeTax = this.resolveActiveTaxonomy();
    const peers = this.getSuitePalettePeers();
    const driftInfo = CommandCenterCore.computeSuitePaletteDrift(activeTax.slots, peers);
    const objDrift = profiles.filter((p) => CommandCenterCore.isObjectiveDrifted(p)).length;
    const totalDrift = (driftInfo.driftedCount || 0) + objDrift;
    const allPacks = CommandCenterCore.listUnifiedPacks({
      savedPacks: this.settings?.savedPacks || [],
      builtinPacks:
        typeof TriageCore.getBuiltinDisciplinePacks === "function"
          ? TriageCore.getBuiltinDisciplinePacks()
          : TriageCore.BUILTIN_DISCIPLINE_PACKS || [],
    });
    const activePack = allPacks.find((p) => p.id === this.settings?.activeStudyPackId) || null;
    const packName = activePack ? activePack.name : "Custom";
    return {
      packName,
      activePack,
      allPacks,
      objectiveCount: profiles.length,
      totalDrift,
    };
  }

  refreshStatusBarStudySwitcher() {
    const el = this._statusBarEl;
    if (!el) return;
    try {
      const meta = this.getActiveStudySummaryMeta();
      const shortPack = meta.packName.length > 22 ? `${meta.packName.slice(0, 21)}…` : meta.packName;
      const driftTxt = meta.totalDrift === 0 ? "0 Drift" : `${meta.totalDrift} Drift`;
      const label = `🎛️ Study: ${shortPack} · ${meta.objectiveCount} Obj · ${driftTxt}`;
      if (typeof el.setText === "function") el.setText(label);
      else el.textContent = label;
      el.toggleClass?.("is-drifted", meta.totalDrift > 0);
      setObsTip(
        el,
        `Active Study: ${meta.packName} · ${meta.objectiveCount} Objective(s) · ${driftTxt}\nClick to switch Study Pack or open Command Center / Research Radar`
      );
    } catch (_) {}
  }

  openStatusBarStudyMenu(ev) {
    if (typeof Menu !== "function") {
      this.activateCommandCenterView("packs");
      return;
    }
    const meta = this.getActiveStudySummaryMeta();
    const menu = new Menu();
    menu.addItem((item) => {
      item
        .setTitle("🎛️ Open Researcher Suite Command Center")
        .setIcon("sliders-horizontal")
        .onClick(() => this.activateCommandCenterView("objectives"));
    });
    menu.addItem((item) => {
      item
        .setTitle("📡 Open Research Radar (Right Sidebar)")
        .setIcon("radar")
        .onClick(() => this.activateResearchRadarView());
    });
    if (meta.allPacks.length) {
      menu.addSeparator();
      for (const pack of meta.allPacks.slice(0, 12)) {
        const isCur = Boolean(this.settings?.activeStudyPackId && this.settings.activeStudyPackId === pack.id);
        menu.addItem((item) => {
          item
            .setTitle(`${isCur ? "✓ " : ""}${pack.icon || "📦"} ${pack.name}`)
            .onClick(async () => {
              await this.installStudyPack(pack, "full");
              new Notice(`📦 Armed Study Pack “${pack.name}” (previous workspace snapshotted).`);
            });
        });
      }
    }
    if (ev && typeof menu.showAtMouseEvent === "function") {
      menu.showAtMouseEvent(ev);
    } else if (typeof menu.showAtPosition === "function") {
      menu.showAtPosition({ x: (ev && ev.clientX) || 120, y: (ev && ev.clientY) || 120 });
    } else {
      this.activateCommandCenterView("packs");
    }
  }

  isNoteTriagedFast(file) {
    if (!(file instanceof TFile)) return false;
    const ext = String(file.extension || "").toLowerCase();
    if (ext !== "md" || /\.excalidraw\.md$/i.test(file.path)) return false;
    const fm = this.app?.metadataCache?.getFileCache?.(file)?.frontmatter || null;
    if (
      fm &&
      (fm.tpt_reading_tier ||
        fm.tpt_verified_count !== undefined ||
        fm.tpt_lens_alignment ||
        fm.tpt_schema === "tpt-batch-report-v1")
    ) {
      return true;
    }
    if (/AI Taxonomy Summary$/i.test(file.basename || "")) return true;
    const cached = Array.isArray(this._lastCorpusSaturationItems) ? this._lastCorpusSaturationItems : [];
    return cached.some((it) => it && it.path === file.path);
  }

  async computeRadarSnapshotForFile(file, { force = false } = {}) {
    if (!(file instanceof TFile)) return CommandCenterCore.computePaperRadarSnapshot(null);
    if (!this._radarDocCache) this._radarDocCache = new Map();

    const taxonomy = this.resolveActiveTaxonomy();
    const paletteSig = (taxonomy?.slots || [])
      .map((s) => `${s.num}:${String(s.hex || "").toUpperCase()}`)
      .join(",");

    let workingFile = file;
    let ext = String(workingFile.extension || "").toLowerCase();
    let targetMd = ext === "md" && !/\.excalidraw\.md$/i.test(workingFile.path) ? workingFile : null;
    let sourcePdfPath = ext === "pdf" ? workingFile.path : "";
    let visualBookPath = /\.excalidraw\.md$/i.test(workingFile.path) ? workingFile.path : "";

    // If an Excalidraw Visual Book is active, resolve back to its source paper note or PDF
    if (/\.excalidraw\.md$/i.test(workingFile.path)) {
      try {
        const vbFm = this.app?.metadataCache?.getFileCache?.(workingFile)?.frontmatter || {};
        const srcNoteRaw = String(vbFm.tpt_source_note || vbFm["source-note"] || "").replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
        const srcPdfRaw = String(vbFm["source-pdf"] || vbFm.tpt_source_pdf || "").replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
        if (srcNoteRaw) {
          const direct = this.app?.vault?.getAbstractFileByPath?.(srcNoteRaw);
          if (direct instanceof TFile) targetMd = direct;
          else if (typeof this.app?.metadataCache?.getFirstLinkpathDest === "function") {
            const dest = this.app.metadataCache.getFirstLinkpathDest(srcNoteRaw, workingFile.path);
            if (dest instanceof TFile && String(dest.extension || "").toLowerCase() === "md") targetMd = dest;
          }
        }
        if (srcPdfRaw) {
          sourcePdfPath = srcPdfRaw;
          if (!targetMd) {
            const pdfFile = this.app?.vault?.getAbstractFileByPath?.(srcPdfRaw);
            if (pdfFile instanceof TFile && String(pdfFile.extension || "").toLowerCase() === "pdf") {
              workingFile = pdfFile;
              ext = "pdf";
            }
          }
        }
      } catch (_) {}
    }

    // For a PDF, try locating its companion AI Taxonomy Summary note & Visual Book cleanly
    if (ext === "pdf" && !targetMd) {
      try {
        const pdfState = this.detectPdfTriageState(workingFile);
        if (pdfState?.summaryFile instanceof TFile) targetMd = pdfState.summaryFile;
        if (!visualBookPath && pdfState?.visualBookFile instanceof TFile) {
          visualBookPath = pdfState.visualBookFile.path;
        }
        if (!targetMd && Array.isArray(this._lastCorpusSaturationItems)) {
          const hit = this._lastCorpusSaturationItems.find(
            (it) => it && it.sourcePdfPath && (it.sourcePdfPath === workingFile.path || it.sourcePdfPath === workingFile.name)
          );
          if (hit && hit.path) {
            const f = this.app?.vault?.getAbstractFileByPath?.(hit.path);
            if (f instanceof TFile) targetMd = f;
          }
        }
      } catch (_) {}
    }

    const inspectFile = targetMd || workingFile;
    const mtime = Number(inspectFile?.stat?.mtime || 0);
    const cacheKey = `${inspectFile.path}|${mtime}|${paletteSig}`;
    let parsedDoc = !force ? this._radarDocCache.get(cacheKey) : null;

    if (!parsedDoc) {
      const fm = this.app?.metadataCache?.getFileCache?.(inspectFile)?.frontmatter || {};
      const cacheTags = (this.app?.metadataCache?.getFileCache?.(inspectFile)?.tags || []).map((t) =>
        String(t.tag || "").replace(/^#/, "")
      );
      const fmTags = Array.isArray(fm.tags)
        ? fm.tags.map((t) => String(t || "").replace(/^#/, ""))
        : typeof fm.tags === "string"
        ? fm.tags.split(/[,\s]+/).map((t) => t.replace(/^#/, "")).filter(Boolean)
        : [];
      const tags = [...new Set([...fmTags, ...cacheTags])];

      let citekey = String(fm.citekey || fm.citationKey || fm["citation-key"] || "").replace(/^@+/, "").trim();
      if (!citekey && /^@[A-Za-z0-9_:-]+/.test(inspectFile.basename || "")) {
        citekey = inspectFile.basename.replace(/^@+/, "").split(/\s+/)[0];
      }
      const title = String(fm.title || inspectFile.basename || file.basename || "Untitled").trim();
      if (!sourcePdfPath && typeof fm["source-pdf"] === "string") {
        sourcePdfPath = fm["source-pdf"].replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
      }
      if (!visualBookPath && typeof fm.tpt_visual_book === "string") {
        visualBookPath = fm.tpt_visual_book.replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
      }

      const rawAuthors = fm.authors || fm.author || fm.creators || fm.creator;
      const authors = Array.isArray(rawAuthors)
        ? rawAuthors.map((a) => String(a || "").trim()).filter(Boolean)
        : typeof rawAuthors === "string" && rawAuthors.trim()
        ? rawAuthors.split(/;|(?:\s+and\s+)|&/i).map((a) => a.trim()).filter(Boolean)
        : [];
      const year = String(fm.year || fm.publication_year || fm.published || fm.date || "").trim();
      const publication = String(fm.publication || fm.journal || fm.venue || "").trim();
      const doi = String(fm.doi || "").trim();
      const thesis = String(fm.tpt_thesis || "").trim();
      const methods = String(fm.tpt_methods || "").trim();
      const openGaps = String(fm.tpt_open_gaps || "").trim();
      let abstractText = String(fm.abstract || "").trim();
      let auditHealth = String(fm.tpt_audit_health || "").trim();

      let slotCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
      let highlights = [];
      let runHistory = [];
      let contentExcerpt = "";
      let hasSummaryMarkers = false;
      let hasAiMarkers = false;
      let triageOrigin = "none";
      const zotKey = String(fm.zotero_key || fm["zotero-key"] || "").trim();
      const zoteroGroupID = fm.zotero_group_id || fm["zotero-group-id"] || null;
      let zoteroUri = String(fm.zotero_uri || fm["zotero-uri"] || "").trim();
      if (!zoteroUri && zotKey && typeof CommandCenterCore.buildZoteroItemUri === "function") {
        const prefix = zoteroGroupID != null && String(zoteroGroupID).trim() !== "" ? `groups/${zoteroGroupID}` : "library";
        zoteroUri = CommandCenterCore.buildZoteroItemUri(prefix, zotKey, { action: "select" });
      }

      if (targetMd instanceof TFile) {
        try {
          const content = await this.app.vault.cachedRead(targetMd);
          contentExcerpt = content.slice(0, 6000);

          if (!abstractText) {
            const absM = /^##\s+Abstract\s*\n+((?:>?\s*[^\n#][^\n]*\n?){1,10})/im.exec(content);
            if (absM) {
              abstractText = absM[1].replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim().slice(0, 1800);
            }
          }
          if (!auditHealth) {
            const audM = /self-audit[:\s]+(healthy|passed|clean|warn|warning|needs review)/i.exec(content);
            if (audM) auditHealth = audM[1];
          }
          // Only fall back to body-text Zotero/ZotFlow links when frontmatter lacks zotero-uri & zotero-key.
          // Never infer zoteroGroupID from body prose (a Personal Library note may cite a Group Library paper).
          if (!zoteroUri && !zotKey) {
            const zUriM = /(zotero:\/\/(?:select|open-pdf)\/(?:library|groups\/[0-9]+)\/items\/[A-Z0-9]{8}[^\s)\]"']*)/i.exec(content);
            if (zUriM) zoteroUri = zUriM[1];
            else {
              const zfAttM = /(obsidian:\/\/zotflow\?type=open-attachment[^\s)\]"']+)/i.exec(content);
              if (zfAttM) zoteroUri = zfAttM[1];
            }
          }
          if (!visualBookPath) {
            const vbWikiM = /\[\[([^\]]*Visual Book[^\]]*\.excalidraw(?:\.md)?)(?:\|[^\]]*)?\]\]/i.exec(content);
            if (vbWikiM) {
              visualBookPath = vbWikiM[1].trim();
            } else if (typeof this.resolveVisualBookPath === "function") {
              const candidateVb = this.resolveVisualBookPath({ title: inspectFile.basename, citekey });
              if (candidateVb?.fullPath) {
                const vbFile = this.app?.vault?.getAbstractFileByPath?.(candidateVb.fullPath);
                if (vbFile instanceof TFile) visualBookPath = vbFile.path;
                else {
                  const vbPdfPath = candidateVb.fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
                  const vbPdf = this.app?.vault?.getAbstractFileByPath?.(vbPdfPath);
                  if (vbPdf instanceof TFile) visualBookPath = vbPdf.path;
                }
              }
            }
          }

          const signals =
            typeof CommandCenterCore.extractRadarDocumentSignals === "function"
              ? CommandCenterCore.extractRadarDocumentSignals(content, taxonomy)
              : null;
          if (signals) {
            slotCounts = signals.slotCounts;
            highlights = signals.highlights;
            hasSummaryMarkers = signals.hasSummaryMarkers;
            hasAiMarkers = signals.hasAiMarkers;
            triageOrigin = signals.triageOrigin;
          }

          if (typeof CommandCenterCore.parseRunLedgerBlock === "function") {
            const parsedLedger = CommandCenterCore.parseRunLedgerBlock(content);
            if (Array.isArray(parsedLedger)) {
              runHistory = parsedLedger;
            } else if (parsedLedger && Array.isArray(parsedLedger.runs)) {
              runHistory = parsedLedger.runs;
            }
          }
        } catch (_) {}
      }

      const fmLenses = Array.isArray(fm.tpt_lens_alignment)
        ? fm.tpt_lens_alignment.map((x) => String(x || "").trim()).filter(Boolean)
        : typeof fm.tpt_lens_alignment === "string"
        ? fm.tpt_lens_alignment.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)
        : [];
      const readingTier = String(fm.tpt_reading_tier || "").trim();
      const slotSum = Object.values(slotCounts).reduce((a, b) => a + b, 0);
      const verifiedCount = Number(fm.tpt_verified_count || 0) || Math.max(slotSum, highlights.length);

      parsedDoc = {
        id: inspectFile.path,
        key: citekey || zotKey || inspectFile.path,
        itemKey: zotKey,
        zoteroItemKey: zotKey,
        zoteroGroupID,
        zoteroUri,
        path: inspectFile.path,
        title,
        citekey,
        authors,
        year,
        publication,
        doi,
        abstract: abstractText,
        thesis,
        methods,
        openGaps,
        auditHealth,
        fileKind: ext === "pdf" ? "pdf" : "markdown",
        readingTier,
        verifiedCount,
        slotCounts,
        highlights,
        lenses: fmLenses,
        tags,
        text: contentExcerpt,
        runHistory,
        hasAiMarkers,
        triageOrigin,
        isTriaged: Boolean(
          readingTier ||
            verifiedCount > 0 ||
            slotSum > 0 ||
            runHistory.length > 0 ||
            hasSummaryMarkers
        ),
        visualBookPath,
        sourcePdfPath,
      };
      this._radarDocCache.set(cacheKey, parsedDoc);
      if (this._radarDocCache.size > 24) {
        const firstKey = this._radarDocCache.keys().next().value;
        this._radarDocCache.delete(firstKey);
      }
    }

    // Priority 1: Live Constellation edges from window.__researcherSuiteRegistry
    let constellationEdges = [];
    try {
      const reg = this.getSuiteRegistry();
      if (reg && typeof reg.getEgoNeighbors === "function") {
        const res = reg.getEgoNeighbors({
          path: parsedDoc.path,
          citekey: parsedDoc.citekey,
          itemKey: parsedDoc.itemKey,
          title: parsedDoc.title,
        });
        if (Array.isArray(res)) constellationEdges = res;
      }
    } catch (_) {}

    const activeObjectives = CommandCenterCore.normalizeCommandCenterObjectives(
      this.settings?.researchProfiles || []
    );
    const corpusItems = Array.isArray(this._lastCorpusSaturationItems) ? this._lastCorpusSaturationItems : [];
    const notebookLMLedger =
      typeof this.getActiveNotebookLMLedger === "function" ? this.getActiveNotebookLMLedger() : null;

    return CommandCenterCore.computePaperRadarSnapshot(parsedDoc, {
      corpusItems,
      constellationEdges,
      activeObjectives,
      taxonomy,
      runHistory: parsedDoc.runHistory,
      maxNeighbors: 5,
      notebookLMLedger,
    });
  }

  async openPaperInConstellation(snapOrNeighbor, file = null) {
    const query = {
      path: String((snapOrNeighbor && snapOrNeighbor.path) || (file && file.path) || "").trim(),
      citekey: String((snapOrNeighbor && snapOrNeighbor.citekey) || "").trim(),
      itemKey: String((snapOrNeighbor && (snapOrNeighbor.itemKey || snapOrNeighbor.zoteroItemKey)) || "").trim(),
      title: String((snapOrNeighbor && snapOrNeighbor.title) || (file && file.basename) || "").trim(),
    };
    const reg = this.getSuiteRegistry();
    if (reg && typeof reg.focusPaper === "function") {
      try {
        const ok = await reg.focusPaper(query);
        if (ok) return true;
      } catch (_) {}
    }
    const con = this.app?.plugins?.plugins?.["taxonomy-constellation"];
    if (con && typeof con.focusPaper === "function") {
      return Boolean(await con.focusPaper(query));
    }
    return this.openAssetInConstellation({ path: query.path });
  }

  async openRadarNeighbor(nb) {
    if (!nb || typeof nb !== "object") return false;
    let file = null;
    if (nb.path) {
      const f = this.app?.vault?.getAbstractFileByPath?.(nb.path);
      if (f instanceof TFile) file = f;
    }
    if (!file && nb.citekey) {
      const map = this.buildVaultCitekeyMap();
      const hitPath = map[String(nb.citekey).replace(/^@+/, "")] || "";
      if (hitPath) {
        const f = this.app?.vault?.getAbstractFileByPath?.(hitPath);
        if (f instanceof TFile) file = f;
      }
    }
    if (!file && nb.title) {
      const norm = String(nb.title).toLowerCase().trim();
      const allMd = this.app?.vault?.getMarkdownFiles?.() || [];
      file = allMd.find((f) => f && f.basename.toLowerCase() === norm) || null;
    }
    if (file instanceof TFile) {
      const ws = this.app?.workspace;
      if (ws && typeof ws.getLeaf === "function") {
        const leaf = ws.getLeaf("tab");
        if (leaf && typeof leaf.openFile === "function") {
          await leaf.openFile(file);
          return true;
        }
      }
    }
    if (nb.zoteroUri && typeof window !== "undefined" && typeof window.open === "function") {
      window.open(nb.zoteroUri, "_blank");
      return true;
    }
    if (nb.itemKey && typeof window !== "undefined" && typeof window.open === "function") {
      const prefix = nb.zoteroGroupID != null && String(nb.zoteroGroupID).trim() !== "" ? `groups/${nb.zoteroGroupID}` : "library";
      const uri =
        typeof CommandCenterCore.buildZoteroItemUri === "function"
          ? CommandCenterCore.buildZoteroItemUri(prefix, nb.itemKey, { action: "select" })
          : `zotero://select/${prefix}/items/${nb.itemKey}`;
      if (uri) {
        window.open(uri, "_blank");
        return true;
      }
    }
    new Notice(`Could not locate vault note for ${nb.label || nb.title || "neighbor"}.`);
    return false;
  }

  async jumpToRadarQuote(file, quoteObj) {
    if (!quoteObj) return false;
    const linkUrl = String(quoteObj.linkUrl || "").trim();
    if (/^(?:zotero|obsidian):\/\//i.test(linkUrl) && typeof window !== "undefined" && typeof window.open === "function") {
      window.open(linkUrl, "_blank");
      return true;
    }
    if (/^\[\[[^\]]+\]\]$/.test(linkUrl) && typeof this.app?.workspace?.openLinkText === "function") {
      const inner = linkUrl.slice(2, -2);
      await this.app.workspace.openLinkText(inner, file instanceof TFile ? file.path : "", true);
      return true;
    }
    if (!(file instanceof TFile) || String(file.extension || "").toLowerCase() !== "md") {
      new Notice("No source Markdown note available for this quote.");
      return false;
    }
    const ws = this.app?.workspace;
    let leaf = null;
    if (ws && typeof ws.getLeaf === "function") {
      leaf = ws.getLeaf(false) || ws.getLeaf("tab");
      if (leaf && typeof leaf.openFile === "function") {
        await leaf.openFile(file);
      }
    }
    const needle = String(quoteObj.text || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 28);
    if (needle && this.app?.vault?.cachedRead) {
      try {
        const content = await this.app.vault.cachedRead(file);
        const lines = content.split(/\r?\n/);
        const lineIdx = lines.findIndex((ln) => ln.replace(/\s+/g, " ").toLowerCase().includes(needle));
        const editor = leaf?.view?.editor || null;
        if (lineIdx >= 0 && editor && typeof editor.setCursor === "function") {
          editor.setCursor({ line: lineIdx, ch: 0 });
          if (typeof editor.scrollIntoView === "function") {
            editor.scrollIntoView({ from: { line: lineIdx, ch: 0 }, to: { line: lineIdx, ch: 0 } }, true);
          }
          return true;
        }
      } catch (_) {}
    }
    return true;
  }

  async openRadarSourcePdfOrZotero(snap, activeFile = null) {
    const pdfPath = String((snap && snap.sourcePdfPath) || "").trim();
    if (pdfPath) {
      let pdfFile = this.app?.vault?.getAbstractFileByPath?.(pdfPath);
      if (!(pdfFile instanceof TFile) && typeof this.app?.metadataCache?.getFirstLinkpathDest === "function") {
        pdfFile = this.app.metadataCache.getFirstLinkpathDest(pdfPath, activeFile instanceof TFile ? activeFile.path : "");
      }
      if (pdfFile instanceof TFile) {
        const ws = this.app?.workspace;
        if (ws && typeof ws.getLeaf === "function") {
          const leaf = ws.getLeaf("tab");
          if (leaf && typeof leaf.openFile === "function") {
            await leaf.openFile(pdfFile);
            return true;
          }
        }
      }
    }
    const zUri = String((snap && snap.zoteroUri) || "").trim();
    if (zUri && typeof window !== "undefined" && typeof window.open === "function") {
      window.open(zUri, "_blank");
      return true;
    }
    new Notice("No linked Source PDF or Zotero item URI found for this paper.");
    return false;
  }

  async compileFolderNotebookLMPacket(folder) {
    if (!(folder instanceof TFolder)) return null;
    await this.scanVaultCorpusForSaturation();
    const scopeKey = `folder:${folder.path}`;
    const scope = await this.collectNotebookLMScopeItems(scopeKey);
    if (!scope.items || !scope.items.length) {
      new Notice(`No triaged notes found in “${folder.path}” yet. Opening NotebookLM Studio…`);
      await this.activateCommandCenterView("notebooklm", { notebooklmScopeKey: "all" });
      return null;
    }
    const ledger = this.getActiveNotebookLMLedger();
    const compiled = CommandCenterCore.compileNotebookLMStudioPacket(scope.items, this.resolveActiveTaxonomy(), {
      scopeName: folder.name || folder.path,
      ledger,
      mode: "full",
      dateISO: new Date().toISOString().slice(0, 10),
    });
    const saved = await this.saveNotebookLMPacketToVault(compiled);
    new Notice(`📓 Compiled NotebookLM Packet (${scope.items.length} notes): ${saved.path}`);
    await this.activateCommandCenterView("notebooklm", { notebooklmScopeKey: scopeKey });
    return saved;
  }

  async launchTargetedBatchForObjective(prof = null, { folderPath = "" } = {}) {
    const cleanFolder = String(folderPath || (prof && prof.linkedFolder) || "")
      .replace(/\\/g, "/")
      .replace(/^\/+|\/+$/g, "")
      .trim();

    let resolvedFolder = null;
    if (cleanFolder) {
      const af = this.app?.vault?.getAbstractFileByPath?.(cleanFolder);
      if (af instanceof TFolder) resolvedFolder = af;
    }
    // Infer linked folder from attached framework sources if no explicit folder given
    if (!resolvedFolder && prof && Array.isArray(prof.sources)) {
      for (const s of prof.sources) {
        if (!s || !s.key) continue;
        const p = String(s.key).replace(/\\/g, "/");
        if (p.includes("/")) {
          const dir = p.slice(0, p.lastIndexOf("/"));
          const af = this.app?.vault?.getAbstractFileByPath?.(dir);
          if (af instanceof TFolder) {
            resolvedFolder = af;
            break;
          }
        }
      }
    }

    let targets = [];
    let scopeDesc = "Vault";
    let modeHint = "highlights+summary";

    if (resolvedFolder instanceof TFolder) {
      scopeDesc = resolvedFolder.name || resolvedFolder.path;
      const pdfs = this.collectPdfsInFolder(resolvedFolder);
      if (pdfs.length) {
        targets = pdfs;
      } else {
        const mds = this.collectMarkdownInFolder(resolvedFolder);
        if (mds.length) {
          targets = mds;
          modeHint = "inline-only";
        }
      }
    }

    if (!targets.length) {
      targets = this.collectAllVaultPdfs();
      scopeDesc = "Vault PDFs";
    }
    if (!targets.length) {
      new Notice("No PDF or Markdown files found to queue for this Objective.");
      return null;
    }

    const objLabel = prof ? `🎯 ${prof.name}` : "🧠 Targeted Batch";
    const title = `${objLabel} — ${scopeDesc} (${targets.length} file${targets.length === 1 ? "" : "s"})`;
    return this.openBatchTriageModal(targets, title, {
      modeHint,
      preArmedProfileIds: prof && prof.id ? [prof.id] : null,
    });
  }

  getCurrentBatchDefaults() {
    return CommandCenterCore.normalizeBatchDefaults({
      enabledSlots: this.settings.enabledSlots,
      layout: this.settings.visualBookLayout,
      theme: this.settings.visualBookTheme,
      outputs: {
        visualBook: this.settings.visualBookEnabledInPreview !== false,
        visualBookPdf: Boolean(this.settings.visualBookAlsoExportPdf),
        advisorBriefHtml: Boolean(this.settings.exportAdvisorBriefHtml),
        defenseQADeck: Boolean(this.settings.exportDefenseQADeck),
        refiQdaBridge: Boolean(this.settings.exportRefiQdaBridge),
        literatureMatrix: this.settings.exportLiteratureMatrix !== false,
      },
    });
  }

  getCommandCenterWorkspaceState() {
    const tax = this.resolveActiveTaxonomy();
    return {
      palette: CommandCenterCore.normalizePaletteSlots(tax.slots),
      objectives: CommandCenterCore.normalizeCommandCenterObjectives(this.settings.researchProfiles || []),
      batchDefaults: this.getCurrentBatchDefaults(),
      activeStudyPackId: String(this.settings.activeStudyPackId || ""),
    };
  }

  async applyPaletteLocally(slots) {
    const norm = CommandCenterCore.normalizePaletteSlots(slots);
    this.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((def) => {
      const inc = norm.find((s) => String(s.num) === def.num);
      if (!inc) return Object.assign({}, def);
      return Object.assign({}, def, {
        hex: inc.hex,
        name: inc.name || def.name,
        label: inc.label || "",
        emoji: TriageCore.nearestEmoji(inc.hex),
      });
    });
    this.settings.paletteSource = "own";
    this.settings.enabledSlots = norm.filter((s) => s.enabled !== false).map((s) => String(s.num));
    await this.saveSettings();
    this.syncBodyCssVars();
  }

  async applyCommandCenterWorkspaceState(nextState, { syncSuite = false, reason = "" } = {}) {
    if (!nextState || typeof nextState !== "object") return;
    if (Array.isArray(nextState.palette) && nextState.palette.length) {
      await this.applyPaletteLocally(nextState.palette);
    }
    if (Array.isArray(nextState.objectives)) {
      this.settings.researchProfiles = CommandCenterCore.normalizeCommandCenterObjectives(nextState.objectives);
      const firstActive = this.settings.researchProfiles.find((p) => !p.archived);
      if (!this.settings.researchProfiles.some((p) => p.id === this.settings.activeResearchProfileId)) {
        this.settings.activeResearchProfileId = firstActive ? firstActive.id : "";
      }
    }
    if (nextState.batchDefaults && typeof nextState.batchDefaults === "object") {
      const bd = CommandCenterCore.normalizeBatchDefaults(nextState.batchDefaults);
      this.settings.enabledSlots = bd.enabledSlots.slice();
      this.settings.visualBookLayout = bd.layout;
      this.settings.visualBookTheme = bd.theme;
      if (bd.outputs) {
        this.settings.visualBookEnabledInPreview = bd.outputs.visualBook !== false;
        this.settings.visualBookAlsoExportPdf = Boolean(bd.outputs.visualBookPdf);
        this.settings.exportAdvisorBriefHtml = Boolean(bd.outputs.advisorBriefHtml);
        this.settings.exportDefenseQADeck = Boolean(bd.outputs.defenseQADeck);
        this.settings.exportRefiQdaBridge = Boolean(bd.outputs.refiQdaBridge);
        this.settings.exportLiteratureMatrix = bd.outputs.literatureMatrix !== false;
      }
    }
    if (nextState.activeStudyPackId !== undefined) {
      this.settings.activeStudyPackId = String(nextState.activeStudyPackId || "");
    }
    await this.saveSettings();
    this.syncBodyCssVars();
    if (syncSuite) {
      await this.broadcastPaletteToSuite(this.resolveActiveTaxonomy().slots);
    }
    this.notifyCommandCenterChanged(reason || "workspace-state-applied");
  }

  async saveCurrentAsStudyPack({ name, description = "", version = "1.0", id = "" } = {}) {
    const ws = this.getCommandCenterWorkspaceState();
    const pack = CommandCenterCore.createStudyPackFromWorkspace({
      id,
      name,
      description,
      version,
      palette: ws.palette,
      objectives: ws.objectives,
      batchDefaults: ws.batchDefaults,
    });
    this.settings.savedPacks = CommandCenterCore.upsertSavedPack(this.settings.savedPacks, pack);
    this.settings.activeStudyPackId = pack.id;
    await this.saveSettings();
    this.notifyCommandCenterChanged("study-pack-saved");
    return pack;
  }

  async installStudyPack(pack, scope = "full") {
    const curState = this.getCommandCenterWorkspaceState();
    const res = CommandCenterCore.installStudyPackWithSnapshot(curState, pack, {
      scope,
      snapshots: this.settings.workspaceSnapshots || [],
    });
    this.settings.workspaceSnapshots = res.snapshots;
    await this.applyCommandCenterWorkspaceState(res.state, {
      syncSuite: scope === "full" || scope === "palette",
      reason: `install-pack:${scope}`,
    });
    return res;
  }

  async deactivateStudyPack(pack, scope = "full") {
    const curState = this.getCommandCenterWorkspaceState();
    const res = CommandCenterCore.deactivateStudyPackWithSnapshot(curState, pack, {
      scope,
      snapshots: this.settings.workspaceSnapshots || [],
    });
    this.settings.workspaceSnapshots = res.snapshots;
    await this.applyCommandCenterWorkspaceState(res.state, {
      syncSuite: scope === "full" || scope === "palette",
      reason: `deactivate-pack:${scope}`,
    });
    return res;
  }

  isConstellationInstalled() {
    const plugins = this.app?.plugins?.plugins || {};
    return Boolean(plugins["taxonomy-constellation"]);
  }

  openConstellationWorkspace() {
    const plugins = this.app?.plugins?.plugins || {};
    const con = plugins["taxonomy-constellation"];
    if (!con) {
      new Notice("Install Taxonomy Constellation to open the Cross-Corpus Epistemic Canvas.");
      return false;
    }
    if (typeof con.activateConstellationView === "function") {
      con.activateConstellationView();
      return true;
    }
    if (typeof con.openConstellation === "function") {
      con.openConstellation();
      return true;
    }
    const cmds = this.app?.commands;
    if (cmds && typeof cmds.executeCommandById === "function") {
      cmds.executeCommandById("taxonomy-constellation:open-constellation");
      return true;
    }
    return false;
  }

  async restoreWorkspaceSnapshotById(snapshotId = "", { saveSafetySnapshot = true } = {}) {
    const existing = this.settings.workspaceSnapshots || [];
    let res;
    if (saveSafetySnapshot) {
      res = CommandCenterCore.restoreWorkspaceSnapshotWithSafety(
        this.getCommandCenterWorkspaceState(),
        existing,
        snapshotId
      );
      this.settings.workspaceSnapshots = res.snapshots;
    } else {
      res = CommandCenterCore.restoreWorkspaceSnapshot(existing, snapshotId);
    }
    await this.applyCommandCenterWorkspaceState(res, {
      syncSuite: true,
      reason: "restore-snapshot",
    });
    return res;
  }

  async saveManualWorkspaceSnapshot(label = "") {
    const cleanLabel = String(label || "").trim();
    const res = CommandCenterCore.pushWorkspaceSnapshot(
      this.settings.workspaceSnapshots || [],
      this.getCommandCenterWorkspaceState(),
      { reason: "manual checkpoint", label: cleanLabel || "" }
    );
    this.settings.workspaceSnapshots = res.snapshots;
    await this.saveSettings();
    this.notifyCommandCenterChanged("snapshot-saved");
    return res;
  }

  async deleteWorkspaceSnapshotById(snapshotId = "") {
    const res = CommandCenterCore.deleteWorkspaceSnapshot(
      this.settings.workspaceSnapshots || [],
      snapshotId
    );
    this.settings.workspaceSnapshots = res.snapshots;
    await this.saveSettings();
    this.notifyCommandCenterChanged("snapshot-deleted");
    return res;
  }

  async discoverVaultMethodologyPacks() {
    const files = this.app?.vault?.getMarkdownFiles ? this.app.vault.getMarkdownFiles() : [];
    const objFolder = normalizePath(String(this.settings.objectivesFolder || "_Research_Objectives").trim());
    const found = [];
    for (const f of files) {
      if (!f || !f.path || f.path.endsWith(".excalidraw.md")) continue;
      const inFolder = objFolder && (f.path === objFolder || f.path.startsWith(`${objFolder}/`));
      const fm = this.app.metadataCache?.getFileCache?.(f)?.frontmatter;
      const isPackFm = fm && (fm.tpt_schema === "tpt-methodology-pack-v1" || fm.tpt_schema === "tpt-study-pack-v1");
      if (!inFolder && !isPackFm) continue;
      if (!isPackFm && !/pack|methodology/i.test(f.basename || "")) continue;
      try {
        const txt = await this.app.vault.cachedRead(f);
        const parsed = CommandCenterCore.parseColleagueImportPayload(txt, { triageCore: TriageCore });
        if (parsed && (parsed.palette || (parsed.objectives && parsed.objectives.length))) {
          found.push(
            CommandCenterCore.normalizeStudyPack(
              {
                id: fm?.study_pack_id || `vault_${CommandCenterCore.fnv1aHash(f.path)}`,
                name: parsed.title || f.basename,
                version: String(fm?.version || "1.0"),
                palette: parsed.palette || this.resolveActiveTaxonomy().slots,
                objectives: parsed.objectives || [],
                batchDefaults: parsed.batchDefaults || {},
                sourcePath: f.path,
              },
              { builtIn: false, origin: "vault" }
            )
          );
        }
      } catch (_) {}
    }
    return found;
  }

  async scanVaultCorpusForSaturation() {
    const files = this.app?.vault?.getMarkdownFiles ? this.app.vault.getMarkdownFiles() : [];
    const rptFolder = normalizePath(String(this.settings.triageReportsFolder || "_Triage_Reports").trim());
    const items = [];
    let totalPassages = 0;
    let tier1Count = 0;
    let tier2Count = 0;
    let tier3Count = 0;

    const activeTax = typeof this.resolveActiveTaxonomy === "function" ? this.resolveActiveTaxonomy() : null;
    for (const f of files) {
      if (!f || !f.path || f.path.endsWith(".excalidraw.md")) continue;
      if (/(?:^|\/)_archive\//i.test(f.path)) continue;
      const cache = this.app.metadataCache?.getFileCache?.(f) || null;
      const fm = cache?.frontmatter || null;
      const hasPaperFm = Boolean(fm && (fm["zotero-key"] || fm.zotero_key || fm.citekey || fm.citationKey || fm["citation-key"]));
      const isTriagedNote = Boolean(
        (fm && (fm.tpt_reading_tier || fm.tpt_lens_alignment || fm.tpt_schema === "tpt-batch-report-v1")) ||
          (rptFolder && f.path.startsWith(`${rptFolder}/`) && /^(?:batch\s+)?triage\s+report/i.test(f.basename || "")) ||
          /AI Taxonomy Summary$/i.test(f.basename || "") ||
          hasPaperFm
      );
      if (!isTriagedNote) continue;
      if (items.length >= 250) break;
      try {
        const txt = await this.app.vault.cachedRead(f);
        const isActuallyAnnotated = Boolean(
          (fm && (fm.tpt_reading_tier || fm.tpt_lens_alignment || fm.tpt_schema === "tpt-batch-report-v1")) ||
            (rptFolder && f.path.startsWith(`${rptFolder}/`) && /^(?:batch\s+)?triage\s+report/i.test(f.basename || "")) ||
            /AI Taxonomy Summary$/i.test(f.basename || "") ||
            /\[!zotflow-highlight-|\[!tnt-[1-9]|data-tnt-ai=|data-tnt-slot=|<mark\b[^>]*\bhl-|<span\b[^>]*\bstyle=["'][^"']*(?:background-color|(?<![a-z-])color\s*:)|<u\b[^>]*\bstyle=["'][^"']*text-decoration-color\s*:/i.test(txt)
        );
        if (!isActuallyAnnotated) continue;

        const quotes = [];
        const qRe = /^>\s*-\s*[“"]([^”"\n]{15,320})[”"]/gm;
        let m;
        while ((m = qRe.exec(txt)) !== null && quotes.length < 40) {
          quotes.push(m[1]);
        }

        // Count per-slot coding passages via unified Radar extractor (supports [!tnt-], ZotFlow, inline marks)
        const signals =
          typeof CommandCenterCore.extractRadarDocumentSignals === "function"
            ? CommandCenterCore.extractRadarDocumentSignals(txt, activeTax)
            : null;
        const slotCounts = signals
          ? signals.slotCounts
          : { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
        const highlights = signals ? signals.highlights : [];
        const slot2Quotes = [];
        const slot7Quotes = [];
        for (const h of highlights) {
          if (h.slot === "2" && slot2Quotes.length < 8) slot2Quotes.push({ page: h.pageLabel || "", quote: h.text });
          if (h.slot === "7" && slot7Quotes.length < 8) slot7Quotes.push({ page: h.pageLabel || "", quote: h.text });
        }

        const readingTier = String((fm && fm.tpt_reading_tier) || "");
        if (/tier\s*1|full\s*read/i.test(readingTier)) tier1Count++;
        else if (/tier\s*2|selective|targeted/i.test(readingTier)) tier2Count++;
        else if (/tier\s*3|reference|skim|parked/i.test(readingTier)) tier3Count++;

        const fileTags = [];
        if (Array.isArray(cache?.tags)) {
          for (const t of cache.tags) {
            if (t && t.tag) fileTags.push(String(t.tag));
          }
        }
        if (fm && fm.tags) {
          if (Array.isArray(fm.tags)) fileTags.push(...fm.tags.map(String));
          else if (typeof fm.tags === "string") fileTags.push(...fm.tags.split(/[\s,]+/));
        }

        const slotTotal = Object.values(slotCounts).reduce((a, b) => a + b, 0);
        const effPassages = Math.max(quotes.length, slotTotal);
        totalPassages += effPassages;

        const mtime = Number(f.stat?.mtime || 0);
        const fmDate = String((fm && (fm.date || fm.updated || fm.created)) || "");
        const dateMatch = /(20\d{2}-\d{2}-\d{2})/.exec(fmDate) || /(20\d{2}-\d{2}-\d{2})/.exec(f.basename || "");
        const dateISO = dateMatch ? dateMatch[1] : mtime > 0 ? new Date(mtime).toISOString().slice(0, 10) : "";

        let auditHealth = String((fm && fm.tpt_audit_health) || "").trim();
        if (!auditHealth) {
          const auditM = /self-audit[:\s]+(healthy|passed|clean|warn|warning|needs review)/i.exec(txt);
          if (auditM) auditHealth = auditM[1];
        }

        const rawCitekey = String(
          (fm && (fm.citekey || fm.citationKey || fm["citation-key"])) ||
            (/^@[A-Za-z0-9_:-]+$/.test(f.basename || "") ? f.basename.slice(1) : "")
        )
          .replace(/^@+/, "")
          .trim();
        const rawYear = String((fm && (fm.year || fm.publication_year || fm.published || fm.date)) || "");
        const yrM = /\b(1[89]\d{2}|20\d{2})\b/.exec(rawYear) || /\b(1[89]\d{2}|20\d{2})\b/.exec(rawCitekey);
        const pubYear = yrM ? yrM[1] : "";
        const rawAuthors = fm && (fm.authors || fm.author || fm.creator || fm.creators);
        const authorsList = Array.isArray(rawAuthors)
          ? rawAuthors.map((a) => String(a || "").trim()).filter(Boolean)
          : typeof rawAuthors === "string" && rawAuthors.trim()
          ? rawAuthors.split(/;|(?:\s+and\s+)|&/i).map((a) => a.trim()).filter(Boolean)
          : [];
        const thesis = String((fm && fm.tpt_thesis) || "").trim();
        const methods = String((fm && fm.tpt_methods) || "").trim();
        const openGaps = String((fm && fm.tpt_open_gaps) || "").trim();
        const fmLenses =
          fm && Array.isArray(fm.tpt_lens_alignment)
            ? fm.tpt_lens_alignment.map((x) => String(x || "").trim()).filter(Boolean)
            : fm && typeof fm.tpt_lens_alignment === "string"
            ? fm.tpt_lens_alignment.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)
            : [];
        const zoteroItemKey = String((fm && (fm.zotero_key || fm["zotero-key"])) || "").trim();
        const sourcePdfPath =
          fm && typeof fm["source-pdf"] === "string"
            ? fm["source-pdf"].replace(/^\[\[|\]\]$/g, "").split("|")[0].trim()
            : "";
        const folderPath = f.parent && f.parent.path && f.parent.path !== "/" ? f.parent.path : "";

        items.push({
          id: f.path,
          itemKey: rawCitekey ? `@${rawCitekey}` : f.path,
          zoteroItemKey,
          sourcePdfPath,
          path: f.path,
          folderPath,
          fileName: f.name,
          title: String((fm && fm.title) || f.basename || f.path),
          citekey: rawCitekey,
          year: pubYear,
          authors: authorsList,
          thesis,
          methods,
          openGaps,
          lenses: fmLenses,
          frontmatter: fm,
          readingTier,
          tags: fileTags,
          dateISO,
          mtime,
          slotCounts,
          auditHealth,
          passageCount: effPassages,
          text: txt.slice(0, 6000),
          passages: quotes,
          highlights,
          slot2Quotes,
          slot7Quotes,
        });
      } catch (_) {}
    }

    this._lastCorpusSaturationItems = items;
    const saturation = CommandCenterCore.computeObjectiveSaturation(
      this.settings.researchProfiles || [],
      items
    );
    return {
      items,
      saturation,
      corpusStats: {
        paperCount: items.length,
        passageCount: totalPassages,
        tier1Count,
        tier2Count,
        tier3Count,
      },
    };
  }

  getConfiguredAssetFolders() {
    const rawFolders = [
      this.settings.triageReportsFolder || "_Triage_Reports",
      this.settings.visualBookFolder || this.settings.visualBooksFolder || "Visual Summaries",
      this.settings.objectivesFolder || "_Research_Objectives",
      "_Constellation_Exports",
      "_Provenance_Reports",
    ];
    const reg = this.getSuiteRegistry();
    if (reg && typeof reg.listAssetFolders === "function") {
      try {
        for (const entry of reg.listAssetFolders()) {
          if (entry && entry.path) rawFolders.push(entry.path);
        }
      } catch (_) {}
    }
    const seen = new Set();
    const out = [];
    for (const f of rawFolders) {
      const clean = normalizePath(String(f || "").trim());
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  }

  async scanVaultResearchAssets({ includeArchived = false } = {}) {
    const files = this.app?.vault?.getFiles ? this.app.vault.getFiles() : [];
    const folders = this.getConfiguredAssetFolders();
    const folderPrefixes = folders.map((f) => `${f.toLowerCase()}/`);
    const rawAssets = [];
    let archivedCount = 0;

    // Build fast citekey -> { parentTitle, publishedYear } lookup from vault literature notes
    const citekeyMeta = new Map();
    for (const f of files) {
      if (!f || !f.path || f.extension !== "md" || f.path.toLowerCase().endsWith(".excalidraw.md")) continue;
      const cache = this.app.metadataCache?.getFileCache?.(f) || null;
      const fm = cache?.frontmatter || null;
      const baseCk = f.basename.startsWith("@") ? f.basename.slice(1).trim().toLowerCase() : "";
      const fmCk = String((fm && (fm.citekey || fm.citation_key || fm["citation-key"])) || "").replace(/^@/, "").trim().toLowerCase();
      const ck = fmCk || baseCk;
      if (!ck) continue;
      const pTitle = String((fm && (fm.title || fm.short_title)) || "").trim();
      const pYear = String((fm && (fm.year || fm.published || fm.issued || fm.date)) || "").trim();
      if (pTitle || pYear) {
        const prev = citekeyMeta.get(ck) || {};
        citekeyMeta.set(ck, {
          parentTitle: prev.parentTitle || pTitle,
          publishedYear: prev.publishedYear || pYear,
        });
      }
    }

    for (const f of files) {
      if (!f || !f.path) continue;
      const pathNorm = String(f.path).replace(/\\/g, "/");
      const pathLower = pathNorm.toLowerCase();
      const isArch = /(?:^|\/)_archive\//i.test(pathNorm);
      const inSuiteFolder = folderPrefixes.some((pref) => pathLower.startsWith(pref));
      const cache = this.app.metadataCache?.getFileCache?.(f) || null;
      const fm = cache?.frontmatter || null;

      // Skip objective definitions & raw methodology packs so Tab 6 focuses on generated outputs
      const fmTags = fm && fm.tags ? (Array.isArray(fm.tags) ? fm.tags : String(fm.tags).split(/[\s,]+/)) : [];
      const cacheTags = Array.isArray(cache?.tags) ? cache.tags.map((t) => String(t.tag || "")) : [];
      const allTags = [...cacheTags, ...fmTags.map(String)].map((t) => t.toLowerCase());
      const isObjectiveOrPackNote =
        fm?.tpt_schema === "tpt-methodology-pack-v1" ||
        fm?.tpt_schema === "tpt-study-pack-v1" ||
        allTags.some((t) => t === "#research-objective" || t === "research-objective" || t === "#methodology-pack" || t === "methodology-pack");
      if (isObjectiveOrPackNote) continue;

      const looksLikeSummaryOrVisual =
        /AI Taxonomy Summary\.md$/i.test(pathNorm) ||
        pathLower.endsWith(".excalidraw.md") ||
        Boolean(fm && (fm.tpt_reading_tier || fm.tpt_schema === "tpt-batch-report-v1" || fm.qa_mode || fm.cards_count !== undefined));

      if (!inSuiteFolder && !looksLikeSummaryOrVisual) continue;

      const ext = pathLower.endsWith(".excalidraw.md")
        ? ".excalidraw.md"
        : f.extension
        ? `.${String(f.extension).toLowerCase()}`
        : "";
      const rawCk = String((fm && (fm.citekey || fm.citation_key)) || "").replace(/^@/, "").trim();
      const parentInfo = rawCk ? citekeyMeta.get(rawCk.toLowerCase()) || null : null;
      const shortCite = String((fm && fm.short_cite) || "").trim();
      const resolvedParentTitle =
        parentInfo && parentInfo.parentTitle
          ? shortCite && !parentInfo.parentTitle.toLowerCase().includes(shortCite.slice(0, 8).toLowerCase())
            ? `${shortCite} — ${parentInfo.parentTitle}`
            : parentInfo.parentTitle
          : shortCite || "";

      const classified = CommandCenterCore.classifyResearchAsset({
        id: pathNorm,
        path: pathNorm,
        fileName: f.name || pathNorm.split("/").pop(),
        title: f.basename || f.name,
        parentTitle: resolvedParentTitle,
        publishedYear: (parentInfo && parentInfo.publishedYear) || (fm && fm.year) || "",
        citekey: rawCk,
        ext,
        sizeBytes: Number(f.stat?.size || 0),
        mtime: Number(f.stat?.mtime || 0),
        tags: allTags,
        frontmatter: fm,
        isArchived: isArch,
      });

      if (!classified.isSuiteAsset) continue;
      if (isArch) {
        archivedCount++;
        if (!includeArchived) continue;
      }
      const ledgerArr = this.settings.runLedger && Array.isArray(this.settings.runLedger[pathNorm])
        ? this.settings.runLedger[pathNorm]
        : [];
      if (ledgerArr.length > 0) {
        classified.runCount = ledgerArr.length;
        classified.latestRunVersion = ledgerArr[ledgerArr.length - 1].version || `v${ledgerArr.length}`;
        classified.latestRunTier = ledgerArr[ledgerArr.length - 1].modelTier || "bulk";
      } else {
        classified.runCount = 0;
        classified.latestRunVersion = "";
        classified.latestRunTier = "";
      }
      rawAssets.push(classified);
    }

    const enriched = CommandCenterCore.detectSupersededAssets(rawAssets);
    this._lastVaultResearchAssets = enriched;
    this._lastVaultArchivedAssetCount = archivedCount;
    return enriched;
  }

  async openResearchAssetFile(asset) {
    if (!asset || !asset.path) return false;
    const file = this.app?.vault?.getAbstractFileByPath?.(asset.path);
    if (!(file instanceof TFile)) {
      new Notice(`File not found in vault: ${asset.path}`);
      return false;
    }
    const ext = String(asset.ext || "").toLowerCase();
    const openInObsidian = [".md", ".excalidraw.md", ".base", ".pdf", ".svg", ".csv"].includes(ext);
    if (openInObsidian) {
      const ws = this.app?.workspace;
      if (ws && typeof ws.getLeaf === "function") {
        const leaf = ws.getLeaf("tab");
        if (leaf && typeof leaf.openFile === "function") {
          await leaf.openFile(file);
          return true;
        }
      }
      if (ws && typeof ws.openLinkText === "function") {
        await ws.openLinkText(file.path, "", true);
        return true;
      }
    }
    // External formats (.html, .qdpx, .qdc, .tsv, .zip): Desktop default app, or Mobile path copy / blob download
    if (typeof this.app?.openWithDefaultApp === "function") {
      try {
        this.app.openWithDefaultApp(file.path);
        return true;
      } catch (_) {}
    }
    return this.downloadOrCopyResearchAsset(asset);
  }

  async downloadOrCopyResearchAsset(asset) {
    if (!asset || !asset.path) return false;
    const file = this.app?.vault?.getAbstractFileByPath?.(asset.path);
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(asset.path);
      } catch (_) {}
    }
    if (
      file instanceof TFile &&
      typeof Blob === "function" &&
      typeof URL !== "undefined" &&
      typeof URL.createObjectURL === "function" &&
      typeof document !== "undefined"
    ) {
      try {
        const ab = await this.app.vault.readBinary(file);
        const blob = new Blob([ab], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = asset.fileName || file.name || "asset";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        new Notice(`Downloaded ${asset.fileName} (vault path also copied).`);
        return true;
      } catch (_) {}
    }
    new Notice(`Copied vault path: ${asset.path}`);
    return true;
  }

  async openAssetInConstellation(asset) {
    const con = this.app?.plugins?.plugins?.["taxonomy-constellation"];
    if (!con || typeof con.activateView !== "function") {
      new Notice("Install Taxonomy Constellation to explore corpus clusters and murals.");
      return false;
    }
    const view = await con.activateView();
    const folderPath = asset && asset.path && asset.path.includes("/")
      ? asset.path.slice(0, asset.path.lastIndexOf("/"))
      : "";
    if (view && folderPath && typeof con.harvestFolderIntoView === "function") {
      await con.harvestFolderIntoView(folderPath, view);
    } else if (view && typeof con.loadScopeIntoView === "function") {
      await con.loadScopeIntoView({ kind: "whole-vault" }, view);
    }
    return true;
  }

  async rerunBatchForAsset(asset) {
    const allPdfs = this.collectAllVaultPdfs();
    const scope = String((asset && asset.scopeName) || "").trim();
    const scopeLow = scope.toLowerCase();
    let targeted = allPdfs;
    if (scopeLow) {
      const matched = allPdfs.filter(
        (f) => f && (f.path.toLowerCase().includes(scopeLow) || (f.basename || "").toLowerCase().includes(scopeLow))
      );
      if (matched.length > 0) targeted = matched;
    }
    const title = scope
      ? `🔄 Re-Run Triage: ${scope} (${targeted.length} PDF${targeted.length === 1 ? "" : "s"})`
      : `🧠 Batch Analyze Vault PDFs (${targeted.length} PDF${targeted.length === 1 ? "" : "s"})`;
    return this.openBatchTriageModal(targeted, title);
  }

  async bundleAndShareResearchAssets(assets, { scopeName = "Research Delivery" } = {}) {
    const list = Array.isArray(assets) ? assets : [];
    const prepared = [];
    for (const a of list) {
      if (!a || !a.path) continue;
      const file = this.app?.vault?.getAbstractFileByPath?.(a.path);
      if (!(file instanceof TFile)) continue;
      const ab = await this.app.vault.readBinary(file);
      prepared.push(Object.assign({}, a, { name: file.name || a.fileName, data: new Uint8Array(ab) }));
    }
    if (!prepared.length) throw new Error("No readable vault files found in selection.");
    const dateISO = new Date().toISOString().slice(0, 10);
    const vaultName = this.app?.vault?.getName?.() || "";
    const bundle = CommandCenterCore.buildAssetDeliveryBundle(prepared, {
      scopeName,
      dateISO,
      triageCore: TriageCore,
      vaultName,
    });
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const file = await this.writeVaultBinaryFileWithExt(folder, bundle.fileName, ".zip", bundle.zipBytes);
    return { file, bundle };
  }

  async archiveResearchAssets(assets) {
    const list = Array.isArray(assets) ? assets : [];
    const paths = [];
    for (const a of list) {
      if (!a || !a.path) continue;
      const file = this.app?.vault?.getAbstractFileByPath?.(a.path);
      if (!(file instanceof TFile)) continue;
      const parentDir = file.parent?.path && file.parent.path !== "/" ? file.parent.path : "";
      const archiveDir = normalizePath(parentDir ? `${parentDir}/_Archive` : "_Archive");
      await this.ensureFolder(archiveDir);
      let destPath = normalizePath(`${archiveDir}/${file.name}`);
      if (this.app.vault.getAbstractFileByPath(destPath)) {
        const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
        const dotIdx = file.name.endsWith(".excalidraw.md")
          ? file.name.length - ".excalidraw.md".length
          : file.name.lastIndexOf(".");
        const uniqueName =
          dotIdx > 0
            ? `${file.name.slice(0, dotIdx)}_${stamp}${file.name.slice(dotIdx)}`
            : `${file.name}_${stamp}`;
        destPath = normalizePath(`${archiveDir}/${uniqueName}`);
      }
      if (this.app?.fileManager && typeof this.app.fileManager.renameFile === "function") {
        await this.app.fileManager.renameFile(file, destPath);
      } else {
        await this.app.vault.rename(file, destPath);
      }
      paths.push(destPath);
    }
    return { archivedCount: paths.length, paths };
  }

  async trashResearchAssets(assets) {
    const list = Array.isArray(assets) ? assets : [];
    let trashedCount = 0;
    for (const a of list) {
      if (!a || !a.path) continue;
      const file = this.app?.vault?.getAbstractFileByPath?.(a.path);
      if (!(file instanceof TFile)) continue;
      await this.app.vault.trash(file, true);
      trashedCount++;
    }
    return { trashedCount };
  }

  async exportTriageAnalyticsAsset(
    stats,
    {
      format = "svg",
      theme = "dark",
      scopeName = "Workspace Corpus",
      chartId = "",
      bucket = "auto",
      irrResult = null,
      constellation = null,
    } = {}
  ) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const tax = this.resolveActiveTaxonomy();
    const rptFolder = this.settings.triageReportsFolder || "_Triage_Reports";
    const vbFolder = this.settings.visualBookFolder || rptFolder;
    const safeScope = String(scopeName || "Workspace Corpus").trim() || "Workspace Corpus";

    if (chartId) {
      const cid = CommandCenterCore.normalizeAnalyticsChartId(chartId);
      if (format === "pdf") {
        const pdfRes = CommandCenterCore.renderAnalyticsChartPDF(cid, stats, {
          taxonomy: tax,
          theme,
          scopeName: safeScope,
          dateISO,
          bucket,
          irrResult,
          constellation,
        });
        return this.writeVaultBinaryFileWithExt(vbFolder, pdfRes.fileName.replace(/\.pdf$/i, ""), ".pdf", pdfRes.bytes);
      }
      if (format === "html") {
        const html = CommandCenterCore.renderAnalyticsBriefHTML(stats, {
          activeChartId: cid,
          taxonomy: tax,
          title: "OLED Research Progress Brief",
          scopeName: safeScope,
          dateISO,
          irrResult,
          constellation,
        });
        return this.writeVaultTextFileWithExt(
          rptFolder,
          `OLED Progress Brief — ${safeScope} (${dateISO})`,
          ".html",
          html,
          { openAfter: false }
        );
      }
      const svgRes = CommandCenterCore.renderAnalyticsChartSVG(cid, stats, {
        taxonomy: tax,
        theme,
        scopeName: safeScope,
        dateISO,
        bucket,
        irrResult,
        constellation,
      });
      return this.writeVaultTextFileWithExt(
        rptFolder,
        svgRes.fileName.replace(/\.svg$/i, ""),
        ".svg",
        svgRes.svg,
        { openAfter: true }
      );
    }

    if (format === "html") {
      const html = CommandCenterCore.renderTriageAnalyticsHTML(stats, {
        taxonomy: tax,
        title: "Corpus Triage Progress Report",
        scopeName: safeScope,
        dateISO,
      });
      return this.writeVaultTextFileWithExt(rptFolder, `Triage Analytics — ${safeScope} (${dateISO})`, ".html", html, {
        openAfter: false,
      });
    }
    const svgRes = CommandCenterCore.renderTriageAnalyticsSVG(stats, {
      taxonomy: tax,
      theme,
      title: "Corpus Triage Analytics",
      scopeName: safeScope,
      dateISO,
    });
    return this.writeVaultTextFileWithExt(rptFolder, `Triage Analytics — ${safeScope} (${dateISO})`, ".svg", svgRes.svg, {
      openAfter: true,
    });
  }

  // ── v1.17.0 Live Constellation Context, NotebookLM Studio & Handyman's Workbench ──

  getLiveConstellationContext() {
    const empty = {
      installed: Boolean(this.app?.plugins?.plugins?.["taxonomy-constellation"]),
      available: false,
      isDemo: false,
      clashes: [],
      bridges: [],
      gaps: [],
      clusters: [],
    };
    try {
      const ws = this.app?.workspace;
      const leaves = ws && typeof ws.getLeavesOfType === "function" ? ws.getLeavesOfType("taxonomy-constellation-view") : [];
      for (const leaf of leaves) {
        const st = leaf?.view?.state;
        if (!st || !st.offlineGraph || !st.corpus) continue;
        if (st.corpus.isDemo) {
          empty.isDemo = true;
          continue;
        }
        const srcById = new Map((st.corpus.sources || []).map((s) => [s.sourceId, s]));
        const atomById = new Map((st.corpus.atoms || []).map((a) => [a.atomId, a]));
        const labelFor = (sid) => {
          const s = srcById.get(sid);
          return s ? String(s.citekey || s.displayAuthorYear || s.title || sid).replace(/^@+/, "") : String(sid || "");
        };
        const pageFor = (aid) => {
          const a = aid ? atomById.get(aid) : null;
          return a && a.pageLabel ? String(a.pageLabel) : "";
        };

        const clashes = [];
        const bridges = [];
        const gaps = [];
        for (const e of st.offlineGraph.discoveryEdges || []) {
          const entry = {
            citekeyA: labelFor(e.sourceA),
            citekeyB: labelFor(e.sourceB),
            pageA: pageFor(e.atomA),
            pageB: pageFor(e.atomB),
            sharedConcept: String(e.pivotB || ""),
            summary: String(e.summary || e.rationale || e.pivotB || ""),
          };
          if (e.kind === "contradicts" || e.kind === "friction") {
            clashes.push(entry);
          } else if (e.kind === "swanson-abc") {
            bridges.push(entry);
          } else if (e.kind === "gap-resolved" || e.kind === "gap-partial") {
            gaps.push({
              citekey: entry.citekeyA,
              page: entry.pageA,
              summary: entry.summary || `Linked with @${entry.citekeyB}`,
            });
          }
        }
        const clusters = (st.offlineGraph.communities || []).map((c, idx) => {
          const memberIds = Array.isArray(c.memberIds) ? c.memberIds : Array.isArray(c.sourceIds) ? c.sourceIds : [];
          const citekeys = memberIds.map(labelFor).filter(Boolean);
          return {
            id: String(c.communityId !== undefined ? c.communityId : idx + 1),
            label: String(c.label || `Cluster ${idx + 1}`),
            citekeys,
            paths: memberIds
              .map((sid) => {
                const s = srcById.get(sid);
                return s && s.notePath ? String(s.notePath) : "";
              })
              .filter(Boolean),
          };
        });
        return {
          installed: true,
          available: true,
          isDemo: false,
          clashes,
          bridges,
          gaps,
          clusters,
        };
      }
    } catch (_) {}
    return empty;
  }

  getNotebookLMLedgers() {
    const raw = Array.isArray(this.settings.notebooklmLedgers) ? this.settings.notebooklmLedgers : [];
    const list = raw.map((l, idx) => CommandCenterCore.normalizeNotebookLMLedger(l, idx));
    if (!list.length) {
      return [
        CommandCenterCore.normalizeNotebookLMLedger({
          notebookId: "primary-study-notebook",
          label: "Primary Study Notebook",
          url: "",
        }),
      ];
    }
    return list;
  }

  getActiveNotebookLMLedger() {
    const list = this.getNotebookLMLedgers();
    const wanted = String(this.settings.activeNotebooklmLedgerId || "").trim();
    return list.find((l) => l.notebookId === wanted) || list[0];
  }

  async upsertNotebookLMLedger(partial) {
    const list = this.getNotebookLMLedgers();
    const norm = CommandCenterCore.normalizeNotebookLMLedger(partial, list.length);
    const idx = list.findIndex((l) => l.notebookId === norm.notebookId);
    if (idx >= 0) list[idx] = norm;
    else list.push(norm);
    this.settings.notebooklmLedgers = list;
    this.settings.activeNotebooklmLedgerId = norm.notebookId;
    await this.saveSettings();
    return norm;
  }

  async markActiveNotebookLMLedgerSynced(items) {
    const active = this.getActiveNotebookLMLedger();
    const stamped = CommandCenterCore.recordNotebookLMSync(active, items);
    await this.upsertNotebookLMLedger(stamped);
    return stamped;
  }

  listNotebookLMScopes(assets = [], constellation = null) {
    const items = Array.isArray(this._lastCorpusSaturationItems) ? this._lastCorpusSaturationItems : [];
    const scopes = [{ key: "all", label: `All Triaged Notes (${items.length})` }];

    const folderCounts = new Map();
    for (const it of items) {
      const fp = String(it.folderPath || (it.path && it.path.includes("/") ? it.path.slice(0, it.path.lastIndexOf("/")) : "")).trim();
      if (fp) folderCounts.set(fp, (folderCounts.get(fp) || 0) + 1);
    }
    for (const [fp, cnt] of [...folderCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      scopes.push({ key: `folder:${fp}`, label: `Folder: ${fp} (${cnt})` });
    }

    const runs = CommandCenterCore.groupAssetsByStudyRun(Array.isArray(assets) ? assets : []).filter((r) => r.scopeName);
    const seenRuns = new Set();
    for (const r of runs.slice(0, 20)) {
      const sk = r.scopeName.trim();
      if (!sk || seenRuns.has(sk.toLowerCase())) continue;
      seenRuns.add(sk.toLowerCase());
      scopes.push({ key: `run:${sk}`, label: `Study Run: ${sk}` });
    }

    const con = constellation || this.getLiveConstellationContext();
    for (const cl of con.clusters || []) {
      scopes.push({
        key: `cluster:${cl.id}`,
        label: `Constellation: ${cl.label} (${(cl.citekeys || []).length})`,
      });
    }
    return scopes;
  }

  buildVaultCitekeyMap() {
    const map = {};
    const mdFiles = this.app?.vault?.getMarkdownFiles ? this.app.vault.getMarkdownFiles() : [];
    for (const f of mdFiles) {
      if (!f || !f.path || f.path.endsWith(".excalidraw.md")) continue;
      const fm = this.app.metadataCache?.getFileCache?.(f)?.frontmatter;
      const ck = String((fm && (fm.citekey || fm.citationKey || fm["citation-key"])) || "")
        .replace(/^@+/, "")
        .trim();
      if (ck && !map[ck]) map[ck] = f.path;
      if (/^@[A-Za-z0-9_:-]+$/.test(f.basename || "")) {
        const baseCk = f.basename.slice(1);
        if (!map[baseCk]) map[baseCk] = f.path;
      }
    }
    return map;
  }

  async collectNotebookLMScopeItems(scopeKey = "all", { constellation = null } = {}) {
    if (!Array.isArray(this._lastCorpusSaturationItems) || !this._lastCorpusSaturationItems.length) {
      await this.scanVaultCorpusForSaturation();
    }
    const allItems = Array.isArray(this._lastCorpusSaturationItems) ? this._lastCorpusSaturationItems : [];
    const key = String(scopeKey || "all");
    let filtered = allItems;
    let scopeName = this.app?.vault?.getName?.() ? `${this.app.vault.getName()} Corpus` : "All Triaged Notes";

    if (key.startsWith("folder:")) {
      const fp = key.slice(7);
      scopeName = fp || "Vault Folder";
      filtered = allItems.filter((it) => it.path === fp || String(it.path || "").startsWith(`${fp}/`));
    } else if (key.startsWith("run:")) {
      const runName = key.slice(4);
      scopeName = runName;
      const low = runName.toLowerCase();
      const hits = allItems.filter(
        (it) =>
          String(it.path || "").toLowerCase().includes(low) ||
          String(it.title || "").toLowerCase().includes(low) ||
          (it.tags || []).some((t) => String(t).toLowerCase().includes(low))
      );
      filtered = hits.length ? hits : allItems;
    } else if (key.startsWith("cluster:")) {
      const cid = key.slice(8);
      const con = constellation || this.getLiveConstellationContext();
      const cl = (con.clusters || []).find((c) => String(c.id) === cid);
      if (cl) {
        scopeName = cl.label;
        const ckSet = new Set((cl.citekeys || []).map((c) => c.toLowerCase()));
        const pathSet = new Set(cl.paths || []);
        filtered = allItems.filter(
          (it) => pathSet.has(it.path) || (it.citekey && ckSet.has(String(it.citekey).toLowerCase()))
        );
      }
    }

    const slot2Limitations = [];
    const slot7Gaps = [];
    for (const it of filtered) {
      const ck = String(it.citekey || it.title || "source").replace(/^@+/, "");
      for (const q of it.slot2Quotes || []) {
        if (slot2Limitations.length < 12) slot2Limitations.push({ citekey: ck, page: q.page, quote: q.quote });
      }
      for (const q of it.slot7Quotes || []) {
        if (slot7Gaps.length < 12) slot7Gaps.push({ citekey: ck, page: q.page, quote: q.quote });
      }
    }

    return {
      scopeName,
      items: filtered,
      citekeyMap: this.buildVaultCitekeyMap(),
      slot2Limitations,
      slot7Gaps,
    };
  }

  async saveNotebookLMPacketToVault(compiled) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const stem = String(compiled.fileName || "NotebookLM_Packet").replace(/\.md$/i, "");
    return this.writeVaultMarkdownFile(folder, stem, compiled.markdown, { openAfter: false });
  }

  async saveNotebookLMPromptToVault(promptText, { templateId = "audio_debate", templateLabel = "Prompt", scopeName = "Study Corpus" } = {}) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const md = [
      "---",
      'source_tool: "notebooklm"',
      `template_id: "${String(templateId).replace(/"/g, '\\"')}"`,
      `scope: "${String(scopeName).replace(/"/g, '\\"')}"`,
      `created: "${dateISO}"`,
      "tags:",
      "  - notebooklm-prompt",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📓 ${templateLabel} — ${scopeName}`,
      "",
      "```text",
      String(promptText || "").trim(),
      "```",
      "",
    ].join("\n");
    return this.writeVaultMarkdownFile(folder, `NotebookLM Prompt ${templateId} — ${scopeName} (${dateISO})`, md, {
      openAfter: false,
    });
  }

  async saveAllNotebookLMPromptsToVault(prompts = [], { scopeName = "Study Corpus" } = {}) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const valid = (Array.isArray(prompts) ? prompts : []).filter((p) => p && p.text);
    const sections = valid.map((p, idx) =>
      [
        `## ${idx + 1}. ${p.label || p.id}`,
        p.description ? `> ${p.description}` : "",
        "",
        "```text",
        String(p.text || "").trim(),
        "```",
        "",
      ]
        .filter((ln, i, arr) => !(ln === "" && arr[i - 1] === ""))
        .join("\n")
    );
    const md = [
      "---",
      'source_tool: "notebooklm"',
      'template_id: "all_8_prompts"',
      `scope: "${String(scopeName).replace(/"/g, '\\"')}"`,
      `prompt_count: ${valid.length}`,
      `created: "${dateISO}"`,
      "tags:",
      "  - notebooklm-prompt",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📚 NotebookLM All ${valid.length} Grounded Prompts — ${scopeName}`,
      "",
      `Generated ${dateISO} by Researcher Suite Command Center. Copy any prompt block below directly into NotebookLM.`,
      "",
      ...sections,
    ].join("\n");
    return this.writeVaultMarkdownFile(folder, `NotebookLM All ${valid.length} Prompts — ${scopeName} (${dateISO})`, md, {
      openAfter: false,
    });
  }

  async saveNotebookLMSynthesisToVault(
    rawText,
    { title = "NotebookLM Grounded Synthesis", notebookLabel = "", templateId = "", scopeName = "", citekeyMap = null } = {}
  ) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const resolved = CommandCenterCore.resolveNotebookLMSynthesisMarkdown(rawText, {
      platform: "obsidian",
      citekeyMap: citekeyMap || this.buildVaultCitekeyMap(),
      title,
      notebookLabel,
      templateId,
      scopeName,
      dateISO,
    });
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const file = await this.writeVaultMarkdownFile(
      folder,
      `NotebookLM Synthesis — ${title} (${dateISO})`,
      resolved.markdown,
      { openAfter: false }
    );
    return { file, resolved };
  }

  getCitationProvenancePlugin() {
    const plugins = this.app?.plugins?.plugins || {};
    return (
      plugins["citation-provenance"] ||
      plugins["obsidian-citation-provenance"] ||
      plugins["citation-provenance-auditor"] ||
      null
    );
  }

  async verifyNoteInCitationProvenanceAuditor(fileOrPath) {
    const file =
      fileOrPath instanceof TFile
        ? fileOrPath
        : this.app?.vault?.getAbstractFileByPath?.(String((fileOrPath && fileOrPath.path) || fileOrPath || ""));
    if (!(file instanceof TFile)) {
      new Notice("Saved synthesis note not found in vault.");
      return false;
    }
    // Open the synthesis note so the user sees the linked [[@citekey]] document alongside the auditor
    const ws = this.app?.workspace;
    if (ws && typeof ws.getLeaf === "function") {
      const leaf = ws.getLeaf("tab");
      if (leaf && typeof leaf.openFile === "function") {
        await leaf.openFile(file);
      }
    }
    const citPlugin = this.getCitationProvenancePlugin();
    if (citPlugin && typeof citPlugin.runAudit === "function") {
      await citPlugin.runAudit(file);
      return true;
    }
    const cmds = this.app?.commands?.commands || {};
    const cmdId = cmds["citation-provenance:audit-current-note"]
      ? "citation-provenance:audit-current-note"
      : cmds["citation-provenance:audit-active-draft"]
      ? "citation-provenance:audit-active-draft"
      : Object.keys(cmds).find((k) => /citation-provenance.*audit/i.test(k));
    if (cmdId && typeof this.app.commands.executeCommandById === "function") {
      this.app.commands.executeCommandById(cmdId);
      return true;
    }
    new Notice("Opened synthesis note. Enable Citation Provenance Auditor in Community Plugins for 1-click automated quote auditing.");
    return false;
  }

  async runObsidianHandymanSweep(cachedAssets = null) {
    const assets = Array.isArray(cachedAssets) ? cachedAssets : await this.scanVaultResearchAssets();
    const mdFiles = this.app?.vault?.getMarkdownFiles ? this.app.vault.getMarkdownFiles() : [];
    const scannedNotes = [];
    const MAX_GENERAL_SCAN = 10000;
    let generalScanned = 0;
    let filesCheckedCount = 0;
    let totalEligibleNotes = 0;
    let truncated = false;

    for (const f of mdFiles) {
      if (!f || !f.path || f.path.endsWith(".excalidraw.md")) continue;
      if (/(?:^|\/)_archive\//i.test(f.path)) continue;
      totalEligibleNotes++;
      const cache = this.app.metadataCache?.getFileCache?.(f) || null;
      const fm = cache?.frontmatter || {};
      const looksRelevant =
        Boolean(fm.tpt_reading_tier || fm.tpt_verified_count !== undefined || fm["source-pdf"] || fm.citekey) ||
        /AI Taxonomy Summary$/i.test(f.basename || "");
      let content = "";
      if (looksRelevant) {
        filesCheckedCount++;
        try {
          content = await this.app.vault.cachedRead(f);
        } catch (_) {}
      } else if (generalScanned < MAX_GENERAL_SCAN) {
        generalScanned++;
        filesCheckedCount++;
        try {
          content = await this.app.vault.cachedRead(f);
        } catch (_) {}
      } else {
        truncated = true;
        continue;
      }
      if (
        !looksRelevant &&
        !content.includes("TAXONOMY_TRIAGE_SUMMARY") &&
        !content.includes("[!tnt-") &&
        !content.includes("zotero://") &&
        !/127\.0\.0\.1[:]23119/.test(content)
      ) {
        continue;
      }

      let missingSourcePdf = false;
      let missingSourcePdfTarget = "";
      const srcPdfRaw = String(fm["source-pdf"] || "").trim();
      const wikiM = /\[\[([^\]|#]+)/.exec(srcPdfRaw);
      if (wikiM) {
        const targetStr = wikiM[1].trim();
        const resolved = this.app.metadataCache?.getFirstLinkpathDest?.(targetStr, f.path) ||
          this.app.vault.getAbstractFileByPath?.(targetStr);
        if (!resolved) {
          missingSourcePdf = true;
          missingSourcePdfTarget = targetStr;
        }
      }

      // Only treat a note as single-Group-scoped when frontmatter explicitly declares a Zotero Group ID
      // (zotero_group_id / group_id / zotero_library_type: "group" / /groups/<id> URL).
      // Never infer Group membership from ZotFlow's bare numeric `library-id` (which holds the Personal User ID!)
      // or from body prose (which can legitimately cite both Group and Personal papers).
      const fmZotUrl = String(fm["zotero-url"] || fm.zotero_uri || fm.zoteroUrl || "").trim();
      const fmGrpM = /\/groups\/(\d+)\b/i.exec(fmZotUrl);
      const explicitGrpField = String(fm.zotero_group_id || fm.group_id || fm.groupID || "").trim();
      const libType = String(fm.zotero_library_type || fm.library_type || "").trim().toLowerCase();
      const libIdRaw = String(fm["library-id"] || fm.libraryID || "").trim();
      let explicitGroupId = "";
      if (fmGrpM) {
        explicitGroupId = fmGrpM[1];
      } else if (/^\d+$/.test(explicitGrpField) && explicitGrpField !== "0" && explicitGrpField !== "1") {
        explicitGroupId = explicitGrpField;
      } else if (libType === "group" && /^\d+$/.test(libIdRaw) && libIdRaw !== "0" && libIdRaw !== "1") {
        explicitGroupId = libIdRaw;
      }
      // Extra guard: if the note explicitly embeds zotero.org/users/<id> matching that ID, it is a Personal User ID, not a Group!
      if (explicitGroupId && new RegExp(`zotero\\.org(?:/|%2F)users(?:/|%2F)${explicitGroupId}\\b`, "i").test(content)) {
        explicitGroupId = "";
      }
      const isGroup = Boolean(explicitGroupId);

      scannedNotes.push({
        id: f.path,
        path: f.path,
        title: f.basename,
        content,
        frontmatter: fm,
        missingSourcePdf,
        missingSourcePdfTarget,
        isGroup,
        groupId: explicitGroupId,
      });
    }

    // Inspect Visual Books: distinguish intentional hand-edits (Protected Info) from outdated Objective versions
    const enrichedAssets = [];
    for (const a of assets) {
      const copy = Object.assign({}, a);
      if (a.path && a.path.endsWith(".excalidraw.md")) {
        const vf = this.app?.vault?.getAbstractFileByPath?.(a.path);
        if (vf instanceof TFile) {
          const fm = this.app.metadataCache?.getFileCache?.(vf)?.frontmatter || {};
          copy.frontmatter = fm;
          copy.objectiveId = fm.tpt_objective_id || "";
          copy.objectiveVersion = fm.tpt_objective_version || "";
          try {
            const rawVb = await this.app.vault.cachedRead(vf);
            const guard = VisualBookCore.isUntouchedAutoGenerated(rawVb);
            if (!guard.untouched && guard.reason === "hash-mismatch") {
              copy.isHandEdited = true;
              copy.staleReason = "Visual Book manually edited — protected by tpt_generated_hash overwrite guard";
            }
          } catch (_) {}
        }
      }
      enrichedAssets.push(copy);
    }

    // Inspect active Research Objectives for unsaved .md drift or missing linked note
    const driftedObjectives = [];
    for (const prof of this.settings.researchProfiles || []) {
      if (!prof || prof.archived) continue;
      const notePath = String(prof.notePath || prof.filePath || "").trim();
      const missingFile = Boolean(notePath && !this.app?.vault?.getAbstractFileByPath?.(notePath));
      if (missingFile || CommandCenterCore.isObjectiveDrifted(prof)) {
        driftedObjectives.push({
          id: prof.id,
          name: prof.name,
          filePath: notePath,
          missingFile,
        });
      }
    }

    return CommandCenterCore.runSuiteDiagnosticAudit({
      notes: scannedNotes,
      assets: enrichedAssets,
      canonicalSlots: this.resolveActiveTaxonomy().slots,
      peerPalettes: this.getSuitePalettePeers(),
      currentObjectives: this.settings.researchProfiles || [],
      driftedObjectives,
      registryPlugins: this.getDetectedSuitePlugins(),
      scanMeta: {
        filesCheckedCount,
        scannedNotesCount: scannedNotes.length,
        totalNotesCount: totalEligibleNotes,
        truncated,
      },
    });
  }

  async backfillLegacyTriageFrontmatter(issueList = null) {
    const audit = Array.isArray(issueList)
      ? { byCategory: { missing_triage_frontmatter: issueList } }
      : await this.runObsidianHandymanSweep();
    const targets = audit.byCategory?.missing_triage_frontmatter || [];
    const tax = this.resolveActiveTaxonomy();
    let updatedCount = 0;

    for (const issue of targets) {
      const file = issue.path ? this.app?.vault?.getAbstractFileByPath?.(issue.path) : null;
      if (!(file instanceof TFile)) continue;
      const content = await this.app.vault.read(file);
      const fmCache = this.app.metadataCache?.getFileCache?.(file)?.frontmatter || {};
      const derived = CommandCenterCore.deriveBackfillTriageFrontmatter(content, fmCache, { taxonomy: tax });
      if (!derived.needsBackfill) continue;

      if (this.app?.fileManager && typeof this.app.fileManager.processFrontMatter === "function") {
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          for (const [k, v] of Object.entries(derived.patch)) {
            if (fm[k] === undefined || fm[k] === null || fm[k] === "") {
              fm[k] = v;
            }
          }
        });
      } else {
        await this.app.vault.process(file, (cur) => TriageCore.upsertFrontmatterProperties(cur, derived.patch));
      }
      updatedCount++;
    }
    return { updatedCount };
  }

  async repairBrokenZoteroUrisInVault(issueList = null) {
    const audit = Array.isArray(issueList)
      ? { byCategory: { broken_zotero_uri: issueList } }
      : await this.runObsidianHandymanSweep();
    const targets = audit.byCategory?.broken_zotero_uri || [];
    let fixedFiles = 0;
    let fixedLinks = 0;

    for (const issue of targets) {
      const file = issue.path ? this.app?.vault?.getAbstractFileByPath?.(issue.path) : null;
      if (!(file instanceof TFile)) continue;
      const content = await this.app.vault.read(file);
      const repaired = CommandCenterCore.repairBrokenZoteroUrisInText(content, {
        isGroup: Boolean(issue.isGroup),
        groupId: String(issue.groupId || ""),
      });
      if (repaired.changed) {
        await this.app.vault.process(file, () => repaired.text);
        fixedFiles++;
        fixedLinks += repaired.fixedCount;
      }
    }
    return { fixedFiles, fixedLinks };
  }

  async pingZoteroLocalApi() {
    const headers = this.getZoteroLocalApiHeaders();
    try {
      const res = await httpObsidian({
        url: "http://localhost:23119/api/users/0/items/top?limit=1",
        method: "GET",
        headers,
      });
      if (res.status >= 200 && res.status < 300) {
        return {
          status: "online",
          label: "✓ Online (Zotero 7 Local API Ready)",
          itemCount: Array.isArray(res.json) ? res.json.length : 0,
        };
      }
      // API endpoint responded non-2xx (often 403 when Local API toggle is off) — confirm whether Zotero itself is running
      const pingOk = await this.probeZoteroConnectorPing();
      if (pingOk) {
        return {
          status: "limited",
          label: "⚠ Zotero Running — Enable Local API in Zotero Settings → Advanced",
          itemCount: 0,
        };
      }
      return {
        status: "limited",
        label: `⚠ Zotero HTTP ${res.status} — Enable Local API in Zotero Settings → Advanced`,
        itemCount: 0,
      };
    } catch (_) {
      // Local API dropped or refused — check /connector/ping to tell "Zotero running (Local API off)" from "Zotero closed"
      const pingOk = await this.probeZoteroConnectorPing();
      if (pingOk) {
        return {
          status: "limited",
          label: "⚠ Zotero Running — Enable Local API in Zotero Settings → Advanced",
          itemCount: 0,
        };
      }
      return {
        status: "offline",
        label: "○ Offline — Start Zotero Desktop (port 23119)",
        itemCount: 0,
      };
    }
  }

  async probeZoteroConnectorPing() {
    const probes = [
      "http://localhost:23119/connector/ping",
      "http://localhost:23119/better-bibtex/cayw?probe=true",
    ];
    for (const url of probes) {
      try {
        const res = await httpObsidian({ url, method: "GET", headers: { "Zotero-Allowed-Request": "1" } });
        if (res.status >= 200 && res.status < 400) return true;
      } catch (_) {}
    }
    return false;
  }

  getSuitePalettePeers() {
    const plugins = this.app?.plugins?.plugins || {};
    const peers = [];
    const seen = new Set();

    const nt = plugins["taxonomy-notetaker"];
    peers.push({
      id: "taxonomy-notetaker",
      name: "Note-Taker",
      version: nt?.manifest?.version || "",
      installed: Boolean(nt),
      slots: nt?.settings?.slots || null,
    });
    seen.add("taxonomy-notetaker");

    const activeTax = this.resolveActiveTaxonomy();
    peers.push({
      id: "taxonomy-pdf-triage",
      name: "PDF Triage",
      version: this.manifest?.version || "1.17.0",
      installed: true,
      slots: activeTax.slots,
    });
    seen.add("taxonomy-pdf-triage");

    const con = plugins["taxonomy-constellation"];
    let conSlots = null;
    if (con) {
      if (typeof con.resolveActiveTaxonomy === "function") {
        try {
          conSlots = con.resolveActiveTaxonomy()?.slots || null;
        } catch (_) {}
      } else if (Array.isArray(con.settings?.customSlots)) {
        conSlots = con.settings.customSlots;
      }
    }
    peers.push({
      id: "taxonomy-constellation",
      name: "Constellation",
      version: con?.manifest?.version || "",
      installed: Boolean(con),
      slots: conSlots,
    });
    seen.add("taxonomy-constellation");

    const reg = this.getSuiteRegistry();
    if (reg) {
      for (const entry of reg.listPlugins()) {
        if (seen.has(entry.id) || typeof entry.getPalette !== "function") continue;
        let slots = null;
        try {
          const r = entry.getPalette();
          slots = r && Array.isArray(r.slots) ? r.slots : Array.isArray(r) ? r : null;
        } catch (_) {}
        peers.push({
          id: entry.id,
          name: entry.name,
          version: entry.version,
          installed: true,
          slots,
        });
        seen.add(entry.id);
      }
    }
    return peers;
  }

  async broadcastPaletteToSuite(slots, { targetPluginId = "" } = {}) {
    const norm = CommandCenterCore.normalizePaletteSlots(slots);
    let synced = 0;

    if (!targetPluginId || targetPluginId === "taxonomy-pdf-triage") {
      await this.applyPaletteLocally(norm);
      synced++;
    }

    const plugins = this.app?.plugins?.plugins || {};
    const nt = plugins["taxonomy-notetaker"];
    if (nt && Array.isArray(nt.settings?.slots) && (!targetPluginId || targetPluginId === "taxonomy-notetaker")) {
      for (const s of norm) {
        const dst = nt.settings.slots.find((x) => String(x.num) === String(s.num));
        if (dst) {
          dst.hex = s.hex;
          dst.name = s.name;
          dst.label = s.label || "";
          dst.enabled = s.enabled !== false;
        }
      }
      if (typeof nt.saveSettings === "function") await nt.saveSettings();
      if (typeof nt.injectDynamicStyles === "function") nt.injectDynamicStyles();
      synced++;
    }

    const con = plugins["taxonomy-constellation"];
    if (con && (!targetPluginId || targetPluginId === "taxonomy-constellation")) {
      const payload = TriageCore.buildPaletteJSON(norm, { researchProfiles: this.settings.researchProfiles });
      if (typeof con.refreshCompanionPalette === "function") {
        await con.refreshCompanionPalette(payload);
      }
      synced++;
    }

    const reg = this.getSuiteRegistry();
    if (reg) {
      for (const entry of reg.listPlugins()) {
        if (["taxonomy-pdf-triage", "taxonomy-notetaker", "taxonomy-constellation"].includes(entry.id)) continue;
        if (targetPluginId && entry.id !== targetPluginId) continue;
        if (typeof entry.applyPalette === "function") {
          try {
            await entry.applyPalette(norm);
            synced++;
          } catch (_) {}
        }
      }
    }

    this.notifyCommandCenterChanged("palette-broadcast");
    return synced;
  }

  getDetectedSuitePlugins() {
    const plugins = this.app?.plugins?.plugins || {};
    const bridgePlugin =
      plugins["zotlit-zotflow-bridge"] ||
      plugins["obsidian-zotlit-zotflow-bridge"] ||
      plugins["zotflow"] ||
      null;
    const ntPlugin = plugins["taxonomy-notetaker"] || null;
    const conPlugin = plugins["taxonomy-constellation"] || null;
    const citPlugin =
      plugins["citation-provenance"] ||
      plugins["obsidian-citation-provenance"] ||
      plugins["citation-provenance-auditor"] ||
      null;
    const fleetPlugin =
      plugins["vault-fleet-sync"] ||
      plugins["obsidian-vault-fleet-sync"] ||
      null;

    const reg = this.getSuiteRegistry();
    const regMap = new Map((reg ? reg.listPlugins() : []).map((p) => [p.id, p]));

    const rows = [
      {
        id: "zotlit-zotflow-bridge",
        name: "ZotLit + ZotFlow Bridge",
        layer: 0,
        installed: Boolean(bridgePlugin),
        version: bridgePlugin?.manifest?.version || "",
        registered: regMap.has("zotlit-zotflow-bridge"),
        description: "Zotero 7 ⇄ Obsidian deep links, citation bridge & metadata sync",
        actions: bridgePlugin
          ? [{ label: "⚙️ Settings", run: () => this.openPluginSettingsTab(bridgePlugin.manifest?.id) }]
          : [],
      },
      {
        id: "taxonomy-notetaker",
        name: "Taxonomy Note-Taker",
        layer: 1,
        installed: Boolean(ntPlugin),
        version: ntPlugin?.manifest?.version || "",
        registered: regMap.has("taxonomy-notetaker"),
        description: "Alt+1..9 live semantic coding palette, Summary Cards & ✨ Zing selection bar",
        actions: ntPlugin
          ? [{ label: "⚙️ Settings", run: () => this.openPluginSettingsTab("taxonomy-notetaker") }]
          : [],
      },
      {
        id: "taxonomy-pdf-triage",
        name: "Taxonomy Triage",
        layer: 2,
        installed: true,
        version: this.manifest?.version || "1.17.0",
        registered: regMap.has("taxonomy-pdf-triage"),
        description: "Verbatim PDF & Markdown triage, Visual Books, Literature Matrix & REFI-QDA bridge",
        actions: [
          {
            label: "▶ Open Batch Queue",
            tooltip: "Open Batch Triage Queue for all vault PDFs",
            run: () => {
              const pdfs = this.collectAllVaultPdfs();
              this.openBatchTriageModal(pdfs, `🧠 Batch Analyze Vault PDFs (${pdfs.length} PDF${pdfs.length === 1 ? "" : "s"})`);
            },
          },
          {
            label: "🧪 60s Playground",
            run: () => this.launchLivePlayground(),
          },
          {
            label: "⚙️ Settings",
            run: () => this.openOwnSettingsTab(),
          },
        ],
      },
      {
        id: "taxonomy-constellation",
        name: "Taxonomy Constellation",
        layer: 3,
        installed: Boolean(conPlugin),
        version: conPlugin?.manifest?.version || "",
        registered: regMap.has("taxonomy-constellation"),
        description: "Cross-corpus Louvain clusters, Swanson A-B-C bridges, UV Blacklight & 5-Zone Murals",
        actions: conPlugin
          ? [
              {
                label: "🌌 Open Constellation",
                run: () => conPlugin.activateView?.(),
              },
              {
                label: "⚙️ Settings",
                run: () => this.openPluginSettingsTab("taxonomy-constellation"),
              },
            ]
          : [],
      },
      {
        id: "citation-provenance",
        name: "Citation Provenance Auditor",
        layer: 4,
        installed: Boolean(citPlugin),
        version: citPlugin?.manifest?.version || "",
        registered: regMap.has("citation-provenance"),
        description: "Draft claim-to-quote provenance verification against Zotero & vault evidence",
        actions: citPlugin
          ? [
              {
                label: "🛡️ Audit Active Draft",
                run: () => {
                  const cmdId =
                    this.app?.commands?.commands?.["citation-provenance:audit-active-draft"]
                      ? "citation-provenance:audit-active-draft"
                      : Object.keys(this.app?.commands?.commands || {}).find((k) =>
                          /citation-provenance.*audit/i.test(k)
                        );
                  if (cmdId) this.app.commands.executeCommandById(cmdId);
                  else if (typeof citPlugin.auditActiveDraft === "function") citPlugin.auditActiveDraft();
                  else new Notice("Open a Markdown draft to run Citation Provenance audit.");
                },
              },
            ]
          : [],
      },
      {
        id: "vault-fleet-sync",
        name: "Vault Fleet Sync",
        layer: 5,
        layerLabel: "Multi-Vault",
        installed: Boolean(fleetPlugin),
        version: fleetPlugin?.manifest?.version || "",
        registered: regMap.has("vault-fleet-sync"),
        description:
          "Sync plugins, CSS snippets, themes, hotkeys & API keys across multiple Obsidian vaults (with opt-in Live Auto-Sync)",
        actions: fleetPlugin
          ? [
              {
                label: "🗂️ Open Fleet Matrix",
                tooltip: "Open Vault Fleet Sync matrix across your local vaults",
                run: () => {
                  if (typeof fleetPlugin.activateMatrixView === "function") {
                    fleetPlugin.activateMatrixView();
                  } else if (this.app?.commands?.executeCommandById) {
                    this.app.commands.executeCommandById("vault-fleet-sync:open-fleet-matrix");
                  }
                },
              },
              {
                label: "⚙️ Settings",
                run: () => this.openPluginSettingsTab(fleetPlugin.manifest?.id || "vault-fleet-sync"),
              },
            ]
          : [
              {
                label: "↗ Get Plugin",
                tooltip: "Learn about Vault Fleet Sync on GitHub (keep multiple research vaults in sync)",
                run: () => {
                  if (typeof window !== "undefined" && typeof window.open === "function") {
                    window.open("https://github.com/Asstrole/obsidian-vault-fleet-sync", "_blank", "noopener");
                  }
                },
              },
            ],
      },
    ];

    const knownIds = new Set(rows.map((r) => r.id));
    for (const [id, entry] of regMap.entries()) {
      if (knownIds.has(id)) continue;
      let extraActions = [];
      if (typeof entry.getActions === "function") {
        try {
          extraActions = entry.getActions() || [];
        } catch (_) {}
      }
      rows.push({
        id: entry.id,
        name: entry.name,
        layer: entry.layer,
        installed: true,
        version: entry.version,
        registered: true,
        description: "Registered via window.__researcherSuiteRegistry",
        actions: extraActions,
      });
    }
    rows.sort((a, b) => a.layer - b.layer || a.name.localeCompare(b.name));
    return rows;
  }

  openOwnSettingsTab() {
    this.openPluginSettingsTab(this.manifest?.id || "taxonomy-pdf-triage");
  }

  openPluginSettingsTab(pluginId) {
    try {
      const settingMgr = this.app?.setting;
      if (settingMgr && typeof settingMgr.open === "function") {
        settingMgr.open();
        if (pluginId && typeof settingMgr.openTabById === "function") {
          settingMgr.openTabById(pluginId);
        }
      }
    } catch (_) {}
  }

  revealVaultFileInExplorer(filePath) {
    const clean = String(filePath || "").trim();
    if (!clean) return false;
    if (typeof this.app?.showInFolder === "function") {
      try {
        this.app.showInFolder(clean);
        return true;
      } catch (_) {}
    }
    return false;
  }

  async saveColleagueShareKitToVault(
    pack,
    {
      format = "zip",
      includeQdc = true,
      includeHtml = true,
      includeJson = true,
      includeObjectives = true,
      includeMethodsBoilerplate = false,
      methodsMarkdown = "",
      extraPacks = [],
      notebookLMPrompts = [],
      selectedAssets = [],
      analyticsFiles = [],
      structuredLayout = false,
    } = {}
  ) {
    const baseFolder = normalizePath(String(this.settings.objectivesFolder || "_Research_Objectives").trim());
    const shareFolder = normalizePath(`${baseFolder}/Share_Kits`);
    await this.ensureFolder(shareFolder);
    const vaultName = this.app?.vault?.getName?.() || "";
    const dateISO = new Date().toISOString().slice(0, 10);

    if (format === "zip") {
      const preparedAssets = [];
      const textExts = new Set([".md", ".excalidraw.md", ".txt", ".csv", ".tsv", ".html", ".htm", ".svg", ".json", ".qdc", ".base"]);
      for (const a of Array.isArray(selectedAssets) ? selectedAssets : []) {
        if (!a || !a.path) continue;
        const tf = this.app.vault.getAbstractFileByPath(a.path);
        if (!(tf instanceof TFile)) continue;
        const extLow = String(a.ext || `.${tf.extension || ""}`).toLowerCase();
        try {
          if (textExts.has(extLow)) {
            const textContent = await this.app.vault.cachedRead(tf);
            preparedAssets.push({ fileName: a.fileName || tf.name, textContent });
          } else {
            const ab = await this.app.vault.readBinary(tf);
            preparedAssets.push({ fileName: a.fileName || tf.name, bytes: new Uint8Array(ab) });
          }
        } catch (_) {}
      }

      const bundle = CommandCenterCore.buildColleagueShareBundle(pack, {
        triageCore: TriageCore,
        dateISO,
        includeQdc,
        includeHtml,
        includeJson,
        includeObjectives,
        includeMethodsBoilerplate,
        methodsMarkdown,
        extraPacks,
        notebookLMPrompts,
        extraAssets: preparedAssets,
        analyticsFiles,
        structuredLayout,
        vaultName,
      });
      const fullPath = normalizePath(`${shareFolder}/${bundle.fileName}`);
      const existing = this.app.vault.getAbstractFileByPath(fullPath);
      const ab = bundle.zipBytes.buffer.slice(
        bundle.zipBytes.byteOffset,
        bundle.zipBytes.byteOffset + bundle.zipBytes.byteLength
      );
      let fileObj;
      if (existing instanceof TFile) {
        await this.app.vault.modifyBinary(existing, ab);
        fileObj = existing;
      } else {
        fileObj = await this.app.vault.createBinary(fullPath, ab);
      }
      fileObj._bundleMeta = bundle;
      return fileObj;
    }

    const { scrubbed } = CommandCenterCore.scrubForColleagueShare(pack, { vaultName });
    const stem = TriageCore.sanitizeFileName(scrubbed.name || "Methodology_Pack");
    if (format === "qdc") {
      const qdc = TriageCore.buildRefiQdaCodebookXML(
        { slots: scrubbed.palette },
        {
          activeProfiles: scrubbed.objectives,
          origin: scrubbed.name || "Researcher Suite Command Center",
          dateISO,
        }
      );
      return await this.writeVaultTextFileWithExt(shareFolder, `${stem}_${dateISO}`, ".qdc", qdc);
    }
    if (format === "html") {
      const html = CommandCenterCore.renderColleagueHandoutHTML(scrubbed, { dateISO });
      return await this.writeVaultTextFileWithExt(shareFolder, `${stem}_Handout_${dateISO}`, ".html", html);
    }
    const md = CommandCenterCore.formatStudyPackMD(scrubbed, { triageCore: TriageCore, dateISO });
    return await this.writeVaultMarkdownFile(shareFolder, `${stem}_Pack_${dateISO}`, md, { openAfter: true });
  }

  openProfileVaultSourcePicker(prof, onDone) {
    const mdFiles = this.app.vault
      .getMarkdownFiles()
      .filter((f) => !f.path.endsWith(".excalidraw.md"))
      .sort((a, b) => a.path.localeCompare(b.path));
    const existingIds = (prof.sources || []).filter((s) => s.path).map((s) => s.path);
    new MultiSelectContextSourceModal(this.app, {
      title: "📚 Attach Vault Note(s) as Framework Sources",
      objectiveName: prof.name || "Research Objective",
      placeholder: "Filter vault notes by title or folder…",
      existingIds,
      initialItems: mdFiles.map((f) => ({
        id: f.path,
        icon: "📝",
        title: f.basename,
        subtitle: f.path,
        raw: f,
      })),
      onAttachItems: async (picked) => {
        for (const item of picked) {
          if (item.raw) await this.attachVaultNoteToProfile(prof, item.raw);
        }
        if (typeof onDone === "function") onDone();
      },
    }).open();
  }

  openProfileZoteroSourcePicker(prof, onDone) {
    const existingIds = (prof.sources || []).map((s) => s.key || s.path).filter(Boolean);
    new MultiSelectContextSourceModal(this.app, {
      title: "🔎 Search & Attach Zotero Items",
      objectiveName: prof.name || "Research Objective",
      placeholder: "Type author, title, year, or keyword to query Zotero live…",
      emptyText: "No matching Zotero items or Zotero-linked literature notes found. Try a shorter surname or keyword.",
      existingIds,
      initialQuery: "",
      onSearch: async (q) => {
        try {
          const hits = await this.searchZoteroLocalItems(q);
          return {
            items: hits.map((h) => ({
              id: h.key,
              icon: h.itemType === "note" ? "📝" : "📚",
              title: h.label || h.title || h.key,
              subtitle: `${h.itemType === "note" ? "Zotero Note" : "Library Item"} · Key: ${h.key}`,
              raw: h,
            })),
            notice: hits.length ? "" : q ? "" : "Zotero Local API returned 0 recent items — type a keyword to search.",
            isError: false,
          };
        } catch (_) {
          // Graceful zero-error fallback: populate Zotero-linked Vault literature notes & explain Local API calmly
          const fallbackItems = this.searchVaultZoteroFallbackNotes(q);
          const zotRunning = await this.probeZoteroConnectorPing();
          const notice = zotRunning
            ? "ℹ Zotero Desktop is running, but its Local Read API is off — showing Zotero-linked Vault literature notes instead. (Enable 'Allow other applications on this computer to communicate with Zotero' in Zotero → Settings → Advanced for live Zotero DB search.)"
            : fallbackItems.length
            ? "ℹ Zotero Desktop (port 23119) is not reachable right now — showing your Zotero-linked Vault literature notes instead."
            : "ℹ Start Zotero Desktop (and enable Local API in Zotero → Settings → Advanced) to search your live Zotero library directly.";
          return { items: fallbackItems, notice, isError: false };
        }
      },
      onAttachItems: async (picked) => {
        for (const item of picked) {
          if (item.raw) await this.attachZoteroLocalItemToProfile(prof, item.raw);
          else if (item.fallbackFile) await this.attachVaultNoteToProfile(prof, item.fallbackFile);
        }
        if (typeof onDone === "function") onDone();
      },
    }).open();
  }


  // ── v1.16.0 Team & IRR (Cohen's / Fleiss' κ) ──────────────────────────────

  getCoderId() {
    return CommandCenterCore.normalizeCoderId(this.settings.coderId || "");
  }

  /** Derives a shared source key so each coder's copy of the same paper lines up. */
  deriveIrrSourceKey(file, fm) {
    const f = fm || {};
    const explicit = String(f.citekey || f.citationKey || f.zotero_key || f.zoteroKey || f.source || "").trim();
    if (explicit) return explicit.replace(/^@/, "");
    return String(file.basename || "")
      .replace(/\s*[([]\s*(?:coder[-_ ]?)?[A-Za-z0-9]{2,12}\s*[)\]]\s*$/i, "")
      .replace(/[-_ ]+coder[-_ ]?[A-Za-z0-9]{2,12}$/i, "")
      .trim();
  }

  /** Harvests coded spans from Markdown notes tagged #coder-<id> (frontmatter or inline). */
  async scanVaultNotesForCoderCodings() {
    const out = [];
    let notes = 0;
    const tax = this.resolveActiveTaxonomy();
    for (const file of this.app.vault.getMarkdownFiles()) {
      const cache = this.app.metadataCache.getFileCache(file) || {};
      const fm = cache.frontmatter || {};
      const fmTags = [].concat(fm.tags || fm.tag || []).map((t) => String(t));
      const inlineTags = (cache.tags || []).map((t) => String(t.tag || ""));
      const hasCoder =
        Boolean(fm.coder || fm.coder_id || fm.coderId) || fmTags.concat(inlineTags).some((t) => /^#?coder-[a-z0-9]{2,12}$/i.test(t.trim()));
      if (!hasCoder) continue;
      const content = await this.app.vault.cachedRead(file);
      const codings = CommandCenterCore.extractCodingsFromMarkdownNote(content, {
        sourceKey: this.deriveIrrSourceKey(file, fm),
        taxonomy: { slots: tax.slots },
      });
      if (codings.length) notes++;
      for (const c of codings) out.push(Object.assign({ notePath: file.path }, c));
    }
    return { codings: out, notes };
  }

  /** Picks a vault .json / .qdpx / .qde coding bundle and parses it (pure JS, no fs). */
  pickIrrBundleFile(onParsed) {
    const files = this.app.vault.getFiles().filter((f) => /\.(json|qdpx|qde)$/i.test(f.path));
    const items = files.map((f) => ({ id: f.path, label: f.path, file: f }));
    new SimpleItemPickerModal(this.app, items, "Pick a teammate coding bundle (.json / .qdpx / .qde)…", async (chosen) => {
      if (!chosen || !chosen.file) return;
      try {
        const tax = this.resolveActiveTaxonomy();
        const parsed = /\.qdpx$/i.test(chosen.file.path)
          ? CommandCenterCore.parseIrrCodingInput(new Uint8Array(await this.app.vault.readBinary(chosen.file)), { taxonomy: { slots: tax.slots }, triageCore: TriageCore })
          : CommandCenterCore.parseIrrCodingInput(await this.app.vault.read(chosen.file), { taxonomy: { slots: tax.slots }, triageCore: TriageCore });
        if (typeof onParsed === "function") onParsed(Object.assign({ fileName: chosen.file.name }, parsed));
      } catch (e) {
        new Notice(`Could not parse ${chosen.file.name}: ${e.message || e}`);
      }
    }).open();
  }

  async exportMyIrrCodingBundle(codings, { studyName = "" } = {}) {
    const coderId = this.getCoderId();
    if (!coderId) {
      new Notice("Set your Coder ID in Taxonomy Triage settings first.");
      return null;
    }
    const mine = (codings || []).filter((c) => c.coderId === coderId);
    const bundle = CommandCenterCore.buildIrrCodingBundle({ coderId, codings: mine, studyName });
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    return this.writeVaultTextFileWithExt(folder, `IRR Coding Bundle — ${coderId.toUpperCase()}`, ".json", JSON.stringify(bundle, null, 2), { openAfter: false });
  }

  async exportIrrConfusionMatrixSvg(svgRes) {
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    return this.writeVaultTextFileWithExt(folder, svgRes.fileName.replace(/\.svg$/i, ""), ".svg", svgRes.svg, { openAfter: true });
  }

  getIrrAdjudications(key = "vault") {
    const map = this.settings.irrAdjudications && typeof this.settings.irrAdjudications === "object" ? this.settings.irrAdjudications : {};
    return Array.isArray(map[key]) ? map[key] : [];
  }

  async saveIrrAdjudications(records, key = "vault") {
    if (!this.settings.irrAdjudications || typeof this.settings.irrAdjudications !== "object") this.settings.irrAdjudications = {};
    this.settings.irrAdjudications[key] = (Array.isArray(records) ? records : []).slice(-2000);
    await this.saveSettings();
  }

  async saveIrrAdjudicationLogNote({ irr, records = [], apaParagraph = "", studyName = "" } = {}) {
    const lines = [
      "---",
      "tags:",
      "  - irr-adjudication",
      "  - taxonomy-triage",
      "---",
      "",
      `# 👥 IRR Adjudication Log${studyName ? `: ${studyName}` : ""}`,
      "",
      irr ? `> **${irr.methodLabel || "IRR"}** κ = ${irr.kappa == null ? "n/a" : irr.kappa.toFixed(3)} (${irr.label}) · ${irr.N_coders} coders · ${irr.N_units} units · agreement ${irr.percentAgreement == null ? "n/a" : irr.percentAgreement.toFixed(1)}%` : "",
      "",
      "## APA 7 Reliability Paragraph",
      "",
      apaParagraph,
      "",
      "## Consensus Decisions",
      "",
      "| Unit | Quote | Coder slots | Consensus | Rationale | By | Date |",
      "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
      ...records.map((r) =>
        `| ${r.unitId} | ${String(r.quote || "").replace(/\|/g, "/").replace(/\s+/g, " ").slice(0, 240)} | ${Object.entries(r.ratings || {}).map(([c, sl]) => `${c.toUpperCase()}: ${sl}`).join(", ")} | ${r.consensusSlot} | ${String(r.rationale || "").replace(/\|/g, "/")} | ${r.adjudicatedBy || ""} | ${String(r.dateISO || "").slice(0, 10)} |`
      ),
      "",
    ];
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    return this.writeVaultMarkdownFile(folder, `IRR Adjudication Log — ${studyName || "Team"} (${new Date().toISOString().slice(0, 10)})`, lines.join("\n"), { openAfter: true });
  }

  openVaultFileForCommandCenterDiff(onChoose) {
    const allFiles = (this.app.vault.getFiles ? this.app.vault.getFiles() : []).filter((f) =>
      /\.(md|qdc|qdpx|json|zip)$/i.test(f.path) && !/\.excalidraw\.md$/i.test(f.path)
    );
    const items = allFiles.map((f) => ({ id: f.path, label: f.path, file: f }));
    new SimpleItemPickerModal(
      this.app,
      items,
      "Pick a vault .md, .qdc, .qdpx, .json, or .zip pack to diff…",
      (chosen) => {
        if (chosen && chosen.file && typeof onChoose === "function") onChoose(chosen.file);
      }
    ).open();
  }

  // ── v1.15.0 Run Provenance Ledger (`tpt-run-v1`) & Surgical Pass-2 Re-Synthesis ──

  computePaletteHash(taxonomy) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : CommandCenterCore.DEFAULT_SLOTS)
      .map((s) => ({ num: String(s.num), hex: String(s.hex || "").toUpperCase(), label: String(s.label || "") }));
    return CommandCenterCore.fnv1aHash(JSON.stringify(slots));
  }

  extractLensHitsFromSynthesis(synthesis) {
    const out = [];
    const seen = new Set();
    const push = (name) => {
      const s = String(name || "").trim();
      if (!s || seen.has(s.toLowerCase())) return;
      seen.add(s.toLowerCase());
      out.push(s);
    };
    const blocks = Array.isArray(synthesis?.projectConnectionsList)
      ? synthesis.projectConnectionsList
      : synthesis?.projectConnections
      ? [synthesis.projectConnections]
      : [];
    for (const blk of blocks) {
      for (const it of Array.isArray(blk?.items) ? blk.items : []) {
        if (it && it.lens) push(it.lens);
      }
    }
    return out;
  }

  mergeRunHistories(indexRuns, noteRuns) {
    const map = new Map();
    const order = [];
    const pushAll = (arr) => {
      for (const r of Array.isArray(arr) ? arr : []) {
        if (!r || typeof r !== "object") continue;
        const norm = CommandCenterCore.createRunLedgerEntry(r);
        if (!map.has(norm.runId)) {
          map.set(norm.runId, norm);
          order.push(norm.runId);
        } else {
          // Prefer entry with richer summarySnapshot
          const prev = map.get(norm.runId);
          if (!prev.summarySnapshot && norm.summarySnapshot) map.set(norm.runId, norm);
        }
      }
    };
    pushAll(noteRuns);
    pushAll(indexRuns);
    return order
      .map((id) => map.get(id))
      .sort((a, b) => {
        const va = parseInt(String(a.version || "v0").replace(/^v/i, ""), 10) || 0;
        const vb = parseInt(String(b.version || "v0").replace(/^v/i, ""), 10) || 0;
        return va - vb || String(a.timestampISO || "").localeCompare(String(b.timestampISO || ""));
      });
  }

  async getRunHistoryForFile(fileOrPath) {
    const file =
      fileOrPath instanceof TFile
        ? fileOrPath
        : typeof fileOrPath === "string"
        ? this.app.vault.getAbstractFileByPath(fileOrPath)
        : fileOrPath && fileOrPath.path
        ? this.app.vault.getAbstractFileByPath(fileOrPath.path)
        : null;
    const key = file ? normalizePath(file.path) : normalizePath(String((fileOrPath && fileOrPath.path) || fileOrPath || ""));
    const indexRuns =
      this.settings.runLedger && key && Array.isArray(this.settings.runLedger[key])
        ? this.settings.runLedger[key]
        : [];
    let noteRuns = [];
    if (file instanceof TFile && this.app?.vault?.cachedRead) {
      try {
        const content = await this.app.vault.cachedRead(file);
        noteRuns = CommandCenterCore.parseRunLedgerBlock(content);
      } catch (_) {}
    }
    return this.mergeRunHistories(indexRuns, noteRuns);
  }

  async recordRunLedgerForFile(
    noteFile,
    {
      plan = null,
      synthesis = null,
      taxonomy = null,
      cfg = null,
      modelTier = "bulk",
      activeProfiles = [],
      readingTier = "",
      audit = null,
      pass2Only = false,
      outputAssets = [],
      summaryBlock = "",
      restoredFromRunId = "",
    } = {}
  ) {
    if (!(noteFile instanceof TFile)) return null;
    const pathKey = normalizePath(noteFile.path);
    const tax = taxonomy || this.resolveActiveTaxonomy();
    const resolvedCfg = cfg || this.getLlmConfig(modelTier);
    const existing = await this.getRunHistoryForFile(noteFile);

    let capturedBlock = String(summaryBlock || "").trim();
    if (!capturedBlock && this.app?.vault?.cachedRead) {
      try {
        const curText = await this.app.vault.cachedRead(noteFile);
        const startIdx = curText.indexOf("<!-- TAXONOMY_TRIAGE_SUMMARY_START -->");
        const endIdx = curText.indexOf("<!-- TAXONOMY_TRIAGE_SUMMARY_END -->");
        if (startIdx !== -1 && endIdx > startIdx) {
          capturedBlock = curText.slice(startIdx, endIdx + "<!-- TAXONOMY_TRIAGE_SUMMARY_END -->".length);
        }
      } catch (_) {}
    }

    const bySlot = (plan && plan.stats && plan.stats.bySlot) || (audit && audit.bySlot) || {};
    if (!Object.keys(bySlot).length && plan && Array.isArray(plan.highlights)) {
      for (const h of plan.highlights) {
        if (h && h.slot != null) {
          const k = String(h.slot);
          bySlot[k] = (bySlot[k] || 0) + 1;
        }
      }
    }

    const entryInput = {
      provider: resolvedCfg.provider || "",
      model: resolvedCfg.model || "",
      modelTier: resolvedCfg.tier || modelTier || "bulk",
      paletteHash: this.computePaletteHash(tax),
      objectiveSnapshots: (Array.isArray(activeProfiles) ? activeProfiles : []).map((p) => ({
        id: p.id,
        name: p.name,
        version: p.version || "1.0",
        color: p.color,
      })),
      pass1Verified: Array.isArray(plan?.highlights) ? plan.highlights.length : Number(audit?.verified || 0),
      pass1Dropped: Array.isArray(plan?.skipped) ? plan.skipped.length : Number(audit?.skipped || 0),
      bySlot,
      readingTier: readingTier || "",
      thesis: String(synthesis?.thesis || "").trim(),
      lensHits: this.extractLensHitsFromSynthesis(synthesis),
      auditHealth: audit ? audit.summaryBadge || audit.status || "" : "",
      outputAssets,
      pass2Only: Boolean(pass2Only),
      restoredFromRunId: restoredFromRunId || undefined,
      summarySnapshot:
        capturedBlock || synthesis?.thesis
          ? {
              thesis: String(synthesis?.thesis || "").trim(),
              summaryBlock: capturedBlock,
              projectConnectionsList: Array.isArray(synthesis?.projectConnectionsList)
                ? synthesis.projectConnectionsList
                : [],
            }
          : undefined,
    };

    const nextRuns = CommandCenterCore.appendRunLedgerEntry(existing, entryInput);
    const latestEntry = nextRuns[nextRuns.length - 1];

    // Upsert compact ledger comment into the note (outside SUMMARY_START/END so summary upserts preserve it!)
    if (this.app?.vault?.process) {
      await this.app.vault.process(noteFile, (cur) => CommandCenterCore.upsertRunLedgerBlock(cur, nextRuns));
    }

    // Store in compact plugin index (capped at 250 papers)
    if (!this.settings.runLedger || typeof this.settings.runLedger !== "object") {
      this.settings.runLedger = {};
    }
    this.settings.runLedger[pathKey] = nextRuns;
    const keys = Object.keys(this.settings.runLedger);
    if (keys.length > 250) {
      for (const oldKey of keys.slice(0, keys.length - 250)) {
        delete this.settings.runLedger[oldKey];
      }
    }
    await this.saveSettings();
    return latestEntry;
  }

  async estimatePass2SavingsForFile(fileOrPath) {
    const file =
      fileOrPath instanceof TFile
        ? fileOrPath
        : this.app.vault.getAbstractFileByPath(String((fileOrPath && fileOrPath.path) || fileOrPath || ""));
    if (!(file instanceof TFile)) {
      return CommandCenterCore.estimatePass2TokenSavings(0, 0);
    }
    const content = await this.app.vault.cachedRead(file);
    const taxonomy = this.resolveActiveTaxonomy();
    const groupsRaw = VisualBookCore.extractMarkdownHighlightsForOfflineBook(content, taxonomy, {
      fallbackLinkUrl: `[[${file.path}]]`,
    });
    const groups = Array.isArray(groupsRaw) ? groupsRaw : groupsRaw?.groups || [];
    let quotesChars = 0;
    let quoteCount = 0;
    for (const g of groups) {
      for (const q of g.quotes || []) {
        quotesChars += String(q.text || "").length + String(q.reason || "").length;
        quoteCount++;
      }
    }
    // Estimate original full-PDF Pass 1 text size conservatively (~42k chars typical 15-page PDF or 6× quote text)
    const estPass1Chars = Math.max(content.length * 2, quotesChars * 7, quoteCount > 0 ? 36000 : 0);
    const est = CommandCenterCore.estimatePass2TokenSavings(estPass1Chars, quotesChars);
    return Object.assign({}, est, { quoteCount });
  }

  async runSurgicalPass2Resynthesis(
    fileOrPath,
    { tier = "bulk", regenerateVisuals = false, activeProfileIds = null } = {}
  ) {
    const file =
      fileOrPath instanceof TFile
        ? fileOrPath
        : this.app.vault.getAbstractFileByPath(String((fileOrPath && fileOrPath.path) || fileOrPath || ""));
    if (!(file instanceof TFile)) {
      throw new Error("Target triaged note not found in vault.");
    }
    const cfg = this.getTierLlmConfig(tier);
    this.ensureLlmReady(cfg);
    if (cfg.fallbackUsed) {
      new Notice(`⚡ ${cfg.fallbackReason}`);
    }

    const taxonomy = this.resolveActiveTaxonomy();
    const rawContent = await this.app.vault.read(file);
    const fmCache = this.app.metadataCache?.getFileCache?.(file)?.frontmatter || {};
    const sourcePdfRaw = String(fmCache["source-pdf"] || "").trim();
    const pdfMatch = /\[\[([^\]]+?)\]\]/.exec(sourcePdfRaw);
    const linkedPdfPath = pdfMatch ? pdfMatch[1].split("|")[0].trim() : "";
    const linkedPdfFile = linkedPdfPath ? this.app.vault.getAbstractFileByPath(linkedPdfPath) : null;

    const groupsRaw = VisualBookCore.extractMarkdownHighlightsForOfflineBook(rawContent, taxonomy, {
      fallbackLinkUrl: linkedPdfPath ? `[[${linkedPdfPath}]]` : `[[${file.path}]]`,
    });
    const groups = Array.isArray(groupsRaw) ? groupsRaw : groupsRaw?.groups || [];
    const highlights = [];
    const bySlot = {};
    let idx = 0;
    for (const g of groups) {
      const slotNum = String(g.slot?.num || "1");
      if (!/^[1-9]$/.test(slotNum)) continue;
      for (const q of g.quotes || []) {
        const pageNum = Math.max(1, parseInt(String(q.pageLabel || "1").replace(/[^\d]/g, ""), 10) || 1);
        idx++;
        highlights.push({
          id: `reuse_${idx}`,
          slot: slotNum,
          pageIndex: pageNum - 1,
          pageLabel: q.pageLabel || String(pageNum),
          text: q.text,
          reason: q.reason || "",
          linkUrl: String(q.linkUrl || "").trim(),
          rects: [],
          sortIndex: "",
        });
        bySlot[slotNum] = (bySlot[slotNum] || 0) + 1;
      }
    }
    if (!highlights.length) {
      throw new Error("No existing verified Pass 1 highlights found in this note to re-synthesize.");
    }

    const maxPage = highlights.reduce((m, h) => Math.max(m, (h.pageIndex || 0) + 1), 0);
    const plan = {
      pagesScanned: maxPage,
      chunks: 0,
      highlights,
      skipped: [],
      takeaways: [],
      reusedExisting: true,
      stats: { verified: highlights.length, skipped: 0, bySlot, droppedTakeaways: 0, autoHealedChunks: 0 },
    };

    const activeProfiles = Array.isArray(activeProfileIds)
      ? this.getActiveResearchProfiles(activeProfileIds)
      : this.getActiveResearchProfiles();
    const includeSlots = (taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num));
    const docTitle = file.basename.replace(/\s*AI Taxonomy Summary$/i, "").trim() || file.basename;

    const synthesis = await this.runOptionalSynthesis({
      cfg,
      title: docTitle,
      plan,
      taxonomy,
      includeSlots,
      activeProfiles,
      quiet: true,
    });
    const audit = TriageCore.auditTriagePlan(plan, { taxonomy, synthesis, activeProfiles });
    plan.audit = audit;
    const readingTier = TriageCore.computeReadingTier(plan, { synthesis, activeProfiles, audit, taxonomy });

    this.syncBodyCssVars(
      synthesis.projectConnectionsList?.length ? synthesis.projectConnectionsList : activeProfiles
    );

    const linkFor = (h) => {
      if (h && typeof h.linkUrl === "string" && /^zotero:\/\//i.test(h.linkUrl)) {
        return `[p. ${h.pageLabel || h.pageIndex + 1}](${h.linkUrl})`;
      }
      if (linkedPdfFile instanceof TFile && this.app.fileManager?.generateMarkdownLink) {
        return this.app.fileManager.generateMarkdownLink(
          linkedPdfFile,
          file.path,
          `#page=${h.pageIndex + 1}`,
          `p. ${h.pageLabel}`
        );
      }
      return linkedPdfPath
        ? `[[${linkedPdfPath}#page=${h.pageIndex + 1}|p. ${h.pageLabel}]]`
        : `[[${file.path}|p. ${h.pageLabel || "Note"}]]`;
    };

    let visualLinks = [];
    if (regenerateVisuals) {
      const noteMeta = this.extractMetadataFromNote(file, docTitle);
      const vbInput = VisualBookCore.buildVisualBookFromPlan({
        plan,
        taxonomy,
        title: noteMeta.title || docTitle,
        subtitle: noteMeta.subtitle || file.path,
        citekey: noteMeta.citekey,
        citation: noteMeta.citation,
        sourceNotePath: file.path,
        pdfPath: linkedPdfPath || "",
        zoteroParentKey: noteMeta.zoteroKey || "",
        zoteroLibPath: "library",
        thesis: synthesis.thesis,
        modelLabel: `${cfg.provider} (${cfg.model})`,
        dateISO: new Date().toISOString().slice(0, 10),
        diagram: this.settings.visualBookGenerateDiagram !== false ? synthesis.diagram : null,
        projectConnections: synthesis.projectConnections,
        projectConnectionsList: synthesis.projectConnectionsList,
        taxonomyKeySlots: taxonomy.slots,
        objectiveBriefs: activeProfiles,
        includeTaxonomyKey: Boolean(this.settings.visualBookIncludeTaxonomyKey),
        includeObjectiveBrief: Boolean(this.settings.visualBookIncludeObjectiveBrief),
        includeSlots,
        linkFor,
      });
      const vbRes = await this.generateAndSaveVisualBook({
        vbInput,
        layout: this.settings.visualBookLayout || "bento",
        theme: this.settings.visualBookTheme || "auto",
        includeTaxonomyKey: Boolean(this.settings.visualBookIncludeTaxonomyKey),
        includeObjectiveBrief: Boolean(this.settings.visualBookIncludeObjectiveBrief),
        sourceNote: file,
        zCtx: null,
        titleMeta: noteMeta,
        generateExcalidraw: true,
        generatePdf: Boolean(this.settings.visualBookAlsoExportPdf),
        openAfter: false,
        quiet: true,
        nonInteractive: true,
      });
      visualLinks = vbRes?.visualLinks || [];
    }

    const mdSummary = TriageCore.formatObsidianSummary(plan, taxonomy, {
      title: docTitle,
      provider: cfg.provider,
      model: cfg.model,
      includeSlots,
      projectConnections: synthesis.projectConnections,
      projectConnectionsList: synthesis.projectConnectionsList,
      activeProfiles,
      audit,
      includeTaxonomyKey: this.settings.noteIncludeTaxonomyKey || "off",
      includeObjectiveBrief: this.settings.noteIncludeObjectiveBrief || "off",
      visualLinks,
      linkFor,
    });

    await this.app.vault.process(file, (cur) => {
      const next = TriageCore.upsertSummaryBlock(cur, mdSummary);
      if (next !== null) return next;
      return cur ? `${cur.replace(/\s+$/, "")}\n\n${mdSummary}\n` : `${mdSummary}\n`;
    });

    if (this.settings.hydrateFrontmatter !== false) {
      try {
        const mRow = TriageCore.extractLiteratureMatrixRow(
          {
            title: docTitle,
            verified: highlights.length,
            bySlot,
            audit,
            tier: readingTier,
            plan,
            synthesis,
          },
          { taxonomy, activeProfiles }
        );
        await this.hydrateNoteFrontmatter(file, mRow);
      } catch (_) {}
    }

    const entry = await this.recordRunLedgerForFile(file, {
      plan,
      synthesis,
      taxonomy,
      cfg,
      modelTier: cfg.tier || tier,
      activeProfiles,
      readingTier,
      audit,
      pass2Only: true,
      summaryBlock: mdSummary,
      outputAssets: visualLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
    });
    const runs = await this.getRunHistoryForFile(file);
    const tokenSavings = await this.estimatePass2SavingsForFile(file);
    return { entry, runs, synthesis, plan, tokenSavings, cfg };
  }

  async restoreRunSnapshotForFile(fileOrPath, runId) {
    const file =
      fileOrPath instanceof TFile
        ? fileOrPath
        : this.app.vault.getAbstractFileByPath(String((fileOrPath && fileOrPath.path) || fileOrPath || ""));
    if (!(file instanceof TFile)) throw new Error("Target note not found in vault.");
    const runs = await this.getRunHistoryForFile(file);
    const target = runs.find((r) => r.runId === runId);
    if (!target) throw new Error(`Historical run not found: ${runId}`);

    const rawBlock = target.summarySnapshot && target.summarySnapshot.summaryBlock ? target.summarySnapshot.summaryBlock : "";
    const block = CommandCenterCore.isCompleteSummaryBlock(rawBlock) ? rawBlock : "";
    if (block) {
      await this.app.vault.process(file, (cur) => {
        const next = TriageCore.upsertSummaryBlock(cur, block);
        return next !== null ? next : `${cur.replace(/\s+$/, "")}\n\n${block}\n`;
      });
    } else if (target.thesis) {
      // Restore thesis into frontmatter cleanly if full summary block was omitted/oversized
      await this.app.vault.process(file, (cur) =>
        TriageCore.upsertFrontmatterProperties(cur, {
          tpt_thesis: target.thesis,
          tpt_reading_tier: target.readingTier || "",
        })
      );
    }

    const taxonomy = this.resolveActiveTaxonomy();
    const restoredEntry = await this.recordRunLedgerForFile(file, {
      plan: {
        highlights: new Array(target.pass1Verified || 0),
        skipped: new Array(target.pass1Dropped || 0),
        stats: { bySlot: target.bySlot || {} },
      },
      synthesis: {
        thesis: target.thesis || "",
        projectConnectionsList: target.summarySnapshot?.projectConnectionsList || [],
      },
      taxonomy,
      cfg: { provider: target.provider, model: target.model, tier: target.modelTier },
      modelTier: target.modelTier || "bulk",
      activeProfiles: target.objectiveSnapshots || [],
      readingTier: target.readingTier || "",
      audit: { summaryBadge: target.auditHealth || "", bySlot: target.bySlot || {}, verified: target.pass1Verified || 0 },
      pass2Only: true,
      summaryBlock: block,
      restoredFromRunId: target.runId,
    });
    const nextRuns = await this.getRunHistoryForFile(file);
    return { restoredEntry, runs: nextRuns, restoredFrom: target };
  }

  openRunHistoryDiffModal(fileOrPath, { onUpdated = null } = {}) {
    const file =
      fileOrPath instanceof TFile
        ? fileOrPath
        : this.app.vault.getAbstractFileByPath(String((fileOrPath && fileOrPath.path) || fileOrPath || ""));
    if (!(file instanceof TFile)) {
      new Notice("No vault Markdown note found for Run History.");
      return;
    }
    new RunHistoryDiffModal(this.app, this, file, { onUpdated }).open();
  }

  // ── v1.15.0 Authoring Studio 2.0 (Distill · Scaffold · Critique · Neoteric) ──

  async collectAuthoringSources(draft, { maxSources = 8 } = {}) {
    const out = [];
    const list = Array.isArray(draft?.sources) ? draft.sources.slice(0, maxSources) : [];
    for (const src of list) {
      if (!src) continue;
      let text = String(src.excerpt || "").trim();
      if (src.kind === "obsidian-note" && src.path) {
        const f = this.app.vault.getAbstractFileByPath(src.path);
        if (f instanceof TFile) {
          try {
            const full = await this.app.vault.cachedRead(f);
            text = String(full || "").replace(/^---[\s\S]*?---\s*/, "").trim();
          } catch (_) {}
        }
      }
      out.push({
        title: src.title || src.path || src.key || "Reference Source",
        citekey: src.citekey || "",
        text: text.slice(0, 5200),
      });
    }
    return out;
  }

  async collectCorpusInsightsForAuthoring(draft) {
    const allProfs = CommandCenterCore.normalizeCommandCenterObjectives(this.settings.researchProfiles);
    const siblingObjectives = allProfs.filter((p) => !p.archived && p.id !== draft?.id);
    const corpusStats = { totalPapers: 0, totalPassages: 0, underSaturatedLenses: [] };
    const slot7Gaps = [];
    const constellationBridges = [];

    try {
      const assets = Array.isArray(this._lastVaultResearchAssets) ? this._lastVaultResearchAssets : [];
      const scanned = await this.scanVaultCorpusForSaturation();
      const papers = Array.isArray(scanned) ? scanned : Array.isArray(scanned?.items) ? scanned.items : [];
      corpusStats.totalPapers = papers.length;
      corpusStats.totalPassages = papers.reduce((a, p) => a + Number(p.verified || p.totalHighlights || 0), 0);
      if (draft) {
        const sat = CommandCenterCore.computeObjectiveSaturation(draft, papers);
        if (Array.isArray(sat?.uncoveredLenses)) {
          corpusStats.underSaturatedLenses = sat.uncoveredLenses.slice(0, 8);
        }
      }
      for (const p of papers.slice(0, 20)) {
        const gapsArr = Array.isArray(p.openGaps) ? p.openGaps : Array.isArray(p.gaps) ? p.gaps : [];
        for (const g of gapsArr) {
          const clean = String(g || "").trim();
          if (clean && slot7Gaps.length < 10) slot7Gaps.push(`${p.title || p.citekey || "Paper"}: ${clean}`);
        }
      }
      for (const a of assets.filter((x) => x.category === "constellation").slice(0, 3)) {
        const f = this.app.vault.getAbstractFileByPath(a.path);
        if (f instanceof TFile) {
          const txt = await this.app.vault.cachedRead(f);
          const lines = txt.split(/\r?\n/).filter((ln) => /bridge|clash|tension|swanson|contradict/i.test(ln)).slice(0, 4);
          for (const ln of lines) {
            if (constellationBridges.length < 8) constellationBridges.push(ln.replace(/^[-*#>\s]+/, "").trim().slice(0, 220));
          }
        }
      }
    } catch (_) {}

    return { siblingObjectives, corpusStats, slot7Gaps, constellationBridges };
  }

  async runAuthoringDistill(draft, { tier = "bulk", language = "English" } = {}) {
    const cfg = this.getTierLlmConfig(tier);
    this.ensureLlmReady(cfg);
    const sources = await this.collectAuthoringSources(draft);
    const prompt = CommandCenterCore.buildFullObjectiveDistillPrompt(sources, {
      existingObjective: draft,
      language,
    });
    const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian);
    const parsed = CommandCenterCore.parseFullObjectiveDistillResponse(raw, {
      fallbackName: draft?.name || "Distilled Research Objective",
    });
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async runAuthoringScaffold(draft, { tier = "bulk", pinnedSlots = {} } = {}) {
    const cfg = this.getTierLlmConfig(tier);
    this.ensureLlmReady(cfg);
    const sources = await this.collectAuthoringSources(draft);
    const prompt = CommandCenterCore.buildFillInBlankScaffoldPrompt(sources, {
      existingObjective: draft,
      pinnedSlots,
    });
    const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian);
    const parsed = CommandCenterCore.parseFillInBlankScaffoldResponse(raw, { pinnedSlots });
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async runAuthoringCritique(draft, { tier = "bulk" } = {}) {
    const cfg = this.getTierLlmConfig(tier);
    this.ensureLlmReady(cfg);
    const sources = await this.collectAuthoringSources(draft);
    const { siblingObjectives, corpusStats } = await this.collectCorpusInsightsForAuthoring(draft);
    const prompt = CommandCenterCore.buildObjectiveCritiquePrompt(draft, sources, {
      siblingObjectives,
      corpusStats,
    });
    const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian);
    const parsed = CommandCenterCore.parseObjectiveCritiqueResponse(raw);
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async runAuthoringNeoteric(draft, { tier = "frontier" } = {}) {
    const cfg = this.getTierLlmConfig(tier);
    this.ensureLlmReady(cfg);
    const sources = await this.collectAuthoringSources(draft);
    const { slot7Gaps, constellationBridges } = await this.collectCorpusInsightsForAuthoring(draft);
    const prompt = CommandCenterCore.buildNeotericAvenuesPrompt(draft, sources, {
      slot7Gaps,
      constellationBridges,
    });
    const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian);
    const parsed = CommandCenterCore.parseNeotericAvenuesResponse(raw);
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async saveForkedNeotericObjective(avenue, baseObjective) {
    const forked = CommandCenterCore.forkNeotericAsObjective(avenue, baseObjective);
    const objFolder = normalizePath(String(this.settings.objectivesFolder || "_Research_Objectives").trim());
    await this.ensureFolder(objFolder);
    const fileStem = forked.fileName.replace(/\.md$/i, "");
    const file = await this.writeVaultMarkdownFile(objFolder, fileStem, forked.markdown, { openAfter: false });

    const normProfile = CommandCenterCore.normalizeCommandCenterObjective(forked, 0);
    normProfile.lastSavedHash = CommandCenterCore.computeObjectiveContentHash(normProfile);
    const list = CommandCenterCore.normalizeCommandCenterObjectives(this.settings.researchProfiles);
    list.unshift(normProfile);
    this.settings.researchProfiles = list;
    await this.saveSettings();
    new Notice(`🧬 Forked experimental objective to ${file.path}`);
    return { profile: normProfile, file, forked };
  }
}

class RunHistoryDiffModal extends Modal {
  constructor(app, plugin, noteFile, { onUpdated = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.noteFile = noteFile;
    this.onUpdated = onUpdated;
    this.runs = [];
    this.diffAId = "";
    this.diffBId = "";
    this.selectedTier = plugin.getFrontierTierInfo().defaultHighCognitionTier;
    this.regenVisuals = false;
    this.busy = false;
    this.tokenSavings = null;
  }

  async onOpen() {
    this.modalEl?.addClass?.("tpt-cc-run-modal");
    this.runs = await this.plugin.getRunHistoryForFile(this.noteFile);
    this.tokenSavings = await this.plugin.estimatePass2SavingsForFile(this.noteFile);
    if (this.runs.length >= 2) {
      this.diffAId = this.runs[this.runs.length - 2].runId;
      this.diffBId = this.runs[this.runs.length - 1].runId;
    } else if (this.runs.length === 1) {
      this.diffAId = this.runs[0].runId;
      this.diffBId = this.runs[0].runId;
    }
    this.render();
  }

  render() {
    const { contentEl } = this;
    contentEl.empty();

    const head = contentEl.createDiv({ cls: "tpt-cc-run-head" });
    head.createEl("h2", { text: `🕰️ Run History & Surgical Pass-2 Re-Synthesis` });
    head.createDiv({ cls: "tpt-cc-muted", text: `${this.noteFile.basename} (${this.noteFile.path})` });

    // Surgical Pass-2 Re-Synthesize Action Bar
    const tierInfo = this.plugin.getFrontierTierInfo();
    const actionBox = contentEl.createDiv({ cls: "tpt-cc-callout tpt-cc-run-resynth-bar" });
    const topRow = actionBox.createDiv({ cls: "tpt-cc-field-head" });
    const leftInfo = topRow.createDiv();
    leftInfo.createDiv({ cls: "tpt-cc-item-name", text: "🔄 1-Click Surgical Pass-2 Re-Synthesize" });
    const estText = this.tokenSavings && this.tokenSavings.quoteCount > 0
      ? `Reuses ${this.tokenSavings.quoteCount} verified Pass-1 quote${this.tokenSavings.quoteCount === 1 ? "" : "s"} (zero PDF re-extraction · ${this.tokenSavings.label} · ~${this.tokenSavings.pass2Tokens} tok)`
      : "Reuses existing verified highlights in note (zero PDF re-extraction)";
    leftInfo.createDiv({ cls: "tpt-cc-muted", text: estText });

    const tierPill = topRow.createDiv({ cls: "tpt-cc-tier-pill" });
    const stdBtn = tierPill.createEl("button", {
      type: "button",
      cls: `tpt-cc-tier-btn${this.selectedTier === "bulk" ? " is-active is-bulk" : ""}`,
      text: `⚡ Standard (${tierInfo.bulk.model})`,
    });
    stdBtn.addEventListener("click", () => {
      this.selectedTier = "bulk";
      this.render();
    });
    const frBtn = tierPill.createEl("button", {
      type: "button",
      cls: `tpt-cc-tier-btn${this.selectedTier === "frontier" ? " is-active is-frontier" : ""}`,
      text: tierInfo.frontierConfigured ? `🧠 Frontier (${tierInfo.frontier.model})` : "🧠 Frontier (Fallback)",
    });
    setObsTip(
      frBtn,
      tierInfo.frontierConfigured
        ? `Escalate Pass-2 synthesis to ${tierInfo.frontier.provider} · ${tierInfo.frontier.model}`
        : "Frontier tier not configured in Settings — will fall back gracefully to Standard model"
    );
    frBtn.addEventListener("click", () => {
      this.selectedTier = "frontier";
      this.render();
    });

    const ctlRow = actionBox.createDiv({ cls: "tpt-cc-btn-row tpt-cc-run-ctl-row" });
    const visLbl = ctlRow.createEl("label", { cls: "tpt-cc-inline-chk" });
    const visCb = visLbl.createEl("input", { type: "checkbox" });
    visCb.checked = this.regenVisuals;
    visCb.addEventListener("change", () => {
      this.regenVisuals = visCb.checked;
    });
    visLbl.createSpan({ text: "Also regenerate Visual Book" });

    const runBtn = ctlRow.createEl("button", {
      type: "button",
      cls: "mod-cta tpt-cc-mini-btn",
      text: this.busy ? "Synthesizing Pass 2…" : "🔄 Surgical Pass-2 Re-Synthesize",
    });
    runBtn.disabled = this.busy;
    runBtn.addEventListener("click", async () => {
      this.busy = true;
      this.render();
      try {
        const res = await this.plugin.runSurgicalPass2Resynthesis(this.noteFile, {
          tier: this.selectedTier,
          regenerateVisuals: this.regenVisuals,
        });
        this.runs = res.runs;
        if (this.runs.length >= 2) {
          this.diffAId = this.runs[this.runs.length - 2].runId;
          this.diffBId = this.runs[this.runs.length - 1].runId;
        } else if (this.runs.length === 1) {
          this.diffAId = this.runs[0].runId;
          this.diffBId = this.runs[0].runId;
        }
        new Notice(`🔄 Surgical Pass-2 Re-Synthesis saved (${res.entry.version} · ${res.cfg.model}).`);
        if (typeof this.onUpdated === "function") this.onUpdated();
      } catch (e) {
        new Notice(`Surgical Re-Synthesis failed: ${e.message}`);
      } finally {
        this.busy = false;
        this.render();
      }
    });

    // Version Timeline
    contentEl.createEl("h3", { cls: "tpt-cc-subhead", text: `Version Timeline (${this.runs.length} recorded run${this.runs.length === 1 ? "" : "s"})` });
    if (!this.runs.length) {
      contentEl.createDiv({
        cls: "tpt-cc-empty",
        text: "No tpt-run-v1 entries recorded on this note yet. Click “🔄 Surgical Pass-2 Re-Synthesize” above to create v1 cleanly from its existing verified highlights.",
      });
      return;
    }

    const timeline = contentEl.createDiv({ cls: "tpt-cc-run-timeline" });
    for (const run of [...this.runs].reverse()) {
      const card = timeline.createDiv({ cls: "tpt-cc-run-card" });
      const row = card.createDiv({ cls: "tpt-cc-field-head" });
      const left = row.createDiv({ cls: "tpt-cc-title-line" });
      left.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-accent", text: run.version });
      left.createSpan({
        cls: `tpt-cc-badge ${run.modelTier === "frontier" ? "tpt-cc-badge-frontier" : ""}`,
        text: run.modelTier === "frontier" ? `🧠 ${run.model || "Frontier"}` : `⚡ ${run.model || "Standard"}`,
      });
      if (run.pass2Only) left.createSpan({ cls: "tpt-cc-badge", text: "Pass-2 Only" });
      if (run.restoredFromRunId) left.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-warn", text: "↩ Restored" });
      if (run.readingTier) left.createSpan({ cls: "tpt-cc-badge", text: run.readingTier });
      left.createSpan({ cls: "tpt-cc-muted", text: String(run.timestampISO || "").replace("T", " ").slice(0, 16) });

      const acts = row.createDiv({ cls: "tpt-cc-btn-row" });
      const btnA = acts.createEl("button", {
        type: "button",
        cls: `tpt-cc-mini-btn${this.diffAId === run.runId ? " tpt-cc-btn-cta" : ""}`,
        text: "Set A",
      });
      btnA.addEventListener("click", () => {
        this.diffAId = run.runId;
        this.render();
      });
      const btnB = acts.createEl("button", {
        type: "button",
        cls: `tpt-cc-mini-btn${this.diffBId === run.runId ? " tpt-cc-btn-accent" : ""}`,
        text: "Set B",
      });
      btnB.addEventListener("click", () => {
        this.diffBId = run.runId;
        this.render();
      });
      const restoreBtn = acts.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "↩ Restore Snapshot",
      });
      setObsTip(restoreBtn, "Restore this run's synthesis summary safely as a new immutable version without deleting newer runs");
      restoreBtn.disabled = this.busy;
      restoreBtn.addEventListener("click", async () => {
        this.busy = true;
        this.render();
        try {
          const res = await this.plugin.restoreRunSnapshotForFile(this.noteFile, run.runId);
          this.runs = res.runs;
          this.diffAId = run.runId;
          this.diffBId = res.restoredEntry.runId;
          new Notice(`↩ Restored ${run.version} cleanly as immutable ${res.restoredEntry.version}.`);
          if (typeof this.onUpdated === "function") this.onUpdated();
        } catch (e) {
          new Notice(`Restore failed: ${e.message}`);
        } finally {
          this.busy = false;
          this.render();
        }
      });

      const meta = card.createDiv({ cls: "tpt-cc-item-desc" });
      const objs = (run.objectiveSnapshots || []).map((o) => `${o.name} v${o.version}`).join(", ") || "No objectives";
      meta.setText(`${run.pass1Verified} verified · ${run.pass1Dropped} dropped · Objectives: ${objs}`);
      if (run.thesis) {
        card.createDiv({ cls: "tpt-cc-run-thesis", text: run.thesis });
      }
    }

    // Side-by-Side Diff Panel
    const runA = this.runs.find((r) => r.runId === this.diffAId) || this.runs[0];
    const runB = this.runs.find((r) => r.runId === this.diffBId) || this.runs[this.runs.length - 1];
    if (runA && runB) {
      const diff = CommandCenterCore.diffTriageRuns(runA, runB);
      const taxonomy = this.plugin.resolveActiveTaxonomy();
      const slotByNum = new Map((taxonomy.slots || []).map((s) => [String(s.num), s]));

      contentEl.createEl("h3", {
        cls: "tpt-cc-subhead",
        text: `Side-by-Side Diff (${diff.fromVersion} → ${diff.toVersion})`,
      });
      const diffBox = contentEl.createDiv({ cls: "tpt-cc-diff-panel" });

      const kpiRow = diffBox.createDiv({ cls: "tpt-cc-btn-row" });
      const vSign = diff.verifiedDelta > 0 ? `+${diff.verifiedDelta}` : String(diff.verifiedDelta);
      kpiRow.createSpan({ cls: "tpt-cc-badge", text: `Verified: ${vSign}` });
      const dSign = diff.droppedDelta > 0 ? `+${diff.droppedDelta}` : String(diff.droppedDelta);
      kpiRow.createSpan({ cls: "tpt-cc-badge", text: `Dropped: ${dSign}` });
      kpiRow.createSpan({
        cls: `tpt-cc-badge${diff.tierChanged.changed ? " tpt-cc-badge-accent" : ""}`,
        text: diff.tierChanged.changed
          ? `Tier: ${diff.tierChanged.before || "—"} → ${diff.tierChanged.after || "—"}`
          : `Tier: ${diff.tierChanged.after || "Unchanged"}`,
      });
      kpiRow.createSpan({
        cls: `tpt-cc-badge${diff.modelChanged.changed ? " tpt-cc-badge-frontier" : ""}`,
        text: diff.modelChanged.changed
          ? `Model: ${diff.modelChanged.before} → ${diff.modelChanged.after}`
          : `Model: ${diff.modelChanged.after}`,
      });

      if (diff.slotDeltas.length) {
        const slotRow = diffBox.createDiv({ cls: "tpt-cc-slot-delta-row" });
        for (const sd of diff.slotDeltas) {
          const sl = slotByNum.get(sd.slot);
          const chip = slotRow.createSpan({ cls: "tpt-cc-slot-delta-chip" });
          const dot = chip.createSpan({
            cls: `tpt-cc-dot${CommandCenterCore.isNearWhiteHex(sl?.hex || "#888888") ? " is-white" : ""}`,
            text: "●",
          });
          setCssVar(dot, "--tpt-cc-dot-color", sl?.hex || "#888888");
          const deltaTxt = sd.delta > 0 ? ` (+${sd.delta})` : sd.delta < 0 ? ` (${sd.delta})` : "";
          chip.createSpan({ text: `S${sd.slot}: ${sd.before}→${sd.after}${deltaTxt}` });
        }
      }

      if (diff.addedLenses.length || diff.removedLenses.length) {
        const lRow = diffBox.createDiv({ cls: "tpt-cc-btn-row" });
        for (const al of diff.addedLenses) {
          lRow.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-ok", text: `+ Lens: ${al}` });
        }
        for (const rl of diff.removedLenses) {
          lRow.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-warn", text: `− Lens: ${rl}` });
        }
      }

      if (diff.objectiveChanges.hasChanges) {
        const oParts = [];
        for (const a of diff.objectiveChanges.added) oParts.push(`+ ${a.name} v${a.version}`);
        for (const b of diff.objectiveChanges.versionBumped) oParts.push(`↑ ${b.name} v${b.beforeVersion}→v${b.afterVersion}`);
        for (const r of diff.objectiveChanges.removed) oParts.push(`− ${r.name}`);
        diffBox.createDiv({ cls: "tpt-cc-item-desc", text: `Objectives: ${oParts.join(" · ")}` });
      }

      const thesisGrid = diffBox.createDiv({ cls: "tpt-cc-diff-grid" });
      const boxA = thesisGrid.createDiv({ cls: "tpt-cc-diff-col" });
      boxA.createDiv({ cls: "tpt-cc-field-label", text: `Thesis (${diff.fromVersion})` });
      boxA.createDiv({ cls: "tpt-cc-run-thesis", text: diff.thesisDiff.before || "(None recorded)" });
      const boxB = thesisGrid.createDiv({ cls: "tpt-cc-diff-col" });
      boxB.createDiv({ cls: "tpt-cc-field-label", text: `Thesis (${diff.toVersion})` });
      boxB.createDiv({ cls: "tpt-cc-run-thesis", text: diff.thesisDiff.after || "(None recorded)" });
    }
  }
}

module.exports = TaxonomyPdfTriagePlugin;
