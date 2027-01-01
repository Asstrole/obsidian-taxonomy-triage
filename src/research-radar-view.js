/* Taxonomy Triage — Live Right-Sidebar Research Radar V2 (ItemView)
 * Ambient, zero-context-switch intelligence for the active Markdown note, PDF, or Visual Book.
 * Pure Obsidian + Web DOM APIs (Desktop & Mobile; DOMParser SVG import, safe workspace APIs).
 */
/* global AporiaPipelineGuideUI */
"use strict";

function createResearchRadarViewClass({
  ItemView,
  Modal = null,
  Notice,
  TFile,
  TriageCore,
  CommandCenterCore,
  setIcon = null,
  setCssVar,
  setObsTip,
  VIEW_TYPE_RESEARCH_RADAR,
}) {
  function hasRadarRealDomClassList(hostEl) {
    const doc = (hostEl && hostEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
    if (!doc || typeof doc.createElement !== "function") return false;
    try {
      return Boolean(doc.createElement("span").classList);
    } catch (_) {
      return false;
    }
  }

  function mountRadarAvionicsSelect(parentEl, opts = {}) {
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.createAvionicsSelect === "function" &&
      hasRadarRealDomClassList(parentEl)
    ) {
      return AporiaPipelineGuideUI.createAvionicsSelect(parentEl, opts);
    }
    const o = opts && typeof opts === "object" ? opts : {};
    const options = Array.isArray(o.options) ? o.options : [];
    let curVal = o.value != null ? String(o.value) : options[0] ? String(options[0].value || "") : "";
    const cls = ["aa-avio-select-btn", o.cls || ""].filter(Boolean).join(" ");
    const btn = parentEl.createEl("button", { type: "button", cls });
    if (o.ariaLabel && typeof btn.setAttribute === "function") {
      btn.setAttribute("aria-label", String(o.ariaLabel));
    }
    const syncText = () => {
      const hit = options.find((x) => String(x.value || "") === curVal) || options[0] || null;
      const txt = hit ? String(hit.label || hit.value || "") : curVal;
      if (typeof btn.setText === "function") btn.setText(txt);
      else btn.textContent = txt;
    };
    syncText();
    Object.defineProperty(btn, "value", {
      configurable: true,
      enumerable: true,
      get: () => curVal,
      set: (v) => {
        curVal = String(v == null ? "" : v);
        syncText();
      },
    });
    return btn;
  }

  function mountRadarAvionicsRocker(parentEl, opts = {}) {
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.createAvionicsRockerSwitch === "function" &&
      hasRadarRealDomClassList(parentEl)
    ) {
      return AporiaPipelineGuideUI.createAvionicsRockerSwitch(parentEl, opts);
    }
    const o = opts && typeof opts === "object" ? opts : {};
    let isOn = Boolean(o.value !== undefined ? o.value : o.checked);
    const cls = ["aa-rocker-switch", isOn ? "is-on" : "", o.compact ? "is-compact" : "", o.cls || ""]
      .filter(Boolean)
      .join(" ");
    const btn = parentEl.createEl("button", { type: "button", cls, text: String(o.label || "") });
    if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", isOn ? "true" : "false");
    btn.addEventListener("click", (ev) => {
      if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
      isOn = !isOn;
      if (typeof btn.toggleClass === "function") btn.toggleClass("is-on", isOn);
      if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", isOn ? "true" : "false");
      if (typeof o.onChange === "function") o.onChange(isOn, ev);
    });
    return btn;
  }

  function makeRadarActionBtn(parentEl, cls, labelText) {
    const btn = parentEl.createEl("button", { type: "button", cls });
    const raw = String(labelText || "");
    if (/^▶\s+/.test(raw) && typeof mountSvgStringSafely === "function") {
      const ic = btn.createSpan({ cls: "tpt-radar-play-ic" });
      if (typeof ic.setAttribute === "function") ic.setAttribute("aria-hidden", "true");
      const mounted = mountSvgStringSafely(
        ic,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="8" height="8"><path d="M2.1 1.6 L8.8 5 L2.1 8.4 Z" fill="currentColor"/></svg>`
      );
      if (!mounted) ic.textContent = "▶";
      btn.createSpan({ cls: "tpt-radar-btn-lbl", text: raw.replace(/^▶\s+/, "") });
      return btn;
    }
    btn.createSpan({ cls: "tpt-radar-btn-lbl", text: raw });
    return btn;
  }

  function mountSvgStringSafely(host, svgString) {
    if (!host || !svgString || typeof DOMParser !== "function") return null;
    try {
      const doc = new DOMParser().parseFromString(String(svgString), "image/svg+xml");
      const svgEl = doc && doc.documentElement;
      if (svgEl && svgEl.nodeName && svgEl.nodeName.toLowerCase() === "svg") {
        if (typeof svgEl.removeAttribute === "function") svgEl.removeAttribute("aria-label");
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
    const targetDoc = ownerDoc || (typeof document !== "undefined" ? document : null);
    const notify = (msg) => {
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.showWindowAwareNotice === "function") {
        AporiaPipelineGuideUI.showWindowAwareNotice(targetDoc, msg);
      } else {
        new Notice(msg);
      }
    };
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.copyTextInHostWindow === "function") {
      try {
        const ok = await AporiaPipelineGuideUI.copyTextInHostWindow(targetDoc, val);
        if (ok) {
          notify(okMsg);
          return true;
        }
      } catch (_) {}
    }
    try {
      const targetWin = (targetDoc && targetDoc.defaultView) || (typeof window !== "undefined" ? window : null);
      if (targetWin && targetWin.navigator && targetWin.navigator.clipboard && typeof targetWin.navigator.clipboard.writeText === "function") {
        await targetWin.navigator.clipboard.writeText(val);
        notify(okMsg);
        return true;
      }
    } catch (_) {}
    try {
      if (targetDoc && typeof targetDoc.createElement === "function" && targetDoc.body) {
        const ta = targetDoc.createElement("textarea");
        ta.value = val;
        ta.setAttribute("readonly", "readonly");
        ta.className = "tpt-radar-copy-shim";
        targetDoc.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = targetDoc.execCommand && targetDoc.execCommand("copy");
        ta.remove();
        if (ok) {
          notify(okMsg);
          return true;
        }
      }
    } catch (_) {}
    notify("Clipboard unavailable in this environment.");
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

  function applyRadarIcon(el, iconName, fallbackText) {
    if (!el) return;
    if (typeof setIcon === "function") setIcon(el, iconName);
    else el.textContent = fallbackText || "";
  }

  function buildZoteroCollectionTree(collections, rows, apiPath) {
    const rawCols = Array.isArray(collections) ? collections : [];
    const byKey = new Map();
    for (const c of rawCols) {
      const d = (c && c.data) || c || {};
      const key = String(d.key || c?.key || "").trim().toUpperCase();
      if (!key) continue;
      const parentRaw = d.parentCollection;
      const parentKey = parentRaw && typeof parentRaw === "string" ? parentRaw.trim().toUpperCase() : "";
      byKey.set(key, {
        key,
        name: String(d.name || "Untitled Collection").trim(),
        parentKey,
        children: [],
        directCount: 0,
        totalCount: 0,
      });
    }
    const roots = [];
    byKey.forEach((node) => {
      if (node.parentKey && node.parentKey !== node.key && byKey.has(node.parentKey)) {
        // Cycle guard
        let cur = byKey.get(node.parentKey);
        let cyclic = false;
        const seen = new Set([node.key]);
        while (cur) {
          if (seen.has(cur.key)) { cyclic = true; break; }
          seen.add(cur.key);
          cur = cur.parentKey ? byKey.get(cur.parentKey) : null;
        }
        if (!cyclic) {
          byKey.get(node.parentKey).children.push(node);
          return;
        }
      }
      roots.push(node);
    });
    // Count matching rows per collection (direct + recursive descendants)
    const libRows = (Array.isArray(rows) ? rows : []).filter((r) => r && r.libraryScope === apiPath);
    const rowColsByNode = new Map();
    for (const r of libRows) {
      const cks = Array.isArray(r.collectionKeys) ? r.collectionKeys : [];
      for (const ck of cks) {
        const up = String(ck || "").trim().toUpperCase();
        if (!byKey.has(up)) continue;
        if (!rowColsByNode.has(up)) rowColsByNode.set(up, new Set());
        rowColsByNode.get(up).add(r.id || r.key);
      }
    }
    const sortAndCount = (list) => {
      list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
      const union = new Set();
      for (const n of list) {
        const direct = rowColsByNode.get(n.key) || new Set();
        const childSet = sortAndCount(n.children);
        const merged = new Set(direct);
        childSet.forEach((id) => merged.add(id));
        n.directCount = direct.size;
        n.totalCount = merged.size;
        merged.forEach((id) => union.add(id));
      }
      return union;
    };
    sortAndCount(roots);
    return { roots, byKey };
  }

  function collectSubtreeColKeys(byKey, rootKey) {
    const out = new Set();
    const walk = (k) => {
      const up = String(k || "").trim().toUpperCase();
      if (!up || out.has(up)) return;
      out.add(up);
      const node = byKey && byKey.get(up);
      if (node && Array.isArray(node.children)) {
        for (const ch of node.children) walk(ch.key);
      }
    };
    walk(rootKey);
    return out;
  }

  function buildVaultFolderTree(items) {
    const root = { path: "", name: "All Vault Papers", children: new Map(), directCount: 0, totalCount: 0 };
    for (const it of items) {
      root.totalCount++;
      const fp = String(it.folderPath || "").trim();
      if (!fp) {
        root.directCount++;
        continue;
      }
      const parts = fp.split("/").filter(Boolean);
      let cur = root;
      let acc = "";
      for (const part of parts) {
        acc = acc ? `${acc}/${part}` : part;
        if (!cur.children.has(part)) {
          cur.children.set(part, { path: acc, name: part, children: new Map(), directCount: 0, totalCount: 0 });
        }
        cur = cur.children.get(part);
        cur.totalCount++;
      }
      cur.directCount++;
    }
    return root;
  }

  const RadarPaperBrowserModal = Modal
    ? class RadarPaperBrowserModal extends Modal {
        constructor(app, radarView, hostDoc = null) {
          super(app);
          this.radarView = radarView;
          this.plugin = radarView.plugin;
          this.hostDoc = hostDoc || radarView?.contentEl?.ownerDocument || (typeof document !== "undefined" ? document : null);
          const zot = this.getZoteroDeskPlugin();
          const hasZotLibs = Boolean(zot && typeof zot.getIndexedLibraries === "function" && (zot.getIndexedLibraries() || []).length > 0);
          const remembered = this.plugin?._radarBrowserMode;
          this.mode = remembered && ["search", "zotero", "vault"].includes(remembered)
            ? remembered
            : (hasZotLibs ? "zotero" : "vault");
          this.filterText = "";
          this.scopeLib = "all";
          this.scopeCol = null;
          this.scopeRecent = false;
          this.zotNotesOnly = false;
          this.vaultFolder = "";
          this.expandedCols = new Set();
          this.expandedFolders = new Set();
        }

        getZoteroDeskPlugin() {
          return this.app?.plugins?.plugins?.["taxonomy-zotero-sync"] || null;
        }

        isLightTheme() {
          const doc = this.contentEl?.ownerDocument || (typeof document !== "undefined" ? document : null);
          return Boolean(doc?.body?.classList?.contains("theme-light"));
        }

        collectVaultItems() {
          const corpus = Array.isArray(this.plugin?._lastCorpusSaturationItems)
            ? this.plugin._lastCorpusSaturationItems
            : [];
          const corpusByPath = new Map();
          for (const it of corpus) {
            if (it && it.path) corpusByPath.set(it.path, it);
          }
          const files = this.app?.vault?.getFiles?.() || [];
          const out = [];
          for (const f of files) {
            if (!(f instanceof TFile)) continue;
            const ext = String(f.extension || "").toLowerCase();
            if (ext !== "md" && ext !== "pdf") continue;
            if (/\.excalidraw\.md$/i.test(f.path)) continue;
            const c = corpusByPath.get(f.path) || null;
            const fm = ext === "md" ? (this.app?.metadataCache?.getFileCache?.(f)?.frontmatter || {}) : {};
            const citekey = String(c?.citekey || fm.citekey || fm.citation_key || fm.citationKey || "").replace(/^@/, "").trim();
            const title = String(c?.title || fm.title || f.basename || f.name).trim();
            const slashIdx = f.path.lastIndexOf("/");
            const folderPath = slashIdx >= 0 ? f.path.slice(0, slashIdx) : "";
            out.push({
              kind: "vault",
              id: "vault:" + f.path,
              path: f.path,
              folderPath,
              ext,
              file: f,
              citekey,
              title,
              authorYear: String(c?.authorYear || fm.author_year || "").trim(),
              quoteCount: Number(c?.quoteCount || c?.highlightsCount || 0) || 0,
              readingTier: String(c?.readingTier || "").trim(),
              mtime: Number(f.stat?.mtime || 0),
            });
          }
          out.sort((a, b) => {
            const hasQuoteDiff = (b.quoteCount > 0 ? 1 : 0) - (a.quoteCount > 0 ? 1 : 0);
            if (hasQuoteDiff !== 0) return hasQuoteDiff;
            return b.mtime - a.mtime || a.title.localeCompare(b.title);
          });
          return out;
        }

        collectZoteroData() {
          const zot = this.getZoteroDeskPlugin();
          if (!zot || typeof zot.getSyncMatrixRows !== "function") {
            return { available: false, libs: [], rows: [], libTrees: new Map(), recentIds: new Set() };
          }
          const libs = typeof zot.getIndexedLibraries === "function" ? (zot.getIndexedLibraries() || []) : [];
          const rawRows = zot.getSyncMatrixRows() || [];
          const corpus = Array.isArray(this.plugin?._lastCorpusSaturationItems) ? this.plugin._lastCorpusSaturationItems : [];
          const corpusByPath = new Map();
          for (const it of corpus) {
            if (it && it.path) corpusByPath.set(it.path, it);
          }
          const rows = rawRows.map((r) => {
            const notePath = String(r.notePath || "").trim();
            const noteFile = notePath ? this.app?.vault?.getAbstractFileByPath?.(notePath) : null;
            const c = notePath ? corpusByPath.get(notePath) : null;
            return {
              kind: "zotero",
              id: r.id || `${r.libraryScope || "users/0"}:${r.key}`,
              key: r.key,
              libraryScope: r.libraryScope || "users/0",
              collectionKeys: Array.isArray(r.collectionKeys) ? r.collectionKeys : [],
              citekey: String(r.citekey || c?.citekey || "").replace(/^@/, "").trim(),
              title: String(r.title || "Untitled").trim(),
              authorYear: String(r.authorYear || "").trim(),
              notePath: noteFile instanceof TFile ? noteFile.path : "",
              file: noteFile instanceof TFile ? noteFile : null,
              hasPdf: Boolean(r.hasPdf && r.primaryPdf),
              primaryPdf: r.primaryPdf || null,
              lastReadAt: Number(r.lastReadAt || 0),
              quoteCount: Number(c?.quoteCount || c?.highlightsCount || 0) || 0,
              readingTier: String(c?.readingTier || "").trim(),
              rawRow: r,
            };
          });
          const libTrees = new Map();
          for (const lib of libs) {
            libTrees.set(lib.apiPath, buildZoteroCollectionTree(lib.collections || [], rows, lib.apiPath));
          }
          const recentIds = new Set(rows.filter((r) => r.lastReadAt > 0).map((r) => r.id));
          return { available: true, zot, libs, rows, libTrees, recentIds };
        }

        async pickItem(item, openInEditor = false, opts = {}) {
          if (!item) return;
          const paneMode = opts && opts.newWindow ? "window" : "tab";
          if (item.file instanceof TFile) {
            this.close();
            this.radarView.setTargetFile(item.file);
            if (openInEditor) {
              if (paneMode === "window" && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openObsidianFileTarget === "function") {
                await AporiaPipelineGuideUI.openObsidianFileTarget(this.app, item.file, { newWindow: true });
                return;
              }
              let leaf = null;
              if (paneMode === "window") {
                try { leaf = this.app?.workspace?.getLeaf?.("window"); } catch (_) { leaf = null; }
              }
              if (!leaf) leaf = this.app?.workspace?.getLeaf?.("tab");
              if (leaf && typeof leaf.openFile === "function") await leaf.openFile(item.file);
            }
            return;
          }
          // Zotero item without a synced Vault note yet: inspect directly in Research Radar (or open PDF / sync note when requested)
          const zot = this.getZoteroDeskPlugin();
          if (item.kind === "zotero") {
            if (!openInEditor && typeof this.radarView.setTargetZoteroItem === "function") {
              this.close();
              this.radarView.setTargetZoteroItem(item.rawRow || item);
              return;
            }
            if (zot && item.hasPdf && item.primaryPdf && typeof zot.openPdfInReaderTab === "function") {
              this.close();
              await zot.openPdfInReaderTab({
                libraryScope: item.libraryScope,
                attachmentKey: item.primaryPdf.key,
                parentKey: item.key,
                filename: item.primaryPdf.filename,
                title: item.title,
              }, paneMode);
              new Notice(`Opened "${item.title.slice(0, 48)}" in Zotero Desk PDF Reader.`);
              return;
            }
            if (zot && typeof zot.openOrCreateNoteForItem === "function") {
              this.close();
              const created = await zot.openOrCreateNoteForItem(item.libraryScope, item.key, paneMode);
              if (created instanceof TFile) {
                this.radarView.setTargetFile(created);
              }
              return;
            }
          }
          new Notice("No linked Vault note or local PDF available for this item yet.");
        }

        onOpen() {
          if (this.hostDoc && this.containerEl && this.hostDoc.body && this.containerEl.parentNode !== this.hostDoc.body) {
            try {
              this.hostDoc.body.appendChild(this.containerEl);
              if (this.hostDoc.defaultView) this.win = this.hostDoc.defaultView;
              const onEsc = (ev) => {
                if (ev.key === "Escape") {
                  if (ev.defaultPrevented) return;
                  const isTop =
                    typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.isTopmostModalInDoc === "function"
                      ? AporiaPipelineGuideUI.isTopmostModalInDoc(this.containerEl || this.modalEl)
                      : (() => {
                          const all = this.hostDoc.querySelectorAll(".modal-container");
                          return !all || !all.length || all[all.length - 1] === (this.containerEl || this.modalEl);
                        })();
                  if (!isTop) return;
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
            } catch (_) {}
          }
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.ensureAccessibleModalClose === "function") {
            AporiaPipelineGuideUI.ensureAccessibleModalClose(this);
          }
          this.render();
        }

        onClose() {
          if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
          this.contentEl.empty();
        }

        render() {
          const { contentEl } = this;
          contentEl.empty();
          contentEl.addClass("tpt-radar-browser-content");
          if (this.modalEl) {
            this.modalEl.addClass("tpt-radar-browser-modal");
            this.modalEl.toggleClass("is-wide", this.mode !== "search");
          }
          if (this.plugin) this.plugin._radarBrowserMode = this.mode;

          const theme = this.isLightTheme() ? "light" : "dark";
          const aaLight = theme === "light";

          // Unified Branded Modal Header (76x46 Bento + micro L2 TRIAGE pill under Bento + ALL-CAPS colored title + subtitle)
          const rbUhead = AporiaPipelineGuideUI.renderUnifiedHeader(contentEl, this.app, {
            variant: "modal",
            inModal: true,
            extraClass: "tpt-rb-header",
            tone: "radar",
            stageId: "l2",
            bentoSvg: typeof CommandCenterCore?.renderResearchRadarLogoBentoSVG === "function"
              ? CommandCenterCore.renderResearchRadarLogoBentoSVG(theme)
              : "",
            title: "Browse Research Radar Papers",
            subtitle: "Switch active paper across Search, Zotero Collections, or Obsidian Vault Folders",
            rightClass: "tpt-rb-brand-right",
          });
          const brandRight = rbUhead.rightEl;
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
            AporiaPipelineGuideUI.appendBetaBadge(brandRight, this.app, {
              sourcePluginId: "taxonomy-pdf-triage",
              sourcePluginName: "Browse Research Radar Papers",
            });
          }
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendCaptureCartButton === "function") {
            AporiaPipelineGuideUI.appendCaptureCartButton(brandRight, this.app, {
              compact: true,
              sourcePluginId: "taxonomy-pdf-triage",
              sourcePluginName: "Browse Research Radar Papers",
            });
          }
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
            AporiaPipelineGuideUI.appendSuiteDoctorButton(brandRight, this.app, {
              compact: true,
              sourcePluginId: "taxonomy-pdf-triage",
              sourcePluginName: "Browse Research Radar Papers",
            });
          }
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openStudioGuideModal === "function") {
            const rbHelpBtn = brandRight.createEl("button", {
              type: "button",
              cls: "aa-guide-icon-btn is-compact",
              attr: { "aria-label": "Open Research Radar Visual Guide" },
            });
            if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
              AporiaPipelineGuideUI.mountGuideQuestionIcon(rbHelpBtn, 13);
            } else {
              rbHelpBtn.textContent = "?";
            }
            setObsTip(rbHelpBtn, "Open Research Radar Visual Guide");
            rbHelpBtn.addEventListener("click", () => {
              AporiaPipelineGuideUI.openStudioGuideModal(this.app, "research-radar", {
                sourceEl: rbHelpBtn,
              });
            });
          }
          const aaSvg = [
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="22" height="22" role="img" aria-label="Aporia Atelier">`,
            `<path d="M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2" fill="none" stroke="${aaLight ? "#4F46E5" : "#6366F1"}" stroke-width="1.75" stroke-linecap="round"/>`,
            `<circle cx="22.3" cy="5.7" r="1.5" fill="${aaLight ? "#7C3AED" : "#A78BFA"}"/>`,
            `<path d="M 8.6 20.4 L 14 7.0 L 19.4 20.4" fill="none" stroke="${aaLight ? "#6D28D9" : "#8B5CF6"}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>`,
            `<line x1="10.6" y1="15.8" x2="17.4" y2="15.8" stroke="${aaLight ? "#5B21B6" : "#7C3AED"}" stroke-width="1.45" stroke-linecap="round"/>`,
            `<circle cx="14" cy="15.8" r="1.75" fill="${aaLight ? "#5B21B6" : "#7C3AED"}" stroke="${aaLight ? "#DDD6FE" : "#C4B5FD"}" stroke-width="0.9"/>`,
            `</svg>`,
          ].join("");
          const aaOrb = brandRight.createEl("button", { type: "button", cls: "tpt-aa-corner-seal is-in-modal" });
          setObsTip(aaOrb, "Aporia Atelier · Open Command Center");
          mountSvgStringSafely(aaOrb, aaSvg);
          aaOrb.addEventListener("click", () => {
            this.close();
            this.plugin.activateCommandCenterView("objectives");
          });

          // 3-Mode Bar (Search · Zotero Collections · Vault Folders)
          const modeRow = contentEl.createDiv({ cls: "tpt-rb-mode-row" });
          const modeTabs = modeRow.createDiv({ cls: "tpt-rb-mode-tabs aa-underline-tabs" });
          const modes = [
            { id: "search", icon: "search", label: "Search", tip: "Search all Vault notes, PDFs, & Zotero papers" },
            { id: "zotero", icon: "library", label: "Zotero Collections", tip: "Browse Zotero libraries & hierarchical collections" },
            { id: "vault", icon: "folder-tree", label: "Vault Folders", tip: "Browse Obsidian Vault folders" },
          ];
          for (const m of modes) {
            const isModeActive = this.mode === m.id;
            const btn = modeTabs.createEl("button", {
              type: "button",
              cls: `tpt-rb-mode-btn aa-underline-tab${isModeActive ? " is-active" : ""}`,
            });
            btn.setAttribute("aria-selected", isModeActive ? "true" : "false");
            const ic = btn.createSpan({ cls: "tpt-rb-mode-ic" });
            applyRadarIcon(ic, m.icon, m.label[0]);
            btn.createSpan({ text: m.label });
            setObsTip(btn, m.tip);
            btn.addEventListener("click", () => {
              if (this.mode === m.id) return;
              this.mode = m.id;
              this.render();
            });
          }

          const vaultItems = this.collectVaultItems();
          const zotData = this.collectZoteroData();
          const activePath = this.radarView?.activeFile?.path || "";

          if (this.mode === "zotero" && zotData.available) {
            const syncedCount = zotData.rows.filter((r) => Boolean(r.file)).length;
            mountRadarAvionicsRocker(modeRow, {
              label: `Vault Notes Only (${syncedCount})`,
              checked: this.zotNotesOnly,
              compact: true,
              cls: "tpt-rb-filter-rocker",
              tip: "Show only Zotero items that already have a synced Markdown Literature Note in this vault",
              onChange: (next) => {
                this.zotNotesOnly = next;
                this.render();
              },
            });
          }

          const renderPaperListInto = (host, listItems, focusInput) => {
            host.empty();
            const searchBar = host.createDiv({ cls: "tpt-rb-search-wrap" });
            const searchInput = searchBar.createEl("input", {
              type: "text",
              cls: "tpt-rb-search-input",
              placeholder:
                this.mode === "zotero"
                  ? "Filter Zotero papers in this collection…"
                  : this.mode === "vault"
                    ? "Filter Vault notes & PDFs in this folder…"
                    : "Search all Vault notes, PDFs, & Zotero papers…",
            });
            searchInput.value = this.filterText || "";
            const countBadge = searchBar.createSpan({ cls: "tpt-rb-count-badge", text: String(listItems.length) });
            const listEl = host.createDiv({ cls: "tpt-rb-list" });

            const drawRows = () => {
              listEl.empty();
              const q = String(this.filterText || "").trim().toLowerCase();
              const matches = q
                ? listItems.filter((it) => {
                    const hay = `${it.title || ""} ${it.citekey || ""} ${it.authorYear || ""} ${it.path || it.notePath || ""}`.toLowerCase();
                    return hay.includes(q);
                  })
                : listItems;
              countBadge.textContent = `${matches.length}`;
              if (!matches.length) {
                listEl.createDiv({ cls: "tpt-rb-empty", text: "No papers match this filter." });
                return;
              }
              const cap = Math.min(matches.length, 250);
              for (let i = 0; i < cap; i++) {
                const it = matches[i];
                const isActive = Boolean(activePath && (it.path === activePath || it.notePath === activePath));
                const row = listEl.createDiv({ cls: `tpt-rb-item${isActive ? " is-active" : ""}` });
                row.tabIndex = 0;
                const mainCol = row.createDiv({ cls: "tpt-rb-item-main" });
                mainCol.createDiv({ cls: "tpt-rb-item-title", text: it.title || "Untitled" });
                const metaLine = mainCol.createDiv({ cls: "tpt-rb-item-meta" });
                if (it.citekey) metaLine.createSpan({ cls: "tpt-rb-citekey", text: `@${it.citekey}` });
                if (it.authorYear) metaLine.createSpan({ cls: "tpt-rb-muted", text: it.authorYear });
                if (it.folderPath) metaLine.createSpan({ cls: "tpt-rb-muted", text: it.folderPath });

                const badges = row.createDiv({ cls: "tpt-rb-item-badges" });
                if (it.quoteCount > 0) {
                  badges.createSpan({ cls: "tpt-rb-pill is-quotes", text: `${it.quoteCount}q` });
                }
                if (it.file instanceof TFile) {
                  badges.createSpan({
                    cls: `tpt-rb-pill ${it.file.extension === "pdf" ? "is-pdf" : "is-note"}`,
                    text: it.file.extension === "pdf" ? "PDF" : "Note",
                  });
                } else if (it.hasPdf) {
                  badges.createSpan({ cls: "tpt-rb-pill is-zot-pdf", text: "Zot PDF" });
                } else {
                  badges.createSpan({ cls: "tpt-rb-pill is-meta", text: "Zotero" });
                }
                const openBtn = badges.createEl("button", { type: "button", cls: "tpt-rb-open-btn" });
                applyRadarIcon(openBtn, "external-link", "↗");
                setObsTip(openBtn, it.file ? "Inspect in Research Radar & open note in tab" : "Open in Zotero Desk");
                openBtn.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  this.pickItem(it, true).catch(() => {});
                });
                if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function") {
                  const cluster = AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
                    openBtn,
                    () => this.pickItem(it, true, { newWindow: true }).catch(() => {}),
                    { title: it.file ? "Open note in a floating pop-out window" : "Open PDF in a floating pop-out Reader window" }
                  );
                  if (cluster) cluster.addEventListener("click", (ev) => ev.stopPropagation());
                }

                setObsTip(row, it.path || it.notePath || it.title);
                row.addEventListener("click", () => {
                  this.pickItem(it, false).catch(() => {});
                });
                row.addEventListener("keydown", (ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    this.pickItem(it, ev.shiftKey).catch(() => {});
                  }
                });
              }
              if (matches.length > cap) {
                listEl.createDiv({
                  cls: "tpt-rb-empty",
                  text: `Showing first ${cap} of ${matches.length} papers — type to narrow results.`,
                });
              }
            };
            searchInput.addEventListener("input", () => {
              this.filterText = searchInput.value;
              drawRows();
            });
            drawRows();
            if (focusInput) setTimeout(() => { if (searchInput.isConnected) searchInput.focus(); }, 15);
          };

          // ── MODE 1: SEARCH ALL ──
          if (this.mode === "search") {
            const seenPaths = new Set();
            const combined = [];
            for (const v of vaultItems) {
              seenPaths.add(v.path);
              combined.push(v);
            }
            if (zotData.available) {
              for (const z of zotData.rows) {
                if (z.notePath && seenPaths.has(z.notePath)) continue;
                combined.push(z);
              }
            }
            const single = contentEl.createDiv({ cls: "tpt-rb-single-pane" });
            renderPaperListInto(single, combined, true);
            return;
          }

          // ── SPLIT PANE (ZOTERO COLLECTIONS OR VAULT FOLDERS) ──
          const split = contentEl.createDiv({ cls: "tpt-rb-split" });
          const leftPane = split.createDiv({ cls: "tpt-rb-tree" });
          const rightPane = split.createDiv({ cls: "tpt-rb-list-pane" });

          // ── MODE 2: ZOTERO COLLECTIONS ──
          if (this.mode === "zotero") {
            if (!zotData.available) {
              leftPane.createDiv({ cls: "tpt-rb-empty", text: "Zotero Desk not loaded." });
              rightPane.createDiv({
                cls: "tpt-rb-empty",
                text: "Enable Zotero Desk (L0) to browse Zotero libraries & collections here, or switch to Vault Folders / Search above.",
              });
              return;
            }
            const baseZotRows = this.zotNotesOnly ? zotData.rows.filter((r) => Boolean(r.file)) : zotData.rows;
            const folderGold = Boolean(zotData.zot?.settings?.folderIconStyle === "classic-gold");

            const getFilteredZot = () => {
              if (this.scopeRecent) {
                return baseZotRows.filter((r) => zotData.recentIds.has(r.id));
              }
              let colSet = null;
              if (this.scopeCol && this.scopeLib !== "all") {
                const treeObj = zotData.libTrees.get(this.scopeLib);
                colSet = treeObj ? collectSubtreeColKeys(treeObj.byKey, this.scopeCol) : new Set([this.scopeCol]);
              }
              return baseZotRows.filter((r) => {
                if (this.scopeLib !== "all" && r.libraryScope !== this.scopeLib) return false;
                if (colSet) {
                  return r.collectionKeys.some((ck) => colSet.has(String(ck || "").trim().toUpperCase()));
                }
                return true;
              });
            };

            const drawZotTree = () => {
              leftPane.empty();
              const allRow = leftPane.createDiv({
                cls: `tpt-rb-tree-row${this.scopeLib === "all" && !this.scopeCol && !this.scopeRecent ? " is-active" : ""}`,
              });
              const ai = allRow.createSpan({ cls: "tpt-rb-tree-ic is-lib" });
              applyRadarIcon(ai, "library", "Z");
              allRow.createSpan({ cls: "tpt-rb-tree-lbl", text: "All Zotero Papers" });
              allRow.createSpan({ cls: "tpt-rb-tree-cnt", text: String(baseZotRows.length) });
              allRow.addEventListener("click", () => {
                this.scopeLib = "all";
                this.scopeCol = null;
                this.scopeRecent = false;
                drawZotTree();
                renderPaperListInto(rightPane, getFilteredZot(), false);
              });

              const rrCount = baseZotRows.filter((r) => zotData.recentIds.has(r.id)).length;
              const rrRow = leftPane.createDiv({ cls: `tpt-rb-tree-row${this.scopeRecent ? " is-active" : ""}` });
              const rri = rrRow.createSpan({ cls: "tpt-rb-tree-ic is-clock" });
              applyRadarIcon(rri, "clock", "R");
              rrRow.createSpan({ cls: "tpt-rb-tree-lbl", text: "Recently Read" });
              rrRow.createSpan({ cls: "tpt-rb-tree-cnt", text: String(rrCount) });
              rrRow.addEventListener("click", () => {
                this.scopeLib = "all";
                this.scopeCol = null;
                this.scopeRecent = true;
                drawZotTree();
                renderPaperListInto(rightPane, getFilteredZot(), false);
              });

              const drawColNodes = (nodes, apiPath, depth) => {
                for (const n of nodes) {
                  const nk = `${apiPath}:${n.key}`;
                  const hasKids = n.children && n.children.length > 0;
                  const isExp = this.expandedCols.has(nk);
                  const row = leftPane.createDiv({
                    cls: `tpt-rb-tree-row is-col${this.scopeLib === apiPath && this.scopeCol === n.key ? " is-active" : ""}`,
                  });
                  row.style.paddingLeft = `${8 + depth * 12}px`;
                  if (hasKids) {
                    const tog = row.createSpan({ cls: "tpt-rb-tree-tog", text: isExp ? "▾" : "▸" });
                    tog.addEventListener("click", (ev) => {
                      ev.stopPropagation();
                      if (this.expandedCols.has(nk)) this.expandedCols.delete(nk);
                      else this.expandedCols.add(nk);
                      drawZotTree();
                    });
                  } else {
                    row.createSpan({ cls: "tpt-rb-tree-tog is-spacer", text: "·" });
                  }
                  const fi = row.createSpan({ cls: `tpt-rb-tree-ic is-folder${folderGold ? " is-gold" : ""}` });
                  applyRadarIcon(fi, hasKids && isExp ? "folder-open" : "folder", "");
                  row.createSpan({ cls: "tpt-rb-tree-lbl", text: n.name });
                  if (n.totalCount > 0) row.createSpan({ cls: "tpt-rb-tree-cnt", text: String(n.totalCount) });
                  setObsTip(row, `${n.name} (${n.totalCount} items)`);
                  row.addEventListener("click", () => {
                    this.scopeLib = apiPath;
                    this.scopeCol = n.key;
                    this.scopeRecent = false;
                    drawZotTree();
                    renderPaperListInto(rightPane, getFilteredZot(), false);
                  });
                  if (hasKids && isExp) drawColNodes(n.children, apiPath, depth + 1);
                }
              };

              for (const lib of zotData.libs) {
                const isGroup = lib.type === "group";
                const lCount = baseZotRows.filter((r) => r.libraryScope === lib.apiPath).length;
                const lRow = leftPane.createDiv({
                  cls: `tpt-rb-tree-row is-lib-root${this.scopeLib === lib.apiPath && !this.scopeCol && !this.scopeRecent ? " is-active" : ""}`,
                });
                const li = lRow.createSpan({ cls: `tpt-rb-tree-ic is-lib${isGroup ? " is-group" : ""}` });
                applyRadarIcon(li, "landmark", "L");
                lRow.createSpan({ cls: "tpt-rb-tree-lbl", text: lib.name || lib.apiPath });
                lRow.createSpan({ cls: "tpt-rb-tree-cnt", text: String(lCount) });
                lRow.addEventListener("click", () => {
                  this.scopeLib = lib.apiPath;
                  this.scopeCol = null;
                  this.scopeRecent = false;
                  drawZotTree();
                  renderPaperListInto(rightPane, getFilteredZot(), false);
                });
                const treeObj = zotData.libTrees.get(lib.apiPath);
                if (treeObj && treeObj.roots.length) drawColNodes(treeObj.roots, lib.apiPath, 0);
              }
            };

            drawZotTree();
            renderPaperListInto(rightPane, getFilteredZot(), true);
            return;
          }

          // ── MODE 3: VAULT FOLDERS ──
          const folderTree = buildVaultFolderTree(vaultItems);
          const getFilteredVault = () => {
            if (!this.vaultFolder) return vaultItems;
            const prefix = `${this.vaultFolder}/`;
            return vaultItems.filter((it) => it.folderPath === this.vaultFolder || String(it.folderPath || "").startsWith(prefix));
          };

          const drawVaultTree = () => {
            leftPane.empty();
            const drawNode = (node, depth) => {
              const kids = Array.from(node.children.values()).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
              const hasKids = kids.length > 0 && depth > 0;
              const isExp = depth === 0 || this.expandedFolders.has(node.path);
              const row = leftPane.createDiv({ cls: `tpt-rb-tree-row${this.vaultFolder === node.path ? " is-active" : ""}` });
              row.style.paddingLeft = `${6 + depth * 12}px`;
              if (hasKids) {
                const tog = row.createSpan({ cls: "tpt-rb-tree-tog", text: isExp ? "▾" : "▸" });
                tog.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  if (this.expandedFolders.has(node.path)) this.expandedFolders.delete(node.path);
                  else this.expandedFolders.add(node.path);
                  drawVaultTree();
                });
              } else if (depth > 0) {
                row.createSpan({ cls: "tpt-rb-tree-tog is-spacer", text: "·" });
              }
              const fi = row.createSpan({ cls: "tpt-rb-tree-ic is-folder" });
              applyRadarIcon(fi, depth === 0 ? "folder-tree" : (hasKids && isExp ? "folder-open" : "folder"), "");
              row.createSpan({ cls: "tpt-rb-tree-lbl", text: node.name });
              row.createSpan({ cls: "tpt-rb-tree-cnt", text: String(node.totalCount) });
              if (node.path) setObsTip(row, `${node.path} (${node.totalCount} papers)`);
              row.addEventListener("click", () => {
                this.vaultFolder = node.path;
                drawVaultTree();
                renderPaperListInto(rightPane, getFilteredVault(), false);
              });
              if (isExp) {
                for (const k of kids) drawNode(k, depth + 1);
              }
            };
            drawNode(folderTree, 0);
          };

          drawVaultTree();
          renderPaperListInto(rightPane, getFilteredVault(), true);
        }
      }
    : null;

  return class ResearchRadarView extends ItemView {
    constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
      this.activeFile = null;
      this.activeZoteroItem = null;
      this.snapshot = null;
      this.isPinned = false;
      this.selectedSlotNum = null;
      this.showAllSlotQuotes = false;
      this.selectedEdgeKind = "all";
      this.showAllNeighbors = false;
      this.selectedNeighborIndex = 0;
      this.scholarlyExpanded = false;
      this.showRadarGuide = false;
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
        this.activeZoteroItem = null;
        this.activeFile = file;
        this.resetPaperViewState();
        this.refresh({ force: true, explicitFile: file });
      }
    }

    setTargetZoteroItem(zoteroRow) {
      if (!zoteroRow || typeof zoteroRow !== "object") return;
      if (zoteroRow.notePath) {
        const nf = this.app?.vault?.getAbstractFileByPath?.(zoteroRow.notePath);
        if (nf instanceof TFile) {
          this.setTargetFile(nf);
          return;
        }
      }
      this.activeFile = null;
      this.activeZoteroItem = zoteroRow;
      this.resetPaperViewState();
      const citekey = String(zoteroRow.citekey || "").replace(/^@/, "").trim();
      const title = String(zoteroRow.title || citekey || zoteroRow.key || "Zotero Item").trim();
      const creators = String(zoteroRow.creators || zoteroRow.authorYear || "").trim();
      const year = String(zoteroRow.year || "").trim();
      const authorByline = [creators, year && !creators.includes(year) ? `(${year})` : ""].filter(Boolean).join(" ");
      const abstractNote = String(zoteroRow.abstractNote || "").trim();
      const tags = Array.isArray(zoteroRow.tags) ? zoteroRow.tags : [];
      const activeProfs = (this.plugin?.settings?.researchProfiles || []).filter((p) => p && !p.archived && p.enabled !== false);
      const hay = `${title} ${abstractNote} ${tags.join(" ")}`.toLowerCase();
      const objectiveAlignments = [];
      for (const p of activeProfs) {
        const lenses = Array.isArray(p.lensEntries) ? p.lensEntries : [];
        const matchedLenses = [];
        let hits = 0;
        const objWords = String(p.objective || p.name || "").toLowerCase().match(/[a-z0-9]{4,}/g) || [];
        const uniqWords = [...new Set(objWords)].slice(0, 18);
        for (const w of uniqWords) {
          if (hay.includes(w)) hits++;
        }
        for (const l of lenses) {
          const lTokens = `${l.name || ""} ${l.definition || ""}`.toLowerCase().match(/[a-z0-9]{4,}/g) || [];
          if (lTokens.some((tok) => hay.includes(tok))) matchedLenses.push(l.name);
        }
        const rawPct = uniqWords.length ? Math.round(((hits + matchedLenses.length * 2) / (uniqWords.length + Math.max(1, lenses.length) * 2)) * 100) : 0;
        if (rawPct > 0 || matchedLenses.length > 0) {
          objectiveAlignments.push({
            id: p.id,
            name: p.name || p.id,
            color: p.color || "#FFD400",
            scorePct: Math.min(98, Math.max(12, rawPct)),
            matchedLenses,
          });
        }
      }
      objectiveAlignments.sort((a, b) => b.scorePct - a.scorePct);
      this.snapshot = {
        isTriaged: false,
        isZoteroUnimported: true,
        title,
        displayLabel: citekey ? `@${citekey}` : title,
        citekey,
        authorByline,
        abstractNote,
        objectiveAlignments,
      };
      this.render();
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
      if (this.isPinned && this.activeZoteroItem && !explicitFile) {
        this.render();
        return;
      }
      const file = this.resolveTargetDocumentFile(explicitFile);
      const prevPath = this.activeFile ? this.activeFile.path : "";
      const nextPath = file ? file.path : "";
      if (!file && this.activeZoteroItem && !explicitFile) {
        this.render();
        return;
      }
      if (file) {
        this.activeZoteroItem = null;
      }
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
      try {
        if (typeof this.plugin?.getActiveStudySummaryMeta === "function") {
          const meta = this.plugin.getActiveStudySummaryMeta();
          if (meta) {
            const pack = meta.packName && meta.packName.length > 20 ? `${meta.packName.slice(0, 19)}…` : meta.packName || "Custom";
            return `Pack: ${pack} · ${meta.objectiveCount || 0} Obj`;
          }
        }
      } catch (_) {}
      if (this.isPinned && this.snapshot) {
        return `Pinned · ${this.snapshot.displayLabel || this.activeFile?.basename || "Active Paper"}`;
      }
      return "Ambient Paper Intelligence";
    }

    renderHeader(contentEl, theme) {
      const head = contentEl.createDiv({ cls: "tpt-radar-head" });
      const radarSvg = typeof CommandCenterCore?.renderResearchRadarLogoBentoSVG === "function"
        ? CommandCenterCore.renderResearchRadarLogoBentoSVG(theme)
        : "";
      let logoCol;
      let subrowEl = null;
      let headActs;
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.renderUnifiedHeader === "function") {
        const uhead = AporiaPipelineGuideUI.renderUnifiedHeader(head, this.app, {
          variant: "sidebar",
          navView: this,
          extraClass: "tpt-radar-head-brand",
          logoClass: "tpt-radar-logo-host",
          titleClass: "tpt-radar-title-txt",
          subtitleClass: "tpt-radar-subtitle",
          rightClass: "tpt-radar-head-acts",
          dockClass: "tpt-radar-suite-strip",
          tone: "radar",
          stageId: "l2",
          selfTarget: "research-radar",
          bentoSvg: radarSvg,
          title: "Research Radar",
          subtitle: this.buildHeaderSubtitle(),
        });
        logoCol = uhead.logoColEl;
        subrowEl = uhead.subrowEl;
        headActs = uhead.rightEl;
      } else {
        const brand = head.createDiv({ cls: "tpt-radar-head-brand" });
        logoCol = brand.createDiv({ cls: "aa-logo-stage-col" });
        const logoHost = logoCol.createDiv({ cls: "tpt-radar-logo-host" });
        if (radarSvg) mountSvgStringSafely(logoHost, radarSvg);
        const titles = brand.createDiv({ cls: "tpt-radar-head-titles" });
        const titleRow = titles.createDiv({ cls: "tpt-radar-title-row" });
        titleRow.createSpan({ cls: "tpt-radar-title-txt", text: "Research Radar" });
        headActs = titleRow.createDiv({ cls: "tpt-radar-head-acts" });
        this.renderSuiteStrip(titles);
        titles.createDiv({ cls: "tpt-radar-subtitle", text: this.buildHeaderSubtitle() });
      }
      const subByline = (subrowEl || head)?.querySelector?.(".tpt-radar-subtitle");
      if (subByline) {
        let packTip = "Active Study Pack & armed Research Objectives — Click to open Aporia Atelier Command Center";
        try {
          const meta = typeof this.plugin?.getActiveStudySummaryMeta === "function" ? this.plugin.getActiveStudySummaryMeta() : null;
          if (meta) {
            packTip = `Active Study Pack: ${meta.packName || "Custom"} · ${meta.objectiveCount || 0} Research Objective(s) armed — Click to manage in Command Center`;
          }
        } catch (_) {}
        subByline.classList?.add?.("is-clickable");
        setObsTip(subByline, packTip);
        subByline.addEventListener?.("click", (ev) => {
          const colRoot = head.querySelector?.(".aa-uhead.is-sidebar");
          if (colRoot && typeof colRoot.__aaIsSidebarCollapsed === "function" && colRoot.__aaIsSidebarCollapsed()) {
            ev?.stopPropagation?.();
            if (typeof colRoot.__aaSetSidebarCollapsed === "function") {
              colRoot.__aaSetSidebarCollapsed(false, true);
            }
            return;
          }
          ev?.stopPropagation?.();
          this.plugin?.activateCommandCenterView?.("objectives");
        });
      }

      const refBtn = headActs.createEl("button", {
        type: "button",
        cls: "tpt-radar-head-btn",
        text: "↻",
      });
      setObsTip(refBtn, "Refresh Research Radar for the current Target paper");
      refBtn.addEventListener("click", () => this.refresh({ force: true }));

      if (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.appendSuiteDoctorButton) {
        AporiaPipelineGuideUI.appendSuiteDoctorButton(headActs, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Research Radar",
        });
      }

      const guideBtn = headActs.createEl("button", {
        type: "button",
        cls: `aa-guide-icon-btn is-compact${this.showRadarGuide ? " is-active" : ""}`,
      });
      guideBtn.setAttribute("aria-label", "Research Radar quick guide");
      guideBtn.setAttribute("aria-pressed", String(this.showRadarGuide));
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
        AporiaPipelineGuideUI.mountGuideQuestionIcon(guideBtn, 13);
      } else {
        guideBtn.textContent = "?";
      }
      setObsTip(guideBtn, "Open Research Radar — 4-Tab Paper & Ego-Network Visual Guide");
      guideBtn.addEventListener("click", () => {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openStudioGuideModal === "function") {
          AporiaPipelineGuideUI.openStudioGuideModal(this.app, "research-radar", {
            sourceEl: guideBtn,
            actions: [
              {
                label: "🎛️ Open Command",
                accent: true,
                closeOnClick: true,
                onClick: () => this.plugin.activateCommandCenterView("objectives"),
              },
            ],
          });
          return;
        }
        this.showRadarGuide = !this.showRadarGuide;
        this.render();
      });

      const aaRadar = headActs.createEl("button", {
        type: "button",
        cls: "tpt-aa-mark is-icon-only is-clickable",
      });
      setObsTip(aaRadar, "Aporia Atelier · Click to open Aporia Atelier Command");
      const aaLight = theme === "light";
      mountSvgStringSafely(
        aaRadar,
        [
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="16" height="16" role="img" aria-label="Aporia Atelier">`,
          `<path d="M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2" fill="none" stroke="${aaLight ? "#4F46E5" : "#6366F1"}" stroke-width="1.75" stroke-linecap="round"/>`,
          `<circle cx="22.3" cy="5.7" r="1.5" fill="${aaLight ? "#7C3AED" : "#A78BFA"}"/>`,
          `<path d="M 8.6 20.4 L 14 7.0 L 19.4 20.4" fill="none" stroke="${aaLight ? "#6D28D9" : "#8B5CF6"}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>`,
          `<line x1="10.6" y1="15.8" x2="17.4" y2="15.8" stroke="${aaLight ? "#5B21B6" : "#7C3AED"}" stroke-width="1.45" stroke-linecap="round"/>`,
          `<circle cx="14" cy="15.8" r="1.75" fill="${aaLight ? "#5B21B6" : "#7C3AED"}" stroke="${aaLight ? "#DDD6FE" : "#C4B5FD"}" stroke-width="0.9"/>`,
          `</svg>`,
        ].join("")
      );
      aaRadar.addEventListener("click", () => this.plugin.activateCommandCenterView("objectives"));
    }

    renderSuiteStrip(hostEl) {
      const plugins = (this.app && this.app.plugins && this.app.plugins.plugins) || {};
      const cmds = (this.app && this.app.commands && this.app.commands.commands) || {};
      const execCmd = (id) => {
        if (cmds[id] && this.app && this.app.commands && typeof this.app.commands.executeCommandById === "function") {
          this.app.commands.executeCommandById(id);
          return true;
        }
        return false;
      };
      const defs = [
        { target: "zotero-desk", pluginId: "taxonomy-zotero-sync", icon: "library", tone: "zotero", label: "Zotero Desk", tip: "L0 · Zotero Desk — Open Library & Sync", run: () => { const p = plugins["taxonomy-zotero-sync"]; if (p && typeof p.openCommandCenter === "function") { p.openCommandCenter("sync"); return; } execCmd("taxonomy-zotero-sync:open-command-center"); } },
        { target: "library-sentinel", pluginId: "taxonomy-zotero-sync", icon: "shield-check", tone: "sentinel", label: "Library Sentinel", tip: "L0 · Library Sentinel — Open Right Sidebar (APA 7, Preprints, Filenames & Hygiene)", run: () => { const p = plugins["taxonomy-zotero-sync"]; if (p && typeof p.openSentinelSidebar === "function") { p.openSentinelSidebar(); return; } execCmd("taxonomy-zotero-sync:open-sentinel-sidebar"); } },
        { target: "taxonomy-notetaker", pluginId: "taxonomy-notetaker", icon: "highlighter", tone: "notetaker", label: "Taxonomy Note-Taker", tip: "L1 · Taxonomy Note-Taker — Open 9-Slot Coding Palette & Quick Guide", run: () => { const tnt = plugins["taxonomy-notetaker"]; const hasEd = typeof tnt?.getActiveEditorAnyView === "function" ? Boolean(tnt.getActiveEditorAnyView()) : true; if (!(hasEd && execCmd("taxonomy-notetaker:taxonomy-open-floating-palette")) && !execCmd("taxonomy-notetaker:taxonomy-quick-start-guide") && !execCmd("taxonomy-notetaker:taxonomy-open-floating-palette")) { this.plugin?.openPluginSettingsTab?.("taxonomy-notetaker"); } } },
        { target: "qualitative-studio", pluginId: "qualitative-studio", icon: "tags", tone: "qual", label: "Qualitative Studio", tip: "L1.5 · Qualitative Studio — Open CAQDAS Workspace", run: () => { const p = plugins["qualitative-studio"]; if (p && typeof p.activateView === "function") { p.activateView(); return; } execCmd("qualitative-studio:open-qualitative-studio"); } },
        { target: "command-center", pluginId: "taxonomy-pdf-triage", icon: "layout-dashboard", tone: "cc", label: "Command Center", tip: "Aporia Atelier Command Center", run: () => { const p = plugins["taxonomy-pdf-triage"]; if (p && typeof p.activateCommandCenterView === "function") { p.activateCommandCenterView("objectives"); return; } execCmd("taxonomy-pdf-triage:open-command-center"); } },
        { target: "taxonomy-constellation", pluginId: "taxonomy-constellation", icon: "sparkles", tone: "constellation", label: "Taxonomy Constellation", tip: "L3 · Taxonomy Constellation — Open Visual Literature Canvas", run: () => { const p = plugins["taxonomy-constellation"]; if (p && typeof p.activateView === "function") { p.activateView(); return; } execCmd("taxonomy-constellation:open-constellation"); } },
        { target: "evidence-loom", pluginId: "evidence-loom", icon: "layers", tone: "loom", label: "Evidence Loom", tip: "L3.5 · Evidence Loom — Open Manuscript Outliner", run: () => { const p = plugins["evidence-loom"]; if (p && typeof p.activateView === "function") { p.activateView(); return; } execCmd("evidence-loom:open-evidence-loom"); } },
        { target: "citation-provenance", pluginId: "citation-provenance", icon: "shield-check", tone: "shield", label: "Citation Provenance", tip: "L4 · Citation Provenance — Open Audit Sidebar", run: () => { const p = plugins["citation-provenance"]; if (p && typeof p.activateView === "function") { p.activateView(); return; } execCmd("citation-provenance:open-sidebar"); } },
        { target: "atelier-organon", pluginId: "atelier-organon", icon: "compass", tone: "organon", label: "Atelier Organon", tip: "L5 · Atelier Organon — Open AI Workbench", run: () => { const p = plugins["atelier-organon"]; if (p && typeof p.activateView === "function") { p.activateView(); return; } execCmd("atelier-organon:open-workbench"); } },
        { target: "vault-fleet-sync", pluginId: "vault-fleet-sync", icon: "folder-sync", tone: "fleet", label: "Vault Fleet Sync", tip: "L5 · Vault Fleet Sync — Open Fleet Matrix", run: () => { const p = plugins["vault-fleet-sync"]; if (p && typeof p.activateMatrixView === "function") { p.activateMatrixView(); return; } execCmd("vault-fleet-sync:open-fleet-matrix"); } },
      ];
      const items = defs.filter((d) => Boolean(plugins[d.pluginId]));
      if (!items.length) return;
      const strip = hostEl.createDiv({ cls: "tpt-radar-suite-strip" });
      for (const item of items) {
        const btn = strip.createEl("button", { type: "button", cls: `tpt-suite-icon-btn is-suite-${item.tone}` });
        btn.dataset.suiteTarget = item.target;
        btn.setAttribute("aria-label", item.tip);
        if (typeof setIcon === "function") setIcon(btn, item.icon);
        else btn.textContent = item.label[0];
        setObsTip(btn, item.tip);
        btn.addEventListener("click", () => item.run());
      }
    }

    renderStudyChronicleTracker(contentEl) {
      if (typeof AporiaPipelineGuideUI === "undefined" || typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime !== "function") {
        return;
      }
      const rt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app);
      const chron = rt.getDisplayedChronicle();
      const traffic = rt.getTrafficLights(chron);
      const strip = contentEl.createDiv({ cls: "tpt-radar-chron-card" });
      const top = strip.createDiv({ cls: "tpt-radar-chron-head" });
      const titleWrap = top.createDiv({ cls: "tpt-radar-chron-title-wrap" });
      const headLed = titleWrap.createSpan({
        cls: `tpt-radar-chron-head-led is-${traffic.overallStatus || "gray"}`,
      });
      void headLed;
      if (rt.isInspecting()) {
        titleWrap.createSpan({ cls: "tpt-radar-chron-mode-tag", text: "INSPECT" });
      }
      const titleBtn = titleWrap.createSpan({
        cls: "tpt-radar-chron-title",
        text: chron.studyName,
      });
      setObsTip(titleBtn, `Study Chronicle (${traffic.overallLabel}) — click to open Chronicle Library in Command Center`);
      titleBtn.addEventListener("click", () => {
        if (this.plugin && typeof this.plugin.activateCommandCenterView === "function") {
          this.plugin.activateCommandCenterView("chronicle");
        }
      });
      const statCluster = top.createDiv({ cls: "tpt-radar-chron-stats" });
      let objMeta = null;
      try {
        objMeta = typeof this.plugin?.getActiveStudySummaryMeta === "function" ? this.plugin.getActiveStudySummaryMeta() : null;
      } catch (_) {}
      if (objMeta && typeof objMeta.objectiveCount === "number") {
        const objBtn = statCluster.createEl("button", {
          type: "button",
          cls: "tpt-radar-badge is-mono is-sky is-clickable tpt-radar-chron-stat",
          text: `${objMeta.objectiveCount} OBJ`,
        });
        setObsTip(
          objBtn,
          `Active Study Pack: ${objMeta.packName || "Custom"} · ${objMeta.objectiveCount} Research Objective(s) armed — Click to manage in Command Center`
        );
        objBtn.addEventListener("click", () => {
          if (this.plugin && typeof this.plugin.activateCommandCenterView === "function") {
            this.plugin.activateCommandCenterView("objectives");
          }
        });
      }
      const statBadge = statCluster.createSpan({
        cls: `tpt-radar-badge is-mono tpt-radar-chron-stat ${traffic.overallStatus === "orange" ? "is-amber" : traffic.overallStatus === "green" ? "is-emerald" : "is-muted"}`,
        text: `${traffic.completedCount}/${traffic.totalStages} STAGES`,
      });
      setObsTip(statBadge, traffic.overallLabel);

      const grid = strip.createDiv({ cls: "tpt-radar-chron-lights" });
      for (let i = 0; i < traffic.stages.length; i++) {
        const st = traffic.stages[i];
        const lamp = grid.createEl("button", {
          type: "button",
          cls: `tpt-radar-chron-lamp is-${st.light}`,
        });
        lamp.createSpan({ cls: "tpt-radar-chron-dot" });
        lamp.createSpan({ text: st.code });
        const tipLines = [`${st.glyph} ${st.code} — ${st.title} (${st.statusLabel})`];
        if (st.headline) tipLines.push(st.headline);
        if (st.reasons && st.reasons.length) tipLines.push(`Alert: ${st.reasons.join("; ")}`);
        tipLines.push("Click to inspect in Study Chronicle");
        setObsTip(lamp, tipLines.join("\n"));
        lamp.addEventListener("click", async () => {
          if (this.plugin && typeof this.plugin.activateCommandCenterView === "function") {
            this.plugin._focusChronicleLevel = st.code;
            const ccView = await this.plugin.activateCommandCenterView("chronicle");
            try { ccView?.contentEl?.ownerDocument?.defaultView?.focus?.(); } catch (_) {}
          } else if (typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function") {
            AporiaPipelineGuideUI.openPipelineGuideModal(this.app, st.stageId, lamp, "chronicle");
          }
        });
      }
    }

    openPaperBrowserModal() {
      if (!RadarPaperBrowserModal) {
        new Notice("Paper browser modal is unavailable in this environment.");
        return;
      }
      const hostDoc = this.contentEl?.ownerDocument || (typeof document !== "undefined" ? document : null);
      try { hostDoc?.defaultView?.focus?.(); } catch (_) {}
      const modal = new RadarPaperBrowserModal(this.app, this, hostDoc);
      modal.open();
      if (hostDoc && modal.containerEl && hostDoc.body && modal.containerEl.parentNode !== hostDoc.body) {
        try {
          hostDoc.body.appendChild(modal.containerEl);
          if (hostDoc.defaultView) modal.win = hostDoc.defaultView;
        } catch (_) {}
      }
    }

    renderPaperSwitcher(contentEl) {
      const corpus = Array.isArray(this.plugin?._lastCorpusSaturationItems)
        ? this.plugin._lastCorpusSaturationItems
        : [];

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

      const wrap = contentEl.createDiv({ cls: `tpt-radar-switcher-wrap${this.isPinned ? " is-pinned" : ""}` });
      const tagEl = wrap.createSpan({ cls: "tpt-radar-switcher-tag", text: "TARGET" });
      setObsTip(
        tagEl,
        this.isPinned
          ? "Target paper is pinned — Research Radar stays locked on this paper while you browse other notes"
          : "Active Target paper — automatically follows your focused editor tab unless pinned"
      );
      const switcherOpts = options.length
        ? options.map((opt) => ({ value: opt.path, label: opt.label }))
        : [{ value: "", label: "Browse Zotero Collections or Vault…", disabled: true }];
      const activePathVal =
        this.activeFile && options.some((opt) => opt.path === this.activeFile.path)
          ? this.activeFile.path
          : (switcherOpts[0]?.value || "");
      const sel = mountRadarAvionicsSelect(wrap, {
        cls: "tpt-radar-switcher is-compact",
        heading: "Research Radar Target Paper",
        ariaLabel: "Switch Research Radar target paper",
        app: this.app,
        value: activePathVal,
        options: switcherOpts,
      });
      sel.addEventListener("change", () => {
        const targetPath = String(sel.value || "").trim();
        if (!targetPath) return;
        const targetFile = this.app?.vault?.getAbstractFileByPath?.(targetPath);
        if (targetFile instanceof TFile) {
          this.setTargetFile(targetFile);
        }
      });

      const pinBtn = wrap.createEl("button", {
        type: "button",
        cls: `tpt-radar-icon-btn is-target-tool${this.isPinned ? " is-active" : ""}`,
      });
      pinBtn.setAttribute?.("aria-pressed", String(this.isPinned));
      applyRadarIcon(pinBtn, "pin", "📌");
      setObsTip(
        pinBtn,
        this.isPinned
          ? "Target pinned — click to unpin so Research Radar follows your active tab again"
          : "Pin Target paper — lock Research Radar on this paper while browsing other notes"
      );
      pinBtn.addEventListener("click", () => {
        this.isPinned = !this.isPinned;
        this.render();
      });

      const browseBtn = wrap.createEl("button", { type: "button", cls: "tpt-radar-browse-btn" });
      browseBtn.setAttribute("aria-label", "Browse papers (Search · Zotero Collections · Vault Folders)");
      applyRadarIcon(browseBtn, "folder-search", "▤");
      setObsTip(browseBtn, "Browse papers (Search · Zotero Collections · Vault Folders)");
      browseBtn.addEventListener("click", () => this.openPaperBrowserModal());
    }

    renderRadarGuideCard(contentEl) {
      if (!this.showRadarGuide) return;
      const g = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-guide-card" });
      const gh = g.createDiv({ cls: "tpt-radar-subhead" });
      gh.createSpan({ cls: "tpt-radar-kicker is-violet", text: "Research Radar · Quick Guide" });
      const closeBtn = gh.createEl("button", { cls: "tpt-radar-pager-btn", text: "×" });
      closeBtn.type = "button";
      setObsTip(closeBtn, "Close guide");
      closeBtn.addEventListener("click", () => {
        this.showRadarGuide = false;
        this.render();
      });
      const steps = [
        ["1", "9-Color Ribbon & Coverage", "Click any colored segment or slot chip to inspect verbatim quotes and jump straight to the passage. Click SUM · VB · NLM · CON pills to launch or inspect each artifact, or click ▶ Triage This Paper on untriaged notes/PDFs."],
        ["2", "Armed Objectives", "Alignment rows score this paper against your active Command Center objectives. Click any objective row to jump straight to Objectives."],
        ["3", "Mini Ego-Constellation", "Filter neighbors by Clash, Bridge, Gap, Method, or Shared lens. Click nodes or ‹ › to cycle comparison pairs, copy Markdown pairs, or expand in Constellation."],
        ["4", "Study Chronicle 8-Lamp Tracker", "Ambient L0–L5 Traffic Lights (🟢 Fresh / 🟠 Stale / ⚪ Unrun) show live study health. Click any lamp to jump straight to that stage card in Study Chronicle."],
      ];
      const list = g.createDiv({ cls: "tpt-radar-guide-list" });
      for (const [num, title, desc] of steps) {
        const row = list.createDiv({ cls: "tpt-radar-guide-item" });
        row.createSpan({ cls: "tpt-radar-guide-num", text: num });
        const body = row.createDiv({ cls: "tpt-radar-guide-body" });
        body.createDiv({ cls: "tpt-radar-guide-title", text: title });
        body.createDiv({ cls: "tpt-radar-guide-desc", text: desc });
      }
    }

    render() {
      const { contentEl } = this;
      if (!contentEl) return;
      contentEl.empty();
      contentEl.addClass("tpt-radar-root");

      const theme = this.isLightTheme() ? "light" : "dark";
      this.renderHeader(contentEl, theme);
      this.renderRadarGuideCard(contentEl);
      this.renderStudyChronicleTracker(contentEl);
      this.renderPaperSwitcher(contentEl);

      if (this.activeZoteroItem && !this.activeFile && this.snapshot) {
        const zRow = this.activeZoteroItem;
        const snap = this.snapshot;
        const hasPdf = Boolean(zRow.hasPdf);
        const zCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        const topRow = zCard.createDiv({ cls: "tpt-radar-calm-head" });
        const leadRow = topRow.createDiv({ cls: "tpt-radar-calm-lead" });
        leadRow.createSpan({ cls: "tpt-radar-badge is-sky", text: "📚 Zotero Desk" });
        if (hasPdf && typeof this.plugin?.openZoteroDeskTriageWorkspace === "function") {
          const triageBtn = makeRadarActionBtn(topRow, "tpt-radar-btn is-primary tpt-radar-triage-corner", "▶ Triage Zotero PDF");
          triageBtn.addEventListener("click", () => {
            this.plugin.openZoteroDeskTriageWorkspace([zRow], { sourceEl: triageBtn });
          });
        }
        const badgeRow = zCard.createDiv({ cls: "tpt-radar-pills" });
        badgeRow.createSpan({ cls: "tpt-radar-badge is-muted", text: hasPdf ? "📄 PDF Attached · Unsynced Note" : "Metadata Only" });
        if (snap.citekey) {
          const ckBtn = badgeRow.createEl("button", { cls: "tpt-radar-badge is-mono is-clickable", text: `@${snap.citekey}` });
          ckBtn.type = "button";
          setObsTip(ckBtn, `Copy [@${snap.citekey}]`);
          ckBtn.addEventListener("click", () => copyTextSafely(`[@${snap.citekey}]`, `Copied [@${snap.citekey}]`, this.contentEl?.ownerDocument));
        }
        this.renderPrismaTierQuickGroup(badgeRow, { snap, activeFile: null, zRow });
        zCard.createDiv({ cls: "tpt-radar-doc-title", text: snap.title });
        if (snap.authorByline) {
          zCard.createDiv({ cls: "tpt-radar-byline", text: snap.authorByline });
        }
        if (snap.abstractNote) {
          const absShort = snap.abstractNote.length > 320 ? `${snap.abstractNote.slice(0, 317)}…` : snap.abstractNote;
          zCard.createDiv({ cls: "tpt-radar-muted", text: absShort });
        } else {
          zCard.createDiv({
            cls: "tpt-radar-muted",
            text: hasPdf
              ? "Selected Zotero item has an attached PDF ready for direct Taxonomy Triage or Literature Note import."
              : "Selected Zotero item has no attached PDF or Vault Literature Note yet. Import its Literature Note to annotate or code.",
          });
        }
        if (Array.isArray(snap.objectiveAlignments) && snap.objectiveAlignments.length > 0) {
          const preObj = zCard.createDiv({ cls: "tpt-radar-section" });
          preObj.createDiv({ cls: "tpt-radar-kicker", text: "Pre-Triage Objective Match" });
          this.renderObjectiveChips(preObj, snap.objectiveAlignments, 4);
        }
        const actRow = zCard.createDiv({ cls: "tpt-radar-actions" });
        const zotPlugin = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"] || null;
        if (zotPlugin && typeof zotPlugin.openOrCreateNoteForItem === "function") {
          const syncNoteBtn = makeRadarActionBtn(actRow, "tpt-radar-btn", "📝 Import Literature Note");
          syncNoteBtn.addEventListener("click", async () => {
            const created = await zotPlugin.openOrCreateNoteForItem(zRow.libraryScope || "users/0", zRow.key, "tab");
            if (created instanceof TFile) this.setTargetFile(created);
          });
        }
        if (hasPdf && zotPlugin && zRow.primaryPdf && typeof zotPlugin.openPdfInReaderTab === "function") {
          const buildZotPdfSpec = () => ({
            libraryScope: zRow.libraryScope || "users/0",
            attachmentKey: zRow.primaryPdf.key,
            parentKey: zRow.key,
            filename: zRow.primaryPdf.filename,
            title: zRow.title,
          });
          const openPdfBtn = makeRadarActionBtn(actRow, "tpt-radar-btn", "📖 Read PDF");
          openPdfBtn.addEventListener("click", () => {
            zotPlugin.openPdfInReaderTab(buildZotPdfSpec(), "tab");
          });
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function") {
            AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
              openPdfBtn,
              () => zotPlugin.openPdfInReaderTab(buildZotPdfSpec(), "window"),
              { title: "Read PDF in a floating pop-out Reader window" }
            );
          }
        }
        return;
      }

      // Empty state: no Markdown or PDF active yet
      if (!this.activeFile || !this.snapshot) {
        const emptyCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        const standbyConsole = emptyCard.createDiv({ cls: "tpt-radar-standby-console" });
        const isLt = theme === "light";
        mountSvgStringSafely(
          standbyConsole,
          [
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 62" width="280" height="62" aria-hidden="true">`,
            `<rect x="1" y="1" width="278" height="60" rx="8" fill="${isLt ? "#f8fafc" : "#090e1a"}" stroke="${isLt ? "#cbd5e1" : "#1e293b"}"/>`,
            `<circle cx="42" cy="31" r="20" fill="none" stroke="${isLt ? "#0284c7" : "#38bdf8"}" stroke-opacity="0.28" stroke-width="1.1"/>`,
            `<circle cx="42" cy="31" r="12" fill="none" stroke="${isLt ? "#0284c7" : "#38bdf8"}" stroke-opacity="0.48" stroke-width="1" stroke-dasharray="2.5 2"/>`,
            `<path d="M42 31 L42 12 A19 19 0 0 1 57.5 20 Z" fill="${isLt ? "#0284c7" : "#38bdf8"}" opacity="0.2"/>`,
            `<line x1="42" y1="31" x2="56.5" y2="19.5" stroke="${isLt ? "#0284c7" : "#38bdf8"}" stroke-width="1.6" stroke-linecap="round"/>`,
            `<circle cx="42" cy="31" r="2.2" fill="${isLt ? "#0284c7" : "#38bdf8"}"/>`,
            `<circle cx="52" cy="23" r="2" fill="${isLt ? "#059669" : "#34d399"}"/>`,
            `<circle cx="33" cy="39" r="1.8" fill="${isLt ? "#d97706" : "#fbbf24"}"/>`,
            `<line x1="68" y1="21" x2="96" y2="21" stroke="${isLt ? "#0284c7" : "#38bdf8"}" stroke-width="1.2" stroke-dasharray="2 2"/>`,
            `<line x1="68" y1="41" x2="96" y2="41" stroke="${isLt ? "#7c3aed" : "#a78bfa"}" stroke-width="1.2" stroke-dasharray="2 2"/>`,
            `<rect x="98" y="10" width="170" height="19" rx="4.5" fill="${isLt ? "#ffffff" : "#111827"}" stroke="${isLt ? "#cbd5e1" : "#24324a"}"/>`,
            `<rect x="104" y="16" width="12" height="7" rx="1.8" fill="#ffd400"/>`,
            `<rect x="118" y="16" width="10" height="7" rx="1.8" fill="#f19837"/>`,
            `<rect x="130" y="16" width="14" height="7" rx="1.8" fill="#34d399"/>`,
            `<rect x="146" y="16" width="16" height="7" rx="1.8" fill="#38bdf8"/>`,
            `<rect x="164" y="16" width="11" height="7" rx="1.8" fill="#a78bfa"/>`,
            `<rect x="177" y="16" width="9" height="7" rx="1.8" fill="#fb7185"/>`,
            `<text x="261" y="22.5" text-anchor="end" font-family="ui-monospace,monospace" font-size="7.5" font-weight="700" fill="${isLt ? "#0369a1" : "#7dd3fc"}">9-SLOT</text>`,
            `<rect x="98" y="33" width="170" height="19" rx="4.5" fill="${isLt ? "#ffffff" : "#111827"}" stroke="${isLt ? "#cbd5e1" : "#24324a"}"/>`,
            `<circle cx="108" cy="42.5" r="2.8" fill="${isLt ? "#059669" : "#34d399"}"/>`,
            `<line x1="111" y1="42.5" x2="128" y2="42.5" stroke="${isLt ? "#0284c7" : "#38bdf8"}" stroke-width="1.2"/>`,
            `<circle cx="131" cy="42.5" r="2.8" fill="${isLt ? "#0284c7" : "#38bdf8"}"/>`,
            `<line x1="134" y1="42.5" x2="151" y2="42.5" stroke="${isLt ? "#e11d48" : "#fb7185"}" stroke-width="1.2" stroke-dasharray="2 1.5"/>`,
            `<circle cx="154" cy="42.5" r="2.8" fill="${isLt ? "#e11d48" : "#fb7185"}"/>`,
            `<text x="261" y="45" text-anchor="end" font-family="ui-monospace,monospace" font-size="7.5" font-weight="700" fill="${isLt ? "#6d28d9" : "#c4b5fd"}">EGO GRAPH</text>`,
            `</svg>`,
          ].join("")
        );
        emptyCard.createDiv({ cls: "tpt-radar-doc-title", text: "Ambient Paper Intelligence" });
        emptyCard.createDiv({
          cls: "tpt-radar-muted",
          text: "Open any Markdown literature note, PDF, or Visual Book in your vault to inspect its 9-color coding ribbon, armed Objective alignment, and live Ego-Constellation neighbors.",
        });
        const btnRow = emptyCard.createDiv({ cls: "tpt-radar-actions" });
        const openCcBtn = makeRadarActionBtn(btnRow, "tpt-radar-btn is-primary", "Open Command Center");
        openCcBtn.addEventListener("click", () => this.plugin.activateCommandCenterView("objectives"));
        return;
      }

      const snap = this.snapshot;
      const activeFile = this.activeFile;
      const isPdf = String(activeFile.extension || "").toLowerCase() === "pdf";

      // Untriaged note / PDF calm state with pre-triage Objective screening
      if (!snap.isTriaged) {
        const calmCard = contentEl.createDiv({ cls: "tpt-radar-card tpt-radar-calm" });
        const preflightBar = calmCard.createDiv({ cls: "tpt-radar-preflight-bar" });
        preflightBar.createSpan({ cls: "tpt-radar-preflight-led" });
        preflightBar.createSpan({ cls: "tpt-radar-preflight-lbl", text: "PRE-FLIGHT DOSSIER · STANDBY" });
        const topRow = calmCard.createDiv({ cls: "tpt-radar-calm-head" });
        const leadRow = topRow.createDiv({ cls: "tpt-radar-calm-lead" });
        leadRow.createSpan({ cls: "tpt-radar-badge is-mono is-sky", text: isPdf ? "PDF" : "MD" });
        leadRow.createSpan({ cls: "tpt-radar-badge is-mono is-muted", text: "UNTRIAGED" });
        const triageBtn = makeRadarActionBtn(topRow, "tpt-radar-btn is-primary tpt-radar-triage-corner", "▶ Triage This Paper");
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
        const badgeRow = calmCard.createDiv({ cls: "tpt-radar-pills" });
        if (snap.citekey) {
          const ckBtn = badgeRow.createEl("button", { cls: "tpt-radar-badge is-mono is-clickable", text: `@${snap.citekey}` });
          ckBtn.type = "button";
          setObsTip(ckBtn, `Copy [@${snap.citekey}]`);
          ckBtn.addEventListener("click", () => copyTextSafely(`[@${snap.citekey}]`, `Copied [@${snap.citekey}]`, this.contentEl?.ownerDocument));
        }
        this.renderPrismaTierQuickGroup(badgeRow, { snap, activeFile, zRow: null });
        if (!badgeRow.childElementCount) badgeRow.remove();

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

        if (snap.sourcePdfPath || snap.zoteroUri) {
          const actRow = calmCard.createDiv({ cls: "tpt-radar-actions" });
          const srcBtn = makeRadarActionBtn(
            actRow,
            "tpt-radar-btn",
            snap.sourcePdfPath ? "📖 Source PDF" : "↗ Zotero"
          );
          srcBtn.addEventListener("click", () => this.plugin.openRadarSourcePdfOrZotero?.(snap, activeFile));
          if (
            (snap.sourcePdfPath || /^zotero:\/\/open-pdf\//i.test(String(snap.zoteroUri || ""))) &&
            typeof AporiaPipelineGuideUI !== "undefined" &&
            typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function"
          ) {
            AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
              srcBtn,
              () => this.plugin.openRadarSourcePdfOrZotero?.(snap, activeFile, { newWindow: true }),
              { title: "Open Source PDF in a floating pop-out window" }
            );
          }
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
      this.renderPrismaTierQuickGroup(metaRow, { snap, activeFile, zRow: null });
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
        const ab = metaRow.createEl("button", { cls: "tpt-radar-badge is-emerald is-clickable", text: "🛡️ Healthy" });
        ab.type = "button";
        setObsTip(ab, "Re-audit quotes and references in Citation Provenance");
        ab.addEventListener("click", () => {
          const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
          if (targetMd) this.plugin.verifyNoteInCitationProvenanceAuditor(targetMd);
        });
      } else if (snap.auditHealthState === "warn") {
        const ab = metaRow.createEl("button", { cls: "tpt-radar-badge is-amber is-clickable", text: "⚠️ Audit Review" });
        ab.type = "button";
        setObsTip(ab, "Open in Citation Provenance to review flagged claims/quotes");
        ab.addEventListener("click", () => {
          const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
          if (targetMd) this.plugin.verifyNoteInCitationProvenanceAuditor(targetMd);
        });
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
          chip.setAttribute?.("aria-pressed", String(isSel));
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

      // Clickable Objective Alignment Chips + 9-Slot × Objective Chromatic Matrix SVG
      if (snap.objectiveAlignments.length > 0) {
        const objSec = card.createDiv({ cls: "tpt-radar-section" });
        const objHead = objSec.createDiv({ cls: "tpt-radar-subhead" });
        objHead.createSpan({ cls: "tpt-radar-kicker", text: "Armed Objective Alignment" });
        if (typeof CommandCenterCore.computeNineSlotObjectiveMatrix === "function" && snap.slotTotal > 0) {
          const matBtn = objHead.createEl("button", {
            cls: "tpt-radar-badge is-clickable is-sky",
            text: this.showChromaticMatrix ? "▾ 9-Slot Matrix" : "▸ 9-Slot Matrix",
          });
          matBtn.type = "button";
          matBtn.setAttribute?.("aria-pressed", String(Boolean(this.showChromaticMatrix)));
          setObsTip(matBtn, "Toggle 9-Slot × Multi-Objective Chromatic Alignment SVG Matrix");
          matBtn.addEventListener("click", () => {
            this.showChromaticMatrix = !this.showChromaticMatrix;
            this.render();
          });
        }
        this.renderObjectiveChips(objSec, snap.objectiveAlignments, 5);
        if (this.showChromaticMatrix && typeof CommandCenterCore.computeNineSlotObjectiveMatrix === "function") {
          const allQuotes = Array.isArray(snap.quotes) ? snap.quotes : [];
          const activeProfs = (this.plugin?.settings?.researchProfiles || []).filter((p) => p && p.enabled !== false);
          const tax = typeof this.plugin?.resolveActiveTaxonomy === "function" ? this.plugin.resolveActiveTaxonomy() : null;
          const mat = CommandCenterCore.computeNineSlotObjectiveMatrix(allQuotes, tax, activeProfs);
          const isLight = Boolean(contentEl.ownerDocument?.body?.classList?.contains("theme-light"));
          const matWrap = objSec.createDiv({ cls: "tpt-radar-svg-wrap" });
          mountSvgStringSafely(matWrap, CommandCenterCore.renderChromaticObjectiveMatrixSVG(mat, {
            theme: isLight ? "light" : "dark",
            title: "9-Slot × Objective Chromatic Alignment",
          }));
        }
      }

      // Interactive Mini Ego-Constellation SVG
      const egoSec = contentEl.createDiv({ cls: "tpt-radar-card" });
      const egoHead = egoSec.createDiv({ cls: "tpt-radar-subhead" });
      egoHead.createSpan({ cls: "tpt-radar-kicker", text: "Ego-Constellation" });
      const egoHeadBadges = egoHead.createDiv({ cls: "tpt-radar-subhead-right" });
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
          cls: "tpt-radar-badge is-clickable is-sky",
          text: this.showAllNeighbors ? "Top 5" : `All (${Math.min(8, allPool.length)})`,
        });
        toggleAllBtn.type = "button";
        toggleAllBtn.setAttribute?.("aria-pressed", String(Boolean(this.showAllNeighbors)));
        setObsTip(toggleAllBtn, this.showAllNeighbors ? "Collapse back to top 5 neighbors" : `Expand up to ${Math.min(8, allPool.length)} neighbors`);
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
          btn.setAttribute?.("aria-pressed", String(isAct));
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
      const strip = stripCard.createDiv({ cls: "tpt-radar-actions is-grid" });

      if (snap.triageOrigin === "highlights" && !snap.runCount) {
        const btnAiTriage = makeRadarActionBtn(strip, "tpt-radar-btn is-primary", "▶ AI Triage");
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
        const btnResynth = makeRadarActionBtn(
          strip,
          `tpt-radar-btn ${hasDrift ? "is-amber" : "is-primary"}`,
          hasDrift ? "🔄 Re-Synth · Drift" : "🔄 Re-Synth"
        );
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

      const btnVb = makeRadarActionBtn(
        strip,
        `tpt-radar-btn${snap.visualBookPath ? " is-emerald" : ""}`,
        snap.visualBookPath ? "🎨 Visual Book" : "🎨 Build VB"
      );
      setObsTip(btnVb, snap.visualBookPath ? "Open existing Visual Book" : "Generate an offline Excalidraw Visual Book");
      btnVb.addEventListener("click", () => this.handleVisualBookAction(snap, activeFile, isPdf));

      const btnAudit = makeRadarActionBtn(strip, "tpt-radar-btn", "🛡️ Audit");
      setObsTip(btnAudit, "Verify verbatim citations in Citation Provenance");
      btnAudit.addEventListener("click", () => {
        const targetMd = this.resolveTargetMarkdownForAction(snap, activeFile);
        if (targetMd) {
          this.plugin.verifyNoteInCitationProvenanceAuditor(targetMd);
        } else {
          new Notice("Open a Markdown literature note to run Citation Provenance.");
        }
      });

      const btnExpand = makeRadarActionBtn(strip, "tpt-radar-btn is-violet", "🌌 Expand");
      setObsTip(btnExpand, "Jump straight into Taxonomy Constellation centered on this exact paper");
      btnExpand.addEventListener("click", async () => {
        await this.plugin.openPaperInConstellation(snap, activeFile);
      });

      if (snap.sourcePdfPath || snap.zoteroUri) {
        const btnSrc = makeRadarActionBtn(
          strip,
          "tpt-radar-btn",
          snap.sourcePdfPath ? "📖 Source PDF" : "↗ Zotero"
        );
        setObsTip(btnSrc, snap.sourcePdfPath ? "Open linked source PDF" : "Select item in Zotero");
        btnSrc.addEventListener("click", () => this.plugin.openRadarSourcePdfOrZotero?.(snap, activeFile));
        if (
          (snap.sourcePdfPath || /^zotero:\/\/open-pdf\//i.test(String(snap.zoteroUri || ""))) &&
          typeof AporiaPipelineGuideUI !== "undefined" &&
          typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function"
        ) {
          AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
            btnSrc,
            () => this.plugin.openRadarSourcePdfOrZotero?.(snap, activeFile, { newWindow: true }),
            { title: "Open Source PDF in a floating pop-out window" }
          );
        }
      }

      const btnNlm = makeRadarActionBtn(strip, "tpt-radar-btn", "📓 NotebookLM");
      setObsTip(btnNlm, "Open NotebookLM Studio in Command Center");
      btnNlm.addEventListener("click", () => this.plugin.activateCommandCenterView("notebooklm"));
    }

    renderObjectiveChips(parent, alignments, maxCount = 5) {
      const chipRow = parent.createDiv({ cls: "tpt-radar-obj-list" });
      for (const oa of alignments.slice(0, maxCount)) {
        const chip = chipRow.createEl("button", { cls: "tpt-radar-obj-chip" });
        chip.type = "button";
        const pct = Math.max(0, Math.min(100, Number(oa.scorePct) || 0));
        setCssVar(chip, "--tpt-dot-color", oa.color || "#FFD400");
        setCssVar(chip, "--tpt-obj-pct", `${pct}%`);
        const dot = chip.createSpan({ cls: "tpt-radar-dot", text: "●" });
        setCssVar(dot, "--tpt-dot-color", oa.color || "#FFD400");
        chip.createSpan({ cls: "tpt-radar-obj-name", text: oa.name });
        chip.createSpan({ cls: "tpt-radar-obj-pct", text: `${pct}%` });
        setObsTip(
          chip,
          oa.matchedLenses.length
            ? `${oa.name} (${pct}%)\nMatched lenses: ${oa.matchedLenses.join(", ")}\nClick to open in Command Center → Objectives`
            : `${oa.name} (${pct}%) — click to open in Command Center → Objectives`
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
        const copyBtn = makeRadarActionBtn(right, "tpt-radar-btn is-sm", "📋 Copy");
        copyBtn.addEventListener("click", () => {
          const formatted =
            typeof CommandCenterCore?.formatRadarQuoteCitation === "function"
              ? CommandCenterCore.formatRadarQuoteCitation(q, snap)
              : `> "${q.text}"`;
          copyTextSafely(formatted, "Copied quote with citation.", this.contentEl?.ownerDocument);
        });
        const jumpBtn = makeRadarActionBtn(right, "tpt-radar-btn is-sm", "↗ Jump");
        jumpBtn.addEventListener("click", () => {
          this.plugin.jumpToRadarQuote?.(targetMd || activeFile, q);
        });
      }

      if (quotes.length > 12) {
        const moreBtn = makeRadarActionBtn(
          drawer,
          "tpt-radar-btn is-sm",
          this.showAllSlotQuotes ? "Show fewer" : `Show all ${quotes.length}`
        );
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
            await this.plugin.openVisualBookFile(vbFile, { forceOpen: true });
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
      const egoHeight = neighbors.length > 5 ? 204 : 186;
      const egoMaxVis = Math.max(5, neighbors.length);
      const selIdxSnap = this.selectedNeighborIndex;
      const svgRes = CommandCenterCore.renderMiniEgoConstellationSVG(snap, {
        width: 288,
        height: egoHeight,
        selectedIndex: selIdxSnap,
        theme,
        neighborsOverride: neighbors,
        maxVisible: egoMaxVis,
      });
      const stageBox = this._egoStageEl.createDiv({ cls: "tpt-radar-ego-canvas" });
      const svgNode = mountSvgStringSafely(stageBox, svgRes.svg);
      if (
        svgNode &&
        typeof AporiaPipelineGuideUI !== "undefined" &&
        typeof AporiaPipelineGuideUI.enhanceAporiaChartStage === "function"
      ) {
        AporiaPipelineGuideUI.enhanceAporiaChartStage(this.app, stageBox, {
          title: `Ego Constellation — ${snap.title || snap.citekey || "Active Paper"}`,
          stageId: "l2",
          getSvgForTheme: (th) =>
            CommandCenterCore.renderMiniEgoConstellationSVG(snap, {
              width: 288,
              height: egoHeight,
              selectedIndex: selIdxSnap,
              theme: th === "light" ? "light" : "dark",
              neighborsOverride: neighbors,
              maxVisible: egoMaxVis,
            }).svg,
        });
      }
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
      const mHeadLeft = mHead.createDiv({ cls: "tpt-radar-micro-head-left" });
      mHeadLeft.createSpan({ cls: "tpt-radar-micro-type", text: nb.edgeType || "Neighbor" });
      if (Number.isFinite(Number(nb.score)) && Number(nb.score) > 0) {
        mHeadLeft.createSpan({
          cls: "tpt-radar-badge is-mono",
          text: `${Math.round(Number(nb.score) * 100)}%`,
        });
      }
      if (neighbors.length > 1) {
        const nav = mHead.createDiv({ cls: "tpt-radar-micro-nav" });
        const prevBtn = nav.createEl("button", { cls: "tpt-radar-pager-btn", text: "‹" });
        prevBtn.type = "button";
        setObsTip(prevBtn, "Previous neighbor");
        prevBtn.addEventListener("click", () => {
          this.selectedNeighborIndex = (this.selectedNeighborIndex - 1 + neighbors.length) % neighbors.length;
          this.renderEgoInteractiveRegion(snap);
        });
        nav.createSpan({
          cls: "tpt-radar-pager-count",
          text: `${this.selectedNeighborIndex + 1}/${neighbors.length}`,
        });
        const nextBtn = nav.createEl("button", { cls: "tpt-radar-pager-btn", text: "›" });
        nextBtn.type = "button";
        setObsTip(nextBtn, "Next neighbor");
        nextBtn.addEventListener("click", () => {
          this.selectedNeighborIndex = (this.selectedNeighborIndex + 1) % neighbors.length;
          this.renderEgoInteractiveRegion(snap);
        });
      }

      const targetRow = micro.createDiv({ cls: "tpt-radar-micro-target-row" });
      const keyBtn = targetRow.createEl("button", {
        type: "button",
        cls: "tpt-radar-micro-key-btn",
        text: nb.label || nb.citekey || nb.title,
      });
      setCssVar(keyBtn, "--tpt-edge-color", nb.color || "#38BDF8");
      setObsTip(keyBtn, nb.title ? `${nb.title}\nClick to open neighbor` : "Click to open neighbor");
      keyBtn.addEventListener("click", async () => {
        await this.plugin.openRadarNeighbor(nb);
      });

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
      const openNbBtn = makeRadarActionBtn(mFoot, "tpt-radar-btn is-sm", "↗ Open");
      setObsTip(openNbBtn, "Open neighbor paper");
      openNbBtn.addEventListener("click", async () => {
        await this.plugin.openRadarNeighbor(nb);
      });

      const copyPairBtn = makeRadarActionBtn(mFoot, "tpt-radar-btn is-sm", "📋 Pair");
      setObsTip(copyPairBtn, "Copy formatted Markdown comparison pair");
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
        const focusBtn = makeRadarActionBtn(mFoot, "tpt-radar-btn is-sm is-violet", "🌌 Edge");
        setObsTip(focusBtn, "Inspect this edge in Taxonomy Constellation");
        focusBtn.addEventListener("click", async () => {
          await this.plugin.openPaperInConstellation(nb, null);
        });
      }
    }

    resolveLinkedZoteroRow(snap, activeFile, explicitZRow = null) {
      if (explicitZRow && explicitZRow.key) return explicitZRow;
      const zotPlugin = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"] || null;
      if (!zotPlugin || typeof zotPlugin.getSyncMatrixRows !== "function") return null;
      const rows = zotPlugin.getSyncMatrixRows();
      if (!Array.isArray(rows) || !rows.length) return null;
      const cache = activeFile && this.app?.metadataCache?.getFileCache ? this.app.metadataCache.getFileCache(activeFile) : null;
      const fm = (cache && cache.frontmatter) || {};
      const rawKey = String(fm["zotero-key"] || fm.zotero_key || fm.zoteroKey || snap?.zoteroItemKey || "").trim().toUpperCase();
      const rawCite = String(snap?.citekey || fm.citekey || fm["citation-key"] || fm.citation_key || "").replace(/^@/, "").trim().toLowerCase();
      const rawDoi = String(snap?.doi || fm.doi || fm.DOI || "").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").trim().toLowerCase();
      if (!rawKey && !rawCite && !rawDoi) return null;
      return (
        rows.find((r) => {
          if (!r) return false;
          if (rawKey && String(r.key || "").toUpperCase() === rawKey) return true;
          if (rawCite && String(r.citekey || "").replace(/^@/, "").trim().toLowerCase() === rawCite) return true;
          if (rawDoi && String(r.doi || "").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").trim().toLowerCase() === rawDoi) return true;
          return false;
        }) || null
      );
    }

    renderPrismaTierQuickGroup(hostEl, { snap, activeFile, zRow = null } = {}) {
      if (!hostEl) return;
      const targetMd = activeFile ? this.resolveTargetMarkdownForAction(snap, activeFile) : null;
      const linkedZRow = this.resolveLinkedZoteroRow(snap, targetMd || activeFile, zRow);
      const zotPlugin = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"] || null;
      const canWriteZot = Boolean(linkedZRow && linkedZRow.key && zotPlugin && zotPlugin.zoteroWriteBridgeOnline);
      const canWriteMd = Boolean(targetMd && this.app?.fileManager?.processFrontMatter);
      if (!canWriteMd && !canWriteZot) return;

      let activeTier = snap?.tierKey || "";
      if (!activeTier && linkedZRow && Array.isArray(linkedZRow.tags)) {
        const zTags = linkedZRow.tags.map((t) => String(typeof t === "string" ? t : t?.tag || "").toLowerCase());
        if (zTags.some((t) => t.includes("triage-tier-1"))) activeTier = "tier1";
        else if (zTags.some((t) => t.includes("triage-tier-2"))) activeTier = "tier2";
        else if (zTags.some((t) => t.includes("triage-tier-3"))) activeTier = "tier3";
      }

      const grp = hostEl.createSpan({ cls: "tpt-radar-tier-group" });
      const specs = [
        ["tier1", "Full", "Tier 1 Full Read", "#triage-tier-1", "Designate PRISMA Tier 1 — Full Read"],
        ["tier2", "Skim", "Tier 2 Targeted", "#triage-tier-2", "Designate PRISMA Tier 2 — Targeted Skim"],
        ["tier3", "Park", "Tier 3 Reference", "#triage-tier-3", "Designate PRISMA Tier 3 — Park / Reference"],
      ];
      for (const [tKey, tLbl, fmVal, zTag, tip] of specs) {
        const isCur = activeTier === tKey;
        const btn = grp.createEl("button", {
          type: "button",
          cls: `tpt-radar-tier-btn${isCur ? " is-active" : ""}`,
          text: tLbl,
        });
        btn.setAttribute?.("aria-pressed", String(isCur));
        setObsTip(btn, isCur ? `${tip} (active — click to clear)` : tip);
        btn.addEventListener("click", async () => {
          const clearing = activeTier === tKey;
          try {
            if (canWriteMd && targetMd) {
              const pgCore = typeof AporiaPipelineGuideCore !== "undefined" ? AporiaPipelineGuideCore : null;
              const pgUi = typeof AporiaPipelineGuideUI !== "undefined" ? AporiaPipelineGuideUI : null;
              const propMap =
                (pgUi && typeof pgUi.getFrontmatterPropertyMap === "function" ? pgUi.getFrontmatterPropertyMap(this.app) : null) ||
                this.plugin?.settings?.frontmatterPropertyMap ||
                null;
              const writeKey =
                pgCore && typeof pgCore.resolveFrontmatterWriteKey === "function"
                  ? pgCore.resolveFrontmatterWriteKey("readingTier", propMap)
                  : "reading_tier";
              await this.app.fileManager.processFrontMatter(targetMd, (fm) => {
                if (!fm || typeof fm !== "object") return;
                if (clearing) {
                  for (const k of [writeKey, "reading_tier", "aporia_reading_tier", "tpt_reading_tier"]) {
                    if (k && Object.prototype.hasOwnProperty.call(fm, k)) delete fm[k];
                  }
                } else {
                  fm[writeKey || "reading_tier"] = fmVal;
                }
                if (Array.isArray(fm.tags)) {
                  const stripped = fm.tags.filter((t) => !/^#?triage-tier-[123]$/i.test(String(t || "").trim()));
                  if (!clearing) stripped.push(zTag.replace(/^#/, ""));
                  fm.tags = stripped;
                }
              });
            }
            if (canWriteZot && linkedZRow && typeof zotPlugin.callLocalWriteBridge === "function") {
              await zotPlugin.callLocalWriteBridge({
                action: "patch-item",
                libraryScope: linkedZRow.libraryScope || "users/0",
                itemKey: String(linkedZRow.key).toUpperCase(),
                patch: {
                  tagsRemove: ["#triage-tier-1", "#triage-tier-2", "#triage-tier-3"],
                  tagsAdd: clearing ? [] : [zTag],
                },
              });
              if (Array.isArray(linkedZRow.tags)) {
                linkedZRow.tags = linkedZRow.tags.filter(
                  (t) => !/^#?triage-tier-[123]$/i.test(String(typeof t === "string" ? t : t?.tag || "").trim())
                );
                if (!clearing) linkedZRow.tags.push(zTag);
              }
              if (typeof zotPlugin.invalidateMatrixCache === "function") zotPlugin.invalidateMatrixCache();
            }
            if (this.activeZoteroItem && !this.activeFile && linkedZRow) {
              if (this.snapshot) {
                this.snapshot.tierKey = clearing ? "" : tKey;
                this.snapshot.readingTier = clearing ? "" : fmVal;
              }
              this.render();
            } else {
              await this.refresh({ force: true });
            }
          } catch (err) {
            new Notice(`Could not update PRISMA Reading Tier: ${err?.message || err}`);
          }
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
