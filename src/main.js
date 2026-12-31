/* Taxonomy Triage for Obsidian (MIT)
 *
 * Optional AI first pass that proposes taxonomy-colored highlights for PDFs,
 * keeps only quotes verified verbatim against the PDF text layer, builds
 * colored visual summary callout cards, and generates native Excalidraw
 * Visual Books (.excalidraw.md). Pure Web + Obsidian APIs (Desktop & Mobile).
 */
/* global TriageCore, VisualBookCore, CommandCenterCore, AporiaIrbShieldCore, AporiaPipelineGuideCore, AporiaPipelineGuideUI, createCommandCenterViewClass, createResearchRadarViewClass */
"use strict";

const IrbShieldCore =
  (typeof AporiaIrbShieldCore !== "undefined" && AporiaIrbShieldCore) ||
  (typeof globalThis !== "undefined" && globalThis.AporiaIrbShieldCore) ||
  null;

function isTopmostPopoutModal(modal, hostDoc) {
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.isTopmostModalInDoc === "function") {
    return AporiaPipelineGuideUI.isTopmostModalInDoc(modal && (modal.containerEl || modal.modalEl));
  }
  const el = modal && (modal.containerEl || modal.modalEl);
  const doc = (el && el.ownerDocument) || hostDoc || (typeof document !== "undefined" ? document : null);
  if (!doc || typeof doc.querySelectorAll !== "function") return true;
  const all = doc.querySelectorAll(".modal-container");
  if (!all || !all.length) return true;
  return all[all.length - 1] === el;
}

async function copyTextInHost(anchorEl, text) {
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.copyTextInHostWindow === "function") {
    return await AporiaPipelineGuideUI.copyTextInHostWindow(anchorEl, text);
  }
  const str = String(text == null ? "" : text);
  const doc =
    anchorEl && anchorEl.nodeType === 9
      ? anchorEl
      : (anchorEl && anchorEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
  const win = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);
  try {
    if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.writeText === "function") {
      await win.navigator.clipboard.writeText(str);
      return true;
    }
  } catch (_) {}
  return false;
}

const {
  Plugin,
  ItemView = class {},
  Notice,
  Modal,
  Menu = null,
  Scope = null,
  PluginSettingTab,
  Setting,
  FuzzySuggestModal,
  TFile,
  TFolder,
  MarkdownView,
  Platform = null,
  setIcon = null,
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
  exportDefenseQAFsrs: true,
  exportDefenseQAAnkiApkg: true,
  fsrsDesiredRetention: 0.9,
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
  maxCorpusScanPapers: 2000, // 0 = unlimited
  maxRunLedgerEntries: 5000, // 0 = unlimited (stored in run-ledger-index.json sidecar)
  runLedger: {},
  // Sprint 3: Full-Modality Triage, Scanned-PDF Fallback, Cross-Lingual & Full-Text NotebookLM
  scannedPdfFallback: "skip", // "skip" | "vision" | "ocrmypdf"
  ocrMyPdfPath: "ocrmypdf",
  ocrLanguage: "eng",
  outputLanguage: "match-source",
  crossLingualGloss: true,
  notebooklmDefaultDepth: "highlights", // "highlights" | "fulltext"
  notebooklmMaxWordsPerBundle: 350000,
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

function stripTptLeadingEmoji(raw) {
  return String(raw || "")
    .replace(/^[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D]+\s*/u, "")
    .trim();
}

function appendTptSafeSvg(host, svgMarkup) {
  if (!host || !svgMarkup || typeof DOMParser !== "function") return;
  try {
    const parsed = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
    const svgRoot = parsed && parsed.documentElement;
    if (svgRoot && svgRoot.nodeName && svgRoot.nodeName.toLowerCase() === "svg") {
      const doc = host.ownerDocument || (typeof document !== "undefined" ? document : null);
      if (doc && typeof doc.importNode === "function") {
        host.appendChild(doc.importNode(svgRoot, true));
      }
    }
  } catch (_) {}
}

function isTptNearWhiteHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return false;
  const raw = m[1];
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) >= 232;
}

function openTptModalInHost(modal, sourceEl = null) {
  if (
    modal &&
    typeof AporiaPipelineGuideUI !== "undefined" &&
    typeof AporiaPipelineGuideUI.openModalInHostDoc === "function"
  ) {
    return AporiaPipelineGuideUI.openModalInHostDoc(modal, sourceEl || null);
  }
  modal?.open?.();
  return modal;
}

function buildTptLayoutSchematicSVG(layoutKey, ownerDoc = null) {
  const NS = "http://www.w3.org/2000/svg";
  const targetDoc = ownerDoc || (typeof document !== "undefined" ? document : null);
  const isLight = Boolean(targetDoc && targetDoc.body && targetDoc.body.classList && targetDoc.body.classList.contains("theme-light"));
  const hdrFill = isLight ? "#dbeafe" : "#263449";
  const hdrStroke = isLight ? "#0284c7" : "#60a5fa";
  const hdrBar = isLight ? "#0369a1" : "#93c5fd";
  const cardFill = isLight ? "#ffffff" : "#1e2634";
  const titleBar = isLight ? "#334155" : "#cbd5e1";
  const subBar = isLight ? "#64748b" : "#94a3b8";
  const footFill = isLight ? "#fef3c7" : "#2f2a15";
  const footStroke = isLight ? "#d97706" : "#eab308";
  const hubFill = isLight ? "#e0f2fe" : "#1e3a5f";
  const hubStroke = isLight ? "#0284c7" : "#38bdf8";
  const hubText = isLight ? "#0c4a6e" : "#e0f2fe";
  const slideFrame = isLight ? "#f8fafc" : "#131b26";
  const mk = (tag, attrs = {}) => {
    const n = targetDoc.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const svg = mk("svg", { viewBox: "0 0 150 84", class: "tpt-layout-svg" });
  if (layoutKey === "bento") {
    svg.appendChild(mk("rect", { x: 6, y: 5, width: 138, height: 13, rx: 3, fill: hdrFill, stroke: hdrStroke, "stroke-width": 1 }));
    svg.appendChild(mk("rect", { x: 12, y: 9, width: 68, height: 4, rx: 2, fill: hdrBar }));
    const cells = [
      [6, 22, 43, 21, "#EAB308"], [53, 22, 43, 21, "#F19837"], [100, 22, 44, 21, "#5FB236"],
      [6, 47, 43, 19, "#2EA8E5"], [53, 47, 43, 19, "#A28AE5"], [100, 47, 44, 19, "#E56EEE"],
    ];
    for (const [x, y, w, h, c] of cells) {
      svg.appendChild(mk("rect", { x, y, width: w, height: h, rx: 3, fill: cardFill, stroke: c, "stroke-width": 1.15 }));
      svg.appendChild(mk("circle", { cx: x + 6, cy: y + 6, r: 2.3, fill: c }));
      svg.appendChild(mk("rect", { x: x + 11, y: y + 4.5, width: w - 16, height: 3, rx: 1.5, fill: titleBar, opacity: 0.78 }));
      svg.appendChild(mk("rect", { x: x + 5, y: y + 11, width: w - 12, height: 2.2, rx: 1, fill: subBar, opacity: 0.55 }));
    }
    svg.appendChild(mk("rect", { x: 6, y: 70, width: 138, height: 9, rx: 2.5, fill: footFill, stroke: footStroke, "stroke-width": 1 }));
  } else if (layoutKey === "radial") {
    const cx = 75;
    const cy = 42;
    const nodes = [
      [24, 15, "#EAB308"], [75, 11, "#F19837"], [126, 15, "#5FB236"],
      [24, 69, "#2EA8E5"], [75, 73, "#A28AE5"], [126, 69, "#E56EEE"],
    ];
    for (const [nx, ny, c] of nodes) {
      svg.appendChild(mk("line", { x1: cx, y1: cy, x2: nx, y2: ny, stroke: c, "stroke-width": 1.25, opacity: 0.72 }));
    }
    for (const [nx, ny, c] of nodes) {
      svg.appendChild(mk("rect", { x: nx - 18, y: ny - 8, width: 36, height: 16, rx: 3.5, fill: cardFill, stroke: c, "stroke-width": 1.2 }));
      svg.appendChild(mk("circle", { cx: nx - 12, cy: ny, r: 2.2, fill: c }));
      svg.appendChild(mk("rect", { x: nx - 7, y: ny - 1.5, width: 20, height: 3, rx: 1.2, fill: titleBar, opacity: 0.78 }));
    }
    svg.appendChild(mk("rect", { x: cx - 22, y: cy - 11, width: 44, height: 22, rx: 6, fill: hubFill, stroke: hubStroke, "stroke-width": 1.6 }));
    svg.appendChild(mk("rect", { x: cx - 14, y: cy - 2, width: 28, height: 4, rx: 2, fill: hubText }));
  } else if (layoutKey === "slides") {
    svg.appendChild(mk("rect", { x: 8, y: 5, width: 134, height: 60, rx: 4, fill: slideFrame, stroke: hubStroke, "stroke-width": 1.3 }));
    svg.appendChild(mk("rect", { x: 8, y: 5, width: 134, height: 4, rx: 1, fill: hubStroke }));
    svg.appendChild(mk("rect", { x: 14, y: 13, width: 58, height: 4, rx: 1.5, fill: titleBar }));
    svg.appendChild(mk("rect", { x: 118, y: 12, width: 18, height: 6, rx: 3, fill: hubFill, stroke: hubStroke, "stroke-width": 0.8 }));
    svg.appendChild(mk("rect", { x: 14, y: 22, width: 58, height: 35, rx: 3, fill: cardFill, stroke: "#5FB236", "stroke-width": 1.15 }));
    svg.appendChild(mk("circle", { cx: 20, cy: 28, r: 2.3, fill: "#5FB236" }));
    svg.appendChild(mk("rect", { x: 25, y: 26.5, width: 38, height: 3, rx: 1.2, fill: titleBar, opacity: 0.82 }));
    svg.appendChild(mk("rect", { x: 18, y: 35, width: 48, height: 2.4, rx: 1, fill: subBar, opacity: 0.6 }));
    svg.appendChild(mk("rect", { x: 18, y: 42, width: 42, height: 2.4, rx: 1, fill: subBar, opacity: 0.5 }));
    svg.appendChild(mk("rect", { x: 78, y: 22, width: 58, height: 35, rx: 3, fill: cardFill, stroke: "#E56EEE", "stroke-width": 1.15 }));
    svg.appendChild(mk("circle", { cx: 84, cy: 28, r: 2.3, fill: "#E56EEE" }));
    svg.appendChild(mk("rect", { x: 89, y: 26.5, width: 38, height: 3, rx: 1.2, fill: titleBar, opacity: 0.82 }));
    svg.appendChild(mk("rect", { x: 82, y: 35, width: 48, height: 2.4, rx: 1, fill: subBar, opacity: 0.6 }));
    svg.appendChild(mk("rect", { x: 82, y: 42, width: 40, height: 2.4, rx: 1, fill: subBar, opacity: 0.5 }));
    const dotColors = [hubStroke, "#9933FF", "#5FB236", "#E56EEE", "#0D9488"];
    for (let i = 0; i < 5; i++) {
      svg.appendChild(mk("rect", { x: 18 + i * 24, y: 70, width: 18, height: 9, rx: 2, fill: i === 0 ? hubFill : cardFill, stroke: dotColors[i], "stroke-width": 1 }));
    }
  } else {
    svg.appendChild(mk("rect", { x: 6, y: 5, width: 138, height: 11, rx: 3, fill: hdrFill, stroke: hdrStroke, "stroke-width": 1 }));
    const cols = [[6, "#64748B"], [42, "#2EA8E5"], [78, "#5FB236"], [114, "#E56EEE"]];
    for (let i = 0; i < cols.length; i++) {
      const [x, c] = cols[i];
      svg.appendChild(mk("rect", { x, y: 22, width: 30, height: 41, rx: 3, fill: cardFill, stroke: c, "stroke-width": 1.2 }));
      svg.appendChild(mk("circle", { cx: x + 6, cy: 28, r: 2.3, fill: c }));
      svg.appendChild(mk("rect", { x: x + 10, y: 26.5, width: 16, height: 3, rx: 1, fill: titleBar, opacity: 0.78 }));
      svg.appendChild(mk("rect", { x: x + 4, y: 35, width: 22, height: 2.4, rx: 1, fill: subBar, opacity: 0.58 }));
      svg.appendChild(mk("rect", { x: x + 4, y: 42, width: 19, height: 2.4, rx: 1, fill: subBar, opacity: 0.5 }));
      if (i < cols.length - 1) {
        const ax = x + 31;
        svg.appendChild(mk("line", { x1: ax, y1: 42, x2: ax + 9, y2: 42, stroke: hubStroke, "stroke-width": 1.4 }));
        svg.appendChild(mk("polygon", { points: `${ax + 10},42 ${ax + 6},39.5 ${ax + 6},44.5`, fill: hubStroke }));
      }
    }
    svg.appendChild(mk("rect", { x: 6, y: 68, width: 138, height: 11, rx: 2.5, fill: footFill, stroke: footStroke, "stroke-width": 1 }));
  }
  return svg;
}

function renderTptBentoLogoSVG(theme = "dark") {
  const isLight = theme === "light";
  const bg = isLight ? "#f8fafc" : "#0b101b";
  const cell = isLight ? "#ffffff" : "#111827";
  const stroke = isLight ? "#cbd5e1" : "#24324a";
  const muted = isLight ? "#64748b" : "#94a3b8";
  const acc = isLight ? "#0284c7" : "#38bdf8";
  const amber = isLight ? "#d97706" : "#fbbf24";
  const pink = isLight ? "#db2777" : "#ec4899";
  const ok = isLight ? "#059669" : "#34d399";
  const gradId = `tpt-dlg-logo-${theme}`;
  const hubTop = isLight ? "#0ea5e9" : "#38bdf8";
  const hubBottom = isLight ? "#075985" : "#0369a1";
  return [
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
}

function renderTptAporiaEmblemSVG(theme = "dark", size = 15) {
  const isLight = theme === "light";
  const ring = isLight ? "#4F46E5" : "#6366F1";
  const spark = isLight ? "#7C3AED" : "#A78BFA";
  const apex = isLight ? "#6D28D9" : "#8B5CF6";
  const bar = isLight ? "#5B21B6" : "#7C3AED";
  const nodeStroke = isLight ? "#DDD6FE" : "#C4B5FD";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="${size}" height="${size}" role="img" aria-label="Aporia Atelier">`,
    `<path d="M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2" fill="none" stroke="${ring}" stroke-width="1.75" stroke-linecap="round"/>`,
    `<circle cx="22.3" cy="5.7" r="1.5" fill="${spark}"/>`,
    `<path d="M 8.6 20.4 L 14 7.0 L 19.4 20.4" fill="none" stroke="${apex}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<line x1="10.6" y1="15.8" x2="17.4" y2="15.8" stroke="${bar}" stroke-width="1.45" stroke-linecap="round"/>`,
    `<circle cx="14" cy="15.8" r="1.75" fill="${bar}" stroke="${nodeStroke}" stroke-width="0.9"/>`,
    `</svg>`,
  ].join("");
}

function hasTptRealDomClassList(hostEl) {
  const doc = (hostEl && hostEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
  if (!doc || typeof doc.createElement !== "function") return false;
  try {
    return Boolean(doc.createElement("span").classList);
  } catch (_) {
    return false;
  }
}

function mountTptAvionicsSelect(parentEl, opts = {}) {
  if (
    typeof AporiaPipelineGuideUI !== "undefined" &&
    typeof AporiaPipelineGuideUI.createAvionicsSelect === "function" &&
    hasTptRealDomClassList(parentEl)
  ) {
    return AporiaPipelineGuideUI.createAvionicsSelect(parentEl, opts);
  }
  const o = opts && typeof opts === "object" ? opts : {};
  const normalizeList = (raw) =>
    (Array.isArray(raw) ? raw : []).map((it) =>
      Array.isArray(it)
        ? { value: String(it[0] ?? ""), label: String(it[1] ?? it[0] ?? ""), disabled: false }
        : {
            value: String(it?.value ?? ""),
            label: String(it?.label ?? it?.text ?? it?.value ?? ""),
            disabled: Boolean(it?.disabled),
          }
    );
  let options = normalizeList(o.options);
  let curVal = o.value != null ? String(o.value) : options[0] ? options[0].value : "";
  const extraHandlers = typeof o.onChange === "function" ? [o.onChange] : [];
  const cls = ["aa-avio-select-btn", o.cls || ""].filter(Boolean).join(" ");
  const btn =
    parentEl && typeof parentEl.createEl === "function"
      ? parentEl.createEl("button", { type: "button", cls })
      : parentEl.ownerDocument.createElement("button");
  if (!btn.type) btn.type = "button";
  const syncLabel = () => {
    const hit = options.find((x) => x.value === curVal) || (o.allowUnlistedValue ? null : options[0]) || null;
    const txt = hit ? hit.label : curVal || o.placeholder || "Select…";
    if (typeof btn.setText === "function") btn.setText(txt);
    else btn.textContent = txt;
  };
  syncLabel();
  Object.defineProperty(btn, "value", {
    configurable: true,
    enumerable: true,
    get: () => curVal,
    set: (v) => {
      curVal = String(v == null ? "" : v);
      syncLabel();
    },
  });
  Object.defineProperty(btn, "options", {
    configurable: true,
    enumerable: true,
    get: () => options.map((opt) => ({ value: opt.value, label: opt.label, text: opt.label })),
  });
  btn.selectEl = btn;
  btn.setAvionicsOptions = (nextOpts, nextVal) => {
    options = normalizeList(nextOpts);
    if (nextVal !== undefined && nextVal !== null) curVal = String(nextVal);
    else if (options.length && !options.some((x) => x.value === curVal) && !o.allowUnlistedValue) {
      curVal = options[0].value;
    }
    syncLabel();
    return btn;
  };
  btn.addOption = (val, lbl, ext) => {
    const vStr = String(val == null ? "" : val);
    const entry = { value: vStr, label: String(lbl == null ? vStr : lbl), disabled: Boolean(ext && ext.disabled) };
    const idx = options.findIndex((x) => x.value === vStr);
    if (idx >= 0) options[idx] = entry;
    else options.push(entry);
    if (!curVal && options.length === 1) curVal = vStr;
    syncLabel();
    return btn;
  };
  btn.setValue = (v) => {
    btn.value = v;
    return btn;
  };
  btn.getValue = () => curVal;
  btn.onChange = (fn) => {
    if (typeof fn === "function") extraHandlers.push(fn);
    return btn;
  };
  btn.setDisabled = (d) => {
    btn.disabled = Boolean(d);
    return btn;
  };
  return btn;
}

function replaceTptSettingDropdown(setting, builderOrOpts, extraOpts = {}) {
  if (!setting) return setting;
  const host = setting.controlEl || setting.settingEl || setting;
  if (
    typeof AporiaPipelineGuideUI !== "undefined" &&
    typeof AporiaPipelineGuideUI.replaceSettingDropdownWithAvionicsSelect === "function" &&
    hasTptRealDomClassList(host)
  ) {
    return AporiaPipelineGuideUI.replaceSettingDropdownWithAvionicsSelect(setting, builderOrOpts, extraOpts);
  }
  if (typeof builderOrOpts === "function") {
    const btn = mountTptAvionicsSelect(host, Object.assign({ cls: "aa-setting-avio-sel", options: [] }, extraOpts));
    builderOrOpts(btn);
    return setting;
  }
  mountTptAvionicsSelect(host, Object.assign({ cls: "aa-setting-avio-sel" }, extraOpts, builderOrOpts || {}));
  return setting;
}

function mountTptAvionicsRocker(parentEl, opts = {}) {
  if (
    typeof AporiaPipelineGuideUI !== "undefined" &&
    typeof AporiaPipelineGuideUI.createAvionicsRockerSwitch === "function" &&
    hasTptRealDomClassList(parentEl)
  ) {
    const rocker = AporiaPipelineGuideUI.createAvionicsRockerSwitch(parentEl, opts);
    const lblSpan = typeof rocker.querySelector === "function" ? rocker.querySelector(".aa-rocker-lbl") : null;
    if (lblSpan && typeof lblSpan.setText !== "function") {
      lblSpan.setText = (t) => {
        lblSpan.textContent = String(t == null ? "" : t);
      };
    }
    rocker.labelEl = lblSpan;
    return rocker;
  }
  const o = opts && typeof opts === "object" ? opts : {};
  let isOn = Boolean(o.value !== undefined ? o.value : o.checked);
  const cls = ["aa-rocker-switch", isOn ? "is-on" : "", o.compact ? "is-compact" : "", o.cls || ""]
    .filter(Boolean)
    .join(" ");
  const btn =
    parentEl && typeof parentEl.createEl === "function"
      ? parentEl.createEl("button", { type: "button", cls })
      : parentEl.ownerDocument.createElement("button");
  if (!btn.type) btn.type = "button";
  if (o.disabled) btn.disabled = true;
  if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", isOn ? "true" : "false");
  const lblEl =
    typeof btn.createSpan === "function"
      ? btn.createSpan({ cls: "aa-rocker-lbl", text: String(o.label || "") })
      : null;
  btn.labelEl = lblEl;
  const syncUi = () => {
    if (typeof btn.toggleClass === "function") btn.toggleClass("is-on", isOn);
    if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", isOn ? "true" : "false");
  };
  btn.addEventListener("click", (ev) => {
    if (btn.disabled) return;
    if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
    isOn = !isOn;
    syncUi();
    if (typeof o.onChange === "function") o.onChange(isOn, ev);
  });
  Object.defineProperty(btn, "checked", {
    configurable: true,
    enumerable: true,
    get: () => isOn,
    set: (v) => {
      isOn = Boolean(v);
      syncUi();
    },
  });
  btn.setRockerState = (v) => {
    btn.checked = v;
    return btn;
  };
  return btn;
}

function renderTptModalHeader(modal, titleText, emblemLabel = "", opts = null) {
  const o = opts && typeof opts === "object" ? opts : {};
  const { contentEl } = modal;
  modal.modalEl?.addClass?.("tpt-branded-modal");
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.ensureAccessibleModalClose === "function") {
    AporiaPipelineGuideUI.ensureAccessibleModalClose(modal);
  }
  if (modal.titleEl && modal.titleEl.parentElement) {
    modal.titleEl.empty();
    modal.titleEl.style.display = "none";
  }
  const doc = (contentEl && contentEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
  const theme = doc && doc.body && doc.body.classList && doc.body.classList.contains("theme-light") ? "light" : "dark";
  const cleanTitle = stripTptLeadingEmoji(titleText);
  let head;
  let headingEl;
  let subrowEl = null;
  let rightWrap;
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.renderUnifiedHeader === "function") {
    const uhead = AporiaPipelineGuideUI.renderUnifiedHeader(contentEl, modal.app, {
      variant: "modal",
      inModal: true,
      extraClass: "tpt-aa-modal-head",
      rightClass: "tpt-cc-modal-head-right",
      tone: "triage",
      stageId: o.stageId || "l2",
      bentoSvg: renderTptBentoLogoSVG(theme),
      title: cleanTitle,
      titleTag: "h3",
      subtitle: o.subtitle || "",
    });
    head = uhead.rootEl;
    headingEl = uhead.titleEl;
    subrowEl = uhead.subrowEl || null;
    rightWrap = uhead.rightEl;
  } else {
    head = contentEl.createDiv({ cls: "tpt-aa-modal-head" });
    const logoHost = head.createDiv({ cls: "tpt-modal-bento-logo" });
    appendTptSafeSvg(logoHost, renderTptBentoLogoSVG(theme));
    headingEl = head.createEl("h3", { text: cleanTitle });
    subrowEl = head.createDiv({ cls: "aa-uhead-subrow" });
    rightWrap = head.createDiv({ cls: "tpt-cc-modal-head-right" });
  }
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
    AporiaPipelineGuideUI.appendBetaBadge(rightWrap, modal.app, {
      sourcePluginId: "taxonomy-pdf-triage",
      sourcePluginName: cleanTitle,
    });
  }
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendCaptureCartButton === "function") {
    AporiaPipelineGuideUI.appendCaptureCartButton(rightWrap, modal.app, {
      compact: true,
      sourcePluginId: "taxonomy-pdf-triage",
      sourcePluginName: cleanTitle,
    });
  }
  if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
    AporiaPipelineGuideUI.appendSuiteDoctorButton(rightWrap, modal.app, {
      compact: true,
      sourcePluginId: "taxonomy-pdf-triage",
      sourcePluginName: cleanTitle,
    });
  }
  let guideBtnEl = null;
  if (o.hideGuideBtn !== true) {
    const openGuideFn =
      typeof o.onOpenGuide === "function"
        ? o.onOpenGuide
        : () => {
            const pluginRef = modal.plugin || modal.app?.plugins?.plugins?.["taxonomy-pdf-triage"] || null;
            new QuickStartModal(modal.app, pluginRef, doc, o.guideTab || "engine").open();
          };
    guideBtnEl = rightWrap.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
    const gTip = o.guideTip || `Open ${cleanTitle} Visual Guide`;
    guideBtnEl.setAttribute("aria-label", gTip);
    setObsTip(guideBtnEl, gTip, "bottom");
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
      AporiaPipelineGuideUI.mountGuideQuestionIcon(guideBtnEl, 13);
    } else {
      guideBtnEl.textContent = "?";
    }
    guideBtnEl.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openGuideFn(ev);
    });
  }
  const seal = rightWrap.createEl("button", { type: "button", cls: "tpt-aa-corner-seal is-in-modal" });
  const tip = `Aporia Atelier · Scholarly Research Suite — ${emblemLabel || cleanTitle}`;
  const hasCc = Boolean(modal.app?.commands?.commands?.["taxonomy-pdf-triage:open-command-center"]);
  setObsTip(seal, hasCc ? `${tip} · Click to open Command Center` : tip, "top");
  appendTptSafeSvg(seal, renderTptAporiaEmblemSVG(theme, 24));
  seal.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!hasCc) return;
    try { modal.app.commands.executeCommandById("taxonomy-pdf-triage:open-command-center"); } catch (_) {}
  });
  return { head, headingEl, subrowEl, theme, rightWrap, guideBtnEl };
}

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
      hostDoc = null,
    } = {}
  ) {
    super(app);
    this.hostDoc = hostDoc;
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
    if (this.hostDoc && this.containerEl && this.hostDoc.body && this.containerEl.parentNode !== this.hostDoc.body) {
      this.hostDoc.body.appendChild(this.containerEl);
      const onEsc = (ev) => {
        if (ev.key === "Escape") {
          if (ev.defaultPrevented) return;
          if (!isTopmostPopoutModal(this, this.hostDoc)) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          this.close();
        }
      };
      this.hostDoc.addEventListener("keydown", onEsc, true);
      this._hostEscCleanup = () => {
        this.hostDoc.removeEventListener("keydown", onEsc, true);
        this._hostEscCleanup = null;
      };
    }
    this.modalEl?.addClass("tpt-source-picker-modal");

    const { subrowEl } = renderTptModalHeader(this, this.modalTitle, "Context Sources", {
      stageId: "l2",
      guideTip: "Open Research Objectives & Context Grounding Visual Guide",
      onOpenGuide: () => {
        const doc = (this.contentEl && this.contentEl.ownerDocument) || null;
        new ObjectivesGuideModal(this.app, doc).open();
      },
    });
    if (this.objectiveName && subrowEl) {
      subrowEl.createSpan({ cls: "tpt-picker-obj-badge", text: `Objective: ${this.objectiveName}` });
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
        const isTabActive = tab.id === this.activeFilter;
        const fb = fWrap.createEl("button", {
          type: "button",
          cls: `tpt-picker-filter-pill${isTabActive ? " is-active" : ""}`,
          text: tab.label,
        });
        fb.setAttribute("aria-pressed", isTabActive ? "true" : "false");
        if (tab.tip) setObsTip(fb, tab.tip);
        fb.addEventListener("click", () => {
          this.activeFilter = tab.id;
          for (const entry of this.filterBtnEls) {
            const on = entry.id === this.activeFilter;
            entry.el.toggleClass("is-active", on);
            entry.el.setAttribute("aria-pressed", on ? "true" : "false");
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

  onClose() {
    if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
    if (this.debounceId) {
      clearTimeout(this.debounceId);
      this.debounceId = null;
    }
    this.contentEl.empty();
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

function buildObjectivesStudioGuideSpec() {
  const baseSpec = TriageCore.RESEARCH_OBJECTIVES_VISUAL_SPEC || {};
  return {
    id: "taxonomy-triage",
    stageId: "l2",
    pluginId: "taxonomy-pdf-triage",
    zoteroPluginId: "zotero-taxonomy-triage@asstrole",
    pluginName: "Research Objectives Studio",
    title: baseSpec.title || "Research Objectives & Project Lenses — Visual Guide",
    subtitle:
      baseSpec.subtitle ||
      "Separate verbatim quote extraction from conceptual framework synthesis so even brand-new working constructs stay anchored to printed page numbers.",
    accentDark: "#fbbf24",
    accentLight: "#b45309",
    tabs: TriageCore.RESEARCH_OBJECTIVES_GUIDE_TABS || [],
    customTabSvg: (tab, theme) =>
      typeof TriageCore.renderObjectivesGuideTabSVG === "function"
        ? TriageCore.renderObjectivesGuideTabSVG(tab.id, theme)
        : TriageCore.renderObjectivesBridgeSVG(theme),
  };
}

function buildTriageStudioGuideSpec() {
  return {
    id: "taxonomy-triage",
    stageId: "l2",
    pluginId: "taxonomy-pdf-triage",
    zoteroPluginId: "zotero-taxonomy-triage@asstrole",
    pluginName: "Taxonomy Triage",
    title: "Taxonomy Triage — Complete 5-Tab Visual Studio Guide",
    subtitle:
      "Two-Pass Verbatim Engine, Stay-Open Queue & 1-Click Recipes, 9-Slot Palette × Research Objectives, Vector Visual Books, and Multimodal / $0 Offline / FSRS-4.5 Anki.",
    accentDark: "#38bdf8",
    accentLight: "#0284c7",
    tabs: TriageCore.TRIAGE_STUDIO_GUIDE_TABS || [],
    customTabSvg: (tab, theme) => TriageCore.renderTriageStudioGuideSVG(tab.id, theme),
  };
}

class ObjectivesGuideModal extends Modal {
  constructor(app, hostDoc = null, initialTab = "grounding") {
    super(app);
    this.hostDoc = hostDoc;
    this.initialTab = initialTab || "grounding";
  }
  open() {
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.openStudioGuideModal === "function" &&
      Array.isArray(TriageCore.RESEARCH_OBJECTIVES_GUIDE_TABS)
    ) {
      const baseSpec = TriageCore.RESEARCH_OBJECTIVES_VISUAL_SPEC || {};
      return AporiaPipelineGuideUI.openStudioGuideModal(this.app, buildObjectivesStudioGuideSpec(), {
        initialTab: this.initialTab,
        targetDoc: this.hostDoc,
        modalClass: "tpt-vguide-modal tpt-obj-vguide-modal",
        renderExtraTabContent: (body, curTab) => {
          if (curTab.id !== "example" || !baseSpec.workedExample) return;
          const ex = baseSpec.workedExample;
          const exCard = body.createDiv({ cls: "tpt-vguide-example-card" });
          const exHead = exCard.createDiv({ cls: "tpt-vguide-example-head" });
          const exLeft = exHead.createDiv({ cls: "tpt-vguide-example-title-row" });
          const sw = exLeft.createSpan({ cls: "tpt-swatch" });
          setCssVar(sw, "--tpt-swatch-color", ex.color || "#FFD400");
          exLeft.createSpan({ cls: "tpt-vguide-example-name", text: ex.name });
          exHead.createSpan({ cls: "tpt-vguide-example-pill", text: ex.kicker });
          exCard.createDiv({ cls: "tpt-vguide-example-obj", text: ex.objective });
          const srcRow = exCard.createDiv({ cls: "tpt-vguide-source-row" });
          srcRow.createSpan({ cls: "tpt-vguide-source-lbl", text: "Primed Context Sources:" });
          for (const s of ex.sources || []) {
            srcRow.createSpan({ cls: "tpt-vguide-source-chip", text: s });
          }
          const lensStack = exCard.createDiv({ cls: "tpt-vguide-lens-stack" });
          for (const l of ex.lenses || []) {
            const lRow = lensStack.createDiv({ cls: "tpt-vguide-lens-row" });
            lRow.createSpan({ cls: "tpt-vguide-lens-name", text: l.name });
            lRow.createSpan({ cls: "tpt-vguide-lens-def", text: l.definition });
          }
        },
      });
    }
    return super.open();
  }
  onOpen() {
    if (this.hostDoc && this.containerEl && this.hostDoc.body && this.containerEl.parentNode !== this.hostDoc.body) {
      this.hostDoc.body.appendChild(this.containerEl);
    }
    this.modalEl?.addClass?.("tpt-vguide-modal", "tpt-obj-vguide-modal");
    const { contentEl } = this;
    contentEl.empty();
    const spec = TriageCore.RESEARCH_OBJECTIVES_VISUAL_SPEC || TriageCore.RESEARCH_OBJECTIVES_GUIDE;
    const { theme } = renderTptModalHeader(this, spec.title, "Research Objectives Guide", {
      stageId: "l2",
      hideGuideBtn: true,
    });

    const body = contentEl.createDiv({ cls: "tpt-vguide-body" });
    if (spec.subtitle) {
      body.createDiv({ cls: "tpt-vguide-lead", text: spec.subtitle });
    }
    if (typeof TriageCore.renderObjectivesBridgeSVG === "function") {
      const svgWrap = body.createDiv({ cls: "tpt-vguide-svg-box" });
      appendTptSafeSvg(svgWrap, TriageCore.renderObjectivesBridgeSVG(theme));
    }
    if (Array.isArray(spec.cards) && spec.cards.length) {
      const grid = body.createDiv({ cls: "tpt-vguide-grid is-three" });
      for (const card of spec.cards) {
        const cEl = grid.createDiv({ cls: "tpt-vguide-card" });
        if (card.badge) cEl.createDiv({ cls: "tpt-vguide-kicker", text: card.badge });
        cEl.createEl("h4", { cls: "tpt-vguide-card-title", text: card.heading });
        const ul = cEl.createEl("ul", { cls: "tpt-vguide-list" });
        for (const b of card.bullets || []) {
          ul.createEl("li", { text: b });
        }
      }
    } else {
      for (const sec of spec.sections || []) {
        const box = body.createDiv({ cls: "tpt-guide-section" });
        box.createEl("h4", { text: sec.heading });
        box.createDiv({ cls: "tpt-guide-body", text: sec.body });
      }
    }

    if (spec.workedExample) {
      const ex = spec.workedExample;
      const exCard = body.createDiv({ cls: "tpt-vguide-example-card" });
      const exHead = exCard.createDiv({ cls: "tpt-vguide-example-head" });
      const exLeft = exHead.createDiv({ cls: "tpt-vguide-example-title-row" });
      const sw = exLeft.createSpan({ cls: "tpt-swatch" });
      setCssVar(sw, "--tpt-swatch-color", ex.color || "#FFD400");
      exLeft.createSpan({ cls: "tpt-vguide-example-name", text: ex.name });
      exHead.createSpan({ cls: "tpt-vguide-example-pill", text: ex.kicker });
      exCard.createDiv({ cls: "tpt-vguide-example-obj", text: ex.objective });

      const srcRow = exCard.createDiv({ cls: "tpt-vguide-source-row" });
      srcRow.createSpan({ cls: "tpt-vguide-source-lbl", text: "Primed Context Sources:" });
      for (const s of ex.sources || []) {
        srcRow.createSpan({ cls: "tpt-vguide-source-chip", text: s });
      }

      const lensStack = exCard.createDiv({ cls: "tpt-vguide-lens-stack" });
      for (const l of ex.lenses || []) {
        const lRow = lensStack.createDiv({ cls: "tpt-vguide-lens-row" });
        lRow.createSpan({ cls: "tpt-vguide-lens-name", text: l.name });
        lRow.createSpan({ cls: "tpt-vguide-lens-def", text: l.definition });
      }
    }

    const actions = contentEl.createDiv({ cls: "tpt-modal-actions tpt-vguide-footer" });
    actions.createEl("button", { text: "Got It", cls: "mod-cta" }).addEventListener("click", () => this.close());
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
    renderTptModalHeader(this, this.modalTitle, "Triage Progress");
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
    renderTptModalHeader(this, this.modalTitle, "Confirm Action");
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
    this.modalEl?.addClass?.("tpt-audit-modal");
    const a = this.audit || {};
    const healthy = a.ok === true || a.status === "healthy";
    const bodyCov = a.bodyCovered ?? a.coveredBodyPages ?? 0;
    const covPct = Math.round(a.bodyCoveragePct ?? a.coveragePct ?? 0);
    const maxGap = a.maxGap ?? a.longestGapPages ?? 0;
    const topSlot = a.dominantSlot || a.topSlot || "";
    const topSlotPct = a.dominantPct ?? a.topSlotPct;
    const verifiedCount = Number(a.verified) || 0;
    const skippedCount = Number(a.skipped) || 0;
    const precisionNum =
      a.precisionPct != null && Number.isFinite(Number(a.precisionPct))
        ? Math.max(0, Math.min(100, Math.round(Number(a.precisionPct))))
        : verifiedCount + skippedCount > 0
        ? Math.round((verifiedCount / (verifiedCount + skippedCount)) * 100)
        : 100;
    const { subrowEl, theme } = renderTptModalHeader(this, "Self-Audit Health", "Self-Audit Health", {
      stageId: "l2",
    });
    if (this.docTitle && subrowEl) {
      subrowEl.createSpan({ cls: "tpt-picker-obj-badge", text: this.docTitle });
    }
    const statusLabel = a.summaryBadge || (healthy ? "✓ Healthy" : "⚠ Checks Flagged");
    const lines = [
      `Document: ${this.docTitle || "Untitled"}`,
      `Status: ${statusLabel}`,
      `Verified: ${verifiedCount} · Skipped: ${skippedCount} · Verbatim Precision: ${
        a.precisionPct != null ? `${a.precisionPct}%` : `${precisionNum}%`
      }`,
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

    const hud = contentEl.createDiv({ cls: "tpt-audit-hud" });
    const gaugeCard = hud.createDiv({ cls: "tpt-audit-gauge-card" });
    const gaugeHost = gaugeCard.createDiv({ cls: "tpt-audit-gauge-svg" });
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.renderSemicircularAvionicsGaugeSvg === "function"
    ) {
      const svgStr = AporiaPipelineGuideUI.renderSemicircularAvionicsGaugeSvg({
        value: precisionNum,
        max: 100,
        theme,
        width: 118,
        height: 68,
        displayValue: `${precisionNum}%`,
        subLabel: "PRECISION",
      });
      if (typeof AporiaPipelineGuideUI.mountAvionicsSvg === "function") {
        AporiaPipelineGuideUI.mountAvionicsSvg(gaugeHost, svgStr);
      } else {
        appendTptSafeSvg(gaugeHost, svgStr);
      }
    }
    gaugeCard.createDiv({
      cls: `tpt-audit-status-stamp ${healthy ? "is-ok" : "is-warn"}`,
      text: statusLabel,
    });

    const lcdGrid = hud.createDiv({ cls: "tpt-audit-lcd-grid" });
    const addLcdTile = (kicker, val) => {
      const tile = lcdGrid.createDiv({ cls: "tpt-audit-lcd-tile aa-lcd-readout" });
      tile.createDiv({ cls: "tpt-audit-lcd-kicker", text: kicker });
      tile.createDiv({ cls: "tpt-audit-lcd-val", text: val });
    };
    addLcdTile("VERIFIED", String(verifiedCount));
    addLcdTile("SKIPPED", String(skippedCount));
    addLcdTile("BODY COVERAGE", a.bodyPages > 0 ? `${bodyCov}/${a.bodyPages} (${covPct}%)` : "n/a");
    addLcdTile(
      "MAX GAP",
      a.bodyPages > 0 ? `${maxGap} pg` : topSlot && topSlotPct != null ? `${topSlot} (${Math.round(topSlotPct)}%)` : "0 pg"
    );

    const flagsWell = contentEl.createDiv({ cls: "tpt-audit-flags-well" });
    if (topSlot && topSlotPct != null) {
      flagsWell.createDiv({
        cls: "tpt-audit-flag-meta",
        text: `Top Slot Share: ${topSlot} (${Math.round(topSlotPct)}%)${
          a.autoHealedChunks > 0 ? ` · Auto-Healed Thin Chunks: ${a.autoHealedChunks}` : ""
        }`,
      });
    } else if (a.autoHealedChunks > 0) {
      flagsWell.createDiv({
        cls: "tpt-audit-flag-meta",
        text: `Auto-Healed Thin Chunks: ${a.autoHealedChunks}`,
      });
    }
    if (Array.isArray(a.warnings) && a.warnings.length) {
      for (const w of a.warnings) {
        flagsWell.createDiv({
          cls: `tpt-audit-flag-row is-${w.severity || "warn"}`,
          text: `[${String(w.severity || "warn").toUpperCase()}] ${w.message}`,
        });
      }
    } else {
      flagsWell.createDiv({
        cls: "tpt-audit-flag-clean",
        text: "✓ All automated verbatim & body-coverage quality checks passed with zero flags.",
      });
    }

    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const copyRepBtn = actions.createEl("button", { type: "button", text: "Copy Report" });
    copyRepBtn.addEventListener("click", async () => {
      try {
        const ok = await copyTextInHost(copyRepBtn, text);
        new Notice(ok ? "Copied self-audit details to clipboard." : "Clipboard unavailable.");
      } catch (_) {}
    });
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.bindObsidianShareKitToggle === "function" &&
      hasTptRealDomClassList(actions)
    ) {
      const shareBtn = actions.createEl("button", { type: "button", text: "🎁 + Share Kit" });
      const safeSlug = String(this.docTitle || "Document").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 48);
      AporiaPipelineGuideUI.bindObsidianShareKitToggle(shareBtn, this.app, {
        itemKey: `tpt-audit:${this.docTitle || "doc"}`,
        fileName: `Self_Audit_${safeSlug}.md`,
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: "Taxonomy Triage",
        stageId: "l2",
        buildAssets: () => [
          {
            key: `tpt-audit:${this.docTitle || "doc"}`,
            fileName: `Self_Audit_${safeSlug}.md`,
            title: `Self-Audit Health — ${this.docTitle || "Document"}`,
            kind: "markdown",
            mimeType: "text/markdown",
            content: `# Self-Audit Health — ${this.docTitle || "Document"}\n\n\`\`\`text\n${text}\n\`\`\`\n`,
          },
        ],
      });
    }
    actions.createEl("button", { type: "button", text: "Close" }).addEventListener("click", () => this.close());
  }
}

class QuickStartModal extends Modal {
  constructor(app, plugin = null, hostDoc = null, initialTab = "engine", parentBatchModal = null) {
    super(app);
    this.plugin = plugin;
    this.hostDoc = hostDoc;
    this.activeTabId = initialTab || "engine";
    this.parentBatchModal = parentBatchModal;
  }
  open() {
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.openStudioGuideModal === "function"
    ) {
      const actions = [];
      if (this.plugin) {
        actions.push({
          label: "📚 Browse Presets…",
          closeOnClick: true,
          onClick: () => this.plugin.openDisciplinePresetsModal(null, this.hostDoc?.body || null),
        });
        actions.push({
          label: "🧪 Try 60-Second Live Playground",
          accent: true,
          closeOnClick: true,
          onClick: () => {
            if (this.parentBatchModal && !this.parentBatchModal.running) {
              try { this.parentBatchModal.close(); } catch (_) {}
            }
            void this.plugin.launchLivePlayground();
          },
        });
      }
      return AporiaPipelineGuideUI.openStudioGuideModal(this.app, buildTriageStudioGuideSpec(), {
        initialTab: this.activeTabId,
        targetDoc: this.hostDoc,
        modalClass: "tpt-vguide-modal tpt-studio-vguide-modal",
        actions,
      });
    }
    return super.open();
  }
  onOpen() {
    const { contentEl } = this;
    if (this.hostDoc && this.containerEl && this.hostDoc.body && this.containerEl.parentNode !== this.hostDoc.body) {
      this.hostDoc.body.appendChild(this.containerEl);
      const onEsc = (ev) => {
        if (ev.key === "Escape") {
          if (ev.defaultPrevented) return;
          if (!isTopmostPopoutModal(this, this.hostDoc)) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          this.close();
        }
      };
      this.hostDoc.addEventListener("keydown", onEsc, true);
      this._hostEscCleanup = () => {
        this.hostDoc.removeEventListener("keydown", onEsc, true);
        this._hostEscCleanup = null;
      };
    }
    this.modalEl?.addClass?.("tpt-vguide-modal", "tpt-studio-vguide-modal");
    this.render();
  }
  render() {
    const { contentEl } = this;
    contentEl.empty();
    const tabs = Array.isArray(TriageCore.TRIAGE_STUDIO_GUIDE_TABS) && TriageCore.TRIAGE_STUDIO_GUIDE_TABS.length
      ? TriageCore.TRIAGE_STUDIO_GUIDE_TABS
      : [];
    const cur = tabs.find((t) => t.id === this.activeTabId) || tabs[0] || null;
    const { theme } = renderTptModalHeader(this, "Taxonomy Triage — Visual Studio Guide", "Triage Studio Guide", {
      stageId: "l2",
      hideGuideBtn: true,
    });

    if (tabs.length) {
      const tabBar = contentEl.createDiv({ cls: "tpt-vguide-tabs aa-underline-tabs" });
      for (const t of tabs) {
        const btn = tabBar.createEl("button", {
          type: "button",
          cls: `aa-underline-tab${t.id === (cur && cur.id) ? " is-active" : ""}`,
          text: t.label,
        });
        btn.addEventListener("click", () => {
          this.activeTabId = t.id;
          this.render();
        });
      }
    }

    const body = contentEl.createDiv({ cls: "tpt-vguide-body" });
    if (cur) {
      const hero = body.createDiv({ cls: "tpt-vguide-hero" });
      hero.createDiv({ cls: "tpt-vguide-kicker", text: cur.kicker });
      hero.createEl("h3", { cls: "tpt-vguide-hero-title", text: cur.title });
      hero.createDiv({ cls: "tpt-vguide-hero-sub", text: cur.summary });

      if (typeof TriageCore.renderTriageStudioGuideSVG === "function") {
        const svgWrap = body.createDiv({ cls: "tpt-vguide-svg-box" });
        appendTptSafeSvg(svgWrap, TriageCore.renderTriageStudioGuideSVG(cur.id, theme));
      }

      const grid = body.createDiv({ cls: "tpt-vguide-grid" });
      for (const card of cur.cards || []) {
        const cEl = grid.createDiv({ cls: "tpt-vguide-card" });
        cEl.createEl("h4", { cls: "tpt-vguide-card-title", text: card.heading });
        const ul = cEl.createEl("ul", { cls: "tpt-vguide-list" });
        for (const b of card.bullets || []) {
          ul.createEl("li", { text: b });
        }
      }

      if (cur.tip) {
        body.createDiv({ cls: "tpt-vguide-tip", text: cur.tip });
      }
    }

    const acts = contentEl.createDiv({ cls: "tpt-modal-actions tpt-vguide-footer" });
    const leftActs = acts.createDiv({ cls: "tpt-vguide-footer-left" });
    if (this.plugin) {
      const presetBtn = leftActs.createEl("button", { type: "button", text: "📚 Browse Discipline Presets…" });
      presetBtn.addEventListener("click", () => {
        this.close();
        this.plugin.openDisciplinePresetsModal(null, this.hostDoc?.body || presetBtn);
      });
      const playBtn = leftActs.createEl("button", { type: "button", text: "🧪 Try 60-Second Live Playground" });
      playBtn.addEventListener("click", async () => {
        this.close();
        if (this.parentBatchModal && !this.parentBatchModal.running) {
          try { this.parentBatchModal.close(); } catch (_) {}
        }
        await this.plugin.launchLivePlayground();
      });
    }
    const rightActs = acts.createDiv({ cls: "tpt-vguide-footer-right" });
    const curIdx = tabs.findIndex((t) => t.id === (cur && cur.id));
    if (tabs.length > 1 && curIdx < tabs.length - 1) {
      const nextBtn = rightActs.createEl("button", { type: "button", text: "Next Section →" });
      nextBtn.addEventListener("click", () => {
        this.activeTabId = tabs[curIdx + 1].id;
        this.render();
      });
    }
    rightActs.createEl("button", { type: "button", cls: "mod-cta", text: "Got It" }).addEventListener("click", () => this.close());
  }
  onClose() {
    if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
    this.contentEl.empty();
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
    renderTptModalHeader(this, "Curated Discipline Methodology Presets", "Discipline Presets");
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
        const sHex = s.hex || "#FFD400";
        const chip = slotsRow.createSpan({ cls: "tpt-preset-slot-chip" });
        const dot = chip.createSpan({ cls: `tpt-preset-slot-dot${isTptNearWhiteHex(sHex) ? " is-near-white" : ""}` });
        setCssVar(dot, "--tpt-swatch-color", sHex);
        chip.createSpan({ text: `${s.num}. ${s.name}` });
        setObsTip(chip, `${s.hex} — ${s.label || s.name}`);
      }

      const objsRow = card.createDiv({ cls: "tpt-preset-objs" });
      for (const obj of pack.objectives || []) {
        const oHex = obj.color || "#FFD400";
        const oChip = objsRow.createSpan({ cls: "tpt-preset-obj-chip" });
        const oDot = oChip.createSpan({ cls: `tpt-preset-slot-dot${isTptNearWhiteHex(oHex) ? " is-near-white" : ""}` });
        setCssVar(oDot, "--tpt-swatch-color", oHex);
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
      actRow.createEl("button", { type: "button", text: "Import Full Pack", cls: "tpt-preset-primary-btn" }).addEventListener("click", () => applyPack("both"));
      actRow.createEl("button", { type: "button", text: "Objectives Only" }).addEventListener("click", () => applyPack("objectives"));
      actRow.createEl("button", { type: "button", text: "Taxonomy Only" }).addEventListener("click", () => applyPack("palette"));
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
    renderTptModalHeader(this, "Import Shared Taxonomy (.md / Pack / JSON / .qdc / .qdpx)", "Import Methodology");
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
        else if (raw && (/aa_chronicle_schema\s*:/i.test(raw) || raw.includes("AA_CHRONICLE_STATE_START"))) {
          statusEl.setText("⚠️ This is a Study Chronicle (.md), not a Taxonomy or Methodology Pack. Load it in Command Center → Study Chronicle → Load Chronicle .md From Disk.");
        } else {
          statusEl.setText(raw ? "Unrecognized format — check Markdown block, REFI-QDA XML (.qdc/.qde), or JSON syntax." : "");
        }

        const impBtn = actions.createEl("button", { text: "Confirm & Import", cls: "mod-cta" });
        impBtn.disabled = !(raw || usingArchive) || (!hasObj && !hasPal);
        impBtn.addEventListener("click", () => runImport(this.defaultScope));
      }
    };

    pickBtn.addEventListener("click", () => {
      const files = this.plugin.listMethodologyVaultNotes();
      openTptModalInHost(
        new VaultNotePickerModal(this.app, files, async (file) => {
          this.loadedArchiveBytes = null;
          this.loadedArchiveParsed = null;
          const text = await this.app.vault.cachedRead(file);
          ta.value = text;
          renderButtons();
        }),
        pickBtn
      );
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
        const isPdf = bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
        if (isPdf || /\.pdf$/i.test(file.name)) {
          this.loadedArchiveBytes = null;
          this.loadedArchiveParsed = null;
          ta.value = "";
          renderButtons();
          const msg = `${file.name} is a PDF document (.pdf), not a methodology file. Use "Analyze PDF" to triage PDFs, or load a .md / .qdc / .qdpx / .json pack.`;
          statusEl.setText(`⚠️ ${msg}`);
          new Notice(msg, 7000);
          return;
        }
        const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
        if (isZip || /\.qdpx$/i.test(file.name)) {
          if (/\.docx$/i.test(file.name)) {
            throw new Error("This is a Word manuscript (.docx). Import .docx reviewer comments in Evidence Loom or audit .docx citations in Citation Provenance.");
          }
          try {
            const parsedArchive = TriageCore.parseRefiQdaArchive(bytes);
            this.loadedArchiveBytes = bytes;
            this.loadedArchiveName = file.name;
            this.loadedArchiveParsed = parsedArchive;
            ta.value = "";
            renderButtons();
          } catch (qdaErr) {
            if (typeof CommandCenterCore?.parseColleagueImportPayload === "function") {
              const shareParsed = CommandCenterCore.parseColleagueImportPayload(bytes, { triageCore: TriageCore });
              const synthMd = CommandCenterCore.formatStudyPackMD(
                {
                  name: shareParsed.title || file.name.replace(/\.zip$/i, ""),
                  palette: shareParsed.palette || [],
                  objectives: shareParsed.objectives || [],
                },
                { triageCore: TriageCore }
              );
              this.loadedArchiveBytes = null;
              this.loadedArchiveParsed = null;
              ta.value = synthMd;
              renderButtons();
              return;
            }
            throw qdaErr;
          }
        } else {
          this.loadedArchiveBytes = null;
          this.loadedArchiveParsed = null;
          const text = await file.text();
          if (/aa_chronicle_schema\s*:/i.test(text) || text.includes("AA_CHRONICLE_STATE_START")) {
            ta.value = "";
            renderButtons();
            const msg = `${file.name} is a Study Chronicle (.md). Load it in Command Center → Study Chronicle → Load Chronicle .md From Disk.`;
            statusEl.setText(`⚠️ ${msg}`);
            new Notice(msg, 7000);
            return;
          }
          ta.value = text;
          renderButtons();
        }
      } catch (e) {
        this.loadedArchiveBytes = null;
        this.loadedArchiveParsed = null;
        statusEl.setText(`Could not read ${file.name}: ${e.message || e}`);
        new Notice(`Failed to read file: ${e.message || e}`, 7000);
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
    renderTptModalHeader(this, "Import Palette JSON", "Import Palette");
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Paste a shared { version: 1, slots: { ... } } Palette JSON exported from Taxonomy Note-Taker or Taxonomy Triage.",
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = '{ "version": 1, "slots": { "1": { "hex": "#FFD400", "name": "Yellow", "label": "..." } } }';
    const warnEl = contentEl.createDiv({ cls: "tpt-modal-desc" });
    warnEl.hidden = true;
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const applyBtn = actions.createEl("button", { text: "Import Palette", cls: "mod-cta" });
    applyBtn.addEventListener("click", async () => {
      const raw = String(ta.value || "").trim();
      const showErr = (msg) => {
        warnEl.hidden = false;
        warnEl.setText(`⚠️ ${msg}`);
        new Notice(`Import failed: ${msg}`, 6000);
      };
      if (!raw) return showErr("Paste a Palette JSON object ({ \"slots\": ... }) before clicking Import Palette.");
      if (/^%PDF-/i.test(raw) || /^PK\u0003\u0004/.test(raw)) return showErr("Binary PDF/ZIP data cannot be imported here. Use Import Shared Taxonomy for .qdpx/.zip packs.");
      if (/aa_chronicle_schema\s*:/i.test(raw) || raw.includes("AA_CHRONICLE_STATE_START")) return showErr("This is a Study Chronicle (.md). Load it in Command Center → Study Chronicle.");
      if (/^<\?xml|<CodeBook\b/i.test(raw)) return showErr("This is REFI-QDA XML (.qdc). Open 'Import Shared Taxonomy' to import .qdc / .qdpx codebooks.");
      if (/^---\r?\n|^#\s+/m.test(raw) && !raw.startsWith("{")) return showErr("This looks like Markdown, not JSON. Open 'Import Shared Taxonomy' to import Markdown codebooks or packs.");
      try {
        const obj = JSON.parse(raw);
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
          return showErr("Expected a Palette JSON object containing a 'slots' map or array.");
        }
        if (Array.isArray(obj.objectives) && !obj.slots && !obj.palette) {
          return showErr("This JSON contains Research Objectives rather than color slots. Use 'Import Research Objectives JSON' instead.");
        }
        await this.onImport(obj);
        this.close();
      } catch (e) {
        showErr(`Malformed JSON — expected { "version": 1, "slots": { ... } } (${e.message}).`);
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
    renderTptModalHeader(this, "Import Research Objectives JSON", "Import Objectives");
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Paste a { version: 1, objectives: [ ... ] } JSON exported from Taxonomy Triage (Obsidian or Zotero).",
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = '{ "version": 1, "objectives": [{ "id": "p1", "name": "My Project", "objective": "...", "lenses": ["Methods", "Theory"] }] }';
    const warnEl = contentEl.createDiv({ cls: "tpt-modal-desc" });
    warnEl.hidden = true;
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const applyBtn = actions.createEl("button", { text: "Import Objectives", cls: "mod-cta" });
    applyBtn.addEventListener("click", async () => {
      const raw = String(ta.value || "").trim();
      const showErr = (msg) => {
        warnEl.hidden = false;
        warnEl.setText(`⚠️ ${msg}`);
        new Notice(`Import failed: ${msg}`, 6000);
      };
      if (!raw) return showErr("Paste a Research Objectives JSON object ({ \"objectives\": [...] }) first.");
      if (/^%PDF-/i.test(raw) || /^PK\u0003\u0004/.test(raw)) return showErr("Binary PDF/ZIP data cannot be imported here.");
      if (/aa_chronicle_schema\s*:/i.test(raw) || raw.includes("AA_CHRONICLE_STATE_START")) return showErr("This is a Study Chronicle (.md). Load it in Command Center → Study Chronicle.");
      if (/^---\r?\n|^#\s+/m.test(raw) && !raw.startsWith("{")) return showErr("This looks like Markdown, not JSON. Open 'Import Shared Taxonomy' to import Objective .md notes.");
      try {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === "object" && !Array.isArray(obj) && obj.slots && !obj.objectives && !obj.profiles) {
          return showErr("This JSON is a 9-slot Color Palette, not Research Objectives. Use 'Import Palette JSON' instead.");
        }
        await this.onImport(obj);
        this.close();
      } catch (e) {
        showErr(`Malformed JSON — expected { "version": 1, "objectives": [...] } (${e.message}).`);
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
    renderTptModalHeader(this, "Visual Book Has Local Edits", "Visual Book Conflict");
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
    const { subrowEl } = renderTptModalHeader(this, "Offline Visual Book", "Offline Visual Book");
    if (this.docTitle && subrowEl) {
      subrowEl.createSpan({ cls: "tpt-picker-obj-badge", text: this.docTitle });
    }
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
      const swatch = head.createSpan({ cls: `tpt-swatch${isTptNearWhiteHex(g.slot.hex) ? " is-near-white" : ""}` });
      setCssVar(swatch, "--tpt-swatch-color", g.slot.hex);
      head.createSpan({ text: `${g.slot.name} (${g.quotes.length})` });
      if (g.slot.label) card.createDiv({ cls: "tpt-slot-label", text: g.slot.label });
    }

    const fmtPanel = contentEl.createDiv({ cls: "tpt-vb-panel" });
    const exCheck = mountTptAvionicsRocker(fmtPanel, {
      label: "🎨 Generate Excalidraw Visual Book (.excalidraw.md)",
      checked: this.exportExcalidraw,
    });
    const pdfCheck = mountTptAvionicsRocker(fmtPanel, {
      label: "📄 Also export shareable PDF (.pdf)",
      checked: this.exportPdf,
    });
    const keyCheck = mountTptAvionicsRocker(fmtPanel, {
      label: "🎨 Include Color Taxonomy Key card",
      checked: this.includeTaxonomyKey,
    });

    if (!this.hasExcalidraw) {
      fmtPanel.createDiv({
        cls: "tpt-vb-hint",
        text: "Excalidraw plugin not detected — PDF Visual Books open natively in Obsidian's built-in PDF viewer.",
      });
    }

    replaceTptSettingDropdown(
      new Setting(contentEl).setName("Canvas topology"),
      (dd) =>
        dd
          .addOption("bento", "Scholarly Bento Dashboard")
          .addOption("radial", "Concept-Flow Hub (Mind-Map)")
          .addOption("flow", "Research Arc Storyboard (Horizontal Lanes)")
          .setValue(this.layout)
          .onChange((v) => {
            this.layout = v;
          }),
      { app: this.app }
    );

    replaceTptSettingDropdown(
      new Setting(contentEl).setName("Canvas theme"),
      (dd) => {
        for (const [val, lbl] of this.themeOptions) {
          dd.addOption(val, lbl);
        }
        dd.setValue(this.theme).onChange((v) => {
          this.theme = v;
        });
      },
      { app: this.app }
    );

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
    plugin = null,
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
    this.plugin = plugin;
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
    this.modalEl?.addClass?.("tpt-preview-modal");
    const { subrowEl: prevSubrow } = renderTptModalHeader(this, "Taxonomy Triage Preview", "Triage Preview", {
      stageId: "l2",
      guideTip: "Open Visual Triage Studio Guide",
      onOpenGuide: () => {
        const doc = (this.contentEl && this.contentEl.ownerDocument) || null;
        new QuickStartModal(this.app, this.plugin, doc, "engine").open();
      },
    });
    if (prevSubrow) {
      if (this.docTitle) {
        prevSubrow.createSpan({ cls: "tpt-picker-obj-badge", text: this.docTitle });
      }
      if (this.onOpenCommandCenter) {
        const ccBtn = prevSubrow.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "🎛️ Command Center" });
        setObsTip(ccBtn, "Open the full-tab Aporia Atelier Command Center");
        ccBtn.addEventListener("click", () => {
          this.onOpenCommandCenter();
        });
      }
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
      aBtn.addEventListener("click", () => openTptModalInHost(new AuditDetailsModal(this.app, this.docTitle, a), aBtn));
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

      const swatch = head.createSpan({ cls: `tpt-swatch${isTptNearWhiteHex(s.hex) ? " is-near-white" : ""}` });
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

    replaceTptSettingDropdown(
      new Setting(contentEl).setName("Summary destination"),
      (dd) => {
        dd.addOption("active", "Insert into active note", { disabled: !this.hasActiveNote });
        dd.addOption("companion", "Create companion note");
        dd.addOption("clipboard", "Copy to clipboard");
        dd.setValue(chosenDest);
        dd.onChange((v) => {
          chosenDest = v;
        });
      },
      { app: this.app }
    );

    const objCard = contentEl.createDiv({ cls: "tpt-batch-config tpt-objectives-card" });
    const objSub = objCard.createDiv({ cls: "tpt-batch-sub tpt-no-top-border" });
    const objHead = objSub.createDiv({ cls: "tpt-batch-prog-top" });
    const objLbl = objHead.createSpan({ cls: "tpt-profile-sublabel tpt-obj-kicker", text: "🎯 Research Objectives / Project Lenses" });
    setObsTip(objLbl, "Checked Research Objectives generate color-coded 🎯 Why It Matters blocks anchored to verified highlights");
    const objBtns = objHead.createDiv({ cls: "tpt-batch-qbtns" });
    const btnObjAll = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-pill-link", text: "All" });
    const btnObjNone = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-pill-link", text: "None" });
    if (this.onBrowsePresets) {
      const btnPresets = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "📚 Presets…" });
      btnPresets.addEventListener("click", () => {
        const prevIds = new Set(this.researchProfiles.map((p) => p.id));
        this.onBrowsePresets((updated) => {
          this.researchProfiles = TriageCore.normalizeResearchProfiles(updated).filter((p) => !p.archived);
          for (const p of this.researchProfiles) {
            if (p.enabled !== false && !prevIds.has(p.id)) this.selectedProfileIds.add(p.id);
          }
          renderPreviewObjectives();
        }, btnPresets);
      });
    }
    if (this.onManageObjectives) {
      const btnManage = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "⚙️ Manage…" });
      btnManage.addEventListener("click", () => {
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
        }, btnManage);
      });
    }
    const objGuideBtn = objBtns.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
    objGuideBtn.setAttribute("aria-label", "Open Research Objectives worked guide & example");
    setObsTip(objGuideBtn, "Open Research Objectives worked guide & example");
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
      AporiaPipelineGuideUI.mountGuideQuestionIcon(objGuideBtn, 13);
    } else {
      objGuideBtn.textContent = "?";
    }
    objGuideBtn.addEventListener("click", () => {
      const hostDoc = this.contentEl && this.contentEl.ownerDocument;
      new ObjectivesGuideModal(this.app, hostDoc).open();
    });

    const objBox = objSub.createDiv({ cls: "tpt-batch-chips tpt-objectives-scroll" });
    const syncPreviewObjCounter = () => {
      objLbl.setText(`🎯 Research Objectives / Project Lenses (${this.selectedProfileIds.size}/${this.researchProfiles.length} armed)`);
    };
    const renderPreviewObjectives = () => {
      objBox.empty();
      syncPreviewObjCounter();
      if (!this.researchProfiles.length) {
        objBox.createDiv({
          cls: "tpt-modal-desc",
          text: "None configured yet — click “⚙️ Manage…” or “📚 Presets…” to define frameworks or working constructs.",
        });
        return;
      }
      for (const p of this.researchProfiles) {
        const isChecked = this.selectedProfileIds.has(p.id);
        const pHex = p.color || TriageCore.DEFAULT_OBJECTIVE_COLOR;
        const chip = objBox.createEl("label", { cls: `tpt-batch-chip${isChecked ? " is-armed" : ""}` });
        setCssVar(chip, "--tpt-obj-accent", pHex);
        const cb = chip.createEl("input", { type: "checkbox" });
        cb.checked = isChecked;
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedProfileIds.add(p.id);
          else this.selectedProfileIds.delete(p.id);
          chip.toggleClass("is-armed", cb.checked);
          syncPreviewObjCounter();
        });
        const sw = chip.createSpan({ cls: `tpt-swatch${isTptNearWhiteHex(pHex) ? " is-near-white" : ""}` });
        setCssVar(sw, "--tpt-swatch-color", pHex);
        const metaBits = [];
        if (p.lensEntries?.length) metaBits.push(`${p.lensEntries.length}L`);
        if (p.sources?.length) metaBits.push(`${p.sources.length}S`);
        if (p.contextBrief) metaBits.push("primed");
        const suffix = metaBits.length ? ` (${metaBits.join(", ")})` : "";
        chip.createSpan({ cls: "tpt-obj-chip-name", text: `${p.name}${suffix}` });
      }
    };
    btnObjAll.addEventListener("click", () => {
      for (const p of this.researchProfiles) this.selectedProfileIds.add(p.id);
      renderPreviewObjectives();
    });
    btnObjNone.addEventListener("click", () => {
      this.selectedProfileIds.clear();
      renderPreviewObjectives();
    });
    renderPreviewObjectives();

    // 2-Column Bento Deliverables Grid (matching BatchTriageModal Studio UIX)
    let vbLayout = this.visualBookLayout;
    let vbTheme = this.visualBookTheme;
    const outGrid = contentEl.createDiv({ cls: "tpt-outputs-bento-grid" });
    const visSub = outGrid.createDiv({ cls: "tpt-bento-subcard is-violet" });
    const visHead = visSub.createDiv({ cls: "tpt-subcard-head" });
    visHead.createSpan({ cls: "tpt-subcard-title", text: "🎨 Visual Books & Topology" });

    const visRow1 = visSub.createDiv({ cls: "tpt-batch-cfg-row" });
    const vbCheck = mountTptAvionicsRocker(visRow1, {
      label: this.hasExcalidraw ? "🎨 Excalidraw (.excalidraw.md)" : "🎨 Excalidraw (not installed)",
      checked: this.visualBookEnabled,
      compact: true,
    });
    const pdfCheck = mountTptAvionicsRocker(visRow1, {
      label: "📄 Vector PDF (.pdf)",
      checked: this.visualBookAlsoExportPdf,
      compact: true,
    });

    const visRow2 = visSub.createDiv({ cls: "tpt-batch-cfg-row" });
    const layGrp = visRow2.createDiv({ cls: "tpt-batch-field tpt-layout-field" });
    layGrp.createSpan({ text: "Layout:" });
    const laySel = mountTptAvionicsSelect(layGrp, {
      heading: "Visual Book Layout",
      value: vbLayout,
      app: this.app,
      options: [
        { value: "bento", label: "Scholarly Bento" },
        { value: "radial", label: "Concept Hub" },
        { value: "flow", label: "Research Flow" },
        { value: "slides", label: "🎞️ Seminar Slide Deck (16:9)" },
      ],
    });
    laySel.addEventListener("change", () => {
      vbLayout = laySel.value;
    });
    const prevEyeBtn = layGrp.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-eye-btn", text: "👁" });
    prevEyeBtn.setAttribute("aria-label", "Preview Visual Book diagram layouts");
    setObsTip(prevEyeBtn, "Preview Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck");
    const prevLayoutPop = layGrp.createDiv({ cls: "tpt-layout-popover" });
    prevLayoutPop.hidden = true;
    let prevPopCleanup = null;
    const detachPrevPopDismiss = () => {
      if (typeof prevPopCleanup === "function") {
        try { prevPopCleanup(); } catch (_) {}
        prevPopCleanup = null;
      }
    };
    const hidePrevLayoutPop = () => {
      detachPrevPopDismiss();
      prevLayoutPop.hidden = true;
      prevEyeBtn.removeClass("is-active");
    };
    this._hidePreviewLayoutPop = () => {
      hidePrevLayoutPop();
      try { prevLayoutPop.remove(); } catch (_) {}
    };
    prevEyeBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!prevLayoutPop.hidden) {
        hidePrevLayoutPop();
        return;
      }
      const liveDoc = prevEyeBtn.ownerDocument || document;
      const liveWin = liveDoc.defaultView || window;
      prevLayoutPop.empty();
      const hdr = prevLayoutPop.createDiv({ cls: "tpt-layout-pop-title" });
      hdr.createSpan({ text: "Visual Book Diagram Layouts (click any style to select)" });
      const cl = hdr.createEl("button", { type: "button", cls: "tpt-batch-eye-close", text: "×" });
      cl.addEventListener("click", () => hidePrevLayoutPop());
      const grid = prevLayoutPop.createDiv({ cls: "tpt-layout-pop-grid" });
      for (const sp of [
        { key: "bento", name: "Scholarly Bento", desc: "Structured multi-column grid of color-coded cards." },
        { key: "radial", name: "Concept Hub", desc: "Central thesis node radiating spokes to evidence clusters." },
        { key: "flow", name: "Research Flow", desc: "Left-to-right pipeline (Context → Methods → Findings → Gaps)." },
        { key: "slides", name: "Seminar Slide Deck", desc: "Paginated 5-slide 16:9 committee PDF + Marp Slides .md." },
      ]) {
        const card = grid.createDiv({ cls: `tpt-layout-card${sp.key === vbLayout ? " is-selected" : ""}` });
        card.appendChild(buildTptLayoutSchematicSVG(sp.key, liveDoc));
        card.createDiv({ cls: "tpt-layout-card-name", text: (sp.key === vbLayout ? "✓ " : "") + sp.name });
        card.createDiv({ cls: "tpt-layout-card-desc", text: sp.desc });
        card.addEventListener("click", () => {
          vbLayout = sp.key;
          laySel.value = sp.key;
          hidePrevLayoutPop();
        });
      }
      if (prevLayoutPop.parentNode !== liveDoc.body) liveDoc.body.appendChild(prevLayoutPop);
      prevLayoutPop.hidden = false;
      prevEyeBtn.addClass("is-active");
      const vw = liveWin.innerWidth || 1024;
      const vh = liveWin.innerHeight || 768;
      const maxW = Math.min(620, Math.max(280, vw - 24));
      prevLayoutPop.style.width = `${maxW}px`;
      const anchor = prevEyeBtn.getBoundingClientRect();
      const ph = prevLayoutPop.offsetHeight || 204;
      const left = Math.max(12, Math.min(vw - maxW - 12, anchor.left - 120));
      let top = anchor.top - ph - 10;
      if (top < 12) top = Math.min(vh - ph - 12, anchor.bottom + 8);
      prevLayoutPop.style.left = `${Math.round(left)}px`;
      prevLayoutPop.style.top = `${Math.round(Math.max(12, top))}px`;

      detachPrevPopDismiss();
      const onOutside = (pev) => {
        const t = pev && pev.target;
        if (t && (prevLayoutPop.contains(t) || prevEyeBtn.contains(t))) return;
        hidePrevLayoutPop();
      };
      const onEsc = (kev) => {
        if (kev && kev.key === "Escape" && !prevLayoutPop.hidden) {
          if (kev.defaultPrevented) return;
          if (liveDoc.querySelector(".aa-cart-lightbox-backdrop, .aa-cart-drawer-backdrop, body > .menu")) return;
          const openModals = liveDoc.querySelectorAll(".modal-container");
          const ownModal = prevEyeBtn && typeof prevEyeBtn.closest === "function" ? prevEyeBtn.closest(".modal-container") : null;
          if (openModals.length && ownModal && openModals[openModals.length - 1] !== ownModal) return;
          kev.preventDefault();
          kev.stopPropagation();
          if (typeof kev.stopImmediatePropagation === "function") kev.stopImmediatePropagation();
          hidePrevLayoutPop();
        }
      };
      const onReflow = (rev) => {
        if (rev && rev.target && prevLayoutPop.contains(rev.target)) return;
        hidePrevLayoutPop();
      };
      liveDoc.addEventListener("pointerdown", onOutside, true);
      liveWin.addEventListener("keydown", onEsc, true);
      liveDoc.addEventListener("scroll", onReflow, true);
      liveWin.addEventListener("resize", onReflow);
      liveWin.addEventListener("blur", onReflow);
      prevPopCleanup = () => {
        liveDoc.removeEventListener("pointerdown", onOutside, true);
        liveWin.removeEventListener("keydown", onEsc, true);
        liveDoc.removeEventListener("scroll", onReflow, true);
        liveWin.removeEventListener("resize", onReflow);
        liveWin.removeEventListener("blur", onReflow);
      };
    });

    const thmGrp = visRow2.createDiv({ cls: "tpt-batch-field" });
    thmGrp.createSpan({ text: "Theme:" });
    const thmSel = mountTptAvionicsSelect(thmGrp, {
      heading: "Visual Book Theme",
      value: vbTheme,
      app: this.app,
      options: this.themeOptions.map(([value, label]) => ({ value, label })),
    });
    thmSel.addEventListener("change", () => {
      vbTheme = thmSel.value;
    });

    const visRow3 = visSub.createDiv({ cls: "tpt-batch-cfg-row" });
    const visKeyCheck = mountTptAvionicsRocker(visRow3, {
      label: "🎨 Embed Color Key",
      checked: this.visualBookIncludeTaxonomyKey,
      compact: true,
    });
    const visBriefCheck = mountTptAvionicsRocker(visRow3, {
      label: "📋 Embed Objective Brief",
      checked: this.visualBookIncludeObjectiveBrief,
      compact: true,
    });

    if (!this.hasExcalidraw) {
      visSub.createDiv({
        cls: "tpt-vb-hint",
        text: "Excalidraw plugin not detected — PDF Visual Books open natively in Obsidian's built-in PDF viewer.",
      });
    }

    const delivSub = outGrid.createDiv({ cls: "tpt-bento-subcard is-cyan" });
    const delivHead = delivSub.createDiv({ cls: "tpt-subcard-head" });
    delivHead.createSpan({ cls: "tpt-subcard-title", text: "📊 Briefs, Defense Q&A & CAQDAS" });
    const delivGrid = delivSub.createDiv({ cls: "tpt-deliverables-grid" });

    const htmlBriefCheck = mountTptAvionicsRocker(delivGrid, {
      label: "🌐 Advisor HTML Brief (.html)",
      checked: this.exportAdvisorBriefHtml,
      compact: true,
      tip: "Save a 100% offline OLED dark-mode interactive HTML brief (with slot filters, search, collapsible verbatim quotes, and zoomable SVG Visual Book) to share with advisors or co-authors",
    });

    const qaCheck = mountTptAvionicsRocker(delivGrid, {
      label: "🎓 Defense Q&A (FSRS + .apkg)",
      checked: this.exportDefenseQADeck,
      compact: true,
      tip: "Generate verbatim-grounded Qualifying Exam / Defense / Viva Q&A cards (FSRS-4.5 Obsidian Spaced Repetition #flashcards/triage .md + native Anki .apkg + .tsv) anchored to surviving Pass 1 highlight IDs and printed page numbers",
    });

    const refiCheck = mountTptAvionicsRocker(delivGrid, {
      label: "🔬 REFI-QDA (.qdpx + .csv)",
      checked: this.exportRefiQdaBridge,
      compact: true,
      tip: "Export a standards-compliant REFI-QDA 1.0 archive (.qdpx) for NVivo, ATLAS.ti, MAXQDA, and Taguette plus a clean flat Coded Excerpts table (.csv) for R, SPSS, or Excel",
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
        includeSlots: [...this.selectedSlots].map(String),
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
    const cancelBtn = actions.createEl("button", { type: "button", text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.bindObsidianShareKitToggle === "function" &&
      hasTptRealDomClassList(actions)
    ) {
      const shareBtn = actions.createEl("button", { type: "button", text: "🎁 + Share Kit" });
      shareBtn.disabled = !hasHighlights;
      const safeSlug = String(this.docTitle || "Preview").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 48);
      AporiaPipelineGuideUI.bindObsidianShareKitToggle(shareBtn, this.app, {
        itemKey: `tpt-preview:${this.docTitle || "doc"}`,
        fileName: `Triage_Preview_${safeSlug}.md`,
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: "Taxonomy Triage",
        stageId: "l2",
        buildAssets: () => {
          const activeSet = new Set([...this.selectedSlots].map(String));
          const lines = [
            `# Taxonomy Triage Preview — ${this.docTitle || "Document"}`,
            "",
            `- Pages scanned: ${this.plan.pagesScanned} · Verified: ${this.plan.stats?.verified || 0} · Skipped: ${this.plan.stats?.skipped || 0}`,
            "",
          ];
          for (const s of this.taxonomy.slots || []) {
            if (!activeSet.has(String(s.num))) continue;
            const slotHl = (this.plan.highlights || []).filter((h) => String(h.slot) === String(s.num));
            if (!slotHl.length) continue;
            lines.push(`## ${s.name} (${slotHl.length})`);
            for (const h of slotHl) {
              lines.push(`- "${h.text}" *(p. ${h.pageLabel || "?"})*`);
            }
            lines.push("");
          }
          return [
            {
              key: `tpt-preview:${this.docTitle || "doc"}`,
              fileName: `Triage_Preview_${safeSlug}.md`,
              title: `Triage Preview — ${this.docTitle || "Document"}`,
              kind: "markdown",
              mimeType: "text/markdown",
              content: lines.join("\n"),
            },
          ];
        },
      });
    }

    if (this.onExportRefiQdaNow) {
      const refiNowBtn = actions.createEl("button", { type: "button", text: "🔬 Export .qdpx / .csv" });
      refiNowBtn.disabled = !hasHighlights;
      setObsTip(refiNowBtn, "Immediately save a REFI-QDA 1.0 (.qdpx) package for NVivo/ATLAS.ti/MAXQDA/Taguette and a flat Coded Excerpts table (.csv) to your vault export folder");
      refiNowBtn.addEventListener("click", async () => {
        refiNowBtn.disabled = true;
        try {
          await this.onExportRefiQdaNow({
            includeSlots: [...this.selectedSlots].map(String),
            profileIds: [...this.selectedProfileIds],
          });
        } finally {
          refiNowBtn.disabled = !hasHighlights;
        }
      });
    }

    const vbOnlyBtn = actions.createEl("button", {
      type: "button",
      text: "🎨 Visual Book Only",
    });
    vbOnlyBtn.disabled = !hasHighlights;
    vbOnlyBtn.addEventListener("click", async () => {
      vbOnlyBtn.disabled = true;
      await this.onConfirm(payloadFor("visual-book-only", true));
      this.close();
    });

    const summaryOnlyBtn = actions.createEl("button", {
      type: "button",
      text: "Summary Only",
    });
    setObsTip(summaryOnlyBtn, "Build colored summary only (no PDF highlights)");
    summaryOnlyBtn.disabled = !hasHighlights;
    summaryOnlyBtn.addEventListener("click", async () => {
      summaryOnlyBtn.disabled = true;
      await this.onConfirm(payloadFor("summary", false));
      this.close();
    });

    const applyBtn = actions.createEl("button", {
      type: "button",
      text: "Apply Highlights + Summary",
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

  onClose() {
    if (typeof this._hidePreviewLayoutPop === "function") this._hidePreviewLayoutPop();
    this.contentEl.empty();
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
    renderTptModalHeader(this, "Research Objectives / Project Lenses", "Research Objectives", {
      stageId: "l2",
      guideTip: "Open Research Objectives Visual Guide",
      onOpenGuide: () => {
        const doc = (this.contentEl && this.contentEl.ownerDocument) || null;
        openTptModalInHost(new ObjectivesGuideModal(this.app, doc), this.contentEl);
      },
    });
    const scrollBody = contentEl.createDiv({ cls: "tpt-obj-scroll-body" });
    this.editorWrap = scrollBody.createDiv({ cls: "tpt-obj-editor-wrap" });
    const rerender = () => {
      this.editorWrap.empty();
      this.plugin.renderResearchObjectivesEditor(this.editorWrap, rerender);
    };
    rerender();

    const footer = contentEl.createDiv({ cls: "tpt-batch-footer tpt-obj-modal-footer" });
    footer.createSpan({
      cls: "tpt-modal-desc",
      text: "Changes save automatically and sync immediately to Batch & Preview.",
    });
    const doneBtn = footer.createEl("button", { type: "button", text: "Done" });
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

    const { headingEl: batchHeadingEl } = renderTptModalHeader(
      this,
      this.opts.title || `Taxonomy Triage (${targets.length} ${targets.length === 1 ? this.itemNoun : itemPlural})`,
      "Batch Triage",
      {
        stageId: "l2",
        guideTip: "Open Visual Triage Studio Guide (2-Pass Verbatim Engine, Modes & Recipes, 9-Slot × Objectives, Visual Books & Deliverables)",
        onOpenGuide: () => {
          const doc = (this.contentEl && this.contentEl.ownerDocument) || null;
          new QuickStartModal(this.app, this.plugin, doc, "engine", this).open();
        },
      }
    );
    const head = contentEl.createDiv({ cls: "tpt-batch-head" });
    this.headerTitleEl = batchHeadingEl;
    this.headerDescEl = head.createDiv({
      cls: "tpt-modal-desc tpt-batch-subtitle-line",
      text: allMarkdown
        ? "Sequential 1-by-1 Markdown semantic highlighting with verbatim verification, syntax-safe wrapping, self-audit, and reversible AI spans."
        : "Sequential 1-by-1 processing with verbatim verification, self-audit, retry backoff, scanned-PDF detection, and non-destructive Visual Book saving.",
    });

    // Structured 2-Track Studio Bar: Workspace/Packs on Left · Live AI Engine Switcher on Right
    this.fetchedModelsByProvider = { gemini: [], anthropic: [], openai: [] };
    const studioBar = head.createDiv({ cls: "tpt-studio-bar" });
    const leftTrack = studioBar.createDiv({ cls: "aa-edge-track is-violet tpt-studio-track" });
    const swWrap = studioBar.createDiv({ cls: "aa-edge-track is-cyan tpt-studio-track tpt-batch-switcher" });
    this.studyPackSel = mountTptAvionicsSelect(leftTrack, {
      cls: "tpt-study-pack-select",
      heading: "Study Profile / Methodology Pack",
      tip: "Switch Study Profile / Methodology Pack (auto-snapshots your previous workspace and arms this study's palette, objectives, and output defaults)",
      app: this.app,
      options: [{ value: "", label: "📦 Study Pack…" }],
      value: this.plugin.settings.activeStudyPackId || "",
    });
    this.populateStudyPackSelect = () => {
      if (!this.studyPackSel) return;
      const allPacks = CommandCenterCore.listUnifiedPacks({
        savedPacks: this.plugin.settings.savedPacks || [],
        builtinPacks:
          typeof TriageCore.getBuiltinDisciplinePacks === "function"
            ? TriageCore.getBuiltinDisciplinePacks()
            : TriageCore.BUILTIN_DISCIPLINE_PACKS || [],
      });
      const packOpts = [{ value: "", label: "📦 Study Pack…" }];
      for (const p of allPacks) {
        packOpts.push({
          value: p.id,
          label: `${p.icon || "📦"} ${p.name}${p.builtIn ? " (Preset)" : ""}`,
        });
      }
      this.studyPackSel.setAvionicsOptions(packOpts, this.plugin.settings.activeStudyPackId || "");
      this._availableStudyPacks = allPacks;
    };
    this.populateStudyPackSelect();

    const ccOpenBtn = leftTrack.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "🎛️ Command Center" });
    setObsTip(ccOpenBtn, "Open the Aporia Atelier Command Center tab to manage Research Objectives, Methodology Packs, Palettes, and Share Kits");
    ccOpenBtn.addEventListener("click", () => {
      this.plugin.activateCommandCenterView("objectives");
    });

    const sparkleBtn = leftTrack.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-sparkle-btn", text: "✨ Themes" });
    setObsTip(sparkleBtn, "Studio Visual Book Themes (Easter egg: rapid-click 5× or press Alt+Shift+E for Epoché!)");
    sparkleBtn.addEventListener("click", () => {
      this.plugin.recordSparkleClick(this.modalEl || this.contentEl, () => {
        if (typeof this.populateThemeSelect === "function") this.populateThemeSelect();
      });
    });
    leftTrack.createSpan({ cls: "aa-edge-track-kicker", text: "WORKSPACE" });

    this.offlineEnginePillEl = swWrap.createSpan({ cls: "tpt-pill tpt-offline-engine-pill", text: "🎨 Offline · $0.00 Zero AI" });
    this.offlineEnginePillEl.hidden = true;
    this.provSel = mountTptAvionicsSelect(swWrap, {
      heading: "AI Engine Provider",
      tip: "Switch which engine processes this run (Gemini, Claude, OpenAI-compatible / Local Ollama, or $0.00 Deterministic Offline)",
      app: this.app,
      value: cfg.provider || "gemini",
      options: [
        { value: "gemini", label: "Gemini" },
        { value: "anthropic", label: "Claude" },
        { value: "openai", label: "OpenAI / Local" },
        { value: "offline", label: "⚡ $0.00 Deterministic Offline" },
      ],
    });
    this.modelSel = mountTptAvionicsSelect(swWrap, {
      heading: "Active AI Model",
      tip: "Choose the active AI model (for local Ollama, only models installed on your machine are listed)",
      app: this.app,
      allowUnlistedValue: true,
      options: [],
    });
    this.btnFetchModels = swWrap.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "↻" });
    setObsTip(this.btnFetchModels, "Refresh the live list of available models from your active provider (or installed Ollama models)");
    swWrap.createSpan({ cls: "aa-edge-track-kicker", text: "AI ENGINE" });

    this.populateBatchModelSelect = async () => {
      const c = this.plugin.getLlmConfig();
      const prov = c.provider || "gemini";
      const isOffProv = prov === "offline";
      const isLocal = prov === "openai" && TriageCore.isLocalLLM(c);
      this.provSel.value = prov;
      if (isOffProv) {
        this.modelSel.setAvionicsOptions(
          [{ value: "deterministic-9slot", label: "Deterministic 9-Slot ($0.00)" }],
          "deterministic-9slot"
        );
        this.syncModeAffordances?.();
        return;
      }
      const seen = new Set();
      const modelOpts = [];
      const pushOpt = (id, label) => {
        const clean = String(id || "").trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        modelOpts.push({ value: clean, label: label || clean });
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
      const chosenVal = seen.has(nextCur) ? nextCur : (modelOpts[0]?.value || "");
      this.modelSel.setAvionicsOptions(modelOpts, chosenVal);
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
      if (this.delaySel) this.delaySel.value = c.provider === "offline" || TriageCore.isLocalLLM(c) ? "0" : "2000";
      this.syncModeAffordances?.();
      this.updatePreflightEstimate?.();
      if (this.statusLineEl) {
        this.statusLineEl.setText(
          c.provider === "offline"
            ? "Switched active engine to ⚡ $0.00 Deterministic Offline (zero network calls)."
            : `Switched active provider to ${c.provider} · ${c.model}.`
        );
      }
      if (c.provider === "openai" && TriageCore.isLocalLLM(c)) {
        fetchAndPopulate({ silent: true });
      }
    });
    this.modelSel.addEventListener("change", async () => {
      if (this.running) return;
      const m = this.modelSel.value;
      const prov = this.plugin.settings.provider || "gemini";
      if (prov === "offline") return;
      if (prov === "gemini") this.plugin.settings.geminiModel = m;
      else if (prov === "anthropic") this.plugin.settings.anthropicModel = m;
      else this.plugin.settings.openaiModel = m;
      await this.plugin.saveSettings();
      this.updatePreflightEstimate?.();
      if (this.statusLineEl) this.statusLineEl.setText(`Switched active model to ${prov} · ${m}.`);
    });
    this.btnFetchModels.addEventListener("click", () => fetchAndPopulate({ silent: false }));

    // Overall Progress & Green Completion Panel (compact 1-line Readiness + Pre-Flight strip while idle!)
    this.progPanelEl = contentEl.createDiv({ cls: "tpt-batch-prog-panel is-idle-compact" });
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
        const nearWhite = isTptNearWhiteHex(hex);
        const pill = slotWrap.createEl("button", { cls: `tpt-cat-pill${nearWhite ? " is-near-white" : ""}` });
        pill.type = "button";
        setCssVar(pill, "--tpt-pill-border", hex);
        const dot = pill.createSpan({ cls: `tpt-cat-dot${nearWhite ? " is-near-white" : ""}` });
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
    const btnObjAll = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-pill-link", text: "All" });
    setObsTip(btnObjAll, "Arm all active Research Objectives for this run");
    const btnObjNone = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-pill-link", text: "None" });
    setObsTip(btnObjNone, "Uncheck all Research Objectives (run 9-slot taxonomy extraction only)");
    this.btnPresetsObj = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "📚 Presets…" });
    setObsTip(this.btnPresetsObj, "Browse 5 zero-PII starter Methodology Packs (Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, Biomedical)");
    this.btnPresetsObj.addEventListener("click", () => {
      const prevIds = new Set(TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles).map((p) => p.id));
      this.plugin.openDisciplinePresetsModal((updated) => {
        this.renderObjectivesChips(updated, { autoSelectNew: true, prevIds });
      }, this.btnPresetsObj);
    });
    this.btnManageObj = objBtns.createEl("button", { type: "button", cls: "tpt-mini-btn", text: "⚙️ Manage…" });
    setObsTip(this.btnManageObj, "Open the full Research Objectives editor to create, edit, duplicate, archive, export, or import frameworks and Methodology Packs");
    const guideBtn = objBtns.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
    guideBtn.setAttribute("aria-label", "Show a visual diagram and worked example explaining how Pass 1 highlights connect to Pass 2 Research Objective synthesis");
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
      AporiaPipelineGuideUI.mountGuideQuestionIcon(guideBtn, 13);
    } else {
      guideBtn.textContent = "?";
    }
    setObsTip(guideBtn, "Show a visual diagram and worked example explaining how Pass 1 highlights connect to Pass 2 Research Objective synthesis");
    guideBtn.addEventListener("click", () => new ObjectivesGuideModal(this.app, (this.contentEl && this.contentEl.ownerDocument) || null).open());
    this.objWrapEl = objSub.createDiv({ cls: "tpt-batch-chips tpt-objectives-scroll" });
    const objResizeBar = objSub.createDiv({ cls: "tpt-obj-resize-handle" });
    objResizeBar.setAttribute("role", "separator");
    objResizeBar.setAttribute("aria-orientation", "horizontal");
    objResizeBar.setAttribute("aria-label", "Drag up or down to resize Research Objectives");
    setObsTip(objResizeBar, "Drag up or down to resize Research Objectives (double-click to reset auto-fit)");
    objResizeBar.createSpan({ cls: "tpt-obj-resize-grip" });
    this._bindObjectivesResizeAndGrow(objResizeBar);

    let activeObjectiveList = [];
    const syncObjCounter = () => {
      objLbl.setText(`🎯 Research Objectives / Project Lenses (${this.selectedProfileIds.size}/${activeObjectiveList.length} armed)`);
      if (this.queueCardEl) {
      this.queueCardEl.toggleClass("is-multi-queue", this.rows.length > 2);
    }
    this.updatePreflightEstimate();
    };

    this.renderObjectivesChips = (list, { autoSelectNew = false, prevIds = null } = {}) => {
      const norm = TriageCore.normalizeResearchProfiles(list).filter((p) => !p.archived);
      activeObjectiveList = norm;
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
      syncObjCounter();
      if (!norm.length) {
        this.objWrapEl.createSpan({
          cls: "tpt-modal-desc",
          text: "None configured yet — click “⚙️ Manage…” or “📚 Presets…” to add frameworks or working constructs.",
        });
        return;
      }
      for (const p of norm) {
        const pid = String(p.id || "");
        const isChecked = this.selectedProfileIds.has(pid);
        const chip = this.objWrapEl.createEl("label", { cls: `tpt-batch-chip${isChecked ? " is-armed" : ""}` });
        setCssVar(chip, "--tpt-obj-accent", p.color || "#FFD400");
        const cb = chip.createEl("input", { type: "checkbox" });
        cb.checked = isChecked;
        cb.disabled = this.running;
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedProfileIds.add(pid);
          else this.selectedProfileIds.delete(pid);
          chip.toggleClass("is-armed", cb.checked);
          syncObjCounter();
        });
        const pHex = p.color || "#FFD400";
        const sw = chip.createSpan({ cls: `tpt-swatch${isTptNearWhiteHex(pHex) ? " is-near-white" : ""}` });
        setCssVar(sw, "--tpt-swatch-color", pHex);
        const meta = [];
        const lCount = Array.isArray(p.lensEntries) ? p.lensEntries.length : (Array.isArray(p.lenses) ? p.lenses.length : 0);
        if (lCount) meta.push(`${lCount}L`);
        if (p.contextBrief) meta.push("primed");
        chip.createSpan({ cls: "tpt-obj-chip-name", text: `${p.name || p.id}${meta.length ? ` (${meta.join(", ")})` : ""}` });
      }
    };
    btnObjAll.addEventListener("click", () => {
      if (this.running) return;
      for (const p of activeObjectiveList) this.selectedProfileIds.add(String(p.id || ""));
      this.renderObjectivesChips(activeObjectiveList);
    });
    btnObjNone.addEventListener("click", () => {
      if (this.running) return;
      this.selectedProfileIds.clear();
      this.renderObjectivesChips(activeObjectiveList);
    });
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
        if (this.exportHtmlBriefCb && pack.batchDefaults?.outputs) {
          this.exportHtmlBriefCb.checked = Boolean(pack.batchDefaults.outputs.advisorBriefHtml);
        }
        if (this.exportDefenseQACb && pack.batchDefaults?.outputs) {
          this.exportDefenseQACb.checked = Boolean(pack.batchDefaults.outputs.defenseQADeck);
        }
        if (this.exportRefiQdaCb && pack.batchDefaults?.outputs) {
          this.exportRefiQdaCb.checked = Boolean(pack.batchDefaults.outputs.refiQdaBridge);
        }
        this._syncFromCommandCenter();
        this.syncActiveRecipeHighlight?.();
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
      }, this.btnManageObj);
    });

    // Lower Control Deck: Run Execution & 1-Click Recipes FIRST, followed by Structured Bento Deliverable Sub-Cards
    this.cfgEl = contentEl.createDiv({ cls: "tpt-lower-deck" });

    const runDeck = this.cfgEl.createDiv({ cls: "tpt-deck-section tpt-deck-run" });
    const runHeadRow = runDeck.createDiv({ cls: "tpt-deck-head-row" });
    runHeadRow.createDiv({ cls: "tpt-deck-label", text: "Run Execution & Quick Recipes" });
    const recipeBar = runHeadRow.createDiv({ cls: "tpt-recipe-bar" });
    recipeBar.createSpan({ cls: "tpt-recipe-kicker", text: "1-Click Preset:" });

    const row1 = runDeck.createDiv({ cls: "tpt-batch-cfg-row" });
    const modeLbl = row1.createDiv({ cls: "tpt-batch-field" });
    setObsTip(modeLbl, "Choose whether to run full Pass 1 + Pass 2, fast Pass 2 Re-Synthesize (reusing existing quotes), Inline Note Zing, Summary only, or $0.00 Offline Visuals");
    modeLbl.createSpan({ text: "Mode: " });
    this.modeSel = mountTptAvionicsSelect(modeLbl, {
      heading: "Run Execution Mode",
      app: this.app,
      options: [],
    });
    this.rebuildModeOptions(this.opts.modeHint || (allMarkdown ? "inline-only" : "summary+visuals"));

    const delayLbl = row1.createDiv({ cls: "tpt-batch-field" });
    const delayTip = `Pause duration inserted between consecutive ${itemPlural} to avoid cloud API rate limits (HTTP 429). Use 0s for local Ollama, 2s+ for cloud APIs.`;
    setObsTip(delayLbl, delayTip);
    delayLbl.createSpan({ text: "Pacing: " });
    this.delaySel = mountTptAvionicsSelect(delayLbl, {
      heading: "API Rate-Limit Pacing",
      tip: delayTip,
      app: this.app,
      value: cfg.provider === "offline" || TriageCore.isLocalLLM(cfg) ? "0" : "2000",
      options: [
        { value: "0", label: "0s (Local / Ollama)" },
        { value: "1000", label: `1s between ${itemPlural}` },
        { value: "2000", label: `2s between ${itemPlural} (Cloud)` },
        { value: "4000", label: "4s (Conservative)" },
      ],
    });

    this.skipCb = mountTptAvionicsRocker(row1, {
      label: allMarkdown ? "⏭ Skip already-triaged notes" : hasMarkdown ? "⏭ Skip already-triaged files" : "⏭ Skip already-triaged PDFs",
      checked: this.opts.skipTriagedDefault !== false,
      compact: true,
      tip: "When checked, full runs skip files that already have AI highlights, triage summaries, or visuals. Uncheck to re-run, or click 🎯 Re-Synthesize.",
    });
    this.skipLblTextEl = this.skipCb.labelEl || null;

    const outDeck = this.cfgEl.createDiv({ cls: "tpt-deck-section tpt-deck-outputs" });
    this.outDeckLabelEl = outDeck.createDiv({
      cls: "tpt-deck-label",
      text: hasMarkdown ? "Note Coding Style, Visual Books & Deliverables" : "Visual Books & Synthesis Deliverables",
    });

    // When only PDFs are queued, keep Markdown Coding Style & Live Preview discoverable via a compact toggle bar
    this.showMdStyleWhenPdfOnly = false;
    this.mdStyleToggleBarEl = outDeck.createDiv({ cls: "tpt-note-style-toggle-bar" });
    this.mdStyleToggleBarEl.hidden = hasMarkdown;
    this.mdStyleToggleBarEl.createSpan({
      cls: "tpt-muted",
      text: "📝 Markdown Coding Style & Live Preview (PDF-only queue — applies when .md notes are queued)",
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

    // Sub-Card A: Markdown Coding Style deck (shown automatically when >=1 Markdown note is queued, or on-demand for PDF-only queues)
    this.mdStyleSectionEl = outDeck.createDiv({ cls: "tpt-md-style-deck tpt-bento-subcard is-amber" });
    this.mdStyleSectionEl.hidden = !hasMarkdown && !this.showMdStyleWhenPdfOnly;
    {
      const mdRow = this.mdStyleSectionEl.createDiv({ cls: "tpt-batch-cfg-row tpt-md-style-row" });
      const stLbl = mdRow.createDiv({ cls: "tpt-batch-field" });
      setObsTip(stLbl, "How AI semantic highlights are styled directly inside Markdown notes");
      stLbl.createSpan({ text: "Style: " });
      this.mdStyleSel = mountTptAvionicsSelect(stLbl, {
        heading: "Markdown Highlighting Style",
        app: this.app,
        value: this.plugin.settings.mdHighlightStyle || "layered",
        options: [
          { value: "layered", label: "✨ Layered (Highlight + Underline)" },
          { value: "highlight", label: "🖍️ Highlights" },
          { value: "text", label: "🎨 Text Color" },
          { value: "underline", label: "🖊️ Underlines" },
        ],
      });

      const layModeLbl = mdRow.createDiv({ cls: "tpt-batch-field" });
      setObsTip(layModeLbl, "Same-Color underlines anchor phrases in the matching highlight color; Cross-Code underlines overlapping secondary categories in a contrasting color");
      layModeLbl.createSpan({ text: "Layered: " });
      this.mdLayeredSel = mountTptAvionicsSelect(layModeLbl, {
        heading: "Layered Underline Mode",
        app: this.app,
        value: this.plugin.settings.mdLayeredMode || "same-color",
        options: [
          { value: "same-color", label: "Same-Color Emphasis" },
          { value: "cross-code", label: "Cross-Category Dual-Code" },
        ],
      });
      const syncMdLayerVis = () => {
        layModeLbl.hidden = this.mdStyleSel.value !== "layered";
      };
      this.mdStyleSel.addEventListener("change", syncMdLayerVis);
      syncMdLayerVis();

      const denLbl = mdRow.createDiv({ cls: "tpt-batch-field" });
      setObsTip(denLbl, "Controls how much of each paragraph is highlighted (prevents rainbow walls of color)");
      denLbl.createSpan({ text: "Density: " });
      this.mdDensitySel = mountTptAvionicsSelect(denLbl, {
        heading: "Coding Density",
        app: this.app,
        value: this.plugin.settings.mdHighlightDensity || "balanced",
        options: [
          { value: "sparse", label: "Sparse (15–25%)" },
          { value: "balanced", label: "Balanced (30–45%)" },
          { value: "thorough", label: "Thorough (50–65%)" },
        ],
      });

      // Consistent 7-second Hover Sample Eye Icon beside Density (mirrors Note-Taker AI Zing bar)
      const eyeBtn = mdRow.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-batch-eye-btn", text: "👁" });
      setObsTip(eyeBtn, "Hover or click to pop up a 7-second Live Style Sample overlay (consistent with Note-Taker Zing bar)");

      // Spacious 2-Column Layout: Options stacked cleanly on the Left, Live Style Preview breathing on the Right
      const optPreviewGrid = this.mdStyleSectionEl.createDiv({ cls: "tpt-md-options-preview-grid" });
      const optionsCol = optPreviewGrid.createDiv({ cls: "tpt-md-options-col" });

      this.mdTipCb = mountTptAvionicsRocker(optionsCol, {
        label: "💬 Hover Rationales (tooltip category + reason)",
        checked: this.plugin.settings.mdIncludeTooltips !== false,
        compact: true,
        tip: "Embed AI category + rationale in each span's hover tooltip (title attribute) with zero visible prose clutter",
      });

      this.mdPermitLayerCb = mountTptAvionicsRocker(optionsCol, {
        label: "🔀 Layer Over Manual (preserve existing colors)",
        checked: !!this.plugin.settings.mdPermitLayering,
        compact: true,
        tip: "Allow AI coding to layer orthogonally (e.g., colored underline over manual highlight, or highlight inside manual text color) without modifying or deleting your existing manual highlights",
      });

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
            const slHex = sl.hex || "#FFD400";
            const chip = footEl.createSpan({ cls: "tpt-md-sample-key" });
            const dot = chip.createSpan({ cls: `tpt-swatch-dot${isTptNearWhiteHex(slHex) ? " is-near-white" : ""}` });
            setCssVar(dot, "--tpt-dot-color", slHex);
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

    const bentoOutGrid = outDeck.createDiv({ cls: "tpt-outputs-bento-grid" });

    // Sub-Card B: Visual Books & Diagram Topology
    this.visualsSubCardEl = bentoOutGrid.createDiv({ cls: "tpt-bento-subcard is-violet" });
    const visHead = this.visualsSubCardEl.createDiv({ cls: "tpt-subcard-head" });
    visHead.createSpan({ cls: "tpt-subcard-title", text: "🎨 Visual Books & Topology" });
    this.visualsModeHintEl = visHead.createSpan({ cls: "tpt-subcard-mode-pill", text: "Skipped in Inline-Only mode" });
    this.visualsModeHintEl.hidden = true;

    const row2 = this.visualsSubCardEl.createDiv({ cls: "tpt-batch-cfg-row" });
    this.excCb = mountTptAvionicsRocker(row2, {
      label: hasExcalidraw ? "🎨 Excalidraw (.excalidraw.md)" : "🎨 Excalidraw (not installed)",
      checked: hasExcalidraw ? this.plugin.settings.visualBookEnabledInPreview !== false : false,
      compact: true,
      tip: "Generate an editable Excalidraw Visual Book canvas (.excalidraw.md) in your vault",
    });

    this.pdfCb = mountTptAvionicsRocker(row2, {
      label: "📄 Vector PDF (.pdf)",
      checked: !hasExcalidraw ? true : !!this.plugin.settings.visualBookAlsoExportPdf,
      compact: true,
      tip: "Export a crisp, infinitely scalable single-page vector PDF Visual Book (.pdf) that opens natively in Obsidian",
    });

    const row2b = this.visualsSubCardEl.createDiv({ cls: "tpt-batch-cfg-row" });
    const layField = row2b.createDiv({ cls: "tpt-batch-field tpt-layout-field" });
    const layTxt = layField.createSpan({ text: "Layout:" });
    setObsTip(layTxt, "Click 👁 to visually preview Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck");
    this.layoutSel = mountTptAvionicsSelect(layField, {
      heading: "Visual Book Layout",
      app: this.app,
      value: this.plugin.settings.visualBookLayout || "bento",
      options: [
        { value: "bento", label: "Scholarly Bento" },
        { value: "radial", label: "Concept Hub" },
        { value: "flow", label: "Research Flow" },
        { value: "slides", label: "🎞️ Seminar Slide Deck (16:9)" },
      ],
    });
    const eyeBtn = layField.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-eye-btn", text: "👁" });
    eyeBtn.setAttribute("aria-label", "Preview Visual Book diagram layouts");
    const layoutPop = layField.createDiv({ cls: "tpt-layout-popover" });
    layoutPop.hidden = true;
    this.bindLayoutPreviewPopover(layField, layoutPop, eyeBtn);

    const thmLbl = row2b.createDiv({ cls: "tpt-batch-field" });
    setObsTip(thmLbl, "Choose Auto, Dark, Light, or unlocked Atelier Collector themes for Visual Books");
    thmLbl.createSpan({ text: "Theme: " });
    this.themeSel = mountTptAvionicsSelect(thmLbl, {
      heading: "Visual Book Theme",
      app: this.app,
      options: [],
    });
    this.populateThemeSelect = () => {
      if (!this.themeSel) return;
      const cur = this.themeSel.value || this.plugin.settings.visualBookTheme || "auto";
      const opts = this.plugin.getVisualBookThemeOptions({ shortAuto: true, currentTheme: cur });
      const valid = new Set(opts.map(([v]) => v));
      this.themeSel.setAvionicsOptions(
        opts.map(([value, label]) => ({ value, label })),
        valid.has(cur) ? cur : "auto"
      );
    };
    this.populateThemeSelect();

    const row2c = this.visualsSubCardEl.createDiv({ cls: "tpt-batch-cfg-row" });
    this.visKeyCb = mountTptAvionicsRocker(row2c, {
      label: "🎨 Embed Color Key",
      checked: !!this.plugin.settings.visualBookIncludeTaxonomyKey,
      compact: true,
      tip: "Embed a compact Color Taxonomy Key legend card inside generated Visual Books",
    });

    this.visBriefCb = mountTptAvionicsRocker(row2c, {
      label: "📋 Embed Objective Brief",
      checked: !!this.plugin.settings.visualBookIncludeObjectiveBrief,
      compact: true,
      tip: "Embed your Research Objective framework brief card inside generated Visual Books",
    });

    // Sub-Card C: Synthesis Reports, Living Matrix & Exchange Deliverables
    this.deliverablesSubCardEl = bentoOutGrid.createDiv({ cls: "tpt-bento-subcard is-cyan" });
    const delivHead = this.deliverablesSubCardEl.createDiv({ cls: "tpt-subcard-head" });
    delivHead.createSpan({ cls: "tpt-subcard-title", text: "📊 Reports, Matrix & Exchange Packages" });
    this.deliverablesModeHintEl = delivHead.createSpan({ cls: "tpt-subcard-mode-pill", text: "Optional batch exports" });
    this.deliverablesModeHintEl.hidden = true;

    const rowDocs = this.deliverablesSubCardEl.createDiv({ cls: "tpt-deliverables-grid" });
    this.saveReportCb = mountTptAvionicsRocker(rowDocs, {
      label: "📊 Triage Report (.md)",
      checked: this.plugin.settings.saveBatchReportMd !== false,
      compact: true,
      tip: "Automatically save a Full Batch Triage Run Report (.md) with model details, Self-Audit table, PRISMA scorecard, and reloadable Methodology Pack",
    });

    this.exportMatrixCb = mountTptAvionicsRocker(rowDocs, {
      label: "🗂️ Matrix (.base/.csv) + PRISMA",
      checked: this.plugin.settings.exportLiteratureMatrix !== false,
      compact: true,
      tip: "Emit Living Literature Matrix (.csv + Obsidian .base database) and vector PRISMA Screening Summary (.svg) in _Triage_Reports/",
    });

    this.hydrateFmCb = mountTptAvionicsRocker(rowDocs, {
      label: "🏷️ Hydrate Frontmatter",
      checked: this.plugin.settings.hydrateFrontmatter !== false,
      compact: true,
      tip: "Non-destructively upsert reading_tier, thesis, methods, findings_count, open_gaps & lens_alignment (customizable in YAML Property Map) into note YAML frontmatter",
    });

    this.exportHtmlBriefCb = mountTptAvionicsRocker(rowDocs, {
      label: "🌐 Advisor HTML Brief (.html)",
      checked: !!this.plugin.settings.exportAdvisorBriefHtml,
      compact: true,
      tip: "Save a 100% offline OLED dark-mode interactive Advisor / Committee HTML Brief (.html) with clickable slot filter pills, live search, PRISMA summary, and zoomable embedded SVG Visual Book",
    });

    this.exportDefenseQACb = mountTptAvionicsRocker(rowDocs, {
      label: "🎓 Defense Q&A (FSRS + .apkg)",
      checked: !!this.plugin.settings.exportDefenseQADeck,
      compact: true,
      tip: "Generate verbatim-grounded Qualifying Exam / Defense / Viva Q&A Deck (FSRS-4.5 Obsidian Spaced Repetition .md + native Anki .apkg + .tsv) anchored to surviving Pass 1 highlight IDs and page citations",
    });

    this.exportRefiQdaCb = mountTptAvionicsRocker(rowDocs, {
      label: "🔬 REFI-QDA (.qdpx + .csv)",
      checked: !!this.plugin.settings.exportRefiQdaBridge,
      compact: true,
      tip: "Save a standards-compliant REFI-QDA 1.0 project archive (.qdpx) for NVivo, ATLAS.ti, MAXQDA, and Taguette alongside a flat Coded Excerpts CSV (.csv) in _Triage_Reports/",
    });

    // Wire 1-Click Output Recipes & Mode-Aware Visual Affordances
    const recipeDefs = [
      {
        id: "minimal",
        label: "⚡ Minimal",
        tip: "Fastest pass: Inline Zing for notes (or Summary Note only for PDFs) with extra deliverable packages turned off",
        matches: () => {
          const wantMode = this.allMarkdown ? "inline-only" : "summary";
          return (
            this.modeSel?.value === wantMode &&
            !this.excCb?.checked &&
            !this.pdfCb?.checked &&
            !this.saveReportCb?.checked &&
            !this.exportMatrixCb?.checked &&
            Boolean(this.hydrateFmCb?.checked) &&
            !this.exportHtmlBriefCb?.checked &&
            !this.exportDefenseQACb?.checked &&
            !this.exportRefiQdaCb?.checked
          );
        },
        apply: () => {
          this.modeSel.value = this.allMarkdown ? "inline-only" : "summary";
          this.excCb.checked = false;
          this.pdfCb.checked = false;
          this.saveReportCb.checked = false;
          this.exportMatrixCb.checked = false;
          this.hydrateFmCb.checked = true;
          this.exportHtmlBriefCb.checked = false;
          this.exportDefenseQACb.checked = false;
          this.exportRefiQdaCb.checked = false;
        },
      },
      {
        id: "standard",
        label: "📚 Standard",
        tip: "Balanced scholarly defaults: Summary + Visual Book + Triage Report (.md) + Literature Matrix (.base/.csv) + Frontmatter",
        matches: () => {
          const wantMode = this.allMarkdown ? "inline+summary" : "summary+visuals";
          return (
            this.modeSel?.value === wantMode &&
            Boolean(this.excCb?.checked) === hasExcalidraw &&
            Boolean(this.pdfCb?.checked) === !hasExcalidraw &&
            !this.visKeyCb?.checked &&
            !this.visBriefCb?.checked &&
            Boolean(this.saveReportCb?.checked) &&
            Boolean(this.exportMatrixCb?.checked) &&
            Boolean(this.hydrateFmCb?.checked) &&
            !this.exportHtmlBriefCb?.checked &&
            !this.exportDefenseQACb?.checked &&
            !this.exportRefiQdaCb?.checked
          );
        },
        apply: () => {
          this.modeSel.value = this.allMarkdown ? "inline+summary" : "summary+visuals";
          this.excCb.checked = hasExcalidraw;
          this.pdfCb.checked = !hasExcalidraw;
          this.visKeyCb.checked = false;
          this.visBriefCb.checked = false;
          this.saveReportCb.checked = true;
          this.exportMatrixCb.checked = true;
          this.hydrateFmCb.checked = true;
          this.exportHtmlBriefCb.checked = false;
          this.exportDefenseQACb.checked = false;
          this.exportRefiQdaCb.checked = false;
        },
      },
      {
        id: "visual",
        label: "🎨 Visual + Brief",
        tip: "Presentation & committee ready: Excalidraw & Vector PDF Visual Books (with Color Key & Objective Brief) + Standalone OLED HTML Brief",
        matches: () => {
          const wantMode = this.allMarkdown ? "inline+summary" : "summary+visuals";
          return (
            this.modeSel?.value === wantMode &&
            Boolean(this.excCb?.checked) === hasExcalidraw &&
            Boolean(this.pdfCb?.checked) &&
            Boolean(this.visKeyCb?.checked) &&
            Boolean(this.visBriefCb?.checked) &&
            Boolean(this.saveReportCb?.checked) &&
            Boolean(this.exportMatrixCb?.checked) &&
            Boolean(this.hydrateFmCb?.checked) &&
            Boolean(this.exportHtmlBriefCb?.checked) &&
            !this.exportDefenseQACb?.checked &&
            !this.exportRefiQdaCb?.checked
          );
        },
        apply: () => {
          this.modeSel.value = this.allMarkdown ? "inline+summary" : "summary+visuals";
          this.excCb.checked = hasExcalidraw;
          this.pdfCb.checked = true;
          this.visKeyCb.checked = true;
          this.visBriefCb.checked = true;
          this.saveReportCb.checked = true;
          this.exportMatrixCb.checked = true;
          this.hydrateFmCb.checked = true;
          this.exportHtmlBriefCb.checked = true;
          this.exportDefenseQACb.checked = false;
          this.exportRefiQdaCb.checked = false;
        },
      },
      {
        id: "full",
        label: "🔬 Full & CAQDAS",
        tip: "Complete archival package: Visual Books + HTML Brief + FSRS-4.5 Anki Defense Q&A (.apkg) + REFI-QDA (.qdpx/.csv)",
        matches: () => {
          const wantMode = this.allMarkdown ? "inline+summary" : "summary+visuals";
          return (
            this.modeSel?.value === wantMode &&
            Boolean(this.excCb?.checked) === hasExcalidraw &&
            Boolean(this.pdfCb?.checked) &&
            Boolean(this.visKeyCb?.checked) &&
            Boolean(this.visBriefCb?.checked) &&
            Boolean(this.saveReportCb?.checked) &&
            Boolean(this.exportMatrixCb?.checked) &&
            Boolean(this.hydrateFmCb?.checked) &&
            Boolean(this.exportHtmlBriefCb?.checked) &&
            Boolean(this.exportDefenseQACb?.checked) &&
            Boolean(this.exportRefiQdaCb?.checked)
          );
        },
        apply: () => {
          this.modeSel.value = this.allMarkdown ? "inline+summary" : "summary+visuals";
          this.excCb.checked = hasExcalidraw;
          this.pdfCb.checked = true;
          this.visKeyCb.checked = true;
          this.visBriefCb.checked = true;
          this.saveReportCb.checked = true;
          this.exportMatrixCb.checked = true;
          this.hydrateFmCb.checked = true;
          this.exportHtmlBriefCb.checked = true;
          this.exportDefenseQACb.checked = true;
          this.exportRefiQdaCb.checked = true;
        },
      },
    ];
    this.recipeDefs = recipeDefs;
    this.recipeBtns = [];
    for (const rDef of recipeDefs) {
      const rBtn = recipeBar.createEl("button", { type: "button", cls: "tpt-mini-btn tpt-recipe-btn", text: rDef.label });
      setObsTip(rBtn, rDef.tip);
      rBtn.addEventListener("click", () => {
        if (this.running) return;
        rDef.apply();
        this.syncModeAffordances();
        this.updateQueueHeader();
        this.syncActiveRecipeHighlight();
      });
      this.recipeBtns.push({ id: rDef.id, btn: rBtn, def: rDef });
    }
    this.syncActiveRecipeHighlight = () => {
      const checked = (this.rows || []).filter((r) => r.checked);
      const isResynth = this.modeSel?.value === "resynthesize-objectives";
      const skipTriaged = !isResynth && !!this.skipCb?.checked;
      const activeRows = skipTriaged ? checked.filter((r) => !r.target.alreadyTriaged) : checked;
      const pdfRows = activeRows.filter((r) => r.target.kind !== "markdown");
      const noteRows = activeRows.filter((r) => r.target.kind === "markdown");
      const totalBytes = pdfRows.reduce((acc, r) => acc + Number(r.target.file?.stat?.size || 0), 0);
      const c = this.plugin.getLlmConfig();
      for (const rec of this.recipeBtns || []) {
        const matched = typeof rec.def?.matches === "function" ? rec.def.matches() : false;
        rec.btn.toggleClass("is-active", matched);
        rec.btn.setAttribute("aria-pressed", String(matched));
        if (rec.def) {
          const rMode = rec.id === "minimal"
            ? (this.allMarkdown ? "inline-only" : "summary")
            : (this.allMarkdown ? "inline+summary" : "summary+visuals");
          const rWantVis = rec.id !== "minimal";
          const rEst = TriageCore.estimateBatchPreflight({
            itemCount: activeRows.length,
            pdfCount: pdfRows.length,
            noteCount: noteRows.length,
            totalBytes,
            pagesPerChunk: this.plugin.settings.pagesPerChunk || 4,
            provider: c.provider,
            model: c.model,
            isLocal: TriageCore.isLocalLLM(c),
            delayMs: Number(this.delaySel?.value || 0),
            mode: rMode,
            wantVisuals: rWantVis,
            activeProfileCount: this.selectedProfileIds ? this.selectedProfileIds.size : 0,
          });
          setObsTip(rec.btn, `${rec.def.tip}\n(${rEst.summaryText})`);
        }
      }
    };
    for (const cbEl of [
      this.excCb,
      this.pdfCb,
      this.visKeyCb,
      this.visBriefCb,
      this.saveReportCb,
      this.exportMatrixCb,
      this.hydrateFmCb,
      this.exportHtmlBriefCb,
      this.exportDefenseQACb,
      this.exportRefiQdaCb,
    ]) {
      cbEl?.addEventListener("change", () => {
        this.updatePreflightEstimate();
        this.syncActiveRecipeHighlight();
      });
    }

    this.syncModeAffordances = () => {
      const m = this.modeSel?.value || "summary+visuals";
      const isResynth = m === "resynthesize-objectives";
      const isOffline = m === "offline-visuals";
      const isOffProv = (this.provSel?.value || this.plugin.settings.provider) === "offline";
      const skipVisuals = m === "inline-only" || m === "summary";
      if (this.skipCb && !this.running) this.skipCb.disabled = isResynth || isOffline;
      if (this.provSel) this.provSel.hidden = isOffline;
      if (this.modelSel) this.modelSel.hidden = isOffline || isOffProv;
      if (this.btnFetchModels) this.btnFetchModels.hidden = isOffline || isOffProv;
      if (this.offlineEnginePillEl) this.offlineEnginePillEl.hidden = !(isOffline || isOffProv);
      if (this.objCardEl) this.objCardEl.toggleClass("is-mode-muted", isOffline);
      if (this.visualsSubCardEl) {
        this.visualsSubCardEl.toggleClass("is-mode-muted", skipVisuals);
        if (this.visualsModeHintEl) {
          this.visualsModeHintEl.hidden = !skipVisuals;
          this.visualsModeHintEl.setText(m === "inline-only" ? "Skipped in Inline-Only" : "Skipped in Summary-Only");
        }
      }
      if (this.deliverablesSubCardEl) {
        this.deliverablesSubCardEl.toggleClass("is-mode-muted", isOffline);
        if (this.deliverablesModeHintEl) {
          this.deliverablesModeHintEl.hidden = !isOffline;
          this.deliverablesModeHintEl.setText("Visual Books only ($0.00)");
        }
      }
    };
    this.modeSel.addEventListener("change", () => {
      this.syncModeAffordances();
      this.updateQueueHeader();
      this.syncActiveRecipeHighlight();
    });
    this.delaySel.addEventListener("change", () => {
      this.updatePreflightEstimate();
      this.syncActiveRecipeHighlight();
    });
    this.syncModeAffordances();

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
    this.btnOpenReportCluster =
      typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function"
        ? AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
            this.btnOpenReport,
            async () => {
              if (!this.lastSavedReportPath) return;
              if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openObsidianFileTarget === "function") {
                await AporiaPipelineGuideUI.openObsidianFileTarget(this.app, this.lastSavedReportPath, { newWindow: true });
              } else {
                await this.app.workspace.openLinkText(this.lastSavedReportPath, "", "window");
              }
            },
            { title: "Open Triage Report in a floating pop-out window" }
          )
        : null;
    if (this.btnOpenReportCluster) this.btnOpenReportCluster.hidden = true;

    this.btnOpenMatrix = leftActs.createEl("button", { text: "🗂️ Open Matrix (.base)" });
    this.btnOpenMatrix.hidden = true;
    this.lastSavedBasePath = "";
    this.btnOpenMatrix.addEventListener("click", async () => {
      if (this.lastSavedBasePath) {
        await this.app.workspace.openLinkText(this.lastSavedBasePath, "", true);
      }
    });
    this.btnOpenMatrixCluster =
      typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function"
        ? AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
            this.btnOpenMatrix,
            async () => {
              if (!this.lastSavedBasePath) return;
              if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openObsidianFileTarget === "function") {
                await AporiaPipelineGuideUI.openObsidianFileTarget(this.app, this.lastSavedBasePath, { newWindow: true });
              } else {
                await this.app.workspace.openLinkText(this.lastSavedBasePath, "", "window");
              }
            },
            { title: "Open Literature Matrix (.base) in a floating pop-out window" }
          )
        : null;
    if (this.btnOpenMatrixCluster) this.btnOpenMatrixCluster.hidden = true;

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
      const realFiles = checkedRows.map((r) => r.target.file).filter((f) => f instanceof TFile);
      const zotRows = checkedRows.filter((r) => r.target.kind === "zotero-pdf" && r.target.zCtx);
      try {
        if (realFiles.length > 0) {
          const res = await this.plugin.runInteractiveClearAllTriage(
            realFiles,
            `${realFiles.length} selected queue ${this.itemNoun}${realFiles.length === 1 ? "" : "s"}`
          );
          if (res && !res.cancelled) {
            for (const r of checkedRows) {
              if (!(r.target.file instanceof TFile)) continue;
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
                : `No untouched AI triage outputs found for ${realFiles.length} selected ${this.itemNoun}(s).`
            );
          }
        }
        if (zotRows.length > 0 && typeof this.plugin.clearZoteroItemsTriageAssets === "function") {
          const clearedZ = await this.plugin.clearZoteroItemsTriageAssets(
            zotRows.map((r) => r.target.zCtx),
            `${zotRows.length} selected Zotero PDF${zotRows.length === 1 ? "" : "s"}`
          );
          if (clearedZ) {
            for (const r of zotRows) {
              r.target.alreadyTriaged = false;
              if (r.badgeEl) { r.badgeEl.remove(); r.badgeEl = null; }
              this.setRowState(r, "queued", "⏳ Queued", "Triage cleared — ready to re-run", 0);
            }
          }
        }
        this.updateQueueHeader();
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
    this.syncActiveRecipeHighlight?.();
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
    const fExt = String(t.file?.extension || "").toLowerCase();
    if (t.kind === "markdown" || fExt === "md") {
      const mdPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-md", text: "MD" });
      setObsTip(mdPill, "Markdown note");
    } else if (t.kind === "zotero-pdf") {
      const zPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-zotero", text: "ZOTERO PDF" });
      setObsTip(zPill, "Zotero Desk PDF attachment (connected via Zotero Desk / Local API)");
    } else if (fExt === "epub") {
      const epPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-epub", text: "EPUB" });
      setObsTip(epPill, "EPUB book archive");
    } else if (fExt === "vtt" || fExt === "srt") {
      const trPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-transcript", text: fExt.toUpperCase() });
      setObsTip(trPill, "Timestamped audio/video transcript");
    } else if (fExt === "html" || fExt === "htm") {
      const htPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-html", text: "HTML" });
      setObsTip(htPill, "HTML web snapshot");
    } else {
      const pdfPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-pdf", text: "PDF" });
      setObsTip(pdfPill, "Vault PDF document");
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
      if (rec.auditInfo) openTptModalInHost(new AuditDetailsModal(this.app, t.file.basename, rec.auditInfo), auditBtnEl);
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
        renderTptModalHeader(m, `Batch Error Details — ${info.title}`);
        const pre = m.contentEl.createEl("pre", { cls: "tpt-err-pre", text: report });
        pre.setAttribute("tabindex", "0");
        const acts = m.contentEl.createDiv({ cls: "tpt-modal-actions" });
        const copyErrBtn = acts.createEl("button", { text: "Copy Error Details" });
        copyErrBtn.addEventListener("click", async () => {
          try {
            const ok = await copyTextInHost(copyErrBtn, report);
            new Notice(ok ? "Copied batch error details to clipboard." : "Clipboard unavailable.");
          } catch (_) {}
        });
        acts.createEl("button", { cls: "mod-cta", text: "Close" }).addEventListener("click", () => m.close());
      };
      openTptModalInHost(m, errBtnEl);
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
          text: 'Queue is empty. Click "+ Add to Triage…" above to add PDFs, Markdown notes, EPUBs, transcripts, or folders.',
        });
      }
      this.syncQueueCapabilities();
      if (this.statusLineEl) {
        this.statusLineEl.setText(
          this.rows.length
            ? `Queue updated — ${this.rows.length} ${this.rows.length === 1 ? this.itemNoun : `${this.itemNoun}s`} ready.`
            : "Queue is empty — click + Add to Triage… to add files."
        );
      }
    });
    this.rows.push(rec);
    return rec;
  }

  rebuildModeOptions(preferredVal) {
    if (!this.modeSel) return;
    const prev = preferredVal || this.modeSel.value;
    const modeOptions = this.allMarkdown
      ? [
          ["inline-only", "✨ Inline Markdown Highlights Only (Zing Notes)"],
          ["inline+summary", "✨ Inline Highlights + Summary Callout / Visuals"],
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
        ]
      : this.hasMarkdown
      ? [
          ["inline-only", "✨ Inline Markdown Highlights Only (Zing Notes)"],
          ["inline+summary", "✨ Inline Highlights + Summary Callout / Visuals"],
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
          ["offline-visuals", "🎨 Offline Visual Books ($0.00 Zero AI — Existing Highlights)"],
        ]
      : [
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Summary Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
          ["offline-visuals", "🎨 Offline Visual Books ($0.00 Zero AI — Existing Highlights)"],
        ];
    const valid = modeOptions.some(([v]) => v === prev);
    const chosen = valid ? prev : this.allMarkdown ? "inline-only" : "summary+visuals";
    this.modeSel.setAvionicsOptions(
      modeOptions.map(([value, label]) => ({ value, label })),
      chosen
    );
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
        `Taxonomy Triage (${targets.length} ${targets.length === 1 ? this.itemNoun : itemPlural})`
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
    const MULTI_EXTS = new Set(["epub", "vtt", "srt", "html", "htm"]);
    const pdfs = this.plugin.collectAllVaultPdfs().sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));
    const mds = this.app.vault
      .getMarkdownFiles()
      .filter((f) => !/\.excalidraw\.md$/i.test(f.path))
      .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));
    const allVaultFiles = typeof this.app.vault.getFiles === "function" ? this.app.vault.getFiles() : [];
    const mediaFiles = allVaultFiles
      .filter((f) => f && MULTI_EXTS.has(String(f.extension || "").toLowerCase()))
      .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));

    const folderCounts = new Map();
    const bumpFolder = (file, kind) => {
      let cur = file.parent;
      while (cur && cur.path && cur.path !== "/") {
        let entry = folderCounts.get(cur.path);
        if (!entry) {
          entry = { folder: cur, pdfs: 0, mds: 0, media: 0 };
          folderCounts.set(cur.path, entry);
        }
        if (kind === "pdf") entry.pdfs++;
        else if (kind === "md") entry.mds++;
        else entry.media++;
        cur = cur.parent;
      }
    };
    for (const f of pdfs) bumpFolder(f, "pdf");
    for (const f of mds) bumpFolder(f, "md");
    for (const f of mediaFiles) bumpFolder(f, "media");
    const folderItems = [...folderCounts.values()]
      .sort((a, b) => a.folder.path.localeCompare(b.folder.path))
      .map(({ folder, pdfs: pN, mds: mN, media: xN }) => {
        const parts = [];
        if (pN) parts.push(`${pN} PDF${pN === 1 ? "" : "s"}`);
        if (mN) parts.push(`${mN} note${mN === 1 ? "" : "s"}`);
        if (xN) parts.push(`${xN} EPUB/media`);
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
    const mediaItems = mediaFiles.map((f) => {
      const ext = String(f.extension || "").toUpperCase();
      const icon = ext === "EPUB" ? "📗" : ext === "HTML" || ext === "HTM" ? "🌐" : "🎙️";
      return {
        id: f.path,
        kind: "media",
        icon,
        title: f.basename,
        subtitle: `${f.parent?.path && f.parent.path !== "/" ? f.parent.path : "Vault root"} · ${ext}`,
        file: f,
      };
    });

    const existingIds = this.rows.map((r) => r.target.file.path);
    const filterTabs = [
      { id: "all", label: `All (${pdfItems.length + mdItems.length + mediaItems.length})`, tip: "Show all vault PDFs, Markdown notes, EPUBs, transcripts, and HTML snapshots" },
      { id: "pdf", label: `📄 PDFs (${pdfItems.length})`, tip: "Show only PDF documents (excludes generated Visual Book PDFs)" },
      { id: "md", label: `📝 Notes (.md) (${mdItems.length})`, tip: "Show only Markdown notes (excludes .excalidraw.md canvases)" },
    ];
    if (mediaItems.length > 0) {
      filterTabs.push({ id: "media", label: `🎙️ EPUB / Media (${mediaItems.length})`, tip: "Show EPUB books, VTT/SRT transcripts, and HTML web snapshots" });
    }
    filterTabs.push({ id: "folder", label: `📁 Folders (${folderItems.length})`, tip: "Pick an entire folder to queue all supported files inside it" });

    const picker = new MultiSelectContextSourceModal(this.app, {
      title: "➕ Add PDFs, Notes, EPUBs, or Folders to Triage Queue",
      placeholder: "Search vault PDFs, Markdown notes, EPUBs, transcripts, or folders…",
      subtitleText:
        "Filter by All, PDFs, Notes (.md), EPUB/Media, or Folders. Select multiple items (Click, Ctrl/Cmd+Click, or Shift+Click) and click + Add Selected to queue them without closing.",
      attachedBadgeText: "✓ In Queue",
      attachedCountLabel: "in queue",
      emptyText: "No matching PDFs, Markdown notes, EPUBs, transcripts, or folders found.",
      hintText: "Drag bottom-right corner of list to expand · Double-click any item to add immediately",
      commitVerb: "Added",
      commitTargetName: "Triage Queue",
      existingIds,
      hostDoc: (this.btnAddToQueue && this.btnAddToQueue.ownerDocument) || (this.contentEl && this.contentEl.ownerDocument) || null,
      filterTabs,
      onSearch: async (q, filterId) => {
        const terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
        let pool;
        if (filterId === "pdf") pool = pdfItems;
        else if (filterId === "md") pool = mdItems;
        else if (filterId === "media") pool = mediaItems;
        else if (filterId === "folder") pool = folderItems;
        else {
          pool = [...pdfItems, ...mdItems, ...mediaItems].sort(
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
          if (ext !== "pdf" && ext !== "md" && !MULTI_EXTS.has(ext)) return;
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
              : MULTI_EXTS.has(ext)
              ? Object.assign({ kind: "multimodal" }, this.plugin.detectPdfTriageState(f))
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
    });
    openTptModalInHost(picker, this.btnAddToQueue);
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
    const modeVal = this.modeSel?.value || "";
    const isResynth = modeVal === "resynthesize-objectives";
    const isOffline = modeVal === "offline-visuals";
    const skipTriaged = !isResynth && !isOffline && !!this.skipCb?.checked;
    const effectiveNormal = skipTriaged ? untriaged : checked.length;

    const noun = this.itemNoun || "PDF";
    const plural = (n) => `${n} ${noun}${n === 1 ? "" : "s"}`;
    const extra = isOffline
      ? " ($0.00 Zero AI — building Visual Books from existing text/annotations)"
      : isResynth
      ? " (reusing existing highlights — Pass 2 synthesis only)"
      : skipTriaged && triaged > 0 && untriaged === 0
      ? ` (all ${triaged} already triaged — click 🎯 Re-Synthesize below or uncheck Skip)`
      : skipTriaged && triaged > 0
      ? ` (${untriaged} untriaged · ${triaged} triaged will be skipped)`
      : "";
    this.queueCountEl.setText(`Queue: ${checked.length} of ${this.rows.length} ${noun}(s) selected${extra}`);

    if (!this.running) {
      if (isOffline) {
        if (this.btnResynth) this.btnResynth.hidden = true;
        this.btnStart.className = "mod-cta";
        this.btnStart.setText(`🎨 Build Visual Books (${plural(checked.length)})`);
        this.btnStart.disabled = checked.length === 0;
        setObsTip(this.btnStart, "Build Visual Books offline with zero AI API calls ($0.00)");
      } else if (isResynth) {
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
    if (this.queueCardEl) {
      this.queueCardEl.toggleClass("is-multi-queue", this.rows.length > 2);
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
      wantVisuals: Boolean(this.excCb?.checked || this.pdfCb?.checked),
      activeProfileCount: this.selectedProfileIds ? this.selectedProfileIds.size : 0,
    });
    this.preflightEl.setText(est.summaryText);
    this.syncActiveRecipeHighlight?.();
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

  buildLayoutSchematicSVG(layoutKey, ownerDoc = null) {
    const targetDoc =
      ownerDoc ||
      (this.contentEl && this.contentEl.ownerDocument) ||
      (typeof document !== "undefined" ? document : null);
    return buildTptLayoutSchematicSVG(layoutKey, targetDoc);
  }

  _bindObjectivesResizeAndGrow(handleEl) {
    if (!handleEl || !this.objWrapEl || !this.objCardEl) return;
    const doc = this.hostDoc || handleEl.ownerDocument || document;
    const win = doc.defaultView || window;
    let manualHeight = null;
    let activeCleanup = null;

    const applyManualHeight = (px) => {
      const clamped = Math.max(68, Math.min(680, Math.round(px)));
      manualHeight = clamped;
      if (this.plugin) this.plugin._sessionObjectivesCardHeight = clamped;
      this.objWrapEl.style.height = `${clamped}px`;
      this.objWrapEl.style.minHeight = `${clamped}px`;
      this.objWrapEl.style.maxHeight = `${clamped}px`;
      this.objWrapEl.style.flex = `0 0 ${clamped}px`;
      this.objCardEl.style.flex = "0 0 auto";
    };

    const resetAutoGrow = () => {
      manualHeight = null;
      if (this.plugin) this.plugin._sessionObjectivesCardHeight = null;
      this.objWrapEl.style.height = "";
      this.objWrapEl.style.minHeight = "";
      this.objWrapEl.style.maxHeight = "";
      this.objWrapEl.style.flex = "";
      this.objCardEl.style.flex = "";
    };

    if (this.plugin && Number.isFinite(this.plugin._sessionObjectivesCardHeight) && this.plugin._sessionObjectivesCardHeight >= 68) {
      applyManualHeight(this.plugin._sessionObjectivesCardHeight);
    }

    const onPointerDown = (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (activeCleanup) activeCleanup();
      const curDoc = handleEl.ownerDocument || document;
      const curWin = curDoc.defaultView || window;
      const startY = ev.clientY;
      const startH = this.objWrapEl.getBoundingClientRect().height || 108;
      handleEl.addClass("is-dragging");
      try {
        if (typeof handleEl.setPointerCapture === "function" && ev.pointerId != null) {
          handleEl.setPointerCapture(ev.pointerId);
        }
      } catch (_) {}

      const onMove = (mev) => {
        applyManualHeight(startH + (mev.clientY - startY));
      };
      const finish = () => {
        handleEl.removeClass("is-dragging");
        curWin.removeEventListener("pointermove", onMove, true);
        curWin.removeEventListener("pointerup", finish, true);
        curWin.removeEventListener("pointercancel", finish, true);
        curWin.removeEventListener("blur", finish);
        activeCleanup = null;
        if (this.modalEl) {
          lastModalH = this.modalEl.getBoundingClientRect().height;
        }
      };
      activeCleanup = finish;
      curWin.addEventListener("pointermove", onMove, true);
      curWin.addEventListener("pointerup", finish, true);
      curWin.addEventListener("pointercancel", finish, true);
      curWin.addEventListener("blur", finish);
    };

    handleEl.addEventListener("pointerdown", onPointerDown);
    handleEl.addEventListener("dblclick", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      resetAutoGrow();
    });

    let lastModalH = 0;
    let ro = null;
    if (this.modalEl && typeof win.ResizeObserver === "function") {
      ro = new win.ResizeObserver((entries) => {
        const rectH = entries?.[0]?.contentRect?.height || this.modalEl?.getBoundingClientRect?.().height || 0;
        if (!rectH) return;
        if (lastModalH > 0 && manualHeight != null && !activeCleanup) {
          const delta = Math.round(rectH - lastModalH);
          if (Math.abs(delta) >= 2) {
            applyManualHeight(manualHeight + delta);
          }
        }
        lastModalH = rectH;
      });
      ro.observe(this.modalEl);
    }

    this._cleanupObjectivesResize = () => {
      if (activeCleanup) activeCleanup();
      if (ro) {
        try { ro.disconnect(); } catch (_) {}
        ro = null;
      }
      handleEl.removeEventListener("pointerdown", onPointerDown);
    };
  }

  bindLayoutPreviewPopover(field, pop, eyeBtn) {
    const specs = [
      { key: "bento", name: "Scholarly Bento", desc: "Structured multi-column grid of color-coded cards. Best for fast scanning & balanced summaries." },
      { key: "radial", name: "Concept Hub", desc: "Central thesis node radiating spokes to evidence clusters. Best for theory & conceptual mapping." },
      { key: "flow", name: "Research Flow", desc: "Left-to-right pipeline (Context → Methods → Findings → Gaps). Best for empirical studies." },
      { key: "slides", name: "Seminar Slide Deck", desc: "Paginated 5-slide 16:9 committee PDF + Marp Slides .md (Thesis, Methods, Findings, Gaps, Why It Matters)." },
    ];
    let hideTimer = null;
    let dismissCleanup = null;
    const getLiveDoc = () => this.hostDoc || (eyeBtn && eyeBtn.ownerDocument) || (field && field.ownerDocument) || document;
    const getLiveWin = () => getLiveDoc().defaultView || window;

    const detachDismiss = () => {
      if (typeof dismissCleanup === "function") {
        try { dismissCleanup(); } catch (_) {}
        dismissCleanup = null;
      }
    };
    const hideNow = () => {
      if (hideTimer) {
        getLiveWin().clearTimeout(hideTimer);
        hideTimer = null;
      }
      detachDismiss();
      pop.hidden = true;
      eyeBtn?.removeClass?.("is-active");
    };
    this._hideLayoutPopover = () => {
      hideNow();
      try { pop.remove(); } catch (_) {}
    };

    const positionPopover = () => {
      const liveDoc = getLiveDoc();
      const liveWin = getLiveWin();
      if (pop.ownerDocument !== liveDoc && typeof liveDoc.adoptNode === "function") {
        try { liveDoc.adoptNode(pop); } catch (_) {}
      }
      if (pop.parentNode !== liveDoc.body) {
        liveDoc.body.appendChild(pop);
      }
      const anchor = (eyeBtn || field).getBoundingClientRect();
      const modalRect = (this.modalEl || this.contentEl || field).getBoundingClientRect();
      const vw = liveWin.innerWidth || 1024;
      const vh = liveWin.innerHeight || 768;
      const maxW = Math.min(640, Math.max(280, vw - 24));
      pop.style.width = `${maxW}px`;
      const pw = pop.offsetWidth || maxW;
      const ph = pop.offsetHeight || 204;

      let left = Math.max(modalRect.left + 12, anchor.left - 80);
      if (modalRect.width >= pw + 24 && left + pw > modalRect.right - 12) {
        left = modalRect.right - pw - 12;
      }
      left = Math.max(12, Math.min(vw - pw - 12, left));

      let top = anchor.top - ph - 10;
      if (top < 12) {
        top = Math.min(vh - ph - 12, anchor.bottom + 8);
      }
      top = Math.max(12, top);

      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    };

    const render = () => {
      const cur = this.layoutSel?.value || "bento";
      pop.empty();
      const hdr = pop.createDiv({ cls: "tpt-layout-pop-title" });
      hdr.createSpan({ text: "Visual Book Diagram Layouts (click any style to select)" });
      const closeBtn = hdr.createEl("button", { type: "button", cls: "tpt-batch-eye-close", text: "×" });
      closeBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        hideNow();
      });
      const grid = pop.createDiv({ cls: "tpt-layout-pop-grid" });
      for (const sp of specs) {
        const card = grid.createDiv({ cls: `tpt-layout-card${sp.key === cur ? " is-selected" : ""}` });
        card.appendChild(this.buildLayoutSchematicSVG(sp.key, card.ownerDocument));
        card.createDiv({ cls: "tpt-layout-card-name", text: (sp.key === cur ? "✓ " : "") + sp.name });
        card.createDiv({ cls: "tpt-layout-card-desc", text: sp.desc });
        card.addEventListener("click", () => {
          if (this.running) return;
          if (this.layoutSel) this.layoutSel.value = sp.key;
          render();
          hideNow();
        });
      }
    };
    const show = () => {
      const liveDoc = getLiveDoc();
      const liveWin = getLiveWin();
      if (hideTimer) {
        liveWin.clearTimeout(hideTimer);
        hideTimer = null;
      }
      render();
      positionPopover();
      pop.hidden = false;
      eyeBtn?.addClass?.("is-active");
      positionPopover();
      detachDismiss();
      const onOutside = (pev) => {
        const t = pev && pev.target;
        if (t && (pop.contains(t) || (eyeBtn && eyeBtn.contains(t)))) return;
        hideNow();
      };
      const onEsc = (kev) => {
        if (kev && kev.key === "Escape" && !pop.hidden) {
          if (kev.defaultPrevented) return;
          if (liveDoc.querySelector(".aa-cart-lightbox-backdrop, .aa-cart-drawer-backdrop, body > .menu")) return;
          const openModals = liveDoc.querySelectorAll(".modal-container");
          const ownModal = eyeBtn && typeof eyeBtn.closest === "function" ? eyeBtn.closest(".modal-container") : null;
          if (openModals.length && ownModal && openModals[openModals.length - 1] !== ownModal) return;
          kev.preventDefault();
          kev.stopPropagation();
          if (typeof kev.stopImmediatePropagation === "function") kev.stopImmediatePropagation();
          hideNow();
        }
      };
      const onReflow = (rev) => {
        if (rev && rev.target && pop.contains(rev.target)) return;
        hideNow();
      };
      liveDoc.addEventListener("pointerdown", onOutside, true);
      liveWin.addEventListener("keydown", onEsc, true);
      liveDoc.addEventListener("scroll", onReflow, true);
      liveWin.addEventListener("resize", onReflow);
      liveWin.addEventListener("blur", onReflow);
      dismissCleanup = () => {
        liveDoc.removeEventListener("pointerdown", onOutside, true);
        liveWin.removeEventListener("keydown", onEsc, true);
        liveDoc.removeEventListener("scroll", onReflow, true);
        liveWin.removeEventListener("resize", onReflow);
        liveWin.removeEventListener("blur", onReflow);
      };
    };
    const hideLater = () => {
      const liveWin = getLiveWin();
      if (hideTimer) liveWin.clearTimeout(hideTimer);
      hideTimer = liveWin.setTimeout(() => { hideNow(); }, 200);
    };
    eyeBtn.addEventListener("mouseenter", show);
    eyeBtn.addEventListener("mouseleave", hideLater);
    pop.addEventListener("mouseenter", () => {
      const liveWin = getLiveWin();
      if (hideTimer) {
        liveWin.clearTimeout(hideTimer);
        hideTimer = null;
      }
    });
    pop.addEventListener("mouseleave", hideLater);
    eyeBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (pop.hidden) show();
      else hideNow();
    });
    this.layoutSel.addEventListener("change", () => {
      if (!pop.hidden) {
        render();
        positionPopover();
      }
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
      const targetDoc =
        (this.completeBannerEl && this.completeBannerEl.ownerDocument) ||
        (typeof document !== "undefined" ? document : null);
      const targetWin = (targetDoc && targetDoc.defaultView) || (typeof window !== "undefined" ? window : null);
      if (targetDoc && typeof targetDoc.createElementNS === "function") {
        const NS = "http://www.w3.org/2000/svg";
        const svg = targetDoc.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 360 44");
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("class", "tpt-milestone-svg");
        const path = targetDoc.createElementNS(NS, "path");
        path.setAttribute("d", "M 12 32 L 78 12 L 154 28 L 236 10 L 312 26 L 348 14");
        path.setAttribute("class", "tpt-milestone-path");
        svg.appendChild(path);
        for (const [cx, cy] of [[12, 32], [78, 12], [154, 28], [236, 10], [312, 26], [348, 14]]) {
          const star = targetDoc.createElementNS(NS, "circle");
          star.setAttribute("cx", String(cx));
          star.setAttribute("cy", String(cy));
          star.setAttribute("r", "2.4");
          star.setAttribute("class", "tpt-milestone-star");
          svg.appendChild(star);
        }
        this.completeBannerEl.appendChild(svg);
        const timerFn =
          targetWin && typeof targetWin.setTimeout === "function"
            ? targetWin.setTimeout.bind(targetWin)
            : typeof setTimeout === "function"
            ? setTimeout
            : null;
        if (timerFn) {
          timerFn(() => {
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

    const mode = this.modeSel.value || (this.allMarkdown ? "inline-only" : "summary+visuals");
    const isOfflineVisualsOnly = mode === "offline-visuals";
    let cfg = this.plugin.getLlmConfig();
    const isDeterministicEngine = cfg.provider === "offline";
    const isOffline = isOfflineVisualsOnly || isDeterministicEngine;
    if (!isOffline) {
      try {
        this.plugin.ensureLlmReady(cfg);
      } catch (e) {
        new Notice(e.message);
        this.statusLineEl.setText(e.message);
        if (this.progPanelEl) this.progPanelEl.removeClass("is-idle-compact");
        return;
      }
    }

    const isResynth = mode === "resynthesize-objectives";
    const isInlineOnly = mode === "inline-only";
    const isInlineAndSummary = mode === "inline+summary";
    const delayMs = isOffline ? 0 : Math.max(0, Number(this.delaySel.value || 0) || 0);
    const skipTriaged = !isResynth && !isOfflineVisualsOnly && !!this.skipCb.checked;
    let genExc = !isInlineOnly && mode !== "summary" && !!this.excCb.checked;
    let genPdf = !isInlineOnly && mode !== "summary" && !!this.pdfCb.checked;
    if ((mode === "visuals" || isOfflineVisualsOnly) && !genExc && !genPdf) {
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
    const includeSlots = [...this.selectedSlots].map(String);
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

    if (this.progPanelEl) this.progPanelEl.removeClass("is-idle-compact");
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
    const completedZoteroItems = [];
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
    if (this.btnOpenReportCluster) this.btnOpenReportCluster.hidden = true;
    if (this.btnOpenMatrix) this.btnOpenMatrix.hidden = true;
    if (this.btnOpenMatrixCluster) this.btnOpenMatrixCluster.hidden = true;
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
                await this.plugin.hydrateNoteFrontmatter(mdFile, Object.assign({}, mRow, {
                  author: mdNoteMeta.author || "",
                  authors: Array.isArray(mdNoteMeta.authors) ? mdNoteMeta.authors : [],
                }));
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

          if (r.target.kind === "zotero-pdf" && r.target.zCtx) {
            const zCtx = r.target.zCtx;
            this.setRowState(r, "running", "🔄 Reading PDF…", "Fetching PDF from Zotero Desk / Local API", 10);
            let cached = await this.plugin.readZoteroDeskPdf(zCtx);
            if (!cached?.arrayBuffer) {
              cached = await this.plugin.readZotFlowPdfFromIndexedDB(zCtx);
            }
            const attKey = cached?.attKey || zCtx.attachmentKey || (zCtx.attachmentOnly ? zCtx.key : "");
            const docTitle = cached?.title || zCtx.title || pdfFile.basename;
            const libPrefix = String(zCtx.libraryScope || cached?.libraryScope || "users/0");
            const zPrefix = libPrefix.startsWith("groups/") ? libPrefix : "library";
            const existingNote = zCtx.notePath
              ? this.app.vault.getAbstractFileByPath(zCtx.notePath)
              : null;
            const targetNoteFile = existingNote instanceof TFile ? existingNote : null;
            if (!cached?.arrayBuffer && !isResynth) {
              throw new Error("PDF binary not available locally via Zotero Desk. Ensure Zotero Desktop (:23119) or local storage is accessible.");
            }
            let zPages = [];
            let zPlan = null;
            if (isResynth && targetNoteFile) {
              this.setRowState(r, "running", "🔄 Reusing…", "Reading existing verified highlights from Literature Note", 25);
              zPlan = await this.plugin.buildPlanFromCompanionNote(targetNoteFile, taxonomy);
            }
            if (!zPlan || !zPlan.highlights || !zPlan.highlights.length) {
              if (isResynth) {
                this.totals.skipped++;
                this.totals.done++;
                this.setRowState(r, "skipped", "⏭ Skipped", "No existing summary highlights in Literature Note to re-synthesize", 100);
                reportItems.push({ title: docTitle, status: "skipped", error: "No existing highlights", pagesScanned: 0, verified: 0, skipped: 0 });
                this.updateTotalsUI();
                this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
                continue;
              }
              zPages = await this.plugin.extractPagesWithFallback(null, cached.arrayBuffer, {
                cfg,
                onStatus: (msg) => this.setRowState(r, "running", "🔄 OCR…", msg, 14),
                isCancelled: () => this.cancelled,
              });
              const tc = TriageCore.hasExtractableText(zPages);
              if (!tc.hasText) {
                this.totals.skipped++;
                this.totals.done++;
                this.setRowState(r, "skipped", "⏭ No Text", "Scanned/image-only PDF (no extractable text layer)", 100);
                reportItems.push({ title: docTitle, status: "skipped", error: "No text layer", pagesScanned: zPages.length, verified: 0, skipped: 0 });
                this.updateTotalsUI();
                this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
                continue;
              }
              if (isOffline) {
                this.setRowState(r, "running", "🎨 Offline…", "Running $0.00 deterministic 9-slot offline extraction", 45);
                zPlan = TriageCore.runDeterministicOfflineTriage({
                  pages: zPages,
                  taxonomy,
                  activeProfiles,
                  maxHighlights: 36,
                });
              } else {
                zPlan = await TriageCore.runTriage({
                  pages: zPages,
                  taxonomy,
                  opts: Object.assign(
                    TriageCore.effectiveChunkOpts(cfg, {
                      pagesPerChunk: this.plugin.settings.pagesPerChunk,
                      overlapPages: this.plugin.settings.overlapPages,
                      maxCharsPerChunk: this.plugin.settings.maxCharsPerChunk,
                      maxPerPage: this.plugin.settings.maxPerPage,
                      skipReferences: this.plugin.settings.skipReferences !== false,
                    }),
                    {
                      activeProfiles,
                      outputLanguage: this.plugin.settings.outputLanguage || "match-source",
                      includeGloss: this.plugin.settings.crossLingualGloss !== false,
                    }
                  ),
                  isCancelled: () => this.cancelled,
                  onProgress: ({ chunkIndex, totalChunks }) => {
                    const pct = 15 + Math.round(((chunkIndex + 1) / Math.max(1, totalChunks)) * 45);
                    this.setRowState(r, "running", `🔄 Chunk ${chunkIndex + 1}/${totalChunks}`, `Verifying verbatim passages (${chunkIndex + 1}/${totalChunks})`, pct);
                    this.setOverallProgress(Math.min(99, Math.round(((i + pct / 100) / queue.length) * 100)));
                  },
                  llm: (prompt) =>
                    this.plugin.callLlmSafely(cfg, prompt, {
                      isCancelled: () => this.cancelled,
                      onRetry: ({ attempt, maxRetries, delayMs: rDelay, status }) => {
                        const sec = Math.max(1, Math.round((rDelay || 0) / 1000));
                        this.setRowState(r, "running", `⏳ Retry ${attempt}/${maxRetries}`, `HTTP ${status || "net"} — waiting ${sec}s`, 30);
                      },
                    }),
                });
              }
            }
            if (!zPlan || !zPlan.highlights || !zPlan.highlights.length) {
              this.totals.skipped++;
              this.totals.done++;
              this.setRowState(r, "skipped", "⏭ Skipped", "0 passages passed verbatim verification", 100);
              reportItems.push({ title: docTitle, status: "skipped", error: "0 verified passages", pagesScanned: zPages.length, verified: 0, skipped: 0 });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }
            let zSynth = { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [] };
            const wantZVis = Boolean(genExc || genPdf);
            if (!isOffline && ((wantZVis && this.plugin.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0)) {
              this.setRowState(r, "running", "🔄 Synthesizing…", "Synthesizing thesis & research objectives", 68);
              zSynth = await this.plugin.runOptionalSynthesis({
                cfg,
                title: docTitle,
                plan: zPlan,
                taxonomy,
                includeSlots,
                activeProfiles,
                quiet: true,
                isCancelled: () => this.cancelled,
              });
            }
            const zAudit = TriageCore.auditTriagePlan(zPlan, { pages: zPages, taxonomy, synthesis: zSynth, activeProfiles });
            zPlan.audit = zAudit;
            this.setRowAuditBadge(r, zAudit);

            let zVisLinks = [];
            let zVisCount = 0;
            const zNoteMeta = this.plugin.extractMetadataFromNote(targetNoteFile, docTitle);
            if (zCtx.citekey && !zNoteMeta.citekey) zNoteMeta.citekey = zCtx.citekey;
            if (wantZVis) {
              this.setRowState(r, "running", "🔄 Visuals…", "Generating Visual Book file(s)", 82);
              const vbInput = VisualBookCore.buildVisualBookFromPlan({
                plan: zPlan,
                taxonomy,
                title: zNoteMeta.title || docTitle,
                subtitle: zNoteMeta.subtitle,
                citekey: zNoteMeta.citekey,
                citation: zNoteMeta.citation,
                sourceNotePath: targetNoteFile ? targetNoteFile.path : "",
                pdfPath: attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}` : "",
                zoteroParentKey: zCtx.key || "",
                zoteroLibPath: zPrefix,
                thesis: zSynth.thesis,
                modelLabel: isOffline ? "Offline ($0.00)" : `${cfg.provider} (${cfg.model})`,
                dateISO: new Date().toISOString().slice(0, 10),
                diagram: !isOffline && this.plugin.settings.visualBookGenerateDiagram !== false ? zSynth.diagram : null,
                projectConnections: zSynth.projectConnections,
                projectConnectionsList: zSynth.projectConnectionsList,
                taxonomyKeySlots: taxonomy.slots,
                objectiveBriefs: activeProfiles,
                includeTaxonomyKey: includeVisKey,
                includeObjectiveBrief: includeVisBrief,
                includeSlots,
                linkFor: (h) => (attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}` : `p. ${h.pageIndex + 1}`),
              });
              const vbRes = await this.plugin.generateAndSaveVisualBook({
                vbInput,
                layout,
                theme,
                includeTaxonomyKey: includeVisKey,
                includeObjectiveBrief: includeVisBrief,
                sourceNote: targetNoteFile,
                zCtx: Object.assign({}, zCtx, { parentKey: zCtx.key }),
                libPrefixOverride: libPrefix,
                titleMeta: zNoteMeta,
                generateExcalidraw: genExc,
                generatePdf: genPdf,
                openAfter: false,
                quiet: true,
                nonInteractive: true,
              });
              zVisLinks = vbRes?.visualLinks || [];
              if (vbRes?.excalidrawFile) zVisCount++;
              if (vbRes?.pdfFile) zVisCount++;
            }

            let zWroteNote = false;
            let zSummaryFile = targetNoteFile;
            const zAnnKeyMap = new Map();
            let zPushedHlCount = 0;
            const zdApiForWrite = this.plugin.getZoteroDeskApi();
            const canLocalWriteZot = Boolean(
              attKey &&
              zdApiForWrite &&
              typeof zdApiForWrite.callLocalWriteBridge === "function" &&
              typeof zdApiForWrite.isScopeEditable === "function" &&
              zdApiForWrite.isScopeEditable(libPrefix)
            );
            if (canLocalWriteZot && mode !== "visuals" && !isOfflineVisualsOnly && !isResynth) {
              this.setRowState(r, "running", "🔄 Pushing Highlights…", "Writing [AI] highlights to Zotero PDF via local bridge", 89);
              for (const h of zPlan.highlights || []) {
                if (!includeSlots.includes(String(h.slot))) continue;
                const slotDef = (taxonomy.slots || []).find((s) => String(s.num) === String(h.slot));
                const colorHex = String(slotDef?.hex || "#FFD400").toLowerCase();
                const commentPrefix = `[AI] ${slotDef?.name || `Slot ${h.slot}`}`;
                const commentTxt = h.reason ? `${commentPrefix} — ${h.reason}` : commentPrefix;
                try {
                  const res = await zdApiForWrite.callLocalWriteBridge({
                    action: "create-annotation",
                    libraryScope: libPrefix,
                    attachmentKey: attKey,
                    annotationType: "highlight",
                    annotationText: h.text || "",
                    annotationComment: commentTxt,
                    annotationColor: colorHex,
                    annotationPageLabel: String(h.pageLabel || (h.pageIndex + 1)),
                    annotationSortIndex: h.sortIndex || (typeof TriageCore.sortIndexFor === "function" ? TriageCore.sortIndexFor(h.pageIndex || 0, 0) : `${String(h.pageIndex || 0).padStart(5, "0")}|000000|00000`),
                    annotationPosition: {
                      pageIndex: Number(h.pageIndex || 0),
                      rects: Array.isArray(h.rects) && h.rects.length ? h.rects : [[72, 700, 300, 714]],
                    },
                    tags: [`triage-slot-${h.slot}`, "ai-first-pass"],
                  });
                  if (res && res.ok && res.key) {
                    zAnnKeyMap.set(h.id, res.key);
                    zPushedHlCount++;
                  }
                } catch (_) {}
              }
            }
            if (mode !== "visuals" && !isOfflineVisualsOnly) {
              this.setRowState(r, "running", "🔄 Saving Note…", "Writing taxonomy summary note", 94);
              zSummaryFile = await this.plugin.emitZoteroSummary({
                zCtx,
                attKey: attKey || zCtx.key,
                libPrefix,
                docTitle,
                activeNote: targetNoteFile,
                plan: zPlan,
                taxonomy,
                cfg,
                destination: targetNoteFile ? "active" : "companion",
                includeSlots,
                annKeyMap: zAnnKeyMap,
                withAnnLinks: zAnnKeyMap.size > 0,
                projectConnections: zSynth.projectConnections,
                projectConnectionsList: zSynth.projectConnectionsList,
                activeProfiles,
                audit: zAudit,
                visualLinks: zVisLinks,
              });
              zWroteNote = true;
              if (canLocalWriteZot && zCtx.key && typeof TriageCore.formatZoteroSummaryHTML === "function") {
                try {
                  const zHtml = TriageCore.formatZoteroSummaryHTML(zPlan, taxonomy, {
                    title: docTitle,
                    provider: cfg.provider,
                    model: cfg.model,
                    includeSlots,
                    projectConnections: zSynth.projectConnections,
                    projectConnectionsList: zSynth.projectConnectionsList,
                    activeProfiles,
                    audit: zAudit,
                    includeTaxonomyKey: this.plugin.settings.noteIncludeTaxonomyKey || "off",
                    includeObjectiveBrief: this.plugin.settings.noteIncludeObjectiveBrief || "off",
                    visualLinks: zVisLinks,
                    linkFor: (h) => {
                      const ak = zAnnKeyMap.get(h.id);
                      return ak
                        ? `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}&annotation=${ak}`
                        : `zotero://open-pdf/${zPrefix}/items/${attKey}?page=${h.pageIndex + 1}`;
                    },
                  });
                  await zdApiForWrite.callLocalWriteBridge({
                    action: "upsert-note",
                    libraryScope: libPrefix,
                    parentKey: zCtx.key,
                    obsidianPath: zSummaryFile instanceof TFile ? zSummaryFile.path : "",
                    html: zHtml,
                    tags: ["triage-ai-summary"],
                  });
                } catch (_) {}
              }
            }
            const zKept = (zPlan.highlights || []).filter((h) => includeSlots.includes(String(h.slot))).length;
            totalVerified += zKept;
            totalSkippedProposals += zPlan.skipped?.length || 0;
            const zBySlot = (zPlan.stats && zPlan.stats.bySlot) || zAudit.bySlot || {};
            for (const [k, v] of Object.entries(zBySlot)) {
              aggregateBySlot[k] = (aggregateBySlot[k] || 0) + (Number(v) || 0);
            }
            this.totals.done++;
            this.totals.highlights += zKept;
            if (zWroteNote) this.totals.notes++;
            this.totals.visuals += zVisCount;
            r.target.alreadyTriaged = true;
            const zTier = TriageCore.computeReadingTier(zPlan, { synthesis: zSynth, activeProfiles, audit: zAudit, taxonomy });
            this.setRowTierBadge(r, zTier);
            if (
              zTier?.tier &&
              zCtx.key &&
              zdApiForWrite &&
              typeof zdApiForWrite.patchZoteroItemTags === "function" &&
              typeof zdApiForWrite.isScopeEditable === "function" &&
              zdApiForWrite.isScopeEditable(libPrefix)
            ) {
              try {
                const canonicalTierTag = String(zTier.zoteroTag || `#triage-tier-${zTier.tier}`).trim();
                const allTierTags = [
                  "#triage-tier-1", "#triage-tier-2", "#triage-tier-3",
                  "triage-tier-1", "triage-tier-2", "triage-tier-3",
                  "triage-tier-full-read", "triage-tier-skim", "triage-tier-parked",
                  "triage-full-read", "triage-skim", "triage-parked",
                ];
                await zdApiForWrite.patchZoteroItemTags(
                  { libraryScope: libPrefix, key: zCtx.key },
                  {
                    add: [canonicalTierTag],
                    remove: allTierTags.filter((tg) => tg.toLowerCase() !== canonicalTierTag.toLowerCase()),
                  }
                );
              } catch (_) {}
            }
            const zBits = [isOffline ? `${zKept} offline passages` : isResynth ? `reused ${zKept} quotes` : `${zKept} verified quotes`];
            if (zPushedHlCount) zBits.push(`${zPushedHlCount} Zotero HL`);
            if (zWroteNote) zBits.push("note");
            if (zVisCount) zBits.push(`${zVisCount} visual${zVisCount === 1 ? "" : "s"}`);
            this.setRowState(r, "done", "✅ Done", zBits.join(" · "), 100);
            this.setRowSparkbar(r, zBySlot, taxonomy.slots);
            const zRepItem = {
              title: zNoteMeta.title || docTitle,
              citekey: zNoteMeta.citekey || "",
              year: zNoteMeta.year || "",
              author: zNoteMeta.author || "",
              authors: Array.isArray(zNoteMeta.authors) ? zNoteMeta.authors : [],
              citation: zNoteMeta.citation || "",
              pdfPath: attKey ? `zotero://open-pdf/${zPrefix}/items/${attKey}` : docTitle,
              kind: "pdf",
              status: "done",
              pagesScanned: zPlan.pagesScanned || zPages.length || 0,
              verified: zKept,
              skipped: zPlan.skipped?.length || 0,
              noteCreated: zWroteNote,
              visualsCreated: zVisCount,
              bySlot: zBySlot,
              slotCounts: zBySlot,
              audit: zAudit,
              tier: zTier,
              plan: zPlan,
              synthesis: zSynth,
            };
            if (hydrateFm && zSummaryFile instanceof TFile && !isOfflineVisualsOnly) {
              try {
                const mRow = TriageCore.extractLiteratureMatrixRow(zRepItem, { taxonomy, activeProfiles });
                await this.plugin.hydrateNoteFrontmatter(zSummaryFile, Object.assign({}, mRow, {
                  author: zNoteMeta.author || "",
                  authors: Array.isArray(zNoteMeta.authors) ? zNoteMeta.authors : [],
                }));
              } catch (_) {}
            }
            if (zSummaryFile instanceof TFile) {
              try {
                await this.plugin.recordRunLedgerForFile(zSummaryFile, {
                  plan: zPlan,
                  synthesis: zSynth,
                  taxonomy,
                  cfg,
                  modelTier: isOffline ? "offline" : cfg.tier || "bulk",
                  activeProfiles,
                  readingTier: zTier,
                  audit: zAudit,
                  pass2Only: isResynth,
                  outputAssets: zVisLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
                });
              } catch (_) {}
            }
            if (zCtx.key) {
              completedZoteroItems.push({
                itemKey: String(zCtx.key).trim().toUpperCase(),
                scope: libPrefix,
                summaryFile: zSummaryFile instanceof TFile ? zSummaryFile : null,
              });
            }
            reportItems.push(zRepItem);
            this.updateTotalsUI();
            this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
            if (delayMs > 0 && i < queue.length - 1 && !this.cancelled) {
              this.statusLineEl.setText(`Pacing (${Math.round(delayMs / 1000)}s) before next item…`);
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
            const fExt = String(pdfFile.extension || "").toLowerCase();
            if (fExt === "epub") {
              this.setRowState(r, "running", "🔄 Extracting…", "Unpacking EPUB chapters offline", 10);
              const buf = await this.app.vault.readBinary(pdfFile);
              pages = TriageCore.extractPagesFromEpubBytes(new Uint8Array(buf)).pages || [];
            } else if (fExt === "html" || fExt === "htm") {
              this.setRowState(r, "running", "🔄 Extracting…", "Parsing HTML snapshot offline", 10);
              const txt = await this.app.vault.read(pdfFile);
              pages = TriageCore.extractPagesFromHtmlSnapshot(txt, { title: pdfFile.basename }).pages || [];
            } else if (fExt === "vtt" || fExt === "srt") {
              this.setRowState(r, "running", "🔄 Extracting…", "Parsing timestamped transcript offline", 10);
              const txt = await this.app.vault.read(pdfFile);
              pages = TriageCore.extractPagesFromTranscript(txt, { title: pdfFile.basename }).pages || [];
            } else {
              this.setRowState(r, "running", "🔄 Extracting…", "Reading PDF text layer via PDF.js", 10);
              const buf = await this.app.vault.readBinary(pdfFile);
              pages = await this.plugin.extractPagesWithFallback(pdfFile, buf, {
                cfg,
                onStatus: (msg) => this.setRowState(r, "running", "🔄 OCR…", msg, 12),
                isCancelled: () => this.cancelled,
              });
            }
            const textCheck = TriageCore.hasExtractableText(pages);
            if (!textCheck.hasText) {
              this.totals.skipped++;
              this.totals.done++;
              this.setRowState(r, "skipped", "⏭ No Text", "No extractable text layer (scanned/image-only PDF — enable Vision or ocrmypdf fallback in Settings)", 100);
              reportItems.push({ title: pdfFile.basename, status: "skipped", error: "No text layer", pagesScanned: pages.length, verified: 0, skipped: 0 });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }

            if (isOffline) {
              this.setRowState(r, "running", "🎨 Offline…", "Running $0.00 deterministic 9-slot offline extraction", 45);
              plan = TriageCore.runDeterministicOfflineTriage({
                pages,
                taxonomy,
                activeProfiles,
                maxHighlights: 36,
              });
            } else {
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
                {
                  activeProfiles,
                  outputLanguage: this.plugin.settings.outputLanguage || "match-source",
                  includeGloss: this.plugin.settings.crossLingualGloss !== false,
                }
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
                    this.plugin.callLlmSafely(cfg, prompt, {
                      isCancelled: () => this.cancelled,
                      onRetry: ({ attempt, maxRetries, delayMs, status }) => {
                        const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
                        this.setRowState(r, "running", `⏳ Retry ${attempt}/${maxRetries}`, `HTTP ${status || "net"} — waiting ${sec}s`, 30);
                      },
                    }),
                });
            }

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
            !isOffline &&
            ((wantAnyVisual && this.plugin.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0);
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
          if (mode !== "visuals" && !isOfflineVisualsOnly) {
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
            author: pdfMeta.author || "",
            authors: Array.isArray(pdfMeta.authors) ? pdfMeta.authors : [],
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
              await this.plugin.hydrateNoteFrontmatter(summaryNoteFile, Object.assign({}, mRow, {
                author: pdfMeta.author || "",
                authors: Array.isArray(pdfMeta.authors) ? pdfMeta.authors : [],
              }));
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
          if (this.plugin.isModelUnavailableError(err)) {
            const nowMs = Date.now();
            if (!this._lastBatchModelErrNoticeMs || nowMs - this._lastBatchModelErrNoticeMs > 10000) {
              this._lastBatchModelErrNoticeMs = nowMs;
              this.plugin.notifyLlmError("Batch triage model unavailable", err);
            }
          }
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
        pluginVersion: this.plugin.manifest?.version || "1.33.6",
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
            if (this.btnOpenReportCluster) this.btnOpenReportCluster.hidden = false;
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
            if (this.btnOpenMatrixCluster) this.btnOpenMatrixCluster.hidden = false;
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
          try {
            if (typeof this.plugin.scanVaultCorpusForSaturation === "function") {
              await this.plugin.scanVaultCorpusForSaturation();
            }
          } catch (_) {}
          try {
            if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
              const chronRt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app);
              if (chronRt && typeof chronRt.recordLevel === "function") {
                await chronRt.recordLevel("L2", { autoSync: true });
              }
            }
          } catch (_) {}
          if (completedZoteroItems.length > 0) {
            try {
              const byKey = new Map(completedZoteroItems.filter((x) => x.summaryFile).map((x) => [x.itemKey, x.summaryFile]));
              const radarLeaves = this.app?.workspace?.getLeavesOfType?.(VIEW_TYPE_RESEARCH_RADAR) || [];
              for (const leaf of radarLeaves) {
                const rv = leaf && leaf.view;
                const activeKey = String(rv?.activeZoteroItem?.key || "").trim().toUpperCase();
                if (activeKey && byKey.has(activeKey) && typeof rv.setTargetFile === "function") {
                  rv.setTargetFile(byKey.get(activeKey));
                }
              }
            } catch (_) {}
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
    if (typeof this._hideLayoutPopover === "function") {
      this._hideLayoutPopover();
      this._hideLayoutPopover = null;
    }
    if (typeof this._cleanupObjectivesResize === "function") {
      this._cleanupObjectivesResize();
      this._cleanupObjectivesResize = null;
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

  getSettingDefinitions() {
    return [
      { id: "provider", name: "AI Provider", desc: "Gemini, Anthropic Claude, or OpenAI-compatible / Local Ollama.", type: "dropdown" },
      { id: "geminiModel", name: "Gemini Model", desc: "Active Google Gemini model ID for Pass 1 & Pass 2 triage.", type: "text" },
      { id: "anthropicModel", name: "Anthropic Model", desc: "Active Claude model ID for Pass 1 & Pass 2 triage.", type: "text" },
      { id: "openaiBaseURL", name: "OpenAI-Compatible / Ollama Base URL", desc: "Endpoint URL for OpenAI, OpenRouter, LM Studio, or Ollama.", type: "text" },
      { id: "openaiModel", name: "OpenAI-Compatible Model", desc: "Model ID for OpenAI-compatible or local Ollama inference.", type: "text" },
      { id: "frontierEnabled", name: "Enable Frontier Reasoning Tier", desc: "Configure an optional second model for Critique, Neoteric Spark, and Pass-2 re-synthesis.", type: "toggle" },
      { id: "defaultHighCognitionTier", name: "Default Tier for High-Cognition Actions", desc: "Choose Standard bulk or Frontier reasoning model by default.", type: "dropdown" },
      { id: "paletteSource", name: "Palette Source", desc: "Auto-inherit from Taxonomy Note-Taker or use custom slots.", type: "dropdown" },
      { id: "maxCorpusScanPapers", name: "Max Corpus Scan Papers", desc: "Maximum annotated papers scanned for Objective saturation (default 2000; 0 = unlimited).", type: "text" },
      { id: "maxRunLedgerEntries", name: "Max Run-Ledger Index Papers", desc: "Maximum papers retained in a separate local index file so plugin settings stay fast (default 5000; 0 = unlimited).", type: "text" },
      { id: "scannedPdfFallback", name: "Scanned PDF Fallback", desc: "Opt-in handling for image-only PDFs (skip, vision LLM OCR, or desktop ocrmypdf).", type: "dropdown" },
      { id: "ocrLanguage", name: "OCR Language Code", desc: "Language hint for Vision OCR or ocrmypdf (e.g., eng, por, eng+por).", type: "text" },
      { id: "outputLanguage", name: "Cross-Lingual Output Language", desc: "Keep quotes verbatim in source language while writing reasons, glosses, and takeaways in another language.", type: "dropdown" },
      { id: "crossLingualGloss", name: "Include Cross-Lingual Gloss", desc: "Include a concise translation gloss under non-matching-language verbatim quotes.", type: "toggle" },
      { id: "notebooklmDefaultDepth", name: "NotebookLM Default Packet Depth", desc: "Default NotebookLM Studio mode: highlights only or 350k-word chunked full-text bundles.", type: "dropdown" },
      { id: "notebooklmMaxWordsPerBundle", name: "NotebookLM Max Words per Bundle", desc: "Word cap per merged full-text NotebookLM bundle (default 350000).", type: "text" },
      { id: "exportDefenseQAAnkiApkg", name: "Export native Anki package (.apkg)", desc: "Builds a pure-JS SQLite 3 Anki .apkg archive alongside FSRS .md and .tsv Defense Q&A decks.", type: "toggle" },
      { id: "fsrsDesiredRetention", name: "FSRS Desired Retention (0.70–0.97)", desc: "Target recall probability for FSRS-4.5 interval scheduling in exported study decks.", type: "text" },
      { id: "visualBookLayout", name: "Visual Book Default Layout", desc: "Default layout topology (Bento, Radial, Flow, or 16:9 Seminar Slides).", type: "dropdown" },
      { id: "visualBookTheme", name: "Visual Book Default Theme", desc: "Auto, Dark, Light, or unlocked Atelier Collector themes.", type: "dropdown" },
      { id: "showHandymanMottos", name: "Show Handyman Workshop Mottos", desc: "Display subtle rotating mottos inside Handyman's Workbench.", type: "toggle" },
      { id: "zoteroVisualBookTag", name: "Zotero Visual Book Tag", desc: "Tag applied to idempotent Visual Book child links in Zotero.", type: "text" },
      { id: "chronicleVaultFolder", name: "Study Chronicle Vault Folder", desc: "Vault folder where surgical Study Chronicle and L0–L5 stage slice Markdown files are stored.", type: "text" },
      { id: "chronicleAutoWriteVaultMd", name: "Auto-update vault Study Chronicle (.md)", desc: "Surgically update the Active Study Chronicle Markdown file on stage runs while preserving custom YAML and manual prose.", type: "toggle" },
      { id: "chronicleAutoActivateOnImport", name: "Auto-activate Study Chronicle on .md import", desc: "Keep OFF by default so loaded external Study Chronicles open safely in Read-Only Inspect Mode first.", type: "toggle" },
      { id: "chronicleCrossAppSync", name: "Cross-App Zotero ↔ Obsidian Study Chronicle sync", desc: "Synchronize active Study Chronicle runs across Obsidian and Zotero Desktop over localhost:23119.", type: "toggle" },
      { id: "sentinelStaleMode", name: "Library Sentinel Stale Watch", desc: "Flag downstream Study Chronicle stages Orange Stale when retracted papers, upgraded preprints, or library drift are detected.", type: "dropdown" },
    ];
  }

  renderTab() {
    this.display();
  }

  getElementForDefinition(def) {
    if (!def || !this.containerEl) return null;
    const defId = String(def.id || "").trim();
    if (defId && typeof this.containerEl.querySelector === "function") {
      const byId = this.containerEl.querySelector(`[data-setting-id="${defId.replace(/"/g, "")}"]`);
      if (byId) return byId;
    }
    const want = String(def.name || "").trim().toLowerCase();
    if (!want) return null;
    const items = Array.from(this.containerEl.querySelectorAll(".setting-item"));
    let partial = null;
    for (const item of items) {
      const nameEl = item.querySelector(".setting-item-name");
      const txt = String((nameEl && nameEl.textContent) || "").trim().toLowerCase();
      if (!txt) continue;
      if (txt === want) return item;
      if (!partial && (txt.includes(want) || want.includes(txt))) partial = item;
    }
    if (partial) return partial;
    if (
      (defId === "geminiModel" || defId === "anthropicModel" || defId === "openaiBaseURL" || defId === "openaiModel") &&
      typeof this.containerEl.querySelector === "function"
    ) {
      return this.containerEl.querySelector('[data-setting-id="provider"]');
    }
    return null;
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
    setObsTip(ccBtn, "Open the full-tab Aporia Atelier Command Center (Objectives matrix, Study Packs, Palette Drift, Colleague Share Kits & Suite Cockpit)");
    ccBtn.addEventListener("click", () => {
      this.plugin.activateCommandCenterView("objectives");
    });

    const sparkleBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn tpt-sparkle-btn",
      text: this.plugin.isAtelierUnlocked() ? "✨ Studio Themes" : "✨ Themes",
    });
    setObsTip(
      sparkleBtn,
      this.plugin.isAtelierUnlocked()
        ? "Atelier Collector Themes unlocked! (Click 5× or press Alt+Shift+E to shimmer)"
        : "Atelier Collector Visual Book Themes (Easter egg: rapid-click 5× or press Alt+Shift+E for Epoché!)"
    );
    sparkleBtn.addEventListener("click", () => {
      this.plugin.recordSparkleClick(strip, () => this.display());
    });

    const syncBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn",
      text: "🔄 Sync Palette Across Suite",
    });
    setObsTip(syncBtn, "Synchronize your 9-slot semantic color palette across Note-Taker, Taxonomy Triage, and Constellation");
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
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("tpt-settings-root");
    const tagSetting = (setting, id) => {
      if (setting && setting.settingEl) {
        if (setting.settingEl.dataset) setting.settingEl.dataset.settingId = id;
        if (typeof setting.settingEl.setAttribute === "function") setting.settingEl.setAttribute("data-setting-id", id);
      }
      return setting;
    };

    const settingsBrand = containerEl.createDiv({ cls: "tpt-settings-brand" });
    const logoHost = settingsBrand.createDiv({ cls: "tpt-logo-graphic" });
    const hostDoc = (containerEl && containerEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
    if (typeof DOMParser === "function") {
      try {
        const isLight = Boolean(hostDoc && hostDoc.body && hostDoc.body.classList.contains("theme-light"));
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
          const impDoc = hostDoc || (typeof document !== "undefined" ? document : null);
          logoHost.appendChild(impDoc && typeof impDoc.importNode === "function" ? impDoc.importNode(parsed.documentElement, true) : parsed.documentElement);
        }
      } catch (_) {}
    }
    let brandRight;
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.renderUnifiedHeader === "function") {
      settingsBrand.empty();
      const uhead = AporiaPipelineGuideUI.renderUnifiedHeader(settingsBrand, this.app, {
        variant: "modal",
        rightClass: "tpt-cc-modal-head-right",
        tone: "triage",
        stageId: "l2",
        bentoSvg: renderTptBentoLogoSVG(hostDoc && hostDoc.body && hostDoc.body.classList.contains("theme-light") ? "light" : "dark"),
        title: "Taxonomy Triage",
        subtitle: "Verbatim-verified 9-slot multimodal & $0.00 offline triage, Research Objectives & Study Chronicle.",
      });
      brandRight = uhead.rightEl;
    } else {
      settingsBrand.createDiv({ cls: "tpt-settings-brand-title", text: "Taxonomy Triage" });
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendPipelineStagePill === "function") {
        AporiaPipelineGuideUI.appendPipelineStagePill(settingsBrand, this.app, "l2", { compact: true });
      }
      brandRight = settingsBrand.createDiv({ cls: "tpt-cc-modal-head-right" });
    }
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
      AporiaPipelineGuideUI.appendBetaBadge(brandRight, this.app, {
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: "Taxonomy Triage Settings",
      });
    }
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendCaptureCartButton === "function") {
      AporiaPipelineGuideUI.appendCaptureCartButton(brandRight, this.app, {
        compact: true,
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: "Taxonomy Triage Settings",
      });
    }
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
      AporiaPipelineGuideUI.appendSuiteDoctorButton(brandRight, this.app, {
        compact: true,
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: "Taxonomy Triage Settings",
      });
    }
    const topGuideBtn = brandRight.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
    topGuideBtn.setAttribute("aria-label", "Open Taxonomy Triage 5-Tab Visual Studio Guide");
    topGuideBtn.setAttribute("data-tooltip-position", "bottom");
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
      AporiaPipelineGuideUI.mountGuideQuestionIcon(topGuideBtn, 13);
    } else {
      topGuideBtn.textContent = "?";
    }
    topGuideBtn.addEventListener("click", () => {
      new QuickStartModal(this.app, this.plugin, containerEl.ownerDocument, "engine").open();
    });
    if (typeof DOMParser === "function") {
      try {
        const aaDoc = containerEl.ownerDocument || document;
        const aaLight = aaDoc.body && aaDoc.body.classList.contains("theme-light");
        const aaSeal = brandRight.createEl("button", { type: "button", cls: "tpt-aa-corner-seal" });
        aaSeal.setAttribute("aria-label", "Aporia Atelier · Click to open Command Center");
        aaSeal.setAttribute("data-tooltip-position", "top");
        appendTptSafeSvg(aaSeal, renderTptAporiaEmblemSVG(aaLight ? "light" : "dark", 24));
        aaSeal.addEventListener("click", (ev) => {
          ev.preventDefault();
          try { this.app.commands.executeCommandById("taxonomy-pdf-triage:open-command-center"); } catch (_) {}
        });
      } catch (_) {}
    }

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

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "provider")
        .setName("Provider")
        .setDesc("Choose Google Gemini, Anthropic Claude, an OpenAI-compatible / local Ollama / LM Studio endpoint, or the $0.00 Deterministic Offline engine."),
      (dd) =>
        dd
          .addOption("gemini", "Google Gemini API")
          .addOption("anthropic", "Anthropic Claude API")
          .addOption("openai", "OpenAI-compatible / Local Ollama / LM Studio / OpenRouter / Groq")
          .addOption("offline", "⚡ $0.00 Deterministic Offline (100% Local / Zero Network)")
          .setValue(this.plugin.settings.provider)
          .onChange(async (v) => {
            this.plugin.settings.provider = v;
            await this.plugin.saveSettings();
            this.display();
          }),
      { app: this.app }
    );

    if (this.plugin.settings.provider === "offline") {
      const offBox = containerEl.createDiv({ cls: "tpt-privacy-box" });
      offBox.createDiv({
        text: "⚡ $0.00 Deterministic Offline Engine active — extracts verbatim 9-slot passages, generates Visual Books, Literature Matrices, PRISMA SVGs, HTML Briefs, Anki Q&A Decks, and REFI-QDA (.qdpx) archives locally with zero API keys and zero network requests.",
      });
    } else if (this.plugin.settings.provider === "gemini") {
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
      replaceTptSettingDropdown(
        tagSetting(new Setting(containerEl), "geminiModel")
          .setName("Gemini model preset")
          .setDesc("Pick a recommended Gemini tier or fetch live models enabled on your API key."),
        (dd) => {
          for (const m of TriageCore.GEMINI_MODEL_PRESETS) dd.addOption(m.id, m.label);
          if (!isGemPreset) dd.addOption(curGem, `Custom (${curGem})`);
          dd.setValue(curGem).onChange(async (v) => {
            this.plugin.settings.geminiModel = v;
            await this.plugin.saveSettings();
            this.display();
          });
        },
        { app: this.app }
      )
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No compatible models returned by endpoint.");
              } else {
                openTptModalInHost(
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
                  ),
                  containerEl
                );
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
      replaceTptSettingDropdown(
        tagSetting(new Setting(containerEl), "anthropicModel")
          .setName("Claude model preset"),
        (dd) => {
          for (const m of TriageCore.ANTHROPIC_MODEL_PRESETS) dd.addOption(m.id, m.label);
          if (!isAnthPreset) dd.addOption(curAnth, `Custom (${curAnth})`);
          dd.setValue(curAnth).onChange(async (v) => {
            this.plugin.settings.anthropicModel = v;
            await this.plugin.saveSettings();
            this.display();
          });
        },
        { app: this.app }
      )
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No models returned by Anthropic API.");
              } else {
                openTptModalInHost(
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
                  ),
                  containerEl
                );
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

      tagSetting(new Setting(containerEl), "openaiBaseURL")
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

      tagSetting(new Setting(containerEl), "openaiModel")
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
                openTptModalInHost(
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
                  ),
                  containerEl
                );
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
        .setDesc("Requests structured JSON output mode from OpenAI-compatible or local Ollama models for reliable highlight extraction (turn off only if an older custom endpoint rejects JSON mode).")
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

    tagSetting(new Setting(fBody), "frontierEnabled")
      .setName("Enable Frontier reasoning tier")
      .setDesc("Unlocks live ⚡ Standard | 🧠 Frontier escalation pills in Authoring Studio 2.0 and Surgical Pass-2 Re-Synthesis. Automatically falls back to your Standard model if unconfigured.")
      .addToggle((tg) =>
        tg.setValue(Boolean(this.plugin.settings.frontierEnabled)).onChange(async (v) => {
          this.plugin.settings.frontierEnabled = v;
          await this.plugin.saveSettings();
          this.display();
        })
      );

    replaceTptSettingDropdown(
      new Setting(fBody)
        .setName("Frontier provider")
        .setDesc("Same provider as Standard inherits your primary API key automatically when Frontier API key is left blank."),
      (dd) =>
        dd
          .addOption("gemini", "Google Gemini API")
          .addOption("anthropic", "Anthropic Claude API")
          .addOption("openai", "OpenAI-compatible / Local Ollama / OpenRouter / Groq")
          .setValue(this.plugin.settings.frontierProvider || this.plugin.settings.provider || "gemini")
          .onChange(async (v) => {
            this.plugin.settings.frontierProvider = v;
            await this.plugin.saveSettings();
            this.display();
          }),
      { app: this.app }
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
              openTptModalInHost(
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
                ),
                containerEl
              );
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

    replaceTptSettingDropdown(
      tagSetting(new Setting(fBody), "defaultHighCognitionTier")
        .setName("Default tier for high-cognition actions")
        .setDesc("Choose whether Critique, Neoteric Spark, and Surgical Pass-2 Re-Synthesis default to ⚡ Standard or 🧠 Frontier."),
      (dd) =>
        dd
          .addOption("bulk", "⚡ Standard (Fast Bulk Model)")
          .addOption("frontier", "🧠 Frontier (Reasoning Escalation)")
          .setValue(this.plugin.settings.defaultHighCognitionTier || "bulk")
          .onChange(async (v) => {
            this.plugin.settings.defaultHighCognitionTier = v === "frontier" ? "frontier" : "bulk";
            await this.plugin.saveSettings();
          }),
      { app: this.app }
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

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "paletteSource")
        .setName("Palette source")
        .setDesc(
          isInherited
            ? "Currently inheriting live palette from Taxonomy Note-Taker."
            : this.plugin.settings.paletteSource === "own"
              ? syncStatus.status === "synced"
                ? "Using local custom palette override (currently identical to Taxonomy Note-Taker)."
                : "Using local custom palette override (decoupled from Taxonomy Note-Taker)."
              : "Using built-in palette (Taxonomy Note-Taker not detected)."
        ),
      (dd) =>
        dd
          .addOption("auto", "Auto-inherit from Taxonomy Note-Taker")
          .addOption("own", "Use built-in / custom palette below")
          .setValue(this.plugin.settings.paletteSource)
          .onChange(async (v) => {
            this.plugin.settings.paletteSource = v;
            await this.plugin.saveSettings();
            this.display();
          }),
      { app: this.app }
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
    const copyPalBtn = addPalActionBtn("📋 Copy palette JSON", "Copy active taxonomy palette JSON to clipboard", async () => {
      await this.plugin.copyPaletteJson(copyPalBtn);
    });
    addPalActionBtn("📚 Discipline Presets…", "Browse curated academic discipline methodology packs", () => {
      this.plugin.openDisciplinePresetsModal(() => this.display());
    });
    addPalActionBtn("📂 Import Shared Taxonomy (.md / .qdc / .qdpx)…", "Import codebook or methodology pack from Markdown, REFI-QDA, or JSON", () => {
      openTptModalInHost(
        new MethodologyImportModal(this.app, this.plugin, {
          defaultScope: "ask",
          onComplete: () => this.display(),
        }),
        containerEl
      );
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

    replaceTptSettingDropdown(
      new Setting(containerEl)
        .setName("Default Markdown highlighting style")
        .setDesc("Layered Study Style pairs soft highlights with bright colored underlines on anchor phrases (matching the Note-Taker visual hierarchy)."),
      (dd) => {
        dd.addOption("layered", "✨ Layered Study Style (Highlight + Underline)");
        dd.addOption("highlight", "🖍️ Highlights Only");
        dd.addOption("text", "🎨 Semantic Text Color");
        dd.addOption("underline", "🖊️ Subtle Underlines");
        dd.setValue(this.plugin.settings.mdHighlightStyle || "layered");
        dd.onChange(async (val) => {
          this.plugin.settings.mdHighlightStyle = val;
          await this.plugin.saveSettings();
        });
      },
      { app: this.app }
    );

    replaceTptSettingDropdown(
      new Setting(containerEl)
        .setName("Default Layered underline mode")
        .setDesc("Same-Color Emphasis underlines key anchor phrases in the matching highlight color. Cross-Category Dual-Coding uses a second category's color when two meanings overlap."),
      (dd) => {
        dd.addOption("same-color", "Same-Color Emphasis (Default)");
        dd.addOption("cross-code", "Cross-Category Dual-Coding");
        dd.setValue(this.plugin.settings.mdLayeredMode || "same-color");
        dd.onChange(async (val) => {
          this.plugin.settings.mdLayeredMode = val;
          await this.plugin.saveSettings();
        });
      },
      { app: this.app }
    );

    replaceTptSettingDropdown(
      new Setting(containerEl)
        .setName("Default coding density")
        .setDesc("Controls how much prose is highlighted to keep notes scannable without turning paragraphs into walls of color."),
      (dd) => {
        dd.addOption("sparse", "Sparse (~15–25% · high-signal snippets)");
        dd.addOption("balanced", "Balanced (~30–45% · recommended)");
        dd.addOption("thorough", "Thorough (~50–65% · dense qualitative coding)");
        dd.setValue(this.plugin.settings.mdHighlightDensity || "balanced");
        dd.onChange(async (val) => {
          this.plugin.settings.mdHighlightDensity = val;
          await this.plugin.saveSettings();
        });
      },
      { app: this.app }
    );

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

    replaceTptSettingDropdown(
      new Setting(containerEl).setName("Default destination"),
      (dd) =>
        dd
          .addOption("ask", "Ask in preview modal")
          .addOption("active", "Insert into active note")
          .addOption("companion", "Create companion summary note")
          .addOption("clipboard", "Copy to clipboard")
          .setValue(this.plugin.settings.destination)
          .onChange(async (v) => {
            this.plugin.settings.destination = v;
            await this.plugin.saveSettings();
          }),
      { app: this.app }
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

    replaceTptSettingDropdown(
      new Setting(containerEl)
        .setName("Color Taxonomy Key in summary notes")
        .setDesc("Optionally include a collapsible Color Taxonomy Key legend callout in generated Markdown summaries."),
      (dd) =>
        dd
          .addOption("off", "Off")
          .addOption("top", "Top of summary")
          .addOption("bottom", "Bottom of summary")
          .setValue(this.plugin.settings.noteIncludeTaxonomyKey || "off")
          .onChange(async (v) => {
            this.plugin.settings.noteIncludeTaxonomyKey = v;
            await this.plugin.saveSettings();
          }),
      { app: this.app }
    );

    replaceTptSettingDropdown(
      new Setting(containerEl)
        .setName("Research Objective Brief in summary notes")
        .setDesc("Optionally embed the active Research Objective(s) and primed brief inside generated summaries for methodological transparency."),
      (dd) =>
        dd
          .addOption("off", "Off")
          .addOption("top", "Top of summary")
          .addOption("bottom", "Bottom of summary")
          .setValue(this.plugin.settings.noteIncludeObjectiveBrief || "off")
          .onChange(async (v) => {
            this.plugin.settings.noteIncludeObjectiveBrief = v;
            await this.plugin.saveSettings();
          }),
      { app: this.app }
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

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "visualBookLayout")
        .setName("Visual Book default layout (canvas topology)"),
      (dd) =>
        dd
          .addOption("bento", "Scholarly Bento Dashboard (2-column masonry)")
          .addOption("radial", "Concept-Flow Hub (central hub + curved arrows)")
          .addOption("flow", "Research Arc Storyboard (horizontal lanes)")
          .addOption("slides", "🎞️ Seminar / Committee Slide Deck (5-slide 16:9 PDF + Marp .md)")
          .setValue(this.plugin.settings.visualBookLayout)
          .onChange(async (v) => {
            this.plugin.settings.visualBookLayout = v;
            await this.plugin.saveSettings();
          }),
      { app: this.app }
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
      .setDesc("Non-destructively upserts reading_tier, thesis, methods, findings_count, open_gaps, lens_alignment, and audit_status (customizable in YAML Property Map) into triaged notes.")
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
      .setName("Export Defense / Exam Prep Q&A Deck (FSRS .md + Anki .apkg / .tsv) by default")
      .setDesc("Generates verbatim-grounded Qualifying Exam / Defense / Viva Q&A cards (FSRS-4.5 Obsidian Spaced Repetition #flashcards/triage .md, native SQLite Anki .apkg, and .tsv) anchored to surviving Pass 1 highlight IDs and printed pages.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.exportDefenseQADeck).onChange(async (v) => {
          this.plugin.settings.exportDefenseQADeck = v;
          await this.plugin.saveSettings();
        })
      );

    tagSetting(new Setting(containerEl), "exportDefenseQAAnkiApkg")
      .setName("Export native Anki package (.apkg)")
      .setDesc("Packages Defense Q&A decks into a pure-JS Anki 2.1 SQLite package (.apkg) with FSRS-4.5 weights and SHA-1 checksums (works offline & mobile).")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.exportDefenseQAAnkiApkg !== false).onChange(async (v) => {
          this.plugin.settings.exportDefenseQAAnkiApkg = v;
          await this.plugin.saveSettings();
        })
      );

    tagSetting(new Setting(containerEl), "fsrsDesiredRetention")
      .setName("FSRS Desired Retention (0.70–0.97)")
      .setDesc("Target recall probability used by FSRS-4.5 initial interval calculations inside exported Obsidian SR Markdown and Anki .apkg decks (default 0.90).")
      .addText((tx) =>
        tx
          .setPlaceholder("0.90")
          .setValue(String(this.plugin.settings.fsrsDesiredRetention || 0.9))
          .onChange(async (v) => {
            const parsed = Number(String(v || "").trim());
            if (Number.isFinite(parsed)) {
              this.plugin.settings.fsrsDesiredRetention = Math.max(0.7, Math.min(0.97, parsed));
              await this.plugin.saveSettings();
            }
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

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "visualBookTheme")
        .setName("Visual Book default theme (canvas)")
        .setDesc(
          this.plugin.isAtelierUnlocked()
            ? "Includes 4 unlocked Atelier Collector Visual Book themes (Cyanotype, Parchment, Bauhaus, Synthwave)."
            : "Choose Match Obsidian, Dark, or Light (press Alt+Shift+E or rapid-click ✨ 5× to unlock 4 collector Atelier themes)."
        ),
      (dd) => {
        for (const [val, lbl] of this.plugin.getVisualBookThemeOptions({
          currentTheme: this.plugin.settings.visualBookTheme,
        })) {
          dd.addOption(val, lbl);
        }
        dd.setValue(this.plugin.settings.visualBookTheme).onChange(async (v) => {
          this.plugin.settings.visualBookTheme = v;
          await this.plugin.saveSettings();
        });
      },
      { app: this.app }
    );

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

    tagSetting(new Setting(containerEl), "showHandymanMottos")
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

    tagSetting(new Setting(containerEl), "zoteroVisualBookTag")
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

    // ── Scalability & Index Limits ─────────────────────────────────────────
    new Setting(containerEl).setName("Scalability & index limits").setHeading();

    tagSetting(new Setting(containerEl), "maxCorpusScanPapers")
      .setName("Max corpus scan papers")
      .setDesc("Upper limit of annotated papers scanned for Command Center Objective saturation and Analytics. Set 0 for unlimited (default: 2000). Incremental cache keeps warm refreshes fast.")
      .addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = "0";
        t.inputEl.step = "50";
        t
          .setPlaceholder("2000")
          .setValue(String(this.plugin.settings.maxCorpusScanPapers ?? 2000))
          .onChange(async (v) => {
            const trimmed = String(v || "").trim();
            const n = trimmed === "" ? 2000 : Number(trimmed);
            if (!Number.isFinite(n) || n < 0) return;
            this.plugin.settings.maxCorpusScanPapers = n === 0 ? 0 : Math.max(50, Math.round(n));
            await this.plugin.saveSettings();
          });
      });

    tagSetting(new Setting(containerEl), "maxRunLedgerEntries")
      .setName("Max run-ledger index papers")
      .setDesc("Maximum papers retained in a separate local index file so plugin settings stay fast (LRU by latest run timestamp). Set 0 for unlimited (default: 5000).")
      .addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = "0";
        t.inputEl.step = "100";
        t
          .setPlaceholder("5000")
          .setValue(String(this.plugin.settings.maxRunLedgerEntries ?? 5000))
          .onChange(async (v) => {
            const trimmed = String(v || "").trim();
            const n = trimmed === "" ? 5000 : Number(trimmed);
            if (!Number.isFinite(n) || n < 0) return;
            this.plugin.settings.maxRunLedgerEntries = n === 0 ? 0 : Math.max(10, Math.round(n));
            await this.plugin.saveSettings();
            await this.plugin.saveRunLedgerIndex();
          });
      });

    // ── Full-Modality, Scanned PDF OCR & Cross-Lingual Triage ──────────────
    new Setting(containerEl).setName("Full-modality, scanned PDF OCR & cross-lingual triage").setHeading();

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "scannedPdfFallback")
        .setName("Scanned PDF fallback (opt-in)")
        .setDesc("Action when a PDF has no embedded text layer. Vision sends up to 12 rendered pages to your active multimodal model; ocrmypdf runs locally on desktop only."),
      (dd) => {
        dd.addOption("skip", "Skip (default — offline & zero cost)")
          .addOption("vision", "Vision LLM OCR (multimodal API)")
          .addOption("ocrmypdf", "Local ocrmypdf (Desktop only)")
          .setValue(this.plugin.settings.scannedPdfFallback || "skip")
          .onChange(async (v) => {
            this.plugin.settings.scannedPdfFallback = v;
            await this.plugin.saveSettings();
          });
      },
      { app: this.app }
    );

    tagSetting(new Setting(containerEl), "ocrLanguage")
      .setName("OCR language code")
      .setDesc("Tesseract / Vision language hint for scanned PDFs (e.g., eng, por, spa, fra, eng+por).")
      .addText((t) =>
        t
          .setPlaceholder("eng")
          .setValue(this.plugin.settings.ocrLanguage || "eng")
          .onChange(async (v) => {
            this.plugin.settings.ocrLanguage = String(v || "eng").trim() || "eng";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("ocrmypdf binary path (Desktop only)")
      .setDesc("Executable name or full path when Scanned PDF fallback is set to Local ocrmypdf.")
      .addText((t) =>
        t
          .setPlaceholder("ocrmypdf")
          .setValue(this.plugin.settings.ocrMyPdfPath || "ocrmypdf")
          .onChange(async (v) => {
            this.plugin.settings.ocrMyPdfPath = String(v || "ocrmypdf").trim() || "ocrmypdf";
            await this.plugin.saveSettings();
          })
      );

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "outputLanguage")
        .setName("Cross-lingual output language")
        .setDesc("Quotes ALWAYS stay 100% verbatim in the source document's original language; reasons, takeaways, and synthesis are written in this language."),
      (dd) => {
        for (const lang of TriageCore.CROSS_LINGUAL_PRESETS || ["match-source", "English"]) {
          dd.addOption(lang, lang === "match-source" ? "Match source document (default)" : lang);
        }
        dd.setValue(this.plugin.settings.outputLanguage || "match-source").onChange(async (v) => {
          this.plugin.settings.outputLanguage = v;
          await this.plugin.saveSettings();
        });
      },
      { app: this.app }
    );

    tagSetting(new Setting(containerEl), "crossLingualGloss")
      .setName("Include cross-lingual gloss")
      .setDesc("When Cross-lingual output language differs from source, request a concise translated [Gloss] under each verbatim quote.")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.crossLingualGloss !== false).onChange(async (v) => {
          this.plugin.settings.crossLingualGloss = v;
          await this.plugin.saveSettings();
        })
      );

    replaceTptSettingDropdown(
      tagSetting(new Setting(containerEl), "notebooklmDefaultDepth")
        .setName("NotebookLM default packet depth")
        .setDesc("Choose whether Command Center's NotebookLM tab defaults to Highlights Only or 350k-word chunked Full-Text bundles."),
      (dd) => {
        dd.addOption("highlights", "Highlights Only (fast)")
          .addOption("fulltext", "Full-Text (page-anchored 350k bundles)")
          .setValue(this.plugin.settings.notebooklmDefaultDepth || "highlights")
          .onChange(async (v) => {
            this.plugin.settings.notebooklmDefaultDepth = v;
            await this.plugin.saveSettings();
          });
      },
      { app: this.app }
    );

    tagSetting(new Setting(containerEl), "notebooklmMaxWordsPerBundle")
      .setName("NotebookLM max words per bundle")
      .setDesc("Maximum word count per merged full-text NotebookLM bundle (default: 350000).")
      .addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = "5000";
        t.inputEl.step = "10000";
        t.setPlaceholder("350000")
          .setValue(String(this.plugin.settings.notebooklmMaxWordsPerBundle ?? 350000))
          .onChange(async (v) => {
            const n = Number(String(v || "").trim());
            if (!Number.isFinite(n) || n < 5000) return;
            this.plugin.settings.notebooklmMaxWordsPerBundle = Math.round(n);
            await this.plugin.saveSettings();
          });
      });

    // ── Study Chronicle (L0–L5) & Colleague Share Kit ───────────────────────
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
      const chronRt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app);
      const chronCfg = chronRt.getStore().settings;
      new Setting(containerEl).setName("Study Chronicle (L0–L5) & Share Kit").setHeading();

      tagSetting(new Setting(containerEl), "chronicleVaultFolder")
        .setName("Study Chronicle Vault Folder")
        .setDesc("Vault folder where surgical Study Chronicle and L0–L5 stage slice Markdown files are stored (also indexed in Share Kit Cart).")
        .addText((t) =>
          t
            .setPlaceholder("_Study_Chronicles")
            .setValue(String(chronCfg.chronicleVaultFolder || "_Study_Chronicles"))
            .onChange(async (v) => {
              await chronRt.updateSettings({ chronicleVaultFolder: String(v || "").trim() || "_Study_Chronicles" });
            })
        );

      tagSetting(new Setting(containerEl), "chronicleAutoWriteVaultMd")
        .setName("Auto-update vault Study Chronicle (.md)")
        .setDesc("Surgically updates the Active Study Chronicle Markdown file on stage runs while preserving custom YAML frontmatter and manual prose above the machine state divider.")
        .addToggle((tg) =>
          tg.setValue(Boolean(chronCfg.chronicleAutoWriteVaultMd)).onChange(async (v) => {
            await chronRt.updateSettings({ chronicleAutoWriteVaultMd: v });
          })
        );

      tagSetting(new Setting(containerEl), "chronicleAutoActivateOnImport")
        .setName("Auto-activate Study Chronicle on .md import")
        .setDesc("Default OFF so loaded external Study Chronicles open safely in Read-Only Inspect Mode first without modifying your active study.")
        .addToggle((tg) =>
          tg.setValue(Boolean(chronCfg.chronicleAutoActivateOnImport)).onChange(async (v) => {
            await chronRt.updateSettings({ chronicleAutoActivateOnImport: v });
          })
        );

      tagSetting(new Setting(containerEl), "chronicleCrossAppSync")
        .setName("Cross-App Zotero ↔ Obsidian Study Chronicle sync")
        .setDesc("Synchronizes active Study Chronicle stage runs over localhost:23119 when Zotero Desktop is running.")
        .addToggle((tg) =>
          tg.setValue(Boolean(chronCfg.chronicleCrossAppSync)).onChange(async (v) => {
            await chronRt.updateSettings({ chronicleCrossAppSync: v });
          })
        );

      replaceTptSettingDropdown(
        tagSetting(new Setting(containerEl), "sentinelStaleMode")
          .setName("Library Sentinel Stale Watch")
          .setDesc("Flags downstream Study Chronicle stages Orange Stale when retracted papers, upgraded preprints, broken PDFs, missing DOIs, duplicate items, or unverified quotes are detected."),
        (dd) =>
          dd
            .addOption("auto", "Auto — Flag Active Study Stale (Default)")
            .addOption("on", "On — Flag All Chronicles in Library")
            .addOption("off", "Off — Disable Sentinel Stale Alerts")
            .setValue(chronCfg.sentinelStaleMode || "auto")
            .onChange(async (v) => {
              await chronRt.updateSettings({ sentinelStaleMode: v });
            }),
        { app: this.app }
      );
    }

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
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.installSuiteMultiWindowMenuGuard === "function"
    ) {
      AporiaPipelineGuideUI.installSuiteMultiWindowMenuGuard(
        this.app,
        (this.manifest && this.manifest.id) || "taxonomy-pdf-triage"
      );
    }

    this.addSettingTab(new TaxonomyTriageSettingTab(this.app, this));

    // v1.13.0–v1.18.0 Researcher Suite Command Center + Live Right-Sidebar Research Radar
    if (typeof this.registerView === "function" && typeof createCommandCenterViewClass === "function") {
      const CommandCenterView = createCommandCenterViewClass({
        ItemView,
        Modal,
        Menu,
        Scope,
        Notice,
        TFile,
        setIcon,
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
        Modal,
        Notice,
        TFile,
        TriageCore,
        CommandCenterCore,
        setIcon,
        setCssVar,
        setObsTip,
        VIEW_TYPE_RESEARCH_RADAR,
      });
      this.registerView(VIEW_TYPE_RESEARCH_RADAR, (leaf) => new ResearchRadarView(leaf, this));
    }

    if (typeof this.addRibbonIcon === "function") {
      this.addRibbonIcon("layout-dashboard", "Open Aporia Atelier Command Center", () => {
        this.activateCommandCenterView();
      });
      this.addRibbonIcon("radar", "Open Research Radar (Right Sidebar)", () => {
        this.activateResearchRadarView();
      });
    }

    this.addCommand({
      id: "open-command-center",
      name: "Open Aporia Atelier command center",
      callback: () => this.activateCommandCenterView(),
    });

    this.addCommand({
      id: "open-study-chronicle",
      name: "Open study chronicle and run library",
      callback: () => this.activateCommandCenterView("chronicle"),
    });

    this.addCommand({
      id: "open-package-builder",
      name: "Open 6-bay colleague package builder and share kit",
      callback: () => this.activateCommandCenterView("package-builder"),
    });

    this.addCommand({
      id: "open-quick-start-guide",
      name: "Open quick-start guide",
      callback: () => new QuickStartModal(this.app, this, this.getActiveHostDoc()).open(),
    });

    this.addCommand({
      id: "open-research-radar",
      name: "Open research radar (right sidebar)",
      callback: () => this.activateResearchRadarView(),
    });

    this.addCommand({
      id: "open-research-assets-hub",
      name: "Open research assets and triage analytics",
      callback: () => this.activateCommandCenterView("assets"),
    });

    this.addCommand({
      id: "open-handyman-workbench",
      name: "Open handyman workbench (diagnostics and safe repairs)",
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
      name: "Analyze PDF and generate Excalidraw visual book",
      callback: () => this.runActiveAnalysis({ forceVisualBook: true }),
    });

    this.addCommand({
      id: "build-visual-book-offline",
      name: "Build Excalidraw visual book from existing highlights (offline)",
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
      name: "Batch analyze vault PDFs…",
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
      name: "Undo or strip AI triage blocks from active note",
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
      name: "Undo or clear all triage assets for vault PDFs…",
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
      name: "Import shared taxonomy, REFI-QDA (.qdc/.qdpx), objective, or pack…",
      callback: () => {
        openTptModalInHost(new MethodologyImportModal(this.app, this, { defaultScope: "ask" }), this.getActiveHostDoc());
      },
    });

    this.addCommand({
      id: "export-refi-qda-codebook",
      name: "Export REFI-QDA codebook (.qdc) for NVivo, ATLAS.ti, or MAXQDA",
      callback: () =>
        this.exportRefiQdaCodebookQdc().catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`REFI-QDA codebook export failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "export-methodology-pack",
      name: "Export full research methodology pack (.md)",
      callback: () =>
        this.exportMethodologyPackMarkdown().catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`Export failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "manage-research-objectives",
      name: "Manage research objectives and project lenses…",
      callback: () => this.openResearchObjectivesModal(),
    });

    this.addCommand({
      id: "browse-discipline-presets",
      name: "Browse discipline methodology presets…",
      callback: () => this.openDisciplinePresetsModal(),
    });

    this.addCommand({
      id: "launch-live-playground",
      name: "Launch 60-second live playground (zero-download sandbox)",
      callback: () =>
        this.launchLivePlayground().catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`Playground failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "unlock-atelier-epoche",
      name: "Epoché: unlock Atelier collector visual book themes",
      callback: () => {
        this.unlockAtelierThemes();
      },
    });

    this.addCommand({
      id: "zing-selected-markdown",
      name: "AI Zing selected text (semantic highlight)",
      editorCallback: (editor, view) =>
        this.zingActiveSelection({ editor, view }).catch((e) => {
          console.error("[Taxonomy Triage]", e);
          new Notice(`AI Zing failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "triage-active-markdown-note",
      name: "AI highlight and triage active Markdown note…",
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
      name: "Run history, diff, and surgical pass-2 re-synthesize (active note)…",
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
      name: "Open NotebookLM studio and grounded prompt workbench",
      callback: () => {
        this.activateCommandCenterView("notebooklm");
      },
    });

    this.addCommand({
      id: "triage-multimodal-file",
      name: "Triage active file (PDF, EPUB, HTML, or transcript)",
      callback: () => {
        const f = this.app.workspace.getActiveFile();
        if (!f) {
          new Notice("Open or select a PDF, EPUB, HTML, VTT, SRT, or Whisper JSON file first.");
          return;
        }
        const ext = String(f.extension || "").toLowerCase();
        if (ext === "pdf") {
          this.analyzeVaultPdf(f);
        } else if (["epub", "html", "htm", "vtt", "srt", "json"].includes(ext)) {
          this.analyzeMultimodalFile(f).catch((e) => {
            console.error("[Taxonomy Triage]", e);
            new Notice(`Multimodal triage failed: ${e.message}`);
          });
        } else {
          new Notice(`Unsupported file type ".${ext}". Supported: .pdf, .epub, .html, .htm, .vtt, .srt, .json`);
        }
      },
    });

    this.addCommand({
      id: "clear-ai-markdown-highlights",
      name: "Clear [AI] Markdown highlights in active note",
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
        } else if (
          file instanceof TFile &&
          file.extension &&
          ["epub", "html", "htm", "vtt", "srt", "json"].includes(file.extension.toLowerCase())
        ) {
          menu.addItem((item) => {
            item
              .setTitle("Analyze with Taxonomy Triage (Full-Modality)")
              .setIcon("highlighter")
              .onClick(() =>
                this.analyzeMultimodalFile(file).catch((e) => {
                  console.error("[Taxonomy Triage]", e);
                  new Notice(`Multimodal triage failed: ${e.message}`);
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

    // Obsidian URI protocol handler for 1-click trigger from Zotero 7–11 Desktop
    if (typeof this.registerObsidianProtocolHandler === "function") {
      this.registerObsidianProtocolHandler("taxonomy-triage", async (params) => {
        await this.handleProtocolAction(params);
      });
    }

    if (typeof this.registerEvent === "function" && this.app?.workspace && typeof this.app.workspace.on === "function") {
      this.registerEvent(
        this.app.workspace.on("window-open", (_win, w) => {
          this.syncBodyCssVars(null, w?.document || null);
        })
      );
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

    // 2. Lightweight floating "✨ AI Zing" pill on Markdown selection ONLY when Taxonomy Note-Taker is NOT installed (multi-window aware, B3-W2-FA-52)
    this._standaloneZingDocBindings = this._standaloneZingDocBindings || new Map();
    const onMouseUpDoc = (evt) => {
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
        if (!doc || !doc.body) return;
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
    };
    const onKeyDownDoc = () => {
      if (this._standaloneZingPill) this.hideStandaloneZingPill();
    };
    const attachZingDoc = (doc) => {
      if (!doc || typeof doc.addEventListener !== "function") return;
      if (this._standaloneZingDocBindings.has(doc)) return;
      doc.addEventListener("mouseup", onMouseUpDoc);
      doc.addEventListener("keydown", onKeyDownDoc);
      this._standaloneZingDocBindings.set(doc, () => {
        try { doc.removeEventListener("mouseup", onMouseUpDoc); } catch (_) {}
        try { doc.removeEventListener("keydown", onKeyDownDoc); } catch (_) {}
      });
    };
    const detachZingDoc = (doc) => {
      if (!doc || !this._standaloneZingDocBindings.has(doc)) return;
      try { this._standaloneZingDocBindings.get(doc)(); } catch (_) {}
      this._standaloneZingDocBindings.delete(doc);
    };
    for (const d of this.getAllWorkspaceDocuments()) attachZingDoc(d);
    if (typeof this.registerEvent === "function" && this.app?.workspace?.on) {
      this.registerEvent(
        this.app.workspace.on("window-open", (_win, w) => {
          if (w && w.document) attachZingDoc(w.document);
        })
      );
      this.registerEvent(
        this.app.workspace.on("window-close", (_win, w) => {
          if (w && w.document) {
            detachZingDoc(w.document);
            if (this._standaloneZingPill && this._standaloneZingPill.ownerDocument === w.document) {
              this.hideStandaloneZingPill();
            }
          }
        })
      );
    }
  }

  onunload() {
    if (this._standaloneZingTimer) {
      clearTimeout(this._standaloneZingTimer);
      this._standaloneZingTimer = null;
    }
    if (this._standaloneZingDocBindings) {
      for (const cleanup of this._standaloneZingDocBindings.values()) {
        try { cleanup(); } catch (_) {}
      }
      this._standaloneZingDocBindings.clear();
    }
    if (this._saturationFileCache) this._saturationFileCache.clear();
    this._lastCorpusSaturationItems = null;
    this.dismissStatusBarStudyMenu();
    this.hideStandaloneZingPill();
    this.unregisterFromSuiteRegistry();
    if (typeof AporiaPipelineGuideUI !== "undefined") {
      try { AporiaPipelineGuideUI.dismissActiveWorkspaceMenu?.(); } catch (_) {}
      try { AporiaPipelineGuideUI.teardownFloatingSuiteDocks?.(this.app); } catch (_) {}
      try { AporiaPipelineGuideUI.teardownSuiteWorkspaceHistoryIfEmpty?.(this.app); } catch (_) {}
      try {
        AporiaPipelineGuideUI.teardownSuiteMultiWindowMenuGuard?.(
          this.app,
          (this.manifest && this.manifest.id) || "taxonomy-pdf-triage"
        );
      } catch (_) {}
    }
    for (const doc of this.getAllWorkspaceDocuments()) {
      if (!doc || !doc.body) continue;
      for (let i = 1; i <= 9; i++) {
        removeCssVar(doc.body, `--tpt-slot-${i}-rgb`);
      }
      for (let i = 1; i <= 6; i++) {
        removeCssVar(doc.body, `--tpt-obj-${i}-rgb`);
      }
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
    await this.loadRunLedgerIndex();
  }

  getRunLedgerIndexPath() {
    const dir = String(this.manifest?.dir || "").replace(/\/+$/, "");
    return dir ? `${dir}/run-ledger-index.json` : "";
  }

  getRunLedgerMap() {
    if (!this._runLedgerIndex || typeof this._runLedgerIndex !== "object") {
      this._runLedgerIndex = {};
      if (this.settings?.runLedger && typeof this.settings.runLedger === "object") {
        Object.assign(this._runLedgerIndex, this.settings.runLedger);
      }
    }
    return this._runLedgerIndex;
  }

  _extractLatestRunTimestamp(entries) {
    if (!Array.isArray(entries) || !entries.length) return 0;
    let best = 0;
    for (const e of entries) {
      if (!e || typeof e !== "object") continue;
      const raw = e.createdAt ?? e.timestamp ?? e.ts ?? e.date ?? 0;
      const parsed = typeof raw === "number" ? raw : Date.parse(String(raw));
      if (Number.isFinite(parsed) && parsed > best) best = parsed;
    }
    return best;
  }

  async loadRunLedgerIndex() {
    const next = {};
    const sidecarPath = this.getRunLedgerIndexPath();
    const adapter = this.app?.vault?.adapter;
    if (sidecarPath && adapter && typeof adapter.exists === "function" && typeof adapter.read === "function") {
      try {
        if (await adapter.exists(sidecarPath)) {
          const raw = await adapter.read(sidecarPath);
          const parsed = JSON.parse(raw || "{}");
          if (parsed && typeof parsed === "object") {
            const entriesObj = parsed.entries && typeof parsed.entries === "object" ? parsed.entries : parsed;
            for (const [k, v] of Object.entries(entriesObj)) {
              if (Array.isArray(v)) next[k] = v;
            }
          }
        }
      } catch (_) {}
    }

    const legacy = this.settings?.runLedger && typeof this.settings.runLedger === "object" ? this.settings.runLedger : {};
    const legacyKeys = Object.keys(legacy);
    let migrated = false;
    for (const k of legacyKeys) {
      if (!Array.isArray(legacy[k])) continue;
      if (!next[k]) {
        next[k] = legacy[k];
      } else {
        next[k] = this.mergeRunHistories(next[k], legacy[k]);
      }
      migrated = true;
    }

    this._runLedgerIndex = next;
    if (migrated && sidecarPath && adapter && typeof adapter.write === "function") {
      const wrote = await this.saveRunLedgerIndex();
      if (wrote) {
        this.settings.runLedger = {};
        try {
          await this.saveData(this.settings);
        } catch (_) {}
      }
    }
    return this._runLedgerIndex;
  }

  async saveRunLedgerIndex() {
    const map = this.getRunLedgerMap();
    const rawCap = Number(this.settings?.maxRunLedgerEntries);
    const maxEntries = Number.isFinite(rawCap) ? (rawCap <= 0 ? Infinity : Math.max(10, Math.round(rawCap))) : 5000;
    const keys = Object.keys(map);
    if (Number.isFinite(maxEntries) && keys.length > maxEntries) {
      const ranked = keys.map((k) => ({ k, ts: this._extractLatestRunTimestamp(map[k]) }));
      ranked.sort((a, b) => b.ts - a.ts || a.k.localeCompare(b.k));
      for (let i = maxEntries; i < ranked.length; i++) {
        delete map[ranked[i].k];
      }
    }
    const sidecarPath = this.getRunLedgerIndexPath();
    const adapter = this.app?.vault?.adapter;
    if (sidecarPath && adapter && typeof adapter.write === "function") {
      try {
        await adapter.write(sidecarPath, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), entries: map }));
        return true;
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  isModelUnavailableError(err) {
    if (err && (Number(err.status) === 404 || Number(err.statusCode) === 404)) return true;
    const msg = String((err && err.message) || err || "");
    return /\bstatus\s*404\b|HTTP\s*404\b|\b404\b.*model|model.*not found|is no longer available|is deprecated|was retired|not found for API version|does not exist/i.test(msg);
  }

  notifyLlmError(prefix, err) {
    const msg = String((err && err.message) || err || "Unknown error");
    if (!this.isModelUnavailableError(err)) {
      new Notice(`${prefix}: ${msg}`, 8000);
      return;
    }
    const hostDoc = this.getActiveHostDoc();
    if (!hostDoc || typeof hostDoc.createDocumentFragment !== "function") {
      new Notice(`${prefix}: ${msg} — open Settings and click ↻ Fetch models.`, 12000);
      return;
    }
    const frag = hostDoc.createDocumentFragment();
    const wrap = hostDoc.createElement("div");
    wrap.className = "tpt-notice-recovery";
    const textDiv = hostDoc.createElement("div");
    textDiv.textContent = `${prefix}: ${msg}`;
    wrap.appendChild(textDiv);
    const btn = hostDoc.createElement("button");
    btn.type = "button";
    btn.className = "tpt-mini-btn mod-cta";
    btn.textContent = "↻ Fetch Available Models";
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      btn.disabled = true;
      btn.textContent = "Fetching…";
      try {
        const list = await this.fetchLiveModels();
        if (!Array.isArray(list) || !list.length) {
          new Notice("No compatible models returned by endpoint.");
          return;
        }
        const cfg = this.getLlmConfig();
        const prov = cfg.provider || "gemini";
        openTptModalInHost(
          new SimpleItemPickerModal(
            this.app,
            list.map((m) => ({ id: m.id, label: m.label === m.id ? m.id : `${m.id} — ${m.label}` })),
            `Select an available ${prov} model…`,
            async (chosen) => {
              if (prov === "gemini") this.settings.geminiModel = chosen.id;
              else if (prov === "anthropic") this.settings.anthropicModel = chosen.id;
              else this.settings.openaiModel = chosen.id;
              await this.saveSettings();
              new Notice(`Updated ${prov} model to ${chosen.id}. Re-run triage when ready.`);
            }
          ),
          btn
        );
      } catch (fetchErr) {
        new Notice(`Fetch models failed: ${fetchErr?.message || fetchErr}`);
      } finally {
        btn.disabled = false;
        btn.textContent = "↻ Fetch Available Models";
      }
    });
    wrap.appendChild(btn);
    frag.appendChild(wrap);
    new Notice(frag, 14000);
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

  getZoteroDeskApi() {
    const g = typeof window !== "undefined" ? window : globalThis;
    try {
      const regApi = g?.__researcherSuiteRegistry?.getPlugin?.("taxonomy-zotero-sync");
      if (regApi && Number(regApi.apiVersion) >= 1) return regApi;
    } catch (_) {}
    const directApi = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"]?.api;
    if (directApi && Number(directApi.apiVersion) >= 1) return directApi;
    return null;
  }

  getZoteroApiKey() {
    if (this.settings.reuseZotFlowKey) {
      const zdSecKey = this.app.secretStorage?.getSecret?.("taxonomy-zotero-sync-api-key");
      if (zdSecKey) return String(zdSecKey);
      const zf = this.app.plugins?.plugins?.zotflow;
      const runtimeKey = zf?.settings?.zoteroapikey;
      if (runtimeKey) return String(runtimeKey);
      const secKey = this.app.secretStorage?.getSecret?.("zoteroapikey");
      if (secKey) return String(secKey);
    }
    const own = this.getSecret(SECRET_IDS.zotero, "zoteroApiKey");
    if (own) return own;
    if (this.getZoteroDeskApi()) {
      const zdSecKey = this.app.secretStorage?.getSecret?.("taxonomy-zotero-sync-api-key");
      if (zdSecKey) return String(zdSecKey);
    }
    return "";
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

  getActiveHostDoc() {
    try {
      const recentLeaf = this.app?.workspace?.getMostRecentLeaf?.();
      const leafDoc = recentLeaf?.view?.containerEl?.ownerDocument;
      if (leafDoc) return leafDoc;
    } catch (_) {}
    if (typeof activeDocument !== "undefined" && activeDocument) return activeDocument;
    return typeof document !== "undefined" ? document : null;
  }

  getAllWorkspaceDocuments(extraDoc = null) {
    const docs = new Set();
    if (typeof document !== "undefined" && document) docs.add(document);
    if (extraDoc && extraDoc.body) docs.add(extraDoc);
    try {
      if (this.app?.workspace && typeof this.app.workspace.iterateAllLeaves === "function") {
        this.app.workspace.iterateAllLeaves((leaf) => {
          const d = leaf?.view?.containerEl?.ownerDocument;
          if (d && d.body) docs.add(d);
        });
      }
    } catch (_) {}
    return [...docs];
  }

  syncBodyCssVars(activeObjectives = null, targetDoc = null) {
    const tax = this.resolveActiveTaxonomy();
    const objList = Array.isArray(activeObjectives) && activeObjectives.length
      ? activeObjectives
      : TriageCore.normalizeResearchProfiles(this.settings.researchProfiles).filter((p) => p.enabled !== false);
    const docs = targetDoc ? [targetDoc] : this.getAllWorkspaceDocuments();
    for (const doc of docs) {
      if (!doc || !doc.body) continue;
      for (const s of tax.slots) {
        const [r, g, b] = TriageCore.hexToRgb(s.hex);
        setCssVar(doc.body, `--tpt-slot-${s.num}-rgb`, `${r}, ${g}, ${b}`);
      }
      for (let i = 0; i < 6; i++) {
        const prof = objList[i];
        if (prof && prof.color) {
          const [r, g, b] = TriageCore.hexToRgb(prof.color);
          setCssVar(doc.body, `--tpt-obj-${i + 1}-rgb`, `${r}, ${g}, ${b}`);
        } else {
          removeCssVar(doc.body, `--tpt-obj-${i + 1}-rgb`);
        }
      }
    }
  }

  async copyPaletteJson(anchorEl = null) {
    const tax = this.resolveActiveTaxonomy();
    const json = JSON.stringify(
      TriageCore.buildPaletteJSON(tax.slots, { researchProfiles: this.settings.researchProfiles }),
      null,
      2
    );
    const ok = await copyTextInHost(anchorEl || this.getActiveHostDoc(), json);
    if (ok) {
      new Notice("Copied taxonomy palette JSON to clipboard.");
    } else {
      new Notice("Clipboard unavailable.");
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

  async copyObjectivesJson(anchorEl = null) {
    const json = JSON.stringify(TriageCore.buildObjectivesJSON(this.settings.researchProfiles), null, 2);
    const ok = await copyTextInHost(anchorEl || this.getActiveHostDoc(), json);
    if (ok) {
      new Notice("Copied Research Objectives JSON to clipboard.");
    } else {
      new Notice("Clipboard unavailable.");
    }
  }

  // ── Fail-Closed IRB Pseudonym Shield (W2-FA-02 / B2-W2-FA-04/05/19) ───────

  isLoopbackBaseUrl(urlStr) {
    const raw = String(urlStr || "").trim();
    if (!raw) return true;
    try {
      const u = new URL(raw);
      const host = String(u.hostname || "").toLowerCase();
      return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
    } catch (_) {
      return /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(raw);
    }
  }

  isLocalLlmProvider(providerIdOrCfg) {
    if (providerIdOrCfg && typeof providerIdOrCfg === "object") {
      const pid = String(providerIdOrCfg.provider || "").trim().toLowerCase();
      if (pid === "offline") return true;
      const baseURL = String(providerIdOrCfg.baseURL || providerIdOrCfg.baseUrl || "").trim();
      if (pid === "ollama" || pid === "lmstudio") {
        return this.isLoopbackBaseUrl(baseURL || this.settings?.openaiBaseURL || "");
      }
      if (pid === "openai") {
        return Boolean(baseURL) && this.isLoopbackBaseUrl(baseURL);
      }
      return false;
    }
    const pid = String(providerIdOrCfg || "").trim().toLowerCase();
    if (pid === "offline") return true;
    if (pid === "ollama" || pid === "lmstudio") {
      return this.isLoopbackBaseUrl(this.settings?.openaiBaseURL || "");
    }
    return false;
  }

  async loadDirectIrbStoreFailClosed() {
    const keyPath = (IrbShieldCore && IrbShieldCore.IRB_KEY_PATH) || "_IRB_Key_Local_Only/pseudonyms.json";
    const vault = this.app && this.app.vault;
    const af = vault && typeof vault.getAbstractFileByPath === "function" ? vault.getAbstractFileByPath(keyPath) : null;
    const adapter = vault && vault.adapter;
    let exists = Boolean(af);
    if (!exists && adapter && typeof adapter.exists === "function") {
      try {
        exists = Boolean(await adapter.exists(keyPath));
      } catch (existErr) {
        const err = new Error(`IRB Shield blocked external egress: unable to inspect ${keyPath} (${existErr?.message || existErr}).`);
        err.isIrbShieldBlock = true;
        throw err;
      }
    }
    if (!exists) return { exists: false, active: false, store: null };
    if (!IrbShieldCore || typeof IrbShieldCore.scrubTextWithShield !== "function") {
      const err = new Error(`IRB Shield blocked external egress: ${keyPath} is present, but irb-shield-core.js is unavailable.`);
      err.isIrbShieldBlock = true;
      throw err;
    }
    let rawJson = "";
    try {
      if (af && typeof vault.read === "function") rawJson = await vault.read(af);
      else if (adapter && typeof adapter.read === "function") rawJson = await adapter.read(keyPath);
      else throw new Error("Vault reader unavailable");
    } catch (readErr) {
      const err = new Error(`IRB Shield blocked external egress: ${keyPath} exists but could not be read (${readErr?.message || readErr}).`);
      err.isIrbShieldBlock = true;
      throw err;
    }
    let parsed = null;
    try {
      if (!rawJson || !String(rawJson).trim()) throw new Error("File is empty");
      parsed = JSON.parse(String(rawJson));
      if (!parsed || typeof parsed !== "object") throw new Error("Root JSON must be an object or array");
      if (!Array.isArray(parsed)) {
        for (const arrKey of ["entries", "participants", "pseudonyms"]) {
          if (parsed[arrKey] !== undefined && !Array.isArray(parsed[arrKey])) {
            throw new Error(`${arrKey} field must be an array`);
          }
        }
        for (const mapKey of ["realToPseudo", "pseudoToReal"]) {
          if (parsed[mapKey] !== undefined && (!parsed[mapKey] || typeof parsed[mapKey] !== "object" || Array.isArray(parsed[mapKey]))) {
            throw new Error(`${mapKey} field must be a plain object`);
          }
        }
      }
    } catch (parseErr) {
      const err = new Error(
        `IRB Shield blocked external egress: ${keyPath} exists but is corrupt (${parseErr?.message || parseErr}). Repair or remove it before sending content externally.`
      );
      err.isIrbShieldBlock = true;
      throw err;
    }
    const store = IrbShieldCore.normalizePseudonymStore(parsed);
    const active = Boolean(store && store.enabled !== false && Array.isArray(store.entries) && store.entries.length > 0);
    return { exists: true, active, store };
  }

  async scrubTextForIrbIfExternal(text, providerId = "external") {
    const raw = String(text == null ? "" : text);
    if (this.isLocalLlmProvider(providerId)) {
      return { text: raw, scrubbed: false, replacements: 0, matchedTokens: [], receipt: null, source: "local", irbActive: false };
    }
    // Always perform direct fail-closed disk check FIRST (B2-W2-FA-04).
    const direct = await this.loadDirectIrbStoreFailClosed();
    if (direct.exists && direct.store) {
      const sc = IrbShieldCore.scrubTextWithShield(raw, direct.store);
      return {
        text: sc.text,
        scrubbed: Boolean(sc.scrubbed),
        replacements: Number(sc.replacements) || 0,
        matchedTokens: Array.isArray(sc.matchedTokens) ? sc.matchedTokens : [],
        receipt: sc.receipt || null,
        source: "irb-core",
        irbActive: direct.active,
      };
    }

    const hostGlobal = typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null);
    const reg = hostGlobal ? hostGlobal.__researcherSuiteRegistry : null;
    if (reg && typeof reg.scrubIrbText === "function") {
      try {
        const res = await reg.scrubIrbText(raw);
        if (res && typeof res === "object" && typeof res.text === "string") {
          return {
            text: res.text,
            scrubbed: Boolean(res.scrubbed),
            replacements: Number(res.replacements) || 0,
            matchedTokens: Array.isArray(res.matchedTokens) ? res.matchedTokens : [],
            receipt: res.receipt || null,
            source: "registry",
            irbActive: Boolean(res.scrubbed || (res.receipt && res.receipt.active)),
          };
        }
      } catch (regErr) {
        const err = new Error(`IRB Shield blocked external egress: ${regErr?.message || regErr}`);
        err.isIrbShieldBlock = true;
        throw err;
      }
    }
    return { text: raw, scrubbed: false, replacements: 0, matchedTokens: [], receipt: null, source: "none", irbActive: false };
  }

  async scrubPromptForIrbIfExternal(prompt, providerIdOrCfg) {
    if (this.isLocalLlmProvider(providerIdOrCfg)) return prompt;
    if (typeof prompt === "string") {
      return (await this.scrubTextForIrbIfExternal(prompt, providerIdOrCfg)).text;
    }
    if (prompt && typeof prompt === "object") {
      const cloned = Object.assign({}, prompt);
      if (Array.isArray(cloned.images) && cloned.images.length > 0) {
        const direct = await this.loadDirectIrbStoreFailClosed();
        if (direct.active) {
          const err = new Error(
            "IRB Shield blocked external Vision OCR: scanned PDF page bitmaps cannot be text-scrubbed while _IRB_Key_Local_Only/pseudonyms.json is armed. Switch Scanned PDF Fallback to local ocrmypdf or use a loopback Ollama/LM Studio vision model."
          );
          err.isIrbShieldBlock = true;
          throw err;
        }
      }
      if (typeof cloned.system === "string") {
        cloned.system = (await this.scrubTextForIrbIfExternal(cloned.system, providerIdOrCfg)).text;
      }
      if (typeof cloned.user === "string") {
        cloned.user = (await this.scrubTextForIrbIfExternal(cloned.user, providerIdOrCfg)).text;
      }
      if (typeof cloned.jsonExample === "string") {
        cloned.jsonExample = (await this.scrubTextForIrbIfExternal(cloned.jsonExample, providerIdOrCfg)).text;
      }
      return cloned;
    }
    return prompt;
  }

  async scrubCompiledNotebookLMPacketForIrb(compiled) {
    if (!compiled || typeof compiled !== "object") return compiled;
    if (compiled._irbScrubbed) return compiled;
    if (typeof compiled.markdown === "string") {
      const sc = await this.scrubTextForIrbIfExternal(compiled.markdown, "notebooklm");
      if (sc && sc.scrubbed) {
        const receiptLine = sc.receipt ? `<!-- APORIA_IRB_RECEIPT_V1 ${JSON.stringify(sc.receipt)} -->\n` : "";
        compiled.markdown = receiptLine + sc.text;
        compiled.irbScrubbed = true;
        compiled.irbReplacements = sc.replacements;
      }
    }
    if (Array.isArray(compiled.bundles)) {
      const nextBundles = [];
      for (const b of compiled.bundles) {
        if (b && typeof b.markdown === "string") {
          const bsc = await this.scrubTextForIrbIfExternal(b.markdown, "notebooklm");
          const nextMd = bsc && bsc.scrubbed
            ? `${bsc.receipt ? `<!-- APORIA_IRB_RECEIPT_V1 ${JSON.stringify(bsc.receipt)} -->\n` : ""}${bsc.text}`
            : b.markdown;
          nextBundles.push(Object.assign({}, b, { markdown: nextMd }));
        } else {
          nextBundles.push(b);
        }
      }
      compiled.bundles = nextBundles;
    }
    compiled._irbScrubbed = true;
    return compiled;
  }

  async callLlmSafely(cfg, prompt, opts = {}) {
    const safePrompt = await this.scrubPromptForIrbIfExternal(prompt, cfg);
    return await TriageCore.callLLM(cfg, safePrompt, httpObsidian, opts);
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

  openResearchObjectivesModal(onDone = null, sourceEl = null) {
    const modal = new ResearchObjectivesModal(this.app, this, onDone);
    return openTptModalInHost(modal, sourceEl);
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

  _fmKey(fieldId, fallbackKey) {
    const pg = (typeof globalThis !== "undefined" && globalThis.AporiaPipelineGuideCore) || null;
    if (pg && typeof pg.resolveFrontmatterKey === "function") return pg.resolveFrontmatterKey(fieldId);
    return fallbackKey || fieldId;
  }

  _fmRead(fm, fieldId) {
    if (!fm || typeof fm !== "object") return undefined;
    const pg = (typeof globalThis !== "undefined" && globalThis.AporiaPipelineGuideCore) || null;
    if (pg && typeof pg.readFrontmatterField === "function") return pg.readFrontmatterField(fm, fieldId);
    return fm[fieldId];
  }

  async hydrateNoteFrontmatter(file, matrixRow) {
    if (!(file instanceof TFile) || !matrixRow) return;
    const props = {
      [this._fmKey("readingTier", "reading_tier")]: matrixRow.reading_tier,
      [this._fmKey("thesis", "thesis")]: matrixRow.thesis,
      [this._fmKey("methods", "methods")]: matrixRow.methods,
      [this._fmKey("findingsCount", "findings_count")]: Number(matrixRow.findings_count || 0),
      [this._fmKey("openGaps", "open_gaps")]: matrixRow.open_gaps,
      [this._fmKey("lensAlignment", "lens_alignment")]: matrixRow.lens_alignment,
      [this._fmKey("auditStatus", "audit_status")]: matrixRow.audit_health,
    };
    if (matrixRow.citekey) props[this._fmKey("citekey", "citekey")] = matrixRow.citekey;
    if (matrixRow.year) props.year = matrixRow.year;
    if (Array.isArray(matrixRow.authors) && matrixRow.authors.length) props.authors = matrixRow.authors;
    else if (matrixRow.author) props.author = matrixRow.author;
    const pg = (typeof globalThis !== "undefined" && globalThis.AporiaPipelineGuideCore) || null;
    await this.app.vault.process(file, (content) => {
      const migrated = pg && typeof pg.migrateMarkdownFrontmatterKeys === "function"
        ? pg.migrateMarkdownFrontmatterKeys(content).markdown
        : content;
      return TriageCore.upsertFrontmatterProperties(migrated, props);
    });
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
    let md = TriageCore.formatNotebookLMPacketMD(items, taxonomy, { groupBy, scopeName, dateISO });
    const sc = await this.scrubTextForIrbIfExternal(md, "notebooklm");
    if (sc && sc.scrubbed) {
      md = `${sc.receipt ? `<!-- APORIA_IRB_RECEIPT_V1 ${JSON.stringify(sc.receipt)} -->\n` : ""}${sc.text}`;
    }
    return this.writeVaultMarkdownFile(folder, `NotebookLM Packet — ${scopeName} (${dateISO})`, md, { openAfter });
  }

  async scrubExportValueForIrbFailClosed(val, target = "export") {
    const irbState = await this.loadDirectIrbStoreFailClosed();
    if (!irbState || !irbState.active) return { active: false, value: val };
    const scrubRec = async (v) => {
      if (typeof v === "string") {
        if (!v) return v;
        return (await this.scrubTextForIrbIfExternal(v, target)).text;
      }
      if (Array.isArray(v)) {
        const out = [];
        for (const item of v) out.push(await scrubRec(item));
        return out;
      }
      if (v && typeof v === "object" && !(v instanceof Uint8Array)) {
        const out = {};
        for (const [k, item] of Object.entries(v)) out[k] = await scrubRec(item);
        return out;
      }
      return v;
    };
    return { active: true, value: await scrubRec(val) };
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
    const scData = await this.scrubExportValueForIrbFailClosed(data, "advisor-brief");
    const irbActive = scData.active;
    const safeData = scData.value;
    const safeSvg = irbActive && visualBookSvg ? (await this.scrubTextForIrbIfExternal(visualBookSvg, "advisor-brief")).text : visualBookSvg;
    const rawHtml = TriageCore.renderAdvisorBriefHTML(safeData, {
      mode: isBatch ? "batch" : "single",
      taxonomy: effTax,
      activeProfiles,
      provider,
      model,
      dateISO,
      visualBookSvg: safeSvg,
      visualBookCore: VisualBookCore,
      layout: layout || this.settings.visualBookLayout || "bento",
      visualTheme: effTheme,
      includeColorKey: true,
      includeObjectiveBriefs: true,
      linkFor,
    });
    const html = irbActive ? (await this.scrubTextForIrbIfExternal(rawHtml, "advisor-brief")).text : rawHtml;
    const rawBaseLabel = String(scopeName || (safeData && (safeData.scopeName || safeData.title)) || "Triage").trim();
    const baseLabel = irbActive ? (await this.scrubTextForIrbIfExternal(rawBaseLabel, "advisor-brief")).text : rawBaseLabel;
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
    const scData = await this.scrubExportValueForIrbFailClosed(data, "defense-qa");
    const irbActive = scData.active;
    const safeData = scData.value;
    const llmFn =
      useLlm && cfg
        ? (prompt) => this.callLlmSafely(cfg, prompt)
        : null;
    const rawDeck = await TriageCore.generateDefenseQADeck(safeData, {
      taxonomy: effTax,
      activeProfiles,
      llm: llmFn,
      offlineOnly: !llmFn,
      linkFor,
      pdfPath,
    });
    const deck = irbActive ? (await this.scrubExportValueForIrbFailClosed(rawDeck, "defense-qa")).value : rawDeck;
    const rawBaseLabel = String(scopeName || (safeData && (safeData.scopeName || safeData.title)) || "Defense Prep").trim();
    const baseLabel = irbActive ? (await this.scrubTextForIrbIfExternal(rawBaseLabel, "defense-qa")).text : rawBaseLabel;
    const safePdfPath = irbActive && pdfPath ? (await this.scrubTextForIrbIfExternal(pdfPath, "defense-qa")).text : pdfPath;
    const desiredRetention = Math.max(0.7, Math.min(0.97, Number(this.settings.fsrsDesiredRetention) || 0.9));
    const includeFsrs = this.settings.exportDefenseQAFsrs !== false;
    const deckName = `Aporia Atelier::${baseLabel.replace(/::/g, " - ").slice(0, 60)}`;
    const rawMd = TriageCore.formatDefenseQAMarkdown(deck, effTax, {
      scopeName: baseLabel,
      dateISO,
      pdfPath: safePdfPath,
      includeFsrsMetadata: includeFsrs,
      desiredRetention,
    });
    const rawTsv = TriageCore.formatDefenseQAAnkiTSV(deck, effTax, { pdfPath: safePdfPath, deckName });
    const md = irbActive ? (await this.scrubTextForIrbIfExternal(rawMd, "defense-qa")).text : rawMd;
    const tsv = irbActive ? (await this.scrubTextForIrbIfExternal(rawTsv, "defense-qa")).text : rawTsv;
    const mdFile = await this.writeVaultMarkdownFile(folder, `Defense Q&A — ${baseLabel} (${dateISO})`, md, { openAfter });
    const tsvFile = await this.writeVaultTextFileWithExt(folder, `Defense Q&A Anki — ${baseLabel} (${dateISO})`, ".tsv", tsv, { openAfter: false });
    let apkgFile = null;
    if (this.settings.exportDefenseQAAnkiApkg !== false && deck && Array.isArray(deck.cards) && deck.cards.length > 0 && typeof TriageCore.exportDefenseQAAnkiAPKG === "function") {
      const apkgRes = TriageCore.exportDefenseQAAnkiAPKG(deck, effTax, {
        deckName,
        scopeName: baseLabel,
        dateISO,
        pdfPath: safePdfPath,
        desiredRetention,
      });
      apkgFile = await this.writeVaultBinaryFileWithExt(folder, `Defense Q&A Anki — ${baseLabel} (${dateISO})`, ".apkg", apkgRes.bytes);
    }
    return { mdFile, tsvFile, apkgFile, deck };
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
    const scData = await this.scrubExportValueForIrbFailClosed(data, "refi-qda");
    const irbActive = scData.active;
    const safeData = scData.value;
    const rawBaseLabel = String(scopeName || (safeData && (safeData.scopeName || safeData.title)) || "QDA Project").trim();
    const baseLabel = irbActive ? (await this.scrubTextForIrbIfExternal(rawBaseLabel, "refi-qda")).text : rawBaseLabel;
    const qdpxRes = TriageCore.exportRefiQdaQDPX(safeData, {
      projectName: baseLabel,
      scopeName: baseLabel,
      taxonomy: effTax,
      activeProfiles,
      linkFor,
      dateISO: effDate,
      origin: `Taxonomy Triage for Obsidian ${this.manifest?.version || ""}`.trim(),
      coderId: this.getCoderId(),
    });
    const rows = TriageCore.buildCodedExcerptsRows(safeData, {
      taxonomy: effTax,
      activeProfiles,
      linkFor,
    });
    const rawCsv = TriageCore.formatCodedExcerptsCSV(rows, { delimiter: "," });
    const csv = irbActive ? (await this.scrubTextForIrbIfExternal(rawCsv, "refi-qda")).text : rawCsv;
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

  captureChronicleRollbackSnapshot() {
    try {
      return {
        customSlots: JSON.parse(JSON.stringify(this.settings.customSlots || [])),
        taxonomyMode: this.settings.taxonomyMode,
        researchProfiles: JSON.parse(JSON.stringify(this.settings.researchProfiles || [])),
        activeResearchProfileId: this.settings.activeResearchProfileId || "",
      };
    } catch (_) {
      return null;
    }
  }

  async restoreChronicleRollbackSnapshot(snap) {
    if (!snap || typeof snap !== "object") return false;
    if (Array.isArray(snap.customSlots) && snap.customSlots.length) {
      this.settings.customSlots = JSON.parse(JSON.stringify(snap.customSlots));
    }
    if (snap.taxonomyMode) {
      this.settings.taxonomyMode = snap.taxonomyMode;
    }
    if (Array.isArray(snap.researchProfiles)) {
      this.settings.researchProfiles = JSON.parse(JSON.stringify(snap.researchProfiles));
    }
    if (typeof snap.activeResearchProfileId === "string") {
      this.settings.activeResearchProfileId = snap.activeResearchProfileId;
    }
    await this.saveSettings();
    return true;
  }

  async applyChronicleActivationPayload(payload) {
    if (!payload || typeof payload !== "object") return false;
    const cohort = payload.cohort && typeof payload.cohort === "object" ? payload.cohort : {};
    let changed = false;
    if (Array.isArray(cohort.paletteSlots) && cohort.paletteSlots.length > 0) {
      this.settings.customSlots = cohort.paletteSlots.map((s, i) => ({
        num: s.num || i + 1,
        name: s.name || `Slot ${i + 1}`,
        label: s.label || "",
        hex: s.hex || "#FFD400",
        enabled: s.enabled !== false,
      }));
      changed = true;
    }
    if (
      Array.isArray(cohort.objectiveIds) &&
      cohort.objectiveIds.length > 0 &&
      Array.isArray(this.settings.researchProfiles) &&
      this.settings.researchProfiles.length > 0
    ) {
      const idSet = new Set(cohort.objectiveIds);
      let matchedAny = false;
      for (const p of this.settings.researchProfiles) {
        if (p && idSet.has(p.id)) matchedAny = true;
      }
      if (matchedAny) {
        for (const p of this.settings.researchProfiles) {
          if (p) p.enabled = idSet.has(p.id);
        }
        changed = true;
      }
    }
    if (changed) {
      await this.saveSettings();
    }
    return changed;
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
    const addBtn = toolbar.createEl("button", { type: "button", cls: "mod-cta", text: "+ Add Objective" });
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
      this.openDisciplinePresetsModal(() => refresh(), presetBtn);
    });
    const impBtn = toolbar.createEl("button", { text: "📂 Import (.md / Note / Pack / JSON)…" });
    setObsTip(impBtn, "Import an Objective (.md), Full Methodology Pack, Batch Report, or JSON — selectively import Objectives, Taxonomy, or Both");
    impBtn.addEventListener("click", () => {
      const impModal = new MethodologyImportModal(this.app, this, {
        defaultScope: "ask",
        onComplete: () => refresh(),
      });
      openTptModalInHost(impModal, impBtn);
    });
    const expPackBtn = toolbar.createEl("button", { text: "📦 Export Methodology Pack (.md)" });
    setObsTip(expPackBtn, "Save your active Color Taxonomy + all active Research Objectives as one reloadable Markdown file for sharing or archival");
    expPackBtn.addEventListener("click", async () => {
      await this.exportMethodologyPackMarkdown();
    });
    const copyJsonBtn = toolbar.createEl("button", { text: "Copy JSON" });
    setObsTip(copyJsonBtn, "Copy raw Research Objectives JSON to your clipboard for quick transfer to Zotero");
    copyJsonBtn.addEventListener("click", async () => {
      await this.copyObjectivesJson(copyJsonBtn);
    });

    if (archivedCount > 0 || this._showArchivedObjectives) {
      mountTptAvionicsRocker(toolbar, {
        label: `Show Archived (${archivedCount})`,
        checked: this._showArchivedObjectives,
        compact: true,
        cls: "tpt-archived-toggle",
        onChange: (next) => {
          this._showArchivedObjectives = next;
          refresh();
        },
      });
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
      const cardHex = TriageCore.validHex(prof.color, TriageCore.DEFAULT_OBJECTIVE_COLOR);
      const card = containerEl.createDiv({
        cls: `tpt-profile-card${prof.archived ? " is-archived" : ""}${isExpanded ? " is-expanded" : ""}`,
      });
      setCssVar(card, "--tpt-obj-accent", cardHex);
      const head = card.createDiv({ cls: "tpt-profile-head" });

      mountTptAvionicsRocker(head, {
        label: "Enabled",
        checked: !prof.archived && prof.enabled !== false,
        disabled: Boolean(prof.archived),
        compact: true,
        tip: prof.archived ? "Restore before enabling" : "Include this objective during triage & synthesis",
        onChange: async (next) => {
          prof.enabled = next;
          await this.saveSettings();
        },
      });

      const colInp = head.createEl("input", { type: "color", cls: "tpt-profile-color-input" });
      colInp.value = cardHex;
      setObsTip(colInp, "Block accent color in Summary Notes & Visual Books");
      colInp.addEventListener("change", async () => {
        prof.color = colInp.value.toUpperCase();
        setCssVar(card, "--tpt-obj-accent", prof.color);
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
        const notePicker = new MultiSelectContextSourceModal(this.app, {
          title: "🔎 Search & Attach Vault Notes",
          objectiveName: prof.name || "Research Objective",
          placeholder: "Filter vault notes by title or folder path…",
          existingIds,
          hostDoc: (addNoteBtn && addNoteBtn.ownerDocument) || (containerEl && containerEl.ownerDocument) || null,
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
        });
        openTptModalInHost(notePicker, addNoteBtn);
      });

      const addZotBtn = actRow.createEl("button", { text: "+ Attach Zotero Item(s)…" });
      setObsTip(addZotBtn, "Search your running Zotero Desktop library live (or Zotero-linked vault literature notes) and multi-select without closing");
      addZotBtn.addEventListener("click", () => {
        this.openProfileZoteroSourcePicker(prof, () => refresh(), {
          hostDoc: (addZotBtn && addZotBtn.ownerDocument) || (containerEl && containerEl.ownerDocument) || null,
          sourceEl: addZotBtn,
        });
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
          const ok = await copyTextInHost(copyObjBtn, md);
          new Notice(ok ? `Copied "${prof.name}" Markdown to clipboard.` : "Clipboard unavailable.");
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
    const zdApi = this.getZoteroDeskApi();
    if (zdApi && typeof zdApi.getItems === "function") {
      try {
        const rows = zdApi.getItems(q ? { query: q } : undefined) || [];
        if (Array.isArray(rows) && rows.length) {
          const ordered = q
            ? rows
            : rows.slice().sort((a, b) => String(b?.dateModified || "").localeCompare(String(a?.dateModified || "")));
          return ordered.slice(0, 40).map((row) => ({
            key: row.key,
            itemType: row.itemType,
            title: row.title || row.key,
            label: row.displayLabel || (row.creators ? `${row.creators}${row.year ? ` (${row.year})` : ""} — ${row.title || row.key}` : (row.title || row.key)),
            libraryScope: row.libraryScope || "users/0",
            libraryName: row.libraryName || "",
            data: {
              title: row.title || "",
              abstractNote: row.abstractNote || "",
              date: row.date || "",
            },
          }));
        }
      } catch (_) {}
    }
    const headers = this.getZoteroLocalApiHeaders();
    const zPort = this.getZoteroLocalPort();
    const urls = q
      ? [
          `http://localhost:${zPort}/api/users/0/items/top?limit=40&q=${encodeURIComponent(q.slice(0, 60))}`,
          `http://localhost:${zPort}/api/users/0/items?limit=40&q=${encodeURIComponent(q.slice(0, 60))}`,
        ]
      : [
          `http://localhost:${zPort}/api/users/0/items/top?limit=25&sort=dateModified&direction=desc`,
          `http://localhost:${zPort}/api/users/0/items/top?limit=25`,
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
    const libScope = picked.libraryScope && /^(?:users|groups)\/\d+$/i.test(String(picked.libraryScope))
      ? String(picked.libraryScope)
      : "users/0";
    let loadedNotesFromDesk = false;
    const zdApi = this.getZoteroDeskApi();
    if (zdApi && typeof zdApi.getAllNotes === "function") {
      try {
        const notes = zdApi.getAllNotes({ parentItemId: `${libScope}:${String(picked.key).toUpperCase()}` }) || [];
        if (Array.isArray(notes) && notes.length) {
          loadedNotesFromDesk = true;
          for (const ch of notes.slice(0, 25)) {
            const plain = String(ch?.fullText || ch?.rawHtml || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            if (plain) parts.push(`Note: ${plain.slice(0, 1200)}`);
          }
        }
      } catch (_) {}
    }
    if (!loadedNotesFromDesk) {
      try {
        const zPort = this.getZoteroLocalPort();
        const chRes = await httpObsidian({
          url: `http://localhost:${zPort}/api/${libScope}/items/${encodeURIComponent(picked.key)}/children?limit=25`,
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
    }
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
    const raw = await this.callLlmSafely(cfg, prompt);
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
    const curProv = this.settings.provider || "gemini";
    if (curProv === "offline" && (requestedTier !== "frontier" || !this.settings.frontierEnabled)) {
      return {
        provider: "offline",
        model: "deterministic-9slot",
        apiKey: "",
        baseURL: "",
        tier: "offline",
        isEscalated: false,
        fallbackUsed: false,
      };
    }
    const rawSettings = {
      provider: curProv,
      geminiModel: this.settings.geminiModel || TriageCore.DEFAULT_GEMINI_MODEL,
      geminiApiKey: this.getSecret(SECRET_IDS.gemini, "geminiApiKey"),
      anthropicModel: this.settings.anthropicModel || TriageCore.DEFAULT_ANTHROPIC_MODEL,
      anthropicApiKey: this.getSecret(SECRET_IDS.anthropic, "anthropicApiKey"),
      openaiBaseURL: this.settings.openaiBaseURL || "http://localhost:11434/v1",
      openaiModel: this.settings.openaiModel || "qwen2.5:7b",
      openaiApiKey: this.getSecret(SECRET_IDS.openai, "openaiApiKey"),
      openaiJsonMode: !!this.settings.openaiJsonMode,
      frontierEnabled: Boolean(this.settings.frontierEnabled),
      frontierProvider: this.settings.frontierProvider || curProv,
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
    if (cfg && cfg.provider === "offline") return;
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
    await this.callLlmSafely(cfg, tinyPrompt);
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

  buildZoteroContextFromKey(key, groupOrLibId = null, sourceNoteFile = null, attachmentOnly = false, title = "", extra = null) {
    const ext = extra && typeof extra === "object" ? extra : null;
    const rawScope = ext && ext.libraryScope ? String(ext.libraryScope).trim() : "";
    const grpFromScope = /^groups\/(\d+)$/i.exec(rawScope)?.[1] || "";
    const lib = groupOrLibId != null && String(groupOrLibId).trim() !== ""
      ? String(groupOrLibId).trim()
      : (grpFromScope || this.getDefaultZoteroLibraryId());
    const out = {
      mode: "zotero",
      libraryID: lib,
      key: String(key || "").trim().toUpperCase(),
      attachmentOnly: !!attachmentOnly,
      title: String(title || sourceNoteFile?.basename || key || "Zotero PDF"),
      sourceNoteFile: sourceNoteFile || null,
    };
    if (rawScope) out.libraryScope = rawScope;
    if (ext && ext.parentKey && /^[A-Z0-9]{8}$/i.test(String(ext.parentKey).trim())) {
      out.parentKey = String(ext.parentKey).trim().toUpperCase();
    }
    if (ext && ext.vaultPath) out.vaultPath = String(ext.vaultPath);
    return out;
  }

  resolveZoteroContext() {
    const leafView = this.app.workspace.getMostRecentLeaf?.()?.view;
    const vType = leafView?.getViewType?.();

    // 1a. Zotero Desk PDF Reader tab (Layer 0)
    if (vType === "taxonomy-zotero-sync-pdf") {
      const st = leafView.getState?.() || leafView.state || {};
      const attKey = st.attachmentKey ? String(st.attachmentKey).trim().toUpperCase() : "";
      const parentKey = st.parentKey ? String(st.parentKey).trim().toUpperCase() : "";
      const scope = String(st.libraryScope || "users/0").trim() || "users/0";
      const vaultPath = String(st.vaultPath || "").trim();
      const groupId = /^groups\/(\d+)$/i.exec(scope)?.[1] || "";
      const title = String(st.title || st.filename || leafView.getDisplayText?.() || attKey || parentKey);
      if (attKey || parentKey) {
        return this.buildZoteroContextFromKey(
          attKey || parentKey,
          groupId,
          null,
          Boolean(attKey),
          title,
          { libraryScope: scope, parentKey, vaultPath }
        );
      }
    }

    // 1b. Zotero Desk standalone note tab (Layer 0)
    if (vType === "taxonomy-zotero-sync-note") {
      const ns = leafView.noteState || leafView.getState?.() || leafView.state || {};
      let scope = String(ns.libraryScope || "").trim();
      let parentKey = ns.parentKey ? String(ns.parentKey).trim().toUpperCase() : "";
      let parentTitle = String(ns.parentTitle || "").trim();
      if (!parentKey && ns.parentItemId) {
        const mPid = /^((?:users|groups)\/\d+):([A-Z0-9]{8})$/i.exec(String(ns.parentItemId).trim());
        if (mPid) {
          if (!scope) scope = mPid[1];
          parentKey = mPid[2].toUpperCase();
        }
      }
      if (!parentKey) {
        const zdApi = this.getZoteroDeskApi();
        if (zdApi && typeof zdApi.getAllNotes === "function") {
          const notes = zdApi.getAllNotes() || [];
          const wantId = ns.noteId ? String(ns.noteId) : "";
          const wantKey = ns.key ? String(ns.key).toUpperCase() : "";
          const hit = notes.find((n) => (wantId && n.id === wantId) || (wantKey && String(n.key || "").toUpperCase() === wantKey));
          if (hit) {
            if (!scope) scope = String(hit.libraryScope || "users/0");
            if (hit.parentKey) parentKey = String(hit.parentKey).toUpperCase();
            if (!parentTitle && hit.parentTitle) parentTitle = String(hit.parentTitle);
          }
        }
      }
      if (parentKey) {
        if (!scope) scope = "users/0";
        const groupId = /^groups\/(\d+)$/i.exec(scope)?.[1] || "";
        return this.buildZoteroContextFromKey(
          parentKey,
          groupId,
          null,
          false,
          parentTitle || String(ns.title || parentKey),
          { libraryScope: scope, parentKey }
        );
      }
    }

    // 2a. ZotFlow PDF Reader tab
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

    // 2b. ZotFlow standalone child-note tab (resolve its parent item automatically)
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

    // 3. Active Markdown literature note (Zotero Desk, ZotFlow, OR ZotLit frontmatter & body links)
    const mdFile = this.app.workspace.getActiveFile();
    if (mdFile && mdFile.extension === "md") {
      const cache = this.app.metadataCache.getFileCache(mdFile);
      const fm = cache?.frontmatter;
      const zKey = fm && (fm["zotero-key"] || fm["item-key"] || fm["zotero_key"]);
      if (zKey && /^[A-Z0-9]{8}$/i.test(String(zKey).trim())) {
        const zLib = String(fm["zotero-library"] || "").trim();
        const zGrp = fm["zotero-group-id"] !== undefined ? String(fm["zotero-group-id"]).trim() : "";
        const libraryScope = zLib || (zGrp ? `groups/${zGrp}` : "");
        const libId = zGrp
          || (zLib.startsWith("groups/") ? zLib.slice(7) : "")
          || (fm["library-id"] !== undefined ? String(fm["library-id"]) : this.getDefaultZoteroLibraryId());
        return this.buildZoteroContextFromKey(
          zKey,
          libId,
          mdFile,
          false,
          String(fm.title || mdFile.basename),
          libraryScope ? { libraryScope } : null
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
    if (vType === "taxonomy-zotero-sync-pdf") {
      const zCtx = this.resolveZoteroContext();
      if (zCtx?.vaultPath) {
        const vf = this.app.vault.getAbstractFileByPath(normalizePath(zCtx.vaultPath));
        if (vf instanceof TFile && String(vf.extension || "").toLowerCase() === "pdf") {
          return this.analyzeVaultPdf(vf, null, { forceVisualBook });
        }
      }
      if (zCtx) return this.analyzeZoteroPdf(zCtx, { forceVisualBook });
    }
    if (vType === "taxonomy-zotero-sync-note" || vType === "zotflow-zotero-reader-view" || vType === "zotflow-note-editor-view") {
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
    const vType = noteView?.getViewType?.();
    const isRichZoteroNote = vType === "zotflow-note-editor-view" || vType === "taxonomy-zotero-sync-note";
    const highlightFormat = fmt === "span" || (fmt === "auto" && isRichZoteroNote) ? "span" : "mark";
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
      llmOverride: (prompt) => this.callLlmSafely(cfg, prompt, { isCancelled }),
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
      outputLanguage: this.settings.outputLanguage || "match-source",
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
    } else if (cfg && cfg.provider === "offline") {
      report("🎨 Offline…", "Running $0.00 deterministic 9-slot offline extraction on note", 35);
      const pseudoPage = {
        pageIndex: 0,
        label: "Note",
        view: [0, 0, 612, 792],
        items: [{ str: rawContent, transform: [1, 0, 0, 1, 72, 720], width: 468, height: 12 }],
      };
      plan = TriageCore.runDeterministicOfflineTriage({
        pages: [pseudoPage],
        taxonomy,
        activeProfiles,
        maxHighlights: 36,
      });
      if (Array.isArray(includeSlots) && includeSlots.length) {
        plan.highlights = (plan.highlights || []).filter((h) => includeSlots.includes(String(h.slot)));
      }
      spans = (plan.highlights || []).map((h) => ({ slot: h.slot, text: h.text, reason: h.reason }));
      appliedCount = plan.highlights ? plan.highlights.length : 0;
      droppedCount = 0;
      chunksScanned = 1;
      if (!appliedCount) {
        return { skipped: true, reason: "0 deterministic prose spans matched", chunksScanned, droppedCount };
      }
    } else {
      const ntStyle = this.getNoteTakerHighlightStyleDefaults();
      const mdRes = await TriageCore.runMarkdownTriage({
        text: rawContent,
        taxonomy,
        llmConfig: cfg,
        http: httpObsidian,
        llmOverride: (prompt) => this.callLlmSafely(cfg, prompt, { isCancelled }),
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
      (!cfg || cfg.provider !== "offline") &&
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
    await this.app.fileManager.trashFile(file);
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
        let isGeneratedSummary = false;
        try {
          const fm = this.app.metadataCache?.getFileCache?.(compFile)?.frontmatter || {};
          const rawTxt =
            typeof this.app.vault.cachedRead === "function"
              ? await this.app.vault.cachedRead(compFile)
              : await this.app.vault.read(compFile);
          isGeneratedSummary = Boolean(
            String(rawTxt || "").includes(TriageCore.SUMMARY_START) ||
              fm.triage_generated === true ||
              fm.tpt_schema === "tpt-summary-v1" ||
              (Array.isArray(fm.tags) && fm.tags.some((tg) => /^#?triage-ai-summary$/i.test(String(tg))))
          );
        } catch (_) {
          isGeneratedSummary = false;
        }
        if (isGeneratedSummary) {
          seen.add(compFile.path);
          summaries.push(compFile);
        }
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
      openTptModalInHost(modal, this.getActiveHostDoc());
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
    const MULTI_EXTS = new Set(["epub", "vtt", "srt", "html", "htm"]);
    const list = (Array.isArray(files) ? files : []).filter((f) => {
      if (!(f instanceof TFile)) return false;
      const ext = String(f.extension || "").toLowerCase();
      if (ext === "pdf") return !this.isGeneratedVisualBookPdf(f);
      if (ext === "md" && !/\.excalidraw\.md$/i.test(f.path)) return true;
      if (MULTI_EXTS.has(ext)) return true;
      return false;
    });
    if (!list.length) {
      new Notice("No supported PDF, Markdown, EPUB, transcript, or HTML files available for batch analysis.");
      return null;
    }
    const targets = [];
    for (const f of list) {
      const ext = String(f.extension || "").toLowerCase();
      if (ext === "md") {
        targets.push(await this.detectMarkdownTriageState(f));
      } else if (MULTI_EXTS.has(ext)) {
        targets.push(Object.assign({ kind: "multimodal" }, this.detectPdfTriageState(f)));
      } else {
        targets.push(Object.assign({ kind: "pdf" }, this.detectPdfTriageState(f)));
      }
    }
    const modal = new BatchTriageModal(this.app, this, Object.assign({ title, targets }, extraOpts || {}));
    return openTptModalInHost(modal, extraOpts && extraOpts.sourceEl ? extraOpts.sourceEl : null);
  }

  openVaultPdfPicker({ forceVisualBook = false } = {}) {
    const pdfs = this.collectAllVaultPdfs();
    if (!pdfs.length) {
      new Notice("No PDF files found in this vault.");
      return;
    }
    openTptModalInHost(
      new PdfPickerModal(this.app, pdfs, (file) => {
        this.analyzeVaultPdf(file, null, { forceVisualBook });
      }),
      this.getActiveHostDoc()
    );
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

  async extractPagesWithFallback(pdfFile, arrayBuffer, { cfg = null, onStatus = null, isCancelled = null } = {}) {
    const pages = await this.extractPagesFromBuffer(arrayBuffer);
    if (TriageCore.hasExtractableText(pages).hasText) return pages;
    const mode = String(this.settings.scannedPdfFallback || "skip").toLowerCase();
    if (mode === "skip") return pages;

    const scan = TriageCore.detectScannedPdfPages(pages);
    if (!scan.isScannedDoc) return pages;

    if (mode === "vision" && cfg) {
      try {
        if (typeof onStatus === "function") onStatus("Running Vision LLM OCR on scanned PDF pages…");
        const pdfjs = await loadPdfJs();
        const task = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
        const doc = await task.promise;
        try {
          const targetIdxs = scan.lowTextPages.slice(0, 12);
          const ocrPages = [];
          for (let i = 0; i < targetIdxs.length; i += 4) {
            if (typeof isCancelled === "function" && isCancelled()) throw new Error("Triage cancelled");
            const batch = targetIdxs.slice(i, i + 4);
            const specs = [];
            for (const pIdx of batch) {
              const page = await doc.getPage(pIdx + 1);
              const vp = page.getViewport({ scale: 1.5 });
              const canvas = document.createElement("canvas");
              canvas.width = Math.max(1, Math.floor(vp.width));
              canvas.height = Math.max(1, Math.floor(vp.height));
              const ctx = canvas.getContext("2d");
              await page.render({ canvasContext: ctx, viewport: vp }).promise;
              const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
              specs.push({ pageIndex: pIdx, pageNumber: pIdx + 1, dataUrl });
            }
            const ocrPrompt = TriageCore.buildVisionOcrPrompt(specs, {
              sourceLanguage: this.settings.ocrLanguage || "auto",
            });
            const raw = await this.callLlmSafely(cfg, ocrPrompt, { isCancelled });
            ocrPages.push(...TriageCore.parseVisionOcrResponse(raw, specs));
          }
          if (ocrPages.length) return ocrPages;
        } finally {
          try { await doc.destroy(); } catch (_) {}
        }
      } catch (e) {
        if ((typeof isCancelled === "function" && isCancelled()) || (e && e.isIrbShieldBlock)) throw e;
        new Notice(`Vision OCR fallback failed: ${e.message || e}`);
      }
      return pages;
    }

    if (mode === "ocrmypdf" && !Platform?.isMobileApp && Platform?.isDesktopApp && typeof window !== "undefined") {
      const reqKey = "require";
      const deskReq = typeof window[reqKey] === "function" ? window[reqKey] : null;
      if (deskReq) {
        let fsMod = null;
        let tmpDir = "";
        let tmpOut = "";
        let tmpIn = "";
        try {
          if (typeof onStatus === "function") onStatus("Running local ocrmypdf on desktop…");
          const cp = deskReq("child_process");
          const osMod = deskReq("os");
          const pathMod = deskReq("path");
          fsMod = deskReq("fs");
          tmpDir = fsMod.mkdtempSync(pathMod.join(osMod.tmpdir(), "tpt-ocr-"));
          try { fsMod.chmodSync(tmpDir, 0o700); } catch (_) {}
          tmpIn = pathMod.join(tmpDir, "in.pdf");
          tmpOut = pathMod.join(tmpDir, "out.pdf");
          fsMod.writeFileSync(tmpIn, new Uint8Array(arrayBuffer), { mode: 0o600 });
          const bin = String(this.settings.ocrMyPdfPath || "ocrmypdf").trim() || "ocrmypdf";
          const args = TriageCore.buildOcrMyPdfArgs(tmpIn, tmpOut, {
            language: this.settings.ocrLanguage || "eng",
          });
          await new Promise((resolve, reject) => {
            cp.execFile(bin, args, { timeout: 180000 }, (err) => (err ? reject(err) : resolve()));
          });
          const ocrBuf = fsMod.readFileSync(tmpOut);
          const ab = ocrBuf.buffer.slice(ocrBuf.byteOffset, ocrBuf.byteOffset + ocrBuf.byteLength);
          return await this.extractPagesFromBuffer(ab);
        } catch (e) {
          new Notice(`Local ocrmypdf unavailable or failed: ${e.message || e}. Install ocrmypdf or switch fallback to Vision LLM OCR.`);
        } finally {
          try { if (fsMod && tmpIn && fsMod.existsSync(tmpIn)) fsMod.unlinkSync(tmpIn); } catch (_) {}
          try { if (fsMod && tmpOut && fsMod.existsSync(tmpOut)) fsMod.unlinkSync(tmpOut); } catch (_) {}
          try {
            if (fsMod && tmpDir && fsMod.existsSync(tmpDir)) {
              if (typeof fsMod.rmSync === "function") fsMod.rmSync(tmpDir, { recursive: true, force: true });
              else fsMod.rmdirSync(tmpDir);
            }
          } catch (_) {}
        }
      }
    }
    return pages;
  }

  async analyzeMultimodalFile(file) {
    let cfg;
    try {
      cfg = this.getLlmConfig();
      this.ensureLlmReady(cfg);
    } catch (e) {
      new Notice(e.message);
      return;
    }
    const ext = String(file.extension || "").toLowerCase();
    const taxonomy = this.resolveActiveTaxonomy();
    let cancelled = false;
    const progress = new ProgressModal(this.app, `Analyzing ${file.basename} (.${ext})`, () => { cancelled = true; });
    openTptModalInHost(progress, this.getActiveHostDoc());
    try {
      let pages = [];
      let labelTag = ext.toUpperCase();
      if (ext === "epub") {
        progress.setStatus("Unpacking EPUB chapters offline…");
        const buf = await this.app.vault.readBinary(file);
        const res = TriageCore.extractPagesFromEpubBytes(new Uint8Array(buf));
        pages = res.pages;
        labelTag = `EPUB (${res.chapterCount} ch.)`;
      } else if (ext === "html" || ext === "htm") {
        progress.setStatus("Parsing HTML snapshot offline…");
        const txt = await this.app.vault.read(file);
        const res = TriageCore.extractPagesFromHtmlSnapshot(txt, { title: file.basename });
        pages = res.pages;
        labelTag = `HTML (${res.sectionCount} sec.)`;
      } else {
        progress.setStatus("Parsing timestamped transcript offline…");
        const txt = await this.app.vault.read(file);
        const res = TriageCore.extractPagesFromTranscript(txt, { title: file.basename });
        pages = res.pages;
        labelTag = `${res.format.toUpperCase()} (${res.cueCount} cues)`;
      }
      if (!pages.length) {
        progress.close();
        new Notice(`No extractable prose found in ${file.name}.`);
        return;
      }
      const activeProfiles = this.getActiveResearchProfiles();
      const plan =
        cfg.provider === "offline"
          ? TriageCore.runDeterministicOfflineTriage({
              pages,
              taxonomy,
              activeProfiles,
              maxHighlights: 36,
            })
          : await TriageCore.runTriage({
              pages,
              taxonomy,
              opts: Object.assign(
                TriageCore.effectiveChunkOpts(cfg, {
                  pagesPerChunk: this.settings.pagesPerChunk,
                  overlapPages: this.settings.overlapPages,
                  maxCharsPerChunk: this.settings.maxCharsPerChunk,
                  maxPerPage: this.settings.maxPerPage,
                  skipReferences: false,
                }),
                {
                  activeProfiles,
                  outputLanguage: this.settings.outputLanguage || "match-source",
                  includeGloss: this.settings.crossLingualGloss !== false,
                }
              ),
              isCancelled: () => cancelled,
              onProgress: ({ chunkIndex, totalChunks }) => {
                progress.setStatus(`Analyzing ${labelTag} chunk ${chunkIndex + 1}/${totalChunks}…`);
              },
              llm: (prompt) => this.callLlmSafely(cfg, prompt, { isCancelled: () => cancelled }),
            });
      progress.close();
      if (cancelled) return;
      plan.audit = TriageCore.auditTriagePlan(plan, { pages, taxonomy });
      const activeNote = this.getActiveMarkdownFile(null);
      const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
      openTptModalInHost(
        new TriagePreviewModal(this.app, {
          plugin: this,
          title: file.basename,
          plan,
          taxonomy,
          isZoteroMode: false,
          hasActiveNote: !!activeNote,
          defaultDest: this.settings.destination,
          visualBookEnabled: this.settings.visualBookEnabledInPreview !== false,
          visualBookAlsoExportPdf: !!this.settings.visualBookAlsoExportPdf,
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
          noteIncludeTaxonomyKey: this.settings.noteIncludeTaxonomyKey,
          noteIncludeObjectiveBrief: this.settings.noteIncludeObjectiveBrief,
          onManageObjectives: (onUpdated, sourceEl) => this.openResearchObjectivesModal(onUpdated, sourceEl),
          onBrowsePresets: (onUpdated, sourceEl) => this.openDisciplinePresetsModal(onUpdated, sourceEl),
          onOpenCommandCenter: () => this.activateCommandCenterView("objectives"),
          onConfirm: async (opts) => {
            await this.applyVaultPdfPlan(file, activeNote, plan, taxonomy, null, opts);
          },
        }),
        this.getActiveHostDoc()
      );
    } catch (e) {
      progress.close();
      if (!cancelled) this.notifyLlmError("Multimodal triage", e, cfg);
    }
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
    openTptModalInHost(progress, this.getActiveHostDoc());

    try {
      progress.setStatus("Reading PDF text layer via PDF.js…");
      const buf = await this.app.vault.readBinary(pdfFile);
      const pages = await this.extractPagesWithFallback(pdfFile, buf, {
        cfg,
        onStatus: (msg) => progress.setStatus(msg),
        isCancelled: () => cancelled,
      });

      const pass1Profiles = this.getActiveResearchProfiles();
      const plan =
        cfg.provider === "offline"
          ? TriageCore.runDeterministicOfflineTriage({
              pages,
              taxonomy,
              activeProfiles: pass1Profiles,
              maxHighlights: 36,
            })
          : await TriageCore.runTriage({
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
                {
                  activeProfiles: pass1Profiles,
                  outputLanguage: this.settings.outputLanguage || "match-source",
                  includeGloss: this.settings.crossLingualGloss !== false,
                }
              ),
              isCancelled: () => cancelled,
              onProgress: ({ chunkIndex, totalChunks }) => {
                progress.setStatus(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
              },
              llm: (prompt) =>
                this.callLlmSafely(cfg, prompt, {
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
      openTptModalInHost(
        new TriagePreviewModal(this.app, {
          plugin: this,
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
        onManageObjectives: (onUpdated, sourceEl) => this.openResearchObjectivesModal(onUpdated, sourceEl),
        onBrowsePresets: (onUpdated, sourceEl) => this.openDisciplinePresetsModal(onUpdated, sourceEl),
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
            cfg.provider !== "offline" &&
            ((wantAnyVisual && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0);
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
      }), this.getActiveHostDoc());
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy Triage]", e);
        this.notifyLlmError("Analysis failed", e);
      }
    }
  }

  async readZoteroDeskPdf(zCtx) {
    const zdApi = this.getZoteroDeskApi();
    if (!zdApi || typeof zdApi.resolveAttachmentBinary !== "function" || !zCtx || !zCtx.key) return null;
    try {
      let row = null;
      let spec = null;
      if (zCtx.vaultPath) {
        spec = {
          vaultPath: zCtx.vaultPath,
          attachmentKey: zCtx.attachmentOnly ? zCtx.key : "",
          parentKey: zCtx.parentKey || "",
          libraryScope: zCtx.libraryScope || "",
        };
      } else if (zCtx.attachmentOnly) {
        spec = {
          attachmentKey: zCtx.key,
          parentKey: zCtx.parentKey || "",
          libraryScope: zCtx.libraryScope || "",
        };
      } else {
        row = typeof zdApi.getItemByKey === "function"
          ? zdApi.getItemByKey(zCtx.key, zCtx.libraryScope || undefined)
          : null;
        spec = {
          itemKey: zCtx.key,
          attachmentKey: row?.primaryPdf?.key || "",
          parentKey: zCtx.key,
          libraryScope: row?.libraryScope || zCtx.libraryScope || "",
        };
      }
      const arrayBuffer = await zdApi.resolveAttachmentBinary(spec);
      if (!arrayBuffer || !(arrayBuffer.byteLength > 0)) return null;
      const scope = String(spec.libraryScope || "");
      return {
        arrayBuffer,
        attKey: spec.attachmentKey || (zCtx.attachmentOnly ? zCtx.key : ""),
        parentKey: spec.parentKey || (!zCtx.attachmentOnly ? zCtx.key : ""),
        libraryScope: scope,
        libraryID: (/^groups\/(\d+)$/i.exec(scope)?.[1]) || zCtx.libraryID || "",
        title: row?.title || zCtx.title || spec.attachmentKey || zCtx.key,
        source: "zotero-desk",
      };
    } catch (_) {
      return null;
    }
  }

  async openZoteroDeskTriageWorkspace(zoteroRows, opts = {}) {
    const list = (Array.isArray(zoteroRows) ? zoteroRows : []).filter(Boolean);
    if (!list.length) {
      new Notice("No Zotero items selected for Taxonomy Triage.");
      return null;
    }
    const targets = [];
    for (const row of list) {
      if (row.hasPdf) {
        const sig = row.suiteSignals || {};
        const noteFile = row.notePath ? this.app.vault.getAbstractFileByPath(row.notePath) : null;
        let hasSummary = Boolean(sig.triageLabel);
        if (!hasSummary && noteFile instanceof TFile) {
          try {
            const st = await this.detectMarkdownTriageState(noteFile);
            hasSummary = Boolean(st && (st.hasSummary || st.alreadyTriaged));
          } catch (_) {}
        }
        const zCtx = {
          key: row.key,
          attachmentKey: row.primaryPdf ? row.primaryPdf.key : "",
          libraryScope: row.libraryScope || "users/0",
          title: row.title || row.citekey || row.key,
          citekey: row.citekey || "",
          notePath: row.notePath || "",
        };
        const subLabel = [row.citekey ? `@${row.citekey}` : "", row.year || "", `${zCtx.libraryScope}:${row.key}`]
          .filter(Boolean)
          .join(" · ");
        targets.push({
          kind: "zotero-pdf",
          zCtx,
          file: {
            basename: zCtx.title,
            path: subLabel,
            stat: { size: 0 },
          },
          alreadyTriaged: Boolean(hasSummary || sig.hasVisualBook),
          hasSummary,
          hasExcalidraw: Boolean(row.excalPath),
          hasPdfVisual: Boolean(sig.hasVisualBook && !row.excalPath),
        });
      } else if (row.notePath) {
        const nf = this.app.vault.getAbstractFileByPath(row.notePath);
        if (nf instanceof TFile && !/\.excalidraw\.md$/i.test(nf.path)) {
          const mdTarget = await this.detectMarkdownTriageState(nf);
          targets.push(mdTarget);
        }
      }
    }
    if (!targets.length) {
      new Notice("Selected Zotero item(s) have no attached PDFs or synced Literature Notes yet.");
      return null;
    }
    const singleZot = targets.length === 1 && targets[0].kind === "zotero-pdf" ? targets[0].zCtx : null;
    const modal = new BatchTriageModal(this.app, this, {
      title:
        opts.title ||
        (targets.length === 1
          ? `Triage: ${targets[0].file.basename}`
          : `Batch Taxonomy Triage (${targets.length} Zotero Items)`),
      targets,
      modeHint: opts.modeHint || "",
      skipTriagedDefault: opts.skipTriagedDefault !== false,
      onSingleInteractivePreview: singleZot ? () => this.analyzeZoteroPdf(singleZot) : null,
    });
    return openTptModalInHost(modal, opts.sourceEl || this.getActiveHostDoc());
  }

  async compileZoteroCollectionNotebookLMPacket(zoteroRows, scopeName = "Zotero Collection") {
    const list = (Array.isArray(zoteroRows) ? zoteroRows : []).filter(Boolean);
    const taxonomy = this.resolveActiveTaxonomy();
    const packetItems = [];
    for (const row of list) {
      const nf = row.notePath ? this.app.vault.getAbstractFileByPath(row.notePath) : null;
      let addedFromNote = false;
      if (nf instanceof TFile) {
        const plan = await this.buildPlanFromCompanionNote(nf, taxonomy);
        const meta = this.extractMetadataFromNote(nf, row.title || nf.basename);
        if (plan && Array.isArray(plan.highlights) && plan.highlights.length) {
          packetItems.push({
            title: meta.title || row.title || nf.basename,
            citekey: row.citekey || meta.citekey || "",
            year: row.year || meta.year || "",
            citation: meta.citation || "",
            plan,
            synthesis: null,
          });
          addedFromNote = true;
        }
      }
      if (!addedFromNote && row.key) {
        const zCtx = {
          key: row.key,
          attachmentOnly: false,
          libraryScope: row.libraryScope || "users/0",
          title: row.title || row.citekey || row.key,
        };
        const zdAnns = this.readZoteroDeskAnnotations(zCtx);
        if (zdAnns.length) {
          const zGroups = this.convertZoteroAnnotationsToGroups(zdAnns, taxonomy, {
            isLocalApi: true,
            zLibPath: String(zCtx.libraryScope).startsWith("groups/") ? String(zCtx.libraryScope) : "library",
          });
          const highlights = [];
          const bySlot = {};
          let hIdx = 0;
          for (const g of zGroups) {
            const sNum = String(g.slot?.num || "1");
            for (const q of g.quotes || []) {
              const pNum = Math.max(1, parseInt(String(q.pageLabel || "1").replace(/[^\d]/g, ""), 10) || 1);
              hIdx++;
              highlights.push({
                id: `zann_${row.key}_${hIdx}`,
                slot: sNum,
                pageIndex: pNum - 1,
                pageLabel: q.pageLabel || String(pNum),
                text: q.text,
                reason: q.reason || "",
                linkUrl: q.linkUrl || "",
                rects: [],
                sortIndex: "",
              });
              bySlot[sNum] = (bySlot[sNum] || 0) + 1;
            }
          }
          if (highlights.length) {
            packetItems.push({
              title: row.title || row.citekey || row.key,
              citekey: row.citekey || "",
              year: row.year ? String(row.year) : "",
              citation: "",
              plan: {
                pagesScanned: highlights.reduce((m, h) => Math.max(m, (h.pageIndex || 0) + 1), 0),
                chunks: 0,
                highlights,
                skipped: [],
                takeaways: [],
                stats: { verified: highlights.length, skipped: 0, bySlot },
              },
              synthesis: null,
            });
          }
        }
      }
    }
    if (!packetItems.length) {
      await this.activateCommandCenterView("notebooklm");
      new Notice(`Opened NotebookLM Studio — triage, highlight in Zotero Desk, or sync Literature Notes in "${scopeName}" first to include verbatim [p. X | @citekey] quotes.`);
      return null;
    }
    const MAX_WORDS_PER_PART = 350000;
    const countWords = (s) => (String(s || "").trim().match(/\S+/g) || []).length;
    const dateISO = new Date().toISOString().slice(0, 10);
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const partBuckets = [];
    let curBucket = [];
    let curWords = 0;
    for (const item of packetItems) {
      const singleMd = TriageCore.formatNotebookLMPacketMD([item], taxonomy, { groupBy: "slot", scopeName, dateISO });
      const w = countWords(singleMd);
      if (curBucket.length > 0 && curWords + w > MAX_WORDS_PER_PART) {
        partBuckets.push(curBucket);
        curBucket = [item];
        curWords = w;
      } else {
        curBucket.push(item);
        curWords += w;
      }
    }
    if (curBucket.length > 0) partBuckets.push(curBucket);

    const savedFiles = [];
    for (let i = 0; i < partBuckets.length; i++) {
      const partSuffix = partBuckets.length > 1 ? ` (Part ${i + 1} of ${partBuckets.length})` : "";
      let md = TriageCore.formatNotebookLMPacketMD(partBuckets[i], taxonomy, {
        groupBy: "slot",
        scopeName: `${scopeName}${partSuffix}`,
        dateISO,
      });
      const sc = await this.scrubTextForIrbIfExternal(md, "notebooklm");
      if (sc && sc.scrubbed) {
        md = `${sc.receipt ? `<!-- APORIA_IRB_RECEIPT_V1 ${JSON.stringify(sc.receipt)} -->\n` : ""}${sc.text}`;
      }
      const safeScopeName = (await this.scrubTextForIrbIfExternal(scopeName, "notebooklm")).text || "Collection";
      const f = await this.writeVaultMarkdownFile(
        folder,
        `NotebookLM Packet — ${safeScopeName}${partSuffix} (${dateISO})`,
        md,
        { openAfter: i === 0 }
      );
      savedFiles.push(f);
    }
    new Notice(
      `Compiled NotebookLM Packet (${packetItems.length} paper${packetItems.length === 1 ? "" : "s"}${savedFiles.length > 1 ? `, ${savedFiles.length} parts ≤350k words` : ""}): ${savedFiles[0].path}`
    );
    return savedFiles[0];
  }

  async clearZoteroItemsTriageAssets(zoteroRows, scopeLabel = "selected Zotero items") {
    const list = (Array.isArray(zoteroRows) ? zoteroRows : []).filter(Boolean);
    const filesToClear = [];
    const seen = new Set();
    const wantKeys = new Set();
    const wantCitekeys = new Set();
    const wantTitles = new Set();
    for (const row of list) {
      if (row.key) wantKeys.add(String(row.key).trim().toUpperCase());
      if (row.citekey) wantCitekeys.add(String(row.citekey).replace(/^@/, "").trim().toLowerCase());
      if (row.title) wantTitles.add(TriageCore.sanitizeFileName(String(row.title).trim()).toLowerCase());
      for (const p of [row.notePath, row.excalPath, row.svgPath]) {
        if (!p || seen.has(p)) continue;
        const f = this.app.vault.getAbstractFileByPath(p);
        if (f instanceof TFile) {
          seen.add(p);
          filesToClear.push(f);
        }
      }
    }
    const allFiles = typeof this.app.vault.getFiles === "function" ? this.app.vault.getFiles() : [];
    const vbFolder = normalizePath(String(this.settings.visualBookFolder || "Visual Summaries").trim());
    for (const f of allFiles) {
      if (!(f instanceof TFile) || seen.has(f.path)) continue;
      const lowerPath = f.path.toLowerCase();
      const isExcal = lowerPath.endsWith(".excalidraw.md");
      const isVbPdf = f.extension === "pdf" && this.isGeneratedVisualBookPdf(f);
      const inVbFolder = Boolean(vbFolder && f.path.startsWith(`${vbFolder}/`));
      if (!inVbFolder || (!isExcal && !isVbPdf)) continue;
      const fm = this.app.metadataCache?.getFileCache?.(f)?.frontmatter;
      const fmKey = fm && String(fm.zotero_key || fm["zotero-key"] || "").trim().toUpperCase();
      const fmCk = fm && String(fm.citekey || fm.citationKey || "").replace(/^@/, "").trim().toLowerCase();
      const baseLow = f.basename.toLowerCase();
      const matchedByMeta = (fmKey && wantKeys.has(fmKey)) || (fmCk && wantCitekeys.has(fmCk));
      const matchedByTitle = [...wantTitles].some((tl) => tl.length >= 8 && baseLow.includes(tl));
      if (matchedByMeta || matchedByTitle) {
        seen.add(f.path);
        filesToClear.push(f);
      }
    }

    const zdApi = this.getZoteroDeskApi();
    const zotDeleteOps = [];
    if (zdApi && typeof zdApi.callLocalWriteBridge === "function") {
      const allNotes = typeof zdApi.getAllNotes === "function" ? zdApi.getAllNotes() || [] : [];
      for (const row of list) {
        const scope = row.libraryScope || "users/0";
        if (typeof zdApi.isScopeEditable === "function" && !zdApi.isScopeEditable(scope)) continue;
        const itemKey = String(row.key || "").trim().toUpperCase();
        if (!itemKey) continue;
        const anns = typeof zdApi.getAnnotationsForItem === "function" ? zdApi.getAnnotationsForItem(itemKey, scope) || [] : [];
        const aiAnns = anns.filter((a) => {
          const tags = (Array.isArray(a.tags) ? a.tags : []).map((tg) => String((tg && tg.tag) || tg || "").trim());
          const hasAiTag = tags.some((tg) => /^#?(?:ai-first-pass|triage-slot-\d+)$/i.test(tg));
          const hasAiPrefix = /^\[AI\]/i.test(String(a.comment || "").trim());
          return hasAiTag && hasAiPrefix;
        });
        const aiNotes = allNotes.filter(
          (n) =>
            String(n.parentKey || "").toUpperCase() === itemKey &&
            String(n.libraryScope || "users/0") === scope &&
            ((Array.isArray(n.tags) && n.tags.some((tg) => /^#?triage-ai-summary$/i.test(String((tg && tg.tag) || tg || "")))) ||
              /data-tpt-ai-summary\s*=\s*["']1["']/i.test(String(n.note || n.html || "")))
        );
        const rawTags = Array.isArray(row.tags) ? row.tags : [];
        const triageTags = rawTags
          .map((t) => (typeof t === "string" ? t : t?.tag || ""))
          .filter((tg) => /^#?triage-(?:slot-\d+|tier-(?:[123]|full-read|skim|parked)|full-read|skim|parked|ai-summary)$/i.test(String(tg).trim()));
        if (aiAnns.length || aiNotes.length || triageTags.length) {
          zotDeleteOps.push({ scope, itemKey, aiAnns, aiNotes, triageTags });
        }
      }
    }

    if (!filesToClear.length && !zotDeleteOps.length) {
      new Notice(`No vault or Zotero AI triage outputs found for ${scopeLabel}.`);
      return false;
    }

    let clearedAny = false;
    const totalZotAnns = zotDeleteOps.reduce((a, o) => a + o.aiAnns.length, 0);
    const totalZotNotes = zotDeleteOps.reduce((a, o) => a + o.aiNotes.length, 0);
    const totalZotTags = zotDeleteOps.reduce((a, o) => a + o.triageTags.length, 0);
    if (filesToClear.length > 0) {
      const zotSuffix = zotDeleteOps.length
        ? ` (+ ${totalZotAnns} Zotero [AI] highlight(s), ${totalZotNotes} Zotero AI summary note(s), ${totalZotTags} #triage-* tag(s))`
        : "";
      const res = await this.runInteractiveClearAllTriage(filesToClear, `${scopeLabel}${zotSuffix}`);
      if (!res || res.cancelled) return false;
      clearedAny = res.deletedTotal > 0 || clearedAny;
    } else if (zotDeleteOps.length > 0) {
      const zParts = [];
      if (totalZotAnns) zParts.push(`trash ${totalZotAnns} Zotero [AI] highlight(s)`);
      if (totalZotNotes) zParts.push(`trash ${totalZotNotes} Zotero AI summary note(s)`);
      if (totalZotTags) zParts.push(`strip ${totalZotTags} #triage-* tag(s)`);
      const confirmed = await new Promise((resolve) => {
        let acted = false;
        const modal = new ConfirmModal(
          this.app,
          "Undo / Clear Zotero AI Triage Assets",
          `Clear Zotero AI triage outputs for ${scopeLabel} (${zParts.join("; ")})? Manual highlights, manual notes, and source PDFs remain untouched.`,
          `Clear Zotero AI Artifacts`,
          async () => {
            acted = true;
            resolve(true);
          }
        );
        const origClose = modal.onClose.bind(modal);
        modal.onClose = () => {
          origClose();
          if (!acted) resolve(false);
        };
        openTptModalInHost(modal, this.getActiveHostDoc());
      });
      if (!confirmed) return false;
    }
    let deletedZotAnns = 0;
    let deletedZotNotes = 0;
    let strippedZotTags = 0;
    for (const op of zotDeleteOps) {
      for (const a of op.aiAnns) {
        const aKey = a.annotationKey || a.key;
        if (!aKey) continue;
        try {
          const r = await zdApi.callLocalWriteBridge({
            action: "delete-annotation",
            libraryScope: op.scope,
            itemKey: aKey,
          });
          if (r && r.ok) deletedZotAnns++;
        } catch (_) {}
      }
      for (const n of op.aiNotes) {
        const nKey = n.key;
        if (!nKey) continue;
        try {
          const r = await zdApi.callLocalWriteBridge({
            action: "delete-note",
            libraryScope: op.scope,
            itemKey: nKey,
          });
          if (r && r.ok) deletedZotNotes++;
        } catch (_) {}
      }
      if (op.triageTags.length && typeof zdApi.patchZoteroItemTags === "function") {
        try {
          await zdApi.patchZoteroItemTags(
            { libraryScope: op.scope, key: op.itemKey },
            { remove: op.triageTags }
          );
          strippedZotTags += op.triageTags.length;
        } catch (_) {}
      }
    }
    if (deletedZotAnns || deletedZotNotes || strippedZotTags) {
      clearedAny = true;
      new Notice(
        `Cleared Zotero [AI] triage artifacts (${deletedZotAnns} highlight${deletedZotAnns === 1 ? "" : "s"}, ${deletedZotNotes} summary note${deletedZotNotes === 1 ? "" : "s"}, ${strippedZotTags} #triage-* tag${strippedZotTags === 1 ? "" : "s"}; manual annotations preserved).`
      );
    }
    return clearedAny;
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
    openTptModalInHost(progress, this.getActiveHostDoc());

    try {
      progress.setStatus("Reading PDF from Zotero Desk…");
      let cached = await this.readZoteroDeskPdf(zCtx);
      if (!cached?.arrayBuffer) {
        progress.setStatus("Checking ZotFlow local PDF cache…");
        cached = await this.readZotFlowPdfFromIndexedDB(zCtx);
      }
      let attKey = cached?.attKey || (zCtx.attachmentOnly ? zCtx.key : "");
      let docTitle = cached?.title || zCtx.title || attKey;
      let buf = cached?.arrayBuffer || null;
      let libPrefix = "";
      const zdApiLocal = this.getZoteroDeskApi();
      const canLocalPush = Boolean(
        attKey &&
        zdApiLocal &&
        typeof zdApiLocal.callLocalWriteBridge === "function" &&
        typeof zdApiLocal.isScopeEditable === "function" &&
        zdApiLocal.isScopeEditable(libPrefix || zCtx.libraryScope || "users/0")
      );
      let canPushHighlights = Boolean((this.settings.zoteroEnabled && zApiKey) || canLocalPush);

      if (canPushHighlights && this.settings.zoteroEnabled && zApiKey) {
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
        const knownScope = String(zCtx.libraryScope || cached?.libraryScope || "").trim();
        if (/^(?:groups|users)\/\d+$/i.test(knownScope)) {
          libPrefix = knownScope;
        } else {
          const defaultLib = this.getDefaultZoteroLibraryId();
          const curLib = String(zCtx.libraryID || cached?.libraryID || defaultLib || "");
          libPrefix = curLib && defaultLib && curLib !== defaultLib ? `groups/${curLib}` : `users/${curLib || "0"}`;
        }
      }

      if (!buf) {
        if (!zApiKey) {
          throw new Error(
            "PDF is not available via Zotero Desk or ZotFlow cache yet. Ensure Zotero Desk is indexed (or open the PDF once in ZotFlow) or enable Zotero integration + API key in Taxonomy Triage settings."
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
              "PDF file is not available in Zotero Desk, Zotero Cloud (404), or ZotFlow's IndexedDB cache. Run Taxonomy Triage directly inside Zotero 7–11 (works on all local PDFs), or copy the PDF into your vault."
            );
          }
          throw dlErr;
        }
      }
      if (cancelled) return;

      progress.setStatus("Extracting PDF text layer…");
      const pages = await this.extractPagesWithFallback(null, buf, {
        cfg,
        onStatus: (msg) => progress.setStatus(msg),
        isCancelled: () => cancelled,
      });

      const pass1Profiles = this.getActiveResearchProfiles();
      const plan =
        cfg.provider === "offline"
          ? TriageCore.runDeterministicOfflineTriage({
              pages,
              taxonomy,
              activeProfiles: pass1Profiles,
              maxHighlights: 36,
            })
          : await TriageCore.runTriage({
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
                this.callLlmSafely(cfg, prompt, {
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
      openTptModalInHost(
        new TriagePreviewModal(this.app, {
          plugin: this,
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
        onManageObjectives: (onUpdated, sourceEl) => this.openResearchObjectivesModal(onUpdated, sourceEl),
        onBrowsePresets: (onUpdated, sourceEl) => this.openDisciplinePresetsModal(onUpdated, sourceEl),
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
            if (this.settings.zoteroEnabled && zApiKey) {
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
            } else if (canLocalPush && attKey) {
              for (const h of plan.highlights || []) {
                if (includeSlots?.length && !includeSlots.includes(String(h.slot))) continue;
                const slotDef = (taxonomy.slots || []).find((s) => String(s.num) === String(h.slot));
                const colorHex = String(slotDef?.hex || "#FFD400").toLowerCase();
                const commentPrefix = `[AI] ${slotDef?.name || `Slot ${h.slot}`}`;
                const commentTxt = h.reason ? `${commentPrefix} — ${h.reason}` : commentPrefix;
                try {
                  const r = await zdApiLocal.callLocalWriteBridge({
                    action: "create-annotation",
                    libraryScope: libPrefix,
                    attachmentKey: attKey,
                    annotationType: "highlight",
                    annotationText: h.text || "",
                    annotationComment: commentTxt,
                    annotationColor: colorHex,
                    annotationPageLabel: String(h.pageLabel || (h.pageIndex + 1)),
                    annotationSortIndex: h.sortIndex || (typeof TriageCore.sortIndexFor === "function" ? TriageCore.sortIndexFor(h.pageIndex || 0, 0) : `${String(h.pageIndex || 0).padStart(5, "0")}|000000|00000`),
                    annotationPosition: {
                      pageIndex: Number(h.pageIndex || 0),
                      rects: Array.isArray(h.rects) && h.rects.length ? h.rects : [[72, 700, 300, 714]],
                    },
                    tags: [`triage-slot-${h.slot}`, "ai-first-pass"],
                  });
                  if (r && r.ok && r.key) {
                    annKeyMap.set(h.id, r.key);
                    createdCount++;
                  }
                } catch (_) {}
              }
            }
          }

          const wantAnyVisual = Boolean(generateVisualBook || generatePdf);
          const activeProfiles = this.getActiveResearchProfiles(profileIds);
          const needSynthesis =
            cfg.provider !== "offline" &&
            ((wantAnyVisual && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0);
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
      }), this.getActiveHostDoc());
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy Triage]", e);
        this.notifyLlmError("Zotero analysis failed", e);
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

    this.triggerZoteroRefresh();
    return { annKeyMap, createdCount: Object.keys(created).length, dupSkipped };
  }

  triggerZoteroRefresh() {
    const zdApi = this.getZoteroDeskApi();
    if (zdApi && typeof zdApi.syncNow === "function") {
      try {
        Promise.resolve(zdApi.syncNow({ quiet: true })).catch(() => {});
      } catch (_) {}
    }
    if (this.app.plugins?.plugins?.zotflow) {
      this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
    }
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
    openTptModalInHost(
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
          this.triggerZoteroRefresh();
          new Notice(`Cleared ${deleted} ${tag} highlight(s).`);
        }
      ),
      this.getActiveHostDoc()
    );
  }

  // ── Summary Writers ───────────────────────────────────────────────────────

  resolveSummaryFolder(fallbackDir = "") {
    const configured = String(this.settings.summaryFolder || "").trim();
    if (configured) return normalizePath(configured);
    const zdFolder = this.app.plugins?.plugins?.["taxonomy-zotero-sync"]?.settings?.notesFolder;
    if (zdFolder && String(zdFolder).trim()) return normalizePath(String(zdFolder).trim());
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
      const ok = await copyTextInHost(this.getActiveHostDoc(), block);
      if (!quiet) new Notice(ok ? "Copied colored taxonomy summary to clipboard." : "Clipboard unavailable.");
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
      const hostDoc = this.getActiveHostDoc() || (typeof document !== "undefined" ? document : null);
      if (hostDoc && hostDoc.body?.classList?.contains?.("theme-light")) {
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
      authors: [],
      citation: "",
      zoteroKey: "",
    };
    const yrFromName = /(?:^|[^0-9])((?:19|20)\d{2})(?:$|[^0-9])/.exec(cleanFallback);
    if (yrFromName) out.year = yrFromName[1];
    const titleStopwords = new Set([
      "from", "the", "a", "an", "on", "in", "of", "to", "for", "with", "by", "toward", "towards",
      "ai", "nft", "nfts", "art", "paper", "study", "review", "survey", "draft", "note", "notes",
      "summary", "chapter", "section", "demo", "test", "sample", "visual", "book", "untitled",
    ]);
    const etAlName = /^([A-Za-z][A-Za-z'\-]{1,28})[\s_-]+et[\s_-]+al\.?(?:[\s_-]+(?:19|20)\d{2}|$)/i.exec(cleanFallback);
    if (etAlName && !titleStopwords.has(etAlName[1].toLowerCase())) {
      const cap = etAlName[1].charAt(0).toUpperCase() + etAlName[1].slice(1);
      out.author = `${cap} et al.`;
      out.authors = [`${cap} et al.`];
    } else {
      const preYr = /^([A-Za-z][A-Za-z'\-]+(?:[\s_-]+[A-Za-z][A-Za-z'\-]+){0,2})[\s_-]+((?:19|20)\d{2})(?:$|[^0-9])/.exec(cleanFallback);
      if (preYr) {
        const toks = preYr[1].split(/[\s_-]+/).filter(Boolean);
        if (toks.length >= 1 && toks.length <= 3 && toks.every((t) => t.length >= 2 && !titleStopwords.has(t.toLowerCase()))) {
          out.authors = toks.map((t) => t.charAt(0).toUpperCase() + t.slice(1));
          out.author = out.authors.length > 2 ? `${out.authors[0]} et al.` : out.authors.join(" & ");
        }
      }
    }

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
        outputLanguage: this.settings.outputLanguage || "match-source",
      });
      const raw = await this.callLlmSafely(cfg, prompt, { isCancelled, onRetry });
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
      if ((isCancelled && isCancelled()) || (e && e.isIrbShieldBlock)) throw e;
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
            openTptModalInHost(new VisualBookConflictModal(this.app, normPath, resolve), this.getActiveHostDoc());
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
    const zdApi = this.getZoteroDeskApi();
    if (zdApi && typeof zdApi.getItems === "function") {
      try {
        const wantAtt = String(zCtx.key).toUpperCase();
        const rows = zdApi.getItems() || [];
        for (const row of rows) {
          if (row?.primaryPdf?.key && String(row.primaryPdf.key).toUpperCase() === wantAtt) {
            return String(row.key).toUpperCase();
          }
          if (Array.isArray(row?.children) && row.children.some((c) => c && String(c.key || "").toUpperCase() === wantAtt)) {
            return String(row.key).toUpperCase();
          }
        }
      } catch (_) {}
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
    this.triggerZoteroRefresh();
    return Object.assign({ parentKey }, res);
  }

  async openFilePreferringExcalidraw(file, paneMode = "split") {
    if (!(file instanceof TFile)) return false;
    const isExcalidrawMd = /\.excalidraw\.md$/i.test(file.path);
    const hasExcalidrawView = Boolean(
      this.app?.viewRegistry?.viewByType?.["excalidraw"]
      || this.app?.plugins?.plugins?.["obsidian-excalidraw-plugin"]
    );
    const ws = this.app?.workspace;
    try {
      let leaf = null;
      if (paneMode === "window") {
        try {
          leaf = ws?.getLeaf?.("window") || null;
        } catch (_) {
          leaf = null;
        }
        if (!leaf) leaf = ws?.getLeaf?.("tab") || ws?.getLeaf?.(false);
      } else {
        leaf =
          (paneMode === "split" ? (ws?.getLeaf?.("split") || ws?.getLeaf?.("tab")) : ws?.getLeaf?.("tab"))
          || ws?.getLeaf?.(false);
      }
      if (leaf && isExcalidrawMd && hasExcalidrawView && typeof leaf.setViewState === "function") {
        // Directly activate Excalidraw view to avoid Obsidian's async metadataCache race on newly created .excalidraw.md files
        await leaf.setViewState({
          type: "excalidraw",
          active: true,
          state: { file: file.path },
        });
        ws?.revealLeaf?.(leaf);
        if (leaf.view?.getViewType?.() !== "excalidraw") {
          setTimeout(() => {
            if (leaf.view?.getViewType?.() !== "excalidraw") {
              leaf.setViewState({ type: "excalidraw", active: true, state: { file: file.path } }).catch(() => {});
            }
          }, 140);
        }
        return true;
      }
      if (leaf && typeof leaf.openFile === "function") {
        await leaf.openFile(file);
        if (isExcalidrawMd && hasExcalidrawView && leaf.view?.getViewType?.() !== "excalidraw" && typeof leaf.setViewState === "function") {
          await leaf.setViewState({ type: "excalidraw", active: true, state: { file: file.path } });
        }
        if (isExcalidrawMd && !hasExcalidrawView) {
          new Notice("Opened .excalidraw.md as Markdown — enable the Excalidraw plugin to render visually, or generate a PDF Visual Book.", 5500);
        }
        return true;
      }
    } catch (_) {}
    if (ws && typeof ws.openLinkText === "function") {
      await ws.openLinkText(file.path, "", true);
      return true;
    }
    return false;
  }

  async openVisualBookFile(vbFile, opts = {}) {
    if (!(vbFile instanceof TFile)) return;
    if (opts?.forceOpen || this.settings.openVisualBookAfterGenerate !== false) {
      await this.openFilePreferringExcalidraw(vbFile, opts?.paneMode || "split");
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
    const zPort = this.getZoteroLocalPort();
    const base =
      zCtx.libraryID && zCtx.libraryID !== "1" && zCtx.libraryID !== this.getDefaultZoteroLibraryId()
        ? `http://localhost:${zPort}/api/groups/${encodeURIComponent(zCtx.libraryID)}`
        : `http://localhost:${zPort}/api/users/0`;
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

  readZoteroDeskAnnotations(zCtx) {
    const zdApi = this.getZoteroDeskApi();
    if (!zdApi || !zCtx || !zCtx.key) return [];
    try {
      const keyUp = String(zCtx.key).toUpperCase();
      let raw = [];
      if (zCtx.attachmentOnly && typeof zdApi.getAllAnnotations === "function") {
        const all = zdApi.getAllAnnotations() || [];
        raw = all.filter((r) => r && String(r.attachmentKey || "").toUpperCase() === keyUp);
      } else if (typeof zdApi.getAnnotationsForItem === "function") {
        raw = zdApi.getAnnotationsForItem(keyUp, zCtx.libraryScope || undefined) || [];
      }
      return raw.map((r) => {
        const pageStr = String(r.pageLabel || "").trim();
        return {
          key: r.annotationKey || r.key || "",
          parentItem: r.attachmentKey || "",
          libraryID: r.groupId || "",
          data: {
            key: r.annotationKey || r.key || "",
            parentItem: r.attachmentKey || "",
            annotationText: r.text || "",
            annotationComment: r.comment || "",
            annotationColor: r.color || r.sourceColor || "#FFD400",
            annotationPageLabel: pageStr,
            annotationPosition: r.position || null,
            annotationSortIndex: `${(pageStr || "0").padStart(6, "0")}|${r.annotationKey || ""}`,
          },
        };
      });
    } catch (_) {
      return [];
    }
  }

  async buildOfflineVisualBook({ zCtx = null, preferredNote = null, sourceEl = null } = {}) {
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
      const zdAnns = this.readZoteroDeskAnnotations(resolvedZCtx);
      if (zdAnns.length) {
        const zLibPath = resolvedZCtx.libraryScope && String(resolvedZCtx.libraryScope).startsWith("groups/")
          ? String(resolvedZCtx.libraryScope)
          : "library";
        zGroups = this.convertZoteroAnnotationsToGroups(zdAnns, taxonomy, {
          libraryID: resolvedZCtx.libraryID || "",
          isLocalApi: true,
          zLibPath,
        });
        sourceLabel = "Zotero Desk Annotations";
      } else {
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

    const offModal = new OfflineVisualBookModal(this.app, {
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
          zoteroLibPath: resolvedZCtx?.libraryScope && String(resolvedZCtx.libraryScope).startsWith("groups/") ? String(resolvedZCtx.libraryScope) : "library",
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
    });
    return openTptModalInHost(offModal, sourceEl);
  }

  /**
   * Public Layer 0 ↔ Layer 2 handoff called by Zotero Desk right-click menus &
   * PDF reader toolbar to build $0.00 Offline Visual Books directly from Zotero
   * PDF annotations (or batch-queued Zotero items) without requiring an imported Literature Note.
   */
  async buildOfflineVisualBookForZoteroPdf(spec = {}) {
    if (spec && Array.isArray(spec.rows) && spec.rows.length > 1) {
      return this.openZoteroDeskTriageWorkspace(spec.rows, {
        title: `Build Offline Visual Books (${spec.rows.length} Zotero Items)`,
        modeHint: "offline-visuals",
        skipTriagedDefault: false,
        sourceEl: spec.sourceEl || null,
      });
    }
    const singleRow = spec && Array.isArray(spec.rows) && spec.rows.length === 1 ? spec.rows[0] : spec || {};
    const itemKey = String(singleRow.key || singleRow.parentKey || "").trim().toUpperCase();
    const attKey = String(singleRow.attachmentKey || singleRow.primaryPdf?.key || "").trim().toUpperCase();
    const scope = String(singleRow.libraryScope || "users/0").trim() || "users/0";
    const groupId = /^groups\/(\d+)$/i.exec(scope)?.[1] || "";
    const title = String(singleRow.title || singleRow.citekey || itemKey || attKey || "Zotero Item").trim();
    const noteFile = singleRow.notePath ? this.app.vault.getAbstractFileByPath(singleRow.notePath) : null;
    const preferredNote = noteFile instanceof TFile ? noteFile : null;

    if (!itemKey && !attKey) {
      new Notice("Select a Zotero item with PDF annotations or a synced Literature Note first.");
      return null;
    }

    const zCtx = this.buildZoteroContextFromKey(
      itemKey || attKey,
      groupId,
      preferredNote,
      !itemKey && Boolean(attKey),
      title,
      { libraryScope: scope, parentKey: itemKey, vaultPath: singleRow.vaultPath || "" }
    );
    const taxonomy = this.resolveActiveTaxonomy();
    let groups = [];
    let sourceLabel = "";
    const zdAnns = this.readZoteroDeskAnnotations(zCtx);
    if (zdAnns.length) {
      groups = this.convertZoteroAnnotationsToGroups(zdAnns, taxonomy, {
        libraryID: groupId,
        isLocalApi: true,
        zLibPath: scope.startsWith("groups/") ? scope : "library",
      });
      sourceLabel = "Zotero Desk PDF Annotations";
    }
    if (!groups.length && attKey && itemKey) {
      const attCtx = this.buildZoteroContextFromKey(attKey, groupId, preferredNote, true, title, {
        libraryScope: scope,
        parentKey: itemKey,
      });
      const attAnns = this.readZoteroDeskAnnotations(attCtx);
      if (attAnns.length) {
        groups = this.convertZoteroAnnotationsToGroups(attAnns, taxonomy, {
          libraryID: groupId,
          isLocalApi: true,
          zLibPath: scope.startsWith("groups/") ? scope : "library",
        });
        sourceLabel = "Zotero PDF Attachment Annotations";
      }
    }
    if (!groups.length && preferredNote) {
      const content = await this.app.vault.cachedRead(preferredNote);
      groups = VisualBookCore.extractMarkdownHighlightsForOfflineBook(content, taxonomy, {
        fallbackLinkUrl: `[[${preferredNote.path}]]`,
      });
      if (groups.length) sourceLabel = "Synced Literature Note Highlights";
    }
    if (!groups.length) {
      const localAnns = await this.readZoteroLocalApiAnnotations(zCtx);
      if (localAnns.length) {
        groups = this.convertZoteroAnnotationsToGroups(localAnns, taxonomy, { isLocalApi: true });
        sourceLabel = "Zotero Local API Annotations";
      }
    }
    if (!groups.length) {
      new Notice(
        `No color-coded PDF annotations found on “${title}” yet — highlight passages in Zotero Desk / Zotero Reader or run Taxonomy Triage first.`
      );
      return null;
    }

    const noteMeta = this.extractMetadataFromNote(preferredNote, title);
    if (singleRow.citekey && !noteMeta.citekey) noteMeta.citekey = String(singleRow.citekey).replace(/^@/, "");
    const totalQuotes = groups.reduce((acc, g) => acc + g.quotes.length, 0);
    const hasExcalidraw = Boolean(this.app.plugins?.plugins?.["obsidian-excalidraw-plugin"]);
    const zLibPath = scope.startsWith("groups/") ? scope : "library";

    const modal = new OfflineVisualBookModal(this.app, {
      title: noteMeta.title || title,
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
        const vbInput = {
          title: noteMeta.title || title,
          subtitle: noteMeta.subtitle,
          citekey: noteMeta.citekey,
          citation: noteMeta.citation,
          sourceNotePath: preferredNote ? preferredNote.path : "",
          pdfPath: attKey ? `zotero://open-pdf/${zLibPath}/items/${attKey}` : "",
          zoteroParentKey: itemKey,
          zoteroLibPath: zLibPath,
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
          sourceNote: preferredNote,
          zCtx,
          libPrefixOverride: scope,
          titleMeta: noteMeta,
          generateExcalidraw: !!exportExcalidraw,
          generatePdf: !!exportPdf,
        });
      },
    });
    return openTptModalInHost(modal, spec.sourceEl || null);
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
      openTptModalInHost(modal, this.getActiveHostDoc());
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
    if (action === "open-suite" || (!action && p.target)) {
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.handleSuiteObsidianProtocolAction === "function") {
        await AporiaPipelineGuideUI.handleSuiteObsidianProtocolAction(this.app, p);
        return;
      }
    }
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
    const hostDoc = (targetEl && targetEl.ownerDocument) || this.getActiveHostDoc();
    const el =
      targetEl ||
      (hostDoc && typeof hostDoc.querySelector === "function"
        ? hostDoc.querySelector(".tpt-suite-strip")
        : null);
    if (!el || !el.classList) return;
    el.classList.remove("tpt-is-prismatic-shimmer");
    void el.offsetWidth;
    el.classList.add("tpt-is-prismatic-shimmer");
    const hostWin = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== "undefined" ? window : null);
    const timerFn =
      hostWin && typeof hostWin.setTimeout === "function"
        ? hostWin.setTimeout.bind(hostWin)
        : typeof setTimeout === "function"
        ? setTimeout
        : null;
    if (timerFn) {
      timerFn(() => {
        try {
          el.classList.remove("tpt-is-prismatic-shimmer");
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
          : "✨ Epoché! Unlocked 4 Atelier Collector Visual Book Themes across Aporia Atelier!",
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

  openDisciplinePresetsModal(onComplete = null, sourceEl = null) {
    const modal = new DisciplinePresetGalleryModal(this.app, this, { onComplete });
    return openTptModalInHost(modal, sourceEl);
  }

  getSuiteHealthStatus() {
    const plugins = this.app?.plugins?.plugins || {};
    const zdPlugin = plugins["taxonomy-zotero-sync"] || null;
    const bridgePlugin =
      plugins["zotlit-zotflow-bridge"] ||
      plugins["obsidian-zotlit-zotflow-bridge"] ||
      plugins["zotflow"] ||
      null;
    const ntPlugin = plugins["taxonomy-notetaker"] || null;
    const qualPlugin = plugins["qualitative-studio"] || null;
    const constPlugin = plugins["taxonomy-constellation"] || null;
    const loomPlugin = plugins["evidence-loom"] || null;
    const provPlugin = plugins["citation-provenance"] || null;
    const orgPlugin = plugins["atelier-organon"] || null;
    const fleetPlugin = plugins["vault-fleet-sync"] || null;

    const companions = [
      {
        id: "bridge",
        label: zdPlugin ? "Zotero Desk" : "Bridge",
        active: Boolean(zdPlugin || bridgePlugin),
        version: zdPlugin?.manifest?.version || bridgePlugin?.manifest?.version || "",
        tooltip: zdPlugin
          ? "Zotero Desk Layer 0 active (in-tab PDF reader, Personal & Group sync, annotation search)"
          : bridgePlugin
          ? "Zotero ⇄ Obsidian literature bridge active"
          : "Optional: install Zotero Desk (or legacy ZotLit + ZotFlow Bridge) for 1-click Zotero PDF & note links",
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
        id: "qualitative-studio",
        label: "Qualitative Studio",
        active: Boolean(qualPlugin),
        version: qualPlugin?.manifest?.version || "",
        tooltip: qualPlugin
          ? "Qualitative Studio Layer 1.5 active (interview transcript coding, IRR κ/α & IRB anonymizer)"
          : "Optional: install Qualitative Studio for interview transcript coding, IRR κ/α & REFI-QDA exchange",
      },
      {
        id: "triage",
        label: "Triage",
        active: true,
        version: this.manifest?.version || "1.33.6",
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
      {
        id: "evidence-loom",
        label: "Evidence Loom",
        active: Boolean(loomPlugin),
        version: loomPlugin?.manifest?.version || "",
        tooltip: loomPlugin
          ? "Evidence Loom Layer 3.5 active (claim-grounded manuscript outliner & evidence meters)"
          : "Optional: install Evidence Loom for evidence cart outlining, saturation meters & clean exports",
      },
      {
        id: "citation-provenance",
        label: "Provenance",
        active: Boolean(provPlugin),
        version: provPlugin?.manifest?.version || "",
        tooltip: provPlugin
          ? "Citation Provenance Layer 4 active (verbatim quote verification & retraction shield)"
          : "Optional: install Citation Provenance for draft quote checking & retraction watch",
      },
      {
        id: "atelier-organon",
        label: "Atelier Organon",
        active: Boolean(orgPlugin),
        version: orgPlugin?.manifest?.version || "",
        tooltip: orgPlugin
          ? "Atelier Organon Layer 5 active (multi-model AI workbench, Blueprint Studio & Suite Doctor)"
          : "Optional: install Atelier Organon for source-grounded multi-model AI synthesis & Blueprint Studio",
      },
      {
        id: "vault-fleet-sync",
        label: "Fleet Sync",
        active: Boolean(fleetPlugin),
        version: fleetPlugin?.manifest?.version || "",
        tooltip: fleetPlugin
          ? "Vault Fleet Sync active (multi-vault plugin, appearance & SecretStorage relay matrix)"
          : "Optional: install Vault Fleet Sync for cross-vault plugin & settings parity",
      },
    ];

    const cfg = this.getLlmConfig();
    let providerSummary = "";
    if (cfg.provider === "offline") {
      providerSummary = "⚡ $0.00 Deterministic Offline (Local)";
    } else if (cfg.provider === "anthropic") {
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
        : "# 🧪 60-Second Aporia Atelier Playground\n";
    const file = await this.writeVaultMarkdownFile(
      "_Taxonomy_Playground",
      "60-Second Aporia Atelier Playground",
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
      reg.createLivingMicroStudy = () => this.createLivingMicroStudySandbox();
      reg.stageAssetsInShareKit = (paths, opts) => this.stageAssetsInShareKit(paths, opts);
      reg.registerPlugin({
        id: "taxonomy-pdf-triage",
        name: "Taxonomy Triage",
        layer: 2,
        version: this.manifest?.version || "1.33.6",
        getHealth: () => this.getSuiteHealthStatus(),
        getPalette: () => this.resolveActiveTaxonomy(),
        applyPalette: async (slots) => {
          await this.applyPaletteLocally(slots);
        },
        stageAssetsInShareKit: (paths, opts) => this.stageAssetsInShareKit(paths, opts),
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
      if (reg.stageAssetsInShareKit && !reg.stageAssetsInShareKit.__aaIsUniversalFallback) {
        if (typeof reg.stageUniversalShareKitAssets === "function") {
          const fallbackFn = (p, o) => reg.stageUniversalShareKitAssets(p, o);
          fallbackFn.__aaIsUniversalFallback = true;
          reg.stageAssetsInShareKit = fallbackFn;
        } else if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.stageUniversalShareKitAssets === "function") {
          const appRef = this.app;
          const fallbackFn = (p, o) => AporiaPipelineGuideUI.stageUniversalShareKitAssets(appRef, p, o);
          fallbackFn.__aaIsUniversalFallback = true;
          reg.stageAssetsInShareKit = fallbackFn;
        } else {
          delete reg.stageAssetsInShareKit;
        }
      }
    } catch (_) {}
  }

  async createLivingMicroStudySandbox() {
    const files = CommandCenterCore && typeof CommandCenterCore.buildLivingMicroStudyFiles === "function"
      ? CommandCenterCore.buildLivingMicroStudyFiles("_Aporia_Demo_Study")
      : [];
    if (!files.length) return null;
    const folder = "_Aporia_Demo_Study";
    try {
      if (!this.app.vault.getAbstractFileByPath(folder)) {
        await this.app.vault.createFolder(folder);
      }
    } catch (_) {}
    let created = 0;
    let startFile = null;
    for (const f of files) {
      const existing = this.app.vault.getAbstractFileByPath(f.path);
      if (existing) {
        if (f.path.endsWith("00_START_HERE_Micro_Study.md")) startFile = existing;
        continue;
      }
      const nf = await this.app.vault.create(f.path, f.content);
      created++;
      if (f.path.endsWith("00_START_HERE_Micro_Study.md")) startFile = nf;
    }
    if (startFile) {
      try {
        await this.app.workspace.getLeaf("tab").openFile(startFile);
      } catch (_) {}
    }
    new Notice(`Living Micro-Study ready in ${folder}/ (${created} new file(s)).`, 4000);
    return { folder, created, total: files.length };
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

  openCommandCenter(tab = null, opts = null) {
    return this.activateCommandCenterView(tab, opts);
  }

  findSidebarTabGroup(splitRoot) {
    if (!splitRoot || typeof splitRoot !== "object") return null;
    if (splitRoot.type === "tabs" && Array.isArray(splitRoot.children)) return splitRoot;
    if (Array.isArray(splitRoot.children)) {
      for (let i = 0; i < splitRoot.children.length; i++) {
        const hit = this.findSidebarTabGroup(splitRoot.children[i]);
        if (hit) return hit;
      }
    }
    return null;
  }

  findRightSidebarZoteroInspectorLeaf(workspace) {
    const ws = workspace || this.app?.workspace;
    if (!ws || typeof ws.getLeavesOfType !== "function") return null;
    const leaves = ws.getLeavesOfType("taxonomy-zotero-sync-inspector") || [];
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      if (!l) continue;
      if (!ws.rightSplit || (typeof l.getRoot === "function" && l.getRoot() === ws.rightSplit)) {
        return l;
      }
    }
    return null;
  }

  async activateResearchRadarView(targetFile = null, opts = null) {
    const ws = this.app?.workspace;
    if (!ws) return null;
    const preState =
      typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.captureSidebarStackPreState === "function"
        ? AporiaPipelineGuideUI.captureSidebarStackPreState(this.app)
        : null;
    const rightSplit = ws.rightSplit;
    const existing = typeof ws.getLeavesOfType === "function" ? ws.getLeavesOfType(VIEW_TYPE_RESEARCH_RADAR) : [];
    let leaf = existing.length ? existing[0] : null;
    const inspLeaf = this.findRightSidebarZoteroInspectorLeaf(ws);
    const wantSplit = Boolean(inspLeaf && opts && opts.splitBelowZoteroInspector === true);

    if (wantSplit && typeof ws.createLeafBySplit === "function") {
      if (!leaf) {
        leaf = ws.createLeafBySplit(inspLeaf, "horizontal", false);
        if (leaf && typeof leaf.setViewState === "function") {
          await leaf.setViewState({ type: VIEW_TYPE_RESEARCH_RADAR, active: true });
        }
      } else if (leaf.parent && inspLeaf.parent && leaf.parent === inspLeaf.parent) {
        const fresh = ws.createLeafBySplit(inspLeaf, "horizontal", false);
        if (fresh && typeof fresh.setViewState === "function") {
          if (typeof leaf.detach === "function") leaf.detach();
          await fresh.setViewState({ type: VIEW_TYPE_RESEARCH_RADAR, active: true });
          leaf = fresh;
        }
      }
    } else if (!leaf) {
      const tabsGroup = this.findSidebarTabGroup(rightSplit);
      if (tabsGroup && typeof ws.createLeafInParent === "function") {
        leaf = ws.createLeafInParent(tabsGroup, tabsGroup.children.length);
      } else if (typeof ws.getRightLeaf === "function") {
        leaf = ws.getRightLeaf(false) || ws.getRightLeaf(true);
      } else if (typeof ws.getLeaf === "function") {
        leaf = ws.getLeaf("split");
      }
      if (leaf && typeof leaf.setViewState === "function") {
        await leaf.setViewState({ type: VIEW_TYPE_RESEARCH_RADAR, active: true });
      }
    }
    if (rightSplit && rightSplit.collapsed && typeof rightSplit.expand === "function") {
      rightSplit.expand();
    }
    if (inspLeaf && wantSplit && typeof ws.revealLeaf === "function") {
      await ws.revealLeaf(inspLeaf);
    }
    if (leaf && typeof ws.revealLeaf === "function") {
      await ws.revealLeaf(leaf);
    }
    if (
      leaf &&
      !wantSplit &&
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.finalizeOpenedSidebarLeaf === "function"
    ) {
      leaf = AporiaPipelineGuideUI.finalizeOpenedSidebarLeaf(this.app, leaf, preState, {
        forceStack: Boolean(opts && opts.forceStack),
        forceTab: Boolean(opts && opts.forceTab),
      }) || leaf;
    }
    const view = leaf?.view || null;
    if (opts && opts.zoteroRow && view && typeof view.setTargetZoteroItem === "function") {
      view.setTargetZoteroItem(opts.zoteroRow);
    } else if (targetFile instanceof TFile && view && typeof view.setTargetFile === "function") {
      view.setTargetFile(targetFile);
    }
    if (
      leaf &&
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.forceExpandRightSidebarLeaf === "function"
    ) {
      AporiaPipelineGuideUI.forceExpandRightSidebarLeaf(this.app, leaf, {
        target: "research-radar",
        viewTypes: [VIEW_TYPE_RESEARCH_RADAR, "tpt-research-radar"],
      });
    }
    return view;
  }

  openCommandCenter(tab = null, opts = null) {
    return this.activateCommandCenterView(tab, opts);
  }

  resolveChronicleRuntime() {
    try {
      if (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI) {
        if (typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
          return AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app);
        }
        if (typeof AporiaPipelineGuideUI.getChronicleRuntime === "function") {
          return AporiaPipelineGuideUI.getChronicleRuntime(this.app);
        }
      }
    } catch (_) {}
    return null;
  }

  setupStatusBarStudySwitcher() {
    this._activeStatusBarMenuRec = null;
    this._suppressStatusBarMenuUntil = 0;
    if (Platform?.isMobileApp || typeof this.addStatusBarItem !== "function") return;
    try {
      const el = this.addStatusBarItem();
      if (!el) return;
      el.addClass?.("mod-clickable");
      el.addClass?.("tpt-status-pill");
      this._statusBarEl = el;
      el.addEventListener?.("click", (ev) => {
        ev?.stopPropagation?.();
        if (ev && ev.shiftKey) {
          this.dismissStatusBarStudyMenu();
          this.activateCommandCenterView("cockpit");
          return;
        }
        this.openStatusBarStudyMenu(ev);
      });
      this.refreshStatusBarStudySwitcher();
      try {
        const rt = this.resolveChronicleRuntime();
        if (rt && typeof rt.subscribe === "function") {
          const unsub = rt.subscribe(() => this.refreshStatusBarStudySwitcher());
          if (typeof this.register === "function" && typeof unsub === "function") {
            this.register(unsub);
          }
        }
        if (rt && typeof rt.ensureLoaded === "function") {
          Promise.resolve(rt.ensureLoaded())
            .then(() => this.refreshStatusBarStudySwitcher())
            .catch(() => {});
        }
      } catch (_) {}
    } catch (_) {}
  }

  collectOpenDocuments() {
    const docs = new Set();
    if (typeof document !== "undefined" && document) docs.add(document);
    try {
      this.app?.workspace?.iterateAllLeaves?.((l) => {
        const d = l?.containerEl?.ownerDocument;
        if (d) docs.add(d);
      });
    } catch (_) {}
    return Array.from(docs);
  }

  dismissStatusBarStudyMenu() {
    const rec = this._activeStatusBarMenuRec;
    if (!rec) return;
    this._activeStatusBarMenuRec = null;
    if (typeof rec.cleanup === "function") {
      try { rec.cleanup(); } catch (_) {}
    }
    if (rec.menu && typeof rec.menu.closeSubmenu === "function") {
      try { rec.menu.closeSubmenu(); } catch (_) {}
    }
    if (rec.menu && typeof rec.menu.hide === "function") {
      try { rec.menu.hide(); } catch (_) {}
    }
    if (rec.menu && rec.menu.dom && rec.menu.dom.isConnected && typeof rec.menu.dom.remove === "function") {
      try { rec.menu.dom.remove(); } catch (_) {}
    }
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

  createAporiaStatusOrbSvgEl(doc, size = 14) {
    if (!doc || typeof doc.createElementNS !== "function") return null;
    const ns = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 28 28");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "tpt-status-orb-svg");

    const ring = doc.createElementNS(ns, "path");
    ring.setAttribute("d", "M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2");
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", "var(--tpt-orb-ring, #6366F1)");
    ring.setAttribute("stroke-width", "1.9");
    ring.setAttribute("stroke-linecap", "round");
    svg.appendChild(ring);

    const spark = doc.createElementNS(ns, "circle");
    spark.setAttribute("cx", "22.3");
    spark.setAttribute("cy", "5.7");
    spark.setAttribute("r", "1.65");
    spark.setAttribute("fill", "var(--tpt-orb-spark, #A78BFA)");
    svg.appendChild(spark);

    const apex = doc.createElementNS(ns, "path");
    apex.setAttribute("d", "M 8.6 20.4 L 14 7.0 L 19.4 20.4");
    apex.setAttribute("fill", "none");
    apex.setAttribute("stroke", "var(--tpt-orb-apex, #8B5CF6)");
    apex.setAttribute("stroke-width", "2.05");
    apex.setAttribute("stroke-linecap", "round");
    apex.setAttribute("stroke-linejoin", "round");
    svg.appendChild(apex);

    const bar = doc.createElementNS(ns, "line");
    bar.setAttribute("x1", "10.6");
    bar.setAttribute("y1", "15.8");
    bar.setAttribute("x2", "17.4");
    bar.setAttribute("y2", "15.8");
    bar.setAttribute("stroke", "var(--tpt-orb-bar, #7C3AED)");
    bar.setAttribute("stroke-width", "1.55");
    bar.setAttribute("stroke-linecap", "round");
    svg.appendChild(bar);

    const node = doc.createElementNS(ns, "circle");
    node.setAttribute("cx", "14");
    node.setAttribute("cy", "15.8");
    node.setAttribute("r", "1.8");
    node.setAttribute("fill", "var(--tpt-orb-bar, #7C3AED)");
    node.setAttribute("stroke", "var(--tpt-orb-node-stroke, #C4B5FD)");
    node.setAttribute("stroke-width", "0.95");
    svg.appendChild(node);

    return svg;
  }

  refreshStatusBarStudySwitcher() {
    const el = this._statusBarEl;
    if (!el) return;
    try {
      const meta = this.getActiveStudySummaryMeta();
      let studyName = "";
      try {
        const rt = this.resolveChronicleRuntime();
        const activeChron = rt && typeof rt.getActiveChronicle === "function" ? rt.getActiveChronicle() : null;
        if (activeChron && activeChron.studyName) studyName = String(activeChron.studyName).trim();
      } catch (_) {}
      const shortStudy = studyName
        ? studyName.length > 18
          ? `${studyName.slice(0, 17)}…`
          : studyName
        : "Workspace";
      const shortPack = meta.packName.length > 18 ? `${meta.packName.slice(0, 17)}…` : meta.packName;
      const driftTxt = meta.totalDrift === 0 ? "0 Drift" : `${meta.totalDrift} Drift`;
      const textBody = `Study: ${shortStudy} · Pack: ${shortPack} · ${meta.objectiveCount} Obj · ${driftTxt}`;
      const doc = el.ownerDocument;
      if (doc && typeof doc.createElement === "function" && typeof el.appendChild === "function") {
        while (el.firstChild) el.removeChild(el.firstChild);
        const icoEl = doc.createElement("span");
        icoEl.className = "tpt-status-pill-ico is-aporia-orb";
        const orbSvg = this.createAporiaStatusOrbSvgEl(doc, 14);
        if (orbSvg) {
          icoEl.appendChild(orbSvg);
          el.appendChild(icoEl);
        } else if (typeof setIcon === "function") {
          setIcon(icoEl, "sliders-horizontal");
          el.appendChild(icoEl);
        }
        const txtEl = doc.createElement("span");
        txtEl.className = "tpt-status-pill-txt";
        txtEl.textContent = textBody;
        el.appendChild(txtEl);
      } else if (typeof el.setText === "function") {
        el.setText(textBody);
      } else {
        el.textContent = textBody;
      }
      el.toggleClass?.("is-drifted", meta.totalDrift > 0);
      setObsTip(
        el,
        `Active Study Chronicle: ${studyName || "Primary Research Study"} · Study Pack: ${meta.packName} · ${meta.objectiveCount} Objective(s) · ${driftTxt}\nClick for L0–L5 Aporia Atelier Suite menu · Shift+Click for Command Center`
      );
    } catch (_) {}
  }

  async openStudyChronicleGuideModal(initialTab = "overview", sourceEl = null) {
    const view = await this.activateCommandCenterView("chronicle");
    if (view && typeof view.openStudyChronicleGuideModal === "function") {
      view.openStudyChronicleGuideModal(initialTab, sourceEl);
    }
  }

  getStatusBarSuitePipelineSpecs() {
    return [
      {
        id: "zotero-desk",
        levelCode: "L0",
        sortOrder: 0,
        chronCode: "L0",
        stageId: "l0",
        tone: "l0",
        icon: "library",
        label: "Zotero Desk",
        role: "Library & Loupe",
        pluginId: "taxonomy-zotero-sync",
        viewTypes: ["taxonomy-zotero-sync-cc", "taxonomy-zotero-sync-view"],
        commandId: "taxonomy-zotero-sync:open-command-center",
        openMethod: "openCommandCenter",
        openArg: "sync",
      },
      {
        id: "library-sentinel",
        levelCode: "L0",
        sortOrder: 1,
        chronCode: "L0",
        stageId: "l0",
        tone: "sentinel",
        icon: "shield",
        label: "Library Sentinel",
        role: "Hygiene Sidebar",
        pluginId: "taxonomy-zotero-sync",
        rightSidebarTarget: "library-sentinel",
        viewTypes: ["taxonomy-zotero-sync-sentinel", "taxonomy-zotero-sync-sentinel-sidebar"],
        commandId: "taxonomy-zotero-sync:open-sentinel-sidebar",
        openMethod: "openSentinelSidebar",
      },
      {
        id: "taxonomy-notetaker",
        levelCode: "L1",
        sortOrder: 2,
        chronCode: "L1",
        stageId: "l1",
        tone: "l1",
        icon: "highlighter",
        label: "Taxonomy Note-Taker",
        role: "9-Slot Palette",
        pluginId: "taxonomy-notetaker",
        viewTypes: [],
        commandId: "taxonomy-notetaker:taxonomy-quick-start-guide",
      },
      {
        id: "qualitative-studio",
        levelCode: "L1.5",
        sortOrder: 3,
        chronCode: "L1.5",
        stageId: "l15",
        tone: "l15",
        icon: "tags",
        label: "Qualitative Studio",
        role: "CAQDAS & Codes",
        pluginId: "qualitative-studio",
        viewTypes: ["qualitative-studio-workspace", "qualitative-studio-view", "qualitative-studio"],
        commandId: "qualitative-studio:open-qualitative-studio",
        openMethod: "activateView",
      },
      {
        id: "command-center",
        levelCode: "L2",
        sortOrder: 4,
        chronCode: "L2",
        stageId: "l2",
        tone: "l2",
        icon: "layout-dashboard",
        label: "Command Center",
        role: "8-Tab Hub + Share",
        pluginId: "taxonomy-pdf-triage",
        viewTypes: [VIEW_TYPE_COMMAND_CENTER, "tpt-command-center"],
      },
      {
        id: "taxonomy-triage-studio",
        levelCode: "L2",
        sortOrder: 5,
        chronCode: "L2",
        stageId: "l2",
        tone: "l2",
        icon: "wand-2",
        label: "Taxonomy Triage",
        role: "Analyze PDFs…",
        pluginId: "taxonomy-pdf-triage",
        viewTypes: [],
      },
      {
        id: "research-radar",
        levelCode: "L2",
        sortOrder: 6,
        chronCode: "L2",
        stageId: "l2",
        tone: "radar",
        icon: "radar",
        label: "Research Radar",
        role: "Right Sidebar",
        pluginId: "taxonomy-pdf-triage",
        rightSidebarTarget: "research-radar",
        viewTypes: [VIEW_TYPE_RESEARCH_RADAR, "tpt-research-radar"],
      },
      {
        id: "taxonomy-constellation",
        levelCode: "L3",
        sortOrder: 7,
        chronCode: "L3",
        stageId: "l3",
        tone: "l3",
        icon: "sparkles",
        label: "Taxonomy Constellation",
        role: "Epistemic Graph",
        pluginId: "taxonomy-constellation",
        viewTypes: ["taxonomy-constellation-view", "taxonomy-constellation"],
        commandId: "taxonomy-constellation:open-constellation",
        openMethod: "activateView",
      },
      {
        id: "synthesis-matrix",
        levelCode: "L3",
        sortOrder: 8,
        chronCode: "L3",
        stageId: "l3",
        tone: "l3",
        icon: "table-2",
        label: "Synthesis Matrix",
        role: ".base Table",
        pluginId: "taxonomy-constellation",
        viewTypes: [],
        openMethod: "openOrCreateSynthesisMatrixBase",
      },
      {
        id: "evidence-loom",
        levelCode: "L3.5",
        sortOrder: 9,
        chronCode: "L3.5",
        stageId: "l35",
        tone: "l35",
        icon: "layers",
        label: "Evidence Loom",
        role: "Manuscript & R&R",
        pluginId: "evidence-loom",
        viewTypes: ["evidence-loom-workspace", "evidence-loom-view", "evidence-loom"],
        commandId: "evidence-loom:open-evidence-loom",
        openMethod: "activateView",
      },
      {
        id: "citation-provenance",
        levelCode: "L4",
        sortOrder: 10,
        chronCode: "L4",
        stageId: "l4",
        tone: "l4",
        icon: "shield-check",
        label: "Citation Provenance",
        role: "Audit Sidebar",
        pluginId: "citation-provenance",
        rightSidebarTarget: "citation-provenance",
        viewTypes: ["citation-provenance-audit", "citation-provenance"],
        commandId: "citation-provenance:open-sidebar",
        openMethod: "activateView",
      },
      {
        id: "atelier-organon",
        levelCode: "L5",
        sortOrder: 11,
        chronCode: "L5",
        stageId: "l5-ai",
        tone: "l5",
        icon: "compass",
        label: "Atelier Organon",
        role: "AI Workbench",
        pluginId: "atelier-organon",
        viewTypes: ["atelier-organon-workbench", "atelier-organon-view", "atelier-organon"],
        commandId: "atelier-organon:open-workbench",
        openMethod: "activateWorkbench",
        altMethod: "activateView",
      },
      {
        id: "vault-fleet-sync",
        levelCode: "L5",
        sortOrder: 12,
        chronCode: "L5",
        stageId: "l5-fleet",
        tone: "fleet",
        icon: "folder-sync",
        label: "Vault Fleet Sync",
        role: "Multi-Vault",
        pluginId: "vault-fleet-sync",
        viewTypes: ["vault-fleet-matrix-view", "vault-fleet-matrix", "vault-fleet-sync"],
        commandId: "vault-fleet-sync:open-fleet-matrix",
        openMethod: "activateMatrixView",
      },
    ];
  }

  launchStatusBarSuiteSpec(spec, anchorEl, ev) {
    if (!spec) return;
    const app = this.app;
    const plugins = (app && app.plugins && app.plugins.plugins) || {};
    const cmds = (app && app.commands && app.commands.commands) || {};
    const isSelf = spec.pluginId === "taxonomy-pdf-triage";
    const inst = isSelf ? this : plugins[spec.pluginId];

    if (!inst && !(spec.commandId && cmds[spec.commandId])) {
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function") {
        AporiaPipelineGuideUI.openPipelineGuideModal(app, spec.stageId || "l0", anchorEl, spec.stageId || "overview");
      } else {
        new Notice(`${spec.levelCode} · ${spec.label} is not currently enabled in this vault.`);
      }
      return;
    }

    const isRightSide = Boolean(spec.rightSidebarTarget);
    if (
      isRightSide &&
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.toggleOrPrepareRightSidebarCompanion === "function"
    ) {
      const tog = AporiaPipelineGuideUI.toggleOrPrepareRightSidebarCompanion(
        app,
        { target: spec.rightSidebarTarget, viewTypes: spec.viewTypes || [] },
        ev
      );
      if (tog && tog.action === "collapsed") {
        return;
      }
    }
    const canStack =
      isRightSide &&
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.captureSidebarStackPreState === "function" &&
      typeof AporiaPipelineGuideUI.finalizeSidebarCompanionPlacement === "function";
    const preState = canStack ? AporiaPipelineGuideUI.captureSidebarStackPreState(app) : null;

    let res;
    if (spec.id === "command-center") {
      res = this.activateCommandCenterView("objectives");
    } else if (spec.id === "research-radar") {
      res = this.activateResearchRadarView();
    } else if (spec.id === "taxonomy-triage-studio") {
      const activeFile = app?.workspace?.getActiveFile?.();
      if (activeFile && String(activeFile.extension || "").toLowerCase() === "pdf") {
        res = this.runActiveAnalysis();
      } else {
        const pdfs = typeof this.collectAllVaultPdfs === "function" ? this.collectAllVaultPdfs() : [];
        if (pdfs.length > 0 && typeof this.openBatchTriageModal === "function") {
          this.openBatchTriageModal(pdfs, `Batch Analyze Vault PDFs (${pdfs.length} PDF${pdfs.length === 1 ? "" : "s"})`);
        } else if (typeof this.openVaultPdfPicker === "function") {
          this.openVaultPdfPicker();
        }
      }
    } else if (spec.id === "taxonomy-notetaker") {
      const hasEd = typeof inst?.getActiveEditorAnyView === "function" ? Boolean(inst.getActiveEditorAnyView()) : false;
      if (hasEd && cmds["taxonomy-notetaker:taxonomy-open-floating-palette"] && typeof app?.commands?.executeCommandById === "function") {
        app.commands.executeCommandById("taxonomy-notetaker:taxonomy-open-floating-palette");
      } else if (inst && typeof inst.openQuickStartGuide === "function") {
        res = inst.openQuickStartGuide(anchorEl);
      } else if (inst && typeof inst.openQuickStartModal === "function") {
        res = inst.openQuickStartModal(anchorEl);
      } else if (spec.commandId && cmds[spec.commandId] && typeof app?.commands?.executeCommandById === "function") {
        app.commands.executeCommandById(spec.commandId);
      }
    } else if (spec.id === "synthesis-matrix") {
      if (inst && typeof inst.openOrCreateSynthesisMatrixBase === "function") {
        res = inst.openOrCreateSynthesisMatrixBase();
      } else {
        const baseFile = app?.vault?.getAbstractFileByPath?.("_Constellation_Exports/Synthesis_Matrix.base");
        if (baseFile && app?.workspace?.getLeaf) {
          res = app.workspace.getLeaf("tab").openFile(baseFile);
        } else if (inst && typeof inst.activateView === "function") {
          res = inst.activateView(anchorEl);
        }
      }
    } else if (inst && spec.openMethod && typeof inst[spec.openMethod] === "function") {
      res = spec.openArg !== undefined ? inst[spec.openMethod](spec.openArg, undefined, anchorEl) : inst[spec.openMethod](anchorEl);
    } else if (inst && spec.altMethod && typeof inst[spec.altMethod] === "function") {
      res = inst[spec.altMethod](anchorEl);
    } else if (spec.commandId && cmds[spec.commandId] && typeof app?.commands?.executeCommandById === "function") {
      app.commands.executeCommandById(spec.commandId);
    }

    Promise.resolve(res)
      .then(() => {
        if (canStack) {
          const itemDef = { target: spec.rightSidebarTarget, viewTypes: spec.viewTypes || [] };
          AporiaPipelineGuideUI.finalizeSidebarCompanionPlacement(app, itemDef, ev, preState);
          if (typeof AporiaPipelineGuideUI.scheduleInWin === "function") {
            AporiaPipelineGuideUI.scheduleInWin(
              anchorEl,
              () => AporiaPipelineGuideUI.finalizeSidebarCompanionPlacement(app, itemDef, ev, preState),
              36
            );
          }
        } else if (Array.isArray(spec.viewTypes) && spec.viewTypes.length && typeof app?.workspace?.getLeavesOfType === "function") {
          for (let i = 0; i < spec.viewTypes.length; i++) {
            const leaves = app.workspace.getLeavesOfType(spec.viewTypes[i]) || [];
            const leafWin = leaves[0]?.view?.containerEl?.ownerDocument?.defaultView;
            if (leafWin && typeof leafWin.focus === "function") {
              try { leafWin.focus(); } catch (_) {}
              break;
            }
          }
        }
      })
      .catch(() => {});
  }

  decorateStatusBarMenuRow(item, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const pillCode = String(o.pill || "").trim();
    const label = String(o.label || "").trim();
    const role = String(o.role || "").trim();
    const plain = pillCode
      ? `[${pillCode}] ${label}${role ? ` — ${role}` : ""}`
      : `${label}${role ? ` — ${role}` : ""}`;
    if (typeof item.setTitle === "function") item.setTitle(plain);
    if (o.icon && typeof item.setIcon === "function") item.setIcon(o.icon);

    const titleEl = item && item.titleEl;
    const doc = titleEl && titleEl.ownerDocument;
    if (!titleEl || !doc || typeof doc.createElement !== "function") return;

    if (item.dom && item.dom.classList) {
      item.dom.classList.add("tpt-smenu-item");
      if (o.tone) item.dom.setAttribute("data-lvl-tone", o.tone);
      if (o.inactive) item.dom.classList.add("is-companion-inactive");
      if (o.drifted) item.dom.classList.add("is-drifted");
    }

    while (titleEl.firstChild) titleEl.removeChild(titleEl.firstChild);
    const row = doc.createElement("span");
    row.className = "tpt-smenu-row";

    if (pillCode) {
      const pill = doc.createElement("span");
      pill.className = `tpt-smenu-lvl-pill${o.widePill ? " is-wide" : ""}`;
      if (o.tone) pill.setAttribute("data-lvl-tone", o.tone);
      pill.textContent = pillCode;
      row.appendChild(pill);
    }

    const nameEl = doc.createElement("span");
    nameEl.className = "tpt-smenu-name";
    nameEl.textContent = label;
    row.appendChild(nameEl);

    if (role || o.ledLight) {
      const metaWrap = doc.createElement("span");
      metaWrap.className = "tpt-smenu-meta";
      if (o.ledLight === "green" || o.ledLight === "orange") {
        const led = doc.createElement("span");
        led.className = `tpt-smenu-led is-${o.ledLight}`;
        metaWrap.appendChild(led);
      }
      if (role) {
        const roleEl = doc.createElement("span");
        roleEl.className = `tpt-smenu-role${o.drifted ? " is-drifted" : ""}`;
        roleEl.textContent = role;
        metaWrap.appendChild(roleEl);
      }
      row.appendChild(metaWrap);
    }

    titleEl.appendChild(row);
  }

  openStatusBarStudyMenu(ev) {
    if (typeof Menu !== "function") {
      this.activateCommandCenterView("packs");
      return;
    }
    if (Date.now() < (this._suppressStatusBarMenuUntil || 0)) {
      this._suppressStatusBarMenuUntil = 0;
      return;
    }
    if (this._activeStatusBarMenuRec) {
      this.dismissStatusBarStudyMenu();
      return;
    }
    const anchorEl = this._statusBarEl || (ev && (ev.currentTarget || ev.target)) || null;
    const hostDoc = (anchorEl && anchorEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
    const hostWin = (hostDoc && hostDoc.defaultView) || (typeof window !== "undefined" ? window : null);

    const meta = this.getActiveStudySummaryMeta();
    const plugins = (this.app && this.app.plugins && this.app.plugins.plugins) || {};
    const cmds = (this.app && this.app.commands && this.app.commands.commands) || {};

    let studyName = "";
    let traffic = null;
    try {
      const rt = this.resolveChronicleRuntime();
      const activeChron = rt && typeof rt.getActiveChronicle === "function" ? rt.getActiveChronicle() : null;
      if (activeChron && activeChron.studyName) studyName = String(activeChron.studyName).trim();
      if (rt && typeof rt.getTrafficLights === "function") {
        traffic = rt.getTrafficLights(activeChron);
      }
    } catch (_) {}

    const shortStudy = studyName
      ? studyName.length > 20
        ? `${studyName.slice(0, 19)}…`
        : studyName
      : "Workspace";
    const shortPack = meta.packName.length > 18 ? `${meta.packName.slice(0, 17)}…` : meta.packName;
    const recordedStages = traffic ? (traffic.greenCount || 0) + (traffic.orangeCount || 0) : 0;
    const chronLed = traffic && traffic.orangeCount > 0 ? "orange" : recordedStages > 0 ? "green" : "";

    const menu = new Menu();
    if (typeof menu.setUseNativeMenu === "function") {
      try { menu.setUseNativeMenu(false); } catch (_) {}
    }
    if (menu.dom && menu.dom.classList) {
      menu.dom.classList.add("tpt-study-status-menu");
    }

    const addSectionKicker = (kickerText, kickerOpts) => {
      const ko = kickerOpts && typeof kickerOpts === "object" ? kickerOpts : {};
      menu.addItem((item) => {
        if (typeof item.setIsLabel === "function") {
          item.setTitle(kickerText);
          item.setIsLabel(true);
          if (item.dom && item.dom.classList) {
            item.dom.classList.add("tpt-smenu-kicker");
            if (ko.withOrb) item.dom.classList.add("has-orb");
          }
          if (ko.withOrb && item.titleEl && item.titleEl.ownerDocument && typeof item.titleEl.ownerDocument.createElement === "function") {
            const kDoc = item.titleEl.ownerDocument;
            while (item.titleEl.firstChild) item.titleEl.removeChild(item.titleEl.firstChild);
            const wrap = kDoc.createElement("span");
            wrap.className = "tpt-smenu-kicker-row";
            const orb = this.createAporiaStatusOrbSvgEl(kDoc, 13.5);
            if (orb) wrap.appendChild(orb);
            const txt = kDoc.createElement("span");
            txt.textContent = kickerText;
            wrap.appendChild(txt);
            item.titleEl.appendChild(wrap);
          }
        } else if (item.dom && item.dom.style) {
          item.dom.style.display = "none";
        }
      });
    };

    const canRenderSectionLabels = (() => {
      let ok = false;
      try {
        const probe = new Menu();
        probe.addItem((it) => {
          ok = typeof it.setIsLabel === "function";
        });
      } catch (_) {}
      return ok;
    })();

    // ── Section 1: Active Study, Packs & Pipeline Architecture ──
    if (canRenderSectionLabels) addSectionKicker("ACTIVE STUDY & ORCHESTRATION", { withOrb: true });

    menu.addItem((item) => {
      this.decorateStatusBarMenuRow(item, {
        pill: "L0–L5",
        widePill: true,
        tone: "chronicle",
        icon: "scroll-text",
        label: "Study Chronicle",
        role: `${shortStudy} · ${recordedStages}/8`,
        ledLight: chronLed,
      });
      item.onClick(() => this.activateCommandCenterView("chronicle"));
    });

    let attachedPackSubmenu = false;
    if (meta.allPacks.length) {
      menu.addItem((item) => {
        const packRole = `${meta.objectiveCount} Obj${meta.totalDrift > 0 ? ` · ${meta.totalDrift} Drift` : ""}`;
        this.decorateStatusBarMenuRow(item, {
          pill: "PACK",
          widePill: true,
          tone: "pack",
          icon: "package",
          label: `Study Pack: ${shortPack}`,
          role: packRole,
          drifted: meta.totalDrift > 0,
        });
        if (typeof item.setSubmenu === "function") {
          const sub = item.setSubmenu();
          if (sub) {
            attachedPackSubmenu = true;
            if (sub.dom && sub.dom.classList) {
              sub.dom.classList.add("tpt-study-status-menu", "is-pack-submenu");
            }
            sub.addItem((subItem) => {
              this.decorateStatusBarMenuRow(subItem, {
                pill: "L2",
                tone: "l2",
                icon: "sliders-horizontal",
                label: "Manage Study Packs & Objectives…",
                role: "Command Center",
              });
              subItem.onClick(() => this.activateCommandCenterView("packs"));
            });
            if (typeof sub.addSeparator === "function") sub.addSeparator();
            for (const pack of meta.allPacks.slice(0, 12)) {
              const isCur = Boolean(this.settings?.activeStudyPackId && this.settings.activeStudyPackId === pack.id);
              sub.addItem((pItem) => {
                pItem.setTitle(`${isCur && typeof pItem.setChecked !== "function" ? "✓ " : ""}${pack.icon || "📦"} ${pack.name}`);
                if (typeof pItem.setChecked === "function") pItem.setChecked(isCur);
                pItem.onClick(async () => {
                  await this.installStudyPack(pack, "full");
                  new Notice(`Armed Study Pack “${pack.name}” (previous workspace snapshotted).`);
                });
              });
            }
          }
        }
        if (!attachedPackSubmenu) {
          item.onClick(() => this.activateCommandCenterView("packs"));
        }
      });
    }

    const kitStoreForMenu =
      typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function"
        ? AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app)
        : null;
    const kitCntForMenu = kitStoreForMenu && Array.isArray(kitStoreForMenu.items) ? kitStoreForMenu.items.length : 0;
    menu.addItem((item) => {
      this.decorateStatusBarMenuRow(item, {
        pill: "KIT",
        widePill: true,
        tone: "l5",
        icon: "gift",
        label: "Share Kit & Package Builder",
        role: kitCntForMenu > 0 ? `${kitCntForMenu} Staged · 6-Bay .zip` : "6-Bay .zip & Cart",
        ledLight: kitCntForMenu > 0 ? "green" : "",
      });
      item.onClick((evt) => {
        if (
          evt &&
          (evt.shiftKey || evt.altKey) &&
          typeof AporiaPipelineGuideUI !== "undefined" &&
          typeof AporiaPipelineGuideUI.openCaptureCartDrawer === "function"
        ) {
          AporiaPipelineGuideUI.openCaptureCartDrawer(this.app, {
            initialCompartment: "share",
            sourceEl: anchorEl,
          });
          return;
        }
        this.activateCommandCenterView("package-builder");
      });
    });

    menu.addItem((item) => {
      this.decorateStatusBarMenuRow(item, {
        pill: "MAP",
        widePill: true,
        tone: "guide",
        icon: "git-merge",
        label: "Pipeline Architecture Guide",
        role: "L0 → L5 Flow",
      });
      item.onClick(() => {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function") {
          AporiaPipelineGuideUI.openPipelineGuideModal(this.app, "l0", anchorEl, "overview");
        } else {
          this.activateCommandCenterView("chronicle");
        }
      });
    });

    // ── Section 2: Smart-Sorted L0 → L5 Research Pipeline ──
    menu.addSeparator();
    if (canRenderSectionLabels) addSectionKicker("RESEARCH PIPELINE (L0 → L5)");

    const sortedSpecs = this.getStatusBarSuitePipelineSpecs()
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);

    for (let i = 0; i < sortedSpecs.length; i++) {
      const spec = sortedSpecs[i];
      const isSelf = spec.pluginId === "taxonomy-pdf-triage";
      const isAvailable = Boolean(isSelf || plugins[spec.pluginId] || (spec.commandId && cmds[spec.commandId]));
      const stEntry = traffic && traffic.byLevel ? traffic.byLevel[spec.chronCode] : null;
      const stageLed = isAvailable && stEntry && (stEntry.light === "green" || stEntry.light === "orange") ? stEntry.light : "";
      menu.addItem((item) => {
        this.decorateStatusBarMenuRow(item, {
          pill: spec.levelCode,
          tone: spec.tone,
          icon: spec.icon,
          label: spec.label,
          role: isAvailable ? spec.role : "Guide ↗",
          ledLight: stageLed,
          inactive: !isAvailable,
        });
        item.onClick((clickEv) => this.launchStatusBarSuiteSpec(spec, anchorEl, clickEv || ev));
      });
    }

    // ── Section 3: Vault Schema & Suite Diagnostics ──
    menu.addSeparator();
    if (canRenderSectionLabels) addSectionKicker("SCHEMA & SUITE DIAGNOSTICS");

    menu.addItem((item) => {
      this.decorateStatusBarMenuRow(item, {
        pill: "YAML",
        widePill: true,
        tone: "yaml",
        icon: "sliders-horizontal",
        label: "YAML Property Map",
        role: "Frontmatter Keys",
      });
      item.onClick(() => {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openFrontmatterSchemaModal === "function") {
          AporiaPipelineGuideUI.openFrontmatterSchemaModal(this.app, { sourceEl: anchorEl, targetDoc: hostDoc });
        } else {
          this.activateCommandCenterView("cockpit");
        }
      });
    });

    menu.addItem((item) => {
      this.decorateStatusBarMenuRow(item, {
        pill: "F4",
        tone: "doctor",
        icon: "stethoscope",
        label: "Organon Suite Doctor",
        role: "Health & Cart",
      });
      item.onClick(() => {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openSuiteDoctorOrFallback === "function") {
          AporiaPipelineGuideUI.openSuiteDoctorOrFallback(this.app, {
            targetDoc: hostDoc,
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Taxonomy Triage",
          });
        }
      });
    });

    if (!attachedPackSubmenu && meta.allPacks.length) {
      menu.addSeparator();
      for (const pack of meta.allPacks.slice(0, 12)) {
        const isCur = Boolean(this.settings?.activeStudyPackId && this.settings.activeStudyPackId === pack.id);
        menu.addItem((item) => {
          item
            .setTitle(`${isCur ? "✓ " : ""}${pack.icon || "📦"} ${pack.name}`)
            .onClick(async () => {
              await this.installStudyPack(pack, "full");
              new Notice(`Armed Study Pack “${pack.name}” (previous workspace snapshotted).`);
            });
        });
      }
    }

    if (hostWin && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.syncActiveWindowForTarget === "function") {
      AporiaPipelineGuideUI.syncActiveWindowForTarget(hostWin);
    }
    if (typeof menu.setParentElement === "function" && anchorEl) {
      try { menu.setParentElement(anchorEl); } catch (_) {}
    }

    const docs = this.collectOpenDocuments();
    let cleaned = false;
    let armTimer = null;
    const boundHandlers = [];
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (armTimer) {
        clearTimeout(armTimer);
        armTimer = null;
      }
      for (let i = 0; i < boundHandlers.length; i++) {
        const bh = boundHandlers[i];
        try { bh.target.removeEventListener(bh.type, bh.fn, bh.capture); } catch (_) {}
      }
      boundHandlers.length = 0;
      if (this._activeStatusBarMenuRec && this._activeStatusBarMenuRec.menu === menu) {
        this._activeStatusBarMenuRec = null;
      }
    };
    const rec = { menu, cleanup };
    this._activeStatusBarMenuRec = rec;

    if (typeof menu.onHide === "function") {
      try { menu.onHide(() => cleanup()); } catch (_) {}
    }

    if (anchorEl && typeof anchorEl.getBoundingClientRect === "function" && typeof menu.showAtPosition === "function") {
      const r = anchorEl.getBoundingClientRect();
      const vw = (hostWin && hostWin.innerWidth) || 1200;
      const pos = {
        x: Math.max(8, Math.min(vw - 24, Math.round(r.left))),
        y: Math.max(8, Math.round(r.top - 4)),
      };
      menu.showAtPosition(pos, hostDoc);
    } else if (ev && typeof menu.showAtMouseEvent === "function") {
      menu.showAtMouseEvent(ev);
    } else if (typeof menu.showAtPosition === "function") {
      menu.showAtPosition({ x: (ev && ev.clientX) || 120, y: (ev && ev.clientY) || 120 }, hostDoc);
    } else {
      cleanup();
      this.activateCommandCenterView("packs");
      return;
    }

    armTimer = setTimeout(() => {
      armTimer = null;
      if (this._activeStatusBarMenuRec !== rec) return;
      const isInsideMenu = (target) => Boolean(target && typeof target.closest === "function" && target.closest(".menu"));
      const onPointerOrMouse = (mev) => {
        if (isInsideMenu(mev.target)) return;
        const onAnchor = Boolean(
          anchorEl && mev.target && (mev.target === anchorEl || (typeof anchorEl.contains === "function" && anchorEl.contains(mev.target)))
        );
        if (onAnchor) {
          this._suppressStatusBarMenuUntil = Date.now() + 260;
        }
        this.dismissStatusBarStudyMenu();
      };
      const onKey = (kev) => {
        if (kev && kev.key === "Escape") this.dismissStatusBarStudyMenu();
      };
      const onBlur = () => {
        this.dismissStatusBarStudyMenu();
      };
      const onVisibility = () => {
        try {
          if (hostDoc && hostDoc.hidden) this.dismissStatusBarStudyMenu();
        } catch (_) {}
      };
      const onFocusChange = (w) => {
        try {
          const ew = w && w.electronWindow;
          if (ew && typeof ew.isFocused === "function" && !ew.isFocused()) {
            this.dismissStatusBarStudyMenu();
          }
        } catch (_) {}
      };
      const seenWins = new Set();
      for (let i = 0; i < docs.length; i++) {
        const d = docs[i];
        d.addEventListener("pointerdown", onPointerOrMouse, true);
        d.addEventListener("mousedown", onPointerOrMouse, true);
        d.addEventListener("contextmenu", onPointerOrMouse, true);
        d.addEventListener("keydown", onKey, true);
        d.addEventListener("visibilitychange", onVisibility);
        boundHandlers.push({ target: d, type: "pointerdown", fn: onPointerOrMouse, capture: true });
        boundHandlers.push({ target: d, type: "mousedown", fn: onPointerOrMouse, capture: true });
        boundHandlers.push({ target: d, type: "contextmenu", fn: onPointerOrMouse, capture: true });
        boundHandlers.push({ target: d, type: "keydown", fn: onKey, capture: true });
        boundHandlers.push({ target: d, type: "visibilitychange", fn: onVisibility, capture: false });
        const w = d.defaultView;
        if (w && !seenWins.has(w)) {
          seenWins.add(w);
          const fc = () => onFocusChange(w);
          w.addEventListener("blur", onBlur);
          w.addEventListener("pagehide", onBlur);
          w.addEventListener("focuschange", fc);
          boundHandlers.push({ target: w, type: "blur", fn: onBlur, capture: false });
          boundHandlers.push({ target: w, type: "pagehide", fn: onBlur, capture: false });
          boundHandlers.push({ target: w, type: "focuschange", fn: fc, capture: false });
        }
      }
      if (hostWin && !seenWins.has(hostWin)) {
        const fc = () => onFocusChange(hostWin);
        hostWin.addEventListener("blur", onBlur);
        hostWin.addEventListener("pagehide", onBlur);
        hostWin.addEventListener("focuschange", fc);
        boundHandlers.push({ target: hostWin, type: "blur", fn: onBlur, capture: false });
        boundHandlers.push({ target: hostWin, type: "pagehide", fn: onBlur, capture: false });
        boundHandlers.push({ target: hostWin, type: "focuschange", fn: fc, capture: false });
      }
    }, 0);
  }

  isNoteTriagedFast(file) {
    if (!(file instanceof TFile)) return false;
    const ext = String(file.extension || "").toLowerCase();
    if (ext !== "md" || /\.excalidraw\.md$/i.test(file.path)) return false;
    const fm = this.app?.metadataCache?.getFileCache?.(file)?.frontmatter || null;
    if (
      fm &&
      (this._fmRead(fm, "readingTier") ||
        this._fmRead(fm, "verifiedCount") !== undefined ||
        this._fmRead(fm, "lensAlignment") ||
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

      let citekey = String(this._fmRead(fm, "citekey") || fm.citekey || fm.citationKey || fm["citation-key"] || "").replace(/^@+/, "").trim();
      if (!citekey && /^@[A-Za-z0-9_:-]+/.test(inspectFile.basename || "")) {
        citekey = inspectFile.basename.replace(/^@+/, "").split(/\s+/)[0];
      }
      const title = String(fm.title || inspectFile.basename || file.basename || "Untitled").trim();
      if (!sourcePdfPath && typeof fm["source-pdf"] === "string") {
        sourcePdfPath = fm["source-pdf"].replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
      }
      const rawVbLink = this._fmRead(fm, "visualBook");
      if (!visualBookPath && typeof rawVbLink === "string") {
        visualBookPath = rawVbLink.replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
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
      const thesis = String(this._fmRead(fm, "thesis") || "").trim();
      const methods = String(this._fmRead(fm, "methods") || "").trim();
      const openGaps = String(this._fmRead(fm, "openGaps") || "").trim();
      let abstractText = String(fm.abstract || "").trim();
      let auditHealth = String(this._fmRead(fm, "auditStatus") || "").trim();

      let slotCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
      let highlights = [];
      let runHistory = [];
      let contentExcerpt = "";
      let hasSummaryMarkers = false;
      let hasAiMarkers = false;
      let triageOrigin = "none";
      const zotKey = String(this._fmRead(fm, "zoteroKey") || fm.zotero_key || fm["zotero-key"] || "").trim();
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

      const rawLenses = this._fmRead(fm, "lensAlignment");
      const fmLenses = Array.isArray(rawLenses)
        ? rawLenses.map((x) => String(x || "").trim()).filter(Boolean)
        : typeof rawLenses === "string"
        ? rawLenses.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)
        : [];
      const readingTier = String(this._fmRead(fm, "readingTier") || "").trim();
      const slotSum = Object.values(slotCounts).reduce((a, b) => a + b, 0);
      const verifiedCount = Number(this._fmRead(fm, "verifiedCount") || 0) || Math.max(slotSum, highlights.length);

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
    if (nb.zoteroUri && /^(?:https?:|zotero:|obsidian:)\/\//i.test(String(nb.zoteroUri).trim()) && typeof window !== "undefined" && typeof window.open === "function") {
      window.open(String(nb.zoteroUri).trim(), "_blank", "noopener,noreferrer");
      return true;
    }
    if (nb.itemKey && typeof window !== "undefined" && typeof window.open === "function") {
      const prefix = nb.zoteroGroupID != null && String(nb.zoteroGroupID).trim() !== "" ? `groups/${nb.zoteroGroupID}` : "library";
      const uri =
        typeof CommandCenterCore.buildZoteroItemUri === "function"
          ? CommandCenterCore.buildZoteroItemUri(prefix, nb.itemKey, { action: "select" })
          : `zotero://select/${prefix}/items/${nb.itemKey}`;
      if (uri && /^(?:https?:|zotero:|obsidian:)\/\//i.test(String(uri).trim())) {
        window.open(String(uri).trim(), "_blank", "noopener,noreferrer");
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
      window.open(linkUrl, "_blank", "noopener,noreferrer");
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

  async openRadarSourcePdfOrZotero(snap, activeFile = null, opts = {}) {
    const useWin = Boolean(opts && opts.newWindow);
    const pdfPath = String((snap && snap.sourcePdfPath) || "").trim();
    if (pdfPath) {
      let pdfFile = this.app?.vault?.getAbstractFileByPath?.(pdfPath);
      if (!(pdfFile instanceof TFile) && typeof this.app?.metadataCache?.getFirstLinkpathDest === "function") {
        pdfFile = this.app.metadataCache.getFirstLinkpathDest(pdfPath, activeFile instanceof TFile ? activeFile.path : "");
      }
      if (pdfFile instanceof TFile) {
        if (useWin && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openObsidianFileTarget === "function") {
          return await AporiaPipelineGuideUI.openObsidianFileTarget(this.app, pdfFile, { newWindow: true });
        }
        const ws = this.app?.workspace;
        if (ws && typeof ws.getLeaf === "function") {
          let leaf = null;
          if (useWin) {
            try { leaf = ws.getLeaf("window"); } catch (_) { leaf = null; }
          }
          if (!leaf) leaf = ws.getLeaf("tab");
          if (leaf && typeof leaf.openFile === "function") {
            await leaf.openFile(pdfFile);
            return true;
          }
        }
      }
    }
    const zUri = String((snap && snap.zoteroUri) || "").trim();
    if (useWin && zUri && /^zotero:\/\/open-pdf\//i.test(zUri)) {
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openObsidianPdfTarget === "function") {
        const ok = await AporiaPipelineGuideUI.openObsidianPdfTarget(this.app, zUri, { newWindow: true });
        if (ok) return true;
      }
    }
    if (zUri && /^(?:https?:|zotero:|obsidian:)\/\//i.test(zUri) && typeof window !== "undefined" && typeof window.open === "function") {
      window.open(zUri, "_blank", "noopener,noreferrer");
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
    await this.scrubCompiledNotebookLMPacketForIrb(compiled);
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

  isEvidenceLoomInstalled() {
    const plugins = this.app?.plugins?.plugins || {};
    return Boolean(plugins["evidence-loom"]);
  }

  openEvidenceLoomWorkspace() {
    const plugins = this.app?.plugins?.plugins || {};
    const el = plugins["evidence-loom"];
    if (!el) {
      new Notice("Install Evidence Loom to open the Layer 3.5 Manuscript Workspace.");
      return false;
    }
    if (typeof el.activateView === "function") {
      el.activateView();
      return true;
    }
    const cmds = this.app?.commands;
    if (cmds && typeof cmds.executeCommandById === "function") {
      cmds.executeCommandById("evidence-loom:open-evidence-loom");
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
    const rawCap = Number(this.settings.maxCorpusScanPapers);
    const maxPapers = Number.isFinite(rawCap) ? (rawCap <= 0 ? Infinity : Math.max(50, Math.round(rawCap))) : 2000;
    const activeTax = typeof this.resolveActiveTaxonomy === "function" ? this.resolveActiveTaxonomy() : null;
    const taxSig = JSON.stringify(((activeTax && activeTax.slots) || []).map((s) => [s.num ?? s.id, s.hex, s.name]));
    if (!(this._saturationFileCache instanceof Map)) this._saturationFileCache = new Map();

    const items = [];
    const seenPaths = new Set();
    let totalPassages = 0;
    let tier1Count = 0;
    let tier2Count = 0;
    let tier3Count = 0;
    let totalMatchedCandidates = 0;
    let truncated = false;
    let cacheHits = 0;
    let coldReads = 0;

    for (const f of files) {
      if (!f || !f.path || f.path.endsWith(".excalidraw.md")) continue;
      if (/(?:^|\/)_archive\//i.test(f.path)) continue;
      seenPaths.add(f.path);
      const cache = this.app.metadataCache?.getFileCache?.(f) || null;
      const fm = cache?.frontmatter || null;
      const hasPaperFm = Boolean(fm && (this._fmRead(fm, "zoteroKey") || this._fmRead(fm, "citekey") || fm["zotero-key"] || fm.zotero_key || fm.citekey || fm.citationKey || fm["citation-key"]));
      const isTriagedNote = Boolean(
        (fm && (this._fmRead(fm, "readingTier") || this._fmRead(fm, "lensAlignment") || fm.tpt_schema === "tpt-batch-report-v1")) ||
          (rptFolder && f.path.startsWith(`${rptFolder}/`) && /^(?:batch\s+)?triage\s+report/i.test(f.basename || "")) ||
          /AI Taxonomy Summary$/i.test(f.basename || "") ||
          hasPaperFm
      );
      if (!isTriagedNote) continue;

      if (items.length >= maxPapers) {
        truncated = true;
        totalMatchedCandidates++;
        continue;
      }

      const mtime = Number(f.stat?.mtime || 0);
      const size = Number(f.stat?.size || 0);
      const cached = this._saturationFileCache.get(f.path);
      if (cached && cached.mtime === mtime && cached.size === size && cached.taxSig === taxSig) {
        cacheHits++;
        if (cached.annotated && cached.item) {
          totalMatchedCandidates++;
          totalPassages += cached.effPassages;
          if (cached.tierBucket === 1) tier1Count++;
          else if (cached.tierBucket === 2) tier2Count++;
          else if (cached.tierBucket === 3) tier3Count++;
          items.push(cached.item);
        }
        continue;
      }

      coldReads++;
      if (coldReads % 40 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
      try {
        const txt = await this.app.vault.cachedRead(f);
        const isActuallyAnnotated = Boolean(
          (fm && (this._fmRead(fm, "readingTier") || this._fmRead(fm, "lensAlignment") || fm.tpt_schema === "tpt-batch-report-v1")) ||
            (rptFolder && f.path.startsWith(`${rptFolder}/`) && /^(?:batch\s+)?triage\s+report/i.test(f.basename || "")) ||
            /AI Taxonomy Summary$/i.test(f.basename || "") ||
            /\[!zotflow-highlight-|\[!tnt-[1-9]|data-tnt-ai=|data-tnt-slot=|<mark\b[^>]*\bhl-|<span\b[^>]*\bstyle=["'][^"']*(?:background-color|(?:^|[\s;"'])color\s*:)|<u\b[^>]*\bstyle=["'][^"']*text-decoration-color\s*:/i.test(txt)
        );
        if (!isActuallyAnnotated) {
          this._saturationFileCache.set(f.path, { mtime, size, taxSig, annotated: false, item: null, effPassages: 0, tierBucket: 0 });
          continue;
        }
        totalMatchedCandidates++;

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

        const readingTier = String((fm && this._fmRead(fm, "readingTier")) || "");
        let tierBucket = 0;
        if (/tier\s*1|full\s*read/i.test(readingTier)) {
          tier1Count++;
          tierBucket = 1;
        } else if (/tier\s*2|selective|targeted/i.test(readingTier)) {
          tier2Count++;
          tierBucket = 2;
        } else if (/tier\s*3|reference|skim|parked/i.test(readingTier)) {
          tier3Count++;
          tierBucket = 3;
        }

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

        const fmDate = String((fm && (fm.date || fm.updated || fm.created)) || "");
        const dateMatch = /(20\d{2}-\d{2}-\d{2})/.exec(fmDate) || /(20\d{2}-\d{2}-\d{2})/.exec(f.basename || "");
        const dateISO = dateMatch ? dateMatch[1] : mtime > 0 ? new Date(mtime).toISOString().slice(0, 10) : "";

        let auditHealth = String((fm && this._fmRead(fm, "auditStatus")) || "").trim();
        if (!auditHealth) {
          const auditM = /self-audit[:\s]+(healthy|passed|clean|warn|warning|needs review)/i.exec(txt);
          if (auditM) auditHealth = auditM[1];
        }

        const rawCitekey = String(
          (fm && (this._fmRead(fm, "citekey") || fm.citekey || fm.citationKey || fm["citation-key"])) ||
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
        const thesis = String((fm && this._fmRead(fm, "thesis")) || "").trim();
        const methods = String((fm && this._fmRead(fm, "methods")) || "").trim();
        const openGaps = String((fm && this._fmRead(fm, "openGaps")) || "").trim();
        const rawSatLenses = fm ? this._fmRead(fm, "lensAlignment") : null;
        const fmLenses =
          Array.isArray(rawSatLenses)
            ? rawSatLenses.map((x) => String(x || "").trim()).filter(Boolean)
            : typeof rawSatLenses === "string"
            ? rawSatLenses.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)
            : [];
        const zoteroItemKey = String((fm && (this._fmRead(fm, "zoteroKey") || fm.zotero_key || fm["zotero-key"])) || "").trim();
        const sourcePdfPath =
          fm && typeof fm["source-pdf"] === "string"
            ? fm["source-pdf"].replace(/^\[\[|\]\]$/g, "").split("|")[0].trim()
            : "";
        const folderPath = f.parent && f.parent.path && f.parent.path !== "/" ? f.parent.path : "";

        const builtItem = {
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
        };
        this._saturationFileCache.set(f.path, { mtime, size, taxSig, annotated: true, item: builtItem, effPassages, tierBucket });
        items.push(builtItem);
      } catch (_) {}
    }

    for (const cachedPath of [...this._saturationFileCache.keys()]) {
      if (!seenPaths.has(cachedPath)) this._saturationFileCache.delete(cachedPath);
    }

    this._lastCorpusSaturationItems = items;
    const saturation = CommandCenterCore.computeObjectiveSaturation(
      this.settings.researchProfiles || [],
      items
    );
    return {
      items,
      saturation,
      maxPapers: Number.isFinite(maxPapers) ? maxPapers : 0,
      totalMatchedCandidates,
      truncated,
      cacheHits,
      coldReads,
      corpusStats: {
        paperCount: items.length,
        passageCount: totalPassages,
        tier1Count,
        tier2Count,
        tier3Count,
      },
    };
  }

  async stageAssetsInShareKit(paths, { openShareStudio = false, openShareKit = false, openDrawer = false, sourceLabel = "", silent = false } = {}) {
    const shouldOpenShare = Boolean(openShareStudio || openShareKit || openDrawer);
    const rawList = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
    if (!rawList.length) return { ok: false, stagedPaths: [], totalStagedCount: 0 };

    if (!(this._sharedCartVirtualAssets instanceof Map)) {
      this._sharedCartVirtualAssets = new Map();
    }

    let universalTotal = 0;
    let universalStagedIds = [];
    let handledByUniversalCart = false;
    if (
      !this._syncingUniversalShareCart &&
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.stageUniversalShareKitAssets === "function" &&
      this.app
    ) {
      handledByUniversalCart = true;
      const uRes = await AporiaPipelineGuideUI.stageUniversalShareKitAssets(this.app, rawList, {
        _fromTriageSync: true,
        sourceLabel,
        silent,
      });
      if (!uRes || !uRes.ok) {
        return {
          ok: false,
          irbError: (uRes && uRes.irbError) || "",
          blockedIrbCount: (uRes && uRes.blockedIrbCount) || 0,
          stagedPaths: [],
          totalStagedCount: (uRes && Number(uRes.totalStagedCount)) || 0,
        };
      }
      universalTotal = Number(uRes.totalStagedCount) || 0;
      universalStagedIds = Array.isArray(uRes.stagedPaths) ? uRes.stagedPaths : [];
      try {
        const uStore = typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function"
          ? AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app)
          : null;
        const storeItems = (uStore && Array.isArray(uStore.items)) ? uStore.items : [];
        const stagedSet = new Set(universalStagedIds);
        for (const sIt of storeItems) {
          if (!sIt || !stagedSet.has(sIt.id)) continue;
          if (!sIt.path && typeof sIt.content === "string") {
            this._sharedCartVirtualAssets.set(sIt.id, {
              id: sIt.id,
              title: sIt.title || sIt.fileName || sIt.id,
              fileName: sIt.fileName || `${sIt.id}${sIt.ext || ".md"}`,
              ext: sIt.ext || ".md",
              stageId: sIt.stageId || "",
              sourceLabel: sIt.sourceLabel || sourceLabel || "",
              content: sIt.content,
            });
          }
        }
      } catch (_) {}
    }

    const cleanPaths = [];
    const virtualIds = [];
    if (!handledByUniversalCart) {
      // Fallback when _syncingUniversalShareCart === true (already scrubbed by pipeline-guide-ui.js) or headless test without AporiaPipelineGuideUI
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.loadObsidianIrbShieldFailClosed === "function" && this.app) {
        const irbCheck = await AporiaPipelineGuideUI.loadObsidianIrbShieldFailClosed(this.app);
        if (irbCheck && irbCheck.error) {
          return { ok: false, irbError: irbCheck.error, stagedPaths: [], totalStagedCount: 0 };
        }
      }
      for (const entry of rawList) {
        if (typeof entry === "string") {
          const np = normalizePath(entry.trim());
          if (
            np &&
            !(typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(np)) &&
            !(typeof AporiaPipelineGuideCore !== "undefined" && typeof AporiaPipelineGuideCore.isShareKitBlockedIrbPath === "function" && AporiaPipelineGuideCore.isShareKitBlockedIrbPath(np))
          ) {
            cleanPaths.push(np);
          }
        } else if (entry && typeof entry === "object") {
          const rawP = String(entry.path || entry.filePath || "").trim();
          if (rawP) {
            const np = normalizePath(rawP);
            if (
              np &&
              !(typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(np)) &&
              !(typeof AporiaPipelineGuideCore !== "undefined" && typeof AporiaPipelineGuideCore.isShareKitBlockedIrbPath === "function" && AporiaPipelineGuideCore.isShareKitBlockedIrbPath(np))
            ) {
              cleanPaths.push(np);
            }
          } else if (typeof entry.content === "string" || typeof entry.virtualTextContent === "string") {
            const ext = String(entry.ext || ".md").startsWith(".") ? String(entry.ext || ".md") : `.${entry.ext}`;
            const fn = String(entry.fileName || entry.filename || `${entry.title || entry.id || "deliverable"}${ext}`).trim();
            const vId = String(entry.id || `virtual_${fn.replace(/[^A-Za-z0-9._-]+/g, "_")}`).trim();
            if (
              vId &&
              !(typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(fn)) &&
              !(typeof AporiaPipelineGuideCore !== "undefined" && typeof AporiaPipelineGuideCore.isShareKitBlockedIrbPath === "function" && AporiaPipelineGuideCore.isShareKitBlockedIrbPath(fn))
            ) {
              this._sharedCartVirtualAssets.set(vId, Object.assign({}, entry, {
                id: vId,
                fileName: fn,
                ext,
                content: typeof entry.content === "string" ? entry.content : entry.virtualTextContent,
              }));
              virtualIds.push(vId);
            }
          }
        }
      }
    }
    const dedupPaths = [...new Set(cleanPaths)];

    const allStagedIds = [...new Set([...dedupPaths, ...virtualIds, ...universalStagedIds])];
    if (!allStagedIds.length) {
      return { ok: false, stagedPaths: [], totalStagedCount: 0 };
    }
    if (!this._sharedCartStagedAssetIds) this._sharedCartStagedAssetIds = new Set();
    for (const sid of allStagedIds) this._sharedCartStagedAssetIds.add(sid);

    const scanRes = await this.scanVaultResearchAssets().catch(() => null);
    const scannedAssets = Array.isArray(scanRes)
      ? scanRes
      : scanRes && Array.isArray(scanRes.assets)
      ? scanRes.assets
      : [];

    let totalStagedCount = Math.max(this._sharedCartStagedAssetIds.size, universalTotal);
    const leaves = this.app?.workspace?.getLeavesOfType
      ? this.app.workspace.getLeavesOfType(VIEW_TYPE_COMMAND_CENTER)
      : [];
    for (const lf of leaves) {
      const view = lf && lf.view;
      if (!view || typeof view.stageAssets !== "function") continue;
      if (scannedAssets.length) {
        view.researchAssets = scannedAssets;
        if (typeof view.recomputeTriageAnalytics === "function") view.recomputeTriageAnalytics();
      }
      view.stageAssets(allStagedIds, { skipUniversalSync: true });
      if (view.shareCart) {
        totalStagedCount = Math.max(
          totalStagedCount,
          CommandCenterCore.countShareKitCartItems(view.shareCart, {
            assets: view.researchAssets || scannedAssets,
          }).totalStagedCount
        );
      }
    }

    if (shouldOpenShare && typeof this.openCommandCenter === "function") {
      await this.openCommandCenter("share");
    }
    const reportedPaths = allStagedIds;
    if (!silent) {
      const leafNames = reportedPaths.map((p) => String(p).split("/").pop() || String(p));
      const summary = leafNames.length === 1 ? leafNames[0] : `${leafNames.length} file(s)`;
      const prefix = sourceLabel ? `${sourceLabel}: ` : "";
      new Notice(`🎁 ${prefix}Added ${summary} to Share Kit Cart (${totalStagedCount} staged).`);
    }
    return { ok: true, stagedPaths: reportedPaths, totalStagedCount };
  }

  getConfiguredAssetFolders() {
    let chronicleFolder = "_Study_Chronicles";
    try {
      const chronRt =
        typeof window !== "undefined" && window.__aporiaStudyChronicleRuntime
          ? window.__aporiaStudyChronicleRuntime
          : null;
      const cfgF = chronRt && typeof chronRt.getStore === "function" ? chronRt.getStore()?.settings?.chronicleVaultFolder : "";
      if (cfgF && String(cfgF).trim()) chronicleFolder = String(cfgF).trim();
    } catch (_) {}
    const rawFolders = [
      this.settings.triageReportsFolder || "_Triage_Reports",
      this.settings.visualBookFolder || this.settings.visualBooksFolder || "Visual Summaries",
      this.settings.objectivesFolder || "_Research_Objectives",
      "_Constellation_Exports",
      "_Provenance_Reports",
      "Provenance Audits",
      "_QDA_Exports",
      "_Manuscripts",
      chronicleFolder,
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
      if (/(?:^|\/)_loom_staging\//i.test(pathNorm)) continue;
      if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(pathNorm)) continue;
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
        /-\s*Study Chronicle\.md$/i.test(pathNorm) ||
        pathLower.endsWith(".excalidraw.md") ||
        Boolean(
          fm &&
            (this._fmRead(fm, "readingTier") ||
              fm.tpt_schema === "tpt-batch-report-v1" ||
              fm.qa_mode ||
              fm.cards_count !== undefined ||
              fm.aa_chronicle_schema ||
              fm.aa_chronicle_level)
        );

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
      const ledgerMap = this.getRunLedgerMap();
      const ledgerArr = Array.isArray(ledgerMap[pathNorm]) ? ledgerMap[pathNorm] : [];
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

    // Merge staged deliverables (both virtual AND non-suite-folder vault files) from the universal [🛒] Colleague Share Kit Cart
    try {
      const seenVirtualIds = new Set(rawAssets.map((a) => String(a.id)));
      const todayISO = new Date().toISOString().slice(0, 10);
      const virtualPool = [];
      if (this._sharedCartVirtualAssets instanceof Map) {
        for (const vRec of this._sharedCartVirtualAssets.values()) {
          if (vRec && vRec.id) virtualPool.push(vRec);
        }
      }
      const uStore =
        typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function"
          ? AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app)
          : this.app && (this.app.__aporiaShareKitCartStore || this.app._aporiaShareKitCartStore);
      if (uStore && Array.isArray(uStore.items)) {
        for (const uIt of uStore.items) {
          if (!uIt) continue;
          const uPath = uIt.path ? String(uIt.path).replace(/\\/g, "/").trim() : "";
          if (uPath) {
            if (seenVirtualIds.has(uPath)) {
              const existing = rawAssets.find((a) => a && a.id === uPath);
              if (existing) {
                existing.fromGlobalCart = true;
                if (uIt.stageId && !existing.stageId) existing.stageId = uIt.stageId;
              }
              continue;
            }
            if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(uPath)) continue;
            const vf = this.app?.vault?.getAbstractFileByPath?.(uPath);
            if (vf && !vf.children) {
              seenVirtualIds.add(uPath);
              const vfLower = uPath.toLowerCase();
              const vfExt = vfLower.endsWith(".excalidraw.md")
                ? ".excalidraw.md"
                : vf.extension
                ? `.${String(vf.extension).toLowerCase()}`
                : "";
              const vfCache = this.app?.metadataCache?.getFileCache?.(vf) || null;
              const vfFm = vfCache?.frontmatter || null;
              const classifiedCartFile = CommandCenterCore.classifyResearchAsset({
                id: uPath,
                path: uPath,
                fileName: vf.name || uPath.split("/").pop(),
                title: uIt.title || vf.basename || vf.name,
                ext: vfExt,
                sizeBytes: Number(vf.stat?.size || uIt.sizeBytes || 0),
                mtime: Number(vf.stat?.mtime || uIt.stagedAt || Date.now()),
                tags: ["#aporia-staged"],
                frontmatter: vfFm,
              });
              classifiedCartFile.isSuiteAsset = true;
              classifiedCartFile.fromGlobalCart = true;
              classifiedCartFile.stageId = uIt.stageId || "";
              rawAssets.push(classifiedCartFile);
              continue;
            }
          }
          if (uIt.id) virtualPool.push(uIt);
        }
      }
      for (const vIt of virtualPool) {
        const vId = String(vIt.id || "").trim();
        if (!vId || seenVirtualIds.has(vId)) continue;
        seenVirtualIds.add(vId);
        const safeExt = String(vIt.ext || ".md").startsWith(".") ? String(vIt.ext || ".md") : `.${vIt.ext}`;
        const safeText = String(vIt.content ?? vIt.virtualTextContent ?? "");
        const safeFn = String(vIt.fileName || `${vId}${safeExt}`);
        if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(safeFn)) continue;
        const classifiedVirtual = CommandCenterCore.classifyResearchAsset({
          id: vId,
          path: "",
          itemKind: "virtual",
          fileName: safeFn,
          title: String(vIt.title || safeFn),
          ext: safeExt,
          sizeBytes: Number(vIt.sizeBytes) || safeText.length,
          mtime: Number(vIt.stagedAt) || Date.now(),
          dateISO: todayISO,
          tags: Array.isArray(vIt.tags) ? [...vIt.tags] : ["#aporia-staged"],
        });
        classifiedVirtual.isSuiteAsset = true;
        classifiedVirtual.itemKind = "virtual";
        classifiedVirtual.fromGlobalCart = true;
        classifiedVirtual.stageId = vIt.stageId || "";
        classifiedVirtual.virtualTextContent = safeText;
        rawAssets.push(classifiedVirtual);
      }
    } catch (_) {}

    const enriched = CommandCenterCore.detectSupersededAssets(rawAssets);
    this._lastVaultResearchAssets = enriched;
    this._lastVaultArchivedAssetCount = archivedCount;
    return enriched;
  }

  async openResearchAssetFile(asset, opts = {}) {
    if (!asset || !asset.path) return false;
    const file = this.app?.vault?.getAbstractFileByPath?.(asset.path);
    if (!(file instanceof TFile)) {
      new Notice(`File not found in vault: ${asset.path}`);
      return false;
    }
    const ext = String(asset.ext || "").toLowerCase();
    const openInObsidian = [".md", ".excalidraw.md", ".base", ".pdf", ".svg", ".csv"].includes(ext);
    if (openInObsidian) {
      return this.openFilePreferringExcalidraw(file, opts && opts.newWindow ? "window" : "tab");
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

  async downloadOrCopyResearchAsset(asset, anchorEl = null) {
    if (!asset || !asset.path) return false;
    const file = this.app?.vault?.getAbstractFileByPath?.(asset.path);
    try {
      await copyTextInHost(anchorEl || this.getActiveHostDoc(), asset.path);
    } catch (_) {}
    if (
      file instanceof TFile &&
      typeof Blob === "function" &&
      typeof URL !== "undefined" &&
      typeof URL.createObjectURL === "function" &&
      typeof document !== "undefined"
    ) {
      try {
        const hostDoc = (anchorEl && anchorEl.ownerDocument) || this.getActiveHostDoc() || document;
        const hostWin = (hostDoc && hostDoc.defaultView) || (typeof window !== "undefined" ? window : null);
        const ab = await this.app.vault.readBinary(file);
        const blob = new Blob([ab], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const a = hostDoc.createElement("a");
        a.href = url;
        a.download = asset.fileName || file.name || "asset";
        hostDoc.body.appendChild(a);
        a.click();
        a.remove();
        (hostWin && typeof hostWin.setTimeout === "function" ? hostWin.setTimeout.bind(hostWin) : setTimeout)(() => URL.revokeObjectURL(url), 4000);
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
    const irbState = await this.loadDirectIrbStoreFailClosed();
    const irbActive = Boolean(irbState && irbState.active);
    const scrubShareStr = async (v) => {
      const s = String(v == null ? "" : v);
      if (!s) return s;
      return (await this.scrubTextForIrbIfExternal(s, "share-kit")).text;
    };
    const textExts = new Set([
      ".md",
      ".excalidraw.md",
      ".txt",
      ".csv",
      ".tsv",
      ".html",
      ".htm",
      ".svg",
      ".json",
      ".qdc",
      ".base",
      ".tex",
      ".qmd",
      ".typ",
      ".bib",
      ".xml",
    ]);
    const list = Array.isArray(assets) ? assets : [];
    const prepared = [];
    let omittedBinaryCount = 0;
    for (const a of list) {
      if (!a) continue;
      if (!a.path && a.itemKind === "virtual" && typeof a.virtualTextContent === "string") {
        const rawVName = String(a.fileName || `${a.id || "deliverable"}${a.ext || ".md"}`);
        if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(rawVName)) continue;
        const safeVText = irbActive ? await scrubShareStr(a.virtualTextContent) : a.virtualTextContent;
        const safeVName = irbActive ? await scrubShareStr(rawVName) : rawVName;
        prepared.push(
          Object.assign({}, a, {
            fileName: safeVName,
            name: safeVName,
            data: new TextEncoder().encode(safeVText),
          })
        );
        continue;
      }
      if (!a.path) continue;
      if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(a.path || a.fileName)) continue;
      const file = this.app?.vault?.getAbstractFileByPath?.(a.path);
      if (!(file instanceof TFile)) continue;
      const rawName = String(file.name || a.fileName || "");
      const extLow = rawName.toLowerCase().endsWith(".excalidraw.md")
        ? ".excalidraw.md"
        : String(a.ext || `.${file.extension || ""}`).toLowerCase();
      if (irbActive) {
        if (!textExts.has(extLow)) {
          omittedBinaryCount++;
          continue;
        }
        const rawText = typeof this.app.vault.cachedRead === "function"
          ? await this.app.vault.cachedRead(file)
          : await this.app.vault.read(file);
        const scrubbedText = await scrubShareStr(rawText);
        const safeName = await scrubShareStr(rawName);
        const safePath = await scrubShareStr(a.path);
        prepared.push(
          Object.assign({}, a, {
            path: safePath,
            fileName: safeName,
            name: safeName,
            data: new TextEncoder().encode(scrubbedText),
          })
        );
      } else {
        const ab = await this.app.vault.readBinary(file);
        prepared.push(Object.assign({}, a, { name: rawName, data: new Uint8Array(ab) }));
      }
    }
    if (omittedBinaryCount > 0) {
      new Notice(
        `IRB Shield omitted ${omittedBinaryCount} binary attachment(s) from the delivery .zip to prevent unredacted egress.`,
        6500
      );
    }
    if (!prepared.length) {
      throw new Error(
        omittedBinaryCount > 0
          ? "IRB Shield blocked unredacted binary-only delivery bundle (select text/Markdown deliverables when IRB Shield is armed)."
          : "No readable vault files found in selection."
      );
    }
    const dateISO = new Date().toISOString().slice(0, 10);
    const rawVaultName = this.app?.vault?.getName?.() || "";
    const vaultName = irbActive ? await scrubShareStr(rawVaultName) : rawVaultName;
    const safeScopeName = irbActive ? await scrubShareStr(scopeName) : scopeName;
    const bundle = CommandCenterCore.buildAssetDeliveryBundle(prepared, {
      scopeName: safeScopeName,
      dateISO,
      triageCore: TriageCore,
      vaultName,
    });
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const file = await this.writeVaultBinaryFileWithExt(folder, bundle.fileName, ".zip", bundle.zipBytes);
    return { file, bundle, omittedBinaryCount };
  }

  async archiveResearchAssets(assets) {
    const list = Array.isArray(assets) ? assets : [];
    const paths = [];
    for (const a of list) {
      if (!a || !a.path) continue;
      if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(a.path || a.fileName)) continue;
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
      if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(a.path || a.fileName)) continue;
      const file = this.app?.vault?.getAbstractFileByPath?.(a.path);
      if (!(file instanceof TFile)) continue;
      await this.app.fileManager.trashFile(file);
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
        const irbDirect = await this.loadDirectIrbStoreFailClosed();
        const irbOn = Boolean(irbDirect && irbDirect.active && irbDirect.store);
        const syncScrub = irbOn
          ? (txt) => IrbShieldCore.scrubTextWithShield(String(txt == null ? "" : txt), irbDirect.store, { force: true }).text
          : null;
        const scrubObj = (v) => {
          if (!syncScrub) return v;
          if (typeof v === "string") return syncScrub(v);
          if (Array.isArray(v)) return v.map(scrubObj);
          if (v && typeof v === "object" && !(v instanceof Uint8Array)) {
            const o = {};
            for (const [k, val] of Object.entries(v)) o[k] = scrubObj(val);
            return o;
          }
          return v;
        };
        const pdfRes = CommandCenterCore.renderAnalyticsChartPDF(cid, irbOn ? scrubObj(stats) : stats, {
          taxonomy: irbOn ? scrubObj(tax) : tax,
          theme,
          scopeName: irbOn ? syncScrub(safeScope) : safeScope,
          dateISO,
          bucket,
          irrResult: irbOn ? scrubObj(irrResult) : irrResult,
          constellation: irbOn ? scrubObj(constellation) : constellation,
          irbScrubber: syncScrub,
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

    const runs = CommandCenterCore.groupAssetsByStudyRun(Array.isArray(assets) ? assets : []).filter(
      (r) =>
        r.scopeName &&
        !/\.(?:excalidraw|qdc|qdpx|zip)$/i.test(r.scopeName) &&
        (r.assets || []).some((a) => a && (a.category === "triage_report" || a.category === "notebooklm" || a.ext === ".md"))
    );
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

  async hydrateItemsForFullTextNotebookLM(items = []) {
    const out = [];
    for (const raw of Array.isArray(items) ? items : []) {
      if (!raw || typeof raw !== "object") continue;
      const cloned = Object.assign({}, raw);
      if (!cloned.fullText && !Array.isArray(cloned.pages) && cloned.path && this.app?.vault) {
        try {
          const af = this.app.vault.getAbstractFileByPath(cloned.path);
          if (af instanceof TFile) {
            const ext = String(af.extension || "").toLowerCase();
            if (ext === "pdf") {
              const buf = await this.app.vault.readBinary(af);
              const pages = await this.extractPagesFromBuffer(buf);
              cloned.pages = pages.map((p) => ({
                pageIndex: p.pageIndex,
                label: p.label,
                text: TriageCore.pageDisplayText ? TriageCore.pageDisplayText(p) : "",
              }));
            } else if (ext === "md") {
              cloned.fullText = await this.app.vault.read(af);
            }
          }
        } catch (_) {}
      }
      out.push(cloned);
    }
    return out;
  }

  async saveNotebookLMPacketToVault(compiled) {
    await this.scrubCompiledNotebookLMPacketForIrb(compiled);
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    if (compiled && Array.isArray(compiled.bundles) && compiled.bundles.length > 1) {
      const files = [];
      for (const b of compiled.bundles) {
        const stem = String(b.fileName || `NotebookLM_Bundle_${b.index}`).replace(/\.md$/i, "");
        files.push(await this.writeVaultMarkdownFile(folder, stem, b.markdown, { openAfter: false }));
      }
      return { path: files[0].path, files, bundleCount: files.length };
    }
    const stem = String(compiled.fileName || "NotebookLM_Packet").replace(/\.md$/i, "");
    const f = await this.writeVaultMarkdownFile(folder, stem, compiled.markdown, { openAfter: false });
    return Object.assign(f, { files: [f], bundleCount: 1 });
  }

  async saveNotebookLMPromptToVault(promptText, { templateId = "audio_debate", templateLabel = "Prompt", scopeName = "Study Corpus" } = {}) {
    const scPrompt = await this.scrubTextForIrbIfExternal(String(promptText || ""), "notebooklm");
    const safePromptText = scPrompt && typeof scPrompt.text === "string" ? scPrompt.text : String(promptText || "");
    const scScope = await this.scrubTextForIrbIfExternal(String(scopeName || "Study Corpus"), "notebooklm");
    const safeScope = scScope && typeof scScope.text === "string" ? scScope.text : String(scopeName || "Study Corpus");
    const dateISO = new Date().toISOString().slice(0, 10);
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const md = [
      "---",
      'source_tool: "notebooklm"',
      `template_id: "${String(templateId).replace(/"/g, '\\"')}"`,
      `scope: "${safeScope.replace(/"/g, '\\"')}"`,
      `created: "${dateISO}"`,
      "tags:",
      "  - notebooklm-prompt",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📓 ${templateLabel} — ${safeScope}`,
      "",
      "```text",
      safePromptText.trim(),
      "```",
      "",
    ].join("\n");
    return this.writeVaultMarkdownFile(folder, `NotebookLM Prompt ${templateId} — ${safeScope} (${dateISO})`, md, {
      openAfter: false,
    });
  }

  async saveAllNotebookLMPromptsToVault(prompts = [], { scopeName = "Study Corpus" } = {}) {
    const scScope = await this.scrubTextForIrbIfExternal(String(scopeName || "Study Corpus"), "notebooklm");
    const safeScope = scScope && typeof scScope.text === "string" ? scScope.text : String(scopeName || "Study Corpus");
    const dateISO = new Date().toISOString().slice(0, 10);
    const folder = this.settings.triageReportsFolder || "_Triage_Reports";
    const valid = (Array.isArray(prompts) ? prompts : []).filter((p) => p && p.text);
    const sections = [];
    for (let idx = 0; idx < valid.length; idx++) {
      const p = valid[idx];
      const scP = await this.scrubTextForIrbIfExternal(String(p.text || ""), "notebooklm");
      const safeTxt = scP && typeof scP.text === "string" ? scP.text : String(p.text || "");
      sections.push(
        [
          `## ${idx + 1}. ${p.label || p.id}`,
          p.description ? `> ${p.description}` : "",
          "",
          "```text",
          safeTxt.trim(),
          "```",
          "",
        ]
          .filter((ln, i, arr) => !(ln === "" && arr[i - 1] === ""))
          .join("\n")
      );
    }
    const md = [
      "---",
      'source_tool: "notebooklm"',
      'template_id: "all_8_prompts"',
      `scope: "${safeScope.replace(/"/g, '\\"')}"`,
      `prompt_count: ${valid.length}`,
      `created: "${dateISO}"`,
      "tags:",
      "  - notebooklm-prompt",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📚 NotebookLM All ${valid.length} Grounded Prompts — ${safeScope}`,
      "",
      `Generated ${dateISO} by Aporia Atelier Command Center. Copy any prompt block below directly into NotebookLM.`,
      "",
      ...sections,
    ].join("\n");
    return this.writeVaultMarkdownFile(folder, `NotebookLM All ${valid.length} Prompts — ${safeScope} (${dateISO})`, md, {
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
    const reg = typeof window !== "undefined" ? window.__researcherSuiteRegistry : null;
    const regProv = reg && typeof reg.getPlugin === "function" ? reg.getPlugin("citation-provenance") : null;
    if (regProv && typeof regProv.auditFile === "function") {
      await regProv.auditFile(file);
      return true;
    }
    if (regProv && typeof regProv.auditActiveDraft === "function") {
      await regProv.auditActiveDraft(file);
      return true;
    }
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
    new Notice("Opened synthesis note. Enable Citation Provenance in Community Plugins for 1-click automated quote auditing.");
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
        Boolean(
          this._fmRead(fm, "readingTier") ||
            this._fmRead(fm, "verifiedCount") !== undefined ||
            fm["source-pdf"] ||
            this._fmRead(fm, "citekey") ||
            this._fmRead(fm, "zoteroKey") ||
            fm["zotero-group-id"]
        ) || /AI Taxonomy Summary$/i.test(f.basename || "");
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
        !content.includes("ZOTERO_DESK_SYNC_") &&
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
      const fmZotUrl = String(fm["zotero-url"] || fm["zotero-uri"] || fm.zotero_uri || fm.zoteroUrl || "").trim();
      const fmGrpM = /\/groups\/(\d+)\b/i.exec(fmZotUrl);
      const explicitGrpField = String(fm["zotero-group-id"] || fm.zotero_group_id || fm.group_id || fm.groupID || "").trim();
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

    // Gather Live 2-Way Sync & Local Bridge telemetry from Zotero Desk (if installed)
    let liveSyncStatus = null;
    try {
      const zsync = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"];
      if (zsync && typeof zsync.getHealth === "function") {
        const h = zsync.getHealth();
        liveSyncStatus = {
          platform: "obsidian",
          localPort: Number(h.localPort || zsync.settings?.localPort) || 23119,
          useLocalApi: h.useLocalApi !== undefined ? Boolean(h.useLocalApi) : zsync.settings?.useLocalApi !== false,
          zoteroLocalOnline: Boolean(h.zoteroLocalOnline),
          writeBridgeOnline:
            h.zoteroWriteBridgeOnline !== undefined ? Boolean(h.zoteroWriteBridgeOnline) : Boolean(zsync.zoteroWriteBridgeOnline),
          enableWriteBack:
            h.enableWriteBackRequests !== undefined
              ? Boolean(h.enableWriteBackRequests)
              : zsync.settings?.enableWriteBackRequests !== false,
          backgroundAutoSync:
            h.backgroundAutoSync !== undefined ? Boolean(h.backgroundAutoSync) : zsync.settings?.backgroundAutoSync !== false,
          hasWebApiFallback: Boolean(h.hasWebApiFallback),
          pendingCount: Number(h.pendingLocalEdits) || 0,
          lastSyncIso: h.lastSyncIso || null,
        };
      }
    } catch (_) {}

    return CommandCenterCore.runSuiteDiagnosticAudit({
      notes: scannedNotes,
      assets: enrichedAssets,
      canonicalSlots: this.resolveActiveTaxonomy().slots,
      peerPalettes: this.getSuitePalettePeers(),
      currentObjectives: this.settings.researchProfiles || [],
      driftedObjectives,
      registryPlugins: this.getDetectedSuitePlugins(),
      liveSyncStatus,
      scanMeta: {
        filesCheckedCount,
        scannedNotesCount: scannedNotes.length,
        totalNotesCount: totalEligibleNotes,
        truncated,
      },
    });
  }

  getZoteroLocalPort() {
    try {
      const zsync = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"];
      const p = Number(zsync?.settings?.localPort);
      if (Number.isFinite(p) && p >= 1024 && p <= 65535) return Math.floor(p);
    } catch (_) {}
    return 23119;
  }

  async flushZoteroDeskLiveSyncQueue() {
    const zsync = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"];
    if (!zsync) throw new Error("Zotero Desk plugin is not enabled in this vault.");
    if (typeof zsync.syncNow === "function") {
      await zsync.syncNow({ interactive: true });
    }
    let flushRes = { pushed: 0, remaining: typeof zsync.getPendingLocalEditCount === "function" ? zsync.getPendingLocalEditCount() : 0 };
    if (typeof zsync.flushPendingLocalEdits === "function" && flushRes.remaining > 0) {
      flushRes = (await zsync.flushPendingLocalEdits({ interactive: true })) || flushRes;
    }
    return flushRes;
  }

  openZoteroDeskSyncSettings(anchorEl = null) {
    const zsync = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"];
    if (zsync && typeof zsync.openSyncSettingsModal === "function") {
      zsync.openSyncSettingsModal(anchorEl);
      return true;
    }
    this.openPluginSettingsTab("taxonomy-zotero-sync");
    return false;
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
      let fileChanged = false;
      let fileFixedCount = 0;
      await this.app.vault.process(file, (cur) => {
        const repaired = CommandCenterCore.repairBrokenZoteroUrisInText(cur, {
          isGroup: Boolean(issue.isGroup),
          groupId: String(issue.groupId || ""),
        });
        if (repaired.changed) {
          fileChanged = true;
          fileFixedCount = repaired.fixedCount;
          return repaired.text;
        }
        return cur;
      });
      if (fileChanged) {
        fixedFiles++;
        fixedLinks += fileFixedCount;
      }
    }
    return { fixedFiles, fixedLinks };
  }

  async pingZoteroLocalApi() {
    const headers = this.getZoteroLocalApiHeaders();
    const port = this.getZoteroLocalPort();
    try {
      const res = await httpObsidian({
        url: `http://localhost:${port}/api/users/0/items/top?limit=1`,
        method: "GET",
        headers,
      });
      if (res.status >= 200 && res.status < 300) {
        let suitePlugins = [];
        let suiteHttpError = "";
        try {
          const suiteRes = await httpObsidian({
            url: `http://localhost:${port}/aporia-atelier/suite?limit=0&include_segments=0`,
            method: "GET",
            headers,
          });
          if (suiteRes.status >= 200 && suiteRes.status < 300 && suiteRes.json && Array.isArray(suiteRes.json.plugins)) {
            suitePlugins = suiteRes.json.plugins;
          } else if (suiteRes.status >= 400 && suiteRes.status !== 404) {
            const detail = suiteRes.json && (suiteRes.json.error || suiteRes.json.message)
              ? `: ${String(suiteRes.json.error || suiteRes.json.message).slice(0, 96)}`
              : "";
            suiteHttpError = `/aporia-atelier/suite HTTP ${suiteRes.status}${detail}`;
          }
        } catch (suiteErr) {
          const errMsg = String((suiteErr && suiteErr.message) || suiteErr || "");
          const statusMatch = /\bstatus\s+(\d{3})\b/i.exec(errMsg);
          if (statusMatch && Number(statusMatch[1]) >= 400 && Number(statusMatch[1]) !== 404) {
            suiteHttpError = `/aporia-atelier/suite HTTP ${statusMatch[1]}`;
          }
        }
        return {
          status: "online",
          label: `✓ Online (Zotero Local API Ready :${port})`,
          itemCount: Array.isArray(res.json) ? res.json.length : 0,
          suitePlugins,
          suiteHttpError,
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
        label: `○ Offline — Start Zotero Desktop (port ${port})`,
        itemCount: 0,
      };
    }
  }

  async probeZoteroConnectorPing() {
    const port = this.getZoteroLocalPort();
    const probes = [
      `http://localhost:${port}/connector/ping`,
      `http://localhost:${port}/better-bibtex/cayw?probe=true`,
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
      name: "Taxonomy Triage",
      version: this.manifest?.version || "1.33.6",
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
    const zdPlugin = plugins["taxonomy-zotero-sync"] || null;
    const bridgePlugin =
      plugins["zotlit-zotflow-bridge"] ||
      plugins["obsidian-zotlit-zotflow-bridge"] ||
      plugins["zotflow"] ||
      null;
    const ntPlugin = plugins["taxonomy-notetaker"] || null;
    const qsPlugin = plugins["qualitative-studio"] || null;
    const conPlugin = plugins["taxonomy-constellation"] || null;
    const aoPlugin = plugins["atelier-organon"] || null;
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

    const openExternal = (url) => {
      if (typeof window !== "undefined" && typeof window.open === "function") {
        window.open(url, "_blank", "noopener");
      }
    };
    const makeInstallActions = (name, bratSlug) => [
      {
        label: "📋 Copy BRAT Slug",
        tooltip: `Copy "${bratSlug}" for Obsidian BRAT → Add Beta Plugin`,
        run: async (sourceEl) => {
          const ok = await copyTextInHost(sourceEl || null, bratSlug);
          new Notice(ok ? `Copied BRAT slug: ${bratSlug}` : `BRAT slug: ${bratSlug}`);
        },
      },
      {
        label: "↗ GitHub Release",
        tooltip: `Open ${name} GitHub Releases`,
        run: () => openExternal(`https://github.com/${bratSlug}/releases/latest`),
      },
    ];

    const rows = [
      {
        id: "taxonomy-zotero-sync",
        name: "Zotero Desk",
        layer: 0,
        installed: Boolean(zdPlugin),
        version: zdPlugin?.manifest?.version || "",
        registered: regMap.has("taxonomy-zotero-sync"),
        bratSlug: "Asstrole/obsidian-taxonomy-zotero-sync",
        description: "Zotero 7–11 Local API sync, in-tab PDF reader, Dual-PDF Split & Hygiene Sentinel",
        actions: zdPlugin
          ? [
              {
                label: "📚 Open Desk",
                tooltip: "Open Zotero Desk 3-pane library & sync workspace",
                run: () => {
                  if (typeof zdPlugin.openCommandCenter === "function") zdPlugin.openCommandCenter("sync");
                  else this.app?.commands?.executeCommandById?.("taxonomy-zotero-sync:open-command-center");
                },
              },
              {
                label: "⇄ Sync Settings",
                tooltip: "Open branded Zotero 2-Way Sync & Auto-Sync Control dialog (auto-sync, write-back & Literature Note opt-out)",
                run: (sourceEl) => {
                  if (typeof zdPlugin.openSyncSettingsModal === "function") zdPlugin.openSyncSettingsModal(sourceEl || this.getActiveHostDoc());
                  else this.app?.commands?.executeCommandById?.("taxonomy-zotero-sync:open-sync-settings");
                },
              },
              { label: "⚙️ Settings", run: () => this.openPluginSettingsTab("taxonomy-zotero-sync") },
            ]
          : makeInstallActions("Zotero Desk", "Asstrole/obsidian-taxonomy-zotero-sync"),
      },
      ...(bridgePlugin
        ? [
            {
              id: "zotlit-zotflow-bridge",
              name: "ZotLit + ZotFlow Bridge (Legacy)",
              layer: 0.05,
              layerLabel: "Layer 0",
              installed: true,
              version: bridgePlugin?.manifest?.version || "",
              registered: regMap.has("zotlit-zotflow-bridge"),
              description: "Legacy Zotero deep-link bridge (optional; superseded by Zotero Desk)",
              actions: [{ label: "⚙️ Settings", run: () => this.openPluginSettingsTab(bridgePlugin.manifest?.id) }],
            },
          ]
        : []),
      {
        id: "library-sentinel",
        name: "Library Sentinel (Hygiene)",
        layer: 0.1,
        layerLabel: "Layer 0",
        installed: Boolean(zdPlugin),
        version: zdPlugin?.manifest?.version || "",
        registered: Boolean(zdPlugin && regMap.has("taxonomy-zotero-sync")),
        bratSlug: "Asstrole/obsidian-taxonomy-zotero-sync",
        description: "Built into Zotero Desk: APA 7 title linter, Preprint Upgrader, Tag Collision Merger, PDF Filename Linter, Living Frontier & Citation Chaser",
        actions: zdPlugin
          ? [
              {
                label: "🛡️ Sidebar",
                tooltip: "Open Library Sentinel in the right sidebar (tracks active note & Zotero item)",
                run: () => {
                  if (typeof zdPlugin.openSentinelSidebar === "function") zdPlugin.openSentinelSidebar();
                  else this.app?.commands?.executeCommandById?.("taxonomy-zotero-sync:open-sentinel-sidebar");
                },
              },
              {
                label: "↗ Hygiene",
                tooltip: "Open Zotero Desk directly on the Hygiene Sentinel workspace",
                run: () => {
                  if (typeof zdPlugin.openCommandCenter === "function") zdPlugin.openCommandCenter("hygiene");
                  else this.app?.commands?.executeCommandById?.("taxonomy-zotero-sync:open-hygiene-sentinel");
                },
              },
            ]
          : makeInstallActions("Zotero Desk (includes Library Sentinel)", "Asstrole/obsidian-taxonomy-zotero-sync"),
      },
      {
        id: "taxonomy-notetaker",
        name: "Taxonomy Note-Taker",
        layer: 1,
        installed: Boolean(ntPlugin),
        version: ntPlugin?.manifest?.version || "",
        registered: regMap.has("taxonomy-notetaker"),
        bratSlug: "Asstrole/obsidian-taxonomy-notetaker",
        description: "Alt+1..9 live semantic coding palette, #subcode chips, Summary Cards & ✨ Zing selection bar",
        actions: ntPlugin
          ? [{ label: "⚙️ Settings", run: () => this.openPluginSettingsTab("taxonomy-notetaker") }]
          : makeInstallActions("Taxonomy Note-Taker", "Asstrole/obsidian-taxonomy-notetaker"),
      },
      {
        id: "qualitative-studio",
        name: "Qualitative Studio",
        layer: 1.5,
        layerLabel: "Layer 1.5",
        installed: Boolean(qsPlugin),
        version: qsPlugin?.manifest?.version || "",
        registered: regMap.has("qualitative-studio"),
        bratSlug: "Asstrole/obsidian-qualitative-studio",
        description: "Markdown CAQDAS: hierarchical codebook, audio/video transcript waveforms, saturation curve & REFI-QDA .qdpx",
        actions: qsPlugin
          ? [
              {
                label: "🏷️ Open Studio",
                run: () => {
                  if (typeof qsPlugin.activateView === "function") qsPlugin.activateView();
                  else this.app?.commands?.executeCommandById?.("qualitative-studio:open-qualitative-studio");
                },
              },
              { label: "⚙️ Settings", run: () => this.openPluginSettingsTab("qualitative-studio") },
            ]
          : makeInstallActions("Qualitative Studio", "Asstrole/obsidian-qualitative-studio"),
      },
      {
        id: "taxonomy-pdf-triage",
        name: "Taxonomy Triage",
        layer: 2,
        installed: true,
        version: this.manifest?.version || "1.33.6",
        registered: regMap.has("taxonomy-pdf-triage"),
        bratSlug: "Asstrole/obsidian-taxonomy-triage",
        description: "Verbatim PDF & Markdown triage, Visual Books, Literature Matrix & REFI-QDA bridge",
        actions: [
          {
            label: "▶ Open Batch Queue",
            tooltip: "Open Batch Triage Queue for all vault PDFs",
            run: (sourceEl) => {
              const pdfs = this.collectAllVaultPdfs();
              this.openBatchTriageModal(pdfs, `🧠 Batch Analyze Vault PDFs (${pdfs.length} PDF${pdfs.length === 1 ? "" : "s"})`, {
                sourceEl: sourceEl || this.getActiveHostDoc(),
              });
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
        bratSlug: "Asstrole/obsidian-taxonomy-constellation",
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
          : makeInstallActions("Taxonomy Constellation", "Asstrole/obsidian-taxonomy-constellation"),
      },
      {
        id: "evidence-loom",
        name: "Evidence Loom",
        layer: 3.5,
        installed: Boolean(plugins["evidence-loom"]),
        version: plugins["evidence-loom"]?.manifest?.version || "",
        registered: regMap.has("evidence-loom"),
        bratSlug: "Asstrole/obsidian-evidence-loom",
        description: "Manuscript outline loom, epistemic meters & gated .docx/.tex/.qmd/.typ/.md compiler",
        actions: plugins["evidence-loom"]
          ? [
              {
                label: "🧵 Open Evidence Loom",
                run: () => this.openEvidenceLoomWorkspace(),
              },
              {
                label: "⚙️ Settings",
                run: () => this.openPluginSettingsTab("evidence-loom"),
              },
            ]
          : makeInstallActions("Evidence Loom", "Asstrole/obsidian-evidence-loom"),
      },
      {
        id: "citation-provenance",
        name: "Citation Provenance",
        layer: 4,
        installed: Boolean(citPlugin),
        version: citPlugin?.manifest?.version || "",
        registered: regMap.has("citation-provenance"),
        bratSlug: "Asstrole/obsidian-citation-provenance",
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
              {
                label: "⚙️ Settings",
                run: () => this.openPluginSettingsTab("citation-provenance"),
              },
            ]
          : makeInstallActions("Citation Provenance", "Asstrole/obsidian-citation-provenance"),
      },
      {
        id: "atelier-organon",
        name: "Atelier Organon",
        layer: 5,
        layerLabel: "Layer 5 · AI",
        installed: Boolean(aoPlugin),
        version: aoPlugin?.manifest?.version || "",
        registered: regMap.has("atelier-organon"),
        bratSlug: "Asstrole/obsidian-atelier-organon",
        description: "Multi-model scholarly AI workbench, Visual Blueprint Studio, Auto/2-Phase routing & diff-before-apply guards",
        actions: aoPlugin
          ? [
              {
                label: "🧭 Open Workbench",
                run: () => {
                  if (typeof aoPlugin.activateView === "function") aoPlugin.activateView();
                  else this.app?.commands?.executeCommandById?.("atelier-organon:open-workbench");
                },
              },
              { label: "⚙️ Settings", run: () => this.openPluginSettingsTab("atelier-organon") },
            ]
          : makeInstallActions("Atelier Organon", "Asstrole/obsidian-atelier-organon"),
      },
      {
        id: "vault-fleet-sync",
        name: "Vault Fleet Sync",
        layer: 6,
        layerLabel: "Multi-Vault",
        installed: Boolean(fleetPlugin),
        version: fleetPlugin?.manifest?.version || "",
        registered: regMap.has("vault-fleet-sync"),
        bratSlug: "Asstrole/obsidian-vault-fleet-sync",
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
          : makeInstallActions("Vault Fleet Sync", "Asstrole/obsidian-vault-fleet-sync"),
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

  getZoteroCompanionSuitePlugins(liveSuitePlugins = []) {
    const liveMap = new Map();
    for (const p of Array.isArray(liveSuitePlugins) ? liveSuitePlugins : []) {
      if (p && p.id) liveMap.set(String(p.id), p);
    }
    const openUrl = (url) => {
      if (typeof window !== "undefined" && typeof window.open === "function") {
        window.open(url, "_blank", "noopener");
      }
    };
    const specs = [
      {
        id: "zotero-library-sentinel",
        name: "Zotero Library Sentinel",
        layer: 0,
        layerLabel: "Zotero · Layer 0",
        description: "APA 7 title-casing linter, preprint→published upgrader, Living Frontier, In-Reader Citation Chaser, Tag Collision Merger & PDF Filename Linter",
        repo: "https://github.com/Asstrole/zotero-library-sentinel",
      },
      {
        id: "zotero-taxonomy-notetaker",
        name: "Zotero Taxonomy Note-Taker",
        layerLabel: "Zotero · Layer 1",
        description: "Alt+1..9 PDF & note coding, Nested Tag Tree, CIE76 E-Ink normalizer, Template Sync Zones & Reflow/TTS drawer",
        repo: "https://github.com/Asstrole/zotero-taxonomy-notetaker",
      },
      {
        id: "zotero-qualitative-studio",
        name: "Zotero Qualitative Studio",
        layerLabel: "Zotero · Layer 1.5",
        description: "6-tab Zotero CAQDAS studio: hierarchical codebooks, waveform media transcripts, saturation matrices, triangulation, IRB Shield & REFI-QDA (.qdpx/.qdc)",
        repo: "https://github.com/Asstrole/zotero-qualitative-studio",
      },
      {
        id: "zotero-taxonomy-triage",
        name: "Zotero Taxonomy Triage",
        layerLabel: "Zotero · Layer 2",
        description: "Verbatim PDF/EPUB/HTML/transcript triage, FSRS .apkg decks, Research Radar, cascading Aporia menu & loopback bridge",
        repo: "https://github.com/Asstrole/zotero-taxonomy-triage",
      },
      {
        id: "zotero-taxonomy-constellation",
        name: "Zotero Taxonomy Constellation",
        layerLabel: "Zotero · Layer 3",
        description: "Cross-corpus synthesis canvas, Swanson bridges, Dual-Paper Dialectical Pairs, Toulmin stances & panoramic murals",
        repo: "https://github.com/Asstrole/zotero-taxonomy-constellation",
      },
      {
        id: "zotero-evidence-loom",
        name: "Zotero Evidence Loom",
        layerLabel: "Zotero · Layer 3.5",
        description: "Zero-CLI Zotero manuscript outliner, live N_eff readiness gauge, R&R Point-by-Point Rebuttal Studio & pure-JS .docx/.tex/.qmd/.typ/.bib/.md compiler",
        repo: "https://github.com/Asstrole/zotero-evidence-loom",
      },
      {
        id: "zotero-citation-provenance",
        name: "Zotero Citation Provenance",
        layerLabel: "Zotero · Layer 4",
        description: "Offline verbatim quote & .docx/.odt CSL_CITATION auditing, Item-Pane Provenance Shield & Retraction Watch checks",
        repo: "https://github.com/Asstrole/zotero-citation-provenance",
      },
      {
        id: "zotero-atelier-organon",
        name: "Zotero Atelier Organon",
        layerLabel: "Zotero · Layer 5",
        description: "Multi-model Zotero AI Workbench & Visual Blueprint Studio grounded in selected PDFs, annotations & child notes",
        repo: "https://github.com/Asstrole/zotero-atelier-organon",
      },
      {
        id: "aporia-atelier-mcp",
        name: "Aporia Atelier MCP Server",
        layerLabel: "MCP · Stdio/HTTP",
        description: "Local stdlib-only MCP server (33 tools · 6 resources · 6 prompts) connecting Claude, Antigravity, Cursor, VS Code & Ollama to Zotero + Obsidian",
        repo: "https://github.com/Asstrole/aporia-atelier-mcp",
        isMcp: true,
      },
    ];
    return specs.map((s) => {
      const live = liveMap.get(s.id) || null;
      return {
        id: s.id,
        name: s.name,
        layerLabel: s.layerLabel,
        installed: Boolean(live),
        version: live && live.version ? String(live.version) : "",
        statusLabel: live
          ? `✓ v${live.version || "active"} (Live)`
          : s.isMcp
          ? "○ Local MCP Server"
          : "○ Zotero Companion",
        description: s.description,
        actions: [
          ...(!s.isMcp
            ? [
                {
                  label: "⬇ .xpi Release",
                  tooltip: `Download the latest ${s.name} .xpi release on GitHub`,
                  run: () => openUrl(`${s.repo}/releases/latest`),
                },
              ]
            : []),
          {
            label: "↗ GitHub",
            tooltip: `Open ${s.name} repository on GitHub`,
            run: () => openUrl(s.repo),
          },
        ],
      };
    });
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
      chronicleFiles = [],
      qualitativeCodebook = null,
      structuredLayout = false,
      expectedFileCount = 0,
    } = {}
  ) {
    const baseFolder = normalizePath(String(this.settings.objectivesFolder || "_Research_Objectives").trim());
    const shareFolder = normalizePath(`${baseFolder}/Share_Kits`);
    await this.ensureFolder(shareFolder);
    const rawVaultName = this.app?.vault?.getName?.() || "";
    const dateISO = new Date().toISOString().slice(0, 10);

    // Fail-closed IRB Shield pre-flight (B2-W2-FA-06 + B3-W2-FA-11 + B6-S1-F01..F03)
    const irbState = await this.loadDirectIrbStoreFailClosed();
    const irbActive = Boolean(irbState && irbState.active);
    const scrubShareStr = async (v) => {
      const s = String(v == null ? "" : v);
      if (!s) return s;
      return (await this.scrubTextForIrbIfExternal(s, "share-kit")).text;
    };
    const syncIrbScrubber =
      irbActive && irbState.store && IrbShieldCore && typeof IrbShieldCore.scrubTextWithShield === "function"
        ? (txt) => IrbShieldCore.scrubTextWithShield(String(txt == null ? "" : txt), irbState.store, { force: true }).text
        : null;
    const vaultName = irbActive && rawVaultName ? await scrubShareStr(rawVaultName) : rawVaultName;
    const scrubShareDeep = async (val) => {
      if (typeof val === "string") return scrubShareStr(val);
      if (Array.isArray(val)) {
        const out = [];
        for (const item of val) out.push(await scrubShareDeep(item));
        return out;
      }
      if (val && typeof val === "object" && !(val instanceof Uint8Array)) {
        const out = {};
        for (const [k, v] of Object.entries(val)) {
          out[k] = await scrubShareDeep(v);
        }
        return out;
      }
      return val;
    };

    const safePack = irbActive ? await scrubShareDeep(pack) : pack;
    const safeMethodsMd = irbActive && methodsMarkdown ? await scrubShareStr(methodsMarkdown) : methodsMarkdown;
    const safeExtraPacks = irbActive && Array.isArray(extraPacks) ? await scrubShareDeep(extraPacks) : extraPacks;
    const safeNlmPrompts = irbActive && Array.isArray(notebookLMPrompts) ? await scrubShareDeep(notebookLMPrompts) : notebookLMPrompts;
    const rawSafeAnalyticsFiles = irbActive && Array.isArray(analyticsFiles) ? await scrubShareDeep(analyticsFiles) : analyticsFiles;
    const safeAnalyticsFiles = [];
    for (const af of Array.isArray(rawSafeAnalyticsFiles) ? rawSafeAnalyticsFiles : []) {
      if (!af) continue;
      if (irbActive && af.posterSpec && typeof CommandCenterCore?.renderAnalyticsChartPDF === "function") {
        const regen = CommandCenterCore.renderAnalyticsChartPDF(
          af.posterSpec.chartId || "executive_one_pager",
          af.posterSpec.stats || null,
          Object.assign({}, af.posterSpec.opts || {}, { irbScrubber: syncIrbScrubber })
        );
        safeAnalyticsFiles.push(Object.assign({}, af, { bytes: regen && regen.bytes ? regen.bytes : af.bytes }));
      } else {
        safeAnalyticsFiles.push(af);
      }
    }
    const safeChronicleFiles = irbActive && Array.isArray(chronicleFiles) ? await scrubShareDeep(chronicleFiles) : chronicleFiles;
    const safeQualCodebook = irbActive && qualitativeCodebook ? await scrubShareDeep(qualitativeCodebook) : qualitativeCodebook;

    if (format === "zip") {
      const preparedAssets = [];
      const irbOmittedFiles = [];
      const omittedOtherFiles = [];
      const textExts = new Set([".md", ".excalidraw.md", ".txt", ".csv", ".tsv", ".html", ".htm", ".svg", ".json", ".qdc", ".base", ".tex", ".qmd", ".typ", ".bib", ".xml"]);
      for (const a of Array.isArray(selectedAssets) ? selectedAssets : []) {
        if (!a) continue;
        const candidateRef = a.path || a.fileName || a.title || a.id || "";
        if (typeof CommandCenterCore?.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(candidateRef)) continue;
        if (typeof AporiaPipelineGuideCore !== "undefined" && typeof AporiaPipelineGuideCore.isShareKitBlockedIrbPath === "function" && AporiaPipelineGuideCore.isShareKitBlockedIrbPath(candidateRef)) continue;

        // Branch 1: Virtual / Live-Harvested in-memory deliverable (B6-S1-F01)
        const virtualRec =
          (!a.path && (typeof a.content === "string" || typeof a.virtualTextContent === "string"))
            ? a
            : (!a.path && a.id && this._sharedCartVirtualAssets instanceof Map && this._sharedCartVirtualAssets.has(a.id))
            ? this._sharedCartVirtualAssets.get(a.id)
            : null;
        if (virtualRec && (typeof virtualRec.content === "string" || typeof virtualRec.virtualTextContent === "string")) {
          const rawVirtualText =
            typeof virtualRec.content === "string" ? virtualRec.content : String(virtualRec.virtualTextContent || "");
          const vExt = String(a.ext || virtualRec.ext || ".md");
          const rawVName = a.fileName || virtualRec.fileName || `${a.title || virtualRec.title || a.id || "deliverable"}${vExt.startsWith(".") ? vExt : "." + vExt}`;
          const textContent = irbActive ? await scrubShareStr(rawVirtualText) : rawVirtualText;
          const safeFileName = irbActive ? await scrubShareStr(rawVName) : rawVName;
          preparedAssets.push({ path: safeFileName, fileName: safeFileName, textContent });
          continue;
        }

        if (!a.path) {
          if (a.fileName || a.title || a.id) omittedOtherFiles.push(String(a.fileName || a.title || a.id));
          continue;
        }
        const tf = this.app.vault.getAbstractFileByPath(a.path);
        if (!(tf instanceof TFile)) {
          omittedOtherFiles.push(String(a.fileName || a.path));
          continue;
        }
        const extLow = String(a.ext || (a.path.toLowerCase().endsWith(".excalidraw.md") ? ".excalidraw.md" : `.${tf.extension || ""}`)).toLowerCase();
        try {
          if (textExts.has(extLow)) {
            const rawText = await this.app.vault.cachedRead(tf);
            const textContent = irbActive ? await scrubShareStr(rawText) : rawText;
            const safeFileName = irbActive ? await scrubShareStr(a.fileName || tf.name) : (a.fileName || tf.name);
            const safeAssetPath = irbActive ? await scrubShareStr(a.path) : a.path;
            preparedAssets.push({ path: safeAssetPath, fileName: safeFileName, textContent });
          } else if (irbActive) {
            const safeOmittedName = await scrubShareStr(a.fileName || tf.name || a.path);
            irbOmittedFiles.push(safeOmittedName);
          } else {
            const ab = await this.app.vault.readBinary(tf);
            preparedAssets.push({ path: a.path, fileName: a.fileName || tf.name, bytes: new Uint8Array(ab) });
          }
        } catch (assetErr) {
          if (assetErr && assetErr.isIrbShieldBlock) throw assetErr;
          omittedOtherFiles.push(String(a.fileName || a.path));
        }
      }
      const omittedBinaryCount = irbOmittedFiles.length;
      if (omittedBinaryCount > 0) {
        new Notice(
          `IRB Shield omitted ${omittedBinaryCount} binary attachment(s) from the Share Kit .zip to prevent unredacted egress (recorded in 00_Contents.md).`,
          6500
        );
      }

      const bundle = CommandCenterCore.buildColleagueShareBundle(safePack, {
        triageCore: TriageCore,
        dateISO,
        includeQdc,
        includeHtml,
        includeJson,
        includeObjectives,
        includeMethodsBoilerplate,
        methodsMarkdown: safeMethodsMd,
        extraPacks: safeExtraPacks,
        notebookLMPrompts: safeNlmPrompts,
        extraAssets: preparedAssets,
        analyticsFiles: safeAnalyticsFiles,
        chronicleFiles: safeChronicleFiles,
        qualitativeCodebook: safeQualCodebook,
        structuredLayout,
        vaultName,
        irbScrubber: syncIrbScrubber,
        irbOmittedFiles,
        omittedFiles: omittedOtherFiles,
      });
      if (omittedBinaryCount > 0) {
        bundle.irbOmittedBinaries = omittedBinaryCount;
        bundle.irbOmittedFiles = irbOmittedFiles.slice();
      }
      const expectedAfterKnownOmissions =
        expectedFileCount > 0 ? Math.max(0, expectedFileCount - omittedBinaryCount - omittedOtherFiles.length) : 0;
      if (expectedAfterKnownOmissions > 0 && bundle.files.length !== expectedAfterKnownOmissions) {
        bundle.countMismatch = { expected: expectedAfterKnownOmissions, actual: bundle.files.length };
        new Notice(
          `⚠️ Share Kit packaged ${bundle.files.length} of ${expectedAfterKnownOmissions} expected file(s) — check 00_Contents.md manifest.`,
          6500
        );
      }
      const safeZipName = irbActive ? await scrubShareStr(bundle.fileName) : bundle.fileName;
      const fullPath = normalizePath(`${shareFolder}/${safeZipName}`);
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

    const { scrubbed } = CommandCenterCore.scrubForColleagueShare(safePack, { vaultName });
    const stem = TriageCore.sanitizeFileName((irbActive ? await scrubShareStr(scrubbed.name) : scrubbed.name) || "Methodology_Pack");
    if (format === "qdc") {
      const rawQdc = TriageCore.buildRefiQdaCodebookXML(
        { slots: scrubbed.palette },
        {
          activeProfiles: scrubbed.objectives,
          origin: scrubbed.name || "Aporia Atelier Command Center",
          dateISO,
        }
      );
      const qdc = irbActive ? await scrubShareStr(rawQdc) : rawQdc;
      return await this.writeVaultTextFileWithExt(shareFolder, `${stem}_${dateISO}`, ".qdc", qdc);
    }
    if (format === "html") {
      const rawHtml = CommandCenterCore.renderColleagueHandoutHTML(scrubbed, { dateISO });
      const html = irbActive ? await scrubShareStr(rawHtml) : rawHtml;
      return await this.writeVaultTextFileWithExt(shareFolder, `${stem}_Handout_${dateISO}`, ".html", html);
    }
    const rawMd = CommandCenterCore.formatStudyPackMD(scrubbed, { triageCore: TriageCore, dateISO });
    const md = irbActive ? await scrubShareStr(rawMd) : rawMd;
    return await this.writeVaultMarkdownFile(shareFolder, `${stem}_Pack_${dateISO}`, md, { openAfter: true });
  }

  openProfileVaultSourcePicker(prof, onDone, opts = {}) {
    const mdFiles = this.app.vault
      .getMarkdownFiles()
      .filter((f) => !f.path.endsWith(".excalidraw.md"))
      .sort((a, b) => a.path.localeCompare(b.path));
    const existingIds = (prof.sources || []).filter((s) => s.path).map((s) => s.path);
    const vPicker = new MultiSelectContextSourceModal(this.app, {
      title: "📚 Attach Vault Note(s) as Framework Sources",
      objectiveName: prof.name || "Research Objective",
      placeholder: "Filter vault notes by title or folder…",
      existingIds,
      hostDoc: opts && opts.hostDoc ? opts.hostDoc : null,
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
    });
    openTptModalInHost(vPicker, (opts && (opts.sourceEl || opts.hostDoc)) || this.getActiveHostDoc());
  }

  openProfileZoteroSourcePicker(prof, onDone, opts = {}) {
    const existingIds = (prof.sources || []).map((s) => s.key || s.path).filter(Boolean);
    const zPicker = new MultiSelectContextSourceModal(this.app, {
      title: "🔎 Search & Attach Zotero Items",
      objectiveName: prof.name || "Research Objective",
      placeholder: "Type author, title, year, or keyword to query Zotero live…",
      emptyText: "No matching Zotero items or Zotero-linked literature notes found. Try a shorter surname or keyword.",
      existingIds,
      initialQuery: "",
      hostDoc: opts && opts.hostDoc ? opts.hostDoc : null,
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
    });
    openTptModalInHost(zPicker, opts && opts.sourceEl ? opts.sourceEl : null);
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
  pickIrrBundleFile(onParsed, sourceEl = null) {
    const files = this.app.vault.getFiles().filter((f) => /\.(json|qdpx|qde)$/i.test(f.path));
    const items = files.map((f) => ({ id: f.path, label: f.path, file: f }));
    openTptModalInHost(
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
      }),
      sourceEl || this.getActiveHostDoc()
    );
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

  openVaultFileForCommandCenterDiff(onChoose, sourceEl = null) {
    const allFiles = (this.app.vault.getFiles ? this.app.vault.getFiles() : []).filter((f) =>
      /\.(md|qdc|qdpx|json|zip)$/i.test(f.path) && !/\.excalidraw\.md$/i.test(f.path)
    );
    const items = allFiles.map((f) => ({ id: f.path, label: f.path, file: f }));
    openTptModalInHost(
      new SimpleItemPickerModal(
        this.app,
        items,
        "Pick a vault .md, .qdc, .qdpx, .json, or .zip pack to diff…",
        (chosen) => {
          if (chosen && chosen.file && typeof onChoose === "function") onChoose(chosen.file);
        }
      ),
      sourceEl || this.getActiveHostDoc()
    );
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
    const ledgerMap = this.getRunLedgerMap();
    const indexRuns = key && Array.isArray(ledgerMap[key]) ? ledgerMap[key] : [];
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
                ? synthesis.projectConnectionsList.map((blk) =>
                    Object.assign({}, blk, {
                      profileName: String(blk?.profileName || blk?.projectTitle || "").trim(),
                    })
                  )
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

    // Store in sidecar run-ledger-index.json (configurable cap, LRU by latest run timestamp)
    const ledgerMap = this.getRunLedgerMap();
    ledgerMap[pathKey] = nextRuns;
    await this.saveRunLedgerIndex();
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
          [this._fmKey("thesis", "thesis")]: target.thesis,
          [this._fmKey("readingTier", "reading_tier")]: target.readingTier || "",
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
    openTptModalInHost(new RunHistoryDiffModal(this.app, this, file, { onUpdated }), this.getActiveHostDoc());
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
    const raw = await this.callLlmSafely(cfg, prompt);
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
    const raw = await this.callLlmSafely(cfg, prompt);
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
    const raw = await this.callLlmSafely(cfg, prompt);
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
    const raw = await this.callLlmSafely(cfg, prompt);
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

    renderTptModalHeader(this, "Run History & Surgical Pass-2 Re-Synthesis", "Run History & Diff");
    const head = contentEl.createDiv({ cls: "tpt-cc-run-head" });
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
    stdBtn.setAttribute("aria-pressed", this.selectedTier === "bulk" ? "true" : "false");
    stdBtn.addEventListener("click", () => {
      this.selectedTier = "bulk";
      this.render();
    });
    const frBtn = tierPill.createEl("button", {
      type: "button",
      cls: `tpt-cc-tier-btn${this.selectedTier === "frontier" ? " is-active is-frontier" : ""}`,
      text: tierInfo.frontierConfigured ? `🧠 Frontier (${tierInfo.frontier.model})` : "🧠 Frontier (Fallback)",
    });
    frBtn.setAttribute("aria-pressed", this.selectedTier === "frontier" ? "true" : "false");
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
    mountTptAvionicsRocker(ctlRow, {
      label: "Also regenerate Visual Book",
      checked: this.regenVisuals,
      compact: true,
      onChange: (next) => {
        this.regenVisuals = next;
      },
    });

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
