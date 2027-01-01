const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");

const PipelineCore = require("../src/core/pipeline-guide-core.js");
const TriageCore = require("../src/core/triage-core.js");
const CommandCenterCore = require("../src/core/command-center-core.js");

function tryRequireSibling(relPath) {
  const full = path.resolve(__dirname, relPath);
  return fs.existsSync(full) ? require(full) : null;
}

const ConstellationCore = tryRequireSibling("../../obsidian-taxonomy-constellation/src/core/constellation-core.js");
const ProvenanceCore = tryRequireSibling("../../obsidian-citation-provenance/src/core/provenance-core.js");
const ZoteroSyncCore = tryRequireSibling("../../obsidian-taxonomy-zotero-sync/src/core/zotero-sync-core.js");

describe("ADR-03 & ADR-04 — Frontmatter Property Liberty & Lazy Studio Guide Catalog", () => {
  afterEach(() => {
    PipelineCore.setActiveFrontmatterPropertyMap({ preset: "clean" });
  });

  it("emits clean human-readable YAML keys out of the box (zero tpt_/tct_ lock-in)", () => {
    assert.equal(PipelineCore.APORIA_FRONTMATTER_FIELDS.length, 20);
    assert.equal(PipelineCore.resolveFrontmatterKey("readingTier"), "reading_tier");
    assert.equal(PipelineCore.resolveFrontmatterKey("cluster"), "cluster");
    assert.equal(PipelineCore.resolveFrontmatterKey("auditStatus"), "audit_status");

    const baseYaml = TriageCore.formatObsidianLiteratureBase({ scopeName: "Clean Matrix" });
    assert.ok(baseYaml.includes("  reading_tier:"));
    assert.ok(baseYaml.includes("  audit_status:"));
    assert.ok(!baseYaml.includes("tpt_reading_tier"));

    if (ProvenanceCore) {
      const auditSummary = ProvenanceCore.buildAuditFrontmatterSummary(
        { summary: { score: 94, unverified: 0 } },
        { summary: { retracted: 0 } },
        "2026-12-26"
      );
      assert.deepEqual(auditSummary, {
        audit_status: "pass",
        audit_score: 94,
        audit_date: "2026-12-26",
      });
    }
  });

  it("honors user-customizable YAML keys and preset switching across L0 -> L4 cores", () => {
    PipelineCore.setActiveFrontmatterPropertyMap({
      keys: {
        readingTier: "priority_tier",
        cluster: "theme_group",
        auditStatus: "citation_verified",
        auditScore: "citation_score",
      },
    });
    assert.equal(PipelineCore.resolveFrontmatterKey("readingTier"), "priority_tier");
    assert.equal(PipelineCore.resolveFrontmatterKey("cluster"), "theme_group");

    const triageBase = TriageCore.formatObsidianLiteratureBase({ scopeName: "Custom Triage" });
    assert.ok(triageBase.includes("  priority_tier:"));
    assert.ok(triageBase.includes("  citation_verified:"));

    if (ConstellationCore) {
      const customBase = ConstellationCore.exportObsidianBaseYAML({ scopeName: "Custom Vault" });
      assert.ok(customBase.includes("  theme_group:"));
      assert.ok(customBase.includes("  citation_verified:"));
      assert.equal(ConstellationCore.nextMatrixFieldCycleValue("priority_tier", ""), "1_Full_Read");
      assert.equal(ConstellationCore.nextMatrixFieldCycleValue("reading_tier", "1_Full_Read"), "2_Targeted_Skim");
      assert.equal(ConstellationCore.nextMatrixFieldCycleValue("tpt_reading_tier", "3_Parked"), "");
    }

    if (ProvenanceCore) {
      const customAudit = ProvenanceCore.buildAuditFrontmatterSummary(
        { summary: { score: 88, unverified: 1 } },
        null,
        "2026-12-26"
      );
      assert.equal(customAudit.citation_verified, "warn");
      assert.equal(customAudit.citation_score, 88);
    }
  });

  it("preserves permanent dual-read fallback for legacy tpt_*/tct_* notes with zero migration required", () => {
    const legacyFm = {
      citekey: "adler2023",
      tpt_reading_tier: "1_Full_Read",
      tpt_verified_count: 9,
      tpt_slots_used: 3,
      tpt_lens_alignment: "91%",
      tpt_visual_book: "[[Paper Visual Book.excalidraw.md]]",
      tct_cluster: "C2",
      tct_stance: "Supporting",
      tct_audit: "pass",
      tct_audit_score: 99,
    };

    assert.equal(PipelineCore.readFrontmatterField(legacyFm, "readingTier"), "1_Full_Read");
    assert.equal(PipelineCore.readFrontmatterField(legacyFm, "cluster"), "C2");
    assert.equal(PipelineCore.readFrontmatterField(legacyFm, "auditStatus"), "pass");

    const bf = CommandCenterCore.deriveBackfillTriageFrontmatter("# Note\n", legacyFm);
    assert.equal(bf.needsBackfill, false);

    if (ZoteroSyncCore) {
      const badges = ZoteroSyncCore.extractRowSuiteSignals({ frontmatter: legacyFm });
      assert.equal(badges.triageLabel, "Full");
      assert.equal(badges.hasVisualBook, true);
      assert.equal(badges.provenanceTone, "is-ok");
      assert.equal(badges.provenanceScore, 99);
    }

    if (ConstellationCore) {
      const matrix = ConstellationCore.buildBasesSynthesisMatrixModel(
        [{ filePath: "Lit/@adler2023.md", title: "Legacy Note", frontmatter: legacyFm, slotCounts: { "1": 2 } }],
        { columnMode: "properties" }
      );
      assert.equal(matrix.rows[0].readingTier, "1_Full_Read");
      assert.equal(matrix.rows[0].stance, "Supporting");
      assert.equal(matrix.rows[0].auditHealth, "pass");
      assert.equal(matrix.rows[0].cells.cluster.value, "C2");
    }
  });

  it("surgically migrates YAML frontmatter keys while protecting body prose, sync zones, and Excalidraw canvases", () => {
    const rawDoc = [
      "---",
      'title: "Test Paper"',
      'tpt_reading_tier: "1_Full_Read"',
      'tct_cluster: "Cluster A"',
      "tct_audit: pass",
      "---",
      "",
      "Body prose mentioning `tpt_reading_tier: untouched` and `tct_audit: untouched`.",
      "<!-- TNT_SYNC_START -->",
      "tct_cluster: inside sync zone untouched",
      "<!-- TNT_SYNC_END -->",
      "",
    ].join("\n");

    const res = PipelineCore.migrateMarkdownFrontmatterKeys(rawDoc, {
      keys: { readingTier: "tier", cluster: "theme_group", auditStatus: "audit_status" },
    });
    assert.equal(res.changed, true);
    assert.equal(res.renames.length, 3);
    assert.ok(res.markdown.includes('tier: "1_Full_Read"'));
    assert.ok(res.markdown.includes('theme_group: "Cluster A"'));
    assert.ok(res.markdown.includes("audit_status: pass"));
    assert.ok(res.markdown.includes("`tpt_reading_tier: untouched`"));
    assert.ok(res.markdown.includes("tct_cluster: inside sync zone untouched"));

    const canvasDoc = "---\nexcalidraw-plugin: parsed\ntpt_visual_book: true\n---\n# Visual Book\n";
    const canvasRes = PipelineCore.migrateMarkdownFrontmatterKeys(canvasDoc);
    assert.equal(canvasRes.changed, false);
    assert.equal(canvasRes.markdown, canvasDoc);
  });

  it("exposes all 16 STUDIO_GUIDE_CATALOG keys via lazy getters and returns null for unknown guide IDs", () => {
    const keys = Object.keys(PipelineCore.STUDIO_GUIDE_CATALOG);
    assert.equal(keys.length, 16);
    assert.equal(PipelineCore.getStudioGuideSpec("unknown-guide-xyz"), null);
    for (const k of keys) {
      const spec = PipelineCore.getStudioGuideSpec(k);
      assert.ok(spec && Array.isArray(spec.tabs) && spec.tabs.length >= 1, `Valid guide spec for ${k}`);
    }
    const smSpec = PipelineCore.getStudioGuideSpec("synthesis-matrix");
    assert.equal(smSpec.tabs.length, 4);
    const qsSpec = PipelineCore.getStudioGuideSpec("qualitative-studio");
    assert.equal(qsSpec.tabs.length, 8);
    assert.deepEqual(
      qsSpec.tabs.map((t) => t.id),
      ["codebook", "register-code", "refactor", "memos", "media", "analytics", "triangulation", "refiqda"]
    );
    const elSpec = PipelineCore.getStudioGuideSpec("evidence-loom");
    assert.equal(elSpec.tabs.length, 6);
    for (const alias of ["outline", "meters", "compiler", "gate", "rebuttal", "syntax"]) {
      assert.ok(
        elSpec.tabs.some((t) => t.id === alias || (Array.isArray(t.aliases) && t.aliases.includes(alias))),
        `Evidence Loom guide resolves tab alias ${alias}`
      );
    }
  });

  it("persists Bento-logo sidebar rollup state in aporia-ui-prefs.json and renders bespoke 76x46 YAML Schema Bento SVG", async () => {
    const origLoad = Module._load;
    const uiPath = require.resolve("../src/ui/pipeline-guide-ui.js");
    delete require.cache[uiPath];
    Module._load = function (req, parent, isMain) {
      if (req === "obsidian") {
        return {
          Modal: class { constructor(app) { this.app = app; } open() {} close() {} },
          Notice: class {},
          Menu: class {},
          setIcon() {},
        };
      }
      return origLoad.apply(this, [req, parent, isMain]);
    };
    try {
      const PipeUi = require("../src/ui/pipeline-guide-ui.js");
      const svgDark = PipeUi.renderYamlSchemaBentoSVG("dark");
      const svgLight = PipeUi.renderYamlSchemaBentoSVG("light");
      assert.ok(svgDark.includes('viewBox="0 0 76 46"') && svgLight.includes('viewBox="0 0 76 46"'));
      assert.notEqual(svgDark, svgLight);

      let writtenJson = null;
      const mockApp = {
        vault: {
          configDir: ".obsidian",
          adapter: {
            exists: async () => Boolean(writtenJson),
            read: async () => writtenJson || "{}",
            write: async (_p, txt) => { writtenJson = txt; },
          },
        },
        workspace: { on: () => ({}), offref() {} },
        plugins: { plugins: {} },
      };
      assert.equal(PipeUi.isSidebarRollupCollapsed(mockApp, "atelier-organon-view"), false);
      await PipeUi.setSidebarRollupCollapsed(mockApp, "atelier-organon-view", true);
      assert.equal(PipeUi.isSidebarRollupCollapsed(mockApp, "atelier-organon-view"), true);
      const parsed = JSON.parse(writtenJson);
      assert.equal(parsed.schema, "aa-ui-prefs-v1");
      assert.equal(parsed.collapsedSidebars["atelier-organon-view"], true);
      await PipeUi.setSidebarRollupCollapsed(mockApp, "atelier-organon-view", false);
      assert.equal(PipeUi.isSidebarRollupCollapsed(mockApp, "atelier-organon-view"), false);

      // Verify Zotero-style sidebar stacking & tab-merging without displacing active Aporia sibling cards
      const makeLeaf = (vt) => {
        const l = {
          type: "leaf",
          parent: null,
          state: { type: vt },
          view: { getViewType: () => vt, containerEl: null },
          getRoot: () => mockRightSplit,
          detach() {
            if (this.parent && typeof this.parent.removeChild === "function") {
              this.parent.removeChild(this);
            }
          },
        };
        return l;
      };
      const makeTabs = (children) => {
        const g = {
          type: "tabs",
          currentTab: 0,
          children: [],
          selectTab(leaf) {
            const idx = this.children.indexOf(leaf);
            if (idx >= 0) this.currentTab = idx;
          },
          insertChild(idx, leaf) {
            const at = idx < 0 || idx > this.children.length ? this.children.length : idx;
            this.children.splice(at, 0, leaf);
            leaf.parent = this;
          },
          removeChild(leaf) {
            const idx = this.children.indexOf(leaf);
            if (idx >= 0) this.children.splice(idx, 1);
            leaf.parent = null;
            if (this.children.length === 0) {
              const sIdx = mockRightSplit.children.indexOf(this);
              if (sIdx >= 0) mockRightSplit.children.splice(sIdx, 1);
            }
          },
        };
        for (const c of children || []) g.insertChild(g.children.length, c);
        return g;
      };
      const radarLeaf = makeLeaf("taxonomy-research-radar");
      const provLeaf = makeLeaf("citation-provenance-audit");
      const backlinksLeaf = makeLeaf("backlink");
      const tabs0 = makeTabs([backlinksLeaf, provLeaf, radarLeaf]);
      tabs0.selectTab(radarLeaf);
      const mockRightSplit = {
        type: "split",
        collapsed: false,
        children: [tabs0],
        expand() { this.collapsed = false; },
      };
      mockApp.workspace.rightSplit = mockRightSplit;
      mockApp.workspace.getRightLeaf = (split) => {
        if (split) {
          const ph = makeLeaf("empty");
          const nt = makeTabs([ph]);
          mockRightSplit.children.push(nt);
          return ph;
        }
        const ph = makeLeaf("empty");
        tabs0.insertChild(tabs0.children.length, ph);
        return ph;
      };
      mockApp.workspace.revealLeaf = (leaf) => {
        if (leaf && leaf.parent) leaf.parent.selectTab(leaf);
      };

      const pre = PipeUi.captureSidebarStackPreState(mockApp);
      assert.equal(pre.visibleAporiaLeaves.length, 1);
      assert.equal(pre.visibleAporiaLeaves[0], radarLeaf);
      // Simulate opening Citation Provenance (which initially selects provLeaf in tabs0)
      mockApp.workspace.revealLeaf(provLeaf);
      PipeUi.finalizeOpenedSidebarLeaf(mockApp, provLeaf, pre);
      // Research Radar must stay active in tabs0 while Citation Provenance stacks cleanly into tabs1!
      assert.equal(mockRightSplit.children.length, 2);
      assert.equal(tabs0.children[tabs0.currentTab], radarLeaf);
      assert.equal(mockRightSplit.children[1].children[0], provLeaf);
      assert.equal(PipeUi.describeSidebarLeafStackState(mockApp, provLeaf).isSoloStacked, true);

      // Merging Citation Provenance back into tabs collapses mockRightSplit back to 1 tab group
      PipeUi.mergeSidebarLeafIntoTabGroup(mockApp, provLeaf);
      assert.equal(mockRightSplit.children.length, 1);
      assert.equal(PipeUi.describeSidebarLeafStackState(mockApp, provLeaf).isSoloStacked, false);
    } finally {
      Module._load = origLoad;
    }
  });
});
