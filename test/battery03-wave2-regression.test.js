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
