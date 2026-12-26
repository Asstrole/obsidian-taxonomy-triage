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
});
