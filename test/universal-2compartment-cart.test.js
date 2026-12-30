"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const pipeCore = require("../src/core/pipeline-guide-core.js");

function loadPipelineGuideUIWithMockObsidian() {
  const origLoad = Module._load;
  Module._load = function (req, parent, isMain) {
    if (req === "obsidian") {
      return {
        Modal: class {
          constructor(app) {
            this.app = app;
          }
        },
        Notice: class {},
        Menu: class {},
        setIcon() {},
        setTooltip() {},
        normalizePath: (p) => String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/"),
      };
    }
    return origLoad.call(this, req, parent, isMain);
  };
  try {
    delete require.cache[require.resolve("../src/ui/pipeline-guide-ui.js")];
    return require("../src/ui/pipeline-guide-ui.js");
  } finally {
    Module._load = origLoad;
  }
}

describe("Universal 2-Compartment Atelier Cart (Obsidian + Shared Core)", () => {
  it("renders compartment-aware Cart Skeuomorph SVG for empty, Share-only, Snaps-only, and dual counts", () => {
    const emptySvg = pipeCore.renderCaptureCartSkeuomorphSVG(0, "dark", { shareCount: 0, snapCount: 0 });
    assert.ok(emptySvg.includes("<svg"), "must render valid SVG");
    assert.ok(emptySvg.includes(">0<"), "empty cart displays 0");

    const shareSvg = pipeCore.renderCaptureCartSkeuomorphSVG(2, "dark", { shareCount: 2, snapCount: 0, activeMode: "share" });
    assert.ok(shareSvg.includes("#34d399") || shareSvg.includes("#10b981"), "Share Kit uses emerald accent");
    assert.ok(shareSvg.includes(">2<"), "Share Kit displays count 2");

    const dualSvg = pipeCore.renderCaptureCartSkeuomorphSVG(5, "dark", { shareCount: 3, snapCount: 2, activeMode: "share" });
    assert.ok(dualSvg.includes(">5<"), "Dual-occupied cart displays combined count 5");
  });

  it("enforces fail-closed IRB local-only path blocking and allows legitimate deliverables", () => {
    assert.equal(pipeCore.isShareKitBlockedIrbPath("_IRB_Local_Only/pseudonyms.json"), true);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("vault/participant_master_key.csv"), true);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("_Bug_Feature_Requests/diagnostic.png"), true);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("secrets/api.env"), true);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("_Triage_Reports/Paper_Summary.md"), false);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("_Manuscripts/Chapter_4.md"), false);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("_Constellation_Exports/Map.svg"), false);
  });

  it("infers L0–L5 stage metadata, extracts visual previews, and builds valid PKZIP STORE bytes with manifest", () => {
    const l3Meta = pipeCore.inferShareKitStageMeta({ path: "_Constellation_Exports/Cluster.svg" });
    assert.equal(l3Meta.stageCode, "L3");

    const svgPrev = pipeCore.summarizeShareKitItemVisualPreview({
      fileName: "Cluster.svg",
      ext: ".svg",
      content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><circle cx="20" cy="20" r="10"/></svg>',
    });
    assert.equal(svgPrev.kind, "svg");
    assert.equal(svgPrev.badge, "SVG DIAGRAM");
    assert.ok(svgPrev.snippet.includes("Vector diagram"));

    const mdPrev = pipeCore.summarizeShareKitItemVisualPreview({
      fileName: "Audit.md",
      ext: ".md",
      content: "---\ntitle: Demo\n---\n# Hygiene Score 98/100\n\nAll 42 references verified against DOI registry.",
    });
    assert.equal(mdPrev.kind, "text");
    assert.ok(mdPrev.snippet.includes("Hygiene Score 98/100"));
    assert.ok(mdPrev.snippet.includes("All 42 references verified"));

    const items = [
      {
        id: "_Triage_Reports/Audit.md",
        path: "_Triage_Reports/Audit.md",
        fileName: "Audit.md",
        title: "Hygiene Audit",
        ext: ".md",
        stageId: "l0",
        sourceLabel: "Library Sentinel",
        content: "# Hygiene Audit\n\nVerified clean.\n",
      },
    ];
    const manifest = pipeCore.buildShareKitManifestMarkdown(items, { hostName: "Obsidian" });
    assert.ok(manifest.includes("Colleague Share Kit Manifest"));
    assert.ok(manifest.includes("Itemized Deliverable Guide"));
    assert.ok(manifest.includes("Opens with:"));
    assert.ok(manifest.includes("Audit.md"));

    const zipBytes = pipeCore.buildPureStoreZipBytes([
      { name: "00_Contents.md", content: manifest },
      { name: "01_Deliverables/L0_Audit.md", content: items[0].content },
    ]);
    assert.ok(zipBytes instanceof Uint8Array);
    // PK\x03\x04 local header magic
    assert.equal(zipBytes[0], 0x50);
    assert.equal(zipBytes[1], 0x4b);
    assert.equal(zipBytes[2], 0x03);
    assert.equal(zipBytes[3], 0x04);
    const asAscii = Buffer.from(zipBytes).toString("utf8");
    assert.ok(asAscii.includes("00_Contents.md"));
    assert.ok(asAscii.includes("01_Deliverables/L0_Audit.md"));
    assert.ok(asAscii.includes("Verified clean."));
  });

  it("maintains strict egress isolation between Colleague Share Kit and Diagnostic Snaps and works standalone without Taxonomy Triage", async () => {
    const ui = loadPipelineGuideUIWithMockObsidian();
    const files = new Map([
      ["_Manuscripts/Draft.md", "# Manuscript Section\n\nConstructivist synthesis."],
      ["_Manuscripts/Leaky_Map.json", '{"realToPseudo":{"Alice Real":"P01"}}'],
    ]);
    const fakeApp = {
      vault: {
        getAbstractFileByPath: (p) => (files.has(p) ? { path: p, stat: { size: files.get(p).length } } : null),
        cachedRead: async (af) => files.get(af.path) || "",
      },
      plugins: { plugins: {} }, // Taxonomy Triage intentionally absent!
    };

    const capStore = ui.getObsidianCaptureCartStore(fakeApp);
    const shareStore = ui.getObsidianShareKitCartStore(fakeApp);
    capStore.items.length = 0;
    shareStore.items.length = 0;

    // Push a mock diagnostic snap into compartment B
    capStore.items.push({ id: "snap_1", label: "Blurred Bug Snap", dataUrl: "data:image/png;base64,iVBORw0KGgo=" });
    assert.equal(capStore.items.length, 1);
    assert.equal(shareStore.items.length, 0);

    // Stage legitimate deliverable + IRB-blocked path into compartment A
    const res = await ui.stageUniversalShareKitAssets(
      fakeApp,
      ["_Manuscripts/Draft.md", "_IRB_Local_Only/pseudonyms.json"],
      { stageId: "l3_5", sourceLabel: "Evidence Loom", silent: true }
    );
    assert.equal(res.ok, true);
    assert.equal(shareStore.items.length, 1, "IRB path must be blocked while legitimate deliverable stages");
    assert.equal(shareStore.items[0].path, "_Manuscripts/Draft.md");
    assert.equal(capStore.items.length, 1, "Diagnostic Snaps compartment must remain untouched");

    // Stage virtual deliverable with restricted inner pseudonym schema -> blocked immediately
    const leakRes = await ui.stageUniversalShareKitAssets(
      fakeApp,
      [{ id: "virt_leak", title: "Leak", fileName: "leak.json", content: '{"realToPseudo":{"Bob":"P02"}}' }],
      { silent: true }
    );
    assert.equal(leakRes.ok, false);
    assert.equal(shareStore.items.length, 1);

    // Unstage and clear Share Kit without affecting Diagnostic Snaps
    ui.unstageUniversalShareKitAssets(fakeApp, ["_Manuscripts/Draft.md"]);
    assert.equal(shareStore.items.length, 0);
    assert.equal(capStore.items.length, 1, "Clearing Share Kit never touches Diagnostic Snaps");
  });

  it("B5-S3-F01, B5-S3-F02, B5-S2-F02 & B5-S1-F09: blocks _IRB_Key_Local_Only/*, scrubs IRB pseudonyms (incl. realToPseudo), fails closed on corrupt IRB JSON, honors explicit stageId (l0/l1_5/l3_5), and tokenizes multi-backticks", async () => {
    // 1. _IRB_Key_Local_Only/* directory block (any filename inside)
    assert.equal(pipeCore.isShareKitBlockedIrbPath("_IRB_Key_Local_Only/notes_roster.md"), true);
    assert.equal(pipeCore.isShareKitBlockedIrbPath("Study_A/_IRB_Key_Local_Only/interview_schedule.txt"), true);

    // 2. Explicit stageId precedence (both dot and underscore forms) over title keyword heuristics
    assert.equal(
      pipeCore.inferShareKitStageMeta({ stageId: "l0", title: "Living Frontier: Qualitative Trust", sourceLabel: "Living Frontier" }).stageCode,
      "L0"
    );
    assert.equal(
      pipeCore.inferShareKitStageMeta({ stageId: "l1_5", title: "Exported Archive", sourceLabel: "Qualitative Studio" }).stageCode,
      "L1.5"
    );
    assert.equal(
      pipeCore.inferShareKitStageMeta({ stageId: "l3_5", title: "Compiled Manuscript", sourceLabel: "Evidence Loom" }).stageCode,
      "L3.5"
    );

    // 3. Multi-backtick code span tokenization (0 raw backticks leaked on both ```code``` and `` ```json ``)
    const toks = pipeCore.tokenizeGuideRichText("Fenced ```code``` blocks, `` ```json ``, and **bold** labels.");
    const codeToks = toks.filter((t) => t.type === "code").map((t) => t.value);
    assert.deepEqual(codeToks, ["code", "```json"]);
    assert.ok(!toks.some((t) => t.type === "text" && t.value.includes("`")));

    // 4. Active IRB pseudonym scrubbing + corrupt JSON fail-closed abort in Universal Share Kit
    const ui = loadPipelineGuideUIWithMockObsidian();
    const files = new Map([
      ["_IRB_Key_Local_Only/pseudonyms.json", JSON.stringify({ enabled: true, realToPseudo: { "Dr. Maria Alvarez": "Participant_P07" } })],
      ["_IRB_Key_Local_Only/notes_roster.md", "Dr. Maria Alvarez = P07"],
      ["_Manuscripts/Interview_Dr. Maria Alvarez.md", "# Session with Dr. Maria Alvarez\n\nDr. Maria Alvarez described custodial provenance."],
    ]);
    const fakeApp = {
      vault: {
        getAbstractFileByPath: (p) => (files.has(p) ? { path: p, stat: { size: files.get(p).length } } : null),
        cachedRead: async (af) => files.get(af.path) || "",
      },
      plugins: { plugins: {} },
    };
    const shareStore = ui.getObsidianShareKitCartStore(fakeApp);
    shareStore.items.length = 0;

    // Attempt to stage _IRB_Key_Local_Only/notes_roster.md -> blocked fail-closed
    const rosterAttempt = await ui.stageUniversalShareKitAssets(fakeApp, ["_IRB_Key_Local_Only/notes_roster.md"], { silent: true });
    assert.equal(rosterAttempt.ok, false);
    assert.equal(shareStore.items.length, 0);

    // Stage real manuscript while IRB Shield is armed -> actively scrubbed in store!
    const okRes = await ui.stageUniversalShareKitAssets(fakeApp, ["_Manuscripts/Interview_Dr. Maria Alvarez.md"], {
      stageId: "l3_5",
      sourceLabel: "Evidence Loom",
      silent: true,
    });
    assert.equal(okRes.ok, true);
    assert.equal(shareStore.items.length, 1);
    assert.ok(!shareStore.items[0].title.includes("Maria Alvarez"), "title scrubbed");
    assert.ok(!shareStore.items[0].fileName.includes("Maria Alvarez"), "fileName scrubbed");
    assert.ok(!shareStore.items[0].content.includes("Maria Alvarez"), "content scrubbed");
    assert.ok(shareStore.items[0].content.includes("Participant_P07"), "pseudonym applied");

    // Corrupt _IRB_Key_Local_Only/pseudonyms.json -> fail-closed abort!
    files.set("_IRB_Key_Local_Only/pseudonyms.json", "{ broken json !!!");
    shareStore.items.length = 0;
    const corruptRes = await ui.stageUniversalShareKitAssets(
      fakeApp,
      [{ id: "v1", title: "Memo", fileName: "Memo.md", content: "Notes on Dr. Maria Alvarez" }],
      { silent: true }
    );
    assert.equal(corruptRes.ok, false, "must fail closed when pseudonyms.json is malformed");
    assert.equal(shareStore.items.length, 0, "zero items may stage when IRB key is corrupt");
  });

  it("strips AA_CHRONICLE HTML/JSON comments, parses _italics_ safely, and builds Study Chronicle telemetry in Visual Peek", () => {
    let chron = pipeCore.createEmptyStudyChronicle("Active Research Study");
    chron = pipeCore.applyLevelReportToChronicle(chron, {
      levelCode: "L0",
      stageId: "l0",
      title: "Library Ingest & Hygiene",
      hasRun: true,
      pluginId: "taxonomy-zotero-sync",
      pluginName: "Zotero Desk & Library Sentinel",
      platform: "obsidian",
      headline: "1847 library items indexed · 896 PDFs · 22 Literature Notes",
      metrics: { libraryItems: 1847, pdfsAttached: 896, literatureNotes: 22 },
      rehydration: { citekeys: ["nunes_concept_2021", "antsipava2025", "groth2023"] },
    });
    chron = pipeCore.applyLevelReportToChronicle(chron, {
      levelCode: "L1",
      stageId: "l1",
      title: "Close-Reading & Semantic Coding",
      hasRun: true,
      pluginId: "taxonomy-notetaker",
      pluginName: "Taxonomy Note-Taker",
      platform: "obsidian",
      headline: "2431 coded highlights across 50 notes · 9-slot active coding palette",
      metrics: { codedHighlights: 2431, codedNotes: 50, activeColorSlots: 9 },
      rehydration: {
        paletteName: "Active Taxonomy",
        paletteSlots: [
          { num: 1, name: "Yellow", label: "Noteworthy", hex: "#FFD400", enabled: true },
          { num: 2, name: "Orange", label: "Questions", hex: "#F19837", enabled: true },
        ],
      },
    });
    const fullMd = pipeCore.formatOverallStudyChronicleMD(chron) +
      "\n\n> [!tnt-1] 🟡 Slot 1 Highlight\n> Verbatim passage from [[@nunes_concept_2021|Nunes et al. (2021)]] with ==key term== and [DOI](https://doi.org/10.1000/xyz).\n\n- [x] Verified quote\n- [ ] Pending _italic check_ on @nunes_concept_2021\n";

    // Card snippet must classify as STUDY CHRONICLE with zero HTML comment leakage
    const sum = pipeCore.summarizeShareKitItemVisualPreview({ fileName: "Active_Study_Chronicle.md", ext: ".md" }, fullMd);
    assert.equal(sum.kind, "chronicle");
    assert.equal(sum.badge, "STUDY CHRONICLE");
    assert.ok(!sum.snippet.includes("<!--"), "zero HTML comment leakage in card snippet");

    // Visual Peek AST must strip all AA_CHRONICLE_LEVEL_DATA / STATE_JSON comments and build structured telemetry
    const model = pipeCore.prepareMarkdownVisualPeekModel(fullMd);
    assert.ok(model.chronicle && model.chronicle.chronicle, "detects Study Chronicle model");
    assert.equal(model.chronicle.traffic.freshCount, 2);
    assert.equal(model.chronicle.levelMetaByCode.L0.citekeyCount, 3);
    assert.equal(model.chronicle.levelMetaByCode.L1.paletteSlots.length, 2);

    const dumpedBlocksJson = JSON.stringify(model.blocks);
    assert.ok(!dumpedBlocksJson.includes("AA_CHRONICLE_LEVEL_DATA"), "strips AA_CHRONICLE_LEVEL_DATA JSON comments");
    assert.ok(!dumpedBlocksJson.includes("AA_CHRONICLE_STATE_JSON"), "strips AA_CHRONICLE_STATE_JSON footer dump");
    assert.ok(!dumpedBlocksJson.includes("<!--"), "strips all HTML comments outside code fences");
    assert.ok(model.blocks.some((b) => b.type === "chronicle_level_meta" && b.levelCode === "L1"), "injects L1 swatch metadata block");
    assert.ok(model.blocks.some((b) => b.type === "callout" && b.badgeLabel === "SLOT 1"), "parses [!tnt-1] callout");

    // _No run recorded yet for Qualitative Studio._ -> italic em token; @nunes_concept_2021 -> untouched text
    const unrunToks = pipeCore.tokenizeMarkdownInline("_No run recorded yet for Qualitative Studio._");
    assert.equal(unrunToks.length, 1);
    assert.equal(unrunToks[0].type, "em");
    assert.equal(unrunToks[0].value, "No run recorded yet for Qualitative Studio.");

    const citeToks = pipeCore.tokenizeMarkdownInline("Pending _italic check_ on @nunes_concept_2021");
    assert.ok(citeToks.some((t) => t.type === "em" && t.value === "italic check"));
    assert.ok(citeToks.some((t) => t.type === "text" && t.value.includes("@nunes_concept_2021")), "preserves snake_case citekeys");

    const nestedCodeItalic = pipeCore.tokenizeMarkdownInline(
      "_Running end-to-end Aporia Atelier research report (`L0 → L5`). Prose outside `AA_CHRONICLE_*` sync markers is preserved across updates._"
    );
    assert.equal(nestedCodeItalic.length, 1, "does not split _italic_ prematurely at underscore inside `AA_CHRONICLE_*`");
    assert.equal(nestedCodeItalic[0].type, "em");
    assert.ok(Array.isArray(nestedCodeItalic[0].children));
    assert.equal(nestedCodeItalic[0].children.filter((c) => c.type === "code").length, 2);
  });

  it("persists 2-Compartment Atelier Cart across simulated Obsidian vault restarts with 50% PNG dedup and retroactive IRB scrub", async () => {
    const ui = loadPipelineGuideUIWithMockObsidian();
    const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    // 1. Pure-JS schema deduplicates redactedDataUrl === origDataUrl and rejects IRB-blocked paths & corrupt JSON
    const ser = pipeCore.serializePersistedAtelierCart({
      lastActiveCompartment: "share",
      viewMode: "list",
      drawerWidthPx: 640,
      shareItems: [
        { id: "_IRB_Key_Local_Only/pseudonyms.json", path: "_IRB_Key_Local_Only/pseudonyms.json", title: "Blocked" },
        { id: "virt:sankey", title: "Codebook Sankey", fileName: "Sankey.svg", ext: ".svg", content: "<svg viewBox='0 0 10 10'></svg>", stageId: "l15" },
      ],
      snapItems: [
        {
          id: "snap-1",
          filename: "01_zotero_desk.png",
          caption: "Reboot survival check",
          isImage: true,
          blurVeilApplied: true,
          redacted: true,
          rects: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.15 }],
          origDataUrl: validPng,
          redactedDataUrl: validPng,
        },
      ],
    });
    assert.equal(ser.shareItems.length, 1, "IRB path excluded from persisted JSON");
    assert.equal(ser.snapItems.length, 1);
    assert.equal(ser.snapItems[0].redactedDataUrl, "", "deduplicates identical redactedDataUrl on disk");
    const deser = pipeCore.deserializePersistedAtelierCart(JSON.stringify(ser));
    assert.equal(deser.ok, true);
    assert.equal(deser.snapItems[0].redactedDataUrl, validPng, "restores redactedDataUrl from origDataUrl on load");
    assert.equal(pipeCore.deserializePersistedAtelierCart("{ broken json").corrupt, true, "survives corrupt JSON without throwing");

    // 2. Simulated Obsidian Vault Reboot: Session 1 writes .obsidian/aporia-atelier-cart.json -> Session 2 cold-hydrates
    const adapterDisk = new Map([
      ["_Manuscripts/Draft.md", "# Findings\n\nAlex Rivera reviewed the ledger."],
    ]);
    const makeMockApp = () => {
      const tptPlugin = {
        _sharedCartStagedAssetIds: new Set(),
        _sharedCartVirtualAssets: new Map(),
      };
      return {
        vault: {
          configDir: ".obsidian",
          adapter: {
            exists: async (p) => adapterDisk.has(p),
            read: async (p) => adapterDisk.get(p) || "",
            write: async (p, data) => { adapterDisk.set(p, String(data)); },
          },
          getAbstractFileByPath: (p) => (adapterDisk.has(p) ? { path: p, name: p.split("/").pop(), stat: { size: adapterDisk.get(p).length } } : null),
          cachedRead: async (af) => adapterDisk.get(af.path) || "",
        },
        plugins: { plugins: { "taxonomy-pdf-triage": tptPlugin } },
      };
    };

    const app1 = makeMockApp();
    await ui.ensureObsidianAtelierCartHydrated(app1);
    await ui.stageUniversalShareKitAssets(
      app1,
      [
        "_Manuscripts/Draft.md",
        { id: "virtual:chart_1", title: "Saturation Curve", fileName: "Saturation.svg", ext: ".svg", content: "<svg></svg>", stageId: "l15" },
      ],
      { silent: true }
    );
    const cap1 = ui.getObsidianCaptureCartStore(app1);
    cap1.lastActiveCompartment = "share";
    cap1.items.push({
      id: "snap-reboot-1",
      filename: "01_capture.png",
      caption: "Survives reboot",
      isImage: true,
      blurVeilApplied: true,
      redacted: true,
      rects: [],
      origDataUrl: validPng,
      redactedDataUrl: validPng,
    });
    await ui.flushPersistObsidianAtelierCart(app1);
    assert.ok(adapterDisk.has(".obsidian/aporia-atelier-cart.json"), "persists cart JSON into vault .obsidian/");

    // Arm IRB Shield before Session 2 boots -> retroactive pseudonym scrub on cold hydration!
    adapterDisk.set(
      "_IRB_Key_Local_Only/pseudonyms.json",
      JSON.stringify({ enabled: true, realToPseudo: { "Alex Rivera": "Participant_P12" } })
    );

    const app2 = makeMockApp();
    await ui.ensureObsidianAtelierCartHydrated(app2);
    const share2 = ui.getObsidianShareKitCartStore(app2);
    const cap2 = ui.getObsidianCaptureCartStore(app2);
    assert.equal(share2.items.length, 2, "restores both vault-backed and virtual Share Kit items after reboot");
    assert.ok(share2.items[0].content.includes("Participant_P12") && !share2.items[0].content.includes("Alex Rivera"), "retroactively scrubs restored Share Kit content against active IRB Shield");
    assert.equal(cap2.items.length, 1, "restores Diagnostic Snap after reboot");
    assert.equal(cap2.items[0].caption, "Survives reboot");
    assert.equal(cap2.lastActiveCompartment, "share", "restores lastActiveCompartment");
    assert.ok(app2.plugins.plugins["taxonomy-pdf-triage"]._sharedCartStagedAssetIds.has("virtual:chart_1"), "hydrates virtual item into Triage Bay 04 staged set");
    assert.ok(app2.plugins.plugins["taxonomy-pdf-triage"]._sharedCartVirtualAssets.has("virtual:chart_1"), "hydrates virtual asset payload map for 6-Bay .zip export");

    // Clear cart in Session 2 & flush -> Session 3 boots cleanly empty
    ui.clearUniversalShareKitCart(app2);
    cap2.items.length = 0;
    await ui.flushPersistObsidianAtelierCart(app2);

    const app3 = makeMockApp();
    await ui.ensureObsidianAtelierCartHydrated(app3);
    assert.equal(ui.getObsidianShareKitCartStore(app3).items.length, 0);
    assert.equal(ui.getObsidianCaptureCartStore(app3).items.length, 0);
  });

  it("B7-S1-F01 & Part B: writes cart atomically (.tmp -> .bak -> rename), skips unchanged unload writes, recovers 0-byte/corrupt .json from .bak, and opens Dual-Open targets in pop-out windows", async () => {
    let isMobileFlag = false;
    const origLoad = Module._load;
    let ui;
    Module._load = function (req, parent, isMain) {
      if (req === "obsidian") {
        return {
          Modal: class { constructor(app) { this.app = app; } },
          Notice: class {},
          Menu: class {},
          Platform: { get isMobile() { return isMobileFlag; } },
          setIcon() {},
          setTooltip() {},
          normalizePath: (p) => String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/"),
        };
      }
      return origLoad.call(this, req, parent, isMain);
    };
    try {
      delete require.cache[require.resolve("../src/ui/pipeline-guide-ui.js")];
      ui = require("../src/ui/pipeline-guide-ui.js");
    } finally {
      Module._load = origLoad;
    }

    const disk = new Map([
      ["_Manuscripts/Section_1.md", "# Section 1\n\nAtomic cart test."],
    ]);
    const writeHistory = [];
    const makeAtomicApp = () => ({
      vault: {
        configDir: ".obsidian",
        adapter: {
          exists: async (p) => disk.has(p),
          read: async (p) => disk.get(p) || "",
          write: async (p, data) => {
            writeHistory.push(p);
            disk.set(p, String(data));
          },
          rename: async (from, to) => {
            disk.set(to, disk.get(from) || "");
            disk.delete(from);
          },
          remove: async (p) => { disk.delete(p); },
        },
        getAbstractFileByPath: (p) => (disk.has(p) ? { path: p, name: p.split("/").pop(), stat: { size: (disk.get(p) || "").length } } : null),
        cachedRead: async (af) => disk.get(af.path) || "",
      },
      plugins: { plugins: {} },
    });

    // 1. First flush writes via .tmp -> rename; second flush creates .bak of prior valid .json
    const appA = makeAtomicApp();
    await ui.ensureObsidianAtelierCartHydrated(appA);
    await ui.stageUniversalShareKitAssets(appA, ["_Manuscripts/Section_1.md"], { silent: true });
    await ui.flushPersistObsidianAtelierCart(appA);
    assert.ok(disk.has(".obsidian/aporia-atelier-cart.json"), "primary cart file created via atomic rename");
    assert.equal(disk.has(".obsidian/aporia-atelier-cart.json.tmp"), false, ".tmp cleaned up after rename");

    await ui.stageUniversalShareKitAssets(
      appA,
      [{ id: "virt:matrix_1", title: "Synthesis Matrix", fileName: "Matrix.md", ext: ".md", content: "# Matrix\n", stageId: "l3" }],
      { silent: true }
    );
    await ui.flushPersistObsidianAtelierCart(appA);
    assert.ok(disk.has(".obsidian/aporia-atelier-cart.json.bak"), "valid prior JSON rotated to .bak before second atomic swap");

    // 2. Unchanged flush after hydration performs 0 disk writes (prevents shutdown truncation race!)
    const appNoop = makeAtomicApp();
    await ui.ensureObsidianAtelierCartHydrated(appNoop);
    const writesBeforeNoop = writeHistory.length;
    await ui.flushPersistObsidianAtelierCart(appNoop);
    assert.equal(writeHistory.length, writesBeforeNoop, "unchanged cart flush skips disk writes completely");

    // 3. Simulate interrupted 0-byte .obsidian/aporia-atelier-cart.json -> recovers cleanly from .bak and self-heals .json!
    disk.set(".obsidian/aporia-atelier-cart.json.bak", disk.get(".obsidian/aporia-atelier-cart.json"));
    disk.set(".obsidian/aporia-atelier-cart.json", "");
    const appRecovered = makeAtomicApp();
    await ui.ensureObsidianAtelierCartHydrated(appRecovered);
    const recoveredShare = ui.getObsidianShareKitCartStore(appRecovered);
    assert.equal(recoveredShare.items.length, 2, "recovers staged cart items from .bak when .json was truncated to 0 B");
    assert.ok((disk.get(".obsidian/aporia-atelier-cart.json") || "").length > 20, "self-heals primary .json after .bak recovery");

    // 4. Dual-Open openObsidianFileTarget opens floating window leaf on Desktop (preserving line) & falls back to tab on mobile
    const leafCalls = [];
    const mockFile = { path: "_Manuscripts/Section_1.md", name: "Section_1.md" };
    const navApp = {
      vault: { getAbstractFileByPath: (p) => (p === mockFile.path ? mockFile : null) },
      workspace: {
        getLeaf: (mode) => {
          leafCalls.push(mode);
          return {
            openFile: async (f, openState) => { leafCalls.push({ file: f.path, openState }); },
          };
        },
        revealLeaf() {},
        setActiveLeaf() {},
      },
    };
    const okWin = await ui.openObsidianFileTarget(navApp, "_Manuscripts/Section_1.md", { newWindow: true, line: 14 });
    assert.equal(okWin, true);
    assert.equal(leafCalls[0], "window");
    assert.equal(leafCalls[1].openState.eState.line, 13, "converts 1-based line 14 to 0-based editor line 13");

    isMobileFlag = true;
    leafCalls.length = 0;
    const okMob = await ui.openObsidianFileTarget(navApp, "_Manuscripts/Section_1.md", { newWindow: true });
    assert.equal(okMob, true);
    assert.equal(leafCalls[0], "tab", "falls back cleanly to tab leaf on mobile");
  });
});
