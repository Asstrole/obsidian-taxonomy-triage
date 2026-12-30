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
});
