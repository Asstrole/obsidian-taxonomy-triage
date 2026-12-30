"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

function createStubObsidian() {
  class Plugin {
    constructor(app, manifest) {
      this.app = app;
      this.manifest = manifest;
      this._commands = [];
      this._settingTabs = [];
      this._events = [];
      this._protocolHandlers = {};
      this._views = {};
      this._ribbons = [];
      this._statusBars = [];
    }
    registerView(type, factory) {
      this._views[type] = factory;
    }
    addRibbonIcon(icon, title, cb) {
      this._ribbons.push({ icon, title, cb });
    }
    addStatusBarItem() {
      const el = {
        _classes: new Set(),
        _text: "",
        _listeners: {},
        addClass(c) { this._classes.add(c); },
        toggleClass(c, on) { if (on) this._classes.add(c); else this._classes.delete(c); },
        setText(t) { this._text = String(t); },
        setAttribute(k, v) { this[k] = v; },
        addEventListener(ev, fn) { this._listeners[ev] = fn; },
      };
      this._statusBars.push(el);
      return el;
    }
    addCommand(cmd) {
      this._commands.push(cmd);
      return cmd;
    }
    addSettingTab(tab) {
      this._settingTabs.push(tab);
    }
    registerEvent(ev) {
      this._events.push(ev);
    }
    registerObsidianProtocolHandler(action, cb) {
      this._protocolHandlers[action] = cb;
    }
    async loadData() {
      return {};
    }
    async saveData() {}
  }

  class Notice {
    constructor(msg) {
      this.message = msg;
    }
  }
  class ItemView {
    constructor(leaf) {
      this.leaf = leaf;
      this.contentEl = { empty() {}, addClass() {} };
    }
  }
  class Modal {
    constructor(app) {
      this.app = app;
      this.contentEl = {};
    }
    open() {}
    close() {}
  }
  class PluginSettingTab {
    constructor(app, plugin) {
      this.app = app;
      this.plugin = plugin;
      this.containerEl = {};
    }
  }
  class Setting {
    constructor() {}
    setName() { return this; }
    setDesc() { return this; }
    setHeading() { return this; }
    addDropdown() { return this; }
    addText() { return this; }
    addToggle() { return this; }
    addButton() { return this; }
    addColorPicker() { return this; }
  }
  class FuzzySuggestModal extends Modal {}
  class TFile {}
  class TFolder {}
  class MarkdownView {}

  return {
    Plugin,
    ItemView,
    Notice,
    Modal,
    PluginSettingTab,
    Setting,
    FuzzySuggestModal,
    TFile,
    TFolder,
    MarkdownView,
    requestUrl: async () => ({ status: 200, headers: {}, text: "{}", json: {} }),
    loadPdfJs: async () => ({}),
    normalizePath: (p) => String(p || "").replace(/\/+/g, "/").replace(/^\/|\/$/g, ""),
  };
}

describe("obsidian plugin load & taxonomy inheritance", () => {
  it("loads cleanly, registers >=5 commands and settings tab, resolves live vs fallback taxonomy, and unloads cleanly", async () => {
    const stubObsidian = createStubObsidian();
    const origLoad = Module._load;
    const removedProps = [];
    const setProps = [];

    globalThis.document = {
      body: {
        style: {
          setProperty(k, v) { setProps.push([k, v]); },
          removeProperty(k) { removedProps.push(k); },
        },
      },
    };

    Module._load = function (request, parent, isMain) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };

    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const listeners = {};
      const mockApp = {
        workspace: {
          on: (ev, cb) => {
            listeners[ev] = cb;
            return { ev };
          },
          onLayoutReady: (cb) => cb(),
          getActiveFile: () => null,
          getActiveViewOfType: () => null,
          getMostRecentLeaf: () => null,
        },
        vault: {
          getFiles: () => [],
        },
        metadataCache: {
          getFileCache: () => null,
        },
        plugins: {
          plugins: {
            "taxonomy-notetaker": {
              settings: {
                slots: [
                  { num: "1", hex: "#123456", name: "Custom Slot One", label: "Custom meaning one" },
                  { num: "2", hex: "#ABCDEF", name: "", label: "" },
                ],
              },
            },
            zotflow: {
              settings: {
                librariesConfig: { "123456": { mode: "bidirectional" } },
              },
            },
          },
        },
      };

      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.1.0" });
      await plugin.onload();

      assert.ok(plugin._commands.length >= 7, `expected >= 7 commands, got ${plugin._commands.length}`);
      assert.ok(typeof listeners["zotlit:item-menu"] === "function", "zotlit:item-menu hook registered");
      assert.ok(typeof listeners["zotlit:attachments-menu"] === "function", "zotlit:attachments-menu hook registered");
      assert.ok(typeof plugin._protocolHandlers["taxonomy-triage"] === "function", "taxonomy-triage URI handler registered");

      // Test zotlit:item-menu populates Analyze + Visual Book actions
      const menuTitles = [];
      listeners["zotlit:item-menu"](
        {
          addItem(fn) {
            const it = {
              setTitle(t) { menuTitles.push(t); return this; },
              setIcon() { return this; },
              onClick() { return this; },
            };
            fn(it);
          },
        },
        { source: "library-view", indexedKey: "ART2FULLg4488267" }
      );
      assert.ok(menuTitles.some((t) => t.includes("Analyze PDF")));
      assert.ok(menuTitles.some((t) => t.includes("Generate Excalidraw Visual Book")));
      assert.ok(menuTitles.some((t) => t.includes("Offline Visual Book")));

      // Test token path resolution
      plugin.settings.visualBookFolder = "Visual Summaries";
      plugin.settings.visualBookFileTemplate = "VS — {{author}} {{year}} ({{citekey}}) — {{title}}";
      const resolvedPath = plugin.resolveVisualBookPath({
        title: "Civic Commons",
        author: "Chen",
        year: "2025",
        citekey: "chen2025",
      });
      assert.equal(resolvedPath.fullPath, "Visual Summaries/VS — Chen 2025 (chen2025) — Civic Commons.excalidraw.md");

      // Test protocol handler openExisting=1 routing
      let openedExisting = null;
      const fakeExisting = Object.assign(new stubObsidian.TFile(), {
        path: "Visual Summaries/VS — Study.excalidraw.md",
        basename: "VS — Study.excalidraw",
      });
      mockApp.vault.getFiles = () => [fakeExisting];
      mockApp.metadataCache.getFileCache = (f) => (f === fakeExisting ? { frontmatter: { zotero_key: "ABCD1234" } } : null);
      plugin.openVisualBookFile = async (f) => { openedExisting = f; };
      await plugin._protocolHandlers["taxonomy-triage"]({ action: "visual-book", key: "ABCD1234", openExisting: "1" });
      assert.equal(openedExisting, fakeExisting);

      // Test protocol handler offline mode routing
      let offlineCalledWith = null;
      plugin.buildOfflineVisualBook = async (arg) => { offlineCalledWith = arg; };
      await plugin._protocolHandlers["taxonomy-triage"]({ action: "visual-book", key: "ZYXW9876", libraryID: "4488", mode: "offline" });
      assert.equal(offlineCalledWith.zCtx.key, "ZYXW9876");
      assert.equal(offlineCalledWith.zCtx.libraryID, "4488");

      // Test resolveZoteroContext on ZotFlow standalone child note & ZotLit frontmatter
      mockApp.workspace.getMostRecentLeaf = () => ({
        view: {
          getViewType: () => "zotflow-note-editor-view",
          noteItem: { parentItem: "PAR12345", libraryID: 123456, title: "Child Note" },
        },
      });
      const childCtx = plugin.resolveZoteroContext();
      assert.equal(childCtx.key, "PAR12345");
      assert.equal(childCtx.libraryID, "123456");

      mockApp.workspace.getMostRecentLeaf = () => null;
      mockApp.workspace.getActiveFile = () => ({ extension: "md", basename: "litNote" });
      mockApp.metadataCache.getFileCache = () => ({
        frontmatter: { "item-key": "LIT98765" },
      });
      const zotlitCtx = plugin.resolveZoteroContext();
      assert.equal(zotlitCtx.key, "LIT98765");
      assert.equal(zotlitCtx.libraryID, "123456");
      const ids = plugin._commands.map((c) => c.id);
      for (const expected of [
        "analyze-active-pdf",
        "analyze-and-build-visual-book",
        "build-visual-book-offline",
        "analyze-vault-pdf",
        "batch-analyze-vault-pdfs",
        "clear-ai-highlights-zotero",
        "copy-palette-json",
        "import-palette-json",
        "browse-discipline-presets",
        "launch-live-playground",
        "unlock-atelier-epoche",
      ]) {
        assert.ok(ids.includes(expected), `missing command ${expected}`);
      }
      assert.ok(typeof listeners["files-menu"] === "function", "files-menu batch hook registered");

      // Verify folder & multi-select PDF batch resolution + Visual Book PDF exclusion + alreadyTriaged detection
      const pdfA = Object.assign(new stubObsidian.TFile(), { path: "Readings/PaperA.pdf", basename: "PaperA", extension: "pdf", parent: { path: "Readings" } });
      const pdfB = Object.assign(new stubObsidian.TFile(), { path: "Readings/PaperB.pdf", basename: "PaperB", extension: "pdf", parent: { path: "Readings" } });
      const genPdf = Object.assign(new stubObsidian.TFile(), { path: "Visual Summaries/VS — PaperA.pdf", basename: "VS — PaperA", extension: "pdf", parent: { path: "Visual Summaries" } });
      const sumA = Object.assign(new stubObsidian.TFile(), {
        path: "Readings/PaperA AI Taxonomy Summary.md",
        basename: "PaperA AI Taxonomy Summary",
        extension: "md",
        _content: "---\ntriage_generated: true\ntags:\n  - triage-ai-summary\n---\n<!-- TNT_AI_SUMMARY_START -->\nAI summary\n<!-- TNT_AI_SUMMARY_END -->\n",
      });
      mockApp.vault.getFiles = () => [pdfA, pdfB, genPdf];
      mockApp.vault.getAbstractFileByPath = (p) => (p === sumA.path ? sumA : null);

      const allPdfs = plugin.collectAllVaultPdfs();
      assert.equal(allPdfs.length, 2, "should exclude generated Visual Book PDFs from vault batch list");
      const readingsFolder = Object.assign(new stubObsidian.TFolder(), { path: "Readings", name: "Readings" });
      assert.equal(plugin.collectPdfsInFolder(readingsFolder).length, 2);
      assert.equal(plugin.detectPdfTriageState(pdfA).alreadyTriaged, true);
      assert.equal(plugin.detectPdfTriageState(pdfB).alreadyTriaged, false);

      const folderMenuTitles = [];
      listeners["file-menu"](
        {
          addItem(fn) {
            fn({ setTitle(t) { folderMenuTitles.push(t); return this; }, setIcon() { return this; }, onClick() { return this; } });
          },
        },
        readingsFolder
      );
      assert.ok(folderMenuTitles.some((t) => t.includes("Batch Analyze PDFs in Folder (2)")));

      const multiMenuTitles = [];
      listeners["files-menu"](
        {
          addItem(fn) {
            fn({ setTitle(t) { multiMenuTitles.push(t); return this; }, setIcon() { return this; }, onClick() { return this; } });
          },
        },
        [pdfA, pdfB]
      );
      assert.ok(multiMenuTitles.some((t) => t.includes("Batch Analyze 2 Selected PDFs")));
      assert.ok(multiMenuTitles.some((t) => t.includes("Undo / Clear All Triage Assets (2 PDFs)")));
      assert.ok(folderMenuTitles.some((t) => t.includes("Undo / Clear All Triage Assets in Folder (2)")));

      // Verify clearTriageAssetsForPdfs trashes summary + PDF visual + untouched Excalidraw, while preserving hand-edited Excalidraw!
      plugin.settings.visualBookFileTemplate = "VS — {{title}}";
      const vbCore = require("../src/core/visual-book-core.js");
      const untouchedMd = vbCore.renderVisualBookFile({
        title: "PaperA",
        groups: [{ slot: { num: "1", hex: "#FFD400", name: "Core", emoji: "🟡" }, quotes: [{ text: "Q1", pageLabel: "1" }] }],
      }).markdown;
      const handEditedMd = untouchedMd + "\nUser added manual canvas diagram note.";
      const excA = Object.assign(new stubObsidian.TFile(), { path: "Visual Summaries/VS — PaperA.excalidraw.md", basename: "VS — PaperA.excalidraw", _content: untouchedMd });
      const excB = Object.assign(new stubObsidian.TFile(), { path: "Visual Summaries/VS — PaperB.excalidraw.md", basename: "VS — PaperB.excalidraw", _content: handEditedMd });
      const pdfVbA = Object.assign(new stubObsidian.TFile(), { path: "Visual Summaries/VS — PaperA.pdf", basename: "VS — PaperA", extension: "pdf" });
      const byPath = new Map([
        [sumA.path, sumA],
        [excA.path, excA],
        [excB.path, excB],
        [pdfVbA.path, pdfVbA],
      ]);
      const trashed = [];
      mockApp.vault.getAbstractFileByPath = (p) => byPath.get(p) || null;
      mockApp.vault.read = async (f) => f._content || "";
      mockApp.fileManager = {
        trashFile: async (f) => {
          trashed.push(f.path);
          byPath.delete(f.path);
        },
      };
      const clrRes = await plugin.clearTriageAssetsForPdfs([pdfA, pdfB]);
      assert.equal(clrRes.deletedSummaries, 1);
      assert.equal(clrRes.deletedExcalidraw, 1);
      assert.equal(clrRes.deletedPdfVisuals, 1);
      assert.equal(clrRes.keptHandEdited, 1, "hand-edited Excalidraw canvas must be preserved untouched");
      assert.ok(!trashed.includes(excB.path), "hand-edited Excalidraw must never be trashed");
      assert.ok(trashed.includes(sumA.path) && trashed.includes(excA.path) && trashed.includes(pdfVbA.path));
      assert.equal(plugin._settingTabs.length, 1);

      const liveTax = plugin.resolveActiveTaxonomy();
      assert.equal(liveTax.source, "taxonomy-notetaker");
      assert.equal(liveTax.slots.length, 1);
      assert.equal(liveTax.slots[0].name, "Custom Slot One");

      delete mockApp.plugins.plugins["taxonomy-notetaker"];
      const fallbackTax = plugin.resolveActiveTaxonomy();
      assert.equal(fallbackTax.source, "built-in");
      assert.equal(fallbackTax.slots.length, 9);

      // Test PDF Visual Book write + dual-link visualLinks + banner + Layer 1 digest handoff API
      assert.equal(typeof plugin.generateVisualBookFromDigest, "function", "Layer 1 handoff method must be exposed");
      const createdTexts = new Map();
      const createdBins = new Map();
      mockApp.vault.getName = () => "TestVault";
      mockApp.vault.getAbstractFileByPath = (p) => createdTexts.get(p) || createdBins.get(p) || null;
      mockApp.vault.createFolder = async () => {};
      mockApp.vault.create = async (p, content) => {
        const f = Object.assign(new stubObsidian.TFile(), { path: p, basename: p.split("/").pop().replace(/\.md$/, ""), _content: content });
        createdTexts.set(p, f);
        return f;
      };
      mockApp.vault.createBinary = async (p, ab) => {
        const f = Object.assign(new stubObsidian.TFile(), { path: p, basename: p.split("/").pop().replace(/\.pdf$/, ""), _bytes: new Uint8Array(ab) });
        createdBins.set(p, f);
        return f;
      };
      let processedBanner = "";
      const fakeSourceNote = Object.assign(new stubObsidian.TFile(), { path: "Notes/Study.md", basename: "Study" });
      mockApp.vault.process = async (_f, fn) => {
        processedBanner = fn("# Study\nBody.");
      };
      plugin.openVisualBookFile = async () => {};

      const vbRes = await plugin.generateAndSaveVisualBook({
        vbInput: {
          title: "PDF + Excalidraw Dual Test",
          dateISO: "2026-12-13",
          groups: [
            {
              slot: { num: "4", hex: "#5FB236", name: "Findings", label: "Outcomes", emoji: "🟢" },
              takeaways: [],
              quotes: [{ text: "Verified dual visual book output quote.", pageLabel: "2", linkUrl: "zotero://open-pdf/library/items/ATT1?page=2" }],
            },
          ],
        },
        layout: "bento",
        theme: "dark",
        sourceNote: fakeSourceNote,
        generateExcalidraw: true,
        generatePdf: true,
      });
      assert.ok(vbRes.excalidrawFile, "expected Excalidraw Visual Book file");
      assert.ok(vbRes.pdfFile, "expected PDF Visual Book file");
      assert.equal(vbRes.visualLinks.length, 2, "expected both Excalidraw and PDF links");
      assert.ok(vbRes.visualLinks[0].markdownLink.includes(".excalidraw|Excalidraw Visual Book]]"));
      assert.ok(vbRes.visualLinks[1].markdownLink.includes(".pdf|PDF Visual Book]]"));
      assert.ok(processedBanner.includes("Visual Book (Excalidraw):") && processedBanner.includes("Visual Book (PDF):"));
      const pdfHeader = Buffer.from(vbRes.pdfFile._bytes.slice(0, 8)).toString("latin1");
      assert.equal(pdfHeader, "%PDF-1.4");

      // Verify multi-objective custom color CSS vars and Anthropic provider config
      plugin.settings.provider = "anthropic";
      plugin.settings.anthropicModel = "claude-sonnet-5-5";
      const anthCfg = plugin.getLlmConfig();
      assert.equal(anthCfg.provider, "anthropic");
      assert.equal(anthCfg.model, "claude-sonnet-5-5");

      plugin.syncBodyCssVars([
        { id: "o1", color: "#FFD400" },
        { id: "o2", color: "#38BDF8" },
      ]);
      assert.ok(setProps.some(([k, v]) => k === "--tpt-obj-1-rgb" && v === "255, 212, 0"));
      assert.ok(setProps.some(([k, v]) => k === "--tpt-obj-2-rgb" && v === "56, 189, 248"));

      // v1.10.0 Atelier unlock, Suite Health Strip, Milestone Shimmer & 60-Second Playground
      delete globalThis.__ASSTROLE_ATELIER_UNLOCKED__;
      plugin.settings.atelierUnlocked = false;
      assert.equal(plugin.getVisualBookThemeOptions().length, 3, "locked state lists 3 base themes");
      for (let k = 0; k < 4; k++) assert.equal(plugin.recordSparkleClick(), false);
      assert.equal(plugin.recordSparkleClick(), true, "5th rapid click unlocks Atelier themes");
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(plugin.isAtelierUnlocked(), true);
      assert.equal(plugin.getVisualBookThemeOptions().length, 7, "unlocked state lists 3 base + 4 Atelier themes");
      assert.equal(plugin.resolveEffectiveVisualBookTheme("cyanotype"), "cyanotype");
      assert.equal(plugin.resolveEffectiveVisualBookTheme("parchment"), "parchment");
      assert.equal(plugin.resolveEffectiveVisualBookTheme("bauhaus"), "bauhaus");
      assert.equal(plugin.resolveEffectiveVisualBookTheme("synthwave"), "synthwave");

      const suiteStatus = plugin.getSuiteHealthStatus();
      assert.equal(suiteStatus.companions.length, 9);
      assert.equal(suiteStatus.companions.find((c) => c.id === "triage").active, true);

      const msHit = await plugin.recordTriagedPapersAndCheckMilestone(10, { showNotice: false });
      assert.ok(msHit && msHit.milestone === 10 && msHit.aphorism.includes("10"), "10th paper triggers milestone");
      const msDup = await plugin.recordTriagedPapersAndCheckMilestone(2, { showNotice: false });
      assert.equal(msDup, null, "12th paper does not re-trigger 10th milestone");

      mockApp.workspace.openLinkText = async () => {};
      const pgFile = await plugin.launchLivePlayground();
      assert.ok(pgFile && pgFile.path.includes("_Taxonomy_Playground/60-Second Aporia Atelier Playground.md"));
      assert.ok(pgFile._content.includes("## 1.") && pgFile._content.includes("## 2.") && pgFile._content.includes("## 3."));

      // v1.13.0 Researcher Suite Command Center registration, Study Packs, Snapshots, Registry & Share Kit .zip
      assert.ok(plugin._views["taxonomy-command-center"], "Command Center ItemView registered");
      assert.ok(plugin._ribbons.some((r) => r.icon === "layout-dashboard"), "Command Center ribbon icon added");
      assert.ok(ids.includes("open-command-center"), "open-command-center command registered");
      const reg = plugin.getSuiteRegistry();
      assert.ok(reg && reg.getPlugin("taxonomy-pdf-triage"), "PDF Triage registered in __researcherSuiteRegistry");
      const savedPack = await plugin.saveCurrentAsStudyPack({ name: "Pilot Study Pack", version: "1.0" });
      assert.equal(plugin.settings.savedPacks.length, 1);
      assert.equal(plugin.settings.activeStudyPackId, savedPack.id);
      const builtin = require("../src/core/triage-core.js").BUILTIN_DISCIPLINE_PACKS[0];
      await plugin.installStudyPack(builtin, "full");
      assert.ok(plugin.settings.workspaceSnapshots.length >= 1, "installing pack auto-snapshots workspace");
      assert.equal(plugin.settings.activeStudyPackId, builtin.id);
      await plugin.restoreWorkspaceSnapshotById(plugin.settings.workspaceSnapshots[0].id);
      assert.equal(plugin.settings.activeStudyPackId, savedPack.id, "snapshot rollback restores previous study");
      const shareZipFile = await plugin.saveColleagueShareKitToVault(savedPack, { format: "zip" });
      assert.ok(shareZipFile && shareZipFile.path.endsWith(".zip"));
      assert.equal(shareZipFile._bytes[0], 0x50);
      assert.equal(shareZipFile._bytes[1], 0x4b);

      // v1.14.0 Research Assets Hub & Triage Analytics (vault scan, registry folders, archive renameFile, trash, delivery zip, SVG export)
      assert.ok(ids.includes("open-research-assets-hub"), "open-research-assets-hub command registered");
      reg.registerAssetFolder("_Custom_Provenance_Exports", { pluginId: "citation-provenance" });
      assert.ok(plugin.getConfiguredAssetFolders().includes("_Custom_Provenance_Exports"));
      const rpt1 = Object.assign(new stubObsidian.TFile(), {
        path: "_Triage_Reports/Triage Report — Pilot (2026-12-10 0900).md",
        name: "Triage Report — Pilot (2026-12-10 0900).md",
        basename: "Triage Report — Pilot (2026-12-10 0900)",
        extension: "md",
        parent: { path: "_Triage_Reports" },
        stat: { size: 4200, mtime: Date.parse("2026-12-10T09:00:00Z") },
      });
      const rpt2 = Object.assign(new stubObsidian.TFile(), {
        path: "_Triage_Reports/Triage Report — Pilot (2026-12-17 1000).md",
        name: "Triage Report — Pilot (2026-12-17 1000).md",
        basename: "Triage Report — Pilot (2026-12-17 1000)",
        extension: "md",
        parent: { path: "_Triage_Reports" },
        stat: { size: 6800, mtime: Date.parse("2026-12-17T10:00:00Z") },
      });
      const htmlBrief = Object.assign(new stubObsidian.TFile(), {
        path: "_Triage_Reports/Advisor Brief — Pilot (2026-12-17).html",
        name: "Advisor Brief — Pilot (2026-12-17).html",
        basename: "Advisor Brief — Pilot (2026-12-17)",
        extension: "html",
        parent: { path: "_Triage_Reports" },
        stat: { size: 24000, mtime: Date.parse("2026-12-17T10:05:00Z") },
      });
      createdTexts.set(rpt1.path, rpt1);
      createdTexts.set(rpt2.path, rpt2);
      createdTexts.set(htmlBrief.path, htmlBrief);
      mockApp.vault.getFiles = () => [rpt1, rpt2, htmlBrief];
      mockApp.vault.readBinary = async (f) => new TextEncoder().encode(`content:${f.name}`).buffer;
      const renamedMoves = [];
      mockApp.fileManager = {
        renameFile: async (f, dst) => {
          renamedMoves.push([f.path, dst]);
          f.path = dst;
        },
      };
      const scannedAssets = await plugin.scanVaultResearchAssets();
      assert.equal(scannedAssets.length, 3);
      assert.equal(scannedAssets.filter((a) => a.isSuperseded).length, 1);
      const deliv = await plugin.bundleAndShareResearchAssets([scannedAssets[1], scannedAssets[2]], { scopeName: "Pilot" });
      assert.ok(deliv.file && deliv.file.path.endsWith(".zip") && deliv.bundle.files[0] === "00_DELIVERY_MANIFEST.md");
      const archRes = await plugin.archiveResearchAssets([scannedAssets.find((a) => a.isSuperseded)]);
      assert.equal(archRes.archivedCount, 1);
      assert.ok(renamedMoves[0][1].startsWith("_Triage_Reports/_Archive/"));
      const analyticsSvgFile = await plugin.exportTriageAnalyticsAsset(
        require("../src/core/command-center-core.js").computeCorpusTriageStats({ assets: scannedAssets }),
        { format: "svg", theme: "dark", scopeName: "Pilot" }
      );
      assert.ok(analyticsSvgFile && analyticsSvgFile.path.endsWith(".svg") && analyticsSvgFile._content.includes("<svg "));

      // v1.15.0: Run History command, Dual-Tier config, Immutable Ledger record/restore & Neoteric experimental fork
      assert.ok(
        plugin._commands.some((c) => c.id === "open-run-history-active-note"),
        "Registers open-run-history-active-note command"
      );
      const bulkTierCfg = plugin.getTierLlmConfig("bulk");
      assert.equal(bulkTierCfg.tier, "bulk");
      const unconfFrontier = plugin.getTierLlmConfig("frontier");
      assert.equal(unconfFrontier.fallbackUsed, true);
      plugin.settings.frontierEnabled = true;
      plugin.settings.frontierProvider = "gemini";
      plugin.settings.frontierModel = "gemini-3.5-pro";
      plugin.settings.geminiApiKey = "mock-key";
      const confFrontier = plugin.getTierLlmConfig("frontier");
      assert.equal(confFrontier.isEscalated, true);
      assert.equal(confFrontier.model, "gemini-3.5-pro");

      // Record v1 -> v2 -> immutable restored v3 on a vault Markdown note
      const ledgerFile = Object.assign(new stubObsidian.TFile(), {
        path: "Papers/Demo AI Taxonomy Summary.md",
        name: "Demo AI Taxonomy Summary.md",
        basename: "Demo AI Taxonomy Summary",
        extension: "md",
        _content: "---\ntags: [ai-first-pass]\n---\n\n<!-- TAXONOMY_TRIAGE_SUMMARY_START -->\n> [!info] Summary v1\n<!-- TAXONOMY_TRIAGE_SUMMARY_END -->\n",
      });
      createdTexts.set(ledgerFile.path, ledgerFile);
      const prevRead = mockApp.vault.cachedRead;
      const prevProc = mockApp.vault.process;
      mockApp.vault.cachedRead = async (f) => (f === ledgerFile ? ledgerFile._content : prevRead ? prevRead(f) : "");
      mockApp.vault.process = async (f, fn) => {
        if (f === ledgerFile) {
          ledgerFile._content = fn(ledgerFile._content);
          return ledgerFile._content;
        }
        return prevProc ? prevProc(f, fn) : "";
      };
      const e1 = await plugin.recordRunLedgerForFile(ledgerFile, {
        plan: { highlights: [{ slot: "1" }, { slot: "4" }], skipped: [] },
        synthesis: { thesis: "Initial v1 thesis." },
        cfg: bulkTierCfg,
        modelTier: "bulk",
        summaryBlock: "<!-- TAXONOMY_TRIAGE_SUMMARY_START -->\n> [!info] Summary v1\n<!-- TAXONOMY_TRIAGE_SUMMARY_END -->",
      });
      assert.equal(e1.version, "v1");
      assert.ok(ledgerFile._content.includes("TPT_RUN_LEDGER_V1"));
      const e2 = await plugin.recordRunLedgerForFile(ledgerFile, {
        plan: { highlights: [{ slot: "1" }, { slot: "4" }, { slot: "7" }], skipped: [] },
        synthesis: { thesis: "Frontier v2 thesis." },
        cfg: confFrontier,
        modelTier: "frontier",
        pass2Only: true,
        summaryBlock: "<!-- TAXONOMY_TRIAGE_SUMMARY_START -->\n> [!info] Summary v2\n<!-- TAXONOMY_TRIAGE_SUMMARY_END -->",
      });
      assert.equal(e2.version, "v2");
      const rest = await plugin.restoreRunSnapshotForFile(ledgerFile, e1.runId);
      assert.equal(rest.restoredEntry.version, "v3");
      assert.equal(rest.restoredEntry.restoredFromRunId, e1.runId);
      assert.equal(rest.runs.length, 3, "Rollback appends v3 immutably without deleting v2");
      assert.ok(ledgerFile._content.includes("Summary v1"), "Summary block restored cleanly");

      // Neoteric experimental objective fork writes reloadable Markdown into objectivesFolder
      const forkSave = await plugin.saveForkedNeotericObjective(
        {
          id: "neo_test",
          title: "Stewardship Retention Metric",
          conventionalAssumption: "Planting counts suffice.",
          neotericInversion: "Measure multi-year maintenance durability.",
          groundingCitations: ["patel2025"],
          experimentalLenses: [{ name: "Maintenance", description: "Year 3 survival" }],
        },
        { id: "obj_1", name: "Canopy", version: "1.0", studyTag: "Ch2" }
      );
      assert.ok(forkSave.file && forkSave.file.path.startsWith("_Research_Objectives/"));
      assert.ok(forkSave.file._content.includes("experimental_fork: true"));

      // v1.18.0 Pillar 5: Research Radar view, command, ribbon & clickable Status Bar Study Switcher pill
      assert.equal(typeof plugin._views["taxonomy-research-radar"], "function", "Research Radar ItemView registered");
      assert.ok(plugin._commands.some((c) => c.id === "open-research-radar"), "open-research-radar command registered");
      assert.ok(plugin._ribbons.some((r) => r.icon === "radar"), "Research Radar ribbon registered");
      assert.ok(plugin._statusBars.length >= 1, "Status Bar Study Switcher pill registered");
      assert.ok(plugin._statusBars[0]._text.includes("Study:"), "Status Bar pill renders Study summary");
      assert.ok(plugin._statusBars[0]._text.includes("Obj"), "Status Bar pill renders Objective count");
      assert.ok(plugin._statusBars[0]._text.includes("Drift"), "Status Bar pill renders Drift count");
      const radarSnap = await plugin.computeRadarSnapshotForFile(ledgerFile, { force: true });
      assert.equal(radarSnap.isTriaged, true, "Radar snapshot detects triaged ledger note");
      assert.equal(radarSnap.runCount, 3, "Radar snapshot reports 3 immutable runs");

      // v1.18.1 regression: triaged PDF resolves its companion AI Taxonomy Summary TFile cleanly
      const demoPdfFile = Object.assign(new stubObsidian.TFile(), {
        path: "Papers/Demo.pdf",
        name: "Demo.pdf",
        basename: "Demo",
        extension: "pdf",
        parent: { path: "Papers" },
      });
      const pdfState = plugin.detectPdfTriageState(demoPdfFile);
      assert.equal(pdfState.hasSummary, true);
      assert.equal(pdfState.summaryFile, ledgerFile, "detectPdfTriageState exposes companion summaryFile TFile");
      const pdfRadarSnap = await plugin.computeRadarSnapshotForFile(demoPdfFile, { force: true });
      assert.equal(pdfRadarSnap.isTriaged, true, "Research Radar detects triaged PDF via companion summary note");
      assert.equal(pdfRadarSnap.runCount, 3, "PDF Research Radar reflects companion note immutable runs");

      removedProps.length = 0;
      plugin.onunload();
      assert.equal(reg.getPlugin("taxonomy-pdf-triage"), null, "unregistered cleanly from __researcherSuiteRegistry on onunload");
      assert.equal(removedProps.filter((k) => k.startsWith("--tpt-slot-")).length, 9);
      assert.equal(removedProps.filter((k) => k.startsWith("--tpt-obj-")).length, 6);
      assert.ok(setProps.length > 0);
    } finally {
      Module._load = origLoad;
      delete globalThis.document;
    }
  });

  it("v1.23.0 CommandCenterView renders all 8 tabs, Cart Drawer, Select Latest Only, Quick Peek, Analytics staging & Dual-Pane Share Studio", async () => {
    function makeMockEl(tag = "div", opts = {}) {
      const classes = new Set();
      if (opts && opts.cls) {
        String(opts.cls).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      }
      const attrs = {};
      if (opts && opts.attr) {
        for (const [k, v] of Object.entries(opts.attr)) attrs[k] = String(v);
      }
      const listeners = {};
      const el = {
        tagName: String(tag).toUpperCase(),
        children: [],
        childNodes: [],
        textContent: opts && opts.text != null ? String(opts.text) : "",
        value: opts && opts.value != null ? String(opts.value) : "",
        checked: false,
        disabled: false,
        hidden: false,
        scrollTop: 0,
        scrollLeft: 0,
        style: {
          _vars: {},
          setProperty(k, v) { this._vars[k] = v; },
          removeProperty(k) { delete this._vars[k]; },
        },
        classList: {
          add(...cs) {
            for (const c of cs) {
              if (/\s/.test(String(c))) throw new Error(`Invalid space token in classList.add: ${c}`);
              classes.add(String(c));
            }
          },
          remove(...cs) { cs.forEach((c) => classes.delete(String(c))); },
          contains(c) { return classes.has(String(c)); },
          toggle(c, on) { if (on) classes.add(String(c)); else classes.delete(String(c)); },
        },
        addClass(c) { el.classList.add(c); return el; },
        removeClass(c) { el.classList.remove(c); return el; },
        hasClass(c) { return classes.has(String(c)); },
        setText(t) { el.textContent = String(t); return el; },
        setAttribute(k, v) { attrs[k] = String(v); },
        getAttribute(k) { return attrs[k]; },
        empty() { el.children = []; el.childNodes = []; el.textContent = ""; },
        remove() {},
        appendChild(child) { el.children.push(child); el.childNodes.push(child); return child; },
        insertBefore(child, ref) {
          const idx = ref ? el.children.indexOf(ref) : -1;
          if (idx >= 0) {
            el.children.splice(idx, 0, child);
            el.childNodes.splice(idx, 0, child);
          } else {
            el.children.unshift(child);
            el.childNodes.unshift(child);
          }
          return child;
        },
        append(...xs) { xs.forEach((x) => el.appendChild(x)); },
        addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
        removeEventListener() {},
        click() { (listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
        getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; },
        createEl(t, o) { const c = makeMockEl(t, o); el.appendChild(c); return c; },
        createDiv(o) { return el.createEl("div", o); },
        createSpan(o) { return el.createEl("span", o); },
        querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
          const out = [];
          const wantClass = sel.startsWith(".") ? sel.slice(1) : null;
          const walk = (node) => {
            for (const ch of node.children || []) {
              if (wantClass ? ch.hasClass && ch.hasClass(wantClass) : ch.tagName === sel.toUpperCase()) {
                out.push(ch);
              }
              walk(ch);
            }
          };
          walk(el);
          return out;
        },
      };
      return el;
    }

    const stubObsidian = createStubObsidian();
    const origLoad = Module._load;
    const origDoc = globalThis.document;
    globalThis.document = {
      body: {
        classList: { contains: () => false },
        style: { setProperty() {}, removeProperty() {} },
      },
      createElement: (t) => makeMockEl(t),
      importNode: (n) => n,
    };
    Module._load = function (request) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };

    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const mockApp = {
        vault: { getName: () => "MyTestVault", getFiles: () => [], getMarkdownFiles: () => [] },
        workspace: { on: () => ({}), onLayoutReady: (cb) => cb(), getActiveFile: () => null, getActiveViewOfType: () => null, getMostRecentLeaf: () => null },
        metadataCache: { getFileCache: () => null },
        plugins: { plugins: {} },
      };
      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.24.0" });
      await plugin.onload();
      const viewFactory = plugin._views["taxonomy-command-center"];
      assert.equal(typeof viewFactory, "function");
      const view = viewFactory({});
      view.contentEl = makeMockEl("div");
      const cc = require("../src/core/command-center-core.js");
      view.researchAssets = [
        cc.classifyResearchAsset({
          id: "a1",
          fileName: "Vance 2024 AI Taxonomy Summary.md",
          ext: ".md",
          frontmatter: { citekey: "vance2024", year: "2024" },
          sizeBytes: 4096,
          mtime: Date.parse("2026-12-18T10:00:00Z"),
        }),
        cc.classifyResearchAsset({
          id: "a2",
          fileName: "VS — Vance 2024 (vance2024).excalidraw.md",
          ext: ".excalidraw.md",
          frontmatter: { citekey: "vance2024", year: "2024" },
          sizeBytes: 8192,
          mtime: Date.parse("2026-12-18T11:00:00Z"),
        }),
        cc.classifyResearchAsset({
          id: "a3",
          fileName: "Alvarez 2025 AI Taxonomy Summary.md",
          ext: ".md",
          frontmatter: { citekey: "alvarez2025", year: "2025" },
          sizeBytes: 2048,
          mtime: Date.parse("2026-12-17T11:00:00Z"),
          isSuperseded: true,
        }),
      ];
      view.recomputeTriageAnalytics();

      // Verify all 8 domain tabs + global Package & Share console render cleanly and toggle back
      const tabs = ["objectives", "chronicle", "packs", "palettes", "share", "cockpit", "assets", "analytics", "notebooklm"];
      for (const tabId of tabs) {
        view.selectTab(tabId);
        assert.equal(view.contentEl.querySelectorAll(".tpt-cc-tab-btn").length, 8, `Expected 8 domain tabs on ${tabId}`);
      }
      view.selectTab("objectives");
      const globalShareCta = view.contentEl.querySelector(".tpt-cc-share-cta");
      assert.ok(globalShareCta, "Global Package & Share CTA must render in Command Center header");
      assert.ok(!globalShareCta.classList.contains("is-active"));
      globalShareCta.click();
      assert.equal(view.activeTab, "share");
      const activeShareCta = view.contentEl.querySelector(".tpt-cc-share-cta");
      assert.ok(activeShareCta.classList.contains("is-active"), "Global Package & Share CTA latches .is-active when open");
      activeShareCta.click();
      assert.equal(view.activeTab, "objectives", "Clicking latched global Package & Share CTA returns to last domain tab");

      // Verify Assets tab renders Cart Drawer, Coverage chips, Select Latest Only & no embedded charts
      view.selectTab("assets");
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-cart-drawer").length, 1);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-svg-stage").length, 0);
      assert.ok(view.contentEl.querySelectorAll(".tpt-cc-cov-chip").length >= 4);
      const latestBtn = view.contentEl.querySelectorAll("button").find((b) => b.textContent.includes("Select Latest Only"));
      assert.ok(latestBtn, "Select Latest Only button must render");
      latestBtn.click();
      assert.equal(view.selectedAssetIds.size, 2, "Select Latest Only selects the 2 non-superseded assets");
      assert.ok(view.contentEl.querySelector(".tpt-cc-bulk-bar-locked"), "Locked bulk bar renders");
      const cartBtn = view.contentEl.querySelectorAll("button").find((b) => b.textContent.includes("Collapse Cart"));
      cartBtn.click();
      assert.equal(view.assetsCartOpen, false);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-cart-drawer").length, 0);

      // Verify Analytics & Posters tab stages Poster/Brief live into Share Kit Cart
      view.selectTab("analytics");
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-kpi-card").length, 5);
      const stageBtn = view.contentEl.querySelectorAll("button").find((b) => b.textContent.includes("Stage Poster / Brief"));
      assert.ok(stageBtn, "Stage Poster / Brief button must render");
      stageBtn.click();
      assert.equal(view.shareCart.ingredients.includeExecutivePoster, true);
      assert.equal(view.shareCart.ingredients.includeOledBrief, true);

      // Verify Share & Diff 3 recessed sub-tabs, Recipe click & Dual-Pane Transfer Studio
      view.selectTab("share");
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-transfer-pane").length, 2, "Dual-pane studio must always be visible");
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-zip-tree").length, 1, "ZIP tree preview must render");
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-recipe-pill").length, 4, "4 recipe pills must render");
      const irrBtn = view.contentEl.querySelectorAll(".tpt-cc-recipe-pill").find((b) => b.textContent.includes("Co-Coder IRR"));
      irrBtn.click();
      assert.equal(view.shareCart.activeRecipe, "co_coder_irr");
      assert.equal(view.shareCart.ingredients.includeQdc, true);
      assert.equal(view.selectedAssetIds.size, 2, "Recipe switch must preserve staged assets");

      view.shareSubTab = "diff";
      view.render();
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-transfer-pane").length, 0);
      view.shareSubTab = "methods";
      view.render();
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-methods-pre").length, 1);

      plugin.onunload();
    } finally {
      Module._load = origLoad;
      globalThis.document = origDoc;
    }
  });

  it("v1.24.0 verifies 8-tab order, compact Assets table, Cart staged list, Share + Add class & Snapshot Time-Machine Modal safety", async () => {
    function makeMockEl(tag = "div", opts = {}) {
      const classes = new Set();
      if (opts && opts.cls) {
        String(opts.cls).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      }
      const attrs = {};
      if (opts && opts.attr) {
        for (const [k, v] of Object.entries(opts.attr)) attrs[k] = String(v);
      }
      const listeners = {};
      const el = {
        tagName: String(tag).toUpperCase(),
        children: [],
        childNodes: [],
        textContent: opts && opts.text != null ? String(opts.text) : "",
        value: opts && opts.value != null ? String(opts.value) : "",
        checked: false,
        disabled: false,
        hidden: false,
        scrollTop: 0,
        scrollLeft: 0,
        style: {
          _vars: {},
          setProperty(k, v) { this._vars[k] = v; },
          removeProperty(k) { delete this._vars[k]; },
        },
        classList: {
          add(...cs) {
            for (const c of cs) {
              if (/\s/.test(String(c))) throw new Error(`Invalid space token in classList.add: ${c}`);
              classes.add(String(c));
            }
          },
          remove(...cs) { cs.forEach((c) => classes.delete(String(c))); },
          contains(c) { return classes.has(String(c)); },
          toggle(c, on) { if (on) classes.add(String(c)); else classes.delete(String(c)); },
        },
        addClass(c) { el.classList.add(c); return el; },
        removeClass(c) { el.classList.remove(c); return el; },
        hasClass(c) { return classes.has(String(c)); },
        setText(t) { el.textContent = String(t); return el; },
        setAttribute(k, v) { attrs[k] = String(v); },
        getAttribute(k) { return attrs[k]; },
        empty() { el.children = []; el.childNodes = []; el.textContent = ""; },
        remove() {},
        appendChild(child) { el.children.push(child); el.childNodes.push(child); return child; },
        insertBefore(child, ref) {
          const idx = ref ? el.children.indexOf(ref) : -1;
          if (idx >= 0) {
            el.children.splice(idx, 0, child);
            el.childNodes.splice(idx, 0, child);
          } else {
            el.children.unshift(child);
            el.childNodes.unshift(child);
          }
          return child;
        },
        append(...xs) { xs.forEach((x) => el.appendChild(x)); },
        addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
        removeEventListener() {},
        click() { (listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
        getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; },
        createEl(t, o) { const c = makeMockEl(t, o); el.appendChild(c); return c; },
        createDiv(o) { return el.createEl("div", o); },
        createSpan(o) { return el.createEl("span", o); },
        querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
          const out = [];
          const wantClass = sel.startsWith(".") ? sel.slice(1) : null;
          const walk = (node) => {
            for (const ch of node.children || []) {
              if (wantClass ? ch.hasClass && ch.hasClass(wantClass) : ch.tagName === sel.toUpperCase()) {
                out.push(ch);
              }
              walk(ch);
            }
          };
          walk(el);
          return out;
        },
      };
      return el;
    }

    const stubObsidian = createStubObsidian();
    stubObsidian.Modal = class Modal {
      constructor(app) {
        this.app = app;
        this.modalEl = makeMockEl("div");
        this.contentEl = makeMockEl("div");
      }
      open() { if (typeof this.onOpen === "function") this.onOpen(); }
      close() { if (typeof this.onClose === "function") this.onClose(); }
    };

    const origLoad = Module._load;
    const origDoc = globalThis.document;
    globalThis.document = {
      body: {
        classList: { contains: () => false },
        style: { setProperty() {}, removeProperty() {} },
      },
      createElement: (t) => makeMockEl(t),
      importNode: (n) => n,
    };
    Module._load = function (request) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };

    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const mockApp = {
        vault: { getName: () => "MyTestVault", getFiles: () => [], getMarkdownFiles: () => [] },
        workspace: { on: () => ({}), onLayoutReady: (cb) => cb(), getActiveFile: () => null, getActiveViewOfType: () => null, getMostRecentLeaf: () => null },
        metadataCache: { getFileCache: () => null },
        plugins: { plugins: {} },
      };
      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.24.0" });
      await plugin.onload();
      const savedPack = await plugin.saveCurrentAsStudyPack({ name: "Pilot Study", version: "1.0" });
      const builtin = require("../src/core/triage-core.js").BUILTIN_DISCIPLINE_PACKS[0];
      await plugin.installStudyPack(builtin, "full");
      assert.equal(plugin.settings.activeStudyPackId, builtin.id);
      assert.ok(plugin.settings.workspaceSnapshots.length >= 1);

      const view = plugin._views["taxonomy-command-center"]({});
      view.contentEl = makeMockEl("div");
      const cc = require("../src/core/command-center-core.js");
      view.researchAssets = [
        cc.classifyResearchAsset({
          id: "a1",
          fileName: "Vance 2024 AI Taxonomy Summary.md",
          ext: ".md",
          frontmatter: { citekey: "vance2024", year: "2024" },
          sizeBytes: 4096,
          mtime: Date.parse("2026-12-18T10:00:00Z"),
        }),
        cc.classifyResearchAsset({
          id: "a2",
          fileName: "VS — Vance 2024 (vance2024).excalidraw.md",
          ext: ".excalidraw.md",
          frontmatter: { citekey: "vance2024", year: "2024" },
          sizeBytes: 8192,
          mtime: Date.parse("2026-12-18T11:00:00Z"),
        }),
      ];
      view.recomputeTriageAnalytics();
      view.selectTab("assets");

      // Exact 8-tab progression order
      const tabIds = view.contentEl.querySelectorAll(".tpt-cc-tab-btn").map((b) => b.getAttribute("data-tab-id"));
      assert.deepEqual(tabIds, cc.COMMAND_CENTER_TAB_ORDER);

      // Compact Research Assets headers, stacked Visual Book pill, MM-DD-YY date & Cart staged list
      assert.ok(view.contentEl.querySelectorAll("th").some((th) => th.textContent === "Yr."));
      assert.ok(view.contentEl.querySelectorAll(".tpt-cc-th-stack").length === 1);
      assert.ok(view.contentEl.querySelectorAll(".is-stacked-chip").length >= 1);
      const dateTd = view.contentEl.querySelectorAll("td").find((td) => td.textContent === "12-18-26");
      assert.ok(dateTd, "Compact MM-DD-YY date must render");
      assert.equal(dateTd.getAttribute("aria-label"), "2026-12-18");

      const latestBtn = view.contentEl.querySelectorAll("button").find((b) => b.textContent.includes("Select Latest Only"));
      latestBtn.click();
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-cart-staged-list").length, 1);

      // Share Builder + Add buttons carry non-wrap class
      view.selectTab("share");
      view.clearStagedAssets();
      assert.ok(view.contentEl.querySelectorAll(".tpt-cc-transfer-add-btn").length >= 1);

      // Clicking header Time-Machine… opens Snapshot Time-Machine Modal WITHOUT mutating workspace state
      const snapsBefore = plugin.settings.workspaceSnapshots.length;
      const restoreHeaderBtn = view.contentEl.querySelectorAll("button").find((b) => b.textContent.includes("Time-Machine…"));
      assert.ok(restoreHeaderBtn);
      restoreHeaderBtn.click();
      assert.equal(plugin.settings.activeStudyPackId, builtin.id, "Opening modal must NOT silently restore workspace");
      assert.ok(view.lastSnapshotModal && view.lastSnapshotModal.modalEl.hasClass("tpt-cc-snapshot-modal"));
      assert.ok(view.lastSnapshotModal.contentEl.querySelector(".tpt-cc-snapshot-safety"));
      assert.ok(view.lastSnapshotModal.contentEl.querySelectorAll(".tpt-cc-snapshot-item").length >= 1);

      // Confirming inside modal restores state AND auto-saves pre-restore safety snapshot
      const confirmBtn = view.lastSnapshotModal.contentEl
        .querySelectorAll("button")
        .find((b) => b.textContent.includes("Restore Selected Snapshot"));
      assert.ok(confirmBtn);
      confirmBtn.click();
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(plugin.settings.activeStudyPackId, savedPack.id, "Confirming restores previous study pack");
      assert.equal(plugin.settings.workspaceSnapshots.length, snapsBefore + 1, "Safety snapshot auto-saved");
      assert.ok(plugin.settings.workspaceSnapshots[0].label.startsWith("Before restore:"));

      plugin.onunload();
    } finally {
      Module._load = origLoad;
      globalThis.document = origDoc;
    }
  });

  it("v1.27.0 ResearchRadarView detects ZotFlow & inline-only AI notes, renders bento logo, pin, quote drawer & filters", async () => {
    function makeRadarMockEl(tag = "div", opts = {}) {
      const classes = new Set();
      if (opts && opts.cls) String(opts.cls).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      const attrs = {};
      const listeners = {};
      const el = {
        tagName: String(tag).toUpperCase(),
        children: [],
        childNodes: [],
        textContent: opts && opts.text != null ? String(opts.text) : "",
        value: opts && opts.value != null ? String(opts.value) : "",
        type: "",
        style: { setProperty() {}, removeProperty() {} },
        addClass(c) { String(c || "").split(/\s+/).filter(Boolean).forEach((x) => classes.add(x)); return el; },
        removeClass(c) { classes.delete(c); return el; },
        hasClass(c) { return classes.has(c); },
        setAttribute(k, v) { attrs[k] = String(v); },
        getAttribute(k) { return attrs[k] ?? null; },
        appendChild(ch) { el.children.push(ch); el.childNodes.push(ch); return ch; },
        appendText(t) { el.textContent += String(t); return el; },
        empty() { el.children.length = 0; el.childNodes.length = 0; el.textContent = ""; },
        createEl(t, o) { const c = makeRadarMockEl(t, o); el.appendChild(c); return c; },
        createDiv(o) { return el.createEl("div", o); },
        createSpan(o) { return el.createEl("span", o); },
        addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
        click() { (listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} })); },
        querySelectorAll(sel) {
          const out = [];
          const walk = (n) => {
            if (!n || !n.children) return;
            for (const c of n.children) {
              const hit =
                (sel.startsWith(".") && c.hasClass && c.hasClass(sel.slice(1))) ||
                c.tagName === sel.toUpperCase();
              if (hit) out.push(c);
              walk(c);
            }
          };
          walk(el);
          return out;
        },
        querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
      };
      return el;
    }

    const origDoc = globalThis.document;
    globalThis.document = {
      body: makeRadarMockEl("body"),
      createElement: (t) => makeRadarMockEl(t),
      importNode: (node) => node,
    };
    const origDOMParser = globalThis.DOMParser;
    globalThis.DOMParser = class {
      parseFromString(str) {
        const ariaM = /aria-label="([^"]+)"/.exec(str);
        const node = makeRadarMockEl("svg");
        node.nodeName = "svg";
        if (ariaM) node.setAttribute("aria-label", ariaM[1]);
        node._rawSvg = str;
        return { documentElement: node };
      }
    };

    const origLoad = Module._load;
    const stubObsidian = createStubObsidian();
    stubObsidian.ItemView = class {
      constructor(leaf) { this.leaf = leaf; this.app = leaf?.app; this.contentEl = makeRadarMockEl("div"); }
      registerEvent() {}
    };
    Module._load = function (request, parent, isMain) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };

    try {
      const zfFile = Object.assign(new stubObsidian.TFile(), {
        path: "Papers/@chen2023equity.md",
        name: "@chen2023equity.md",
        basename: "@chen2023equity",
        extension: "md",
        stat: { mtime: 1000 },
        _content: [
          "---",
          "citationKey: chen2023equity",
          'title: "Urban Heat Equity and Municipal Canopy Governance"',
          "year: 2023",
          "zotero-key: AAAA1111",
          "library-id: 1234567",
          "---",
          "## Abstract",
          "> Municipal canopy programs distribute cooling benefits unevenly across neighborhoods.",
          "",
          "See also cited group study [Okafor 2024](zotero://select/groups/998877/items/CCCC3333).",
          "",
          "> [!zotflow-highlight-#ffd400] [Chen et al., p.142](obsidian://zotflow?type=open-annotation&libraryID=1234567&key=BBBB2222)",
          "> > Neighborhood cooling equity required binding community governance charters.",
          "",
          '<span style="color: rgb(126, 131, 134);">Neutral dark mode text</span>',
        ].join("\n"),
      });

      const inlineAiFile = Object.assign(new stubObsidian.TFile(), {
        path: "Papers/@inline2026.md",
        name: "@inline2026.md",
        basename: "@inline2026",
        extension: "md",
        stat: { mtime: 2000 },
        _content: [
          "---",
          "citekey: inline2026",
          'title: "Inline Only Study"',
          "---",
          '<mark class="hl-slot-4" data-tnt-ai="1">Community oversight shifted cooling outcomes across districts.</mark> (p. 9)',
        ].join("\n"),
      });

      const manualMarkFile = Object.assign(new stubObsidian.TFile(), {
        path: "Papers/@patel2025manual.md",
        name: "@patel2025manual.md",
        basename: "@patel2025manual",
        extension: "md",
        stat: { mtime: 2500 },
        _content: [
          "---",
          "citekey: patel2025manual",
          'title: "Manual Note-Taker Highlight Study"',
          "---",
          '<mark class="hl-slot-2">Manual Note-Taker highlight without AI callouts must still enter corpus saturation.</mark> (p. 21)',
        ].join("\n"),
      });

      const vbFile = Object.assign(new stubObsidian.TFile(), {
        path: "Visual Summaries/chen2023equity.excalidraw.md",
        name: "chen2023equity.excalidraw.md",
        basename: "chen2023equity.excalidraw",
        extension: "md",
        stat: { mtime: 3000 },
        _content: "---\ntpt_source_note: Papers/@chen2023equity.md\n---\n",
      });

      const fileMap = new Map([
        [zfFile.path, zfFile],
        [inlineAiFile.path, inlineAiFile],
        [manualMarkFile.path, manualMarkFile],
        [vbFile.path, vbFile],
      ]);

      const mockApp = {
        vault: {
          adapter: { basePath: "/tmp/mock" },
          getAbstractFileByPath: (p) => fileMap.get(p) || null,
          getMarkdownFiles: () => [zfFile, inlineAiFile, manualMarkFile, vbFile],
          cachedRead: async (f) => f._content || "",
          read: async (f) => f._content || "",
          on: () => ({}),
        },
        metadataCache: {
          getFileCache: (f) => {
            if (f === zfFile) {
              return { frontmatter: { citationKey: "chen2023equity", title: "Urban Heat Equity and Municipal Canopy Governance", year: 2023, "zotero-key": "AAAA1111", "library-id": 1234567 } };
            }
            if (f === inlineAiFile) {
              return { frontmatter: { citekey: "inline2026", title: "Inline Only Study" } };
            }
            if (f === manualMarkFile) {
              return { frontmatter: { citekey: "patel2025manual", title: "Manual Note-Taker Highlight Study" } };
            }
            if (f === vbFile) {
              return { frontmatter: { tpt_source_note: "Papers/@chen2023equity.md" } };
            }
            return null;
          },
          getFirstLinkpathDest: (p) => fileMap.get(p) || null,
          on: () => ({}),
        },
        workspace: {
          getActiveFile: () => zfFile,
          on: () => ({}),
          onLayoutReady: (cb) => cb(),
        },
        plugins: { plugins: {} },
      };

      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.27.0" });
      await plugin.onload();

      // 1. ZotFlow note is detected, frontmatter zotero-key beats cited body zotero:// links,
      //    and neither library-id nor a cited body group link pollutes zoteroGroupID.
      const zfSnap = await plugin.computeRadarSnapshotForFile(zfFile, { force: true });
      assert.equal(zfSnap.isTriaged, true, "ZotFlow note detected as annotated/triaged");
      assert.equal(zfSnap.triageOrigin, "highlights");
      assert.equal(zfSnap.slotTotal, 1, "Neutral #7E8386 text ignored cleanly");
      assert.equal(zfSnap.zoteroGroupID, null, "Neither library-id nor body group citations pollute zoteroGroupID");
      assert.equal(zfSnap.zoteroUri, "zotero://select/library/items/AAAA1111", "Frontmatter zotero-key takes precedence over body-cited zotero:// link");

      // 2. Inline-only data-tnt-ai="1" note detected as AI triaged
      const inlineSnap = await plugin.computeRadarSnapshotForFile(inlineAiFile, { force: true });
      assert.equal(inlineSnap.isTriaged, true, "Inline-only AI note detected");
      assert.equal(inlineSnap.triageOrigin, "ai");
      assert.equal(inlineSnap.slotCounts[3], 1);

      // 2b. Manual Note-Taker <mark class="hl-..."> note enters corpus saturation scan
      const corpus = await plugin.scanVaultCorpusForSaturation();
      assert.ok(
        corpus.items.some((it) => it.path === manualMarkFile.path),
        "Manual Note-Taker <mark class=\"hl-...\"> literature note included in saturation corpus"
      );

      // 3. Excalidraw Visual Book resolves back to parent paper note
      const vbSnap = await plugin.computeRadarSnapshotForFile(vbFile, { force: true });
      assert.equal(vbSnap.isTriaged, true);
      assert.equal(vbSnap.citekey, "chen2023equity");
      assert.equal(vbSnap.visualBookPath, vbFile.path);

      // 4. ResearchRadarView renders bento logo, pin button, Highlights Only badge, ribbon & quote drawer
      let batchCalls = 0;
      let diffCalls = 0;
      plugin.openBatchTriageModal = () => { batchCalls += 1; };
      plugin.openRunHistoryDiffModal = () => { diffCalls += 1; };
      const radarFactory = plugin._views["taxonomy-research-radar"];
      const radarView = radarFactory({ app: mockApp });
      await radarView.onOpen();
      const logoSvg = radarView.contentEl.querySelector(".tpt-radar-logo-host")?.querySelector("svg");
      assert.ok(logoSvg, "Research Radar bento logo SVG mounted in sidebar header");
      assert.equal(logoSvg.getAttribute("aria-label"), "Research Radar logo");
      assert.equal(radarView.contentEl.querySelectorAll(".tpt-radar-ribbon-seg").length, 1);
      assert.ok(radarView.contentEl.querySelectorAll(".tpt-radar-badge").some((b) => b.textContent.includes("Highlights Only")));

      // Clicking SUM pill on a highlights-only note triggers Triage (not Run History Diff)
      const sumPill = radarView.contentEl.querySelectorAll(".tpt-radar-cov-pill").find((b) => b.textContent === "SUM");
      assert.ok(sumPill, "SUM coverage pill rendered");
      sumPill.click();
      assert.equal(batchCalls, 1, "SUM pill launches Triage on highlights-only notes");
      assert.equal(diffCalls, 0, "SUM pill does not open Run History Diff when no AI summary exists");

      // Clicking the ribbon segment opens the inline Quote Evidence Drawer
      radarView.contentEl.querySelector(".tpt-radar-ribbon-seg").click();
      assert.equal(radarView.contentEl.querySelectorAll(".tpt-radar-quote-drawer").length, 1);

      // Toggling Pin persists across active file change
      const pinBtn = radarView.contentEl.querySelectorAll(".tpt-radar-icon-btn")[0];
      pinBtn.click();
      assert.equal(radarView.isPinned, true);

      plugin.onunload();
    } finally {
      Module._load = origLoad;
      globalThis.document = origDoc;
      if (origDOMParser === undefined) delete globalThis.DOMParser;
      else globalThis.DOMParser = origDOMParser;
    }
  });

  it("v1.28.0 Zotero Desk Layer 0 adapter resolves PDF/note views, group frontmatter, binaries, annotations, and search", async () => {
    const origLoad = Module._load;
    const stubObsidian = createStubObsidian();
    Module._load = function (request, parent, isMain) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };
    const origReg = globalThis.__researcherSuiteRegistry;
    const origWin = globalThis.window;
    const origDoc = globalThis.document;
    globalThis.document = {
      body: {
        style: { setProperty() {}, removeProperty() {} },
        classList: { contains: () => false },
      },
    };
    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const fakePdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]).buffer;
      const zdApi = {
        apiVersion: 1,
        getItems: (opts) => {
          const rows = [
            {
              key: "T7VSV4FB",
              itemType: "journalArticle",
              title: "Art and authenticity",
              creators: "Locher et al.",
              year: "2015",
              displayLabel: "Locher et al. (2015) — Art and authenticity",
              libraryScope: "groups/6804060",
              libraryName: "PhD Group",
              primaryPdf: { key: "F7KXN65G", filename: "locher2015.pdf" },
              abstractNote: "Behavioral and eye-movement analyses.",
              date: "2015",
              dateModified: "2026-12-20T00:00:00Z",
              children: [{ key: "F7KXN65G" }],
            },
          ];
          if (opts && opts.query) {
            const q = String(opts.query).toLowerCase();
            return rows.filter((r) => r.displayLabel.toLowerCase().includes(q));
          }
          return rows;
        },
        getItemByKey: (key, scope) => (
          key === "T7VSV4FB" && (!scope || scope === "groups/6804060")
            ? { key: "T7VSV4FB", title: "Art and authenticity", libraryScope: "groups/6804060", primaryPdf: { key: "F7KXN65G" } }
            : null
        ),
        getAllNotes: ({ parentItemId } = {}) => (
          parentItemId === "groups/6804060:T7VSV4FB"
            ? [{ id: "groups/6804060:note:NOTE1234", key: "NOTE1234", libraryScope: "groups/6804060", parentKey: "T7VSV4FB", parentTitle: "Art and authenticity", fullText: "Child synthesis note." }]
            : [{ id: "groups/6804060:note:NOTE1234", key: "NOTE1234", libraryScope: "groups/6804060", parentKey: "T7VSV4FB", parentTitle: "Art and authenticity", fullText: "Child synthesis note." }]
        ),
        getAnnotationsForItem: (key, scope) => (
          key === "T7VSV4FB" && scope === "groups/6804060"
            ? [{ annotationKey: "ANN00001", attachmentKey: "F7KXN65G", groupId: "6804060", text: "Eye-movement evidence.", comment: "Core claim", color: "#FFD400", pageLabel: "2", position: { pageIndex: 1 } }]
            : []
        ),
        getAllAnnotations: () => [
          { annotationKey: "ANN00001", attachmentKey: "F7KXN65G", groupId: "6804060", text: "Eye-movement evidence.", comment: "Core claim", color: "#FFD400", pageLabel: "2", position: { pageIndex: 1 } },
        ],
        resolveAttachmentBinary: async (spec) => (spec && spec.attachmentKey === "F7KXN65G" ? fakePdfBytes : null),
      };
      globalThis.__researcherSuiteRegistry = {
        getPlugin: (id) => (id === "taxonomy-zotero-sync" ? zdApi : null),
        listPlugins: () => [Object.assign({ id: "taxonomy-zotero-sync" }, zdApi)],
      };
      globalThis.window = { __researcherSuiteRegistry: globalThis.__researcherSuiteRegistry };

      const mockApp = {
        workspace: {
          on: () => ({}),
          onLayoutReady: (cb) => cb(),
          getActiveFile: () => null,
          getActiveViewOfType: () => null,
          getMostRecentLeaf: () => null,
        },
        vault: {
          getFiles: () => [],
          getMarkdownFiles: () => [],
          getAbstractFileByPath: () => null,
        },
        metadataCache: {
          getFileCache: () => null,
          on: () => ({}),
        },
        plugins: {
          plugins: {
            "taxonomy-zotero-sync": { manifest: { id: "taxonomy-zotero-sync", version: "1.10.1" }, api: zdApi, settings: { notesFolder: "_Literature_Notes" } },
          },
        },
        secretStorage: { getSecret: (k) => (k === "taxonomy-zotero-sync-api-key" ? "zd-secret-key" : "") },
      };
      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.28.0" });
      await plugin.onload();

      assert.equal(plugin.getZoteroDeskApi(), zdApi);
      assert.equal(plugin.getZoteroApiKey(), "zd-secret-key");
      assert.equal(plugin.resolveSummaryFolder(""), "_Literature_Notes");

      // PDF Reader tab context + binary + annotations
      mockApp.workspace.getMostRecentLeaf = () => ({
        view: {
          getViewType: () => "taxonomy-zotero-sync-pdf",
          getState: () => ({ attachmentKey: "F7KXN65G", parentKey: "T7VSV4FB", libraryScope: "groups/6804060", title: "locher2015.pdf" }),
        },
      });
      const pdfCtx = plugin.resolveZoteroContext();
      assert.equal(pdfCtx.key, "F7KXN65G");
      assert.equal(pdfCtx.parentKey, "T7VSV4FB");
      assert.equal(pdfCtx.libraryScope, "groups/6804060");
      assert.equal(pdfCtx.libraryID, "6804060");
      assert.equal(pdfCtx.attachmentOnly, true);
      const pdfRes = await plugin.readZoteroDeskPdf(pdfCtx);
      assert.equal(pdfRes.source, "zotero-desk");
      assert.equal(pdfRes.arrayBuffer.byteLength, 5);
      const anns = plugin.readZoteroDeskAnnotations(pdfCtx);
      assert.equal(anns.length, 1);
      assert.equal(anns[0].data.annotationText, "Eye-movement evidence.");

      // Note tab context + span highlight default
      const noteView = {
        getViewType: () => "taxonomy-zotero-sync-note",
        noteState: { noteId: "groups/6804060:note:NOTE1234", key: "NOTE1234", libraryScope: "groups/6804060", title: "Note" },
      };
      mockApp.workspace.getMostRecentLeaf = () => ({ view: noteView });
      const noteCtx = plugin.resolveZoteroContext();
      assert.equal(noteCtx.key, "T7VSV4FB");
      assert.equal(noteCtx.libraryScope, "groups/6804060");
      assert.equal(noteCtx.attachmentOnly, false);
      assert.equal(plugin.getNoteTakerHighlightStyleDefaults(noteView).highlightFormat, "span");

      // Markdown literature note frontmatter with zotero-library
      mockApp.workspace.getMostRecentLeaf = () => null;
      mockApp.workspace.getActiveFile = () => ({ extension: "md", basename: "Locher" });
      mockApp.metadataCache.getFileCache = () => ({
        frontmatter: { "zotero-key": "T7VSV4FB", "zotero-library": "groups/6804060" },
      });
      const fmCtx = plugin.resolveZoteroContext();
      assert.equal(fmCtx.libraryScope, "groups/6804060");
      assert.equal(fmCtx.libraryID, "6804060");

      // Instant search + profile attach
      const hits = await plugin.searchZoteroLocalItems("Locher");
      assert.equal(hits.length, 1);
      assert.equal(hits[0].key, "T7VSV4FB");
      assert.equal(hits[0].libraryScope, "groups/6804060");
      const prof = { sources: [] };
      await plugin.attachZoteroLocalItemToProfile(prof, hits[0]);
      assert.ok(prof.sources[0].excerpt.includes("Child synthesis note."));

      // Suite health & detected plugins prefer Zotero Desk
      const sh = plugin.getSuiteHealthStatus();
      assert.equal(sh.companions.find((c) => c.id === "bridge").label, "Zotero Desk");
      const det = plugin.getDetectedSuitePlugins();
      assert.equal(det.find((r) => r.layer === 0).id, "taxonomy-zotero-sync");
      assert.ok(det.some((r) => r.id === "evidence-loom" && r.layer === 3.5));
      assert.equal(plugin.isEvidenceLoomInstalled(), false);

      // 1.29.0 verifyNoteInCitationProvenanceAuditor prefers Layer 4 Registry contract
      let regAuditedFile = null;
      globalThis.__researcherSuiteRegistry = {
        getPlugin: (id) =>
          id === "citation-provenance"
            ? { auditFile: async (f) => { regAuditedFile = f; return { summary: { score: 100 } }; } }
            : null,
      };
      globalThis.window.__researcherSuiteRegistry = globalThis.__researcherSuiteRegistry;
      const synthFile = Object.assign(new stubObsidian.TFile(), { path: "_Research_Assets/synth.md", name: "synth.md", extension: "md" });
      mockApp.vault.getAbstractFileByPath = (p) => (p === synthFile.path ? synthFile : null);
      const okAudit = await plugin.verifyNoteInCitationProvenanceAuditor(synthFile);
      assert.equal(okAudit, true);
      assert.equal(regAuditedFile, synthFile);
      assert.equal(plugin.getDetectedSuitePlugins().find((r) => r.id === "taxonomy-pdf-triage").name, "Taxonomy Triage");

      plugin.onunload();
    } finally {
      Module._load = origLoad;
      if (origDoc === undefined) delete globalThis.document;
      else globalThis.document = origDoc;
      if (origReg === undefined) delete globalThis.__researcherSuiteRegistry;
      else globalThis.__researcherSuiteRegistry = origReg;
      if (origWin === undefined) delete globalThis.window;
      else globalThis.window = origWin;
    }
  });

  it("v1.31.0 lifts 250-paper cap with incremental cache, sidecar run-ledger LRU, getSettingDefinitions & 404 model recovery", async () => {
    const stubObsidian = createStubObsidian();
    const origLoad = Module._load;
    const origDoc = globalThis.document;
    globalThis.document = {
      body: { style: { setProperty() {}, removeProperty() {} }, classList: { contains: () => false, add() {}, remove() {} } },
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener() {},
      removeEventListener() {},
    };
    Module._load = (request, parent, isMain) => {
      if (request === "obsidian") return stubObsidian;
      return origLoad(request, parent, isMain);
    };
    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const files = [];
      const fileText = new Map();
      const fmMap = new Map();
      for (let i = 0; i < 300; i++) {
        const p = `Lit/Paper_${String(i).padStart(3, "0")}.md`;
        const f = Object.assign(new stubObsidian.TFile(), {
          path: p,
          name: `Paper_${i}.md`,
          basename: `Paper_${i}`,
          extension: "md",
          stat: { mtime: 1000 + i, size: 120 + i },
          parent: { path: "Lit" },
        });
        files.push(f);
        fileText.set(p, `---\ntpt_reading_tier: Tier 1\n---\n> - "Empirical finding sentence number ${i} verifying corpus scalability."\n`);
        fmMap.set(p, { frontmatter: { tpt_reading_tier: "Tier 1", title: `Paper ${i}`, citekey: `author${i}` } });
      }
      const adapterStore = new Map();
      let savedDataCount = 0;
      const mockApp = {
        vault: {
          getMarkdownFiles: () => files,
          getFiles: () => files,
          cachedRead: async (f) => fileText.get(f.path) || "",
          getAbstractFileByPath: (p) => files.find((f) => f.path === p) || null,
          adapter: {
            exists: async (p) => adapterStore.has(p),
            read: async (p) => adapterStore.get(p),
            write: async (p, data) => { adapterStore.set(p, String(data)); },
          },
        },
        metadataCache: { getFileCache: (f) => fmMap.get(f.path) || null },
        workspace: { onLayoutReady: (cb) => cb(), getActiveFile: () => null, on: () => ({}), getLeavesOfType: () => [] },
        commands: { commands: {} },
      };
      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.31.0", dir: ".obsidian/plugins/taxonomy-pdf-triage" });
      plugin.saveData = async (d) => { savedDataCount++; plugin._savedDataSnapshot = JSON.parse(JSON.stringify(d)); };
      plugin.loadData = async () => ({
        runLedger: {
          "Lit/Legacy_0.md": [{ runId: "r-leg", version: "v1", createdAt: "2025-01-01T00:00:00Z" }],
        },
      });
      await plugin.loadSettings();

      // 1) Legacy migration to sidecar run-ledger-index.json
      assert.ok(adapterStore.has(".obsidian/plugins/taxonomy-pdf-triage/run-ledger-index.json"));
      assert.equal(Object.keys(plugin.settings.runLedger).length, 0);
      assert.equal(plugin.getRunLedgerMap()["Lit/Legacy_0.md"].length, 1);

      // 2) Cold scan over 300 papers (no 250-paper cap!)
      const scan1 = await plugin.scanVaultCorpusForSaturation();
      assert.equal(scan1.items.length, 300);
      assert.equal(scan1.truncated, false);
      assert.equal(scan1.coldReads, 300);
      assert.equal(scan1.cacheHits, 0);

      // 3) Warm incremental cache hit
      const scan2 = await plugin.scanVaultCorpusForSaturation();
      assert.equal(scan2.items.length, 300);
      assert.equal(scan2.cacheHits, 300);
      assert.equal(scan2.coldReads, 0);

      // 4) Configurable truncation cap
      plugin.settings.maxCorpusScanPapers = 60;
      const scan3 = await plugin.scanVaultCorpusForSaturation();
      assert.equal(scan3.items.length, 60);
      assert.equal(scan3.truncated, true);
      assert.equal(scan3.totalMatchedCandidates, 300);

      // 5) Sidecar run-ledger handles 300 entries without 250 cap & LRU evicts oldest timestamp when capped
      plugin.settings.maxRunLedgerEntries = 5000;
      const ledger = plugin.getRunLedgerMap();
      for (let i = 0; i < 300; i++) {
        ledger[`Lit/Paper_${i}.md`] = [{ runId: `r${i}`, version: "v1", createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() }];
      }
      await plugin.saveRunLedgerIndex();
      assert.equal(Object.keys(plugin.getRunLedgerMap()).length, 301);
      plugin.settings.maxRunLedgerEntries = 10;
      await plugin.saveRunLedgerIndex();
      const keptKeys = Object.keys(plugin.getRunLedgerMap());
      assert.equal(keptKeys.length, 10);
      assert.ok(!keptKeys.includes("Lit/Legacy_0.md"), "Oldest entry must be evicted first by timestamp");
      assert.ok(keptKeys.includes("Lit/Paper_299.md"), "Newest entry must survive LRU eviction");
      assert.ok(savedDataCount >= 1);

      // 6) Obsidian 1.13+ getSettingDefinitions()
      await plugin.onload();
      const tab = plugin._settingTabs[0];
      assert.equal(typeof tab.getSettingDefinitions, "function");
      const defs = tab.getSettingDefinitions();
      assert.ok(Array.isArray(defs) && defs.length >= 10);
      assert.ok(defs.some((d) => d.id === "maxCorpusScanPapers"));
      assert.ok(defs.some((d) => d.id === "maxRunLedgerEntries"));

      assert.equal(typeof tab.renderTab, "function");
      assert.equal(typeof tab.getElementForDefinition, "function");

      // 7) HTTP 404 / deprecated model error detector (incl. Obsidian requestUrl status object)
      assert.equal(plugin.isModelUnavailableError(new Error("HTTP 404: models/gemini-2.5-flash is no longer available")), true);
      assert.equal(plugin.isModelUnavailableError(Object.assign(new Error("Request failed, status 404"), { status: 404 })), true);
      assert.equal(plugin.isModelUnavailableError(new Error("The model gemini-2.5-flash is deprecated and unsupported")), true);
      assert.equal(plugin.isModelUnavailableError(new Error("Model foo does not exist")), true);
      assert.equal(plugin.isModelUnavailableError(Object.assign(new Error("HTTP 429: Rate limit exceeded"), { status: 429 })), false);

      plugin.onunload();
    } finally {
      Module._load = origLoad;
      if (origDoc === undefined) delete globalThis.document;
      else globalThis.document = origDoc;
    }
  });

  it("v1.31.1 opens .excalidraw.md directly in Excalidraw view & mounts Research Radar 3-mode Paper Browser", async () => {
    const fs = require("fs");
    const path = require("path");
    const stubObsidian = createStubObsidian();
    const origLoad = Module._load;
    const origDoc = globalThis.document;
    globalThis.document = {
      body: { style: { setProperty() {}, removeProperty() {} }, classList: { contains: () => false } },
    };
    Module._load = function (request) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };
    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const setViewStateCalls = [];
      let revealedLeaf = null;
      const mockLeaf = {
        view: { getViewType: () => "excalidraw" },
        setViewState: async (st) => { setViewStateCalls.push(st); },
        openFile: async () => { throw new Error("Should use setViewState(excalidraw) directly instead of openFile"); },
      };
      const mockApp = {
        viewRegistry: { viewByType: { excalidraw: () => {} } },
        workspace: {
          getLeaf: () => mockLeaf,
          revealLeaf: (l) => { revealedLeaf = l; },
          on: () => ({}),
          onLayoutReady: (cb) => cb(),
        },
        vault: { getFiles: () => [], getMarkdownFiles: () => [] },
        metadataCache: { getFileCache: () => null },
        plugins: { plugins: { "obsidian-excalidraw-plugin": {} } },
      };
      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.31.1" });
      await plugin.onload();
      const vbFile = Object.assign(new stubObsidian.TFile(), {
        path: "_Visual_Books/VSA — Test.excalidraw.md",
        name: "VSA — Test.excalidraw.md",
        extension: "md",
      });
      await plugin.openVisualBookFile(vbFile, { forceOpen: true });
      assert.equal(setViewStateCalls.length, 1);
      assert.equal(setViewStateCalls[0].type, "excalidraw");
      assert.equal(setViewStateCalls[0].state.file, vbFile.path);
      assert.equal(revealedLeaf, mockLeaf);

      const radarSrc = fs.readFileSync(path.join(__dirname, "../src/research-radar-view.js"), "utf8");
      assert.ok(radarSrc.includes("class RadarPaperBrowserModal"));
      assert.ok(radarSrc.includes("tpt-radar-browse-btn"));
      assert.ok(radarSrc.includes("Zotero Collections"));
      assert.ok(radarSrc.includes("Vault Folders"));
      plugin.onunload();
    } finally {
      Module._load = origLoad;
      if (origDoc === undefined) delete globalThis.document;
      else globalThis.document = origDoc;
    }
  });

  it("Wave 2 Batch 4B hardening: fail-closed IRB egress, fileManager.trashFile, multi-doc CSS vars, Settings search 27/27, atomic URI repair, popout Escape/clipboard/drag, and W2-ZP-21 pill", async () => {
    const fs = require("fs");
    const path = require("path");
    const stubObsidian = createStubObsidian();
    const origLoad = Module._load;
    const origDoc = globalThis.document;
    const origWin = globalThis.window;

    // Minimal DOM element mock supporting dataset, querySelector, attributes, and classes
    function makeEl(tag, opts, ownerDoc) {
      const el = {
        tagName: String(tag || "div").toUpperCase(),
        nodeName: String(tag || "div").toUpperCase(),
        nodeType: 1,
        ownerDocument: ownerDoc,
        children: [],
        parentNode: null,
        classList: new Set(),
        dataset: {},
        attrs: {},
        style: {
          _props: {},
          setProperty(k, v) { this._props[k] = v; },
          removeProperty(k) { delete this._props[k]; },
        },
        listeners: {},
        textContent: (opts && opts.text) || "",
        value: (opts && opts.value) || "",
        checked: false,
        disabled: false,
        hidden: false,
        offsetWidth: 100,
        addClass(...cs) {
          for (const c of cs) for (const part of String(c || "").split(/\s+/).filter(Boolean)) this.classList.add(part);
        },
        removeClass(...cs) {
          for (const c of cs) for (const part of String(c || "").split(/\s+/).filter(Boolean)) this.classList.delete(part);
        },
        toggleClass(c, on) { if (on) this.addClass(c); else this.removeClass(c); },
        setText(t) { this.textContent = String(t == null ? "" : t); },
        setAttribute(k, v) {
          this.attrs[k] = String(v);
          if (k.startsWith("data-")) {
            const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
            this.dataset[camel] = String(v);
          }
        },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
        removeAttribute(k) { delete this.attrs[k]; },
        addEventListener(ev, fn) {
          if (!this.listeners[ev]) this.listeners[ev] = [];
          this.listeners[ev].push(fn);
        },
        removeEventListener(ev, fn) {
          if (this.listeners[ev]) this.listeners[ev] = this.listeners[ev].filter((f) => f !== fn);
        },
        appendChild(ch) {
          if (ch) { ch.parentNode = this; this.children.push(ch); }
          return ch;
        },
        insertBefore(ch, ref) {
          if (!ch) return ch;
          ch.parentNode = this;
          const idx = this.children.indexOf(ref);
          if (idx >= 0) this.children.splice(idx, 0, ch);
          else this.children.unshift(ch);
          return ch;
        },
        empty() { this.children = []; this.textContent = ""; },
        remove() {
          if (this.parentNode && Array.isArray(this.parentNode.children)) {
            this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
          }
          this.parentNode = null;
        },
        createEl(t, o) {
          const c = makeEl(t, o, this.ownerDocument);
          if (o && o.cls) c.addClass(o.cls);
          if (o && o.attr) for (const [k, v] of Object.entries(o.attr)) c.setAttribute(k, v);
          this.appendChild(c);
          return c;
        },
        createDiv(o) { return this.createEl("div", o); },
        createSpan(o) { return this.createEl("span", o); },
        querySelectorAll(sel) {
          const out = [];
          const idM = /^\[data-setting-id="([^"]+)"\]$/.exec(sel);
          const syncM = /^\[data-sync-ownership\]$/.exec(sel);
          const clsM = /^\.([A-Za-z0-9_-]+)$/.exec(sel);
          const visit = (node) => {
            if (!node || !node.children) return;
            for (const ch of node.children) {
              let match = false;
              if (idM) match = ch.dataset?.settingId === idM[1] || ch.attrs?.["data-setting-id"] === idM[1];
              else if (syncM) match = Object.prototype.hasOwnProperty.call(ch.attrs || {}, "data-sync-ownership");
              else if (clsM) match = ch.classList && ch.classList.has(clsM[1]);
              if (match) out.push(ch);
              visit(ch);
            }
          };
          visit(this);
          return out;
        },
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      };
      // Make classList compatible with DOMTokenList methods
      el.classList.contains = (c) => el.classList.has(c);
      el.classList.remove = (c) => el.classList.delete(c);
      return el;
    }

    function makeDoc(win) {
      const doc = {
        nodeType: 9,
        defaultView: win,
        _listeners: {},
        createElement(tag) { return makeEl(tag, null, doc); },
        createElementNS(_ns, tag) { return makeEl(tag, null, doc); },
        createDocumentFragment() { return makeEl("fragment", null, doc); },
        importNode(n) { return n; },
        addEventListener(ev, fn) {
          if (!this._listeners[ev]) this._listeners[ev] = [];
          this._listeners[ev].push(fn);
        },
        removeEventListener(ev, fn) {
          if (this._listeners[ev]) this._listeners[ev] = this._listeners[ev].filter((f) => f !== fn);
        },
        querySelector(sel) { return this.body.querySelector(sel); },
        querySelectorAll(sel) { return this.body.querySelectorAll(sel); },
      };
      doc.body = makeEl("body", null, doc);
      return doc;
    }

    const mainCopied = [];
    const popCopied = [];
    const mainWin = {
      navigator: { clipboard: { writeText: async (s) => { mainCopied.push(s); } } },
      setTimeout,
      clearTimeout,
      requestAnimationFrame: (fn) => fn(),
      addEventListener() {},
      removeEventListener() {},
    };
    const popWin = {
      navigator: { clipboard: { writeText: async (s) => { popCopied.push(s); } } },
      setTimeout,
      clearTimeout,
      requestAnimationFrame: (fn) => fn(),
      addEventListener() {},
      removeEventListener() {},
    };
    const mainDoc = makeDoc(mainWin);
    const popDoc = makeDoc(popWin);
    globalThis.document = mainDoc;
    globalThis.window = mainWin;

    // Upgrade Setting stub to create real .setting-item DOM nodes for W2-FA-36 verification
    stubObsidian.Setting = class RichSetting {
      constructor(containerEl) {
        this.settingEl = containerEl.createDiv({ cls: "setting-item" });
        this.nameEl = this.settingEl.createDiv({ cls: "setting-item-name" });
      }
      setName(n) { this.nameEl.setText(n); return this; }
      setDesc() { return this; }
      setHeading() { this.settingEl.addClass("setting-item-heading"); return this; }
      addDropdown(cb) {
        const dd = { addOption() { return dd; }, setValue() { return dd; }, setTooltip() { return dd; }, onChange() { return dd; } };
        if (cb) cb(dd);
        return this;
      }
      addText(cb) {
        const tx = { inputEl: { type: "text", min: "", step: "" }, setPlaceholder() { return tx; }, setValue() { return tx; }, setTooltip() { return tx; }, onChange() { return tx; } };
        if (cb) cb(tx);
        return this;
      }
      addToggle(cb) {
        const tg = { setValue() { return tg; }, setTooltip() { return tg; }, onChange() { return tg; } };
        if (cb) cb(tg);
        return this;
      }
      addButton(cb) {
        const b = { setButtonText() { return b; }, setCta() { return b; }, setDisabled() { return b; }, setTooltip() { return b; }, onClick() { return b; } };
        if (cb) cb(b);
        return this;
      }
      addColorPicker(cb) {
        const cp = { setValue() { return cp; }, setTooltip() { return cp; }, onChange() { return cp; } };
        if (cb) cb(cp);
        return this;
      }
    };

    const httpCalls = [];
    stubObsidian.requestUrl = async (req) => {
      httpCalls.push(req);
      return {
        status: 200,
        headers: {},
        text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
        json: { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] },
      };
    };

    Module._load = function (request) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };

    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const filesByPath = new Map();
      const trashedFiles = [];
      const wsEventLists = {};
      const wsEvents = {};

      const mockApp = {
        workspace: {
          on: (ev, cb) => {
            (wsEventLists[ev] = wsEventLists[ev] || []).push(cb);
            wsEvents[ev] = (...args) => {
              for (const fn of wsEventLists[ev] || []) fn(...args);
            };
            return { ev, cb };
          },
          onLayoutReady: (cb) => cb(),
          iterateAllLeaves: (cb) => {
            cb({ view: { containerEl: { ownerDocument: mainDoc } } });
            cb({ view: { containerEl: { ownerDocument: popDoc } } });
          },
          getActiveFile: () => null,
          getActiveViewOfType: () => null,
          getMostRecentLeaf: () => ({ view: { containerEl: { ownerDocument: popDoc } } }),
        },
        fileManager: {
          trashFile: async (f) => { trashedFiles.push(f); },
        },
        vault: {
          configDir: ".obsidian",
          getName: () => "QA_Vault",
          getFiles: () => [...filesByPath.values()].filter((x) => x instanceof stubObsidian.TFile),
          getMarkdownFiles: () => [...filesByPath.values()].filter((x) => x instanceof stubObsidian.TFile && x.extension === "md"),
          getAbstractFileByPath: (p) => filesByPath.get(p) || null,
          createFolder: async () => {},
          create: async (p, content) => {
            const f = Object.assign(new stubObsidian.TFile(), { path: p, name: p.split("/").pop(), basename: p.split("/").pop().replace(/\.md$/, ""), extension: "md", _content: content });
            filesByPath.set(p, f);
            return f;
          },
          modify: async (f, content) => { f._content = content; },
          read: async (f) => f._content,
          cachedRead: async (f) => f._content,
          process: async (f, fn) => { f._content = fn(f._content); return f._content; },
          trash: async () => { throw new Error("W2-FA-21 violation: vault.trash must never be called"); },
          delete: async () => { throw new Error("W2-FA-21 violation: vault.delete must never be called"); },
          adapter: {
            _store: new Map(),
            exists: async (p) => mockApp.vault.adapter._store.has(p),
            read: async (p) => mockApp.vault.adapter._store.get(p),
            write: async (p, v) => { mockApp.vault.adapter._store.set(p, v); },
            mkdir: async () => {},
          },
        },
        metadataCache: { getFileCache: () => null },
        plugins: { plugins: {}, manifests: { "taxonomy-pdf-triage": { id: "taxonomy-pdf-triage" } } },
      };

      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.33.0" });
      await plugin.onload();

      // W2-FA-22: unlock-atelier-epoche has NO default hotkey
      const epocheCmd = plugin._commands.find((c) => c.id === "unlock-atelier-epoche");
      assert.ok(epocheCmd, "unlock-atelier-epoche command registered");
      assert.equal(epocheCmd.hotkeys, undefined, "W2-FA-22: default hotkey must be removed");

      // W2-FA-32: Multi-document syncBodyCssVars + window-open + onunload cleanup
      assert.ok(mainDoc.body.style._props["--tpt-slot-1-rgb"], "Main doc received --tpt-slot-1-rgb");
      assert.ok(popDoc.body.style._props["--tpt-slot-1-rgb"], "Popout doc received --tpt-slot-1-rgb");
      const thirdDoc = makeDoc(popWin);
      assert.equal(typeof wsEvents["window-open"], "function", "window-open event registered");
      wsEvents["window-open"](null, { document: thirdDoc });
      assert.ok(thirdDoc.body.style._props["--tpt-slot-1-rgb"], "Newly opened popout doc receives CSS vars");

      // W2-FA-23: playPrismaticShimmer uses .tpt-is-prismatic-shimmer
      const shimmerHost = popDoc.body.createDiv({ cls: "tpt-suite-strip" });
      plugin.playPrismaticShimmer(shimmerHost);
      assert.equal(shimmerHost.classList.has("tpt-is-prismatic-shimmer"), true);
      assert.equal(shimmerHost.classList.has("is-prismatic-shimmer"), false);

      // W2-FA-21: trashVaultFileSafely and trashResearchAssets strictly use fileManager.trashFile
      const trashTarget = await mockApp.vault.create("_Triage_Reports/Old.md", "hi");
      await plugin.trashVaultFileSafely(trashTarget);
      const resTrash = await plugin.trashResearchAssets([{ path: trashTarget.path }]);
      assert.equal(trashedFiles.length, 2);
      assert.equal(resTrash.trashedCount, 1);

      // W2-FA-29: copyPaletteJson routes to focused popout window clipboard
      await plugin.copyPaletteJson(popDoc.body);
      assert.equal(popCopied.length, 1, "Popout clipboard received palette JSON");
      assert.equal(mainCopied.length, 0, "Main window clipboard was not used for popout copy");

      // W2-FA-02: Fail-closed IRB Shield without Qualitative Studio
      mockApp.vault.adapter._store.set(
        "_IRB_Key_Local_Only/pseudonyms.json",
        JSON.stringify({
          schema: "aporia-irb-shield-v1",
          enabled: true,
          entries: [{ real: "Dr. Jane Doe", pseudonym: "[P01]", category: "person" }],
        })
      );
      const extScrub = await plugin.scrubTextForIrbIfExternal("Interview with Dr. Jane Doe on Tuesday.", "gemini");
      assert.equal(extScrub.scrubbed, true);
      assert.equal(extScrub.source, "irb-core");
      assert.equal(extScrub.text.includes("Jane Doe"), false);
      assert.equal(extScrub.text.includes("[P01]"), true);

      const locPass = await plugin.scrubTextForIrbIfExternal("Interview with Dr. Jane Doe on Tuesday.", "ollama");
      assert.equal(locPass.scrubbed, false);
      assert.equal(locPass.source, "local");
      assert.equal(locPass.text.includes("Dr. Jane Doe"), true);

      // Verify callLlmSafely scrubs cloud Gemini prompt before HTTP call
      httpCalls.length = 0;
      await plugin.callLlmSafely(
        { provider: "gemini", apiKey: "test-key", model: "gemini-3.8-flash" },
        { system: "Sys", user: "Dr. Jane Doe discussed authenticity.", schema: { type: "OBJECT", properties: {} } }
      );
      assert.equal(httpCalls.length, 1);
      assert.equal(httpCalls[0].body.includes("Jane Doe"), false, "Real name must never reach cloud LLM HTTP body");
      assert.equal(httpCalls[0].body.includes("[P01]"), true, "Pseudonym must be sent to cloud LLM");

      // Verify NotebookLM packet save scrubs even when Qualitative Studio is inactive
      const savedPkt = await plugin.saveNotebookLMPacketToVault({
        fileName: "NLM_Test.md",
        markdown: "Quotes from Dr. Jane Doe [p. 4 | @doe2025].",
      });
      assert.equal(savedPkt._content.includes("Jane Doe"), false);
      assert.equal(savedPkt._content.includes("[P01]"), true);
      assert.ok(savedPkt._content.includes("APORIA_IRB_RECEIPT_V1"));

      // Verify fail-closed when _IRB_Key_Local_Only/pseudonyms.json is corrupt!
      mockApp.vault.adapter._store.set("_IRB_Key_Local_Only/pseudonyms.json", "{corrupt_json");
      httpCalls.length = 0;
      await assert.rejects(
        () => plugin.callLlmSafely({ provider: "anthropic", apiKey: "sk-ant-test", model: "claude" }, { system: "s", user: "Dr. Jane Doe" }),
        (err) => Boolean(err && err.isIrbShieldBlock && /corrupt|unreadable/i.test(err.message))
      );
      assert.equal(httpCalls.length, 0, "Fail-closed IRB block must send 0 HTTP requests");
      mockApp.vault.adapter._store.delete("_IRB_Key_Local_Only/pseudonyms.json");

      // W2-FA-36 & W2-FA-24: Settings Tab matches 100% (27/27) definitions across all providers + zero manual h2
      const tab = plugin._settingTabs[0];
      tab.containerEl = mainDoc.createElement("div");
      const defs = tab.getSettingDefinitions();
      for (const prov of ["gemini", "anthropic", "openai", "offline"]) {
        plugin.settings.provider = prov;
        tab.display();
        const h2s = [];
        const walkH2 = (n) => {
          for (const c of n.children || []) {
            if (c.tagName === "H2") h2s.push(c);
            walkH2(c);
          }
        };
        walkH2(tab.containerEl);
        assert.equal(h2s.length, 0, `W2-FA-24: zero <h2> tags in Settings Tab (provider=${prov})`);
        for (const d of defs) {
          const matchedEl = tab.getElementForDefinition(d);
          assert.ok(matchedEl, `W2-FA-36: setting "${d.id}" (${d.name}) must resolve under provider=${prov}`);
        }
      }

      // W2-FA-56: repairBrokenZoteroUrisInVault computes inside vault.process(file, cur => ...) preserving concurrent edits
      const uriFile = await mockApp.vault.create("Lit/BrokenUri.md", "Link: [PDF](zotero://open-pdf/groups//items/ABCD1234)\n");
      mockApp.vault.process = async (f, fn) => {
        // Simulate a concurrent user edit appended right before vault.process runs!
        f._content = f._content + "CONCURRENT_USER_EDIT\n";
        f._content = fn(f._content);
        return f._content;
      };
      const repRes = await plugin.repairBrokenZoteroUrisInVault([{ path: uriFile.path, isGroup: false }]);
      assert.equal(repRes.fixedFiles, 1);
      assert.ok(uriFile._content.includes("zotero://open-pdf/library/items/ABCD1234"), "URI repaired inside process()");
      assert.ok(uriFile._content.includes("CONCURRENT_USER_EDIT"), "W2-FA-56: concurrent edit preserved inside vault.process()");

      // W2-ZP-21: Study Chronicle header displays sync-ownership pill (Syncing exact studyId vs Isolated per-study)
      const CCViewClass = plugin._views["taxonomy-command-center"];
      assert.equal(typeof CCViewClass, "function");
      const ccView = CCViewClass({});
      ccView.app = mockApp;
      ccView.contentEl = mainDoc.createElement("div");
      ccView.activeTab = "chronicle";
      ccView.render();
      const syncPillOn = ccView.contentEl.querySelector("[data-sync-ownership]");
      assert.ok(syncPillOn, "W2-ZP-21: Study Chronicle header must render sync-ownership pill");
      assert.ok(syncPillOn.textContent.includes("Syncing exact studyId"), `Expected exact studyId pill, got: ${syncPillOn.textContent}`);
      ccView._chronZoteroSyncOwnership = { studyId: "active-research-study", synced: true, merged: false, reason: "study-id-mismatch" };
      ccView.render();
      const syncPillIso = ccView.contentEl.querySelector("[data-sync-ownership]");
      assert.ok(syncPillIso && syncPillIso.textContent.includes("Isolated per-study"), `Expected isolated pill on mismatch, got: ${syncPillIso?.textContent}`);

      // W2-FA-66: Drag-splitter pointerdown/pointermove/pointercancel/blur/onClose() teardown
      const mockResizer = mainDoc.createElement("div");
      const mockWinListeners = {};
      const dragWin = {
        addEventListener(ev, fn) { (mockWinListeners[ev] = mockWinListeners[ev] || []).push(fn); },
        removeEventListener(ev, fn) { mockWinListeners[ev] = (mockWinListeners[ev] || []).filter((f) => f !== fn); },
      };
      const dragDoc = makeDoc(dragWin);
      mockResizer.ownerDocument = dragDoc;
      let moveX = 0;
      ccView.bindSplitResizerDrag(mockResizer, {
        onStart: () => ({ ok: true }),
        onMove: (ev) => { moveX = ev.clientX; },
      });
      assert.ok(Array.isArray(mockResizer.listeners.pointerdown) && mockResizer.listeners.pointerdown.length === 1);
      mockResizer.listeners.pointerdown[0]({ button: 0, pointerType: "touch", pointerId: 7, clientX: 100, preventDefault() {} });
      assert.equal(mockResizer.classList.has("is-dragging"), true);
      assert.equal((dragDoc._listeners.pointermove || []).length, 1);
      assert.equal((dragDoc._listeners.pointercancel || []).length, 1);
      assert.equal((mockWinListeners.blur || []).length, 1);
      dragDoc._listeners.pointermove[0]({ pointerId: 7, clientX: 250 });
      assert.equal(moveX, 250);
      await ccView.onClose();
      assert.equal(mockResizer.classList.has("is-dragging"), false, "W2-FA-66: onClose() tears down active drag");
      assert.equal((dragDoc._listeners.pointermove || []).length, 0);
      assert.equal((dragDoc._listeners.pointercancel || []).length, 0);
      assert.equal((mockWinListeners.blur || []).length, 0);

      // W2-FA-32: onunload cleans BOTH main and popout documents
      plugin.onunload();
      assert.equal(mainDoc.body.style._props["--tpt-slot-1-rgb"], undefined, "Main doc CSS vars cleaned on unload");
      assert.equal(popDoc.body.style._props["--tpt-slot-1-rgb"], undefined, "Popout doc CSS vars cleaned on unload");

      // Static invariants on compiled main.js & styles.css (W2-FA-21/23/25/61/62/66/68/79/80)
      const builtSrc = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
      const builtCss = fs.readFileSync(path.join(__dirname, "../styles.css"), "utf8");
      assert.equal(/window\.require\s*\(/.test(builtSrc), false, "W2-FA-25: zero literal window.require(");
      assert.equal(/\bBuffer\.from\s*\(/.test(builtSrc), false, "W2-FA-25: zero Buffer.from(");
      assert.equal(/\bactiveLeaf\b/.test(builtSrc), false, "W2-FA-68: zero activeLeaf");
      assert.equal(/\.vault\.(?:trash|delete)\s*\(/.test(builtSrc), false, "W2-FA-21: zero vault.trash/delete");
      assert.equal(
        /mkdtempSync/.test(builtSrc) && /(?:0o700|\b448\b)/.test(builtSrc) && /(?:0o600|\b384\b)/.test(builtSrc),
        true,
        "W2-FA-62: 0o700/0o600 temp staging"
      );
      assert.equal(/!important/.test(builtCss), false, "Zero !important in styles.css");
      assert.equal(/(^|[^-])\.is-prismatic-shimmer\b/m.test(builtCss), false, "W2-FA-23: zero unscoped .is-prismatic-shimmer");
      assert.equal(/\.tpt-is-prismatic-shimmer\b/.test(builtCss), true, "W2-FA-23: scoped .tpt-is-prismatic-shimmer present");
      assert.equal(/Aporia Atelier Plugin/.test(builtSrc), true, "W2-FA-61: Aporia Atelier branding updated");
      assert.equal(/Zotero 7(?:\u2013|\\u2013)11 Local API sync/.test(builtSrc), true, "W2-FA-79: Zotero 7–11 copy normalized");
      assert.equal(/isTopmostPopoutModal/.test(builtSrc) && /isTopmostCcModal/.test(builtSrc) && /stopImmediatePropagation/.test(builtSrc), true, "W2-FA-34: stacked popout modal Escape guards present");
    } finally {
      Module._load = origLoad;
      if (origDoc === undefined) delete globalThis.document;
      else globalThis.document = origDoc;
      if (origWin === undefined) delete globalThis.window;
      else globalThis.window = origWin;
    }
  });

  it("W3-RG-01: every openStageMap & Suite Dock command ID matches real registered Obsidian plugin commands", () => {
    const fs = require("node:fs");
    const path = require("node:path");
    const ccSrc = fs.readFileSync(path.join(__dirname, "../src/command-center-view.js"), "utf8");
    const rrSrc = fs.readFileSync(path.join(__dirname, "../src/research-radar-view.js"), "utf8");
    const combined = ccSrc + "\n" + rrSrc;

    assert.equal(/taxonomy-notetaker:open-quick-guide/.test(combined), false, "Stale taxonomy-notetaker:open-quick-guide removed");
    assert.equal(/taxonomy-notetaker:toggle-palette-bar/.test(combined), false, "Stale taxonomy-notetaker:toggle-palette-bar removed");
    assert.equal(/taxonomy-notetaker:taxonomy-open-floating-palette/.test(ccSrc), true, "Command Center invokes taxonomy-open-floating-palette");
    assert.equal(/taxonomy-notetaker:taxonomy-quick-start-guide/.test(ccSrc), true, "Command Center falls back to taxonomy-quick-start-guide");
    assert.equal(/taxonomy-notetaker:taxonomy-open-floating-palette/.test(rrSrc), true, "Research Radar invokes taxonomy-open-floating-palette");
    assert.equal(/taxonomy-notetaker:taxonomy-quick-start-guide/.test(rrSrc), true, "Research Radar falls back to taxonomy-quick-start-guide");

    const openMapMatch = ccSrc.match(/const\s+openStageMap\s*=\s*\{([\s\S]*?)\};/);
    assert.ok(openMapMatch, "openStageMap present in command-center-view.js");
    const expectedStages = ["L0", "L1", "L1.5", "L2", "L3", "L3.5", "L4", "L5"];
    for (const st of expectedStages) {
      assert.equal(openMapMatch[1].includes(st), true, `openStageMap defines ${st}`);
    }

    const canonicalRegistered = {
      "taxonomy-zotero-sync": new Set(["open-command-center", "open-sentinel-sidebar"]),
      "taxonomy-notetaker": new Set(["taxonomy-open-floating-palette", "taxonomy-quick-start-guide"]),
      "qualitative-studio": new Set(["open-qualitative-studio"]),
      "taxonomy-pdf-triage": new Set(["open-command-center", "open-package-builder", "open-research-radar", "batch-analyze-vault-pdfs"]),
      "taxonomy-constellation": new Set(["open-constellation"]),
      "evidence-loom": new Set(["open-evidence-loom"]),
      "citation-provenance": new Set(["open-sidebar"]),
      "atelier-organon": new Set(["open-workbench"]),
      "vault-fleet-sync": new Set(["open-fleet-matrix"]),
    };

    const siblingMainFiles = {
      "taxonomy-zotero-sync": path.resolve(__dirname, "../../obsidian-taxonomy-zotero-sync/src/main.js"),
      "taxonomy-notetaker": path.resolve(__dirname, "../../obsidian-taxonomy-notetaker/src/main.js"),
      "qualitative-studio": path.resolve(__dirname, "../../obsidian-qualitative-studio/src/main.js"),
      "taxonomy-pdf-triage": path.resolve(__dirname, "../src/main.js"),
      "taxonomy-constellation": path.resolve(__dirname, "../../obsidian-taxonomy-constellation/src/main.js"),
      "evidence-loom": path.resolve(__dirname, "../../obsidian-evidence-loom/src/main.js"),
      "citation-provenance": path.resolve(__dirname, "../../obsidian-citation-provenance/src/main.js"),
      "atelier-organon": path.resolve(__dirname, "../../obsidian-atelier-organon/src/main.js"),
    };

    const cmdRefRe = /["'](taxonomy-zotero-sync|taxonomy-notetaker|qualitative-studio|taxonomy-pdf-triage|taxonomy-constellation|evidence-loom|citation-provenance|atelier-organon|vault-fleet-sync):([a-z0-9-]+)["']/g;
    let matchCount = 0;
    let m;
    while ((m = cmdRefRe.exec(combined)) !== null) {
      matchCount++;
      const [, pluginId, cmdId] = m;
      assert.equal(
        canonicalRegistered[pluginId] && canonicalRegistered[pluginId].has(cmdId),
        true,
        `Cross-plugin command ${pluginId}:${cmdId} is in canonical registered set`
      );
      const mainFile = siblingMainFiles[pluginId];
      if (mainFile && fs.existsSync(mainFile)) {
        const mainTxt = fs.readFileSync(mainFile, "utf8");
        const liveIds = new Set(
          Array.from(mainTxt.matchAll(/addCommand\s*\(\s*\{[^}]*?\bid\s*:\s*["']([^"']+)["']/gs), (x) => x[1])
        );
        assert.equal(
          liveIds.has(cmdId),
          true,
          `Cross-plugin command ${pluginId}:${cmdId} matches addCommand({ id: "${cmdId}" }) in ${path.basename(path.dirname(path.dirname(mainFile)))}/src/main.js`
        );
      }
    }
    assert.ok(matchCount >= 20, `Verified ${matchCount} cross-plugin command references`);
  });

  it("Avionics Package Builder deep-links recipeId, toggles 2x2 LED bay rockers & live harvesters, and bridges non-suite-folder Global Cart notes", async () => {
    function makePbEl(tag = "div", opts = {}) {
      const classes = new Set();
      if (opts && opts.cls) String(opts.cls).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      const attrs = {};
      if (opts && opts.attr) {
        for (const [k, v] of Object.entries(opts.attr)) attrs[k] = String(v);
      }
      const listeners = {};
      const el = {
        tagName: String(tag).toUpperCase(),
        children: [],
        childNodes: [],
        textContent: opts && opts.text != null ? String(opts.text) : "",
        value: opts && opts.value != null ? String(opts.value) : "",
        disabled: false,
        style: { setProperty() {}, removeProperty() {} },
        classList: {
          add(...cs) { cs.forEach((c) => classes.add(String(c))); },
          remove(...cs) { cs.forEach((c) => classes.delete(String(c))); },
          contains(c) { return classes.has(String(c)); },
          toggle(c, on) { if (on === undefined ? !classes.has(String(c)) : on) classes.add(String(c)); else classes.delete(String(c)); },
        },
        addClass(c) { el.classList.add(c); return el; },
        removeClass(c) { el.classList.remove(c); return el; },
        hasClass(c) { return classes.has(String(c)); },
        setText(t) { el.textContent = String(t); return el; },
        setAttribute(k, v) { attrs[k] = String(v); },
        getAttribute(k) { return attrs[k]; },
        empty() { el.children = []; el.childNodes = []; el.textContent = ""; },
        remove() {},
        appendChild(ch) { el.children.push(ch); el.childNodes.push(ch); return ch; },
        insertBefore(ch, ref) {
          const idx = ref ? el.children.indexOf(ref) : -1;
          if (idx >= 0) { el.children.splice(idx, 0, ch); el.childNodes.splice(idx, 0, ch); }
          else { el.children.unshift(ch); el.childNodes.unshift(ch); }
          return ch;
        },
        append(...xs) { xs.forEach((x) => el.appendChild(x)); },
        addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
        removeEventListener() {},
        click() { (listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
        scrollIntoView() {},
        getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; },
        createEl(t, o) { const c = makePbEl(t, o); el.appendChild(c); return c; },
        createDiv(o) { return el.createEl("div", o); },
        createSpan(o) { return el.createEl("span", o); },
        querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
          const out = [];
          const wantClass = sel.startsWith(".") ? sel.slice(1) : null;
          const walk = (node) => {
            for (const ch of node.children || []) {
              if (wantClass ? ch.hasClass && ch.hasClass(wantClass) : ch.tagName === sel.toUpperCase()) out.push(ch);
              walk(ch);
            }
          };
          walk(el);
          return out;
        },
      };
      return el;
    }

    const stubObsidian = createStubObsidian();
    const origLoad = Module._load;
    const origDoc = globalThis.document;
    globalThis.document = {
      body: { classList: { contains: () => false }, style: { setProperty() {}, removeProperty() {} } },
      createElement: (t) => makePbEl(t),
      importNode: (n) => n,
    };
    Module._load = function (request) {
      if (request === "obsidian") return stubObsidian;
      return origLoad.apply(this, arguments);
    };

    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginClass = require("../main.js");
      const looseFile = Object.assign(new stubObsidian.TFile(), {
        path: "ScratchNotes/Field_Memo_Alpha.md",
        name: "Field_Memo_Alpha.md",
        basename: "Field_Memo_Alpha",
        extension: "md",
        stat: { size: 1536, mtime: Date.parse("2026-12-29T12:00:00Z") },
      });
      const mockApp = {
        __aporiaShareKitCartStore: {
          items: [{ id: looseFile.path, path: looseFile.path, title: "Field Memo Alpha", ext: ".md", sizeBytes: 1536 }],
        },
        vault: {
          getName: () => "Dev",
          getFiles: () => [looseFile],
          getMarkdownFiles: () => [looseFile],
          getAbstractFileByPath: (p) => (p === looseFile.path ? looseFile : null),
          cachedRead: async () => "# Field Memo Alpha\nPlain reading note outside suite folders.",
        },
        workspace: { on: () => ({}), onLayoutReady: (cb) => cb(), getActiveFile: () => looseFile, getActiveViewOfType: () => null, getMostRecentLeaf: () => null },
        metadataCache: { getFileCache: () => ({ frontmatter: { title: "Field Memo Alpha" } }) },
        plugins: { plugins: {} },
      };

      const plugin = new PluginClass(mockApp, { id: "taxonomy-pdf-triage", version: "1.33.6" });
      await plugin.onload();
      assert.ok(plugin._commands && plugin._commands.some((c) => c.id === "open-package-builder"), "open-package-builder command registered");

      // Split-brain fix: loose note staged via Global [🛒] Cart materializes into scanVaultResearchAssets!
      const scanned = await plugin.scanVaultResearchAssets();
      const bridged = scanned.find((a) => a.id === looseFile.path);
      assert.ok(bridged, "Loose note from Global Share Cart must not be dropped by scanVaultResearchAssets");
      assert.equal(bridged.fromGlobalCart, true);
      assert.equal(bridged.isSuiteAsset, true);

      const view = plugin._views["taxonomy-command-center"]({});
      view.contentEl = makePbEl("div");
      view.researchAssets = scanned;
      view.selectedAssetIds = new Set([looseFile.path]);

      // Deep-link selectTab("package-builder", { recipeId: "peer_review_appendix" }) -> resolves alias to "peer_review_supplement"
      view.selectTab("package-builder", { recipeId: "peer_review_appendix" });
      assert.equal(view.activeTab, "share");
      assert.equal(view.shareSubTab, "builder");
      assert.equal(view.shareCart.activeRecipe, "peer_review_supplement");
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-pb-cockpit").length, 1);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-pb-bay-lamp").length, 6);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-mission-card").length, 4);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-pb-fmt-btn").length, 4);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-pb-harvest-btn").length, 6);
      assert.equal(view.contentEl.querySelectorAll(".tpt-cc-rocker-btn").length, 13);

      // Toggle LED Bay Rocker (Palette_Only.json)
      const jsonRocker = view.contentEl.querySelectorAll(".tpt-cc-rocker-btn").find((b) =>
        b.querySelectorAll("span").some((s) => s.textContent.includes("Palette_Only.json"))
      );
      assert.ok(jsonRocker, "Palette_Only.json LED rocker must render");
      const wasJsonOn = Boolean(view.shareCart.ingredients.includeJson);
      jsonRocker.click();
      assert.equal(Boolean(view.shareCart.ingredients.includeJson), !wasJsonOn);
      assert.equal(view.shareCart.activeRecipe, "custom_bundle");

      // Toggle Live L2 Studio Harvester (9-Slot Balance .svg)
      const balHarvester = view.contentEl.querySelectorAll(".tpt-cc-pb-harvest-btn").find((b) =>
        b.querySelectorAll("span").some((s) => s.textContent.includes("9-Slot Balance"))
      );
      assert.ok(balHarvester, "9-Slot Balance live harvester must render");
      balHarvester.click();
      assert.equal(view.selectedAssetIds.has("pb_live_l2_balance_svg"), true);

      plugin.onunload();
    } finally {
      Module._load = origLoad;
      globalThis.document = origDoc;
    }
  });
});
