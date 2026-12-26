"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const TriageCore = require("../src/core/triage-core.js");
const CC = require("../src/core/command-center-core.js");

describe("Wave 2 Step 08 Regressions — Taxonomy Triage & Command Center", () => {
  it("B2-W2-FA-52 & FA-40: runDeterministicOfflineTriage handles null taxonomy, CJK, blockquoted MD, maxPerPage, and sortIndexFor clamps", () => {
    const resNull = TriageCore.runDeterministicOfflineTriage(
      [{ pageIndex: 0, label: "1", text: "Our methodology uses qualitative interviews to examine digital authenticity findings." }],
      null
    );
    assert.ok(resNull && Array.isArray(resNull.highlights));

    const blockquotedMd =
      "> This qualitative methodology employs semi-structured interviews and reflexive thematic analysis\n" +
      "> across thirty contemporary gallery curators evaluating digital art provenance.\n\n" +
      "> Findings demonstrate that institutional verification signals shape perceived authenticity\n" +
      "> even when blockchain metadata provides immutable provenance records.\n";
    const resMd = TriageCore.runDeterministicOfflineTriage(blockquotedMd, TriageCore.resolveTaxonomy({}), {
      maxPerPage: 2,
    });
    assert.ok(resMd.highlights.length >= 1, "blockquoted hard-wrapped Markdown must produce verified highlights");
    assert.ok(resMd.highlights.length <= 2, "must respect maxPerPage cap");

    const cjkRes = TriageCore.runDeterministicOfflineTriage(
      [{ pageIndex: 0, label: "1", text: "本研究ではデジタルアートの真正性と来歴評価について質的インタビュー手法を用いて検証した。結果として制度的認証の重要性が明らかになった。" }],
      TriageCore.resolveTaxonomy({}),
      { activeProfiles: [{ name: "真正性", objective: "デジタルアートの真正性と来歴評価の手法" }] }
    );
    assert.ok(cjkRes.highlights.length >= 1, "CJK prose must produce offline highlights");

    const clampedDefault = TriageCore.sortIndexFor(9999999, 9999999, 9999999);
    assert.match(clampedDefault, /^\d{5}\|\d{6}\|\d{5}$/);
    assert.equal(clampedDefault, "99999|999999|00792");
    const clampedTall = TriageCore.sortIndexFor(9999999, 9999999, [[0, 0, 10, 0]], [0, 0, 612, 9999999]);
    assert.equal(clampedTall, "99999|999999|99999");
  });

  it("B2-W2-FA-53: multimodal VTT space-only blank lines and HTML5 multi-<article> selection", () => {
    const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nFirst cue.\n   \n00:00:05.000 --> 00:00:08.000\nSecond cue.\n";
    const parsedVtt = TriageCore.extractPagesFromTranscript(vtt, { title: "Demo" });
    assert.equal(parsedVtt.cueCount, 2, "space-only blank line must separate VTT cues");

    const html = `<html><body><header>Site Nav</header><article><p>Sidebar link only.</p></article><article><header><h1>Real Paper Title</h1></header><p>${"Substantive empirical methodology and findings prose. ".repeat(20)}</p></article></body></html>`;
    const parsedHtml = TriageCore.extractPagesFromHtmlSnapshot(html, { title: "Paper" });
    const joinedText = parsedHtml.pages.map((p) => TriageCore.pageDisplayText(p)).join(" ");
    const joinedLabels = parsedHtml.pages.map((p) => p.label).join(" ");
    assert.ok(
      joinedLabels.includes("Real Paper Title") || joinedText.includes("Real Paper Title"),
      "must preserve <article><header><h1>"
    );
    assert.ok(joinedText.includes("Substantive empirical methodology"), "must select longest <article>");
  });

  it("B2-W2-FA-50, FA-51, FA-78, FA-79: .qdc multi-word round-trip, 2-pass diff (no GUID steal), CJK NotebookLM word count & unique SVG IDs", () => {
    const mdIdx = CC.synthesizeQualitativeCodebookMarkdownIndex(
      [{ guid: "g1", path: "NVivo Multi Word", color: "#38bdf8", description: "Desc" }],
      { dateISO: "2026-12-24" }
    );
    const parsedIdx = CC.parseQualitativeCodebookMarkdown(mdIdx);
    assert.equal(parsedIdx.codes.length, 1);
    assert.equal(parsedIdx.codes[0].path, "NVivo Multi Word");

    const diff = CC.diffInductiveQualitativeCodes(
      [{ guid: "G1", path: "Alpha", color: "#111111" }],
      [
        { guid: "G3", path: "Alpha", color: "#222222" },
        { guid: "G1", path: "AlphaRenamed", color: "#111111" },
      ]
    );
    assert.ok(
      (diff.items || []).some((c) => c.guid === "G3" && c.status === "added"),
      "G3 must be added, not steal G1"
    );
    assert.ok(
      (diff.items || []).some((c) => c.guid === "G1" && c.status === "renamed"),
      "G1 must be detected as renamed"
    );

    const emptyFull = CC.compileNotebookLMStudioPacket([], TriageCore.resolveTaxonomy({}), {
      scopeName: "Test Scope",
      mode: "full",
    });
    assert.equal(emptyFull.markdown.includes("Delta Packet"), false, "full mode empty packet must not say Delta Packet");

    const svgA = CC.renderResearchRadarLogoBentoSVG("dark");
    const svgB = CC.renderResearchRadarLogoBentoSVG("dark");
    assert.notEqual(svgA, svgB, "radar bento SVGs must use monotonic unique <defs> IDs");
  });

  it("B2-W2-XP-02, XP-03, FA-04, FA-05, FA-06, FA-84: source contract verification in main.js & command-center-view.js", () => {
    const mainSrc = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
    const ccSrc = fs.readFileSync(path.join(__dirname, "../src/command-center-view.js"), "utf8");

    assert.equal(mainSrc.includes('callLocalWriteBridge("/taxonomy-triage/sync-bridge"'), false, "zero 2-arg callLocalWriteBridge calls");
    assert.equal(mainSrc.includes("addTags:"), false, "zero wrong patchZoteroItemTags addTags keys");
    assert.equal(mainSrc.includes("appendTptModalAporiaMark"), false, "dead helper removed");
    assert.ok(mainSrc.includes("annotationText:"), "SyncWriteEndpoint annotationText contract present");
    assert.ok(mainSrc.includes('action: "upsert-note"'), "post-triage Zotero summary upsert-note wired");
    assert.ok(mainSrc.includes("loadDirectIrbStoreFailClosed"), "direct fail-closed disk IRB loader present");
    assert.ok(mainSrc.includes("IRB Shield blocked external Vision OCR"), "Vision OCR image IRB block present");

    assert.equal(ccSrc.includes("hostDoc === document"), false, "mountModalInHostDoc must not bail when hostDoc === document");
    assert.equal(ccSrc.includes("🩺"), false, "zero raw stethoscope emoji in command-center-view.js");
  });
});
