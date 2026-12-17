/* Taxonomy PDF Triage — Live Right-Sidebar Research Radar (ItemView)
 * Ambient, zero-context-switch intelligence for the active Markdown note or PDF.
 * Pure Obsidian + Web DOM APIs (Desktop & Mobile; DOMParser SVG import, safe workspace APIs).
 */
"use strict";

function createResearchRadarViewClass({
  ItemView,
  Notice,
  TFile,
  TriageCore,
  CommandCenterCore,
  setCssVar,
  setObsTip,
  VIEW_TYPE_RESEARCH_RADAR,
}) {
  function mountSvgStringSafely(host, svgString) {
    if (!host || !svgString || typeof DOMParser !== "function") return null;
    try {
      const doc = new DOMParser().parseFromString(String(svgString), "image/svg+xml");
      const svgEl = doc && doc.documentElement;
      if (svgEl && svgEl.nodeName && svgEl.nodeName.toLowerCase() === "svg") {
        const ownerDoc = host.ownerDocument || document;
        const imported = ownerDoc.importNode(svgEl, true);
        host.appendChild(imported);
        return imported;
      }
    } catch (_) {}
    return null;
  }

  return class ResearchRadarView extends ItemView {
    constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
      this.activeFile = null;
      this.snapshot = null;
      this.selectedNeighborIndex = 0;
      this._debounceTimer = null;
      this._unsubCC = null;
      this._renderSeq = 0;
      this._egoStageEl = null;
      this._microCardHostEl = null;
    }

    getViewType() {
      return VIEW_TYPE_RESEARCH_RADAR;
    }

    getDisplayText() {
      return "Research Radar";
    }

    getIcon() {
      return "radar";
    }

    isLightTheme() {
      try {
        return Boolean(document?.body?.classList?.contains("theme-light"));
      } catch (_) {
        return false;
      }
    }

    async onOpen() {
      if (this.app?.workspace?.on) {
        this.registerEvent(
          this.app.workspace.on("active-leaf-change", () => {
            this.scheduleRefresh(false);
          })
        );
        this.registerEvent(
          this.app.workspace.on("css-change", () => {
            this.render();
          })
        );
      }
      if (this.app?.metadataCache?.on) {
        this.registerEvent(
          this.app.metadataCache.on("changed", (file) => {
            if (file && this.activeFile && file.path === this.activeFile.path) {
              this.scheduleRefresh(true);
            }
          })
        );
      }
      if (this.plugin && typeof this.plugin.onCommandCenterChange === "function") {
        this._unsubCC = this.plugin.onCommandCenterChange(() => {
          this.scheduleRefresh(true);
        });
      }
      // Warm corpus cache lazily in background if empty so standalone fallback neighbors appear quickly
      if (
        this.plugin &&
        (!Array.isArray(this.plugin._lastCorpusSaturationItems) || !this.plugin._lastCorpusSaturationItems.length) &&
        typeof this.plugin.scanVaultCorpusForSaturation === "function"
      ) {
        this.plugin
          .scanVaultCorpusForSaturation()
          .then(() => this.scheduleRefresh(true))
          .catch(() => {});
      }
      await this.refresh({ force: true });
    }

    async onClose() {
      if (this._debounceTimer) {
        clearTimeout(this._debounceTimer);
        this._debounceTimer = null;
      }
      if (typeof this._unsubCC === "function") {
        this._unsubCC();
        this._unsubCC = null;
      }
      this._egoStageEl = null;
      this._microCardHostEl = null;
    }

    setTargetFile(file) {
      if (file instanceof TFile) {
        this.activeFile = file;
        this.selectedNeighborIndex = 0;
        this.refresh({ force: true, explicitFile: file });
      }
    }

    scheduleRefresh(force = false) {
      if (this._debounceTimer) clearTimeout(this._debounceTimer);
      this._debounceTimer = setTimeout(() => {
        this._debounceTimer = null;
        this.refresh({ force });
      }, 180);
    }

    resolveTargetDocumentFile(explicitFile = null) {
      if (explicitFile instanceof TFile) return explicitFile;
      const candidate =
        typeof this.app?.workspace?.getActiveFile === "function"
          ? this.app.workspace.getActiveFile()
          : null;
      if (candidate instanceof TFile) {
        const ext = String(candidate.extension || "").toLowerCase();
        if ((ext === "md" && !/\.excalidraw\.md$/i.test(candidate.path)) || ext === "pdf") {
          return candidate;
        }
      }
      // Keep last valid document file when focus moves into the right-sidebar Radar itself
      if (this.activeFile instanceof TFile) {
        const stillThere = this.app?.vault?.getAbstractFileByPath?.(this.activeFile.path);
        if (stillThere instanceof TFile) return stillThere;
      }
      return null;
    }

    async refresh({ force = false, explicitFile = null } = {}) {
      const seq = ++this._renderSeq;
      const file = this.resolveTargetDocumentFile(explicitFile);
      const prevPath = this.activeFile ? this.activeFile.path : "";
      const nextPath = file ? file.path : "";
      if (!force && prevPath === nextPath && this.snapshot) {
        return;
      }
      if (prevPath !== nextPath) {
        this.selectedNeighborIndex = 0;
      }
      this.activeFile = file;

      if (!file) {
        this.snapshot = null;
        this.render();
        return;
      }

      try {
        const snap = await this.plugin.computeRadarSnapshotForFile(file, { force });
        if (seq !== this._renderSeq) return;
        this.snapshot = snap;
        if (this.selectedNeighborIndex >= (snap?.egoNeighbors?.length || 0)) {
          this.selectedNeighborIndex = 0;
        }
        this.render();
      } catch (e) {
        console.error("[Taxonomy PDF Triage · Research Radar]", e);
      }
    }

    render() {
      const { contentEl } = this;
      if (!contentEl) return;
      contentEl.empty();
      contentEl.addClass("tpt-radar-root");

      // Header strip
      const head = contentEl.createDiv({ cls: "tpt-radar-head" });
      const titleGrp = head.createDiv({ cls: "tpt-radar-head-title" });
      titleGrp.createSpan({ cls: "tpt-radar-title-txt", text: "📡 Research Radar" });
      const headActs = head.createDiv({ cls: "tpt-radar-head-acts" });
      const refBtn = headActs.createEl("button", { cls: "tpt-radar-icon-btn", text: "↻" });
      refBtn.type = "button";
      setObsTip(refBtn, "Refresh Research Radar for the active note");
      refBtn.addEventListener("click", () => this.refresh({ force: true }));

      const ccTopBtn = headActs.createEl("button", { cls: "tpt-radar-icon-btn", text: "🎛️" });
      ccTopBtn.type = "button";
      setObsTip(ccTopBtn, "Open Researcher Suite Command Center");
      ccTopBtn.addEventListener("click", () => this.plugin.activateCommandCenterView("objectives"));

      // Empty state: no Markdown or PDF active yet
      if (!this.activeFile || !this.snapshot) {
        const emptyCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        emptyCard.createDiv({ cls: "tpt-radar-doc-title", text: "Ambient Paper Intelligence" });
        emptyCard.createDiv({
          cls: "tpt-radar-muted",
          text: "Open any Markdown literature note or PDF in your vault to inspect its 9-color coding ribbon, armed Objective alignment, and live Ego-Constellation neighbors.",
        });
        const btnRow = emptyCard.createDiv({ cls: "tpt-radar-actions" });
        const openCcBtn = btnRow.createEl("button", { cls: "tpt-radar-btn is-primary", text: "🎛️ Open Command Center" });
        openCcBtn.type = "button";
        openCcBtn.addEventListener("click", () => this.plugin.activateCommandCenterView("objectives"));
        return;
      }

      const snap = this.snapshot;
      const activeFile = this.activeFile;
      const isPdf = String(activeFile.extension || "").toLowerCase() === "pdf";

      // Untriaged note / PDF calm state (zero clutter!)
      if (!snap.isTriaged) {
        const calmCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        const badgeRow = calmCard.createDiv({ cls: "tpt-radar-pills" });
        badgeRow.createSpan({ cls: "tpt-radar-badge", text: isPdf ? "📄 PDF" : "📝 Markdown" });
        badgeRow.createSpan({ cls: "tpt-radar-badge is-muted", text: "Untriaged" });
        if (snap.citekey) {
          badgeRow.createSpan({ cls: "tpt-radar-badge is-mono", text: `@${snap.citekey}` });
        }
        calmCard.createDiv({ cls: "tpt-radar-doc-title", text: snap.title || activeFile.basename });
        calmCard.createDiv({
          cls: "tpt-radar-muted",
          text: "No Taxonomy Triage passes detected on this file yet. Run a first pass to illuminate its 9-color coding ribbon, PRISMA tier, and cross-corpus neighbors.",
        });
        const actRow = calmCard.createDiv({ cls: "tpt-radar-actions" });
        const triageBtn = actRow.createEl("button", { cls: "tpt-radar-btn is-primary", text: "▶ Triage This Paper" });
        triageBtn.type = "button";
        triageBtn.addEventListener("click", () => {
          if (isPdf) {
            this.plugin.openBatchTriageModal([activeFile], `🧠 Triage PDF: ${activeFile.basename}`, {
              onSingleInteractivePreview: () => this.plugin.analyzeVaultPdf(activeFile),
            });
          } else {
            this.plugin.openBatchTriageModal([activeFile], `📝 Triage Note: ${activeFile.basename}`, {
              modeHint: "inline-only",
            });
          }
        });
        const ccBtn = actRow.createEl("button", { cls: "tpt-radar-btn", text: "🎛️ Open Command Center" });
        ccBtn.type = "button";
        ccBtn.addEventListener("click", () => this.plugin.activateCommandCenterView("objectives"));
        return;
      }

      // ── Triaged Document Card ─────────────────────────────────────────────
      const card = contentEl.createDiv({ cls: "tpt-radar-card" });
      card.createDiv({ cls: "tpt-radar-doc-title", text: snap.title || activeFile.basename });

      const metaRow = card.createDiv({ cls: "tpt-radar-pills" });
      if (snap.readingTier) {
        const tierCls =
          snap.tierKey === "tier1"
            ? "is-rose"
            : snap.tierKey === "tier2"
            ? "is-amber"
            : "is-emerald";
        metaRow.createSpan({ cls: `tpt-radar-badge ${tierCls}`, text: snap.readingTier });
      }
      if (snap.latestRunBadge || snap.runCount > 0) {
        const runBtn = metaRow.createEl("button", {
          cls: "tpt-radar-badge is-violet is-clickable",
          text: snap.latestRunBadge || `v${Math.max(1, snap.runCount)}`,
        });
        runBtn.type = "button";
        setObsTip(runBtn, "Open immutable Run History timeline, diff & Surgical Pass-2 Re-Synthesis");
        runBtn.addEventListener("click", () => {
          const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
          if (targetMd) this.plugin.openRunHistoryDiffModal(targetMd);
          else new Notice("Open the companion AI Taxonomy Summary note to inspect Run History.");
        });
      }
      metaRow.createSpan({
        cls: "tpt-radar-badge",
        text: `${snap.verifiedCount} quote${snap.verifiedCount === 1 ? "" : "s"}`,
      });

      // 9-Color Coding Ribbon
      if (snap.slotTotal > 0) {
        const ribbon = card.createDiv({ cls: "tpt-radar-ribbon" });
        for (const sb of snap.slotBreakdown) {
          if (!sb.count) continue;
          const seg = ribbon.createDiv({ cls: "tpt-radar-ribbon-seg" });
          setCssVar(seg, "--tpt-seg-color", sb.hex);
          setCssVar(seg, "--tpt-seg-pct", `${Math.max(3, sb.pct)}%`);
          setObsTip(seg, `Slot ${sb.num} · ${sb.name}: ${sb.count} (${sb.pct}%)`);
        }
      }

      // Clickable Objective Alignment Chips
      if (snap.objectiveAlignments.length > 0) {
        const objSec = card.createDiv({ cls: "tpt-radar-section" });
        objSec.createDiv({ cls: "tpt-radar-kicker", text: "Armed Objective Alignment" });
        const chipRow = objSec.createDiv({ cls: "tpt-radar-pills" });
        for (const oa of snap.objectiveAlignments.slice(0, 5)) {
          const chip = chipRow.createEl("button", { cls: "tpt-radar-obj-chip" });
          chip.type = "button";
          const dot = chip.createSpan({ cls: "tpt-radar-dot", text: "●" });
          setCssVar(dot, "--tpt-dot-color", oa.color || "#FFD400");
          chip.createSpan({ text: `${oa.name} (${oa.scorePct}%)` });
          setObsTip(
            chip,
            oa.matchedLenses.length
              ? `Matched lenses: ${oa.matchedLenses.join(", ")}\nClick to open in Command Center Tab 1`
              : `Objective alignment ${oa.scorePct}% — click to open in Command Center Tab 1`
          );
          chip.addEventListener("click", () => {
            this.plugin.activateCommandCenterView("objectives", { filterQuery: oa.name });
          });
        }
      }

      // Interactive Mini Ego-Constellation SVG
      const egoSec = contentEl.createDiv({ cls: "tpt-radar-card" });
      const egoHead = egoSec.createDiv({ cls: "tpt-radar-subhead" });
      egoHead.createSpan({ cls: "tpt-radar-kicker", text: "Mini Ego-Constellation" });
      const srcLbl =
        snap.neighborSource === "constellation"
          ? "🌌 Live Constellation"
          : snap.neighborSource === "hybrid"
          ? "🌌 Constellation + Corpus"
          : snap.neighborSource === "fallback"
          ? "🧭 Corpus Similarity"
          : "Standalone";
      egoHead.createSpan({ cls: "tpt-radar-badge is-muted", text: srcLbl });

      this._egoStageEl = egoSec.createDiv({ cls: "tpt-radar-svg-wrap" });
      this._microCardHostEl = egoSec.createDiv({ cls: "tpt-radar-micro-host" });
      this.renderEgoInteractiveRegion(snap);

      // 1-Click Suite Action Strip
      const stripCard = contentEl.createDiv({ cls: "tpt-radar-card" });
      stripCard.createDiv({ cls: "tpt-radar-kicker", text: "1-Click Suite Actions" });
      const strip = stripCard.createDiv({ cls: "tpt-radar-actions" });

      const btnResynth = strip.createEl("button", { cls: "tpt-radar-btn is-primary", text: "🔄 Re-Synth" });
      btnResynth.type = "button";
      setObsTip(btnResynth, "Surgical Pass-2 Re-Synthesis using preserved Pass-1 verified quotes");
      btnResynth.addEventListener("click", () => {
        const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
        if (targetMd) {
          this.plugin.openRunHistoryDiffModal(targetMd);
        } else if (isPdf) {
          this.plugin.analyzeVaultPdf(activeFile);
        } else {
          new Notice("Run a first triage pass on this file before Pass-2 Re-Synthesis.");
        }
      });

      const btnVb = strip.createEl("button", { cls: "tpt-radar-btn", text: "🎨 Visual Book" });
      btnVb.type = "button";
      setObsTip(btnVb, "Open existing Visual Book or generate an offline Excalidraw Visual Book");
      btnVb.addEventListener("click", async () => {
        try {
          if (snap.visualBookPath) {
            const vbFile = this.app.vault.getAbstractFileByPath(snap.visualBookPath);
            if (vbFile instanceof TFile) {
              await this.plugin.openVisualBookFile(vbFile);
              return;
            }
          }
          if (isPdf) {
            await this.plugin.analyzeVaultPdf(activeFile, null, { forceVisualBook: true });
          } else {
            await this.plugin.buildOfflineVisualBook({ preferredNote: activeFile });
          }
        } catch (e) {
          new Notice(`Visual Book action failed: ${e.message}`);
        }
      });

      const btnAudit = strip.createEl("button", { cls: "tpt-radar-btn", text: "🛡️ Audit" });
      btnAudit.type = "button";
      setObsTip(btnAudit, "Verify verbatim citations in Citation Provenance Auditor");
      btnAudit.addEventListener("click", () => {
        const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
        if (targetMd) {
          this.plugin.verifyNoteInCitationProvenanceAuditor(targetMd);
        } else {
          new Notice("Open a Markdown literature note to run Citation Provenance Auditor.");
        }
      });

      const btnExpand = strip.createEl("button", { cls: "tpt-radar-btn is-violet", text: "🌌 Expand" });
      btnExpand.type = "button";
      setObsTip(btnExpand, "Jump straight into Taxonomy Constellation centered on this exact paper");
      btnExpand.addEventListener("click", async () => {
        await this.plugin.openPaperInConstellation(snap, activeFile);
      });

      const btnCockpit = strip.createEl("button", { cls: "tpt-radar-btn", text: "🎛️ Cockpit" });
      btnCockpit.type = "button";
      setObsTip(btnCockpit, "Open Researcher Suite Command Center");
      btnCockpit.addEventListener("click", () => {
        this.plugin.activateCommandCenterView("objectives");
      });
    }

    renderEgoInteractiveRegion(snap) {
      if (!this._egoStageEl || !this._microCardHostEl) return;
      this._egoStageEl.empty();
      this._microCardHostEl.empty();

      const theme = this.isLightTheme() ? "light" : "dark";
      const svgRes = CommandCenterCore.renderMiniEgoConstellationSVG(snap, {
        width: 288,
        height: 186,
        selectedIndex: this.selectedNeighborIndex,
        theme,
      });
      const svgNode = mountSvgStringSafely(this._egoStageEl, svgRes.svg);
      if (svgNode) {
        const handleSelectEvent = (ev) => {
          const hit = ev.target && typeof ev.target.closest === "function"
            ? ev.target.closest("[data-neighbor-index]")
            : null;
          if (!hit) return;
          const idx = Number(hit.getAttribute("data-neighbor-index"));
          if (Number.isFinite(idx) && idx >= 0 && idx < (snap.egoNeighbors || []).length) {
            if (idx !== this.selectedNeighborIndex) {
              this.selectedNeighborIndex = idx;
              this.renderEgoInteractiveRegion(snap);
            }
          }
        };
        svgNode.addEventListener("click", handleSelectEvent);
        svgNode.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            handleSelectEvent(ev);
          }
        });
      }

      const neighbors = Array.isArray(snap.egoNeighbors) ? snap.egoNeighbors : [];
      if (!neighbors.length) {
        this._microCardHostEl.createDiv({
          cls: "tpt-radar-muted",
          text: "Click 🌌 Expand below to map cross-corpus Swanson Bridges, Dialectical Clashes, and Gap → Finding pairs.",
        });
        return;
      }

      const nb = neighbors[Math.max(0, Math.min(neighbors.length - 1, this.selectedNeighborIndex))];
      if (!nb) return;

      const micro = this._microCardHostEl.createDiv({ cls: "tpt-radar-micro-card" });
      setCssVar(micro, "--tpt-edge-color", nb.color || "#38BDF8");

      const mHead = micro.createDiv({ cls: "tpt-radar-micro-head" });
      mHead.createSpan({ cls: "tpt-radar-micro-type", text: nb.edgeType || "Neighbor" });
      const keySpan = mHead.createSpan({ cls: "tpt-radar-micro-key", text: nb.label || nb.citekey || nb.title });
      setCssVar(keySpan, "--tpt-edge-color", nb.color || "#38BDF8");

      if (nb.quoteActive) {
        const qA = micro.createDiv({ cls: "tpt-radar-micro-quote is-muted" });
        qA.createEl("strong", { text: "Active: " });
        qA.appendText(nb.quoteActive);
      }
      if (nb.quoteNeighbor) {
        const qB = micro.createDiv({ cls: "tpt-radar-micro-quote" });
        qB.createEl("strong", { text: "Neighbor: " });
        qB.appendText(nb.quoteNeighbor);
      }

      const mFoot = micro.createDiv({ cls: "tpt-radar-micro-foot" });
      const openNbBtn = mFoot.createEl("button", { cls: "tpt-radar-btn is-sm", text: "↗ Open Neighbor" });
      openNbBtn.type = "button";
      openNbBtn.addEventListener("click", async () => {
        await this.plugin.openRadarNeighbor(nb);
      });
      if (nb.source === "constellation") {
        const focusBtn = mFoot.createEl("button", { cls: "tpt-radar-btn is-sm is-violet", text: "🌌 Inspect Edge" });
        focusBtn.type = "button";
        focusBtn.addEventListener("click", async () => {
          await this.plugin.openPaperInConstellation(nb, null);
        });
      }
    }

    resolveTargetMarkdownForAction(snap, activeFile) {
      if (activeFile instanceof TFile && String(activeFile.extension || "").toLowerCase() === "md") {
        return activeFile;
      }
      if (snap && snap.path) {
        const f = this.app?.vault?.getAbstractFileByPath?.(snap.path);
        if (f instanceof TFile && String(f.extension || "").toLowerCase() === "md") return f;
      }
      return null;
    }
  };
}

if (typeof module === "object" && module && module.exports) {
  module.exports = { createResearchRadarViewClass };
}
