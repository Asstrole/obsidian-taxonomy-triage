"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

describe("Battery 03 Wave 1 Regressions — Taxonomy Triage Share Kit & IRB Fail-Closed", () => {
  function loadTriagePluginClass() {
    const origLoad = Module._load;
    class TFile {
      constructor(p, ext = "md") {
        this.path = p;
        this.name = p.split("/").pop();
        this.extension = ext;
        this.basename = this.name.replace(/\.[^.]+$/, "");
      }
    }
    const notices = [];
    Module._load = function (req, parent, isMain) {
      if (req === "obsidian") {
        return {
          Plugin: class { constructor(app, m) { this.app = app; this.manifest = m; } },
          ItemView: class {},
          Modal: class {},
          Notice: class { constructor(msg) { notices.push(String(msg)); } },
          PluginSettingTab: class {},
          Setting: class {},
          FuzzySuggestModal: class {},
          SuggestModal: class {},
          Menu: class {},
          MarkdownView: class {},
          TFile,
          TFolder: class {},
          Platform: { isMobileApp: false },
          requestUrl: async () => ({ status: 200, text: "" }),
          setIcon() {},
          setTooltip() {},
          normalizePath: (p) => String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/"),
        };
      }
      return origLoad.call(this, req, parent, isMain);
    };
    try {
      delete require.cache[require.resolve("../main.js")];
      const PluginCls = require("../main.js");
      return { PluginCls, TFile, notices };
    } finally {
      Module._load = origLoad;
    }
  }

  it("B3-W1-AN-06: stageAssetsInShareKit honors openDrawer: true to launch Share & Diff tab", async () => {
    const { PluginCls } = loadTriagePluginClass();
    let openedTab = null;
    const fake = Object.create(PluginCls.prototype);
    fake.app = { workspace: { getLeavesOfType: () => [] } };
    fake.scanVaultResearchAssets = async () => [];
    fake.openCommandCenter = async (tab) => { openedTab = tab; };
    const res = await fake.stageAssetsInShareKit(["_Organon_Threads/Demo.md"], { openDrawer: true, silent: true });
    assert.equal(res.ok, true);
    assert.equal(openedTab, "share", "openDrawer: true must open Command Center on share tab");
  });

  it("B3-W1-AN-01: bundleAndShareResearchAssets scrubs text deliverables, omits binaries when IRB armed, and fails closed on corrupt pseudonyms.json", async () => {
    const { PluginCls, TFile } = loadTriagePluginClass();
    const mdFile = new TFile("_Triage_Reports/Note_Alice.md", "md");
    const pngFile = new TFile("_Triage_Reports/Diagram.png", "png");
    let writtenZipBytes = null;

    const fake = Object.create(PluginCls.prototype);
    fake.settings = { triageReportsFolder: "_Triage_Reports" };
    fake.app = {
      vault: {
        getName: () => "StudyVault",
        getAbstractFileByPath: (p) => (p === mdFile.path ? mdFile : p === pngFile.path ? pngFile : null),
        cachedRead: async () => "Participant Alice Secret spoke clearly.",
        readBinary: async () => new Uint8Array([137, 80, 78, 71]).buffer,
      },
    };
    fake.loadDirectIrbStoreFailClosed = async () => ({ active: true });
    fake.scrubTextForIrbIfExternal = async (s) => ({
      text: String(s).replace(/Alice Secret/g, "[P01]").replace(/Alice/g, "[P01]"),
    });
    fake.writeVaultBinaryFileWithExt = async (_folder, name, ext, bytes) => {
      writtenZipBytes = bytes;
      return { path: `_Triage_Reports/${name}${ext}` };
    };

    const out = await fake.bundleAndShareResearchAssets([
      { path: mdFile.path, fileName: mdFile.name, ext: ".md" },
      { path: pngFile.path, fileName: pngFile.name, ext: ".png" },
    ]);
    assert.equal(out.omittedBinaryCount, 1, "binary .png must be omitted when IRB Shield is armed");
    const zipText = new TextDecoder("utf-8", { fatal: false }).decode(writtenZipBytes);
    assert.equal(/Alice Secret/.test(zipText), false, "real participant name must never appear inside delivery .zip");
    assert.ok(zipText.includes("[P01]"), "pseudonym token must appear in scrubbed delivery .zip");

    // Corrupt pseudonyms.json -> fail-closed rejection with 0 zip writes
    writtenZipBytes = null;
    fake.loadDirectIrbStoreFailClosed = async () => {
      const err = new Error("IRB Shield fail-closed: corrupt pseudonyms.json");
      err.isIrbShieldBlock = true;
      throw err;
    };
    await assert.rejects(
      () => fake.bundleAndShareResearchAssets([{ path: mdFile.path, fileName: mdFile.name, ext: ".md" }]),
      /IRB Shield fail-closed/
    );
    assert.equal(writtenZipBytes, null, "must not write zip on fail-closed IRB error");
  });

  it("Status-Bar Study Menu: smart-sorts L0 -> L5 pipeline levels with color-coded level pills, live Chronicle name, and submenu Study Packs", () => {
    const fs = require("node:fs");
    const path = require("node:path");
    const origLoad = Module._load;

    class MockMenuItem {
      constructor() {
        this.title = "";
        this.icon = "";
        this.isLabel = false;
        this.checked = false;
        this.clickFn = null;
        this.submenu = null;
      }
      setTitle(t) { this.title = String(t); return this; }
      setIcon(ic) { this.icon = String(ic); return this; }
      setIsLabel(v) { this.isLabel = Boolean(v); return this; }
      setChecked(v) { this.checked = Boolean(v); return this; }
      onClick(fn) { this.clickFn = fn; return this; }
      setSubmenu() {
        this.submenu = new MockMenu();
        return this.submenu;
      }
    }
    class MockMenu {
      constructor() {
        this.items = [];
        this.separators = 0;
        this.nativeDisabled = false;
        this.shown = false;
      }
      setUseNativeMenu(v) { this.nativeDisabled = v === false; return this; }
      addItem(cb) {
        const it = new MockMenuItem();
        cb(it);
        this.items.push(it);
        return this;
      }
      addSeparator() { this.separators++; return this; }
      showAtPosition() { this.shown = true; }
      onHide() {}
    }

    Module._load = function (req, parent, isMain) {
      if (req === "obsidian") {
        return {
          Plugin: class { constructor(app, m) { this.app = app; this.manifest = m; } },
          ItemView: class {},
          Modal: class {},
          Notice: class {},
          PluginSettingTab: class {},
          Setting: class {},
          FuzzySuggestModal: class {},
          SuggestModal: class {},
          Menu: MockMenu,
          MarkdownView: class {},
          TFile: class {},
          TFolder: class {},
          Platform: { isMobileApp: false },
          requestUrl: async () => ({ status: 200, text: "" }),
          setIcon() {},
          setTooltip() {},
          normalizePath: (p) => String(p || ""),
        };
      }
      return origLoad.call(this, req, parent, isMain);
    };

    let PluginCls;
    try {
      delete require.cache[require.resolve("../main.js")];
      PluginCls = require("../main.js");
    } finally {
      Module._load = origLoad;
    }

    const fake = Object.create(PluginCls.prototype);
    let openedMatrix = 0;
    let openedSentinel = 0;
    fake.settings = { activeStudyPackId: "pack-qual", researchProfiles: [] };
    fake.app = {
      plugins: {
        plugins: {
          "taxonomy-zotero-sync": {
            openCommandCenter: () => {},
            openSentinelSidebar: () => { openedSentinel++; },
          },
          "taxonomy-constellation": {
            activateView: () => {},
            openOrCreateSynthesisMatrixBase: () => { openedMatrix++; },
          },
        },
      },
      commands: { commands: {} },
    };
    fake.getActiveStudySummaryMeta = () => ({
      packName: "Qualitative RTA",
      activePack: { id: "pack-qual", name: "Qualitative RTA" },
      allPacks: [
        { id: "pack-qual", name: "Qualitative RTA", icon: "🪶" },
        { id: "pack-cog", name: "Cognitive Psychology", icon: "🧠" },
      ],
      objectiveCount: 6,
      totalDrift: 0,
    });
    fake.resolveChronicleRuntime = () => ({
      getActiveChronicle: () => ({ studyName: "Digital Aura Study" }),
      getTrafficLights: () => ({
        greenCount: 3,
        orangeCount: 1,
        byLevel: { L0: { light: "green" }, L3: { light: "orange" } },
      }),
    });
    fake.collectOpenDocuments = () => [];

    const specs = fake.getStatusBarSuitePipelineSpecs();
    assert.equal(specs.length, 13, "must expose all 13 L0..L5 pipeline surfaces");
    assert.deepEqual(
      specs.map((s) => s.levelCode),
      ["L0", "L0", "L1", "L1.5", "L2", "L2", "L2", "L3", "L3", "L3.5", "L4", "L5", "L5"],
      "pipeline rows must be smart-sorted in chronological L0 -> L5 stage order"
    );

    const pillMock = { textContent: "", toggleClass() {} };
    fake._statusBarEl = pillMock;
    fake.refreshStatusBarStudySwitcher();
    assert.ok(
      pillMock.textContent.includes("Study: Digital Aura Study · Pack: Qualitative RTA"),
      "status-bar label must read active Study Chronicle name via getObsidianChronicleRuntime"
    );
    assert.equal(pillMock.textContent.includes("🎛"), false, "status-bar label must not render legacy square emoji");

    fake.openStatusBarStudyMenu({});
    const menu = fake._activeStatusBarMenuRec && fake._activeStatusBarMenuRec.menu;
    assert.ok(menu && menu.shown, "status-bar menu must open");
    assert.equal(menu.nativeDisabled, true, "must disable OS native menu so DOM level pills always render");

    const titles = menu.items.filter((i) => !i.isLabel).map((i) => i.title);
    assert.ok(titles.some((t) => t.startsWith("[L0–L5] Study Chronicle — Digital Aura Study · 4/8")));
    assert.ok(titles.some((t) => t.startsWith("[L0] Zotero Desk")));
    assert.ok(titles.some((t) => t.startsWith("[L0] Library Sentinel")));
    assert.ok(titles.some((t) => t.startsWith("[L1.5] Qualitative Studio")));
    assert.ok(titles.some((t) => t.startsWith("[L3] Synthesis Matrix")));
    assert.ok(titles.some((t) => t.startsWith("[L3.5] Evidence Loom")));
    assert.ok(titles.some((t) => t.startsWith("[L4] Citation Provenance")));
    assert.ok(titles.some((t) => t.startsWith("[L5] Atelier Organon")));
    assert.ok(titles.some((t) => t.startsWith("[L5] Vault Fleet Sync")));
    assert.ok(titles.some((t) => t.startsWith("[YAML] YAML Property Map")));
    assert.ok(titles.some((t) => t.startsWith("[F4] Organon Suite Doctor")));

    const packRow = menu.items.find((i) => i.title.startsWith("[PACK] Study Pack:"));
    assert.ok(packRow && packRow.submenu, "Study Packs must attach cleanly as a cascading submenu");
    assert.equal(packRow.submenu.items.filter((i) => i.checked).length, 1, "active Study Pack must be checked");

    const matrixItem = menu.items.find((i) => i.title.startsWith("[L3] Synthesis Matrix"));
    matrixItem.clickFn();
    assert.equal(openedMatrix, 1, "clicking Synthesis Matrix must invoke openOrCreateSynthesisMatrixBase");

    const sentinelItem = menu.items.find((i) => i.title.startsWith("[L0] Library Sentinel"));
    sentinelItem.clickFn();
    assert.equal(openedSentinel, 1, "clicking Library Sentinel must invoke openSentinelSidebar");
    fake.dismissStatusBarStudyMenu();

    const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
    assert.equal(css.includes(":has("), false, "styles.css must preserve 0 :has( selectors");
    assert.equal(css.includes("!important"), false, "styles.css must preserve 0 !important declarations");
  });
});
