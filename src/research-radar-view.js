/* Taxonomy Triage — Live Right-Sidebar Research Radar V2 (ItemView)
 * Ambient, zero-context-switch intelligence for the active Markdown note, PDF, or Visual Book.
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
        const ownerDoc = host.ownerDocument || (typeof document !== "undefined" ? document : null);
        if (ownerDoc && typeof ownerDoc.importNode === "function") {
          const imported = ownerDoc.importNode(svgEl, true);
          host.appendChild(imported);
          return imported;
        }
        host.appendChild(svgEl);
        return svgEl;
      }
    } catch (_) {}
    return null;
  }

  async function copyTextSafely(text, okMsg = "Copied to clipboard.", ownerDoc = null) {
    const val = String(text || "").trim();
    if (!val) return false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(val);
        new Notice(okMsg);
        return true;
      }
    } catch (_) {}
    try {
      const targetDoc = ownerDoc || (typeof document !== "undefined" ? document : null);
      if (targetDoc && typeof targetDoc.createElement === "function" && targetDoc.body) {
        const ta = targetDoc.createElement("textarea");
        ta.value = val;
        ta.setAttribute("readonly", "readonly");
        ta.className = "tpt-radar-copy-shim";
        targetDoc.body.appendChild(ta);
        ta.select();
        const ok = targetDoc.execCommand && targetDoc.execCommand("copy");
        ta.remove();
        if (ok) {
          new Notice(okMsg);
          return true;
        }
      }
    } catch (_) {}
    new Notice("Clipboard unavailable in this environment.");
    return false;
  }

  const EDGE_FILTER_DEFS = [
    { key: "all", label: "All", color: "#94A3B8" },
    { key: "clash", label: "Clash", color: "#FB7185", matchKinds: ["contradicts", "friction"] },
    { key: "bridge", label: "Bridge", color: "#38BDF8", matchKinds: ["swanson-abc"] },
    { key: "gap", label: "Gap", color: "#34D399", matchKinds: ["gap-resolved", "gap-partial"] },
    { key: "method", label: "Method", color: "#A78BFA", matchKinds: ["method-twin", "converges"] },
    { key: "shared", label: "Shared", color: "#38BDF8", matchKinds: ["shared-lens", "taxonomy-twin", "direct-citation"] },
  ];

  function filterNeighborsByGroup(neighbors, filterKey) {
    const list = Array.isArray(neighbors) ? neighbors : [];
    if (!filterKey || filterKey === "all") return list;
    const def = EDGE_FILTER_DEFS.find((d) => d.key === filterKey);
    if (!def || !Array.isArray(def.matchKinds)) return list;
    return list.filter((nb) => nb && def.matchKinds.includes(nb.kind));
  }

  function countEdgesForFilter(neighbors, filterKey) {
    return filterNeighborsByGroup(neighbors, filterKey).length;
  }

  return class ResearchRadarView extends ItemView {
    constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
      this.activeFile = null;
      this.snapshot = null;
      this.isPinned = false;
      this.selectedSlotNum = null;
      this.showAllSlotQuotes = false;
      this.selectedEdgeKind = "all";
      this.showAllNeighbors = false;
      this.selectedNeighborIndex = 0;
      this.scholarlyExpanded = false;
      this._debounceTimer = null;
      this._unsubCC = null;
      this._unsubReg = null;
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
        return Boolean(typeof document !== "undefined" && document?.body?.classList?.contains("theme-light"));
      } catch (_) {
        return false;
      }
    }

    _shouldRefreshForVaultPath(changedPath) {
      const p = String(changedPath || "").trim();
      if (!p) return false;
      if (this.activeFile && p === this.activeFile.path) return true;
      if (this.snapshot?.path && p === this.snapshot.path) return true;
      if (this.snapshot?.visualBookPath && p === this.snapshot.visualBookPath) return true;
      if (this.snapshot?.sourcePdfPath && p === this.snapshot.sourcePdfPath) return true;
      const base = this.activeFile?.basename ? String(this.activeFile.basename).toLowerCase() : "";
      if (base && (p.toLowerCase().includes(base) && (/AI Taxonomy Summary\.md$/i.test(p) || /\.excalidraw\.md$/i.test(p)))) {
        return true;
      }
      return false;
    }

    async onOpen() {
      if (this.app?.workspace?.on) {
        this.registerEvent(
          this.app.workspace.on("active-leaf-change", () => {
            if (!this.isPinned) this.scheduleRefresh(false);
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
            if (file && this._shouldRefreshForVaultPath(file.path)) {
              this.scheduleRefresh(true);
            }
          })
        );
      }
      if (this.app?.vault?.on) {
        for (const evName of ["modify", "create", "delete"]) {
          this.registerEvent(
            this.app.vault.on(evName, (file) => {
              if (file && this._shouldRefreshForVaultPath(file.path)) {
                this.scheduleRefresh(true);
              }
            })
          );
        }
        this.registerEvent(
          this.app.vault.on("rename", (file, oldPath) => {
            if ((file && this._shouldRefreshForVaultPath(file.path)) || this._shouldRefreshForVaultPath(oldPath)) {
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
      if (this.plugin && typeof this.plugin.getSuiteRegistry === "function") {
        try {
          const reg = this.plugin.getSuiteRegistry();
          if (reg && typeof reg.onChange === "function") {
            this._unsubReg = reg.onChange(() => {
              this.scheduleRefresh(true);
            });
          }
        } catch (_) {}
      }
      // Warm corpus cache lazily in background if empty so standalone fallback neighbors & switcher appear quickly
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
      if (typeof this._unsubReg === "function") {
        this._unsubReg();
        this._unsubReg = null;
      }
      this._egoStageEl = null;
      this._microCardHostEl = null;
    }

    setTargetFile(file) {
      if (file instanceof TFile) {
        this.activeFile = file;
        this.resetPaperViewState();
        this.refresh({ force: true, explicitFile: file });
      }
    }

    resetPaperViewState() {
      this.selectedNeighborIndex = 0;
      this.selectedSlotNum = null;
      this.showAllSlotQuotes = false;
      this.selectedEdgeKind = "all";
      this.showAllNeighbors = false;
      this.scholarlyExpanded = false;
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
      if (this.isPinned && this.activeFile instanceof TFile) {
        const stillPinned = this.app?.vault?.getAbstractFileByPath?.(this.activeFile.path);
        if (stillPinned instanceof TFile) return stillPinned;
        this.isPinned = false;
      }
      const candidate =
        typeof this.app?.workspace?.getActiveFile === "function"
          ? this.app.workspace.getActiveFile()
          : null;
      if (candidate instanceof TFile) {
        const ext = String(candidate.extension || "").toLowerCase();
        if (ext === "md" || ext === "pdf") {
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
        this.resetPaperViewState();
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
        const pool = this.getFilteredNeighbors(snap);
        if (this.selectedNeighborIndex >= pool.length) {
          this.selectedNeighborIndex = 0;
        }
        if (this.selectedSlotNum && !snap.slotBreakdown.some((sb) => sb.num === this.selectedSlotNum && sb.count > 0)) {
          this.selectedSlotNum = null;
          this.showAllSlotQuotes = false;
        }
        this.render();
      } catch (e) {
        console.error("[Taxonomy Triage · Research Radar]", e);
      }
    }

    getAllNeighborsPool(snap) {
      if (!snap || typeof snap !== "object") return [];
      if (Array.isArray(snap.allEgoNeighbors) && snap.allEgoNeighbors.length) {
        return snap.allEgoNeighbors;
      }
      return Array.isArray(snap.egoNeighbors) ? snap.egoNeighbors : [];
    }

    getFilteredNeighbors(snap) {
      const pool = this.getAllNeighborsPool(snap);
      const filtered = filterNeighborsByGroup(pool, this.selectedEdgeKind);
      if (this.selectedEdgeKind === "all" && !this.showAllNeighbors) {
        return filtered.slice(0, 5);
      }
      return filtered.slice(0, 8);
    }

    buildHeaderSubtitle() {
      if (this.isPinned && this.snapshot) {
        return `Pinned · ${this.snapshot.displayLabel || this.activeFile?.basename || "Active Paper"}`;
      }
      try {
        if (typeof this.plugin?.getActiveStudySummaryMeta === "function") {
          const meta = this.plugin.getActiveStudySummaryMeta();
          if (meta) {
            const pack = meta.packName && meta.packName.length > 20 ? `${meta.packName.slice(0, 19)}…` : meta.packName || "Custom";
            return `Study: ${pack} · ${meta.objectiveCount || 0} Obj`;
          }
        }
      } catch (_) {}
      return "Ambient Paper Intelligence";
    }

    renderHeader(contentEl, theme) {
      const head = contentEl.createDiv({ cls: "tpt-radar-head" });
      const brand = head.createDiv({ cls: "tpt-radar-head-brand" });

      const logoHost = brand.createDiv({ cls: "tpt-radar-logo-host" });
      if (typeof CommandCenterCore?.renderResearchRadarLogoBentoSVG === "function") {
        mountSvgStringSafely(logoHost, CommandCenterCore.renderResearchRadarLogoBentoSVG(theme));
      }

      const titles = brand.createDiv({ cls: "tpt-radar-head-titles" });
      titles.createDiv({ cls: "tpt-radar-title-txt", text: "Research Radar" });
      titles.createDiv({ cls: "tpt-radar-subtitle", text: this.buildHeaderSubtitle() });

      const headActs = head.createDiv({ cls: "tpt-radar-head-acts" });
      const pinBtn = headActs.createEl("button", {
        cls: `tpt-radar-icon-btn${this.isPinned ? " is-active" : ""}`,
        text: "📌",
      });
      pinBtn.type = "button";
      pinBtn.setAttribute?.("aria-pressed", String(this.isPinned));
      setObsTip(
        pinBtn,
        this.isPinned
          ? "Unpin paper so Research Radar follows your active tab again"
          : "Pin this paper while browsing other notes"
      );
      pinBtn.addEventListener("click", () => {
        this.isPinned = !this.isPinned;
        this.render();
      });

      const refBtn = headActs.createEl("button", { cls: "tpt-radar-icon-btn", text: "↻" });
      refBtn.type = "button";
      setObsTip(refBtn, "Refresh Research Radar for the active note");
      refBtn.addEventListener("click", () => this.refresh({ force: true }));

      const ccTopBtn = headActs.createEl("button", { cls: "tpt-radar-icon-btn", text: "🎛️" });
      ccTopBtn.type = "button";
      setObsTip(ccTopBtn, "Open Researcher Suite Command Center");
      ccTopBtn.addEventListener("click", () => this.plugin.activateCommandCenterView("objectives"));
    }

    renderPaperSwitcher(contentEl) {
      const corpus = Array.isArray(this.plugin?._lastCorpusSaturationItems)
        ? this.plugin._lastCorpusSaturationItems
        : [];
      if (!corpus.length && !this.activeFile) return;

      const options = [];
      const seenPaths = new Set();
      if (this.activeFile && this.activeFile.path) {
        seenPaths.add(this.activeFile.path);
        const curLbl = this.snapshot?.citekey
          ? `@${this.snapshot.citekey} · ${this.snapshot.title || this.activeFile.basename}`
          : this.snapshot?.title || this.activeFile.basename;
        options.push({ path: this.activeFile.path, label: curLbl });
      }
      const sorted = corpus
        .filter((it) => it && it.path && !seenPaths.has(it.path))
        .slice()
        .sort((a, b) => {
          const tRank = (s) => (/tier\s*1/i.test(s || "") ? 0 : /tier\s*2/i.test(s || "") ? 1 : /tier\s*3/i.test(s || "") ? 2 : 3);
          return tRank(a.readingTier) - tRank(b.readingTier) || Number(b.mtime || 0) - Number(a.mtime || 0);
        });
      for (const it of sorted) {
        if (options.length >= 41) break;
        if (seenPaths.has(it.path)) continue;
        seenPaths.add(it.path);
        const shortTitle = String(it.title || it.fileName || it.path).slice(0, 48);
        const lbl = it.citekey ? `@${it.citekey} · ${shortTitle}` : shortTitle;
        options.push({ path: it.path, label: lbl });
      }
      if (options.length <= 1) return;

      const wrap = contentEl.createDiv({ cls: "tpt-radar-switcher-wrap" });
      const sel = wrap.createEl("select", { cls: "tpt-radar-switcher" });
      sel.setAttribute?.("aria-label", "Switch Research Radar paper");
      for (const opt of options) {
        const el = sel.createEl("option", { text: opt.label });
        el.value = opt.path;
        if (this.activeFile && opt.path === this.activeFile.path) {
          el.selected = true;
        }
      }
      sel.addEventListener("change", () => {
        const targetPath = String(sel.value || "").trim();
        if (!targetPath) return;
        const targetFile = this.app?.vault?.getAbstractFileByPath?.(targetPath);
        if (targetFile instanceof TFile) {
          this.setTargetFile(targetFile);
        }
      });
    }

    render() {
      const { contentEl } = this;
      if (!contentEl) return;
      contentEl.empty();
      contentEl.addClass("tpt-radar-root");

      const theme = this.isLightTheme() ? "light" : "dark";
      this.renderHeader(contentEl, theme);
      this.renderPaperSwitcher(contentEl);

      // Empty state: no Markdown or PDF active yet
      if (!this.activeFile || !this.snapshot) {
        const emptyCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        emptyCard.createDiv({ cls: "tpt-radar-doc-title", text: "Ambient Paper Intelligence" });
        emptyCard.createDiv({
          cls: "tpt-radar-muted",
          text: "Open any Markdown literature note, PDF, or Visual Book in your vault to inspect its 9-color coding ribbon, armed Objective alignment, and live Ego-Constellation neighbors.",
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

      // Untriaged note / PDF calm state with pre-triage Objective screening
      if (!snap.isTriaged) {
        const calmCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        const badgeRow = calmCard.createDiv({ cls: "tpt-radar-pills" });
        badgeRow.createSpan({ cls: "tpt-radar-badge", text: isPdf ? "📄 PDF" : "📝 Markdown" });
        badgeRow.createSpan({ cls: "tpt-radar-badge is-muted", text: "Untriaged" });
        if (snap.citekey) {
          const ckBtn = badgeRow.createEl("button", { cls: "tpt-radar-badge is-mono is-clickable", text: `@${snap.citekey}` });
          ckBtn.type = "button";
          setObsTip(ckBtn, `Copy [@${snap.citekey}]`);
          ckBtn.addEventListener("click", () => copyTextSafely(`[@${snap.citekey}]`, `Copied [@${snap.citekey}]`, this.contentEl?.ownerDocument));
        }
        calmCard.createDiv({ cls: "tpt-radar-doc-title", text: snap.title || activeFile.basename });
        if (snap.authorByline) {
          calmCard.createDiv({ cls: "tpt-radar-byline", text: snap.authorByline });
        }
        calmCard.createDiv({
          cls: "tpt-radar-muted",
          text: "No Taxonomy Triage passes or mapped highlights detected yet. Run a first pass to illuminate its 9-color coding ribbon, PRISMA tier, and cross-corpus neighbors.",
        });

        if (snap.objectiveAlignments.length > 0) {
          const preObj = calmCard.createDiv({ cls: "tpt-radar-section" });
          preObj.createDiv({ cls: "tpt-radar-kicker", text: "Pre-Triage Objective Match" });
          this.renderObjectiveChips(preObj, snap.objectiveAlignments, 4);
        }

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
        if (snap.sourcePdfPath || snap.zoteroUri) {
          const srcBtn = actRow.createEl("button", {
            cls: "tpt-radar-btn",
            text: snap.sourcePdfPath ? "📖 Source PDF" : "↗ Zotero",
          });
          srcBtn.type = "button";
          srcBtn.addEventListener("click", () => this.plugin.openRadarSourcePdfOrZotero?.(snap, activeFile));
        }
        return;
      }

      // ── Triaged / Annotated Document Card ─────────────────────────────────
      const card = contentEl.createDiv({ cls: "tpt-radar-card" });
      card.createDiv({ cls: "tpt-radar-doc-title", text: snap.title || activeFile.basename });

      if (snap.authorByline || snap.citekey) {
        const metaLine = card.createDiv({ cls: "tpt-radar-byline-row" });
        if (snap.authorByline) {
          metaLine.createSpan({ cls: "tpt-radar-byline", text: snap.authorByline });
        }
        if (snap.citekey) {
          const ckBtn = metaLine.createEl("button", {
            cls: "tpt-radar-badge is-mono is-clickable",
            text: `@${snap.citekey}`,
          });
          ckBtn.type = "button";
          setObsTip(ckBtn, `Click to copy [@${snap.citekey}]`);
          ckBtn.addEventListener("click", () => copyTextSafely(`[@${snap.citekey}]`, `Copied [@${snap.citekey}]`, this.contentEl?.ownerDocument));
        }
      }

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
      if (snap.triageOrigin === "highlights" && !snap.runCount) {
        const hlBadge = metaRow.createSpan({ cls: "tpt-radar-badge is-sky", text: "🎨 Highlights Only" });
        setObsTip(hlBadge, "Detected from manual/ZotFlow highlights (no AI triage run recorded yet).");
      } else if (snap.latestRunBadge || snap.runCount > 0) {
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
      if (snap.auditHealthState === "healthy") {
        metaRow.createSpan({ cls: "tpt-radar-badge is-emerald", text: "🛡️ Healthy" });
      } else if (snap.auditHealthState === "warn") {
        metaRow.createSpan({ cls: "tpt-radar-badge is-amber", text: "⚠️ Audit Review" });
      }
      if (snap.objectiveDriftWarning?.drifted) {
        const driftBtn = metaRow.createEl("button", {
          cls: "tpt-radar-badge is-amber is-clickable",
          text: "⚠️ Objective updated",
        });
        driftBtn.type = "button";
        setObsTip(driftBtn, `${snap.objectiveDriftWarning.reason}\nClick to open Pass-2 Re-Synthesis`);
        driftBtn.addEventListener("click", () => {
          const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
          if (targetMd) this.plugin.openRunHistoryDiffModal(targetMd);
          else this.plugin.activateCommandCenterView("objectives");
        });
      }

      // Suite Coverage Mini-Strip (SUM · VB · NLM · CON)
      if (snap.coverage) {
        const covRow = card.createDiv({ cls: "tpt-radar-coverage" });
        const mkCov = (lbl, stateCls, tip, onClick) => {
          const el = covRow.createEl("button", { cls: `tpt-radar-cov-pill ${stateCls}`, text: lbl });
          el.type = "button";
          setObsTip(el, tip);
          if (onClick) el.addEventListener("click", onClick);
          return el;
        };
        mkCov(
          "SUM",
          snap.coverage.summary ? "is-ok" : "is-off",
          snap.coverage.summary ? "AI Taxonomy Summary detected — click to view run history" : "No AI Summary yet — click to run AI Triage",
          () => {
            const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
            if (!snap.coverage.summary) {
              if (isPdf) {
                this.plugin.analyzeVaultPdf(activeFile);
              } else if (targetMd) {
                this.plugin.openBatchTriageModal([targetMd], `📝 Triage Note: ${targetMd.basename}`, {
                  modeHint: "inline-only",
                });
              }
              return;
            }
            if (targetMd) this.plugin.openRunHistoryDiffModal(targetMd);
          }
        );
        mkCov(
          "VB",
          snap.coverage.visualBook ? "is-ok" : "is-off",
          snap.coverage.visualBook ? "Visual Book ready — click to open" : "No Visual Book yet — click to generate",
          () => this.handleVisualBookAction(snap, activeFile, isPdf)
        );
        const nlmCls = snap.coverage.notebookLM
          ? "is-ok"
          : snap.coverage.notebookLMStale
          ? "is-warn"
          : "is-off";
        const nlmTip = snap.coverage.notebookLM
          ? "Synced with NotebookLM Ledger"
          : snap.coverage.notebookLMStale
          ? "Modified since last NotebookLM sync — delta ready"
          : "Not synced to NotebookLM yet";
        mkCov("NLM", nlmCls, nlmTip, () => this.plugin.activateCommandCenterView("notebooklm"));
        mkCov(
          "CON",
          snap.coverage.constellation ? "is-ok" : "is-off",
          snap.coverage.constellation
            ? `${snap.constellationEdgeCount} live Constellation edge(s) — click to expand`
            : "Click to expand in Taxonomy Constellation",
          () => this.plugin.openPaperInConstellation(snap, activeFile)
        );
      }

      // Collapsible Thesis / Methods / Open Gaps Drawer
      if (snap.thesis || snap.methods || snap.openGaps) {
        const brief = card.createDiv({ cls: "tpt-radar-brief" });
        const toggleBtn = brief.createEl("button", {
          cls: "tpt-radar-brief-toggle",
          text: `${this.scholarlyExpanded ? "▾" : "▸"} Thesis, Methods & Gaps`,
        });
        toggleBtn.type = "button";
        toggleBtn.addEventListener("click", () => {
          this.scholarlyExpanded = !this.scholarlyExpanded;
          this.render();
        });
        if (this.scholarlyExpanded) {
          const body = brief.createDiv({ cls: "tpt-radar-brief-body" });
          if (snap.thesis) {
            const r = body.createDiv({ cls: "tpt-radar-brief-row" });
            r.createEl("strong", { text: "Thesis: " });
            r.appendText(snap.thesis);
          }
          if (snap.methods) {
            const r = body.createDiv({ cls: "tpt-radar-brief-row" });
            r.createEl("strong", { text: "Methods: " });
            r.appendText(snap.methods);
          }
          if (snap.openGaps) {
            const r = body.createDiv({ cls: "tpt-radar-brief-row" });
            r.createEl("strong", { text: "Open Gaps: " });
            r.appendText(snap.openGaps);
          }
        }
      }

      // Interactive Proportional 9-Color Coding Ribbon + Slot Quote Drawer
      if (snap.slotTotal > 0) {
        const ribbonSec = card.createDiv({ cls: "tpt-radar-section" });
        const ribbon = ribbonSec.createDiv({ cls: "tpt-radar-ribbon" });
        const toggleSlot = (slotNum) => {
          if (this.selectedSlotNum === slotNum) {
            this.selectedSlotNum = null;
            this.showAllSlotQuotes = false;
          } else {
            this.selectedSlotNum = slotNum;
            this.showAllSlotQuotes = false;
          }
          this.render();
        };

        for (const sb of snap.slotBreakdown) {
          if (!sb.count) continue;
          const isSel = this.selectedSlotNum === sb.num;
          const isDim = Boolean(this.selectedSlotNum && !isSel);
          const seg = ribbon.createDiv({
            cls: `tpt-radar-ribbon-seg${isSel ? " is-selected" : ""}${isDim ? " is-dimmed" : ""}`,
          });
          seg.setAttribute?.("role", "button");
          seg.setAttribute?.("tabindex", "0");
          seg.setAttribute?.("aria-pressed", String(isSel));
          setCssVar(seg, "--tpt-seg-color", sb.hex);
          setCssVar(seg, "--tpt-seg-weight", String(sb.count));
          setObsTip(seg, `Slot ${sb.num} · ${sb.name}: ${sb.count} (${sb.pct}%)\nClick to inspect quotes`);
          seg.addEventListener("click", () => toggleSlot(sb.num));
          seg.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              toggleSlot(sb.num);
            }
          });
        }

        const slotChips = ribbonSec.createDiv({ cls: "tpt-radar-slot-chips" });
        for (const sb of snap.slotBreakdown) {
          if (!sb.count) continue;
          const isSel = this.selectedSlotNum === sb.num;
          const chip = slotChips.createEl("button", {
            cls: `tpt-radar-slot-chip${isSel ? " is-selected" : ""}`,
          });
          chip.type = "button";
          const dot = chip.createSpan({ cls: "tpt-radar-dot", text: "●" });
          setCssVar(dot, "--tpt-dot-color", sb.hex);
          chip.createSpan({ text: `${sb.num} (${sb.count})` });
          setObsTip(chip, `Slot ${sb.num} · ${sb.name} — click to ${isSel ? "hide" : "view"} passages`);
          chip.addEventListener("click", () => toggleSlot(sb.num));
        }

        if (this.selectedSlotNum) {
          this.renderSlotQuoteDrawer(ribbonSec, snap, activeFile);
        }
      }

      // Clickable Objective Alignment Chips
      if (snap.objectiveAlignments.length > 0) {
        const objSec = card.createDiv({ cls: "tpt-radar-section" });
        objSec.createDiv({ cls: "tpt-radar-kicker", text: "Armed Objective Alignment" });
        this.renderObjectiveChips(objSec, snap.objectiveAlignments, 5);
      }

      // Interactive Mini Ego-Constellation SVG
      const egoSec = contentEl.createDiv({ cls: "tpt-radar-card" });
      const egoHead = egoSec.createDiv({ cls: "tpt-radar-subhead" });
      egoHead.createSpan({ cls: "tpt-radar-kicker", text: "Mini Ego-Constellation" });
      const egoHeadBadges = egoHead.createDiv({ cls: "tpt-radar-pills" });
      const srcLbl =
        snap.neighborSource === "constellation"
          ? "🌌 Live"
          : snap.neighborSource === "hybrid"
          ? "🌌 Hybrid"
          : snap.neighborSource === "fallback"
          ? "🧭 Corpus"
          : "Standalone";
      egoHeadBadges.createSpan({ cls: "tpt-radar-badge is-muted", text: srcLbl });

      const allPool = this.getAllNeighborsPool(snap);
      if (allPool.length > 5 && this.selectedEdgeKind === "all") {
        const toggleAllBtn = egoHeadBadges.createEl("button", {
          cls: "tpt-radar-badge is-clickable",
          text: this.showAllNeighbors ? `Show 5` : `Show All (${Math.min(8, allPool.length)})`,
        });
        toggleAllBtn.type = "button";
        toggleAllBtn.addEventListener("click", () => {
          this.showAllNeighbors = !this.showAllNeighbors;
          this.selectedNeighborIndex = 0;
          this.renderEgoInteractiveRegion(snap);
          this.render();
        });
      }

      // Edge-kind filter bar when ≥ 2 distinct edge kinds exist
      const availableFilters = EDGE_FILTER_DEFS.filter(
        (d) => d.key !== "all" && countEdgesForFilter(allPool, d.key) > 0
      );
      if (availableFilters.length >= 2) {
        const filterRow = egoSec.createDiv({ cls: "tpt-radar-edge-filters" });
        const mkFilter = (def, cnt) => {
          const isAct = this.selectedEdgeKind === def.key;
          const btn = filterRow.createEl("button", {
            cls: `tpt-radar-filter-pill${isAct ? " is-active" : ""}`,
          });
          btn.type = "button";
          if (def.key !== "all") {
            const dot = btn.createSpan({ cls: "tpt-radar-dot", text: "●" });
            setCssVar(dot, "--tpt-dot-color", def.color);
          }
          btn.createSpan({ text: `${def.label} (${cnt})` });
          btn.addEventListener("click", () => {
            this.selectedEdgeKind = def.key;
            this.selectedNeighborIndex = 0;
            this.render();
          });
        };
        mkFilter(EDGE_FILTER_DEFS[0], allPool.length);
        for (const def of availableFilters) {
          mkFilter(def, countEdgesForFilter(allPool, def.key));
        }
      }

      this._egoStageEl = egoSec.createDiv({ cls: "tpt-radar-svg-wrap" });
      this._microCardHostEl = egoSec.createDiv({ cls: "tpt-radar-micro-host" });
      this.renderEgoInteractiveRegion(snap);

      // Compact Edge Legend Row
      const legend = egoSec.createDiv({ cls: "tpt-radar-legend" });
      const mkLeg = (cls, col, label) => {
        const item = legend.createSpan({ cls: "tpt-radar-legend-item" });
        const sw = item.createSpan({ cls: `tpt-radar-legend-line ${cls}` });
        setCssVar(sw, "--tpt-leg-color", col);
        item.createSpan({ text: label });
      };
      mkLeg("is-dashed", "#FB7185", "Clash");
      mkLeg("", "#38BDF8", "Bridge");
      mkLeg("", "#34D399", "Gap → Finding");
      mkLeg("", "#A78BFA", "Method");

      // 1-Click Suite Action Strip (context-aware, deduplicated from header)
      const stripCard = contentEl.createDiv({ cls: "tpt-radar-card" });
      stripCard.createDiv({ cls: "tpt-radar-kicker", text: "1-Click Suite Actions" });
      const strip = stripCard.createDiv({ cls: "tpt-radar-actions" });

      if (snap.triageOrigin === "highlights" && !snap.runCount) {
        const btnAiTriage = strip.createEl("button", { cls: "tpt-radar-btn is-primary", text: "▶ AI Triage" });
        btnAiTriage.type = "button";
        setObsTip(btnAiTriage, "Run AI Taxonomy Triage on this highlighted note");
        btnAiTriage.addEventListener("click", () => {
          const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
          if (isPdf) {
            this.plugin.openBatchTriageModal([activeFile], `🧠 Triage PDF: ${activeFile.basename}`, {
              onSingleInteractivePreview: () => this.plugin.analyzeVaultPdf(activeFile),
            });
          } else if (targetMd) {
            this.plugin.openBatchTriageModal([targetMd], `📝 Triage Note: ${targetMd.basename}`, {
              modeHint: "inline-only",
            });
          }
        });
      } else {
        const hasDrift = Boolean(snap.objectiveDriftWarning?.drifted);
        const btnResynth = strip.createEl("button", {
          cls: `tpt-radar-btn ${hasDrift ? "is-amber" : "is-primary"}`,
          text: hasDrift ? "🔄 Re-Synth · Drift" : "🔄 Re-Synth",
        });
        btnResynth.type = "button";
        setObsTip(
          btnResynth,
          hasDrift
            ? `${snap.objectiveDriftWarning.reason} — run Surgical Pass-2 Re-Synthesis`
            : "Surgical Pass-2 Re-Synthesis using preserved Pass-1 verified quotes"
        );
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
      }

      const btnVb = strip.createEl("button", {
        cls: `tpt-radar-btn${snap.visualBookPath ? " is-emerald" : ""}`,
        text: snap.visualBookPath ? "🎨 Open Visual Book" : "🎨 Visual Book",
      });
      btnVb.type = "button";
      setObsTip(btnVb, snap.visualBookPath ? "Open existing Visual Book" : "Generate an offline Excalidraw Visual Book");
      btnVb.addEventListener("click", () => this.handleVisualBookAction(snap, activeFile, isPdf));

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

      if (snap.sourcePdfPath || snap.zoteroUri) {
        const btnSrc = strip.createEl("button", {
          cls: "tpt-radar-btn",
          text: snap.sourcePdfPath ? "📖 Source PDF" : "↗ Zotero",
        });
        btnSrc.type = "button";
        setObsTip(btnSrc, snap.sourcePdfPath ? "Open linked source PDF" : "Select item in Zotero");
        btnSrc.addEventListener("click", () => this.plugin.openRadarSourcePdfOrZotero?.(snap, activeFile));
      }

      const btnNlm = strip.createEl("button", { cls: "tpt-radar-btn", text: "📓 NotebookLM" });
      btnNlm.type = "button";
      setObsTip(btnNlm, "Open NotebookLM Studio in Command Center");
      btnNlm.addEventListener("click", () => this.plugin.activateCommandCenterView("notebooklm"));
    }

    renderObjectiveChips(parent, alignments, maxCount = 5) {
      const chipRow = parent.createDiv({ cls: "tpt-radar-pills" });
      for (const oa of alignments.slice(0, maxCount)) {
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

    renderSlotQuoteDrawer(parent, snap, activeFile) {
      const sb = snap.slotBreakdown.find((s) => s.num === this.selectedSlotNum);
      if (!sb) return;
      const quotes = (Array.isArray(snap.highlights) ? snap.highlights : []).filter(
        (h) => String(h.slot) === String(sb.num)
      );
      const drawer = parent.createDiv({ cls: "tpt-radar-quote-drawer" });
      setCssVar(drawer, "--tpt-slot-color", sb.hex);

      const dHead = drawer.createDiv({ cls: "tpt-radar-subhead" });
      const titleSpan = dHead.createSpan({ cls: "tpt-radar-drawer-title" });
      const dot = titleSpan.createSpan({ cls: "tpt-radar-dot", text: "●" });
      setCssVar(dot, "--tpt-dot-color", sb.hex);
      titleSpan.appendText(` Slot ${sb.num} · ${sb.name} (${sb.count})`);
      const closeBtn = dHead.createEl("button", { cls: "tpt-radar-icon-btn", text: "×" });
      closeBtn.type = "button";
      setObsTip(closeBtn, "Close passage drawer");
      closeBtn.addEventListener("click", () => {
        this.selectedSlotNum = null;
        this.showAllSlotQuotes = false;
        this.render();
      });

      if (!quotes.length) {
        drawer.createDiv({
          cls: "tpt-radar-muted",
          text: `${sb.count} coded item(s) counted for Slot ${sb.num}, without inline quote excerpts cached.`,
        });
        return;
      }

      const shown = this.showAllSlotQuotes ? quotes : quotes.slice(0, 12);
      const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
      for (const q of shown) {
        const row = drawer.createDiv({ cls: "tpt-radar-quote-item" });
        row.createDiv({ cls: "tpt-radar-micro-quote", text: q.text });
        const meta = row.createDiv({ cls: "tpt-radar-quote-meta" });
        const left = meta.createDiv({ cls: "tpt-radar-pills" });
        if (q.pageLabel) {
          left.createSpan({ cls: "tpt-radar-badge is-mono", text: `p. ${q.pageLabel}` });
        }
        left.createSpan({
          cls: `tpt-radar-badge ${q.origin === "ai" ? "is-violet" : "is-muted"}`,
          text: q.origin === "ai" ? "AI" : "Manual",
        });
        const right = meta.createDiv({ cls: "tpt-radar-head-acts" });
        const copyBtn = right.createEl("button", { cls: "tpt-radar-btn is-sm", text: "📋 Copy" });
        copyBtn.type = "button";
        copyBtn.addEventListener("click", () => {
          const formatted =
            typeof CommandCenterCore?.formatRadarQuoteCitation === "function"
              ? CommandCenterCore.formatRadarQuoteCitation(q, snap)
              : `> "${q.text}"`;
          copyTextSafely(formatted, "Copied quote with citation.", this.contentEl?.ownerDocument);
        });
        const jumpBtn = right.createEl("button", { cls: "tpt-radar-btn is-sm", text: "↗ Jump" });
        jumpBtn.type = "button";
        jumpBtn.addEventListener("click", () => {
          this.plugin.jumpToRadarQuote?.(targetMd || activeFile, q);
        });
      }

      if (quotes.length > 12) {
        const moreBtn = drawer.createEl("button", {
          cls: "tpt-radar-btn is-sm",
          text: this.showAllSlotQuotes ? "Show fewer" : `Show all ${quotes.length}`,
        });
        moreBtn.type = "button";
        moreBtn.addEventListener("click", () => {
          this.showAllSlotQuotes = !this.showAllSlotQuotes;
          this.render();
        });
      }
    }

    async handleVisualBookAction(snap, activeFile, isPdf) {
      try {
        if (snap.visualBookPath) {
          const vbFile = this.app?.vault?.getAbstractFileByPath?.(snap.visualBookPath);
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
    }

    renderEgoInteractiveRegion(snap) {
      if (!this._egoStageEl || !this._microCardHostEl) return;
      this._egoStageEl.empty();
      this._microCardHostEl.empty();

      const neighbors = this.getFilteredNeighbors(snap);
      if (this.selectedNeighborIndex >= neighbors.length) {
        this.selectedNeighborIndex = 0;
      }

      const theme = this.isLightTheme() ? "light" : "dark";
      const svgRes = CommandCenterCore.renderMiniEgoConstellationSVG(snap, {
        width: 288,
        height: neighbors.length > 5 ? 204 : 186,
        selectedIndex: this.selectedNeighborIndex,
        theme,
        neighborsOverride: neighbors,
        maxVisible: Math.max(5, neighbors.length),
      });
      const svgNode = mountSvgStringSafely(this._egoStageEl, svgRes.svg);
      if (svgNode) {
        const handleSelectEvent = (ev) => {
          const hit = ev.target && typeof ev.target.closest === "function"
            ? ev.target.closest("[data-neighbor-index]")
            : null;
          if (!hit) return;
          const idx = Number(hit.getAttribute("data-neighbor-index"));
          if (Number.isFinite(idx) && idx >= 0 && idx < neighbors.length) {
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
          } else if (ev.key === "ArrowRight" && neighbors.length > 1) {
            ev.preventDefault();
            this.selectedNeighborIndex = (this.selectedNeighborIndex + 1) % neighbors.length;
            this.renderEgoInteractiveRegion(snap);
          } else if (ev.key === "ArrowLeft" && neighbors.length > 1) {
            ev.preventDefault();
            this.selectedNeighborIndex = (this.selectedNeighborIndex - 1 + neighbors.length) % neighbors.length;
            this.renderEgoInteractiveRegion(snap);
          }
        });
      }

      if (!neighbors.length) {
        this._microCardHostEl.createDiv({
          cls: "tpt-radar-muted",
          text:
            this.selectedEdgeKind !== "all"
              ? "No neighbor edges match this filter. Click All to inspect the full local ego graph."
              : "Click 🌌 Expand below to map cross-corpus Swanson Bridges, Dialectical Clashes, and Gap → Finding pairs.",
        });
        return;
      }

      const nb = neighbors[Math.max(0, Math.min(neighbors.length - 1, this.selectedNeighborIndex))];
      if (!nb) return;

      const micro = this._microCardHostEl.createDiv({ cls: "tpt-radar-micro-card" });
      setCssVar(micro, "--tpt-edge-color", nb.color || "#38BDF8");

      const mHead = micro.createDiv({ cls: "tpt-radar-micro-head" });
      const mHeadLeft = mHead.createDiv({ cls: "tpt-radar-pills" });
      mHeadLeft.createSpan({ cls: "tpt-radar-micro-type", text: nb.edgeType || "Neighbor" });
      if (Number.isFinite(Number(nb.score)) && Number(nb.score) > 0) {
        mHeadLeft.createSpan({
          cls: "tpt-radar-badge is-mono",
          text: `${Math.round(Number(nb.score) * 100)}%`,
        });
      }
      const keySpan = mHead.createSpan({ cls: "tpt-radar-micro-key", text: nb.label || nb.citekey || nb.title });
      setCssVar(keySpan, "--tpt-edge-color", nb.color || "#38BDF8");

      if (neighbors.length > 1) {
        const nav = micro.createDiv({ cls: "tpt-radar-micro-nav" });
        const prevBtn = nav.createEl("button", { cls: "tpt-radar-icon-btn", text: "‹" });
        prevBtn.type = "button";
        setObsTip(prevBtn, "Previous neighbor");
        prevBtn.addEventListener("click", () => {
          this.selectedNeighborIndex = (this.selectedNeighborIndex - 1 + neighbors.length) % neighbors.length;
          this.renderEgoInteractiveRegion(snap);
        });
        nav.createSpan({
          cls: "tpt-radar-muted",
          text: `${this.selectedNeighborIndex + 1} / ${neighbors.length}`,
        });
        const nextBtn = nav.createEl("button", { cls: "tpt-radar-icon-btn", text: "›" });
        nextBtn.type = "button";
        setObsTip(nextBtn, "Next neighbor");
        nextBtn.addEventListener("click", () => {
          this.selectedNeighborIndex = (this.selectedNeighborIndex + 1) % neighbors.length;
          this.renderEgoInteractiveRegion(snap);
        });
      }

      if (nb.pivot || nb.summary) {
        micro.createDiv({
          cls: "tpt-radar-micro-pivot",
          text: nb.pivot ? `Pivot: ${nb.pivot}` : nb.summary,
        });
      }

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

      const copyPairBtn = mFoot.createEl("button", { cls: "tpt-radar-btn is-sm", text: "📋 Copy Pair" });
      copyPairBtn.type = "button";
      copyPairBtn.addEventListener("click", () => {
        const md =
          typeof CommandCenterCore?.formatRadarNeighborComparisonMD === "function"
            ? CommandCenterCore.formatRadarNeighborComparisonMD(snap, nb)
            : `**${nb.edgeType || "Neighbor"}:** ${snap.displayLabel} ↔ ${nb.label}`;
        copyTextSafely(md, "Copied comparison pair.", this.contentEl?.ownerDocument);
      });

      const hasConstellation =
        nb.source === "constellation" ||
        Boolean(this.plugin?.app?.plugins?.plugins?.["taxonomy-constellation"]);
      if (hasConstellation) {
        const focusBtn = mFoot.createEl("button", { cls: "tpt-radar-btn is-sm is-violet", text: "🌌 Inspect Edge" });
        focusBtn.type = "button";
        focusBtn.addEventListener("click", async () => {
          await this.plugin.openPaperInConstellation(nb, null);
        });
      }
    }

    resolveTargetMarkdownForAction(snap, activeFile) {
      if (activeFile instanceof TFile && String(activeFile.extension || "").toLowerCase() === "md" && !/\.excalidraw\.md$/i.test(activeFile.path)) {
        return activeFile;
      }
      if (snap && snap.path) {
        const f = this.app?.vault?.getAbstractFileByPath?.(snap.path);
        if (f instanceof TFile && String(f.extension || "").toLowerCase() === "md" && !/\.excalidraw\.md$/i.test(f.path)) {
          return f;
        }
      }
      return null;
    }
  };
}

if (typeof module === "object" && module && module.exports) {
  module.exports = { createResearchRadarViewClass };
}
