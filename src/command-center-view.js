/* Researcher Suite Command Center — Obsidian ItemView (MIT).
 * Safe Obsidian DOM helpers only; modern workspace leaf API; zero Node fs/fetch/zlib; custom dark tooltips.
 */
"use strict";

function createCommandCenterViewClass(deps) {
  const {
    ItemView,
    Notice,
    TFile,
    TriageCore,
    CommandCenterCore,
    setCssVar,
    setObsTip,
    VIEW_TYPE_COMMAND_CENTER,
  } = deps;

  class CommandCenterView extends ItemView {
    constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
      this.activeTab = "objectives"; // "objectives" | "packs" | "palettes" | "share" | "cockpit"
      this.searchQuery = "";
      this.objFilter = "all"; // "all" | "batch" | "constellation" | "archived" | "drifted"
      this.packFilter = "all"; // "all" | "saved" | "builtin" | "vault"
      this.editingObjectiveId = null;
      this.editingDraft = null;
      this.editingIsNew = false;
      this.showRubricPreview = false;
      this.showSavePackBar = false;
      this.showSavePaletteBar = false;
      this.shareTargetKey = "workspace"; // "workspace" | "pack:<id>" | "obj:<id>"
      this.shareFormat = "zip"; // "zip" | "md" | "qdc" | "html"
      this.shareIncludeQdc = true;
      this.shareIncludeHtml = true;
      this.shareIncludeJson = true;
      this.diffResult = null;
      this.diffSelectedKeys = new Set();
      this.diffRawInput = "";
      this.zoteroPing = { status: "idle", label: "Checking Zotero Desktop…", itemCount: 0 };
      this.corpusSaturation = [];
      this.corpusStats = { paperCount: 0, passageCount: 0, tier1Count: 0 };
      this.vaultPacks = [];
      this._unsubscribeChange = null;
      this._unsubscribeRegistry = null;
      this._pendingScrollReset = false;
    }

    getViewType() {
      return VIEW_TYPE_COMMAND_CENTER;
    }

    getDisplayText() {
      return "Researcher Suite Command Center";
    }

    getIcon() {
      return "sliders-horizontal";
    }

    async onOpen() {
      this._unsubscribeChange = this.plugin.onCommandCenterChange(() => {
        this.refreshDataAndRender({ rescanVault: false });
      });
      const reg = this.plugin.getSuiteRegistry();
      if (reg && typeof reg.subscribe === "function") {
        this._unsubscribeRegistry = reg.subscribe(() => this.render());
      }
      await this.refreshDataAndRender({ rescanVault: true, pingZotero: true });
    }

    async onClose() {
      if (typeof this._unsubscribeChange === "function") {
        this._unsubscribeChange();
        this._unsubscribeChange = null;
      }
      if (typeof this._unsubscribeRegistry === "function") {
        this._unsubscribeRegistry();
        this._unsubscribeRegistry = null;
      }
      this.contentEl.empty();
    }

    selectTab(tabId) {
      if (["objectives", "packs", "palettes", "share", "cockpit"].includes(tabId)) {
        this.activeTab = tabId;
        this._pendingScrollReset = true;
        this.render();
      }
    }

    async refreshDataAndRender({ rescanVault = true, pingZotero = false } = {}) {
      if (rescanVault) {
        try {
          const scan = await this.plugin.scanVaultCorpusForSaturation();
          this.corpusSaturation = scan.saturation || [];
          this.corpusStats = scan.corpusStats || { paperCount: 0, passageCount: 0, tier1Count: 0 };
        } catch (_) {
          this.corpusSaturation = [];
        }
        try {
          this.vaultPacks = await this.plugin.discoverVaultMethodologyPacks();
        } catch (_) {
          this.vaultPacks = [];
        }
      } else {
        // Recompute saturation instantaneously against cached corpus items if objectives changed
        try {
          const cachedItems = this.plugin._lastCorpusSaturationItems || [];
          this.corpusSaturation = CommandCenterCore.computeObjectiveSaturation(
            this.plugin.settings.researchProfiles || [],
            cachedItems
          );
        } catch (_) {}
      }
      this.render();
      if (pingZotero) {
        this.runZoteroPing();
      }
    }

    async runZoteroPing() {
      this.zoteroPing = { status: "checking", label: "Pinging localhost:23119…", itemCount: 0 };
      if (this.activeTab === "cockpit") this.render();
      const res = await this.plugin.pingZoteroLocalApi();
      this.zoteroPing = res;
      if (this.activeTab === "cockpit") this.render();
    }

    makeDotEl(parent, hex, extraCls = "") {
      const clean = CommandCenterCore.validHex(hex, "#888888");
      const whiteCls = CommandCenterCore.isNearWhiteHex(clean) ? " is-white-dot" : "";
      const dot = parent.createSpan({
        cls: `tpt-cc-dot${whiteCls}${extraCls ? " " + extraCls : ""}`,
        text: "●",
      });
      setCssVar(dot, "--tpt-cc-dot-color", clean);
      return dot;
    }

    makeDotRibbon(parent, slots) {
      const rib = parent.createSpan({ cls: "tpt-cc-dot-ribbon" });
      for (const s of CommandCenterCore.normalizePaletteSlots(slots)) {
        const dot = this.makeDotEl(rib, s.hex);
        setObsTip(dot, `Slot ${s.num}: ${s.name}${s.label ? " — " + s.label : ""} (${s.hex})`);
      }
      return rib;
    }

    getUnifiedPacks() {
      const builtin =
        typeof TriageCore.getBuiltinDisciplinePacks === "function"
          ? TriageCore.getBuiltinDisciplinePacks()
          : TriageCore.BUILTIN_DISCIPLINE_PACKS || [];
      return CommandCenterCore.listUnifiedPacks({
        savedPacks: this.plugin.settings.savedPacks || [],
        vaultPacks: this.vaultPacks || [],
        builtinPacks: builtin,
      });
    }

    getPeerPaletteDrift() {
      const activeTax = this.plugin.resolveActiveTaxonomy();
      const peers = this.plugin.getSuitePalettePeers();
      return CommandCenterCore.computeSuitePaletteDrift(activeTax.slots, peers);
    }

    render() {
      const { contentEl } = this;
      if (!contentEl) return;

      const savedTableScrolls = this._pendingScrollReset
        ? []
        : Array.from(contentEl.querySelectorAll(".tpt-cc-table-wrap")).map((el) => ({
            top: el.scrollTop,
            left: el.scrollLeft,
          }));
      const prevBody = contentEl.querySelector(".tpt-cc-body-scroll");
      const savedBodyTop = this._pendingScrollReset || !prevBody ? 0 : prevBody.scrollTop;
      this._pendingScrollReset = false;

      contentEl.empty();
      contentEl.addClass("tpt-cc-root");

      const profiles = CommandCenterCore.normalizeCommandCenterObjectives(
        this.plugin.settings.researchProfiles || []
      );
      const activeProfiles = profiles.filter((p) => !p.archived);
      const armedCount = activeProfiles.filter((p) => p.enabledInBatch !== false).length;
      const packs = this.getUnifiedPacks();
      const savedPalettes = Array.isArray(this.plugin.settings.savedPalettes)
        ? this.plugin.settings.savedPalettes
        : [];
      const snapshots = Array.isArray(this.plugin.settings.workspaceSnapshots)
        ? this.plugin.settings.workspaceSnapshots
        : [];
      const driftInfo = this.getPeerPaletteDrift();
      const driftedObjCount = activeProfiles.filter((p) => CommandCenterCore.isObjectiveDrifted(p)).length;
      const totalDrift = driftInfo.driftedCount + driftedObjCount;

      // ── 1. Top Cockpit Header (Vault-Fleet-Sync grammar) ──────────────────
      const header = contentEl.createDiv({ cls: "tpt-cc-header" });
      const titleBlock = header.createDiv({ cls: "tpt-cc-title-block" });
      titleBlock.createEl("h2", { text: "Researcher Suite Command Center" });
      const kpiText = `${activeProfiles.length} objective${activeProfiles.length === 1 ? "" : "s"} · ${armedCount} armed · ${packs.length} packs · ${totalDrift} drift`;
      const kpiBadge = titleBlock.createSpan({
        cls: totalDrift > 0 ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge tpt-cc-badge-ok",
        text: kpiText,
      });
      setObsTip(
        kpiBadge,
        `${activeProfiles.length} active Research Objectives (${armedCount} armed in Batch Queue), ${packs.length} Methodology Packs, ${driftInfo.driftedCount} drifted suite plugin(s), ${driftedObjCount} objective(s) with unsaved Vault .md edits`
      );

      const headerActions = header.createDiv({ cls: "tpt-cc-btn-row" });

      const newObjBtn = headerActions.createEl("button", {
        cls: "tpt-cc-btn",
        text: "+ New Objective",
      });
      setObsTip(newObjBtn, "Author a new Research Objective with structured analytical lenses right inside the Command Center");
      newObjBtn.addEventListener("click", () => {
        this.activeTab = "objectives";
        this.openObjectiveStudio(null);
      });

      const savePackBtn = headerActions.createEl("button", {
        cls: "tpt-cc-btn",
        text: "📸 Save Current as Pack",
      });
      setObsTip(savePackBtn, "Snapshot your active 9-slot palette, Research Objectives, and Batch output defaults into a reusable Study Pack");
      savePackBtn.addEventListener("click", () => {
        this.activeTab = "packs";
        this.showSavePackBar = true;
        this.render();
      });

      if (snapshots.length > 0) {
        const restoreBtn = headerActions.createEl("button", {
          cls: "tpt-cc-btn",
          text: `↩ Restore Snapshot (${snapshots.length})`,
        });
        setObsTip(restoreBtn, `Restore previous workspace state: ${snapshots[0].label}`);
        restoreBtn.addEventListener("click", async () => {
          const res = await this.plugin.restoreWorkspaceSnapshotById(snapshots[0].id);
          if (res) {
            new Notice(`↩ Restored workspace snapshot: ${res.restoredSnapshot.label}`);
            await this.refreshDataAndRender({ rescanVault: false });
          }
        });
      }

      const shareCta = headerActions.createEl("button", {
        cls: "mod-cta",
        text: "📤 Share Kit…",
      });
      setObsTip(shareCta, "Package a privacy-scrubbed Colleague Share Kit (.zip / .md / .qdc / OLED .html), Diff a co-author pack, or copy Methods transparency boilerplate");
      shareCta.addEventListener("click", () => {
        this.activeTab = "share";
        this._pendingScrollReset = true;
        this.render();
      });

      // ── 2. Segmented Horizontal Tab Bar ───────────────────────────────────
      const nav = contentEl.createDiv({ cls: "tpt-cc-tabs" });
      const tabs = [
        { id: "objectives", label: `🎯 Research Objectives (${activeProfiles.length})` },
        { id: "packs", label: `📦 Methodology Packs (${packs.length})` },
        { id: "palettes", label: `🎨 Taxonomy Palettes (${savedPalettes.length + 1})` },
        { id: "share", label: "📤 Colleague Share, Diff & Methods" },
        { id: "cockpit", label: "🛰️ Suite Cockpit & Launchpad" },
      ];
      for (const tab of tabs) {
        const btn = nav.createEl("button", {
          cls: `tpt-cc-tab-btn${this.activeTab === tab.id ? " is-active" : ""}`,
          text: tab.label,
        });
        btn.addEventListener("click", () => {
          this.activeTab = tab.id;
          this._pendingScrollReset = true;
          this.render();
        });
      }

      // ── 3. Tab Body ───────────────────────────────────────────────────────
      const isMatrixTab = this.activeTab === "objectives" || this.activeTab === "packs";
      const body = contentEl.createDiv({
        cls: isMatrixTab ? "tpt-cc-body tpt-cc-body-matrix" : "tpt-cc-body tpt-cc-body-scroll",
      });

      if (this.activeTab === "objectives") {
        this.renderObjectivesTab(body, profiles);
      } else if (this.activeTab === "packs") {
        this.renderPacksTab(body, packs, snapshots);
      } else if (this.activeTab === "palettes") {
        this.renderPalettesTab(body, savedPalettes, driftInfo);
      } else if (this.activeTab === "share") {
        this.renderShareDiffMethodsTab(body, profiles, packs);
      } else {
        this.renderCockpitTab(body, driftInfo);
      }

      if (!isMatrixTab && savedBodyTop > 0) {
        body.scrollTop = savedBodyTop;
      }
      if (savedTableScrolls.length > 0) {
        const nextTables = contentEl.querySelectorAll(".tpt-cc-table-wrap");
        nextTables.forEach((el, idx) => {
          const saved = savedTableScrolls[idx];
          if (saved) {
            el.scrollTop = saved.top;
            el.scrollLeft = saved.left;
          }
        });
      }
    }

    // ── TAB 1: RESEARCH OBJECTIVES MATRIX + INLINE STUDIO ────────────────────

    openObjectiveStudio(profile) {
      if (profile) {
        this.editingIsNew = false;
        this.editingObjectiveId = profile.id;
        this.editingDraft = JSON.parse(JSON.stringify(profile));
      } else {
        this.editingIsNew = true;
        const newId = `prof_${Date.now().toString(36)}`;
        this.editingObjectiveId = newId;
        this.editingDraft = CommandCenterCore.normalizeCommandCenterObjective({
          id: newId,
          name: "",
          color: CommandCenterCore.OBJECTIVE_COLOR_SWATCHES[
            (this.plugin.settings.researchProfiles || []).length %
              CommandCenterCore.OBJECTIVE_COLOR_SWATCHES.length
          ],
          studyTag: "",
          version: "1.0",
          objective: "",
          contextBrief: "",
          lensEntries: [],
          sources: [],
          enabled: true,
          enabledInBatch: true,
          enabledInPreview: true,
          enabledInConstellation: true,
        });
      }
      this.showRubricPreview = false;
      this.render();
    }

    renderObjectivesTab(container, profiles) {
      // Filter bar
      const bar = container.createDiv({ cls: "tpt-cc-filter-bar" });
      const search = bar.createEl("input", {
        type: "search",
        cls: "tpt-cc-search-input",
        placeholder: "Filter objectives, tags, or lenses…",
      });
      search.value = this.searchQuery;
      search.addEventListener("input", () => {
        this.searchQuery = search.value;
        this.renderObjectivesMatrixBody(matrixHost, profiles);
      });

      const pills = bar.createDiv({ cls: "tpt-cc-pill-group" });
      const filterOpts = [
        { id: "all", label: "All active" },
        { id: "batch", label: "Armed in Batch" },
        { id: "constellation", label: "Track A Constellation" },
        { id: "drifted", label: "Unsaved / Drifted" },
        { id: "archived", label: `Archived (${profiles.filter((p) => p.archived).length})` },
      ];
      for (const opt of filterOpts) {
        const pBtn = pills.createEl("button", {
          cls: `tpt-cc-pill${this.objFilter === opt.id ? " is-active" : ""}`,
          text: opt.label,
        });
        pBtn.addEventListener("click", () => {
          this.objFilter = opt.id;
          this.render();
        });
      }

      bar.createSpan({
        cls: "tpt-cc-hint",
        text: "Tip: Click any target pill to toggle Batch, Preview, or Constellation Track A arming instantaneously.",
      });

      // Split layout: matrix + optional inline slide-over authoring studio
      const split = container.createDiv({
        cls: this.editingDraft ? "tpt-cc-split has-studio" : "tpt-cc-split",
      });
      const matrixHost = split.createDiv({ cls: "tpt-cc-matrix-pane" });
      this.renderObjectivesMatrixBody(matrixHost, profiles);

      if (this.editingDraft) {
        const studioHost = split.createDiv({ cls: "tpt-cc-studio-pane" });
        this.renderObjectiveAuthoringStudio(studioHost);
      }
    }

    renderObjectivesMatrixBody(host, profiles) {
      host.empty();
      const q = this.searchQuery.trim().toLowerCase();
      const satById = new Map((this.corpusSaturation || []).map((s) => [String(s.objectiveId), s]));

      const filtered = profiles.filter((p) => {
        if (this.objFilter === "archived") {
          if (!p.archived) return false;
        } else {
          if (p.archived) return false;
          if (this.objFilter === "batch" && !p.enabledInBatch) return false;
          if (this.objFilter === "constellation" && !p.enabledInConstellation) return false;
          if (this.objFilter === "drifted" && !CommandCenterCore.isObjectiveDrifted(p)) return false;
        }
        if (q) {
          const hay = `${p.name} ${p.studyTag} ${p.objective} ${(p.lenses || []).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (!filtered.length) {
        const empty = host.createDiv({ cls: "tpt-cc-empty" });
        empty.createDiv({
          text:
            profiles.length === 0
              ? "No Research Objectives configured yet. Click “+ New Objective” above or install a Discipline Preset from Methodology Packs."
              : "No Research Objectives match the active filter.",
        });
        return;
      }

      const wrap = host.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Research Objective" });
      hr.createEl("th", { text: "Batch Queue" });
      hr.createEl("th", { text: "Single Preview" });
      hr.createEl("th", { text: "Constellation" });
      hr.createEl("th", { text: "Vault .md" });
      hr.createEl("th", { text: "Saturation" });
      hr.createEl("th", { text: "Row actions" });

      const tbody = table.createEl("tbody");
      for (const prof of filtered) {
        const tr = tbody.createEl("tr", {
          cls: this.editingObjectiveId === prof.id ? "is-selected-row" : "",
        });
        const drifted = CommandCenterCore.isObjectiveDrifted(prof);
        const hasSavedHash = Boolean(prof.lastSavedHash);

        // Col 1: Meta
        const metaTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const titleLine = metaTd.createDiv({ cls: "tpt-cc-title-line" });
        this.makeDotEl(titleLine, prof.color);
        titleLine.createSpan({ cls: "tpt-cc-item-name", text: prof.name });
        if (prof.studyTag) {
          titleLine.createSpan({ cls: "tpt-cc-item-id", text: prof.studyTag });
        }
        titleLine.createSpan({ cls: "tpt-cc-item-id", text: `v${prof.version || "1.0"}` });
        if (drifted && !prof.archived) {
          const dDot = titleLine.createSpan({ cls: "tpt-cc-dot-drift" });
          setObsTip(
            dDot,
            hasSavedHash
              ? "Modified since last Vault .md save — click the Vault .md pill to sync"
              : "Not yet saved as a standalone Vault .md note"
          );
        }
        const subText = prof.objective
          ? prof.objective
          : `${prof.lensEntries.length} analytical lens${prof.lensEntries.length === 1 ? "" : "es"}`;
        metaTd.createDiv({ cls: "tpt-cc-item-desc", text: subText });

        const toggleField = async (field) => {
          const list = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles);
          const item = list.find((x) => x.id === prof.id);
          if (!item || item.archived) return;
          item[field] = !item[field];
          item.enabled = Boolean(item.enabledInBatch || item.enabledInPreview || item.enabledInConstellation);
          item.updatedAt = new Date().toISOString();
          this.plugin.settings.researchProfiles = list;
          await this.plugin.saveSettings();
          this.plugin.syncBodyCssVars();
          this.plugin.notifyCommandCenterChanged(`objective-toggle:${field}`);
        };

        // Col 2: Batch Queue
        const batchTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const batchPill = batchTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${prof.enabledInBatch ? "is-ok" : "is-disabled"}`,
          text: prof.enabledInBatch ? "✓ Armed" : "○ Off",
        });
        setObsTip(batchPill, "Toggle whether this objective is armed by default in Batch Triage Queue");
        batchPill.addEventListener("click", () => toggleField("enabledInBatch"));

        // Col 3: Single Preview
        const prevTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const prevPill = prevTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${prof.enabledInPreview ? "is-ok" : "is-disabled"}`,
          text: prof.enabledInPreview ? "✓ Default" : "○ Off",
        });
        setObsTip(prevPill, "Toggle whether this objective is pre-checked in single-paper Triage Preview");
        prevPill.addEventListener("click", () => toggleField("enabledInPreview"));

        // Col 4: Constellation (Track A vs Epoché)
        const conTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const conPill = conTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${prof.enabledInConstellation ? "is-ok" : "is-disabled"}`,
          text: prof.enabledInConstellation ? "✓ Track A" : "○ Epoché",
        });
        setObsTip(
          conPill,
          prof.enabledInConstellation
            ? "Armed for Taxonomy Constellation Track A (Objective-Guided synthesis) — click to bracket (Epoché)"
            : "Bracketed out of Taxonomy Constellation Track A — click to arm"
        );
        conPill.addEventListener("click", () => toggleField("enabledInConstellation"));

        // Col 5: Vault .md sync pill
        const mdTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const mdPillCls = !hasSavedHash ? "is-missing" : drifted ? "is-outdated" : "is-ok";
        const mdPillTxt = !hasSavedHash ? "+ Save .md" : drifted ? "● Modified" : "✓ Saved";
        const mdPill = mdTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${mdPillCls}`,
          text: mdPillTxt,
        });
        setObsTip(mdPill, "Write or update this reloadable Research Objective .md note inside your objectives folder");
        mdPill.addEventListener("click", async () => {
          await this.plugin.saveObjectiveMarkdown(prof, { openAfter: false });
          const list = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles);
          const item = list.find((x) => x.id === prof.id);
          if (item) {
            item.lastSavedHash = CommandCenterCore.computeObjectiveContentHash(item);
            this.plugin.settings.researchProfiles = list;
            await this.plugin.saveSettings();
          }
          this.render();
        });

        // Col 6: Live Evidence Saturation telemetry
        const satTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const sat = satById.get(prof.id) || {
          paperCount: 0,
          passageCount: 0,
          coveredLenses: 0,
          totalLenses: prof.lensEntries.length,
          uncoveredLenses: prof.lensEntries.map((l) => l.name),
          saturationPct: 0,
          tier1Count: 0,
          status: "unstarted",
        };
        const satCls =
          sat.status === "saturated"
            ? "is-ok"
            : sat.status === "growing"
            ? "is-info"
            : sat.status === "gap"
            ? "is-outdated"
            : "is-disabled";
        const satText =
          sat.paperCount === 0
            ? `0 papers · 0/${sat.totalLenses}L`
            : `${sat.paperCount}p · ${sat.passageCount}q · ${sat.coveredLenses}/${sat.totalLenses}L`;
        const satBadge = satTd.createSpan({ cls: `tpt-cc-sat-pill ${satCls}`, text: satText });
        setObsTip(
          satBadge,
          `Status: ${sat.status} (${sat.saturationPct}%) · ${sat.paperCount} paper(s), ${sat.passageCount} passage(s), ${sat.tier1Count} Tier 1` +
            (sat.uncoveredLenses.length ? `\nUncovered lenses: ${sat.uncoveredLenses.join(", ")}` : "\nAll lenses covered!")
        );

        // Col 7: Row actions
        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });

        const bBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Broadcast →" });
        setObsTip(bBtn, "Sync active objectives & palette to Taxonomy Constellation and companion Researcher Suite plugins");
        bBtn.addEventListener("click", async () => {
          const n = await this.plugin.broadcastPaletteToSuite(this.plugin.resolveActiveTaxonomy().slots);
          new Notice(`Broadcast “${prof.name}” & active taxonomy to ${n} suite plugin(s).`);
          this.render();
        });

        const editBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Edit" });
        setObsTip(editBtn, "Open inline Objective Authoring Studio");
        editBtn.addEventListener("click", () => this.openObjectiveStudio(prof));

        const shBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Share 📤" });
        setObsTip(shBtn, "Open Colleague Share Kit builder pre-selected for this objective");
        shBtn.addEventListener("click", () => {
          this.shareTargetKey = `obj:${prof.id}`;
          this.activeTab = "share";
          this.render();
        });
      }
    }

    renderObjectiveAuthoringStudio(pane) {
      const draft = this.editingDraft;
      if (!draft) return;

      const top = pane.createDiv({ cls: "tpt-cc-studio-head" });
      const titleWrap = top.createDiv({ cls: "tpt-cc-title-line" });
      this.makeDotEl(titleWrap, draft.color);
      titleWrap.createEl("h3", {
        text: this.editingIsNew ? "New Research Objective" : `Edit: ${draft.name || "Objective"}`,
      });
      const closeBtn = top.createEl("button", { cls: "tpt-cc-mini-btn", text: "✕" });
      setObsTip(closeBtn, "Close authoring studio");
      closeBtn.addEventListener("click", () => {
        this.editingDraft = null;
        this.editingObjectiveId = null;
        this.render();
      });

      const scroll = pane.createDiv({ cls: "tpt-cc-studio-body" });

      // Swatch picker row
      const swatchRow = scroll.createDiv({ cls: "tpt-cc-field-group" });
      swatchRow.createDiv({ cls: "tpt-cc-field-label", text: "Accent Color" });
      const swatches = swatchRow.createDiv({ cls: "tpt-cc-swatch-row" });
      for (const hex of CommandCenterCore.OBJECTIVE_COLOR_SWATCHES) {
        const sw = swatches.createEl("button", {
          cls: `tpt-cc-swatch-btn${CommandCenterCore.validHex(draft.color) === hex ? " is-active" : ""}`,
        });
        setCssVar(sw, "--tpt-cc-dot-color", hex);
        setObsTip(sw, `Pick ${hex}`);
        sw.addEventListener("click", () => {
          draft.color = hex;
          this.render();
        });
      }
      const colorInput = swatches.createEl("input", { type: "color", cls: "tpt-cc-color-input" });
      colorInput.value = CommandCenterCore.validHex(draft.color, "#FFD400");
      colorInput.addEventListener("change", () => {
        draft.color = CommandCenterCore.validHex(colorInput.value, "#FFD400");
        this.render();
      });

      // Title, Study Tag & Version row
      const metaGrid = scroll.createDiv({ cls: "tpt-cc-studio-grid" });
      const titleFg = metaGrid.createDiv({ cls: "tpt-cc-field-group" });
      titleFg.createDiv({ cls: "tpt-cc-field-label", text: "Objective Title" });
      const titleInput = titleFg.createEl("input", {
        type: "text",
        cls: "tpt-cc-input",
        placeholder: "e.g., Algorithmic Trust & Provenance",
      });
      titleInput.value = draft.name || "";
      titleInput.addEventListener("input", () => {
        draft.name = titleInput.value;
      });

      const tagFg = metaGrid.createDiv({ cls: "tpt-cc-field-group" });
      tagFg.createDiv({ cls: "tpt-cc-field-label", text: "Study Tag & Version" });
      const tagRow = tagFg.createDiv({ cls: "tpt-cc-btn-row" });
      const tagInput = tagRow.createEl("input", {
        type: "text",
        cls: "tpt-cc-input tpt-cc-tag-input",
        placeholder: "Chapter 2 / Paper 1",
      });
      tagInput.value = draft.studyTag || "";
      tagInput.addEventListener("input", () => {
        draft.studyTag = tagInput.value;
      });
      const verBadge = tagRow.createSpan({ cls: "tpt-cc-item-id", text: `v${draft.version || "1.0"}` });
      const bumpBtn = tagRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Version +0.1" });
      setObsTip(bumpBtn, "Increment objective version by +0.1 for transparent methodological versioning");
      bumpBtn.addEventListener("click", () => {
        draft.version = CommandCenterCore.bumpSemverMinor(draft.version || "1.0");
        verBadge.setText(`v${draft.version}`);
      });

      // Overarching Objective Prose
      const objFg = scroll.createDiv({ cls: "tpt-cc-field-group" });
      objFg.createDiv({ cls: "tpt-cc-field-label", text: "Research Objective / Guiding Framework" });
      const objTa = objFg.createEl("textarea", {
        cls: "tpt-cc-textarea",
        placeholder: "Describe what you are examining and what makes a passage relevant to this study…",
      });
      objTa.value = draft.objective || "";
      objTa.rows = 3;
      objTa.addEventListener("input", () => {
        draft.objective = objTa.value;
      });

      // Structured Analytical Lenses Editor (add / edit / delete / ↑↓ reorder)
      const lensFg = scroll.createDiv({ cls: "tpt-cc-field-group" });
      const lensHead = lensFg.createDiv({ cls: "tpt-cc-field-head" });
      lensHead.createDiv({
        cls: "tpt-cc-field-label",
        text: `Structured Analytical Lenses (${(draft.lensEntries || []).length})`,
      });
      const addLensBtn = lensHead.createEl("button", { cls: "tpt-cc-mini-btn", text: "+ Add Lens" });
      addLensBtn.addEventListener("click", () => {
        if (!Array.isArray(draft.lensEntries)) draft.lensEntries = [];
        draft.lensEntries.push({ name: "", description: "" });
        this.render();
      });

      const lensList = lensFg.createDiv({ cls: "tpt-cc-lens-editor" });
      const entries = Array.isArray(draft.lensEntries) ? draft.lensEntries : (draft.lensEntries = []);
      if (!entries.length) {
        lensList.createDiv({
          cls: "tpt-cc-muted",
          text: "No lenses yet — click “+ Add Lens” or synthesize from Framework Sources below.",
        });
      }
      entries.forEach((lens, idx) => {
        const row = lensList.createDiv({ cls: "tpt-cc-lens-row" });
        const nIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input tpt-cc-lens-name",
          placeholder: "Lens name",
        });
        nIn.value = lens.name || "";
        nIn.addEventListener("input", () => {
          lens.name = nIn.value;
        });

        const dIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input tpt-cc-lens-desc",
          placeholder: "Operational definition — what evidence or tension to surface",
        });
        dIn.value = lens.description || "";
        dIn.addEventListener("input", () => {
          lens.description = dIn.value;
        });

        const mvUp = row.createEl("button", { cls: "tpt-cc-mini-btn", text: "↑" });
        mvUp.disabled = idx === 0;
        setObsTip(mvUp, "Move lens up");
        mvUp.addEventListener("click", () => {
          if (idx > 0) {
            const tmp = entries[idx - 1];
            entries[idx - 1] = entries[idx];
            entries[idx] = tmp;
            this.render();
          }
        });

        const mvDn = row.createEl("button", { cls: "tpt-cc-mini-btn", text: "↓" });
        mvDn.disabled = idx === entries.length - 1;
        setObsTip(mvDn, "Move lens down");
        mvDn.addEventListener("click", () => {
          if (idx < entries.length - 1) {
            const tmp = entries[idx + 1];
            entries[idx + 1] = entries[idx];
            entries[idx] = tmp;
            this.render();
          }
        });

        const rmBtn = row.createEl("button", { cls: "tpt-cc-mini-btn tpt-cc-btn-danger", text: "×" });
        setObsTip(rmBtn, "Remove lens");
        rmBtn.addEventListener("click", () => {
          entries.splice(idx, 1);
          this.render();
        });
      });

      // Framework Sources & LLM Primer
      const srcFg = scroll.createDiv({ cls: "tpt-cc-field-group" });
      srcFg.createDiv({
        cls: "tpt-cc-field-label",
        text: `Framework Sources (${(draft.sources || []).length})`,
      });
      const srcChips = srcFg.createDiv({ cls: "tpt-cc-source-chips" });
      for (let i = 0; i < (draft.sources || []).length; i++) {
        const s = draft.sources[i];
        const chip = srcChips.createSpan({ cls: "tpt-cc-source-chip" });
        chip.createSpan({ text: s.title || s.path || s.key });
        const xBtn = chip.createEl("button", { cls: "tpt-cc-chip-x", text: "×" });
        xBtn.addEventListener("click", () => {
          draft.sources.splice(i, 1);
          this.render();
        });
      }

      const srcBtns = srcFg.createDiv({ cls: "tpt-cc-btn-row" });
      const addNoteBtn = srcBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "+ Vault Note…" });
      addNoteBtn.addEventListener("click", () => {
        this.plugin.openProfileVaultSourcePicker(draft, () => this.render());
      });

      const addZotBtn = srcBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "+ Zotero Item…" });
      setObsTip(addZotBtn, "Search Zotero Desktop (http://localhost:23119) and attach reference sources");
      addZotBtn.addEventListener("click", () => {
        this.plugin.openProfileZoteroSourcePicker(draft, () => this.render());
      });

      const synthBtn = srcBtns.createEl("button", {
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: "✨ Synthesize Framework Primer",
      });
      setObsTip(synthBtn, "Use your configured BYOK or local LLM to distill attached sources into a compact Primed Framework Brief + suggested lenses");
      synthBtn.addEventListener("click", async () => {
        synthBtn.disabled = true;
        synthBtn.setText("Synthesizing…");
        try {
          const res = await this.plugin.distillProfileFrameworkBrief(draft);
          if (res.contextBrief) draft.contextBrief = res.contextBrief;
          if (res.suggestedLenses && res.suggestedLenses.length && !(draft.lensEntries || []).filter((l) => l.name).length) {
            draft.lensEntries = res.suggestedLenses;
          }
          new Notice("✨ Synthesized Primed Framework Brief.");
          this.render();
        } catch (e) {
          new Notice(`Framework synthesis failed: ${e.message}`);
          synthBtn.disabled = false;
          synthBtn.setText("✨ Synthesize Framework Primer");
        }
      });

      // Primed Framework Brief textarea
      const briefFg = scroll.createDiv({ cls: "tpt-cc-field-group" });
      briefFg.createDiv({ cls: "tpt-cc-field-label", text: "Primed Framework Brief (Optional)" });
      const briefTa = briefFg.createEl("textarea", {
        cls: "tpt-cc-textarea",
        placeholder: "Compact theoretical construct summary injected into Pass 2 synthesis…",
      });
      briefTa.value = draft.contextBrief || "";
      briefTa.rows = 4;
      briefTa.addEventListener("input", () => {
        draft.contextBrief = briefTa.value;
      });

      // 👁️ Preview LLM Rubric toggle
      const rubRow = scroll.createDiv({ cls: "tpt-cc-field-group" });
      const rubBtn = rubRow.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: this.showRubricPreview ? "👁️ Hide LLM Rubric Preview" : "👁️ Preview LLM Rubric",
      });
      rubBtn.addEventListener("click", () => {
        this.showRubricPreview = !this.showRubricPreview;
        this.render();
      });
      if (this.showRubricPreview) {
        rubRow.createEl("pre", {
          cls: "tpt-cc-rubric-pre",
          text: CommandCenterCore.buildObjectiveRubricPreview(draft),
        });
      }

      // Studio Footer
      const foot = pane.createDiv({ cls: "tpt-cc-studio-footer" });
      const leftF = foot.createDiv({ cls: "tpt-cc-btn-row" });

      if (!this.editingIsNew) {
        const forkBtn = leftF.createEl("button", { cls: "tpt-cc-mini-btn", text: "🧬 Fork" });
        setObsTip(forkBtn, "Clone this objective into a fresh editable v1.0 fork");
        forkBtn.addEventListener("click", async () => {
          const forked = CommandCenterCore.forkObjective(draft);
          const list = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles);
          list.unshift(forked);
          this.plugin.settings.researchProfiles = list;
          await this.plugin.saveSettings();
          this.openObjectiveStudio(forked);
          new Notice(`🧬 Forked “${forked.name}”.`);
        });

        const archBtn = leftF.createEl("button", {
          cls: "tpt-cc-mini-btn",
          text: draft.archived ? "♻️ Restore" : "📦 Archive",
        });
        archBtn.addEventListener("click", async () => {
          draft.archived = !draft.archived;
          if (draft.archived) {
            draft.enabled = false;
            draft.enabledInBatch = false;
            draft.enabledInPreview = false;
            draft.enabledInConstellation = false;
          } else {
            draft.enabled = true;
            draft.enabledInBatch = true;
            draft.enabledInPreview = true;
            draft.enabledInConstellation = true;
          }
          await this.saveEditingObjective();
        });
      }

      const rightF = foot.createDiv({ cls: "tpt-cc-btn-row" });
      const cancelBtn = rightF.createEl("button", { cls: "tpt-cc-mini-btn", text: "Cancel" });
      cancelBtn.addEventListener("click", () => {
        this.editingDraft = null;
        this.editingObjectiveId = null;
        this.render();
      });

      const saveBtn = rightF.createEl("button", { cls: "mod-cta tpt-cc-mini-btn", text: "Save Objective" });
      saveBtn.addEventListener("click", () => this.saveEditingObjective());
    }

    async saveEditingObjective() {
      const draft = this.editingDraft;
      if (!draft) return;
      if (!String(draft.name || "").trim()) {
        new Notice("Give your Research Objective a title first.");
        return;
      }
      const cleanEntries = (Array.isArray(draft.lensEntries) ? draft.lensEntries : [])
        .filter((l) => l && String(l.name || "").trim())
        .map((l) => ({ name: String(l.name).trim(), description: String(l.description || "").trim() }));
      const nextObj = CommandCenterCore.normalizeCommandCenterObjective(
        Object.assign({}, draft, {
          lensEntries: cleanEntries,
          lenses: cleanEntries.map((l) => l.name),
          updatedAt: new Date().toISOString(),
        })
      );

      const list = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles);
      const idx = list.findIndex((p) => p.id === nextObj.id);
      if (idx >= 0) list[idx] = nextObj;
      else list.unshift(nextObj);

      this.plugin.settings.researchProfiles = list;
      if (!this.plugin.settings.activeResearchProfileId && !nextObj.archived) {
        this.plugin.settings.activeResearchProfileId = nextObj.id;
      }
      await this.plugin.saveSettings();
      this.plugin.syncBodyCssVars();
      this.editingDraft = null;
      this.editingObjectiveId = null;
      this.plugin.notifyCommandCenterChanged("objective-saved");
      new Notice(`Saved Research Objective “${nextObj.name}”.`);
    }

    // ── TAB 2: METHODOLOGY PACKS + AUTO-SNAPSHOTS TRAY ───────────────────────

    renderPacksTab(container, packs, snapshots) {
      if (this.showSavePackBar) {
        const card = container.createDiv({ cls: "tpt-cc-callout" });
        const row = card.createDiv({ cls: "tpt-cc-save-bar" });
        const nameIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input",
          placeholder: "Study Pack name (e.g., Dissertation Chapter 2)",
        });
        const descIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input tpt-cc-flex-grow",
          placeholder: "Short description (discipline, scope, or focus)…",
        });
        const verIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input tpt-cc-ver-input",
          placeholder: "1.0",
        });
        verIn.value = "1.0";
        const doSave = row.createEl("button", { cls: "mod-cta tpt-cc-mini-btn", text: "💾 Save Pack" });
        doSave.addEventListener("click", async () => {
          const name = String(nameIn.value || "").trim();
          if (!name) {
            new Notice("Enter a Study Pack name.");
            return;
          }
          await this.plugin.saveCurrentAsStudyPack({
            name,
            description: descIn.value,
            version: verIn.value || "1.0",
          });
          this.showSavePackBar = false;
          new Notice(`📸 Saved Study Pack “${name}”.`);
          await this.refreshDataAndRender({ rescanVault: false });
        });
        const cancelSave = row.createEl("button", { cls: "tpt-cc-mini-btn", text: "Cancel" });
        cancelSave.addEventListener("click", () => {
          this.showSavePackBar = false;
          this.render();
        });
      }

      // Filter bar
      const bar = container.createDiv({ cls: "tpt-cc-filter-bar" });
      const search = bar.createEl("input", {
        type: "search",
        cls: "tpt-cc-search-input",
        placeholder: "Filter study & discipline packs…",
      });
      search.value = this.searchQuery;
      search.addEventListener("input", () => {
        this.searchQuery = search.value;
        this.renderPacksTable(tableHost, packs);
      });

      const pills = bar.createDiv({ cls: "tpt-cc-pill-group" });
      for (const [id, label] of [
        ["all", "All packs"],
        ["saved", "My Saved"],
        ["builtin", "Built-In Presets (5)"],
        ["vault", `Vault .md (${packs.filter((p) => p.origin === "vault").length})`],
      ]) {
        const b = pills.createEl("button", {
          cls: `tpt-cc-pill${this.packFilter === id ? " is-active" : ""}`,
          text: label,
        });
        b.addEventListener("click", () => {
          this.packFilter = id;
          this.render();
        });
      }
      bar.createSpan({
        cls: "tpt-cc-hint",
        text: "Installing any pack auto-snapshots your current workspace for 1-click rollback below.",
      });

      const tableHost = container.createDiv({ cls: "tpt-cc-matrix-pane" });
      this.renderPacksTable(tableHost, packs);

      // Collapsible Auto-Snapshots Rollback Tray
      const tray = container.createEl("details", { cls: "tpt-cc-snapshots-tray" });
      tray.createEl("summary", {
        text: `↩ Auto-Snapshots Rollback Tray (${snapshots.length}/${CommandCenterCore.MAX_SNAPSHOTS} rolling snapshots)`,
      });
      const trayBody = tray.createDiv({ cls: "tpt-cc-snapshots-list" });
      if (!snapshots.length) {
        trayBody.createDiv({
          cls: "tpt-cc-muted",
          text: "No snapshots yet. Installing a Study Pack or applying a Co-Author Merge automatically snapshots your workspace here.",
        });
      } else {
        for (const snap of snapshots) {
          const row = trayBody.createDiv({ cls: "tpt-cc-snapshot-row" });
          const left = row.createDiv({ cls: "tpt-cc-snapshot-info" });
          left.createSpan({ cls: "tpt-cc-item-name", text: snap.label });
          left.createSpan({
            cls: "tpt-cc-muted",
            text: ` · ${(snap.objectives || []).filter((o) => !o.archived).length} objectives · ${(snap.createdAt || "").slice(0, 16).replace("T", " ")}`,
          });
          const rBtn = row.createEl("button", { cls: "tpt-cc-mini-btn", text: "↩ Restore" });
          rBtn.addEventListener("click", async () => {
            await this.plugin.restoreWorkspaceSnapshotById(snap.id);
            new Notice(`↩ Restored snapshot: ${snap.label}`);
            await this.refreshDataAndRender({ rescanVault: false });
          });
        }
      }
    }

    renderPacksTable(host, packs) {
      host.empty();
      const q = this.searchQuery.trim().toLowerCase();
      const filtered = packs.filter((p) => {
        if (this.packFilter !== "all" && p.origin !== this.packFilter) return false;
        if (q) {
          const hay = `${p.name} ${p.description} ${p.discipline}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (!filtered.length) {
        host.createDiv({ cls: "tpt-cc-empty", text: "No methodology packs match the current filter." });
        return;
      }

      const activeTax = this.plugin.resolveActiveTaxonomy();
      const activeObjIds = new Set(
        CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles)
          .filter((o) => !o.archived)
          .map((o) => o.id)
      );
      const activePackId = String(this.plugin.settings.activeStudyPackId || "");

      const wrap = host.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Methodology / Study Pack" });
      hr.createEl("th", { text: "Palette (9)" });
      hr.createEl("th", { text: "Objectives" });
      hr.createEl("th", { text: "Batch Defaults" });
      hr.createEl("th", { text: "Vault .md" });
      hr.createEl("th", { text: "Row actions" });

      const tbody = table.createEl("tbody");
      for (const pack of filtered) {
        const tr = tbody.createEl("tr");
        const isCurrentPack = activePackId && activePackId === pack.id;
        const palDrift = CommandCenterCore.computeSuitePaletteDrift(activeTax.slots, [
          { id: pack.id, name: pack.name, installed: true, slots: pack.palette },
        ]);
        const palMatches = palDrift.driftedCount === 0;
        const objsMatch =
          pack.objectives.length > 0 &&
          pack.objectives.every((o) => activeObjIds.has(o.id));

        // Col 1: Pack meta + 9-dot ribbon
        const metaTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const titleLine = metaTd.createDiv({ cls: "tpt-cc-title-line" });
        titleLine.createSpan({ cls: "tpt-cc-item-name", text: `${pack.icon || "📦"} ${pack.name}` });
        titleLine.createSpan({ cls: "tpt-cc-item-id", text: `v${pack.version}` });
        titleLine.createSpan({
          cls: "tpt-cc-item-id",
          text: pack.origin === "builtin" ? "Built-In" : pack.origin === "vault" ? "Vault .md" : "Saved",
        });
        if (isCurrentPack) {
          titleLine.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-ok", text: "★ Active" });
        }
        const ribRow = metaTd.createDiv({ cls: "tpt-cc-pack-sub" });
        this.makeDotRibbon(ribRow, pack.palette);
        ribRow.createSpan({
          cls: "tpt-cc-muted",
          text: ` ${pack.objectives.length} objective${pack.objectives.length === 1 ? "" : "s"}`,
        });
        if (pack.description) {
          metaTd.createDiv({ cls: "tpt-cc-item-desc", text: pack.description });
        }

        // Col 2: Palette (9)
        const palTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const palBtn = palTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${palMatches ? "is-ok" : "is-missing"}`,
          text: palMatches ? "✓ Active" : "+ Install",
        });
        setObsTip(palBtn, "Install only this pack's 9-slot color palette (auto-snapshots current state)");
        palBtn.addEventListener("click", async () => {
          await this.plugin.installStudyPack(pack, "palette");
          new Notice(`🎨 Installed 9-slot palette from “${pack.name}” (previous state snapshotted).`);
          await this.refreshDataAndRender({ rescanVault: false });
        });

        // Col 3: Objectives
        const objTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const objBtn = objTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${objsMatch ? "is-ok" : "is-missing"}`,
          text: objsMatch ? `✓ Active (${pack.objectives.length})` : `+ Install (${pack.objectives.length})`,
        });
        setObsTip(objBtn, "Install only this pack's Research Objectives (auto-snapshots current state)");
        objBtn.addEventListener("click", async () => {
          await this.plugin.installStudyPack(pack, "objectives");
          new Notice(`🎯 Installed ${pack.objectives.length} objective(s) from “${pack.name}”.`);
          await this.refreshDataAndRender({ rescanVault: false });
        });

        // Col 4: Batch Defaults
        const bdTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const bdBtn = bdTd.createEl("button", {
          cls: "tpt-cc-cell-pill is-missing",
          text: "+ Apply",
        });
        setObsTip(bdBtn, `Apply batch defaults: layout=${pack.batchDefaults.layout}, theme=${pack.batchDefaults.theme}`);
        bdBtn.addEventListener("click", async () => {
          await this.plugin.installStudyPack(pack, "batchDefaults");
          new Notice(`⚙️ Applied batch defaults from “${pack.name}”.`);
          await this.refreshDataAndRender({ rescanVault: false });
        });

        // Col 5: Vault .md
        const vmTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const hasVaultCopy = Boolean(pack.sourcePath);
        const vmBtn = vmTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${hasVaultCopy ? "is-ok" : "is-missing"}`,
          text: hasVaultCopy ? "✓ Saved" : "+ Save .md",
        });
        setObsTip(vmBtn, "Save a human-readable, reloadable Methodology Pack .md note into your objectives folder");
        vmBtn.addEventListener("click", async () => {
          const md = CommandCenterCore.formatStudyPackMD(pack, { triageCore: TriageCore });
          const file = await this.plugin.writeVaultMarkdownFile(
            this.plugin.settings.objectivesFolder || "_Research_Objectives",
            `Pack — ${pack.name}`,
            md,
            { openAfter: false }
          );
          pack.sourcePath = file.path;
          new Notice(`Saved Methodology Pack note: ${file.path}`);
          await this.refreshDataAndRender({ rescanVault: true });
        });

        // Col 6: Row Actions
        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });

        const instBtn = actRow.createEl("button", {
          cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
          text: "Install Full Pack",
        });
        setObsTip(instBtn, "Atomically activate Palette, Research Objectives, and Batch Defaults (auto-snapshots current state first)");
        instBtn.addEventListener("click", async () => {
          await this.plugin.installStudyPack(pack, "full");
          new Notice(`📦 Installed full pack “${pack.name}” (previous workspace snapshotted for 1-click rollback).`);
          await this.refreshDataAndRender({ rescanVault: false });
        });

        const diffBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Diff" });
        setObsTip(diffBtn, "Compare this pack side-by-side against your active workspace and cherry-pick individual slots or objectives");
        diffBtn.addEventListener("click", () => {
          this.loadDiffFromParsed(pack);
          this.activeTab = "share";
          this.render();
        });

        const shBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Share 📤" });
        shBtn.addEventListener("click", () => {
          this.shareTargetKey = `pack:${pack.id}`;
          this.activeTab = "share";
          this.render();
        });

        if (pack.origin === "saved") {
          const delBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn tpt-cc-btn-danger", text: "×" });
          setObsTip(delBtn, "Delete saved study pack");
          delBtn.addEventListener("click", async () => {
            this.plugin.settings.savedPacks = CommandCenterCore.removeSavedPack(
              this.plugin.settings.savedPacks,
              pack.id
            );
            if (this.plugin.settings.activeStudyPackId === pack.id) {
              this.plugin.settings.activeStudyPackId = "";
            }
            await this.plugin.saveSettings();
            new Notice(`Removed saved pack “${pack.name}”.`);
            this.render();
          });
        }
      }
    }

    // ── TAB 3: TAXONOMY PALETTES & SUITE DRIFT ───────────────────────────────

    renderPalettesTab(container, savedPalettes, driftInfo) {
      const topBar = container.createDiv({ cls: "tpt-cc-filter-bar" });
      const leftBtns = topBar.createDiv({ cls: "tpt-cc-btn-row" });

      const savePalBtn = leftBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "+ Save Active Palette" });
      savePalBtn.addEventListener("click", () => {
        this.showSavePaletteBar = !this.showSavePaletteBar;
        this.render();
      });

      const broadcastAllBtn = leftBtns.createEl("button", {
        cls: "mod-cta tpt-cc-mini-btn",
        text: "Broadcast Active Palette → Suite",
      });
      setObsTip(broadcastAllBtn, "Push active 9-slot semantic palette atomically to Note-Taker, PDF Triage, Constellation & registered suite plugins");
      broadcastAllBtn.addEventListener("click", async () => {
        const n = await this.plugin.broadcastPaletteToSuite(this.plugin.resolveActiveTaxonomy().slots);
        new Notice(`🎨 Broadcast 9-slot taxonomy palette to ${n} suite plugin(s).`);
        this.render();
      });

      const expMdBtn = leftBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "Export .md" });
      expMdBtn.addEventListener("click", () => this.plugin.exportPaletteCodebookMarkdown({ openAfter: true }));

      const expQdcBtn = leftBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "Export .qdc" });
      expQdcBtn.addEventListener("click", () => this.plugin.exportRefiQdaCodebookQdc());

      const copyJsonBtn = leftBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "Copy .json" });
      copyJsonBtn.addEventListener("click", () => this.plugin.copyPaletteJson());

      if (this.showSavePaletteBar) {
        const bar = container.createDiv({ cls: "tpt-cc-callout" });
        const row = bar.createDiv({ cls: "tpt-cc-save-bar" });
        const nameIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input",
          placeholder: "Named Palette title (e.g., Phenomenology 9-Color)",
        });
        const descIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input tpt-cc-flex-grow",
          placeholder: "Optional notes…",
        });
        const okBtn = row.createEl("button", { cls: "mod-cta tpt-cc-mini-btn", text: "Save Palette" });
        okBtn.addEventListener("click", async () => {
          const name = String(nameIn.value || "").trim();
          if (!name) {
            new Notice("Enter a palette name first.");
            return;
          }
          const activeTax = this.plugin.resolveActiveTaxonomy();
          this.plugin.settings.savedPalettes = CommandCenterCore.upsertSavedPalette(
            this.plugin.settings.savedPalettes,
            { name, description: descIn.value, slots: activeTax.slots }
          );
          await this.plugin.saveSettings();
          this.showSavePaletteBar = false;
          new Notice(`🎨 Saved named palette “${name}”.`);
          this.render();
        });
      }

      const activeTax = this.plugin.resolveActiveTaxonomy();
      const peers = this.plugin.getSuitePalettePeers();

      const paletteRows = [
        {
          id: "__active__",
          name: "Active Workspace Palette",
          description: `Source: ${activeTax.source}`,
          slots: activeTax.slots,
          isActive: true,
        },
        ...savedPalettes.map((p) => Object.assign({}, p, { isActive: false })),
      ];

      const wrap = container.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Palette (9-Color Ribbon)" });
      for (const peer of peers) {
        hr.createEl("th", { text: peer.name });
      }
      hr.createEl("th", { text: "Row actions" });

      const tbody = table.createEl("tbody");
      for (const row of paletteRows) {
        const tr = tbody.createEl("tr");
        const rowDrift = CommandCenterCore.computeSuitePaletteDrift(row.slots, peers);

        const metaTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const tl = metaTd.createDiv({ cls: "tpt-cc-title-line" });
        tl.createSpan({ cls: "tpt-cc-item-name", text: row.name });
        if (row.isActive) {
          tl.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-ok", text: "Active" });
        }
        if (rowDrift.driftedCount > 0) {
          const dd = tl.createSpan({ cls: "tpt-cc-dot-drift" });
          setObsTip(dd, `${rowDrift.driftedCount} installed suite plugin(s) differ from this palette`);
        }
        const ribLine = metaTd.createDiv({ cls: "tpt-cc-pack-sub" });
        this.makeDotRibbon(ribLine, row.slots);

        for (const peerRes of rowDrift.peers) {
          const td = tr.createEl("td", { cls: "tpt-cc-status-cell" });
          if (peerRes.status === "missing") {
            td.createSpan({ cls: "tpt-cc-cell-pill is-excluded", text: "○ Not installed" });
          } else if (peerRes.status === "synced") {
            td.createSpan({ cls: "tpt-cc-cell-pill is-ok", text: "✓ Synced" });
          } else {
            const btn = td.createEl("button", {
              cls: "tpt-cc-cell-pill is-outdated",
              text: `↻ Drift (${peerRes.driftedSlots.length})`,
            });
            setObsTip(
              btn,
              `Differs on slot(s): ${peerRes.driftedSlots.join(", ")}. Click to push this palette to ${peerRes.name}.`
            );
            btn.addEventListener("click", async () => {
              await this.plugin.broadcastPaletteToSuite(row.slots, { targetPluginId: peerRes.id });
              new Notice(`Synced palette to ${peerRes.name}.`);
              this.render();
            });
          }
        }

        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });

        const bBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Broadcast →" });
        setObsTip(bBtn, "Make active and push to all installed Researcher Suite plugins");
        bBtn.addEventListener("click", async () => {
          const n = await this.plugin.broadcastPaletteToSuite(row.slots);
          new Notice(`🎨 Broadcast “${row.name}” across ${n} suite plugin(s).`);
          this.render();
        });

        if (!row.isActive) {
          const delBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn tpt-cc-btn-danger", text: "×" });
          delBtn.addEventListener("click", async () => {
            this.plugin.settings.savedPalettes = CommandCenterCore.removeSavedPalette(
              this.plugin.settings.savedPalettes,
              row.id
            );
            await this.plugin.saveSettings();
            this.render();
          });
        }
      }

      // Live 9-slot codebook preview table
      const det = container.createEl("details", { cls: "tpt-cc-snapshots-tray tpt-cc-mt-12" });
      det.open = true;
      det.createEl("summary", { text: "Active 9-Slot Codebook Reference" });
      const slotGrid = det.createDiv({ cls: "tpt-cc-slot-grid" });
      for (const s of CommandCenterCore.normalizePaletteSlots(activeTax.slots)) {
        const card = slotGrid.createDiv({ cls: "tpt-cc-slot-card" });
        const top = card.createDiv({ cls: "tpt-cc-title-line" });
        this.makeDotEl(top, s.hex);
        top.createSpan({ cls: "tpt-cc-item-id", text: `Slot ${s.num}` });
        top.createSpan({ cls: "tpt-cc-item-name", text: s.name });
        top.createSpan({ cls: "tpt-cc-item-id", text: s.hex });
        card.createDiv({ cls: "tpt-cc-item-desc", text: s.label || "—" });
      }
      void driftInfo;
    }

    // ── TAB 4: COLLEAGUE SHARE, DIFF & METHODS ───────────────────────────────

    resolveSharePack(profiles, packs) {
      const activeTax = this.plugin.resolveActiveTaxonomy();
      if (this.shareTargetKey.startsWith("pack:")) {
        const id = this.shareTargetKey.slice(5);
        const found = packs.find((p) => p.id === id);
        if (found) return found;
      }
      if (this.shareTargetKey.startsWith("obj:")) {
        const id = this.shareTargetKey.slice(4);
        const found = profiles.find((p) => p.id === id);
        if (found) {
          return CommandCenterCore.createStudyPackFromWorkspace({
            id: `share_${found.id}`,
            name: found.name,
            description: found.objective,
            version: found.version || "1.0",
            palette: activeTax.slots,
            objectives: [found],
            batchDefaults: this.plugin.getCurrentBatchDefaults(),
          });
        }
      }
      return CommandCenterCore.createStudyPackFromWorkspace({
        id: "active-workspace",
        name: "Active Researcher Workspace",
        description: "Current semantic color taxonomy and active Research Objectives",
        version: "1.0",
        palette: activeTax.slots,
        objectives: profiles.filter((p) => !p.archived),
        batchDefaults: this.plugin.getCurrentBatchDefaults(),
      });
    }

    loadDiffFromParsed(parsedIncoming) {
      const curState = this.plugin.getCommandCenterWorkspaceState();
      const diff = CommandCenterCore.diffMethodologyImport(curState, parsedIncoming);
      this.diffResult = diff;
      this.diffSelectedKeys = new Set();
      for (const s of diff.slots) {
        if (s.status !== "unchanged") this.diffSelectedKeys.add(s.key);
      }
      for (const o of diff.objectives) {
        if (o.status !== "unchanged") this.diffSelectedKeys.add(o.key);
      }
    }

    renderShareDiffMethodsTab(container, profiles, packs) {
      const sharePack = this.resolveSharePack(profiles, packs);
      const vaultName = this.app?.vault?.getName?.() || "";
      const privacy = CommandCenterCore.scrubForColleagueShare(sharePack, { vaultName });

      // Card 1: Colleague Share Kit Builder
      const shareCard = container.createDiv({ cls: "tpt-cc-card" });
      shareCard.createEl("h3", { cls: "tpt-cc-card-title", text: "1. Colleague Share Kit Builder" });

      const ctlRow = shareCard.createDiv({ cls: "tpt-cc-form-row" });
      ctlRow.createSpan({ cls: "tpt-cc-muted", text: "Source:" });
      const srcSel = ctlRow.createEl("select", { cls: "dropdown" });
      const wsOpt = srcSel.createEl("option", { value: "workspace", text: "Active Workspace (All Active Objectives)" });
      if (this.shareTargetKey === "workspace") wsOpt.selected = true;
      for (const p of packs) {
        const o = srcSel.createEl("option", { value: `pack:${p.id}`, text: `Pack: ${p.name}` });
        if (this.shareTargetKey === `pack:${p.id}`) o.selected = true;
      }
      for (const o of profiles.filter((x) => !x.archived)) {
        const opt = srcSel.createEl("option", { value: `obj:${o.id}`, text: `Objective: ${o.name}` });
        if (this.shareTargetKey === `obj:${o.id}`) opt.selected = true;
      }
      srcSel.addEventListener("change", () => {
        this.shareTargetKey = srcSel.value;
        this.render();
      });

      ctlRow.createSpan({ cls: "tpt-cc-muted", text: "Format:" });
      const fmtSel = ctlRow.createEl("select", { cls: "dropdown" });
      for (const [val, lbl] of [
        ["zip", "Full Colleague .zip Kit (5 files)"],
        ["md", "Universal .md Pack"],
        ["qdc", "REFI-QDA Codebook (.qdc)"],
        ["html", "Offline OLED .html Handout"],
      ]) {
        const o = fmtSel.createEl("option", { value: val, text: lbl });
        if (this.shareFormat === val) o.selected = true;
      }
      fmtSel.addEventListener("change", () => {
        this.shareFormat = fmtSel.value;
        this.render();
      });

      if (this.shareFormat === "zip") {
        const incRow = shareCard.createDiv({ cls: "tpt-cc-check-row" });
        const mkChk = (label, checked, onChange) => {
          const lb = incRow.createEl("label", { cls: "tpt-cc-inline-toggle" });
          const cb = lb.createEl("input", { type: "checkbox" });
          cb.checked = checked;
          cb.addEventListener("change", () => onChange(cb.checked));
          lb.createSpan({ text: label });
        };
        mkChk("Include Codebook_CAQDAS.qdc", this.shareIncludeQdc, (v) => {
          this.shareIncludeQdc = v;
        });
        mkChk("Include OLED Methodology_Handout.html", this.shareIncludeHtml, (v) => {
          this.shareIncludeHtml = v;
        });
        mkChk("Include Palette_Only.json", this.shareIncludeJson, (v) => {
          this.shareIncludeJson = v;
        });
      }

      // Live Privacy Pre-Flight banner
      const privBox = shareCard.createDiv({
        cls: privacy.strippedCount > 0 ? "tpt-cc-callout tpt-cc-callout-ok" : "tpt-cc-callout tpt-cc-callout-ok",
      });
      privBox.createEl("strong", { text: "🛡️ Privacy Pre-Flight: " });
      privBox.createSpan({
        text:
          privacy.strippedCount > 0
            ? `Clean — automatically scrubbed ${privacy.strippedCount} local path/vault/secret reference(s) before packaging.`
            : "Clean — 0 local paths, vault names, or API secrets detected.",
      });

      const shareBtns = shareCard.createDiv({ cls: "tpt-cc-btn-row" });
      const expBtn = shareBtns.createEl("button", { cls: "mod-cta", text: "📦 Export Share Kit to Vault" });
      expBtn.addEventListener("click", async () => {
        try {
          const saved = await this.plugin.saveColleagueShareKitToVault(sharePack, {
            format: this.shareFormat,
            includeQdc: this.shareIncludeQdc,
            includeHtml: this.shareIncludeHtml,
            includeJson: this.shareIncludeJson,
          });
          new Notice(`📤 Saved Colleague Share Kit: ${saved.path}`);
        } catch (e) {
          new Notice(`Share export failed: ${e.message}`);
        }
      });

      const copyMdBtn = shareBtns.createEl("button", { cls: "tpt-cc-btn", text: "📋 Copy Markdown Pack" });
      copyMdBtn.addEventListener("click", async () => {
        const md = CommandCenterCore.formatStudyPackMD(privacy.scrubbed, { triageCore: TriageCore });
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(md);
          new Notice("Copied privacy-scrubbed Methodology Pack Markdown to clipboard.");
        }
      });

      const mailBtn = shareBtns.createEl("button", { cls: "tpt-cc-btn", text: "✉️ Draft Email (mailto:)" });
      setObsTip(mailBtn, "Open your default email client with a concise colleague summary and setup instructions");
      mailBtn.addEventListener("click", () => {
        const subject = encodeURIComponent(`Research Methodology Pack: ${sharePack.name} (v${sharePack.version})`);
        const bodyText = [
          `Hi,`,
          ``,
          `I am sharing our Research Methodology Pack "${sharePack.name}" (v${sharePack.version}) containing our 9-slot color taxonomy and ${sharePack.objectives.length} Research Objective(s).`,
          ``,
          `Attach the exported .zip Colleague Share Kit from Obsidian (_Research_Objectives/Share_Kits/) to this email.`,
          `To view without installing anything, open Methodology_Handout.html. To import into Obsidian or Zotero, load the .zip or Methodology_Pack.md in Researcher Suite Command Center.`,
        ].join("\n");
        const uri = `mailto:?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
        if (typeof window !== "undefined" && typeof window.open === "function") {
          window.open(uri);
        }
      });

      // Card 2: Co-Author Diff & Cherry-Pick Merge Panel
      const diffCard = container.createDiv({ cls: "tpt-cc-card" });
      diffCard.createEl("h3", { cls: "tpt-cc-card-title", text: "2. Co-Author Diff & Cherry-Pick Merge" });
      diffCard.createDiv({
        cls: "tpt-cc-muted tpt-cc-mb-8",
        text: "Load any colleague .zip Share Kit, .qdpx, .qdc, .md Methodology Pack, or .json palette to inspect side-by-side changes and merge only the items you check.",
      });

      const loadRow = diffCard.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mb-8" });
      const pickVaultBtn = loadRow.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: "📂 Load Vault File (.md / .qdc / .json)…",
      });
      pickVaultBtn.addEventListener("click", () => {
        this.plugin.openVaultFileForCommandCenterDiff(async (file) => {
          try {
            const ext = String(file.extension || "").toLowerCase();
            let parsed;
            if (ext === "zip" || ext === "qdpx") {
              const ab = await this.app.vault.readBinary(file);
              parsed = CommandCenterCore.parseColleagueImportPayload(new Uint8Array(ab), { triageCore: TriageCore });
            } else {
              const txt = await this.app.vault.cachedRead(file);
              parsed = CommandCenterCore.parseColleagueImportPayload(txt, { triageCore: TriageCore });
            }
            this.loadDiffFromParsed(parsed);
            this.render();
          } catch (e) {
            new Notice(`Could not parse ${file.basename}: ${e.message}`);
          }
        });
      });

      const fileInput = loadRow.createEl("input", { type: "file", cls: "tpt-cc-hidden-file" });
      fileInput.accept = ".zip,.qdpx,.qdc,.md,.json,.txt,.xml";
      fileInput.addEventListener("change", async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try {
          const isBin = /\.(zip|qdpx)$/i.test(f.name);
          const payload = isBin ? new Uint8Array(await f.arrayBuffer()) : await f.text();
          const parsed = CommandCenterCore.parseColleagueImportPayload(payload, { triageCore: TriageCore });
          this.loadDiffFromParsed(parsed);
          this.render();
        } catch (e) {
          new Notice(`Import diff failed: ${e.message}`);
        } finally {
          fileInput.value = "";
        }
      });

      const pickDiskBtn = loadRow.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: "💻 Load From Disk (.zip / .qdpx / .qdc / .md / .json)…",
      });
      pickDiskBtn.addEventListener("click", () => fileInput.click());

      if (this.diffResult) {
        const d = this.diffResult;
        const sumBar = diffCard.createDiv({ cls: "tpt-cc-callout" });
        sumBar.createEl("strong", { text: `Comparing against: ${d.incomingTitle} (${d.incomingFormat}) — ` });
        sumBar.createSpan({
          text: `${d.summary.slotChanges} changed slot(s) · ${d.summary.newObjectives} new & ${d.summary.modifiedObjectives} modified objective(s)`,
        });

        const diffTableWrap = diffCard.createDiv({ cls: "tpt-cc-table-wrap tpt-cc-diff-wrap" });
        const dTable = diffTableWrap.createEl("table", { cls: "tpt-cc-table" });
        const dhr = dTable.createEl("thead").createEl("tr");
        dhr.createEl("th", { text: "Merge" });
        dhr.createEl("th", { text: "Item" });
        dhr.createEl("th", { text: "Status" });
        dhr.createEl("th", { text: "Current → Incoming" });

        const dtb = dTable.createEl("tbody");
        for (const s of d.slots) {
          const tr = dtb.createEl("tr");
          const cTd = tr.createEl("td");
          const cb = cTd.createEl("input", { type: "checkbox" });
          cb.checked = this.diffSelectedKeys.has(s.key);
          cb.addEventListener("change", () => {
            if (cb.checked) this.diffSelectedKeys.add(s.key);
            else this.diffSelectedKeys.delete(s.key);
          });
          const iTd = tr.createEl("td");
          const il = iTd.createDiv({ cls: "tpt-cc-title-line" });
          this.makeDotEl(il, s.incoming.hex);
          il.createSpan({ text: `Slot ${s.num}: ${s.incoming.name}` });
          const stTd = tr.createEl("td");
          stTd.createSpan({
            cls: `tpt-cc-cell-pill ${s.status === "unchanged" ? "is-disabled" : "is-outdated"}`,
            text: s.status,
          });
          const detTd = tr.createEl("td", { cls: "tpt-cc-muted" });
          detTd.setText(
            s.status === "unchanged"
              ? "Identical"
              : `${s.current ? `${s.current.hex} ${s.current.name}` : "—"} → ${s.incoming.hex} ${s.incoming.name}${s.changedFields.includes("label") ? " (label updated)" : ""}`
          );
        }

        for (const o of d.objectives) {
          const tr = dtb.createEl("tr");
          const cTd = tr.createEl("td");
          const cb = cTd.createEl("input", { type: "checkbox" });
          cb.checked = this.diffSelectedKeys.has(o.key);
          cb.addEventListener("change", () => {
            if (cb.checked) this.diffSelectedKeys.add(o.key);
            else this.diffSelectedKeys.delete(o.key);
          });
          const iTd = tr.createEl("td");
          const il = iTd.createDiv({ cls: "tpt-cc-title-line" });
          this.makeDotEl(il, o.incoming.color);
          il.createSpan({ text: `Objective: ${o.name}` });
          const stTd = tr.createEl("td");
          stTd.createSpan({
            cls: `tpt-cc-cell-pill ${o.status === "unchanged" ? "is-disabled" : o.status === "new" ? "is-missing" : "is-outdated"}`,
            text: o.status,
          });
          const detTd = tr.createEl("td", { cls: "tpt-cc-muted" });
          const notes = [];
          if (o.addedLenses.length) notes.push(`+${o.addedLenses.length} lens(es): ${o.addedLenses.join(", ")}`);
          if (o.modifiedLenses.length) notes.push(`~${o.modifiedLenses.length} lens(es)`);
          if (o.removedLenses.length) notes.push(`-${o.removedLenses.length} lens(es)`);
          detTd.setText(notes.length ? notes.join(" · ") : o.status === "unchanged" ? "Identical" : o.changedFields.join(", "));
        }

        const mergeBar = diffCard.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-10" });
        const mergeBtn = mergeBar.createEl("button", {
          cls: "mod-cta",
          text: `🔀 Merge Selected (${this.diffSelectedKeys.size}) (Auto-Snapshot)`,
        });
        mergeBtn.addEventListener("click", async () => {
          if (!this.diffSelectedKeys.size) {
            new Notice("Select at least one slot or objective to merge.");
            return;
          }
          const curState = this.plugin.getCommandCenterWorkspaceState();
          const merged = CommandCenterCore.applyCherryPickedMerge(curState, d, this.diffSelectedKeys, {
            snapshots: this.plugin.settings.workspaceSnapshots || [],
          });
          this.plugin.settings.workspaceSnapshots = merged.snapshots;
          await this.plugin.applyCommandCenterWorkspaceState(merged.state, {
            syncSuite: merged.appliedSlots.length > 0,
            reason: "cherry-pick-merge",
          });
          this.diffResult = null;
          this.diffSelectedKeys.clear();
          new Notice(
            `🔀 Merged ${merged.appliedSlots.length} slot(s) & ${merged.appliedObjectives.length} objective(s) (previous state snapshotted).`
          );
          await this.refreshDataAndRender({ rescanVault: false });
        });

        const clearDiffBtn = mergeBar.createEl("button", { cls: "tpt-cc-mini-btn", text: "Clear Diff" });
        clearDiffBtn.addEventListener("click", () => {
          this.diffResult = null;
          this.diffSelectedKeys.clear();
          this.render();
        });
      }

      // Card 3: Methods-Section Transparency Boilerplate
      const methCard = container.createDiv({ cls: "tpt-cc-card" });
      methCard.createEl("h3", {
        cls: "tpt-cc-card-title",
        text: "3. Methods-Section Transparency Boilerplate",
      });
      const methodsMd = CommandCenterCore.buildMethodsTransparencyMD(sharePack, {
        saturation: this.corpusSaturation,
        corpusStats: this.corpusStats,
      });
      const methBtns = methCard.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mb-8" });
      const copyMethBtn = methBtns.createEl("button", {
        cls: "mod-cta tpt-cc-mini-btn",
        text: "📋 Copy Methods Boilerplate",
      });
      copyMethBtn.addEventListener("click", async () => {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(methodsMd);
          new Notice("📋 Copied publication-ready Methods Transparency Boilerplate.");
        }
      });
      const saveMethBtn = methBtns.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: "💾 Save as Vault .md",
      });
      saveMethBtn.addEventListener("click", async () => {
        const dateStr = new Date().toISOString().slice(0, 10);
        const file = await this.plugin.writeVaultMarkdownFile(
          this.plugin.settings.objectivesFolder || "_Research_Objectives",
          `Methods_Coding_Protocol_${dateStr}`,
          methodsMd,
          { openAfter: true }
        );
        new Notice(`Saved Methods Transparency note: ${file.path}`);
      });

      methCard.createEl("pre", { cls: "tpt-cc-rubric-pre tpt-cc-methods-pre", text: methodsMd });
    }

    // ── TAB 5: SUITE COCKPIT & LAUNCHPAD ─────────────────────────────────────

    renderCockpitTab(container, driftInfo) {
      // Zotero Desktop Live Bridge Status Callout
      const zBar = container.createDiv({ cls: "tpt-cc-callout tpt-cc-cockpit-top" });
      const zLeft = zBar.createDiv({ cls: "tpt-cc-title-line" });
      zLeft.createSpan({ cls: "tpt-cc-item-name", text: "Zotero Desktop Local API (http://localhost:23119)" });
      const zCls =
        this.zoteroPing.status === "online"
          ? "tpt-cc-badge tpt-cc-badge-ok"
          : this.zoteroPing.status === "offline"
          ? "tpt-cc-badge tpt-cc-badge-warn"
          : "tpt-cc-badge";
      zLeft.createSpan({ cls: zCls, text: this.zoteroPing.label });
      const pingBtn = zBar.createEl("button", { cls: "tpt-cc-mini-btn", text: "↻ Re-Ping" });
      pingBtn.addEventListener("click", () => this.runZoteroPing());

      // Suite Plugins Matrix Table
      const detected = this.plugin.getDetectedSuitePlugins();
      const driftById = new Map((driftInfo.peers || []).map((p) => [p.id, p]));

      const wrap = container.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Researcher Suite Plugin" });
      hr.createEl("th", { text: "Status & Version" });
      hr.createEl("th", { text: "Palette Sync" });
      hr.createEl("th", { text: "Quick Actions" });

      const tbody = table.createEl("tbody");
      for (const p of detected) {
        const tr = tbody.createEl("tr");
        const mTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const tl = mTd.createDiv({ cls: "tpt-cc-title-line" });
        tl.createSpan({ cls: "tpt-cc-item-name", text: p.name });
        tl.createSpan({ cls: "tpt-cc-item-id", text: `Layer ${p.layer}` });
        if (p.registered) {
          tl.createSpan({ cls: "tpt-cc-item-id", text: "registry" });
        }
        if (p.description) mTd.createDiv({ cls: "tpt-cc-item-desc", text: p.description });

        const stTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        stTd.createSpan({
          cls: `tpt-cc-cell-pill ${p.installed ? "is-ok" : "is-disabled"}`,
          text: p.installed ? `✓ v${p.version || "active"}` : "○ Optional",
        });

        const palTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const dRes = driftById.get(p.id);
        if (!dRes || dRes.status === "missing") {
          palTd.createSpan({ cls: "tpt-cc-muted", text: "—" });
        } else if (dRes.status === "synced") {
          palTd.createSpan({ cls: "tpt-cc-cell-pill is-ok", text: "✓ Synced" });
        } else {
          const pushBtn = palTd.createEl("button", {
            cls: "tpt-cc-cell-pill is-outdated",
            text: `↻ Drift (${dRes.driftedSlots.length})`,
          });
          pushBtn.addEventListener("click", async () => {
            await this.plugin.broadcastPaletteToSuite(this.plugin.resolveActiveTaxonomy().slots, {
              targetPluginId: p.id,
            });
            new Notice(`Synced palette to ${p.name}.`);
            this.render();
          });
        }

        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });
        for (const act of p.actions || []) {
          const btn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: act.label });
          if (act.tooltip) setObsTip(btn, act.tooltip);
          btn.addEventListener("click", () => act.run());
        }
      }

      // Suite-Wide Craft Controls (Atelier Themes & Studio Focus Chime)
      const craftCard = container.createDiv({ cls: "tpt-cc-card tpt-cc-mt-12" });
      craftCard.createEl("h3", { cls: "tpt-cc-card-title", text: "Suite-Wide Studio Controls" });
      const craftRow = craftCard.createDiv({ cls: "tpt-cc-btn-row" });

      const atelierUnlocked = this.plugin.isAtelierUnlocked();
      const atelierBtn = craftRow.createEl("button", {
        cls: "tpt-cc-btn",
        text: atelierUnlocked
          ? this.plugin.settings.showAtelierThemes !== false
            ? "✨ Atelier Themes: Visible"
            : "✨ Atelier Themes: Hidden"
          : "✨ Unlock Atelier Collector Themes",
      });
      atelierBtn.addEventListener("click", async () => {
        if (!atelierUnlocked) {
          await this.plugin.unlockAtelierThemes();
        } else {
          this.plugin.settings.showAtelierThemes = this.plugin.settings.showAtelierThemes === false;
          await this.plugin.saveSettings();
        }
        this.render();
      });

      const chimeBtn = craftRow.createEl("button", {
        cls: "tpt-cc-btn",
        text: this.plugin.settings.focusChimeEnabled
          ? "🔔 Studio Focus Chime: ON"
          : "🔕 Studio Focus Chime: Muted",
      });
      chimeBtn.addEventListener("click", async () => {
        this.plugin.settings.focusChimeEnabled = !this.plugin.settings.focusChimeEnabled;
        await this.plugin.saveSettings();
        if (this.plugin.settings.focusChimeEnabled) {
          this.plugin.playStudioFocusChime({ force: true });
        }
        this.render();
      });

      const playBtn = craftRow.createEl("button", {
        cls: "tpt-cc-btn",
        text: "🧪 Launch 60-Second Live Playground",
      });
      playBtn.addEventListener("click", () => this.plugin.launchLivePlayground());

      const setBtn = craftRow.createEl("button", {
        cls: "tpt-cc-btn",
        text: "⚙️ Plugin Settings",
      });
      setBtn.addEventListener("click", () => this.plugin.openOwnSettingsTab());
    }
  }

  return CommandCenterView;
}

if (typeof module === "object" && module && module.exports) {
  module.exports = { createCommandCenterViewClass };
}
