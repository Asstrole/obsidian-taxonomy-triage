"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const IrbShieldCore = require("../src/core/irb-shield-core.js");
const PipelineGuideUI = require("../src/ui/pipeline-guide-ui.js");

function makeFakeWindowDoc(name) {
  const winListeners = new Map();
  const docListeners = new Map();
  const menus = [];
  let headMouseDowns = 0;
  let focusEvents = 0;

  const addL = (map, type, fn) => {
    if (!map.has(type)) map.set(type, new Set());
    map.get(type).add(fn);
  };
  const remL = (map, type, fn) => {
    const s = map.get(type);
    if (s) {
      s.delete(fn);
      if (s.size === 0) map.delete(type);
    }
  };
  const emitL = (map, type, ev) => {
    const s = map.get(type);
    if (!s) return;
    for (const fn of Array.from(s)) fn(ev);
  };

  const doc = {
    name,
    hidden: false,
    head: {
      dispatchEvent(ev) {
        if (ev && ev.type === "mousedown") {
          headMouseDowns++;
          // Simulate Obsidian's Menu.handleClickOutside() removing native .menu nodes
          menus.length = 0;
        }
        return true;
      },
    },
    body: {
      querySelector(sel) {
      if (sel.includes(".menu")) return menus[0] || null;
      return null;
    },
    querySelectorAll(sel) {
        if (sel.includes(".menu")) return menus.slice();
        return [];
      },
    },
    querySelector(sel) {
      if (sel.includes(".menu")) return menus[0] || null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel.includes(".menu")) return menus.slice();
      return [];
    },
    addEventListener(type, fn) { addL(docListeners, type, fn); },
    removeEventListener(type, fn) { remL(docListeners, type, fn); },
    _emit(type, ev) { emitL(docListeners, type, ev); },
    _addMenu(m) { menus.push(m); },
    _menuCount() { return menus.length; },
    _headMouseDowns() { return headMouseDowns; },
    _listenerCount() {
      let c = 0;
      for (const s of docListeners.values()) c += s.size;
      return c;
    },
  };

  const win = {
    name,
    closed: false,
    document: doc,
    electronWindow: {
      _focused: true,
      isFocused() { return this._focused; },
    },
    FocusEvent: function FocusEvent(t) { this.type = t; },
    MouseEvent: function MouseEvent(t, opts) { this.type = t; Object.assign(this, opts || {}); },
    addEventListener(type, fn) { addL(winListeners, type, fn); },
    removeEventListener(type, fn) { remL(winListeners, type, fn); },
    dispatchEvent(ev) {
      if (ev && ev.type === "focus") {
        focusEvents++;
        globalThis.activeWindow = win;
        globalThis.activeDocument = doc;
      }
      emitL(winListeners, ev && ev.type, ev);
      return true;
    },
    _emit(type, ev) { emitL(winListeners, type, ev); },
    _focusEvents() { return focusEvents; },
    _listenerCount() {
      let c = 0;
      for (const s of winListeners.values()) c += s.size;
      return c;
    },
  };
  doc.defaultView = win;
  return { win, doc };
}

function makeFakeApp(wins) {
  const wsHandlers = new Map();
  const leaves = wins.map((w) => ({
    containerEl: { ownerDocument: w.doc },
    view: { containerEl: { ownerDocument: w.doc } },
  }));
  return {
    workspace: {
      iterateAllLeaves(cb) {
        for (const l of leaves) cb(l);
      },
      on(evt, fn) {
        if (!wsHandlers.has(evt)) wsHandlers.set(evt, new Set());
        wsHandlers.get(evt).add(fn);
        return { evt, fn };
      },
      offref(ref) {
        if (!ref) return;
        const s = wsHandlers.get(ref.evt);
        if (s) {
          s.delete(ref.fn);
          if (s.size === 0) wsHandlers.delete(ref.evt);
        }
      },
      _trigger(evt, ...args) {
        const s = wsHandlers.get(evt);
        if (!s) return;
        for (const fn of Array.from(s)) fn(...args);
      },
      _handlerCount() {
        let c = 0;
        for (const s of wsHandlers.values()) c += s.size;
        return c;
      },
    },
  };
}

describe("Battery 03 Wave 2 — B3-W2-MU-01 Multi-Window Context Menu Guard", () => {
  it("resyncs stale activeWindow before contextmenu, prevents duplicate menus, dismisses on Wayland focuschange/blur/Escape/tab-close, and tears down cleanly", () => {
    const prevActiveWin = globalThis.activeWindow;
    const prevActiveDoc = globalThis.activeDocument;
    try {
      const main = makeFakeWindowDoc("main");
      const popout = makeFakeWindowDoc("zotero-desk-popout");
      const app = makeFakeApp([main, popout]);

      // Simulate Wayland Electron 43 desync: activeWindow is stuck on popout while user right-clicks in main
      globalThis.activeWindow = popout.win;
      globalThis.activeDocument = popout.doc;

      const installed = PipelineGuideUI.installSuiteMultiWindowMenuGuard(app, "test-plugin-a");
      assert.ok(installed && typeof installed.dismissAllMenus === "function");
      // Ref-counted second plugin shares singleton without duplicating listeners
      PipelineGuideUI.installSuiteMultiWindowMenuGuard(app, "test-plugin-b");
      const baseWsCount = app.workspace._handlerCount();
      assert.ok(baseWsCount > 0);

      // 1. Pre-contextmenu resyncs activeWindow from popout -> main
      main.doc._emit("contextmenu", { target: { closest: () => null } });
      assert.equal(globalThis.activeWindow, main.win, "activeWindow must resync to main before Obsidian creates Menu");
      assert.ok(main.win._focusEvents() >= 1);

      // Simulate Obsidian firing editor-menu (builds items) then appending menu #1 DOM node
      let hideCalls1 = 0;
      let subClose1 = 0;
      const menu1 = {
        dom: { className: "menu", ownerDocument: main.doc, remove() {} },
        closeSubmenu() { subClose1++; },
        hide() { hideCalls1++; },
        onHide() {},
      };
      app.workspace._trigger("editor-menu", menu1);
      main.doc._addMenu(menu1.dom);
      assert.equal(main.doc._menuCount(), 1);

      // 2. Second right-click in main MUST dismiss menu #1 cleanly before menu #2 opens (zero duplicates!)
      main.doc._emit("contextmenu", { target: { closest: () => null } });
      assert.ok(hideCalls1 >= 1 && subClose1 >= 1, "Prior menu & submenu must be closed on 2nd contextmenu");
      assert.equal(main.doc._menuCount(), 0, "Orphan menu DOM nodes must be cleared before 2nd menu opens");

      // 3. Re-open menu #2, then simulate Wayland Electron focuschange (!isFocused while document.hasFocus stays true)
      let hideCalls2 = 0;
      const menu2 = {
        dom: { className: "menu", ownerDocument: main.doc, remove() {} },
        hide() { hideCalls2++; },
        onHide() {},
      };
      app.workspace._trigger("editor-menu", menu2);
      main.doc._addMenu(menu2.dom);
      main.win.electronWindow._focused = false;
      main.win._emit("focuschange", {});
      assert.ok(hideCalls2 >= 1, "Wayland focuschange (!isFocused) must dismiss stuck menu");
      assert.equal(main.doc._menuCount(), 0);

      // 4. Re-open menu #3 on a markdown leaf, then close tab (leaf view transitions markdown -> empty & layout-change fires)
      let hideCalls3 = 0;
      let leafViewType = "markdown";
      const tabLeaf = {
        containerEl: { ownerDocument: main.doc, isConnected: true },
        getViewState: () => ({ type: leafViewType }),
        view: { getViewType: () => leafViewType, file: { path: "Note.md" } },
      };
      const menu3 = {
        dom: { className: "menu", ownerDocument: main.doc, remove() {} },
        hide() { hideCalls3++; },
        onHide() {},
      };
      app.workspace._trigger("editor-menu", menu3, null, { leaf: tabLeaf });
      main.doc._addMenu(menu3.dom);
      leafViewType = "empty";
      tabLeaf.view.file = null;
      app.workspace._trigger("layout-change");
      assert.ok(hideCalls3 >= 1, "Tab close (markdown -> empty + layout-change) must dismiss menu immediately");
      assert.equal(main.doc._menuCount(), 0);

      // 5. Re-open menu #4, then simulate Escape
      let hideCalls4 = 0;
      const menu4 = {
        dom: { className: "menu", ownerDocument: main.doc, remove() {} },
        hide() { hideCalls4++; },
        onHide() {},
      };
      app.workspace._trigger("editor-menu", menu4);
      main.doc._addMenu(menu4.dom);
      main.doc._emit("keydown", { key: "Escape" });
      assert.ok(hideCalls4 >= 1, "Escape must dismiss tracked menu");

      // 6. Ref-counted teardown: first plugin leaves guard alive; last plugin removes ALL listeners
      PipelineGuideUI.teardownSuiteMultiWindowMenuGuard(app, "test-plugin-a");
      assert.equal(app.workspace._handlerCount(), baseWsCount, "Guard must stay active until last owner unloads");
      PipelineGuideUI.teardownSuiteMultiWindowMenuGuard(app, "test-plugin-b");
      assert.equal(app.workspace._handlerCount(), 0, "All workspace handlers must be removed on last unload");
      assert.equal(main.doc._listenerCount(), 0, "All main doc listeners must be removed");
      assert.equal(main.win._listenerCount(), 0, "All main win listeners must be removed");
      assert.equal(popout.doc._listenerCount(), 0, "All popout doc listeners must be removed");
      assert.equal(popout.win._listenerCount(), 0, "All popout win listeners must be removed");
    } finally {
      globalThis.activeWindow = prevActiveWin;
      globalThis.activeDocument = prevActiveDoc;
    }
  });
});

describe("Battery 03 Wave 2 — IRB Shield Core & Export Hardening (FA-02, FA-11, FA-13, SM-01)", () => {
  it("normalizes participants/pseudonyms keys, scrubs underscores/apostrophes/NFC, and rejects prototype keys", () => {
    const store = IrbShieldCore.normalizePseudonymStore({
      participants: [
        { realName: "O'Connor_Rivera", pseudonym: "P-01", aliases: ["Jose\u0301 O\u2019Connor"] },
        { real: "__proto__", pseudonym: "BAD" },
      ],
    });
    assert.ok(store.entries.length >= 1);
    const out = IrbShieldCore.scrubTextWithShield(
      "Transcript for O'Connor Rivera and Jos\u00e9 O'Connor (also O'Connor_Rivera).",
      store,
      { isExternal: true }
    );
    assert.equal(out.text.includes("Connor"), false);
    assert.equal(out.text.includes("P-01"), true);
  });

  it("verifies Wave 2 IRB export & SM-01 BRAT catalog contracts in src/main.js", () => {
    const mainSrc = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
    assert.match(mainSrc, /scrubExportValueForIrbFailClosed/);
    assert.match(mainSrc, /installSuiteMultiWindowMenuGuard/);
    assert.match(mainSrc, /teardownSuiteMultiWindowMenuGuard/);
    assert.match(mainSrc, /Copy BRAT Slug/);
    assert.match(mainSrc, /Asstrole\/obsidian-taxonomy-zotero-sync/);
    assert.match(mainSrc, /⬇ \.xpi Release/);
  });
});

describe("Unified Header Path-Chip Explorer Reveal — Every-Click Flash-Circle Spotlight", () => {
  function makeMockExplorerDom() {
    const bodyChildren = [];
    const makeEl = (tag, rectObj) => {
      const classes = new Set();
      const props = new Map();
      const attrs = new Map();
      const kids = [];
      const el = {
        tagName: String(tag || "DIV").toUpperCase(),
        isConnected: true,
        offsetWidth: 40,
        parentNode: null,
        ownerDocument: null,
        className: "",
        style: {
          setProperty(k, v) { props.set(k, String(v)); },
          getPropertyValue(k) { return props.get(k) || ""; },
          removeProperty(k) { props.delete(k); },
        },
        classList: {
          add(c) { classes.add(c); },
          remove(c) { classes.delete(c); },
          contains(c) { return classes.has(c); },
          toggle(c, on) {
            const want = on === undefined ? !classes.has(c) : Boolean(on);
            if (want) classes.add(c);
            else classes.delete(c);
            return want;
          },
        },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        appendChild(ch) {
          ch.parentNode = el;
          kids.push(ch);
          return ch;
        },
        removeChild(ch) {
          const idx = kids.indexOf(ch);
          if (idx >= 0) kids.splice(idx, 1);
          ch.parentNode = null;
          return ch;
        },
        getBoundingClientRect() {
          return rectObj || { left: 48, top: 20, width: 28, height: 28 };
        },
        scrollIntoView() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
        closest(sel) { return sel === ".aa-uhead" ? uheadEl : null; },
        _kids: kids,
      };
      return el;
    };

    const uheadEl = makeEl("div", { left: 320, top: 18, width: 700, height: 52 });
    uheadEl.style.setProperty("--aa-uh-title-c", "#a78bfa");
    const chipEl = makeEl("button", { left: 380, top: 44, width: 120, height: 20 });
    const tabHeaderEl = makeEl("div", { left: 44, top: 12, width: 28, height: 28 });
    const folderRowEl = makeEl("div", { left: 16, top: 180, width: 210, height: 24 });
    const containerEl = makeEl("div", { left: 0, top: 44, width: 240, height: 640 });

    const doc = {
      body: {
        classList: { contains: () => false },
        appendChild(ch) {
          ch.parentNode = doc.body;
          bodyChildren.push(ch);
          return ch;
        },
        removeChild(ch) {
          const i = bodyChildren.indexOf(ch);
          if (i >= 0) bodyChildren.splice(i, 1);
          ch.parentNode = null;
          return ch;
        },
        querySelectorAll(sel) {
          if (sel.includes("aa-explorer-flash-beacon")) {
            return bodyChildren.filter((c) => String(c.className || "").includes("aa-explorer-flash-beacon"));
          }
          return [];
        },
      },
      defaultView: {
        innerWidth: 1920,
        innerHeight: 1080,
        focus() {},
        getComputedStyle(target) {
          return {
            getPropertyValue(k) {
              return target && target.style ? target.style.getPropertyValue(k) : "";
            },
          };
        },
      },
      createElement(tag) {
        const n = makeEl(tag);
        n.ownerDocument = doc;
        return n;
      },
      querySelectorAll(sel) {
        return doc.body.querySelectorAll(sel);
      },
      querySelector() { return null; },
    };
    uheadEl.ownerDocument = doc;
    chipEl.ownerDocument = doc;
    tabHeaderEl.ownerDocument = doc;
    folderRowEl.ownerDocument = doc;
    containerEl.ownerDocument = doc;

    const feLeaf = {
      tabHeaderEl,
      view: {
        containerEl,
        fileItems: {
          "_Triage_Reports": { selfEl: folderRowEl },
        },
        revealInFolder() {},
      },
    };
    const rootFolder = { path: "/" };
    const triageFolder = { path: "_Triage_Reports" };
    const app = {
      vault: {
        getName: () => "Dev",
        getRoot: () => rootFolder,
        getAbstractFileByPath: (p) => (p === "_Triage_Reports" ? triageFolder : null),
      },
      workspace: {
        leftSplit: { collapsed: false },
        getLeavesOfType: (t) => (t === "file-explorer" ? [feLeaf] : []),
        revealLeaf: async () => {},
      },
    };
    return { app, doc, chipEl, tabHeaderEl, folderRowEl, bodyChildren };
  }

  it("re-triggers a fresh flash-circle beacon on every repeat click for both vault-root and folder path chips", async () => {
    const { app, doc, chipEl, tabHeaderEl, folderRowEl } = makeMockExplorerDom();
    try {
      // 1. Vault root ("/", e.g. Vault Fleet Sync `Dev/.obsidian`): click 1, 2, and 3 MUST each spawn a fresh beacon
      await PipelineGuideUI.revealVaultPathInExplorer(app, "/", chipEl, { label: "Dev/.obsidian" });
      const beacons1 = doc.querySelectorAll(".aa-explorer-flash-beacon");
      assert.equal(beacons1.length, 1, "First click must spawn flash-circle beacon");
      const firstNode = beacons1[0];
      assert.equal(firstNode.style.getPropertyValue("--aa-exp-x"), "58px");
      assert.equal(firstNode.style.getPropertyValue("--aa-exp-y"), "26px");
      assert.equal(tabHeaderEl.classList.contains("aa-explorer-tab-flash"), true);

      await PipelineGuideUI.revealVaultPathInExplorer(app, "/", chipEl, { label: "Dev/.obsidian" });
      const beacons2 = doc.querySelectorAll(".aa-explorer-flash-beacon");
      assert.equal(beacons2.length, 1, "Second click must replace prior beacon cleanly without stacking");
      assert.notEqual(beacons2[0], firstNode, "Second click must mount a brand-new animated beacon node");
      assert.equal(tabHeaderEl.classList.contains("aa-explorer-tab-flash"), true);

      // 2. Specific folder ("_Triage_Reports"): centers flash-circle on folder row & pulses row + tab header
      await PipelineGuideUI.revealVaultPathInExplorer(app, "_Triage_Reports", chipEl, { label: "_Triage_Reports/" });
      const beacons3 = doc.querySelectorAll(".aa-explorer-flash-beacon");
      assert.equal(beacons3.length, 1);
      assert.equal(beacons3[0].style.getPropertyValue("--aa-exp-y"), "192px");
      assert.equal(folderRowEl.classList.contains("aa-explorer-row-flash"), true);
      assert.equal(folderRowEl.classList.contains("is-flashing"), true);

      // 3. Uncreated top-level folder falls back to vault root and still flashes File Explorer
      const okFallback = await PipelineGuideUI.revealVaultPathInExplorer(app, "_Not_Yet_Created", chipEl, {
        label: "_Not_Yet_Created/",
      });
      assert.equal(okFallback, true);
      assert.equal(doc.querySelectorAll(".aa-explorer-flash-beacon").length, 1);
    } finally {
      if (typeof doc.__aaExplorerFlashCleanup === "function") {
        doc.__aaExplorerFlashCleanup();
      }
    }
  });
});

describe("Battery 06 Step 04 P0 Regressions — Virtual Share Kit Packaging, Glued-Token IRB & Poster PDF Scrubbing", () => {
  const CommandCenterCore = require("../src/core/command-center-core.js");
  const TriageCore = require("../src/core/triage-core.js");

  it("B6-S1-F01, F02, F03 & F11: packages virtual .svg/.md deliverables, scrubs glued-digit/camelCase/@citekey & Executive_Poster.pdf streams, and records IRB-omitted binaries in 00_Contents.md", () => {
    const store = IrbShieldCore.normalizePseudonymStore({
      enabled: true,
      realToPseudo: {
        Dillion: "P-DILL-03",
        Newman: "P-ALPHA-01",
      },
    });
    const syncScrubber = (txt) => IrbShieldCore.scrubTextWithShield(String(txt == null ? "" : txt), store, { force: true }).text;

    const pack = CommandCenterCore.createStudyPackFromWorkspace({
      name: "Newman2019 & Dillion2026 Study",
      objectives: [
        { id: "obj1", name: "Newman2019 Lineage", objective: "Compare @dillionPsychology2026 with Newman2019." },
      ],
    });
    const stats = {
      paperCount: 4,
      passageCount: 18,
      topAuthors: [{ author: "Newman", count: 9 }, { author: "Dillion2026", count: 5 }],
      slotCounts: { 1: 6, 4: 12 },
      tierCounts: { full: 3, skim: 1, park: 0 },
    };
    const posterOpts = {
      scopeName: "Newman2019 Corpus",
      dateISO: "2026-12-30",
      theme: "dark",
    };
    // Simulate pre-rendered unscrubbed PDF bytes + posterSpec (exact B6-S1-F03 scenario)
    const rawPdf = CommandCenterCore.renderAnalyticsChartPDF("executive_one_pager", stats, posterOpts);
    assert.equal(Buffer.from(rawPdf.bytes).toString("latin1").includes("Newman"), true, "pre-scrub PDF baseline contains Newman");

    const analyticsFiles = [
      {
        fileName: "Executive_Poster_2026-12-30.pdf",
        bytes: rawPdf.bytes,
        posterSpec: { chartId: "executive_one_pager", stats, opts: posterOpts },
      },
    ];
    const virtualAssets = [
      {
        path: "Coding_Balance_Newman2019.svg",
        fileName: "Coding_Balance_Newman2019.svg",
        textContent: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80"><text x="10" y="20">Newman2019 &amp; @dillionPsychology2026</text></svg>',
      },
      {
        path: "Paper01_Dillion2026 (coder-alice).md",
        fileName: "Paper01_Dillion2026 (coder-alice).md",
        textContent: "# Notes on @dillionPsychology2026 and Newman2019\n",
      },
    ];
    const previewTree = CommandCenterCore.buildShareKitZipPreviewTree(pack, {
      dateISO: "2026-12-30",
      includeObjectives: true,
      includeQdc: true,
      includeHtml: true,
      includeJson: true,
      selectedAssets: virtualAssets,
      analyticsFiles,
      chronicleFiles: [],
      includeStudyChronicle: true, // B6-S3-F16: explicit empty chronicleFiles=[] must NOT add 3 phantom files
    });

    const bundle = CommandCenterCore.buildColleagueShareBundle(pack, {
      triageCore: TriageCore,
      dateISO: "2026-12-30",
      includeObjectives: true,
      includeQdc: true,
      includeHtml: true,
      includeJson: true,
      extraAssets: virtualAssets,
      analyticsFiles,
      chronicleFiles: [],
      structuredLayout: true,
      irbScrubber: syncScrubber,
      irbOmittedFiles: ["Bara_Newman2019_Scan.pdf"],
    });

    // 1. Promised count === actual written count (B6-S1-F01 + B6-S3-F16)
    assert.equal(bundle.files.length, previewTree.totalFiles);
    assert.ok(bundle.files.some((f) => f.startsWith("04_Triaged_Studies/") && f.endsWith(".svg")));
    assert.ok(bundle.files.some((f) => f.startsWith("04_Triaged_Studies/") && f.endsWith(".md")));

    // 2. Zero real tokens anywhere in zip entry names, 00_Contents.md, or Executive_Poster.pdf bytes (B6-S1-F02 + F03)
    for (const entry of bundle.entries) {
      assert.equal(/dillion|newman/i.test(entry.name), false, `entry name leaked PII: ${entry.name}`);
      const ascii = Buffer.from(entry.data).toString("latin1");
      assert.equal(/dillion|newman/i.test(ascii), false, `entry payload leaked PII in ${entry.name}`);
    }

    // 3. 00_Contents.md documents IRB-omitted binary attachment (B6-S1-F11)
    const contentsEntry = bundle.entries.find((e) => e.name === "00_Contents.md");
    assert.ok(contentsEntry);
    const contentsMd = Buffer.from(contentsEntry.data).toString("utf8");
    assert.match(contentsMd, /## 🛡️ IRB-Omitted Binaries/);
    assert.match(contentsMd, /Bara_P-ALPHA-012019_Scan\.pdf/);
  });
});
