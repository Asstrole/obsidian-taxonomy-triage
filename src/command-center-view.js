/* Aporia Atelier Command Center — Obsidian ItemView (MIT).
 * Safe Obsidian DOM helpers only; modern workspace leaf API; pure Web & Obsidian runtime; custom dark tooltips.
 */
/* global AporiaPipelineGuideUI */
"use strict";

function createCommandCenterViewClass(deps) {
  const {
    ItemView,
    Modal,
    Menu = null,
    Scope = null,
    Notice,
    TFile,
    setIcon,
    TriageCore,
    CommandCenterCore,
    setCssVar,
    setObsTip,
    VIEW_TYPE_COMMAND_CENTER,
  } = deps;

  function renderTptSuiteIconDock(host, app, selfTarget) {
    const plugins = (app && app.plugins && app.plugins.plugins) || {};
    const cmds = (app && app.commands && app.commands.commands) || {};
    const execCmd = (id) => {
      if (cmds[id] && app && app.commands && typeof app.commands.executeCommandById === "function") {
        app.commands.executeCommandById(id);
        return true;
      }
      return false;
    };
    const focusLeafWindow = () => {
      try {
        const recentLeaf = app?.workspace?.getMostRecentLeaf?.();
        recentLeaf?.view?.containerEl?.ownerDocument?.defaultView?.focus?.();
      } catch (_) {}
    };
    const defs = [
      { target: "zotero-desk", pluginId: "taxonomy-zotero-sync", icon: "library", tone: "zotero", label: "Zotero Desk", tip: "L0 · Zotero Desk — Open Library & Sync", run: () => { const p = plugins["taxonomy-zotero-sync"]; if (p && typeof p.openCommandCenter === "function") { Promise.resolve(p.openCommandCenter("sync")).then(focusLeafWindow).catch(() => {}); return; } execCmd("taxonomy-zotero-sync:open-command-center"); } },
      { target: "library-sentinel", pluginId: "taxonomy-zotero-sync", icon: "shield-check", tone: "sentinel", label: "Library Sentinel", tip: "L0 · Library Sentinel — Open Right Sidebar (APA 7, Preprints, Filenames & Hygiene)", run: () => { const p = plugins["taxonomy-zotero-sync"]; if (p && typeof p.openSentinelSidebar === "function") { Promise.resolve(p.openSentinelSidebar()).then(focusLeafWindow).catch(() => {}); return; } execCmd("taxonomy-zotero-sync:open-sentinel-sidebar"); } },
      { target: "taxonomy-notetaker", pluginId: "taxonomy-notetaker", icon: "highlighter", tone: "notetaker", label: "Taxonomy Note-Taker", tip: "L1 · Taxonomy Note-Taker — Open 9-Slot Coding Palette & Quick Guide", run: () => { const tnt = plugins["taxonomy-notetaker"]; const hasEd = typeof tnt?.getActiveEditorAnyView === "function" ? Boolean(tnt.getActiveEditorAnyView()) : true; if (!(hasEd && execCmd("taxonomy-notetaker:taxonomy-open-floating-palette")) && !execCmd("taxonomy-notetaker:taxonomy-quick-start-guide") && !execCmd("taxonomy-notetaker:taxonomy-open-floating-palette")) { try { app?.setting?.open?.(); app?.setting?.openTabById?.("taxonomy-notetaker"); } catch (_) {} } } },
      { target: "qualitative-studio", pluginId: "qualitative-studio", icon: "tags", tone: "qual", label: "Qualitative Studio", tip: "L1.5 · Qualitative Studio — Open CAQDAS Workspace", run: () => { const p = plugins["qualitative-studio"]; if (p && typeof p.activateView === "function") { Promise.resolve(p.activateView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("qualitative-studio:open-qualitative-studio"); } },
      { target: "command-center", pluginId: "taxonomy-pdf-triage", icon: "layout-dashboard", tone: "cc", label: "Command Center", tip: "Aporia Atelier Command Center", run: () => { const p = plugins["taxonomy-pdf-triage"]; if (p && typeof p.activateCommandCenterView === "function") { Promise.resolve(p.activateCommandCenterView("objectives")).then(focusLeafWindow).catch(() => {}); return; } execCmd("taxonomy-pdf-triage:open-command-center"); } },
      { target: "research-radar", pluginId: "taxonomy-pdf-triage", icon: "radar", tone: "radar", label: "Research Radar", tip: "L2 · Research Radar — Open Live Right Sidebar", run: () => { const p = plugins["taxonomy-pdf-triage"]; if (p && typeof p.activateResearchRadarView === "function") { Promise.resolve(p.activateResearchRadarView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("taxonomy-pdf-triage:open-research-radar"); } },
      { target: "taxonomy-constellation", pluginId: "taxonomy-constellation", icon: "sparkles", tone: "constellation", label: "Taxonomy Constellation", tip: "L3 · Taxonomy Constellation — Open Visual Literature Canvas", run: () => { const p = plugins["taxonomy-constellation"]; if (p && typeof p.activateView === "function") { Promise.resolve(p.activateView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("taxonomy-constellation:open-constellation"); } },
      { target: "evidence-loom", pluginId: "evidence-loom", icon: "layers", tone: "loom", label: "Evidence Loom", tip: "L3.5 · Evidence Loom — Open Manuscript Outliner", run: () => { const p = plugins["evidence-loom"]; if (p && typeof p.activateView === "function") { Promise.resolve(p.activateView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("evidence-loom:open-evidence-loom"); } },
      { target: "citation-provenance", pluginId: "citation-provenance", icon: "shield-check", tone: "shield", label: "Citation Provenance", tip: "L4 · Citation Provenance — Open Audit Sidebar", run: () => { const p = plugins["citation-provenance"]; if (p && typeof p.activateView === "function") { Promise.resolve(p.activateView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("citation-provenance:open-sidebar"); } },
      { target: "atelier-organon", pluginId: "atelier-organon", icon: "compass", tone: "organon", label: "Atelier Organon", tip: "L5 · Atelier Organon — Open AI Workbench", run: () => { const p = plugins["atelier-organon"]; if (p && typeof p.activateView === "function") { Promise.resolve(p.activateView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("atelier-organon:open-workbench"); } },
      { target: "vault-fleet-sync", pluginId: "vault-fleet-sync", icon: "folder-sync", tone: "fleet", label: "Vault Fleet Sync", tip: "L5 · Vault Fleet Sync — Open Fleet Matrix", run: () => { const p = plugins["vault-fleet-sync"]; if (p && typeof p.activateMatrixView === "function") { Promise.resolve(p.activateMatrixView()).then(focusLeafWindow).catch(() => {}); return; } execCmd("vault-fleet-sync:open-fleet-matrix"); } },
    ];
    const items = defs.filter((d) => d.target !== selfTarget && Boolean(plugins[d.pluginId]));
    if (!items.length) return;
    host.createSpan({ cls: "tpt-suite-dock-sep" });
    const dock = host.createDiv({ cls: "tpt-suite-dock" });
    for (const item of items) {
      const btn = dock.createEl("button", { type: "button", cls: `tpt-suite-icon-btn is-suite-${item.tone}` });
      btn.dataset.suiteTarget = item.target;
      btn.setAttribute("aria-label", item.tip);
      if (typeof setIcon === "function") setIcon(btn, item.icon);
      else btn.textContent = item.label[0];
      setObsTip(btn, item.tip);
      btn.addEventListener("click", () => item.run());
    }
  }

  function appendSvgNodeSafely(host, svgString) {
    if (!host || !svgString || typeof DOMParser !== "function") return;
    try {
      const targetDoc = (host && host.ownerDocument) || (typeof document !== "undefined" ? document : null);
      if (!targetDoc) return;
      const doc = new DOMParser().parseFromString(String(svgString), "image/svg+xml");
      const root = doc && doc.documentElement;
      if (root && root.nodeName && root.nodeName.toLowerCase() === "svg") {
        host.appendChild(targetDoc.importNode(root, true));
      }
    } catch (_) {}
  }

  function hasRealDomClassList(host) {
    try {
      const d = (host && host.ownerDocument) || (typeof document !== "undefined" ? document : null);
      if (!d || typeof d.createElement !== "function") return false;
      const probe = d.createElement("span");
      return Boolean(probe && probe.classList && typeof probe.classList.add === "function");
    } catch (_) {
      return false;
    }
  }

  function mountCcAvionicsSelect(parentEl, opts = {}) {
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.createAvionicsSelect === "function" &&
      hasRealDomClassList(parentEl)
    ) {
      return AporiaPipelineGuideUI.createAvionicsSelect(parentEl, opts);
    }
    const normOpts = (Array.isArray(opts.options) ? opts.options : []).map((x) => ({
      value: String(x && x.value != null ? x.value : ""),
      label: String(x && x.label != null ? x.label : x && x.value != null ? x.value : ""),
    }));
    let curVal =
      opts.value != null && normOpts.some((x) => x.value === String(opts.value))
        ? String(opts.value)
        : normOpts[0]
        ? normOpts[0].value
        : String(opts.value || "");
    const activeLbl = () => {
      const hit = normOpts.find((x) => x.value === curVal) || normOpts[0];
      return hit ? hit.label : opts.placeholder || "Select…";
    };
    const cls = ["aa-avio-select-btn", opts.compact ? "is-compact" : "", opts.cls || ""].filter(Boolean).join(" ");
    const btn = parentEl.createEl("button", {
      type: "button",
      cls,
      text: activeLbl(),
      attr: { "aria-haspopup": "listbox", "aria-expanded": "false" },
    });
    const listeners = [];
    if (typeof opts.onChange === "function") listeners.push(opts.onChange);
    Object.defineProperty(btn, "value", {
      get() { return curVal; },
      set(v) {
        curVal = String(v == null ? "" : v);
        if (typeof btn.setText === "function") btn.setText(activeLbl());
        else btn.textContent = activeLbl();
      },
      configurable: true,
    });
    btn.onChange = (fn) => { if (typeof fn === "function") listeners.push(fn); return btn; };
    btn.setValue = (v) => { btn.value = v; return btn; };
    btn.getValue = () => curVal;
    return btn;
  }

  function mountCcAvionicsRocker(parentEl, opts = {}) {
    if (
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.createAvionicsRockerSwitch === "function" &&
      hasRealDomClassList(parentEl)
    ) {
      return AporiaPipelineGuideUI.createAvionicsRockerSwitch(parentEl, opts);
    }
    let state = Boolean(opts.value != null ? opts.value : opts.checked);
    const cls = ["aa-rocker-switch", opts.compact ? "is-compact" : "", state ? "is-on" : "", opts.cls || ""].filter(Boolean).join(" ");
    const btn = parentEl.createEl("button", {
      type: "button",
      cls,
      text: String(opts.label || ""),
      attr: { "aria-pressed": state ? "true" : "false" },
    });
    if (opts.tip || opts.title) setObsTip(btn, String(opts.tip || opts.title));
    btn.addEventListener("click", (ev) => {
      if (btn.disabled) return;
      if (opts.stopPropagation) ev.stopPropagation();
      state = !state;
      btn.setAttribute("aria-pressed", state ? "true" : "false");
      if (btn.classList && typeof btn.classList.toggle === "function") btn.classList.toggle("is-on", state);
      if (typeof opts.onChange === "function") opts.onChange(state, ev);
    });
    return btn;
  }

  function renderAporiaAtelierEmblemSVG(theme = "dark", size = 16) {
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

  function appendAporiaAtelierMark(parent, { label = "Command Center", iconOnly = false, sealOnly = false, theme = "dark", inModal = false, sealParent = null } = {}) {
    if (!parent) return null;
    const tip = label ? `Aporia Atelier · Scholarly Research Suite — ${label}` : "Aporia Atelier · Scholarly Research Suite";
    if (sealOnly || inModal) {
      const seal = (sealParent || parent).createEl("button", {
        type: "button",
        cls: `tpt-aa-corner-seal${inModal ? " is-in-modal" : ""}`,
      });
      seal.setAttribute("aria-label", tip);
      seal.setAttribute("data-tooltip-position", "top");
      appendSvgNodeSafely(seal, renderAporiaAtelierEmblemSVG(theme, 24));
      const win = parent.ownerDocument && parent.ownerDocument.defaultView;
      const appRef = (win && win.app) || (typeof window !== "undefined" && window.app) || null;
      seal.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        try {
          if (appRef && appRef.commands && typeof appRef.commands.executeCommandById === "function") {
            appRef.commands.executeCommandById("taxonomy-pdf-triage:open-command-center");
          }
        } catch (_err) {}
      });
      return seal;
    }
    const mark = parent.createSpan({
      cls: `tpt-aa-mark${iconOnly ? " is-icon-only" : ""}`,
    });
    mark.setAttribute("aria-label", tip);
    mark.setAttribute("data-tooltip-position", "top");
    appendSvgNodeSafely(mark, renderAporiaAtelierEmblemSVG(theme, iconOnly ? 16 : 15));
    if (!iconOnly) {
      mark.createSpan({ cls: "tpt-aa-mark-txt", text: "Aporia Atelier" });
    }
    return mark;
  }

  function isTopmostCcModal(modal, hostDoc) {
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.isTopmostModalInDoc === "function") {
      return AporiaPipelineGuideUI.isTopmostModalInDoc(modal && (modal.containerEl || modal.modalEl));
    }
    const el = modal && (modal.containerEl || modal.modalEl);
    const doc = (el && el.ownerDocument) || hostDoc || (typeof document !== "undefined" ? document : null);
    if (!doc || typeof doc.querySelectorAll !== "function") return true;
    if (typeof doc.querySelector === "function" && doc.querySelector(".aa-cart-drawer-backdrop, .ao-doc-lightbox-backdrop")) {
      return false;
    }
    const all = doc.querySelectorAll(".modal-container");
    if (!all || !all.length) return true;
    return all[all.length - 1] === el;
  }

  async function copyCcText(anchorEl, text) {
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

  function mountModalInHostDoc(modal, hostDoc) {
    if (!modal || !hostDoc || typeof document === "undefined") return;
    if (modal.containerEl && hostDoc.body && modal.containerEl.parentNode !== hostDoc.body) {
      hostDoc.body.appendChild(modal.containerEl);
      if (typeof modal._hostEscCleanup === "function") {
        try { modal._hostEscCleanup(); } catch (_) {}
      }
      const hostWin = hostDoc.defaultView || null;
      const onKey = (ev) => {
        if (ev.key === "Escape") {
          if (ev.defaultPrevented) return;
          if (!isTopmostCcModal(modal, hostDoc)) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          modal.close();
        }
      };
      const onPageHide = () => {
        try { modal.close(); } catch (_) {}
        if (typeof modal._hostEscCleanup === "function") {
          try { modal._hostEscCleanup(); } catch (_) {}
        }
      };
      hostDoc.addEventListener("keydown", onKey, true);
      if (hostWin && typeof window !== "undefined" && hostWin !== window && typeof hostWin.addEventListener === "function") {
        hostWin.addEventListener("pagehide", onPageHide);
      }
      modal._hostEscCleanup = () => {
        hostDoc.removeEventListener("keydown", onKey, true);
        if (hostWin && typeof window !== "undefined" && hostWin !== window && typeof hostWin.removeEventListener === "function") {
          try { hostWin.removeEventListener("pagehide", onPageHide); } catch (_) {}
        }
        if (modal.containerEl && modal.containerEl.parentNode) {
          try { modal.containerEl.parentNode.removeChild(modal.containerEl); } catch (_) {}
        }
        modal._hostEscCleanup = null;
      };
    }
  }

  function ensureAccessibleModalClose(modal) {
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.ensureAccessibleModalClose === "function") {
      return AporiaPipelineGuideUI.ensureAccessibleModalClose(modal);
    }
    if (!modal || !modal.modalEl) return;
    const el = modal.modalEl;
    const existing = el.querySelector(".modal-close-button, .modal-header-button");
    if (existing) {
      if (!existing.getAttribute("aria-label")) existing.setAttribute("aria-label", "Close");
      return;
    }
    const doc = el.ownerDocument || (typeof document !== "undefined" ? document : null);
    if (!doc) return;
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "modal-close-button";
    btn.setAttribute("aria-label", "Close");
    btn.textContent = "×";
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      modal.close();
    });
    el.insertBefore(btn, el.firstChild);
  }

  /**
   * Pure-vector 76x46 "logo" bento for Taxonomy Triage / Command Center:
   * a sky-cyan PDF page hub beaming into extracted taxonomy highlight bars and a verified deck tile.
   */
  function renderTriageLogoBentoSVG(theme = "dark") {
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#0b101b";
    const cell = isLight ? "#ffffff" : "#111827";
    const stroke = isLight ? "#cbd5e1" : "#24324a";
    const muted = isLight ? "#64748b" : "#94a3b8";
    const acc = isLight ? "#0284c7" : "#38bdf8";
    const amber = isLight ? "#d97706" : "#fbbf24";
    const pink = isLight ? "#db2777" : "#ec4899";
    const ok = isLight ? "#059669" : "#34d399";
    const gradId = `tpt-logo-hub-${theme}`;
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

  /**
   * Pure-vector 76x46 "logo" bento for Snapshot Time-Machine & Rollback Inspector:
   * a violet-indigo rewind clock hub beaming into a snapshot timeline rail and a safe diff card.
   */
  function renderTimeMachineLogoBentoSVG(theme = "dark") {
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#0b101b";
    const cell = isLight ? "#ffffff" : "#111827";
    const stroke = isLight ? "#cbd5e1" : "#24324a";
    const muted = isLight ? "#64748b" : "#94a3b8";
    const acc = isLight ? "#7c3aed" : "#a78bfa";
    const amber = isLight ? "#d97706" : "#fbbf24";
    const ok = isLight ? "#059669" : "#34d399";
    const gradId = `tpt-tm-logo-hub-${theme}`;
    const hubTop = isLight ? "#8b5cf6" : "#a78bfa";
    const hubBottom = isLight ? "#4c1d95" : "#5b21b6";

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 46" width="76" height="46" role="img" aria-label="Snapshot Time-Machine logo">`,
      `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">`,
      `<stop offset="0" stop-color="${hubTop}"/><stop offset="1" stop-color="${hubBottom}"/>`,
      `</linearGradient></defs>`,
      `<rect x="0.5" y="0.5" width="75" height="45" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
      `<rect x="5" y="5" width="28" height="36" rx="7" fill="url(#${gradId})"/>`,
      // Counter-clockwise rewind arc around clock dial
      `<path d="M12.3 20.5 A7.4 7.4 0 1 1 13.7 27.6" fill="none" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round"/>`,
      `<path d="M10.1 19.6 L12.4 21.8 L14.4 19.1" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
      // Clock hands (amber hour/minute accent)
      `<line x1="19" y1="23" x2="19" y2="18.3" stroke="${amber}" stroke-width="1.75" stroke-linecap="round"/>`,
      `<line x1="19" y1="23" x2="22.8" y2="24.8" stroke="${amber}" stroke-width="1.55" stroke-linecap="round"/>`,
      `<circle cx="19" cy="23" r="1.45" fill="#ffffff"/>`,
      // Connector beams into right bento tiles
      `<path d="M33 17 C36.5 17 36.5 13.5 40 13.5 M33 29 C36.5 29 36.5 33 40 33" fill="none" stroke="${acc}" stroke-width="1.25" stroke-linecap="round" opacity="0.82"/>`,
      `<circle cx="36.2" cy="23" r="1.4" fill="${amber}"/>`,
      // Right top card: 3-node snapshot timeline rail
      `<rect x="40" y="5" width="31" height="17" rx="4.5" fill="${cell}" stroke="${acc}" stroke-opacity="0.58"/>`,
      `<line x1="46.5" y1="11.5" x2="64.5" y2="11.5" stroke="${muted}" stroke-width="1.2" stroke-dasharray="2 1.5" stroke-opacity="0.78"/>`,
      `<circle cx="46.5" cy="11.5" r="2.4" fill="${acc}"/>`,
      `<circle cx="55.5" cy="11.5" r="2.2" fill="${amber}"/>`,
      `<circle cx="64.5" cy="11.5" r="2.4" fill="${ok}"/>`,
      `<rect x="44" y="16.2" width="12" height="2.2" rx="1.1" fill="${acc}" opacity="0.8"/>`,
      `<rect x="58" y="16.2" width="9" height="2.2" rx="1.1" fill="${muted}" opacity="0.55"/>`,
      // Right bottom card: safe state diff preview
      `<rect x="40" y="25" width="31" height="16" rx="4.5" fill="${cell}" stroke="${ok}" stroke-opacity="0.52"/>`,
      `<rect x="44" y="29.4" width="14" height="2.6" rx="1.3" fill="${amber}" opacity="0.85"/>`,
      `<rect x="44" y="34.2" width="17" height="2.6" rx="1.3" fill="${ok}" opacity="0.88"/>`,
      `<circle cx="65.2" cy="35.5" r="2.3" fill="${ok}"/>`,
      `<circle cx="65.2" cy="30.7" r="1.8" fill="${muted}" opacity="0.55"/>`,
      `</svg>`,
    ].join("");
  }

  /**
   * Pure-vector 76x46 "logo" bento for Handyman's Workbench:
   * a warm amber-copper wrench hub beaming into diagnostic sweep rows and a safe dry-run repair card.
   */
  function renderHandymanLogoBentoSVG(theme = "dark") {
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#0b101b";
    const cell = isLight ? "#ffffff" : "#111827";
    const stroke = isLight ? "#cbd5e1" : "#24324a";
    const muted = isLight ? "#64748b" : "#94a3b8";
    const acc = isLight ? "#d97706" : "#fbbf24";
    const sky = isLight ? "#0284c7" : "#38bdf8";
    const violet = isLight ? "#7c3aed" : "#a78bfa";
    const ok = isLight ? "#059669" : "#34d399";
    const gradId = `tpt-hm-logo-hub-${theme}`;
    const hubTop = isLight ? "#f59e0b" : "#fbbf24";
    const hubBottom = isLight ? "#92400e" : "#b45309";

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 46" width="76" height="46" role="img" aria-label="Handyman's Workbench logo">`,
      `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">`,
      `<stop offset="0" stop-color="${hubTop}"/><stop offset="1" stop-color="${hubBottom}"/>`,
      `</linearGradient></defs>`,
      `<rect x="0.5" y="0.5" width="75" height="45" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
      `<rect x="5" y="5" width="28" height="36" rx="7" fill="url(#${gradId})"/>`,
      // Stylized wrench glyph
      `<path d="M23.8 14.3 A5.2 5.2 0 0 0 16.9 19.6 L11.8 24.7 A2.2 2.2 0 0 0 14.9 27.8 L20 22.7 A5.2 5.2 0 0 0 25.3 15.8 L22.2 18.9 L20.1 16.8 Z" fill="#ffffff" opacity="0.96" stroke="#ffffff" stroke-width="0.4" stroke-linejoin="round"/>`,
      `<circle cx="13.4" cy="26.2" r="0.9" fill="${hubBottom}"/>`,
      // Subtle gear/pegboard accent dots
      `<circle cx="12" cy="11.5" r="1.15" fill="#ffffff" opacity="0.55"/>`,
      `<circle cx="25.8" cy="34.5" r="1.15" fill="#ffffff" opacity="0.55"/>`,
      // Connector beams into right diagnostic tiles
      `<path d="M33 17 C36.5 17 36.5 13.5 40 13.5 M33 29 C36.5 29 36.5 33 40 33" fill="none" stroke="${acc}" stroke-width="1.25" stroke-linecap="round" opacity="0.85"/>`,
      `<circle cx="36.2" cy="23" r="1.4" fill="${ok}"/>`,
      // Right top card: diagnostic categories sweep
      `<rect x="40" y="5" width="31" height="17" rx="4.5" fill="${cell}" stroke="${acc}" stroke-opacity="0.58"/>`,
      `<rect x="44" y="9.2" width="12" height="2.6" rx="1.3" fill="${violet}" opacity="0.9"/>`,
      `<rect x="44" y="14.2" width="16" height="2.6" rx="1.3" fill="${sky}" opacity="0.88"/>`,
      `<circle cx="65.2" cy="13.5" r="2.7" fill="${ok}"/>`,
      // Right bottom card: safe dry-run repair diff
      `<rect x="40" y="25" width="31" height="16" rx="4.5" fill="${cell}" stroke="${ok}" stroke-opacity="0.52"/>`,
      `<rect x="44" y="29.4" width="14" height="2.6" rx="1.3" fill="${muted}" opacity="0.65"/>`,
      `<rect x="44" y="34.2" width="17" height="2.6" rx="1.3" fill="${ok}" opacity="0.9"/>`,
      `<circle cx="65.2" cy="35.5" r="2.3" fill="${ok}"/>`,
      `<circle cx="65.2" cy="30.7" r="1.8" fill="${acc}" opacity="0.8"/>`,
      `</svg>`,
    ].join("");
  }

  function stripLeadingDialogEmoji(raw) {
    return String(raw || "")
      .replace(/^[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D]+\s*/u, "")
      .trim();
  }

  function getCcModalTheme(modal) {
    const doc = (modal && modal.modalEl && modal.modalEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
    return doc && doc.body && doc.body.classList && doc.body.classList.contains("theme-light") ? "light" : "dark";
  }

  function renderCcModalHeader(modal, titleText, { emblemLabel = "", svgRenderer = renderTriageLogoBentoSVG } = {}) {
    const { contentEl } = modal;
    if (modal.titleEl && modal.titleEl.parentElement) {
      modal.titleEl.empty();
      modal.titleEl.style.display = "none";
    }
    const theme = getCcModalTheme(modal);
    const cleanTitle = stripLeadingDialogEmoji(titleText);
    const head = contentEl.createDiv({ cls: "tpt-aa-modal-head" });
    const logoHost = head.createDiv({ cls: "tpt-modal-bento-logo" });
    appendSvgNodeSafely(logoHost, svgRenderer(theme));
    head.createEl("h3", { text: cleanTitle });
    const rightGroup = head.createDiv({ cls: "tpt-cc-modal-head-right" });
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
      AporiaPipelineGuideUI.appendBetaBadge(rightGroup, modal.app, {
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: cleanTitle,
      });
    }
    if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
      AporiaPipelineGuideUI.appendSuiteDoctorButton(rightGroup, modal.app, {
        compact: true,
        sourcePluginId: "taxonomy-pdf-triage",
        sourcePluginName: cleanTitle,
      });
    }
    if (
      !/Guide/i.test(cleanTitle) &&
      typeof AporiaPipelineGuideUI !== "undefined" &&
      typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function"
    ) {
      const helpBtn = rightGroup.createEl("button", {
        type: "button",
        cls: "aa-guide-icon-btn is-compact",
        attr: { "aria-label": `Open Taxonomy Triage & Pipeline Guide (${cleanTitle})` },
      });
      if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
        AporiaPipelineGuideUI.mountGuideQuestionIcon(helpBtn, 13);
      } else {
        helpBtn.textContent = "?";
      }
      setObsTip(helpBtn, `Open Research Pipeline & Command Center Guide (${cleanTitle})`);
      helpBtn.addEventListener("click", () => {
        if (modal.view && typeof modal.view.openQuickGuideModal === "function") {
          modal.view.openQuickGuideModal(undefined, helpBtn);
        } else {
          AporiaPipelineGuideUI.openPipelineGuideModal(modal.app, "l2", helpBtn);
        }
      });
    }
    appendAporiaAtelierMark(rightGroup, { label: emblemLabel || cleanTitle, sealOnly: true, theme, inModal: true });
    return head;
  }

  class AssetBundleConfirmModal extends Modal {
    constructor(app, { assets, defaultScope, vaultName, hostDoc = null, onConfirm }) {
      super(app);
      this.assets = assets || [];
      this.defaultScope = defaultScope || "Research Delivery";
      this.vaultName = vaultName || "";
      this.hostDoc = hostDoc || null;
      this.onConfirm = onConfirm;
    }

    onOpen() {
      mountModalInHostDoc(this, this.hostDoc);
      ensureAccessibleModalClose(this);
      const { contentEl } = this;
      contentEl.empty();
      contentEl.addClass("tpt-cc-modal");
      renderCcModalHeader(this, `Bundle & Share (${this.assets.length} asset${this.assets.length === 1 ? "" : "s"})`, { emblemLabel: "Bundle & Share" });
      const totalBytes = this.assets.reduce((acc, a) => acc + Number(a.sizeBytes || 0), 0);
      contentEl.createDiv({
        cls: "tpt-cc-muted tpt-cc-mb-8",
        text: `Packages your checked outputs into a single pure-JS CRC-32 .zip archive with an auto-generated 00_DELIVERY_MANIFEST.md (${CommandCenterCore.formatBytesHuman(totalBytes)} payload).`,
      });

      const privBox = contentEl.createDiv({ cls: "tpt-cc-callout tpt-cc-callout-ok tpt-cc-mb-8" });
      privBox.createEl("strong", { text: "🛡️ Privacy Pre-Flight: " });
      privBox.createSpan({
        text: "All local filesystem paths, vault names, and API credentials are automatically scrubbed from 00_DELIVERY_MANIFEST.md before packaging.",
      });

      const fg = contentEl.createDiv({ cls: "tpt-cc-field-group tpt-cc-mb-8" });
      fg.createDiv({ cls: "tpt-cc-field-label", text: "Delivery Bundle Scope / Title" });
      const scopeIn = fg.createEl("input", {
        type: "text",
        cls: "tpt-cc-input",
        placeholder: "e.g., Urban Climate Governance — Advisor Packet",
      });
      scopeIn.value = this.defaultScope;

      const listBox = contentEl.createDiv({ cls: "tpt-cc-confirm-list tpt-cc-mb-8" });
      for (const a of this.assets.slice(0, 40)) {
        const row = listBox.createDiv({ cls: "tpt-cc-confirm-row" });
        row.createSpan({ text: `${a.icon} ${a.fileName || a.title}` });
        row.createSpan({ cls: "tpt-cc-muted", text: a.sizeLabel || CommandCenterCore.formatBytesHuman(a.sizeBytes || 0) });
      }
      if (this.assets.length > 40) {
        listBox.createDiv({ cls: "tpt-cc-muted", text: `…and ${this.assets.length - 40} more file(s).` });
      }

      const acts = contentEl.createDiv({ cls: "tpt-cc-btn-row tpt-cc-modal-end" });
      const cancelBtn = acts.createEl("button", { text: "Cancel" });
      cancelBtn.addEventListener("click", () => this.close());
      const goBtn = acts.createEl("button", { cls: "mod-cta", text: "📦 Build Delivery .zip" });
      goBtn.addEventListener("click", async () => {
        goBtn.disabled = true;
        goBtn.setText("Packaging…");
        try {
          if (typeof this.onConfirm === "function") {
            await this.onConfirm(String(scopeIn.value || "").trim() || this.defaultScope);
          }
          this.close();
        } catch (e) {
          new Notice(`Delivery bundle failed: ${e.message}`);
          goBtn.disabled = false;
          goBtn.setText("📦 Build Delivery .zip");
        }
      });
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class AssetTrashConfirmModal extends Modal {
    constructor(app, { assets, hostDoc = null, onConfirm }) {
      super(app);
      this.assets = assets || [];
      this.hostDoc = hostDoc || null;
      this.onConfirm = onConfirm;
    }

    onOpen() {
      mountModalInHostDoc(this, this.hostDoc);
      ensureAccessibleModalClose(this);
      const { contentEl } = this;
      contentEl.empty();
      contentEl.addClass("tpt-cc-modal");
      renderCcModalHeader(this, `Move ${this.assets.length} Research Asset${this.assets.length === 1 ? "" : "s"} to Trash?`, { emblemLabel: "Trash Assets" });
      contentEl.createDiv({
        cls: "tpt-cc-muted tpt-cc-mb-8",
        text: "Files will be moved safely to system / Obsidian Trash (recoverable — never permanently erased). Source PDFs and manual annotations are untouched.",
      });

      const listBox = contentEl.createDiv({ cls: "tpt-cc-confirm-list tpt-cc-mb-8" });
      for (const a of this.assets) {
        const row = listBox.createDiv({ cls: "tpt-cc-confirm-row" });
        row.createSpan({ text: `${a.icon} ${a.path || a.fileName || a.title}` });
        row.createSpan({ cls: "tpt-cc-muted", text: a.isSuperseded ? "Superseded" : a.sizeLabel || "" });
      }

      const acts = contentEl.createDiv({ cls: "tpt-cc-btn-row tpt-cc-modal-end" });
      const cancelBtn = acts.createEl("button", { text: "Cancel" });
      cancelBtn.addEventListener("click", () => this.close());
      const trashBtn = acts.createEl("button", { cls: "mod-warning", text: `🗑️ Move ${this.assets.length} to Trash` });
      trashBtn.addEventListener("click", async () => {
        trashBtn.disabled = true;
        try {
          if (typeof this.onConfirm === "function") await this.onConfirm();
          this.close();
        } catch (e) {
          new Notice(`Trash failed: ${e.message}`);
          trashBtn.disabled = false;
        }
      });
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class TabVisualGuideModal extends Modal {
    constructor(app, { tabId, theme = "dark", hostDoc = null, onSwitchTab = null }) {
      super(app);
      this.tabId = tabId;
      this.theme = theme;
      this.hostDoc = hostDoc;
      this.onSwitchTab = typeof onSwitchTab === "function" ? onSwitchTab : null;
    }

    open() {
      if (
        typeof AporiaPipelineGuideUI !== "undefined" &&
        typeof AporiaPipelineGuideUI.openStudioGuideModal === "function" &&
        typeof CommandCenterCore.buildCommandCenterStudioGuideSpec === "function"
      ) {
        const actions = [];
        if (this.onSwitchTab) {
          actions.push({
            label: "Open This Tab",
            accent: true,
            closeOnClick: true,
            onClick: (ctx) => this.onSwitchTab(ctx.activeTab.id),
          });
        }
        actions.push({
          label: "📖 Full 6-Tab Chronicle Guide",
          whenTab: "chronicle",
          closeOnClick: true,
          onClick: () => {
            const tpt = this.app?.plugins?.plugins?.["taxonomy-pdf-triage"];
            if (tpt && typeof tpt.openStudyChronicleGuideModal === "function") {
              tpt.openStudyChronicleGuideModal("overview");
            }
          },
        });
        const tpt = this.app?.plugins?.plugins?.["taxonomy-pdf-triage"];
        const zPort = Number(tpt?.settings?.zoteroLocalPort || 23119) || 23119;
        return AporiaPipelineGuideUI.openStudioGuideModal(
          this.app,
          CommandCenterCore.buildCommandCenterStudioGuideSpec({ zoteroPort: zPort }),
          {
            initialTab: this.tabId || "objectives",
            targetDoc: this.hostDoc,
            modalClass: "tpt-cc-guide-modal",
            actions,
          }
        );
      }
      return super.open();
    }

    onOpen() {
      const { contentEl } = this;
      contentEl.empty();
      mountModalInHostDoc(this, this.hostDoc);
      this.modalEl?.addClass("tpt-cc-guide-modal");
      ensureAccessibleModalClose(this);
      contentEl.addClass("tpt-cc-modal");
      const tpt = this.app?.plugins?.plugins?.["taxonomy-pdf-triage"];
      const zPort = Number(tpt?.settings?.zoteroLocalPort || 23119) || 23119;
      const guide =
        typeof CommandCenterCore.resolveCommandCenterTabGuide === "function"
          ? CommandCenterCore.resolveCommandCenterTabGuide(this.tabId, { zoteroPort: zPort })
          : CommandCenterCore.COMMAND_CENTER_TAB_GUIDES[this.tabId] || CommandCenterCore.COMMAND_CENTER_TAB_GUIDES.objectives;

      const head = contentEl.createDiv({ cls: "tpt-cc-guide-head tpt-aa-modal-head" });
      const guideLogo = head.createDiv({ cls: "tpt-modal-bento-logo" });
      appendSvgNodeSafely(guideLogo, renderTriageLogoBentoSVG(this.theme));
      const titleCol = head.createDiv({ cls: "tpt-cc-guide-title-col" });
      const kicker = titleCol.createSpan({ cls: "tpt-cc-guide-kicker", text: guide.kicker });
      setCssVar(kicker, "--tpt-cc-banner-accent", guide.accent);
      titleCol.createEl("h3", { text: stripLeadingDialogEmoji(guide.title) });
      const headRight = head.createDiv({ cls: "tpt-cc-modal-head-right" });
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
        AporiaPipelineGuideUI.appendBetaBadge(headRight, this.app, {
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: stripLeadingDialogEmoji(guide.title),
        });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
        AporiaPipelineGuideUI.appendSuiteDoctorButton(headRight, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: stripLeadingDialogEmoji(guide.title),
        });
      }
      appendAporiaAtelierMark(headRight, { label: stripLeadingDialogEmoji(guide.title), sealOnly: true, theme: this.theme, inModal: true });
      contentEl.createDiv({ cls: "tpt-cc-muted tpt-cc-mb-8", text: guide.summary });

      const svgStage = contentEl.createDiv({ cls: "tpt-cc-guide-svg-box" });
      appendSvgNodeSafely(
        svgStage,
        CommandCenterCore.renderTabBentoBannerSVG(this.tabId, { theme: this.theme, variant: "guide" })
      );

      contentEl.createEl("h4", { cls: "tpt-cc-subhead", text: guide.guideHeadline });
      const cardsGrid = contentEl.createDiv({ cls: "tpt-cc-guide-cards" });
      const cardEls = [];
      (guide.guideCards || []).forEach((gc, idx) => {
        const stepNum = String(idx + 1);
        const card = cardsGrid.createDiv({ cls: "tpt-cc-guide-card", attr: { "data-guide-card-step": stepNum } });
        setCssVar(card, "--tpt-cc-banner-accent", guide.accent);
        const top = card.createDiv({ cls: "tpt-cc-title-line" });
        top.createSpan({ cls: "tpt-cc-guide-num", text: stepNum });
        top.createEl("strong", { text: gc.title });
        card.createDiv({ cls: "tpt-cc-item-desc", text: gc.desc });
        cardEls.push({ stepNum, card });
      });
      const setHoverStep = (stepStr) => {
        for (const entry of cardEls) {
          entry.card.toggleClass("is-step-hover", entry.stepNum === stepStr);
        }
        svgStage.querySelectorAll("[data-guide-step]").forEach((g) => {
          g.classList.toggle("is-step-hover", g.getAttribute("data-guide-step") === stepStr);
        });
      };
      for (const entry of cardEls) {
        entry.card.addEventListener("mouseenter", () => setHoverStep(entry.stepNum));
        entry.card.addEventListener("mouseleave", () => setHoverStep(""));
      }
      svgStage.querySelectorAll("[data-guide-step]").forEach((g) => {
        const st = g.getAttribute("data-guide-step") || "";
        g.addEventListener("mouseenter", () => setHoverStep(st));
        g.addEventListener("mouseleave", () => setHoverStep(""));
      });

      if (guide.quickTip) {
        const tipBox = contentEl.createDiv({ cls: "tpt-cc-callout tpt-cc-mt-8" });
        tipBox.createEl("strong", { text: "💡 Quick Tip: " });
        tipBox.createSpan({ text: guide.quickTip });
      }

      const acts = contentEl.createDiv({ cls: "tpt-cc-btn-row tpt-cc-modal-end tpt-cc-mt-8" });
      const okBtn = acts.createEl("button", { cls: "mod-cta", text: "Got it" });
      okBtn.addEventListener("click", () => this.close());
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class StudyChronicleGuideModal extends Modal {
    constructor(app, { initialTab = "overview", theme = "dark", hostDoc = null } = {}) {
      super(app);
      this.activeTabId = initialTab || "overview";
      this.theme = theme || "dark";
      this.hostDoc = hostDoc || null;
    }

    onOpen() {
      mountModalInHostDoc(this, this.hostDoc);
      this.modalEl?.addClass("tpt-cc-chron-guide-modal");
      ensureAccessibleModalClose(this);
      this.render();
    }

    render() {
      const { contentEl } = this;
      contentEl.empty();
      contentEl.addClass("tpt-cc-modal");
      contentEl.addClass("tpt-cc-chron-guide-body");
      const pipeCore = (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
        (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.pipeCore);
      const tabs = (pipeCore && Array.isArray(pipeCore.STUDY_CHRONICLE_GUIDE_TABS)) ? pipeCore.STUDY_CHRONICLE_GUIDE_TABS : [];
      if (!tabs.length) {
        contentEl.createDiv({ cls: "tpt-cc-muted", text: "Study Chronicle help pages are loading." });
        return;
      }
      if (!tabs.some((t) => t.id === this.activeTabId)) this.activeTabId = tabs[0].id;
      const curDoc = contentEl.ownerDocument || (typeof document !== "undefined" ? document : null);
      const curTheme = curDoc && curDoc.body && curDoc.body.classList.contains("theme-light") ? "light" : "dark";

      const head = contentEl.createDiv({ cls: "tpt-cc-guide-head tpt-aa-modal-head tpt-cc-chron-guide-head" });
      const logoHost = head.createDiv({ cls: "tpt-modal-bento-logo" });
      if (typeof pipeCore.renderChronicleRailBentoSVG === "function") {
        appendSvgNodeSafely(logoHost, pipeCore.renderChronicleRailBentoSVG("chronicle", curTheme));
      } else {
        appendSvgNodeSafely(logoHost, renderTriageLogoBentoSVG(curTheme));
      }
      const titleWrap = head.createDiv({ cls: "tpt-cc-chron-guide-head-copy" });
      titleWrap.createEl("h3", { text: "Study Chronicle & Research Level Process — Authoritative Guide" });
      titleWrap.createDiv({
        cls: "tpt-cc-muted",
        text: "Complete visual reference for L0–L5 study tracking, Naming & Snapshots, Inspect vs. Active Mode, Surgical .md Sync, Traffic Lights, and Run History.",
      });
      const headRight = head.createDiv({ cls: "tpt-cc-modal-head-right" });
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
        AporiaPipelineGuideUI.appendBetaBadge(headRight, this.app, {
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Study Chronicle Guide",
        });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
        AporiaPipelineGuideUI.appendSuiteDoctorButton(headRight, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Study Chronicle Guide",
        });
      }
      appendAporiaAtelierMark(headRight, { label: "Study Chronicle Guide", sealOnly: true, theme: curTheme, inModal: true });

      const tabBar = contentEl.createDiv({ cls: "tpt-cc-chron-guide-tabs" });
      for (const t of tabs) {
        const btn = tabBar.createEl("button", {
          type: "button",
          cls: `tpt-cc-chron-guide-tab${t.id === this.activeTabId ? " is-active" : ""}`,
          text: t.label,
        });
        btn.addEventListener("click", () => {
          this.activeTabId = t.id;
          this.render();
        });
      }

      const cur = tabs.find((t) => t.id === this.activeTabId) || tabs[0];
      const curIdx = tabs.findIndex((t) => t.id === cur.id);

      const scrollBody = contentEl.createDiv({ cls: "tpt-cc-chron-guide-scroll" });
      const hero = scrollBody.createDiv({ cls: "tpt-cc-chron-guide-hero" });
      hero.createDiv({ cls: "tpt-cc-chron-guide-kicker", text: cur.kicker });
      hero.createEl("h4", { cls: "tpt-cc-chron-guide-title", text: cur.title });
      hero.createDiv({ cls: "tpt-cc-chron-guide-summary", text: cur.summary });

      if (typeof pipeCore.renderChronicleGuideDiagramSVG === "function") {
        const diagBox = scrollBody.createDiv({ cls: "tpt-cc-chron-guide-diagram" });
        appendSvgNodeSafely(diagBox, pipeCore.renderChronicleGuideDiagramSVG(cur.id, curTheme));
      }

      const secGrid = scrollBody.createDiv({ cls: "tpt-cc-chron-guide-grid" });
      for (const sec of cur.sections || []) {
        const card = secGrid.createDiv({ cls: "tpt-cc-chron-guide-card" });
        card.createEl("h5", { cls: "tpt-cc-chron-guide-card-h", text: sec.heading });
        const ul = card.createEl("ul", { cls: "tpt-cc-chron-guide-list" });
        for (const bullet of sec.bullets || []) {
          ul.createEl("li", { text: bullet });
        }
      }

      if (cur.tip) {
        const tipBox = scrollBody.createDiv({ cls: "tpt-cc-callout tpt-cc-chron-guide-tip" });
        tipBox.createEl("strong", { text: "Pro Tip: " });
        tipBox.createSpan({ text: cur.tip });
      }

      const footer = contentEl.createDiv({ cls: "tpt-cc-chron-guide-footer" });
      const prevBtn = footer.createEl("button", { type: "button", cls: "tpt-cc-btn", text: "← Previous Page" });
      prevBtn.disabled = curIdx <= 0;
      prevBtn.addEventListener("click", () => {
        if (curIdx > 0) {
          this.activeTabId = tabs[curIdx - 1].id;
          this.render();
        }
      });
      const nextBtn = footer.createEl("button", { type: "button", cls: "tpt-cc-btn", text: "Next Page →" });
      nextBtn.disabled = curIdx >= tabs.length - 1;
      nextBtn.addEventListener("click", () => {
        if (curIdx < tabs.length - 1) {
          this.activeTabId = tabs[curIdx + 1].id;
          this.render();
        }
      });
      footer.createDiv({ attr: { style: "flex:1 1 auto;" } });
      footer.createSpan({ cls: "tpt-cc-muted", text: `Page ${curIdx + 1} of ${tabs.length}` });
      const okBtn = footer.createEl("button", { type: "button", cls: "mod-cta tpt-cc-btn", text: "Got it" });
      okBtn.addEventListener("click", () => this.close());
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class ObjectiveAuthoringPopoutModal extends Modal {
    constructor(app, view) {
      super(app);
      this.view = view;
    }

    onOpen() {
      mountModalInHostDoc(this, this.view && this.view.contentEl && this.view.contentEl.ownerDocument);
      this.modalEl?.addClass("tpt-cc-studio-popout-modal");
      ensureAccessibleModalClose(this);
      this.rerender();
    }

    rerender() {
      const { contentEl } = this;
      if (!contentEl) return;
      const scrollEl = contentEl.querySelector(".tpt-cc-studio-body");
      const savedTop = scrollEl ? scrollEl.scrollTop : 0;
      contentEl.empty();
      contentEl.addClass("tpt-cc-root");
      contentEl.addClass("tpt-cc-studio-popout-root");
      if (!this.view.editingDraft) {
        this.close();
        return;
      }
      this.view.renderObjectiveAuthoringStudio(contentEl, { isPopout: true });
      const nextScroll = contentEl.querySelector(".tpt-cc-studio-body");
      if (nextScroll && savedTop > 0) nextScroll.scrollTop = savedTop;
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      if (this.view && this.view.popoutStudioModal === this) {
        this.view.popoutStudioModal = null;
      }
      this.contentEl.empty();
      if (this.view && !this.view._closed && this.view.contentEl && this.view.contentEl.isConnected) {
        this.view.render();
      }
    }
  }

  class TextPopoutModal extends Modal {
    constructor(app, { title = "Expanded Editor", subtitle = "", text = "", editable = false, placeholder = "", onInput = null, onCopy = null, onSave = null, saveLabel = "💾 Save as Vault .md", hostDoc = null } = {}) {
      super(app);
      this.modalTitle = title;
      this.subtitle = subtitle;
      this.textValue = String(text || "");
      this.editable = Boolean(editable);
      this.placeholder = placeholder;
      this.onInput = onInput;
      this.onCopy = onCopy;
      this.onSave = onSave;
      this.saveLabel = saveLabel;
      this.hostDoc = hostDoc;
    }

    onOpen() {
      mountModalInHostDoc(this, this.hostDoc);
      ensureAccessibleModalClose(this);
      this.modalEl?.addClass("tpt-cc-text-popout-modal");
      const { contentEl } = this;
      contentEl.empty();
      contentEl.addClass("tpt-cc-root");
      contentEl.addClass("tpt-cc-text-popout-root");

      const head = contentEl.createDiv({ cls: "tpt-cc-studio-head tpt-aa-modal-head" });
      const popTheme = getCcModalTheme(this);
      const titleBox = head.createDiv({ cls: "tpt-cc-title-line" });
      const popLogo = titleBox.createDiv({ cls: "tpt-modal-bento-logo" });
      appendSvgNodeSafely(popLogo, renderTriageLogoBentoSVG(popTheme));
      titleBox.createEl("h3", { text: stripLeadingDialogEmoji(this.modalTitle) });
      const actions = head.createDiv({ cls: "tpt-cc-btn-row" });

      const copyBtn = actions.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "📋 Copy" });
      copyBtn.addEventListener("click", async () => {
        if (typeof this.onCopy === "function") {
          await this.onCopy(this.textValue);
        } else {
          const ok = await copyCcText(copyBtn, this.textValue);
          new Notice(ok ? `📋 Copied ${this.modalTitle} to clipboard.` : "Clipboard unavailable.");
        }
      });

      if (typeof this.onSave === "function") {
        const saveBtn = actions.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: this.saveLabel });
        saveBtn.addEventListener("click", async () => {
          await this.onSave(this.textValue);
        });
      }

      const closeBtn = actions.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "◫ Dock" });
      closeBtn.addEventListener("click", () => this.close());
      if (typeof AporiaPipelineGuideUI !== "undefined") {
        if (typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
          AporiaPipelineGuideUI.appendBetaBadge(actions, this.app, {
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: stripLeadingDialogEmoji(this.modalTitle),
          });
        }
        if (typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
          AporiaPipelineGuideUI.appendSuiteDoctorButton(actions, this.app, {
            compact: true,
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: stripLeadingDialogEmoji(this.modalTitle),
          });
        }
        if (typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function") {
          const popHelpBtn = actions.createEl("button", {
            type: "button",
            cls: "aa-guide-icon-btn is-compact",
            attr: { "aria-label": "Open Taxonomy Triage & Pipeline Guide" },
          });
          if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
            AporiaPipelineGuideUI.mountGuideQuestionIcon(popHelpBtn, 13);
          } else {
            popHelpBtn.textContent = "?";
          }
          setObsTip(popHelpBtn, "Open Research Pipeline & Authoring Guide");
          popHelpBtn.addEventListener("click", () => {
            AporiaPipelineGuideUI.openPipelineGuideModal(this.app, "l2", popHelpBtn);
          });
        }
      }
      appendAporiaAtelierMark(actions, { label: stripLeadingDialogEmoji(this.modalTitle), iconOnly: false, theme: popTheme, inModal: true });

      const body = contentEl.createDiv({ cls: "tpt-cc-text-popout-body" });
      if (this.subtitle) {
        body.createDiv({ cls: "tpt-cc-muted tpt-cc-mb-8", text: this.subtitle });
      }
      const ta = body.createEl("textarea", {
        cls: "tpt-cc-textarea tpt-cc-text-popout-ta",
        placeholder: this.placeholder || "",
      });
      ta.value = this.textValue;
      ta.readOnly = !this.editable;
      ta.addEventListener("input", () => {
        this.textValue = ta.value;
        if (typeof this.onInput === "function") this.onInput(ta.value);
      });
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class StudyQuickPeekModal extends Modal {
    constructor(app, { run, view }) {
      super(app);
      this.run = run;
      this.view = view;
    }

    onOpen() {
      mountModalInHostDoc(this, this.view && this.view.contentEl && this.view.contentEl.ownerDocument);
      ensureAccessibleModalClose(this);
      this.modalEl?.addClass("tpt-cc-quick-peek-modal");
      this.rerender();
    }

    rerender() {
      const { contentEl } = this;
      if (!contentEl || !this.run) return;
      contentEl.empty();
      contentEl.addClass("tpt-cc-modal");
      const run = this.run;

      const qpTheme = getCcModalTheme(this);
      const uhead = AporiaPipelineGuideUI.renderUnifiedHeader(contentEl, this.app, {
        variant: "modal",
        inModal: true,
        extraClass: "tpt-cc-qp-head tpt-aa-modal-head",
        tone: "triage",
        stageId: "l2",
        bentoSvg: renderTriageLogoBentoSVG(qpTheme),
        title: stripLeadingDialogEmoji(run.scopeName || "Study Quick Peek"),
        subtitle: "Inspect study run assets, output coverage, and direct open links",
      });
      const head = uhead.rightEl;
      const meta = head.createDiv({ cls: "tpt-cc-btn-row" });
      if (run.publishedYear) meta.createSpan({ cls: "tpt-cc-badge", text: `Published ${run.publishedYear}` });
      if (run.citekey) meta.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-accent", text: `@${run.citekey}` });
      meta.createSpan({ cls: "tpt-cc-badge", text: `${run.assetCount || run.assets.length} asset(s) · ${run.totalSizeLabel || ""}` });
      if (typeof AporiaPipelineGuideUI !== "undefined") {
        if (typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
          AporiaPipelineGuideUI.appendBetaBadge(head, this.app, {
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Study Quick Peek",
          });
        }
        if (typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
          AporiaPipelineGuideUI.appendSuiteDoctorButton(head, this.app, {
            compact: true,
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Study Quick Peek",
          });
        }
        if (typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function") {
          const qpHelpBtn = head.createEl("button", {
            type: "button",
            cls: "aa-guide-icon-btn is-compact",
            attr: { "aria-label": "Open Study Runs & Share Kit Guide" },
          });
          if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
            AporiaPipelineGuideUI.mountGuideQuestionIcon(qpHelpBtn, 13);
          } else {
            qpHelpBtn.textContent = "?";
          }
          setObsTip(qpHelpBtn, "Open Study Runs & Share Kit Guide");
          qpHelpBtn.addEventListener("click", () => {
            if (this.view && typeof this.view.openQuickGuideModal === "function") {
              this.view.openQuickGuideModal("studies", qpHelpBtn);
            } else {
              AporiaPipelineGuideUI.openPipelineGuideModal(this.app, "l2", qpHelpBtn);
            }
          });
        }
      }
      appendAporiaAtelierMark(head, { label: "Study Quick Peek", sealOnly: true, theme: qpTheme, inModal: true });

      const cov = run.coverage || CommandCenterCore.computeStudyRunCoverage(run.assets || []);
      const covRow = contentEl.createDiv({ cls: "tpt-cc-qp-cov-row tpt-cc-mb-8" });
      covRow.createSpan({ cls: "tpt-cc-muted", text: "Output Coverage: " });
      const covStrip = covRow.createDiv({ cls: "tpt-cc-cov-strip" });
      for (const ch of cov.chips) {
        const chip = covStrip.createSpan({
          cls: `tpt-cc-cov-chip${ch.present ? " is-present" : " is-missing"}`,
          text: ch.key,
        });
        setObsTip(chip, ch.tooltip);
      }
      covRow.createSpan({ cls: "tpt-cc-muted", text: `${cov.presentCount}/${cov.totalSlots} (${cov.coveragePct}%)` });

      const listBox = contentEl.createDiv({ cls: "tpt-cc-confirm-list tpt-cc-mb-8" });
      for (const asset of run.assets || []) {
        const row = listBox.createDiv({ cls: "tpt-cc-qp-asset-row" });
        const left = row.createDiv({ cls: "tpt-cc-title-line" });
        const spec = this.view.getAssetTypeSpec(asset);
        left.createSpan({ cls: `tpt-cc-type-pill ${spec.cls}`, text: spec.label });
        left.createSpan({ cls: "tpt-cc-qp-file", text: asset.fileName || asset.title });
        if (asset.isSuperseded) left.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-warn", text: "Older" });

        const right = row.createDiv({ cls: "tpt-cc-btn-row" });
        right.createSpan({ cls: "tpt-cc-muted", text: `${asset.dateISO || "—"} · ${asset.sizeLabel || ""}` });
        const staged = this.view.selectedAssetIds.has(asset.id);
        const kitBtn = right.createEl("button", {
          type: "button",
          cls: `tpt-cc-mini-btn tpt-cc-kit-pill${staged ? " is-staged" : ""}`,
          text: staged ? "✓ Kit" : "+ Kit",
        });
        kitBtn.addEventListener("click", () => {
          if (this.view.selectedAssetIds.has(asset.id)) this.view.unstageAssets([asset.id]);
          else this.view.stageAssets([asset.id]);
          this.rerender();
        });
        const openBtn = right.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", text: "Open" });
        openBtn.addEventListener("click", () => this.view.plugin.openResearchAssetFile(asset));
        const isExtAsset = [".html", ".htm", ".qdpx", ".qdc", ".tsv", ".zip"].includes(String(asset.ext || "").toLowerCase());
        if (!isExtAsset && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function") {
          AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
            openBtn,
            () => this.view.plugin.openResearchAssetFile(asset, { newWindow: true }),
            { title: "Open asset in a floating pop-out window" }
          );
        }
      }

      const acts = contentEl.createDiv({ cls: "tpt-cc-btn-row tpt-cc-modal-end" });
      const currentAssets = (run.assets || []).filter((a) => !a.isSuperseded);
      const stageAllBtn = acts.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: `+ Stage All Current (${currentAssets.length || run.assets.length})`,
      });
      stageAllBtn.addEventListener("click", () => {
        const targets = currentAssets.length ? currentAssets : run.assets;
        this.view.stageAssets(targets.map((a) => a.id));
        this.rerender();
      });
      const bundleBtn = acts.createEl("button", {
        type: "button",
        cls: "mod-cta tpt-cc-mini-btn",
        text: "📦 Bundle Study (.zip)",
      });
      bundleBtn.addEventListener("click", () => {
        const targets = currentAssets.length ? currentAssets : run.assets;
        this.close();
        this.view.openDeliveryBundleModal(targets, run.scopeName);
      });
      const closeBtn = acts.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Close" });
      closeBtn.addEventListener("click", () => this.close());
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class SnapshotTimeMachineModal extends Modal {
    constructor(app, { view, initialSnapshotId = "" }) {
      super(app);
      this.view = view;
      this.selectedId = String(initialSnapshotId || "");
      this.manualLabel = "";
    }

    onOpen() {
      mountModalInHostDoc(this, this.view && this.view.contentEl && this.view.contentEl.ownerDocument);
      ensureAccessibleModalClose(this);
      this.modalEl?.addClass("tpt-cc-snapshot-modal");
      this.rerender();
    }

    renderSlotRibbon(host, slots, changedNums = null, { compact = false } = {}) {
      const rib = host.createSpan({ cls: compact ? "tpt-cc-dot-ribbon" : "tpt-cc-snapshot-ribbon" });
      const norm = CommandCenterCore.normalizePaletteSlots(slots);
      for (const s of norm) {
        const isChanged = Boolean(changedNums && changedNums.has(String(s.num)));
        const isParked = s.enabled === false;
        const wrap = compact
          ? rib
          : rib.createSpan({
              cls: `tpt-cc-snapshot-slot-chip${isChanged ? " is-changed-slot" : ""}${isParked ? " is-parked-dot" : ""}`,
            });
        const dot = this.view.makeDotEl(wrap, s.hex, isParked ? "is-parked-dot" : "");
        if (!compact) {
          wrap.createSpan({ cls: "tpt-cc-snapshot-slot-num", text: s.num });
          setObsTip(wrap, `Slot ${s.num}: ${s.name} (${s.hex})${isParked ? " [Parked]" : ""}${isChanged ? " — Changed" : ""}`);
        } else {
          if (isParked) dot.addClass("is-parked-dot");
          setObsTip(dot, `Slot ${s.num}: ${s.name} (${s.hex})${isParked ? " [Parked]" : ""}`);
        }
      }
      return rib;
    }

    rerender() {
      const { contentEl } = this;
      if (!contentEl || !this.view) return;
      const prevTimeline = contentEl.querySelector(".tpt-cc-snapshot-timeline");
      const savedTimelineTop = prevTimeline ? prevTimeline.scrollTop : 0;
      contentEl.empty();
      contentEl.addClass("tpt-cc-modal");
      contentEl.addClass("tpt-cc-snapshot-modal-body");

      const snapshots = Array.isArray(this.view.plugin.settings.workspaceSnapshots)
        ? this.view.plugin.settings.workspaceSnapshots
        : [];
      const packs = this.view.getUnifiedPacks();
      const packMap = new Map();
      for (const p of packs) {
        if (p && p.id) packMap.set(String(p.id), String(p.name || p.id));
      }
      const currentState = this.view.plugin.getCommandCenterWorkspaceState();

      if (!snapshots.some((s) => String(s.id) === this.selectedId)) {
        this.selectedId = snapshots[0] ? String(snapshots[0].id) : "";
      }
      const selectedSnap = snapshots.find((s) => String(s.id) === this.selectedId) || null;

      // Header
      const tmDoc = this.modalEl && this.modalEl.ownerDocument ? this.modalEl.ownerDocument : typeof document !== "undefined" ? document : null;
      const tmTheme =
        tmDoc && tmDoc.body && tmDoc.body.classList.contains("theme-light")
          ? "light"
          : "dark";
      const tmUhead = AporiaPipelineGuideUI.renderUnifiedHeader(contentEl, this.app, {
        variant: "modal",
        inModal: true,
        extraClass: "tpt-cc-snapshot-head",
        tone: "triage",
        stageId: "l2",
        bentoSvg: renderTimeMachineLogoBentoSVG(tmTheme),
        title: "Snapshot Time-Machine & Rollback Inspector",
        subtitle: "Compare, checkpoint, and safely restore Objectives & 9-slot Palette workspace states",
        rightClass: "tpt-cc-modal-head-right",
      });
      const tmBadgeHost = tmUhead.subrowEl || tmUhead.titleRowEl;
      tmBadgeHost.createSpan({
        cls: "tpt-cc-badge",
        text: `${snapshots.length}/${CommandCenterCore.MAX_SNAPSHOTS} checkpoints`,
      });
      const tmHeadRight = tmUhead.rightEl;
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
        AporiaPipelineGuideUI.appendBetaBadge(tmHeadRight, this.app, {
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Snapshot Time-Machine",
        });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendCaptureCartButton === "function") {
        AporiaPipelineGuideUI.appendCaptureCartButton(tmHeadRight, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Snapshot Time-Machine",
        });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
        AporiaPipelineGuideUI.appendSuiteDoctorButton(tmHeadRight, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Snapshot Time-Machine",
        });
      }
      const tmHelpBtn = tmHeadRight.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
      tmHelpBtn.setAttribute("aria-label", "Open Study Packs & Snapshot Time-Machine guide");
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
        AporiaPipelineGuideUI.mountGuideQuestionIcon(tmHelpBtn, 13);
      } else {
        tmHelpBtn.textContent = "?";
      }
      setObsTip(tmHelpBtn, "Open Study Packs & Snapshot Time-Machine visual guide");
      tmHelpBtn.addEventListener("click", () => {
        new TabVisualGuideModal(this.app, { tabId: "packs", theme: tmTheme, hostDoc: tmDoc }).open();
      });
      appendAporiaAtelierMark(tmHeadRight, { label: "Snapshot Time-Machine", sealOnly: true, theme: tmTheme, inModal: true });

      // Safety Guarantee Callout (no raw backticks inside HTML/UI copy)
      const safety = contentEl.createDiv({ cls: "tpt-cc-callout tpt-cc-snapshot-safety" });
      safety.createEl("strong", { text: "Safety Guarantee: " });
      safety.createSpan({
        text: "Restoring a snapshot ONLY changes workspace configuration (Objectives, 9-slot Palette & Active Pack). Your vault ",
      });
      safety.createEl("code", { text: ".md" });
      safety.createSpan({
        text: " notes, Zotero PDFs, annotations, and Visual Books are NEVER modified or deleted. A safety snapshot of your current workspace is automatically saved right before restoring so you can always undo.",
      });

      // Split Body: Left Timeline | Right Diff Preview
      const split = contentEl.createDiv({ cls: "tpt-cc-snapshot-split" });

      const timeline = split.createDiv({ cls: "tpt-cc-snapshot-timeline" });
      timeline.createDiv({ cls: "tpt-cc-chart-tabs-kicker", text: `SAVED SNAPSHOTS (${snapshots.length})` });
      if (!snapshots.length) {
        timeline.createDiv({
          cls: "tpt-cc-muted tpt-cc-transfer-empty",
          text: "No saved snapshots yet. Create a manual checkpoint below anytime.",
        });
      } else {
        for (const snap of snapshots) {
          const isSel = selectedSnap && String(snap.id) === String(selectedSnap.id);
          const item = timeline.createDiv({
            cls: `tpt-cc-snapshot-item${isSel ? " is-selected" : ""}`,
            attr: { role: "button", tabindex: "0" },
          });
          const title = item.createDiv({ cls: "tpt-cc-snapshot-item-title", text: snap.label || snap.reason || "Snapshot" });
          if (title && snap.reason) setObsTip(title, `Trigger: ${snap.reason}`);
          const activeCount = (snap.objectives || []).filter((o) => o && !o.archived).length;
          const ts = (snap.createdAt || "").slice(0, 16).replace("T", " ") || "Unknown time";
          const packName = packMap.get(String(snap.activeStudyPackId || "")) || snap.activeStudyPackId || "Custom";
          item.createDiv({
            cls: "tpt-cc-muted tpt-cc-snapshot-item-meta",
            text: `${ts} · ${activeCount} obj · ${packName}`,
          });
          const ribRow = item.createDiv({ cls: "tpt-cc-snapshot-item-rib" });
          this.renderSlotRibbon(ribRow, snap.palette, null, { compact: true });
          const selectSnap = () => {
            this.selectedId = String(snap.id);
            this.rerender();
          };
          item.addEventListener("click", selectSnap);
          item.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              selectSnap();
            }
          });
        }
      }

      const diffPane = split.createDiv({ cls: "tpt-cc-snapshot-diff-pane" });
      let currentDiff = null;
      if (!selectedSnap) {
        diffPane.createDiv({
          cls: "tpt-cc-empty",
          text: "Select a snapshot on the left to preview exact before/after configuration changes.",
        });
      } else {
        currentDiff = CommandCenterCore.computeSnapshotRollbackDiff(currentState, selectedSnap, { packs });
        const dHead = diffPane.createDiv({ cls: "tpt-cc-snapshot-diff-head" });
        const dTitleWrap = dHead.createDiv();
        dTitleWrap.createDiv({ cls: "tpt-cc-snapshot-diff-title", text: selectedSnap.label || selectedSnap.reason || "Snapshot" });
        const snapTs = (selectedSnap.createdAt || "").slice(0, 19).replace("T", " ");
        dTitleWrap.createDiv({
          cls: "tpt-cc-muted",
          text: `${snapTs || "Unknown time"}${selectedSnap.reason ? ` · Trigger: ${selectedSnap.reason}` : ""}`,
        });
        dHead.createSpan({
          cls: `tpt-cc-badge ${currentDiff.hasAnyChange ? "tpt-cc-badge-warn" : "tpt-cc-badge-ok"}`,
          text: currentDiff.summaryLine,
        });

        // Active Pack Diff
        const packSec = diffPane.createDiv({ cls: "tpt-cc-snapshot-section" });
        packSec.createDiv({ cls: "tpt-cc-chart-tabs-kicker", text: "ACTIVE STUDY PACK" });
        const packRow = packSec.createDiv({ cls: "tpt-cc-snapshot-pack-row" });
        if (currentDiff.packChanged) {
          packRow.createSpan({ cls: "tpt-cc-snapshot-val", text: currentDiff.activePackBeforeName });
          packRow.createSpan({ cls: "tpt-cc-muted", text: " → " });
          packRow.createSpan({ cls: "tpt-cc-snapshot-val is-after", text: currentDiff.activePackAfterName });
          packRow.createSpan({ cls: "tpt-cc-diff-badge is-modified", text: "Changed" });
        } else {
          packRow.createSpan({ cls: "tpt-cc-snapshot-val", text: currentDiff.activePackAfterName });
          packRow.createSpan({ cls: "tpt-cc-diff-badge is-unchanged", text: "✓ Unchanged" });
        }

        // Visual Palette Ribbon Comparison
        const palSec = diffPane.createDiv({ cls: "tpt-cc-snapshot-section" });
        palSec.createDiv({ cls: "tpt-cc-chart-tabs-kicker", text: "9-SLOT PALETTE COMPARISON (CURRENT → SNAPSHOT)" });
        const changedSlotNums = new Set(currentDiff.paletteSlotsChanged.map((c) => String(c.num)));
        const curRibRow = palSec.createDiv({ cls: "tpt-cc-snapshot-ribbon-row" });
        curRibRow.createSpan({ cls: "tpt-cc-snapshot-rib-label", text: "Current" });
        this.renderSlotRibbon(curRibRow, currentState.palette, changedSlotNums);
        const snapRibRow = palSec.createDiv({ cls: "tpt-cc-snapshot-ribbon-row" });
        snapRibRow.createSpan({ cls: "tpt-cc-snapshot-rib-label", text: "Snapshot" });
        this.renderSlotRibbon(snapRibRow, selectedSnap.palette, changedSlotNums);

        if (currentDiff.paletteSlotsChanged.length === 0) {
          palSec.createDiv({ cls: "tpt-cc-muted", text: "✓ All 9 palette slots identical." });
        } else {
          const palDiffList = palSec.createDiv({ cls: "tpt-cc-snapshot-diff-list" });
          for (const ch of currentDiff.paletteSlotsChanged) {
            const r = palDiffList.createDiv({ cls: "tpt-cc-snapshot-diff-row" });
            r.createSpan({ cls: "tpt-cc-item-id", text: `Slot ${ch.num}` });
            const pair = r.createSpan({ cls: "tpt-cc-snapshot-slot-pair" });
            this.view.makeDotEl(pair, ch.before.hex);
            pair.createSpan({
              text: `${ch.before.name} (${ch.before.hex})${ch.before.enabled ? "" : " [Parked]"}`,
            });
            pair.createSpan({ cls: "tpt-cc-muted", text: " → " });
            this.view.makeDotEl(pair, ch.after.hex);
            pair.createSpan({
              text: `${ch.after.name} (${ch.after.hex})${ch.after.enabled ? "" : " [Parked]"}`,
            });
          }
        }

        // Objectives Diff List
        const objSec = diffPane.createDiv({ cls: "tpt-cc-snapshot-section" });
        objSec.createDiv({ cls: "tpt-cc-chart-tabs-kicker", text: "OBJECTIVES DIFF" });
        const objList = objSec.createDiv({ cls: "tpt-cc-snapshot-diff-list" });

        for (const o of currentDiff.objectivesAdded) {
          const r = objList.createDiv({ cls: "tpt-cc-snapshot-diff-row" });
          r.createSpan({ cls: "tpt-cc-diff-badge is-added", text: "+ Added" });
          this.view.makeDotEl(r, o.color);
          r.createSpan({ cls: "tpt-cc-snapshot-obj-name", text: o.name });
          if (o.archived) r.createSpan({ cls: "tpt-cc-diff-badge is-archived", text: "archived" });
        }
        for (const o of currentDiff.objectivesRemoved) {
          const r = objList.createDiv({ cls: "tpt-cc-snapshot-diff-row" });
          r.createSpan({ cls: "tpt-cc-diff-badge is-removed", text: "- Removed" });
          this.view.makeDotEl(r, o.color);
          r.createSpan({ cls: "tpt-cc-snapshot-obj-name", text: o.name });
          if (o.archived) r.createSpan({ cls: "tpt-cc-diff-badge is-archived", text: "archived" });
        }
        for (const o of currentDiff.objectivesChanged) {
          const r = objList.createDiv({ cls: "tpt-cc-snapshot-diff-row" });
          const isArming = o.kind === "arming";
          r.createSpan({
            cls: `tpt-cc-diff-badge ${isArming ? "is-arming" : "is-modified"}`,
            text: isArming ? "↻ Armed/Disarmed" : "✎ Modified",
          });
          this.view.makeDotEl(r, o.colorAfter);
          const nameTxt = o.nameBefore !== o.nameAfter ? `${o.nameBefore} → ${o.nameAfter}` : o.nameAfter;
          r.createSpan({ cls: "tpt-cc-snapshot-obj-name", text: nameTxt });
          if (o.archivedBefore && o.archivedAfter) r.createSpan({ cls: "tpt-cc-diff-badge is-archived", text: "archived" });
          const detail = [];
          if (o.archivedBefore !== o.archivedAfter) {
            detail.push(o.archivedAfter ? "Active → Archived" : "Archived → Active");
          }
          if (o.armingBefore.batch !== o.armingAfter.batch) {
            detail.push(`Batch ${o.armingBefore.batch ? "On" : "Off"}→${o.armingAfter.batch ? "On" : "Off"}`);
          }
          if (o.armingBefore.preview !== o.armingAfter.preview) {
            detail.push(`Preview ${o.armingBefore.preview ? "On" : "Off"}→${o.armingAfter.preview ? "On" : "Off"}`);
          }
          if (o.armingBefore.constellation !== o.armingAfter.constellation) {
            detail.push(`Const. ${o.armingBefore.constellation ? "On" : "Off"}→${o.armingAfter.constellation ? "On" : "Off"}`);
          }
          const extra = detail.length ? detail.join(" · ") : (o.changes || []).join(", ");
          if (extra) r.createSpan({ cls: "tpt-cc-muted", text: extra });
        }
        for (const o of currentDiff.objectivesUnchanged) {
          const r = objList.createDiv({ cls: "tpt-cc-snapshot-diff-row is-muted-row" });
          r.createSpan({ cls: "tpt-cc-diff-badge is-unchanged", text: "✓ Unchanged" });
          this.view.makeDotEl(r, o.color);
          r.createSpan({ cls: "tpt-cc-snapshot-obj-name", text: o.name });
          if (o.archived) r.createSpan({ cls: "tpt-cc-diff-badge is-archived", text: "archived" });
        }
        if (
          !currentDiff.objectivesAdded.length &&
          !currentDiff.objectivesRemoved.length &&
          !currentDiff.objectivesChanged.length &&
          !currentDiff.objectivesUnchanged.length
        ) {
          objList.createDiv({ cls: "tpt-cc-muted", text: "No objectives in either current state or snapshot." });
        }
      }

      // Footer Actions
      const footer = contentEl.createDiv({ cls: "tpt-cc-snapshot-footer" });
      const leftActs = footer.createDiv({ cls: "tpt-cc-snapshot-footer-left" });
      const lblInput = leftActs.createEl("input", {
        type: "text",
        cls: "tpt-cc-search-input tpt-cc-snapshot-label-input",
        placeholder: "Checkpoint label (optional)…",
      });
      lblInput.value = this.manualLabel;
      lblInput.addEventListener("input", () => {
        this.manualLabel = lblInput.value;
      });
      const saveBtn = leftActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "📸 Save Manual Snapshot Now",
      });
      saveBtn.addEventListener("click", async () => {
        const res = await this.view.plugin.saveManualWorkspaceSnapshot(this.manualLabel);
        this.manualLabel = "";
        this.selectedId = res && res.snapshot ? String(res.snapshot.id) : "";
        new Notice(`📸 Saved manual snapshot: ${res.snapshot.label}`);
        this.rerender();
        this.view.render();
      });
      const delBtn = leftActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-danger",
        text: "🗑️ Delete Snapshot",
      });
      delBtn.disabled = !selectedSnap;
      delBtn.addEventListener("click", async () => {
        if (!selectedSnap) return;
        const delRes = await this.view.plugin.deleteWorkspaceSnapshotById(selectedSnap.id);
        this.selectedId = delRes.snapshots[0] ? String(delRes.snapshots[0].id) : "";
        new Notice(`🗑️ Deleted snapshot: ${selectedSnap.label}`);
        this.rerender();
        this.view.render();
      });

      const rightActs = footer.createDiv({ cls: "tpt-cc-btn-row" });
      const cancelBtn = rightActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "Cancel",
      });
      cancelBtn.addEventListener("click", () => this.close());
      const restoreBtn = rightActs.createEl("button", {
        type: "button",
        cls: "mod-cta tpt-cc-mini-btn",
        text: "↩ Restore Selected Snapshot",
      });
      restoreBtn.disabled = !selectedSnap;
      restoreBtn.addEventListener("click", async () => {
        if (!selectedSnap) return;
        const summary = currentDiff ? currentDiff.summaryLine : "configuration updated";
        const res = await this.view.plugin.restoreWorkspaceSnapshotById(selectedSnap.id, {
          saveSafetySnapshot: true,
        });
        this.close();
        if (res) {
          new Notice(
            `↩ Restored “${res.restoredSnapshot.label}” (${summary}) — pre-restore safety snapshot saved.`
          );
          await this.view.refreshDataAndRender({ rescanVault: false });
        }
      });

      if (savedTimelineTop > 0 && timeline) {
        timeline.scrollTop = savedTimelineTop;
      }
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      this.contentEl.empty();
    }
  }

  class HandymanWorkbenchModal extends Modal {
    constructor(app, { view, autoSweep = true, initialCategory = "" } = {}) {
      super(app);
      this.view = view;
      this.autoSweep = Boolean(autoSweep);
      this.selectedCategory = String(initialCategory || "");
      this.searchQuery = "";
      this.checkedIds = new Set();
      this.busy = false;
      this._initializedSelectionForAudit = null;
    }

    onOpen() {
      mountModalInHostDoc(this, this.view && this.view.contentEl && this.view.contentEl.ownerDocument);
      ensureAccessibleModalClose(this);
      if (this.modalEl) {
        this.modalEl.addClass("tpt-cc-handyman-modal");
      }
      this.rerender();
      if (this.autoSweep && (!this.view?.handymanAudit || this.view.handymanAudit.stale)) {
        this.runSweep({ silent: true });
      }
    }

    async runSweep({ silent = false } = {}) {
      if (!this.view || this.busy) return;
      this.busy = true;
      this.view.handymanBusy = true;
      this.rerender();
      try {
        this.view.handymanAudit = await this.view.plugin.runObsidianHandymanSweep(this.view.researchAssets);
        this._initializedSelectionForAudit = null;
        if (!silent) {
          new Notice(`Handyman Sweep: ${this.view.handymanAudit.summaryLabel}`);
        }
      } catch (e) {
        new Notice(`Diagnostic sweep failed: ${e.message}`);
      } finally {
        this.busy = false;
        this.view.handymanBusy = false;
        this.rerender();
        this.view.render();
      }
    }

    syncDefaultCategoryAndChecks(audit) {
      if (!audit || this._initializedSelectionForAudit === audit) return;
      this._initializedSelectionForAudit = audit;
      const cats = CommandCenterCore.HANDYMAN_CATEGORIES || [];
      if (!this.selectedCategory || !audit.byCategory?.[this.selectedCategory]?.length) {
        const firstNonEmpty = cats.find((c) => (audit.byCategory?.[c.id] || []).length > 0);
        this.selectedCategory = firstNonEmpty ? firstNonEmpty.id : cats[0]?.id || "broken_zotero_uri";
      }
      this.checkedIds.clear();
      for (const issue of audit.issues || []) {
        if (issue && (issue.tier === "repair" || issue.tier === "cleanup") && issue.preview?.autoRepairable !== false) {
          this.checkedIds.add(String(issue.id));
        }
      }
    }

    getThemeMode() {
      const doc = this.modalEl && this.modalEl.ownerDocument ? this.modalEl.ownerDocument : typeof document !== "undefined" ? document : null;
      return doc && doc.body?.classList?.contains("theme-light") ? "light" : "dark";
    }

    renderDryRunPreview(parent, item) {
      const prev = item && item.preview ? item.preview : null;
      if (!prev) return;

      if (item.category === "broken_zotero_uri" && Array.isArray(prev.samples) && prev.samples.length > 0) {
        const box = parent.createDiv({ cls: "tpt-cc-handyman-diff" });
        box.createSpan({ cls: "tpt-cc-handyman-diff-kicker", text: `DRY-RUN DIFF (${prev.fixableCount} link${prev.fixableCount === 1 ? "" : "s"})` });
        for (const smp of prev.samples) {
          const line = box.createDiv({ cls: "tpt-cc-handyman-diff-line" });
          line.createEl("code", { cls: "tpt-cc-diff-before", text: smp.before });
          line.createSpan({ cls: "tpt-cc-muted", text: " → " });
          line.createEl("code", { cls: "tpt-cc-diff-after", text: smp.after });
        }
        return;
      }

      if (item.category === "missing_triage_frontmatter" && prev.patch && Object.keys(prev.patch).length > 0) {
        const box = parent.createDiv({ cls: "tpt-cc-handyman-diff" });
        box.createSpan({ cls: "tpt-cc-handyman-diff-kicker", text: "DRY-RUN YAML PATCH (prose untouched)" });
        const line = box.createDiv({ cls: "tpt-cc-handyman-diff-line" });
        const yamlText = Object.entries(prev.patch)
          .map(([k, v]) => `${k}: ${v}`)
          .join("  ·  ");
        line.createEl("code", { cls: "tpt-cc-diff-after", text: yamlText });
        return;
      }

      if (item.category === "palette_drift" && Array.isArray(prev.driftedSlots) && prev.driftedSlots.length > 0) {
        const box = parent.createDiv({ cls: "tpt-cc-handyman-diff" });
        box.createSpan({
          cls: "tpt-cc-handyman-diff-kicker",
          text: `DRIFTED SLOTS (${prev.driftedSlots.join(", ")})`,
        });
        const ribRow = box.createDiv({ cls: "tpt-cc-handyman-diff-line" });
        ribRow.createSpan({ cls: "tpt-cc-muted", text: "Canonical target: " });
        this.view.makeDotRibbon(ribRow, this.view.plugin.resolveActiveTaxonomy().slots);
        return;
      }

      if (prev.detail) {
        const box = parent.createDiv({ cls: "tpt-cc-handyman-diff is-subtle" });
        box.createSpan({ cls: "tpt-cc-muted", text: prev.detail });
      }
    }

    rerender() {
      const { contentEl } = this;
      if (!contentEl || !this.view) return;
      const prevScroll = contentEl.querySelector(".tpt-cc-handyman-list-full")?.scrollTop || 0;
      contentEl.empty();
      contentEl.addClass("tpt-cc-modal");
      contentEl.addClass("tpt-cc-handyman-modal-body");

      const audit = this.view.handymanAudit;
      if (audit) this.syncDefaultCategoryAndChecks(audit);

      const theme = this.getThemeMode();
      const guide = CommandCenterCore.COMMAND_CENTER_TAB_GUIDES.handyman;
      const showMottos = this.view.plugin.settings.showHandymanMottos !== false;
      const mottoIdx = Number(this.view.plugin.settings.handymanMottoIndex || 0);
      const mottoText = CommandCenterCore.getHandymanMotto(mottoIdx);

      // 0. Top Header Row (Unified Header Grammar)
      const hmUhead = AporiaPipelineGuideUI.renderUnifiedHeader(contentEl, this.app, {
        variant: "modal",
        inModal: true,
        extraClass: "tpt-cc-snapshot-head",
        tone: "triage",
        stageId: "l2",
        bentoSvg: renderHandymanLogoBentoSVG(theme),
        title: guide.title,
        subtitle: "Dry-run vault link repair, YAML backfill, palette drift alignment & non-destructive _Archive/ cleanup",
        rightClass: "tpt-cc-modal-brand-right",
      });
      const hLeft = hmUhead.subrowEl || hmUhead.titleRowEl;
      const hRight = hmUhead.rightEl;
      if (typeof AporiaPipelineGuideUI !== "undefined") {
        if (typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
          AporiaPipelineGuideUI.appendBetaBadge(hRight, this.app, {
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Handyman's Workbench",
            activeTab: "Handyman",
          });
        }
        if (typeof AporiaPipelineGuideUI.appendCaptureCartButton === "function") {
          AporiaPipelineGuideUI.appendCaptureCartButton(hRight, this.app, {
            compact: true,
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Handyman's Workbench",
          });
        }
        if (typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
          AporiaPipelineGuideUI.appendSuiteDoctorButton(hRight, this.app, {
            compact: true,
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Handyman's Workbench",
            activeTab: "Handyman",
            getContext: () => {
              const cat = CommandCenterCore.HANDYMAN_CATEGORIES.find((c) => c.id === this.selectedCategory);
              const items = (this.view?.handymanAudit?.byCategory?.[this.selectedCategory]) || [];
              const firstMsg = items[0]?.message ? ` — e.g. ${items[0].message}` : "";
              return {
                activeIssue: cat ? `${cat.obsidianTitle} (${items.length} item(s))${firstMsg}` : "",
              };
            },
          });
        }
      }
      const hmGuideBtn = hRight.createEl("button", {
        type: "button",
        cls: "aa-guide-icon-btn is-compact tpt-cc-guide-btn",
      });
      hmGuideBtn.setAttribute("aria-label", "Open visual overview & safety notes for Handyman's Workbench");
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
        AporiaPipelineGuideUI.mountGuideQuestionIcon(hmGuideBtn, 13);
      } else {
        hmGuideBtn.textContent = "?";
      }
      setObsTip(hmGuideBtn, "Open visual overview & safety notes for Handyman's Workbench");
      hmGuideBtn.addEventListener("click", () => {
        if (typeof Modal === "function") {
          new TabVisualGuideModal(this.app, { tabId: "handyman", theme, hostDoc: contentEl.ownerDocument }).open();
        }
      });
      appendAporiaAtelierMark(hRight, { label: "Handyman Workbench", iconOnly: true, theme, inModal: true });

      if (audit) {
        hLeft.createSpan({
          cls: audit.repairCount > 0 ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge tpt-cc-badge-ok",
          text: audit.repairCount > 0 ? `⚠️ ${audit.repairCount} repair${audit.repairCount === 1 ? "" : "s"}` : "✓ 0 repairs",
        });
        if (audit.cleanupCount > 0) {
          hLeft.createSpan({
            cls: "tpt-cc-badge",
            text: `🧹 ${audit.cleanupCount} superseded (${audit.reclaimLabel})`,
          });
        }
        if (audit.infoCount > 0) {
          hLeft.createSpan({
            cls: "tpt-cc-badge",
            text: `🛡️ ${audit.infoCount} protected`,
          });
        }
      }

      // 1. Warm Amber Handyman Bento Header Banner
      const banner = contentEl.createDiv({ cls: "tpt-cc-page-banner tpt-cc-handyman-banner" });
      setCssVar(banner, "--tpt-cc-banner-accent", guide.accent || "#f59e0b");

      const svgBox = banner.createDiv({ cls: "tpt-cc-page-banner-graphic" });
      appendSvgNodeSafely(
        svgBox,
        CommandCenterCore.renderTabBentoBannerSVG("handyman", { theme, variant: "banner" })
      );

      const copy = banner.createDiv({ cls: "tpt-cc-page-banner-copy" });
      const topRow = copy.createDiv({ cls: "tpt-cc-title-line" });
      topRow.createSpan({ cls: "tpt-cc-page-banner-kicker", text: guide.kicker });

      if (showMottos) {
        const mottoRow = copy.createDiv({ cls: "tpt-cc-handyman-motto-bar" });
        mottoRow.createSpan({ cls: "tpt-cc-handyman-motto", text: `“${mottoText}”` });
        const nextBtn = mottoRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "↻" });
        setObsTip(nextBtn, "Rotate workshop motto");
        nextBtn.addEventListener("click", async () => {
          this.view.plugin.settings.handymanMottoIndex = (mottoIdx + 1) % CommandCenterCore.HANDYMAN_MOTTOS.length;
          await this.view.plugin.saveSettings();
          this.rerender();
          this.view.render();
        });
        const hideBtn = mottoRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "×" });
        setObsTip(hideBtn, "Hide workshop mottos (re-enable anytime in Settings or footer)");
        hideBtn.addEventListener("click", async () => {
          this.view.plugin.settings.showHandymanMottos = false;
          await this.view.plugin.saveSettings();
          this.rerender();
          this.view.render();
        });
      } else {
        copy.createDiv({ cls: "tpt-cc-page-banner-desc", text: guide.summary });
      }

      const rightActs = banner.createDiv({ cls: "tpt-cc-page-banner-actions tpt-cc-btn-row" });
      const sweepTopBtn = rightActs.createEl("button", {
        type: "button",
        cls: "mod-cta tpt-cc-mini-btn",
        text: this.busy ? "Sweeping…" : "↻ Re-Sweep",
      });
      sweepTopBtn.disabled = this.busy;
      sweepTopBtn.addEventListener("click", () => this.runSweep({ silent: false }));

      // 2. Emerald Safety Guarantee Banner
      const safety = contentEl.createDiv({ cls: "tpt-cc-callout tpt-cc-snapshot-safety" });
      safety.createEl("strong", { text: "Dry-Run Safety Guarantee: " });
      safety.createSpan({
        text: "Every repair previews exact before/after changes before writing. Handyman NEVER deletes parent PDFs, manual highlights, or prose. Archiving superseded duplicates moves files into ",
      });
      safety.createEl("code", { text: "_Archive/" });
      safety.createSpan({ text: " while preserving Obsidian wiki-links." });
      if (audit && audit.scanMeta) {
        const checked = audit.scanMeta.filesCheckedCount || audit.scanMeta.scannedNotesCount || 0;
        const total = audit.scanMeta.totalNotesCount || checked;
        const scopeText = ` · Audited ${checked.toLocaleString()}/${total.toLocaleString()} vault note(s) (${audit.scanMeta.scannedNotesCount} Zotero/triage) & ${audit.scanMeta.scannedAssetsCount} asset(s)${
          audit.scanMeta.truncated ? " (capped)" : ""
        }.`;
        safety.createSpan({ cls: "tpt-cc-muted", text: scopeText });
      }

      // 3. Split Body: Left Category Rail | Right Dry-Run Inspector
      if (this.busy && !audit) {
        const loading = contentEl.createDiv({ cls: "tpt-cc-empty tpt-cc-handyman-loading" });
        loading.createEl("strong", { text: "Sweeping vault notes, frontmatter, Visual Books & suite palettes…" });
      } else if (!audit) {
        const empty = contentEl.createDiv({ cls: "tpt-cc-empty tpt-cc-handyman-loading" });
        empty.createDiv({ text: "Run a workspace sweep to inspect suite health, broken URIs, palette drift, and superseded duplicates." });
        const goBtn = empty.createEl("button", {
          type: "button",
          cls: "mod-cta tpt-cc-btn tpt-cc-mt-12",
          text: "Run Suite Diagnostic Sweep",
        });
        goBtn.addEventListener("click", () => this.runSweep({ silent: false }));
      } else {
        const split = contentEl.createDiv({ cls: "tpt-cc-handyman-split" });
        const rail = split.createDiv({ cls: "tpt-cc-handyman-rail" });
        const cats = CommandCenterCore.HANDYMAN_CATEGORIES || [];
        const cleanCatsCount = cats.filter((c) => (audit.byCategory?.[c.id] || []).length === 0).length;
        if (
          typeof AporiaPipelineGuideUI !== "undefined" &&
          typeof AporiaPipelineGuideUI.renderSemicircularAvionicsGaugeSvg === "function"
        ) {
          const gaugeWrap = rail.createDiv({ cls: "tpt-cc-handyman-gauge-card" });
          const gaugeSvg = AporiaPipelineGuideUI.renderSemicircularAvionicsGaugeSvg({
            value: cleanCatsCount,
            max: Math.max(1, cats.length),
            theme,
            accentHex: audit.repairCount > 0 ? "#f59e0b" : "#10b981",
            displayValue: `${cleanCatsCount}/${cats.length}`,
            subLabel: `CLEAN / ${cats.length}`,
            width: 176,
            height: 102,
          });
          appendSvgNodeSafely(gaugeWrap, gaugeSvg);
        }
        const repairCats = cats.filter((c) => c.tier === "repair");
        const houseCats = cats.filter((c) => c.tier !== "repair");

        const renderRailSection = (heading, catList) => {
          rail.createDiv({ cls: "tpt-cc-chart-tabs-kicker tpt-cc-handyman-rail-kicker", text: heading });
          for (const cat of catList) {
            const list = audit.byCategory?.[cat.id] || [];
            const isSel = this.selectedCategory === cat.id;
            const btn = rail.createEl("button", {
              type: "button",
              cls: `tpt-cc-handyman-cat-btn${isSel ? " is-selected" : ""}${list.length === 0 ? " is-clean" : ""}`,
            });
            const rowTop = btn.createDiv({ cls: "tpt-cc-handyman-cat-top" });
            rowTop.createSpan({ cls: "tpt-cc-handyman-cat-label", text: `${cat.icon} ${cat.obsidianTitle}` });
            const badgeCls =
              list.length === 0
                ? "tpt-cc-badge tpt-cc-badge-ok"
                : cat.tier === "repair"
                ? "tpt-cc-badge tpt-cc-badge-warn"
                : "tpt-cc-badge";
            rowTop.createSpan({ cls: badgeCls, text: list.length === 0 ? "✓" : String(list.length) });
            if (cat.id === "superseded_clutter" && list.length > 0 && audit.reclaimLabel) {
              btn.createDiv({ cls: "tpt-cc-muted tpt-cc-handyman-cat-sub", text: `${audit.reclaimLabel} reclaimable` });
            }
            btn.addEventListener("click", () => {
              this.selectedCategory = cat.id;
              this.searchQuery = "";
              this.rerender();
            });
          }
        };

        renderRailSection("NEEDS REPAIR", repairCats);
        renderRailSection("HOUSEKEEPING & INFO", houseCats);

        // Right Inspector Pane
        const inspector = split.createDiv({ cls: "tpt-cc-handyman-inspector" });
        const activeCat = cats.find((c) => c.id === this.selectedCategory) || cats[0];
        const allItems = audit.byCategory?.[activeCat.id] || [];
        const q = this.searchQuery.trim().toLowerCase();
        const filteredItems = q
          ? allItems.filter(
              (it) =>
                String(it.targetLabel || "").toLowerCase().includes(q) ||
                String(it.message || "").toLowerCase().includes(q) ||
                String(it.path || "").toLowerCase().includes(q)
            )
          : allItems;

        const isSelectableCat =
          activeCat.id === "broken_zotero_uri" ||
          activeCat.id === "missing_triage_frontmatter" ||
          activeCat.id === "superseded_clutter";

        const checkedInCat = filteredItems.filter((it) => this.checkedIds.has(String(it.id)));

        const iHead = inspector.createDiv({ cls: "tpt-cc-handyman-insp-head" });
        const iTitleWrap = iHead.createDiv();
        iTitleWrap.createDiv({
          cls: "tpt-cc-snapshot-diff-title",
          text: `${activeCat.icon} ${activeCat.obsidianTitle} (${allItems.length})`,
        });
        iTitleWrap.createDiv({ cls: "tpt-cc-muted", text: activeCat.desc });

        // Action Bar for Selected Category
        const actBar = inspector.createDiv({ cls: "tpt-cc-handyman-actbar" });
        if (allItems.length > 0) {
          const sInput = actBar.createEl("input", {
            type: "search",
            cls: "tpt-cc-search-input tpt-cc-handyman-search",
            placeholder: `Filter ${allItems.length} item(s)…`,
          });
          sInput.value = this.searchQuery;
          sInput.addEventListener("input", () => {
            this.searchQuery = sInput.value;
            this.rerender();
            const again = contentEl.querySelector(".tpt-cc-handyman-search");
            if (again) {
              again.focus();
              again.setSelectionRange(this.searchQuery.length, this.searchQuery.length);
            }
          });
        }

        const actBtns = actBar.createDiv({ cls: "tpt-cc-btn-row" });
        if (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.openSuiteDoctorOrFallback) {
          const askDocBtn = actBtns.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn",
          });
          if (typeof AporiaPipelineGuideUI.renderDoctorPulseSvg === "function") {
            appendSvgNodeSafely(askDocBtn, AporiaPipelineGuideUI.renderDoctorPulseSvg(13));
          }
          askDocBtn.createSpan({ text: " Ask Organon" });
          setObsTip(askDocBtn, "Open Organon Suite Doctor (F4) pre-loaded with this Handyman diagnostic category or report a GitHub issue");
          askDocBtn.addEventListener("click", () => {
            const topMsg = filteredItems[0]?.message ? ` — ${filteredItems[0].message}` : "";
            AporiaPipelineGuideUI.openSuiteDoctorOrFallback(this.app, {
              sourcePluginId: activeCat.id === "live_sync_health" ? "taxonomy-zotero-sync" : "taxonomy-pdf-triage",
              sourcePluginName: "Handyman's Workbench",
              activeTab: activeCat.obsidianTitle,
              activeIssue: `${activeCat.obsidianTitle} (${allItems.length} item(s))${topMsg}`,
              sourceEl: askDocBtn,
            });
          });
        }
        if (isSelectableCat && filteredItems.length > 0) {
          const allChecked = checkedInCat.length === filteredItems.length;
          const toggleAllBtn = actBtns.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn",
            text: allChecked ? "Clear Checks" : `Select All (${filteredItems.length})`,
          });
          toggleAllBtn.addEventListener("click", () => {
            if (allChecked) {
              for (const it of filteredItems) this.checkedIds.delete(String(it.id));
            } else {
              for (const it of filteredItems) this.checkedIds.add(String(it.id));
            }
            this.rerender();
          });
        }

        if (activeCat.id === "live_sync_health") {
          const hasPending = allItems.some((it) => it.repairAction === "flush_live_sync_queue");
          if (hasPending) {
            const flushBtn = actBtns.createEl("button", {
              type: "button",
              cls: "mod-cta tpt-cc-mini-btn",
              text: "⇄ Flush & Sync Now",
            });
            flushBtn.disabled = this.busy;
            setObsTip(flushBtn, "Run Zotero Desk incremental delta sync and flush queued local edits via the Local Write Bridge");
            flushBtn.addEventListener("click", async () => {
              this.busy = true;
              this.rerender();
              try {
                const res = await this.view.plugin.flushZoteroDeskLiveSyncQueue();
                new Notice(
                  res && res.remaining > 0
                    ? `⇄ Sync finished — ${res.remaining} edit(s) still queued (check Zotero Local API / Write Bridge).`
                    : "⇄ Zotero Desk 2-way sync flushed cleanly."
                );
                this.busy = false;
                await this.runSweep({ silent: true });
              } catch (e) {
                new Notice(`Live sync flush failed: ${e.message}`);
                this.busy = false;
                this.rerender();
              }
            });
          }
          const syncCfgBtn = actBtns.createEl("button", {
            type: "button",
            cls: hasPending ? "tpt-cc-mini-btn" : "mod-cta tpt-cc-mini-btn",
            text: "⚙️ Open Sync Settings",
          });
          setObsTip(syncCfgBtn, "Open branded Zotero 2-Way Sync & Auto-Sync Control modal");
          syncCfgBtn.addEventListener("click", () => {
            this.view.plugin.openZoteroDeskSyncSettings(syncCfgBtn);
          });
        } else if (activeCat.id === "broken_zotero_uri" && allItems.length > 0) {
          const repairableChecked = checkedInCat.filter((it) => it.preview?.autoRepairable !== false);
          const uriBtn = actBtns.createEl("button", {
            type: "button",
            cls: "mod-cta tpt-cc-mini-btn",
            text: `🔧 Repair Checked URIs (${repairableChecked.length})`,
          });
          uriBtn.disabled = this.busy || repairableChecked.length === 0;
          uriBtn.addEventListener("click", async () => {
            this.busy = true;
            this.rerender();
            try {
              const res = await this.view.plugin.repairBrokenZoteroUrisInVault(repairableChecked);
              new Notice(`🔧 Repaired ${res.fixedLinks} URI(s) across ${res.fixedFiles} note(s).`);
              this.busy = false;
              await this.runSweep({ silent: true });
            } catch (e) {
              new Notice(`URI repair failed: ${e.message}`);
              this.busy = false;
              this.rerender();
            }
          });
        } else if (activeCat.id === "missing_triage_frontmatter" && allItems.length > 0) {
          const bfBtn = actBtns.createEl("button", {
            type: "button",
            cls: "mod-cta tpt-cc-mini-btn",
            text: `🔧 Backfill Checked YAML (${checkedInCat.length})`,
          });
          bfBtn.disabled = this.busy || checkedInCat.length === 0;
          bfBtn.addEventListener("click", async () => {
            this.busy = true;
            this.rerender();
            try {
              const res = await this.view.plugin.backfillLegacyTriageFrontmatter(checkedInCat);
              new Notice(`🔧 Backfilled YAML frontmatter on ${res.updatedCount} legacy triaged note(s).`);
              await this.view.refreshDataAndRender({ rescanVault: true });
              this.busy = false;
              await this.runSweep({ silent: true });
            } catch (e) {
              new Notice(`YAML backfill failed: ${e.message}`);
              this.busy = false;
              this.rerender();
            }
          });
        } else if (activeCat.id === "palette_drift" && allItems.length > 0) {
          const palBtn = actBtns.createEl("button", {
            type: "button",
            cls: "mod-cta tpt-cc-mini-btn",
            text: `🔧 Broadcast Canonical Palette (${allItems.length})`,
          });
          palBtn.disabled = this.busy;
          palBtn.addEventListener("click", async () => {
            this.busy = true;
            this.rerender();
            try {
              const n = await this.view.plugin.broadcastPaletteToSuite(this.view.plugin.resolveActiveTaxonomy().slots);
              new Notice(`🔧 Broadcast canonical 9-color palette to ${n} suite plugin(s).`);
              this.busy = false;
              await this.runSweep({ silent: true });
            } catch (e) {
              new Notice(`Palette broadcast failed: ${e.message}`);
              this.busy = false;
              this.rerender();
            }
          });
        } else if (activeCat.id === "superseded_clutter" && allItems.length > 0) {
          const checkedBytes = checkedInCat.reduce((acc, it) => acc + (Number(it.sizeBytes) || 0), 0);
          const checkedSizeStr = CommandCenterCore.formatBytesHuman(checkedBytes);
          const resolveCheckedAssets = () => {
            const byId = new Map((this.view.researchAssets || []).map((a) => [String(a.id), a]));
            const byPath = new Map((this.view.researchAssets || []).map((a) => [String(a.path || ""), a]));
            return checkedInCat
              .map((it) => byId.get(String(it.assetId || "")) || byPath.get(String(it.path || "")))
              .filter(Boolean);
          };

          const archBtn = actBtns.createEl("button", {
            type: "button",
            cls: "mod-cta tpt-cc-mini-btn",
            text: `🗄️ Archive Checked (${checkedInCat.length} · ${checkedSizeStr})`,
          });
          archBtn.disabled = this.busy || checkedInCat.length === 0;
          setObsTip(archBtn, "Moves checked superseded files into _Archive/ using Obsidian fileManager so wiki-links stay intact");
          archBtn.addEventListener("click", async () => {
            const targetAssets = resolveCheckedAssets();
            if (!targetAssets.length) return;
            this.busy = true;
            this.rerender();
            try {
              const res = await this.view.plugin.archiveResearchAssets(targetAssets);
              new Notice(`🗄️ Archived ${res.archivedCount} superseded asset(s) to _Archive/.`);
              await this.view.refreshDataAndRender({ rescanVault: true });
              this.busy = false;
              await this.runSweep({ silent: true });
            } catch (e) {
              new Notice(`Archive failed: ${e.message}`);
              this.busy = false;
              this.rerender();
            }
          });

          const trashBtn = actBtns.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-btn-danger",
            text: `🗑️ Trash Checked (${checkedInCat.length})`,
          });
          trashBtn.disabled = this.busy || checkedInCat.length === 0;
          trashBtn.addEventListener("click", async () => {
            const targetAssets = resolveCheckedAssets();
            if (!targetAssets.length) return;
            this.busy = true;
            this.rerender();
            try {
              const res = await this.view.plugin.trashResearchAssets(targetAssets);
              new Notice(`🗑️ Moved ${res.trashedCount} superseded asset(s) to Trash.`);
              await this.view.refreshDataAndRender({ rescanVault: true });
              this.busy = false;
              await this.runSweep({ silent: true });
            } catch (e) {
              new Notice(`Trash failed: ${e.message}`);
              this.busy = false;
              this.rerender();
            }
          });

          const openAssetsBtn = actBtns.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn",
            text: "Open in Assets →",
          });
          openAssetsBtn.addEventListener("click", () => {
            this.view.assetOnlySuperseded = true;
            this.close();
            this.view.selectTab("assets");
          });
        } else if (activeCat.id === "objective_drift" && allItems.length > 0) {
          const openObjBtn = actBtns.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn",
            text: "Open Drifted Objectives →",
          });
          openObjBtn.addEventListener("click", () => {
            this.view.objFilter = "drifted";
            this.close();
            this.view.selectTab("objectives");
          });
        }

        // Scrollable Item List
        const listWrap = inspector.createDiv({ cls: "tpt-cc-handyman-list-full" });
        if (!allItems.length) {
          const clean = listWrap.createDiv({ cls: "tpt-cc-callout tpt-cc-callout-ok" });
          clean.createEl("strong", { text: "✓ Plumb & Square: " });
          clean.createSpan({ text: `0 items flagged in ${activeCat.obsidianTitle}.` });
        } else if (!filteredItems.length) {
          listWrap.createDiv({ cls: "tpt-cc-muted tpt-cc-transfer-empty", text: "No items match your search filter." });
        } else {
          for (const item of filteredItems.slice(0, 500)) {
            const row = listWrap.createDiv({ cls: "tpt-cc-handyman-row" });
            const topLine = row.createDiv({ cls: "tpt-cc-handyman-row-top" });
            if (isSelectableCat) {
              const cb = topLine.createEl("input", { type: "checkbox" });
              cb.checked = this.checkedIds.has(String(item.id));
              cb.addEventListener("change", () => {
                if (cb.checked) this.checkedIds.add(String(item.id));
                else this.checkedIds.delete(String(item.id));
                this.rerender();
              });
            }
            const labelText = String(item.targetLabel || item.path || item.targetId || "Unnamed item");
            if (item.path) {
              const openLink = topLine.createEl("button", {
                type: "button",
                cls: "tpt-cc-link-btn tpt-cc-handyman-item-title",
                text: labelText,
              });
              setObsTip(openLink, `Open ${item.path}`);
              openLink.addEventListener("click", () =>
                this.view.plugin.openResearchAssetFile({
                  path: item.path,
                  ext: item.path.endsWith(".excalidraw.md") ? ".excalidraw.md" : `.${item.path.split(".").pop()}`,
                  fileName: labelText,
                })
              );
            } else {
              topLine.createSpan({ cls: "tpt-cc-handyman-item-title", text: labelText });
            }
            if (item.sizeLabel) {
              topLine.createSpan({ cls: "tpt-cc-badge", text: item.sizeLabel });
            }
            const detailMsg = String(item.message || "").startsWith(`${labelText}: `)
              ? String(item.message || "").slice(labelText.length + 2)
              : String(item.message || "");
            const suppressDuplicateSub =
              item.category === "superseded_clutter" && item.preview?.detail && String(item.preview.detail).startsWith("Superseded by ");
            if (detailMsg && !suppressDuplicateSub) {
              row.createDiv({ cls: "tpt-cc-muted tpt-cc-handyman-row-msg", text: detailMsg });
            }
            if (!(item.preview?.detail && item.preview.detail === detailMsg)) {
              this.renderDryRunPreview(row, item);
            }
          }
          if (filteredItems.length > 500) {
            listWrap.createDiv({
              cls: "tpt-cc-muted",
              text: `Showing first 500 of ${filteredItems.length} items — use the filter box above to narrow.`,
            });
          }
        }
        if (prevScroll > 0) listWrap.scrollTop = prevScroll;
      }

      // 4. Footer
      const footer = contentEl.createDiv({ cls: "tpt-cc-snapshot-footer" });
      const leftF = footer.createDiv({ cls: "tpt-cc-btn-row" });
      const copyBtn = leftF.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "📋 Copy Diagnostic Report (.md)",
      });
      copyBtn.disabled = !audit;
      copyBtn.addEventListener("click", async () => {
        const md = CommandCenterCore.buildHandymanDiagnosticReportMD(audit, {
          workspaceName: this.app?.vault?.getName?.() || "Obsidian Vault",
          platform: "Obsidian",
        });
        try {
          const ok = await copyCcText(copyBtn, md);
          new Notice(ok ? "📋 Copied Handyman Diagnostic Report (.md) to clipboard." : "Could not write to clipboard.");
        } catch (_) {
          new Notice("Could not write to clipboard.");
        }
      });
      if (!showMottos) {
        const restoreMottoBtn = leftF.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: "Show Mottos",
        });
        restoreMottoBtn.addEventListener("click", async () => {
          this.view.plugin.settings.showHandymanMottos = true;
          await this.view.plugin.saveSettings();
          this.rerender();
          this.view.render();
        });
      }

      const rightF = footer.createDiv({ cls: "tpt-cc-btn-row" });
      const closeBtn = rightF.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "Close",
      });
      closeBtn.addEventListener("click", () => this.close());
    }

    onClose() {
      if (typeof this._hostEscCleanup === "function") this._hostEscCleanup();
      if (this.view && this.view.lastHandymanModal === this) {
        this.view.lastHandymanModal = null;
      }
      this.contentEl.empty();
    }
  }

  class CommandCenterView extends ItemView {
    constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
      this.activeTab = "objectives"; // "objectives" | "packs" | "palettes" | "share" | "cockpit" | "assets" | "analytics" | "notebooklm"
      this.searchQuery = "";
      this.objFilter = "all"; // "all" | "batch" | "constellation" | "archived" | "drifted"
      this.packFilter = "all"; // "all" | "saved" | "builtin" | "vault"
      this.assetSearchQuery = "";
      this.assetCategoryFilter = "all";
      this.assetViewMode = "grouped"; // "grouped" | "flat"
      this.assetOnlySuperseded = false;
      this.assetSortBy = "newest"; // "newest" | "oldest" | "largest" | "name" | "scope" | "published_newest" | "published_oldest"
      this.assetShowPublishedCol = true;
      this.selectedAssetIds = new Set(
        plugin && plugin._sharedCartStagedAssetIds ? [...plugin._sharedCartStagedAssetIds] : []
      );
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function") {
        try {
          const uStore = AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app || plugin?.app);
          if (uStore && Array.isArray(uStore.items)) {
            if (plugin && !plugin._sharedCartStagedAssetIds) plugin._sharedCartStagedAssetIds = new Set();
            if (plugin && (!plugin._sharedCartVirtualAssets || typeof plugin._sharedCartVirtualAssets.set !== "function")) {
              plugin._sharedCartVirtualAssets = new Map();
            }
            for (const uIt of uStore.items) {
              const key = uIt && (uIt.path || uIt.id);
              if (key) {
                this.selectedAssetIds.add(key);
                if (plugin?._sharedCartStagedAssetIds) plugin._sharedCartStagedAssetIds.add(key);
                if (!uIt.path && uIt.id && plugin?._sharedCartVirtualAssets) {
                  plugin._sharedCartVirtualAssets.set(uIt.id, Object.assign({}, uIt));
                }
              }
            }
          }
        } catch (_) {}
      }
      this.expandedStudyRuns = new Set();
      this.shareCart = CommandCenterCore.createDefaultShareKitCart({
        stagedAssetIds: [...this.selectedAssetIds],
      });
      this.assetsCartOpen = true;
      this.assetsCartLayoutMode = "split"; // "split" | "stack"
      this.assetsCartSplitPct = 68;
      this.assetsCartStackPct = 56;
      const initDoc = (this.contentEl && this.contentEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
      this.analyticsTheme =
        initDoc && initDoc.body?.classList?.contains("theme-light")
          ? "light"
          : "dark";
      this.activeAnalyticsChartId = CommandCenterCore.normalizeAnalyticsChartId(
        plugin?.settings?.activeAnalyticsChartId || "coding_balance"
      );
      this.analyticsVelocityBucket = String(plugin?.settings?.analyticsVelocityBucket || "auto");
      this.nlmScopeKey = "all";
      this.nlmScopeCache = null;
      this.nlmPacketMode = "delta"; // "delta" | "full"
      this.nlmPacketDepth = (plugin && plugin.settings && plugin.settings.notebooklmDefaultDepth) || "highlights"; // "highlights" | "fulltext"
      this.nlmShowNewLedgerBar = false;
      this.nlmCompiledPreview = "";
      this.nlmActiveTemplateId = "audio_debate";
      this.nlmSynthesisTitle = "";
      this.nlmSynthesisRaw = "";
      this.nlmLastSavedSynthesis = null; // { file, resolved }
      this.handymanOpen = true;
      this.handymanBusy = false;
      this.handymanAudit = null;
      this.handymanShowInspector = false;
      this.researchAssets = [];
      this.triageAnalytics = null;
      this.editingObjectiveId = null;
      this.editingDraft = null;
      this.editingIsNew = false;
      this.objSplitPct = 50; // Draggable split percentage for Objectives Matrix vs Studio
      this.objStackTopPx = 260; // Draggable top height (px) in stacked Objectives layout
      this.objLayoutMode = "stack"; // "stack" | "split"
      this.objTableCollapsed = false;
      this.popoutStudioModal = null;
      this.showNewPaletteBar = false;
      this.deletedPaletteUndo = null; // { palette, deletedAt }
      this.draggingSlotNum = "";
      this.editingSlotTarget = null; // { num, field }
      this.showRubricPreview = false;
      this.studioMode = "distill"; // "distill" | "scaffold" | "critique" | "neoteric"
      this.studioTier = ""; // "" -> inherit defaultHighCognitionTier; "bulk" | "frontier"
      this.studioBusy = false;
      this.studioDistillPreview = null;
      this.studioScaffoldState = null;
      this.studioEditingBlankKey = "";
      this.studioCritiqueResult = null;
      this.studioAppliedCritiqueIds = new Set();
      this.studioNeotericResult = null;
      this.studioForkedNeotericIds = new Set();
      this.showSavePackBar = false;
      this.showSavePaletteBar = false;
      this.shareTargetKey = "workspace"; // "workspace" | "pack:<id>" | "obj:<id>"
      this.shareFormat = "zip"; // "zip" | "md" | "qdc" | "html"
      this.shareSubTab = "builder"; // "builder" | "diff" | "methods"
      this.shareBuilderLayoutMode = "split"; // "split" | "stack"
      this.shareBuilderSplitPct = 50;
      this.shareBuilderStackTopPx = 340;
      this.shareAvailableCategory = "all";
      this.shareAvailableGroupMode = "grouped"; // "grouped" | "flat"
      this.shareZipTreeOpen = true;
      this.shareAssetSearch = "";
      this.lastExportedShareKitPath = "";
      this.diffResult = null;
      this.diffSelectedKeys = new Set();
      this.diffRawInput = "";
      this.zoteroPing = { status: "idle", label: "Checking Zotero Desktop…", itemCount: 0 };
      this.corpusSaturation = [];
      this.corpusStats = { paperCount: 0, passageCount: 0, tier1Count: 0 };
      this.corpusScanMeta = { truncated: false, totalMatchedCandidates: 0, maxPapers: 2000 };
      this.vaultPacks = [];
      this._unsubscribeChange = null;
      this._unsubscribeRegistry = null;
      this._pendingScrollReset = false;
    }

    getViewType() {
      return VIEW_TYPE_COMMAND_CENTER;
    }

    getDisplayText() {
      return "Aporia Atelier Command Center";
    }

    getIcon() {
      return "sliders-horizontal";
    }

    async onOpen() {
      this._closed = false;
      if (typeof Scope === "function" && this.app && this.app.scope) {
        this.scope = new Scope(this.app.scope);
        this.scope.register([], "Escape", () => {
          const doc = (this.contentEl && this.contentEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
          if (doc && typeof doc.querySelector === "function") {
            const openStatusMenu = doc.querySelector(".tpt-study-status-menu");
            if (openStatusMenu && openStatusMenu.parentNode) {
              openStatusMenu.parentNode.removeChild(openStatusMenu);
              return false;
            }
            if (
              doc.querySelector(
                ".modal-container, .menu, .aa-cart-drawer-backdrop, .aa-cart-lightbox-backdrop, .aa-chart-lightbox-backdrop"
              )
            ) {
              return;
            }
          }
          return false;
        });
      }
      this._unsubscribeChange = this.plugin.onCommandCenterChange(() => {
        this.refreshDataAndRender({ rescanVault: false });
      });
      const reg = this.plugin.getSuiteRegistry();
      if (reg && typeof reg.subscribe === "function") {
        this._unsubscribeRegistry = reg.subscribe(() => this.render());
      }
      if (this.app && this.app.workspace && typeof this.app.workspace.on === "function") {
        this.registerEvent(this.app.workspace.on("css-change", () => this.render()));
      }
      this._onGlobalCartChanged = () => {
        if (this._closed || (this.plugin && this.plugin._syncingUniversalShareCart)) return;
        if (this._cartSyncTimer) clearTimeout(this._cartSyncTimer);
        this._cartSyncTimer = setTimeout(() => {
          this._cartSyncTimer = null;
          if (!this._closed) void this.refreshDataAndRender({ rescanVault: true });
        }, 40);
      };
      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("aa-capture-cart-changed", this._onGlobalCartChanged);
      }
      if (this.app && this.app.vault && typeof this.app.vault.on === "function") {
        this.registerEvent(
          this.app.vault.on("delete", (file) => {
            const p = file && file.path ? String(file.path).replace(/\\/g, "/") : "";
            if (!p) return;
            const hadStaged = this.selectedAssetIds.has(p);
            const hadAsset = Array.isArray(this.researchAssets) && this.researchAssets.some((a) => a && (a.id === p || a.path === p));
            if (hadStaged || hadAsset) {
              this.researchAssets = (this.researchAssets || []).filter((a) => a && a.id !== p && a.path !== p);
              this.unstageAssets([p], { skipRender: true });
              this.recomputeTriageAnalytics();
              this.render();
            }
          })
        );
        this.registerEvent(
          this.app.vault.on("rename", (file, oldPath) => {
            const prev = String(oldPath || "").replace(/\\/g, "/");
            const next = file && file.path ? String(file.path).replace(/\\/g, "/") : "";
            if (!prev) return;
            if (this.selectedAssetIds.has(prev)) {
              this.unstageAssets([prev], { skipRender: true });
              if (next && !(typeof CommandCenterCore.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(next))) {
                this.stageAssets([next], { skipRender: true });
              }
              this.refreshDataAndRender({ rescanVault: true });
            }
          })
        );
      }
      await this.refreshDataAndRender({ rescanVault: true, pingZotero: true });
    }

    openStudyChronicleGuideModal(initialTab = "overview", sourceEl = null) {
      const hostDoc = (sourceEl && sourceEl.ownerDocument) || (this.contentEl && this.contentEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
      if (typeof Modal === "function") {
        new StudyChronicleGuideModal(this.app, { initialTab: initialTab || "overview", theme: this.getUiThemeMode(), hostDoc }).open();
      }
    }

    getRecordedChronicleLevelCodes() {
      try {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
          const rt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app || this.plugin?.app);
          const chron = rt.getDisplayedChronicle();
          if (chron && chron.levels) {
            return Object.keys(chron.levels).filter((k) => chron.levels[k] && chron.levels[k].hasRun);
          }
        }
      } catch (_) {}
      return null;
    }

    cleanupActiveDrags() {
      if (!this._activeDragCleanups) return;
      for (const fn of [...this._activeDragCleanups]) {
        try { fn(); } catch (_) {}
      }
      this._activeDragCleanups.clear();
    }

    bindSplitResizerDrag(resizer, { onStart, onMove }) {
      if (!resizer || typeof resizer.addEventListener !== "function") return;
      if (!this._activeDragCleanups) this._activeDragCleanups = new Set();
      resizer.addEventListener("pointerdown", (ev) => {
        if (ev.button != null && ev.button !== 0 && ev.pointerType === "mouse") return;
        ev.preventDefault();
        const state = typeof onStart === "function" ? onStart(ev) : {};
        if (state === false) return;
        const pid = ev.pointerId;
        try {
          if (pid != null && typeof resizer.setPointerCapture === "function") {
            resizer.setPointerCapture(pid);
          }
        } catch (_) {}
        resizer.addClass("is-dragging");
        const doc = resizer.ownerDocument || (typeof document !== "undefined" ? document : null);
        const win = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);
        const handleMove = (mEv) => {
          if (pid != null && mEv.pointerId != null && mEv.pointerId !== pid) return;
          if (typeof onMove === "function") onMove(mEv, state);
        };
        const teardown = () => {
          resizer.removeClass("is-dragging");
          try {
            if (pid != null && typeof resizer.releasePointerCapture === "function") {
              resizer.releasePointerCapture(pid);
            }
          } catch (_) {}
          if (doc) {
            doc.removeEventListener("pointermove", handleMove);
            doc.removeEventListener("pointerup", teardown);
            doc.removeEventListener("pointercancel", teardown);
          }
          if (win) {
            win.removeEventListener("blur", teardown);
          }
          if (this._activeDragCleanups) this._activeDragCleanups.delete(teardown);
        };
        this._activeDragCleanups.add(teardown);
        if (doc) {
          doc.addEventListener("pointermove", handleMove);
          doc.addEventListener("pointerup", teardown);
          doc.addEventListener("pointercancel", teardown);
        }
        if (win) {
          win.addEventListener("blur", teardown);
        }
      });
    }

    async onClose() {
      this._closed = true;
      if (this._cartSyncTimer) {
        clearTimeout(this._cartSyncTimer);
        this._cartSyncTimer = null;
      }
      if (this._onGlobalCartChanged && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        try { window.removeEventListener("aa-capture-cart-changed", this._onGlobalCartChanged); } catch (_) {}
        this._onGlobalCartChanged = null;
      }
      this.cleanupActiveDrags();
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

    selectTab(tabId, opts = null) {
      let normTab = String(tabId || "").trim();
      if (normTab === "package-builder" || normTab === "share-kit" || normTab === "share-studio") {
        normTab = "share";
        this.shareSubTab = "builder";
      }
      if (opts && typeof opts === "object") {
        if (typeof opts.folderPath === "string") {
          this.contextFolderPath = opts.folderPath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
        }
        if (typeof opts.filterQuery === "string") {
          this.searchQuery = opts.filterQuery;
        }
        if (typeof opts.notebooklmScopeKey === "string" && opts.notebooklmScopeKey.trim()) {
          this.nlmScopeKey = opts.notebooklmScopeKey.trim();
          this.nlmScopeCache = null;
        }
        if (typeof opts.recipeId === "string" && opts.recipeId.trim()) {
          this.shareCart = CommandCenterCore.applyShareKitRecipe(this.shareCart, opts.recipeId.trim());
          if (this.shareCart && this.shareCart.unknownRecipeId && typeof Notice === "function") {
            new Notice(
              `Unknown Share Kit recipe "${this.shareCart.unknownRecipeId}" — valid profiles: advisor_update, co_coder_irr, peer_review_supplement, custom_bundle.`,
              6000
            );
          }
          this.shareFormat = "zip";
          this.shareSubTab = "builder";
        }
      }
      if (["objectives", "chronicle", "packs", "palettes", "share", "cockpit", "assets", "analytics", "notebooklm"].includes(normTab)) {
        if (normTab === "share") {
          if (this.activeTab && this.activeTab !== "share") this._lastDomainTab = this.activeTab;
        } else {
          this._lastDomainTab = normTab;
        }
        this.activeTab = normTab;
        this._pendingScrollReset = true;
        this.render();
      }
    }

    syncCartStagedFromSelection() {
      this.shareCart = Object.assign({}, this.shareCart, {
        stagedAssetIds: [...this.selectedAssetIds],
      });
    }

    stageAssets(ids, { skipRender = false, skipUniversalSync = false } = {}) {
      const rawInputs = Array.isArray(ids) ? ids : [ids];
      const forwardList = [];
      const list = rawInputs
        .map((x) => {
          if (!x) return "";
          if (typeof x === "object") {
            const p = String(x.path || x.filePath || "").trim();
            if (p) {
              forwardList.push(p);
              return p;
            }
            const vText = typeof x.content === "string" ? x.content : (typeof x.virtualTextContent === "string" ? x.virtualTextContent : null);
            const rawId = String(x.id || "").trim();
            if (vText !== null) {
              const safeExt = String(x.ext || ".md").startsWith(".") ? String(x.ext || ".md") : `.${x.ext}`;
              const safeFn = String(x.fileName || x.filename || `${x.title || rawId || "deliverable"}${safeExt}`).trim();
              const vId = rawId || `virtual_${safeFn.replace(/[^A-Za-z0-9._-]+/g, "_")}`;
              if (this.plugin) {
                if (!(this.plugin._sharedCartVirtualAssets instanceof Map)) this.plugin._sharedCartVirtualAssets = new Map();
                this.plugin._sharedCartVirtualAssets.set(vId, Object.assign({}, x, {
                  id: vId,
                  fileName: safeFn,
                  ext: safeExt,
                  content: vText,
                }));
              }
              if (Array.isArray(this.researchAssets) && !this.researchAssets.some((a) => a && a.id === vId)) {
                const classified = CommandCenterCore.classifyResearchAsset({
                  id: vId,
                  path: "",
                  itemKind: "virtual",
                  fileName: safeFn,
                  title: String(x.title || safeFn),
                  ext: safeExt,
                  sizeBytes: Number(x.sizeBytes) || vText.length,
                  mtime: Date.now(),
                  dateISO: new Date().toISOString().slice(0, 10),
                  tags: Array.isArray(x.tags) ? [...x.tags] : ["#aporia-staged"],
                });
                classified.isSuiteAsset = true;
                classified.itemKind = "virtual";
                classified.virtualTextContent = vText;
                this.researchAssets = [...this.researchAssets, classified];
              }
              forwardList.push(Object.assign({}, x, { id: vId, fileName: safeFn, ext: safeExt, content: vText }));
              return vId;
            }
            if (rawId) {
              forwardList.push(rawId);
              return rawId;
            }
            return "";
          }
          const s = String(x || "").trim();
          if (s) forwardList.push(s);
          return s;
        })
        .filter((x) => Boolean(x) && x !== "[object Object]" && !(typeof CommandCenterCore.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(x)));
      if (this.plugin && !this.plugin._sharedCartStagedAssetIds) this.plugin._sharedCartStagedAssetIds = new Set();
      for (const id of list) {
        this.selectedAssetIds.add(id);
        if (this.plugin?._sharedCartStagedAssetIds) this.plugin._sharedCartStagedAssetIds.add(id);
      }
      this.shareCart = CommandCenterCore.stageAssetsInCart(this.shareCart, list);
      if (
        !skipUniversalSync &&
        forwardList.length > 0 &&
        !(this.plugin && this.plugin._syncingUniversalShareCart) &&
        typeof AporiaPipelineGuideUI !== "undefined" &&
        typeof AporiaPipelineGuideUI.stageUniversalShareKitAssets === "function"
      ) {
        void AporiaPipelineGuideUI.stageUniversalShareKitAssets(this.app || this.plugin?.app, forwardList, {
          _fromTriageSync: true,
          silent: true,
        });
      }
      if (!skipRender) this.render();
    }

    unstageAssets(ids, { skipRender = false, skipUniversalSync = false } = {}) {
      const list = (Array.isArray(ids) ? ids : [ids]).map((x) => String(x || "").trim()).filter(Boolean);
      for (const id of list) {
        this.selectedAssetIds.delete(id);
        if (this.plugin?._sharedCartStagedAssetIds) this.plugin._sharedCartStagedAssetIds.delete(id);
        if (this.plugin?._sharedCartVirtualAssets instanceof Map) this.plugin._sharedCartVirtualAssets.delete(id);
      }
      this.shareCart = CommandCenterCore.unstageAssetsFromCart(this.shareCart, list);
      if (
        !skipUniversalSync &&
        list.length > 0 &&
        !(this.plugin && this.plugin._syncingUniversalShareCart) &&
        typeof AporiaPipelineGuideUI !== "undefined" &&
        typeof AporiaPipelineGuideUI.unstageUniversalShareKitAssets === "function"
      ) {
        AporiaPipelineGuideUI.unstageUniversalShareKitAssets(this.app || this.plugin?.app, list, {
          _fromTriageSync: true,
        });
      }
      if (!skipRender) this.render();
    }

    clearStagedAssets({ skipRender = false, skipUniversalSync = false } = {}) {
      this.selectedAssetIds.clear();
      if (this.plugin?._sharedCartStagedAssetIds) this.plugin._sharedCartStagedAssetIds.clear();
      if (this.plugin?._sharedCartVirtualAssets instanceof Map) this.plugin._sharedCartVirtualAssets.clear();
      this.shareCart = Object.assign({}, this.shareCart, { stagedAssetIds: [] });
      if (
        !skipUniversalSync &&
        !(this.plugin && this.plugin._syncingUniversalShareCart) &&
        typeof AporiaPipelineGuideUI !== "undefined" &&
        typeof AporiaPipelineGuideUI.clearUniversalShareKitCart === "function"
      ) {
        AporiaPipelineGuideUI.clearUniversalShareKitCart(this.app || this.plugin?.app, {
          _fromTriageSync: true,
        });
      }
      if (!skipRender) this.render();
    }

    getPackSummary() {
      const builtin =
        typeof TriageCore.getBuiltinDisciplinePacks === "function"
          ? TriageCore.getBuiltinDisciplinePacks()
          : TriageCore.BUILTIN_DISCIPLINE_PACKS || [];
      return CommandCenterCore.summarizeAvailableStudyPacks({
        savedPacks: this.plugin.settings.savedPacks || [],
        vaultPacks: this.vaultPacks || [],
        builtinPacks: builtin,
        activeStudyPackId: this.plugin.settings.activeStudyPackId || "",
      });
    }

    getResolvedShareExtraPacks() {
      const ing = this.shareCart.ingredients;
      if (!ing.includeSavedPacks) return [];
      const sum = this.getPackSummary();
      if (this.shareCart.packScope === "user") return sum.userPacks;
      if (this.shareCart.packScope === "active") return sum.activePack ? [sum.activePack] : [];
      return sum.allPacks;
    }

    buildAnalyticsFilesForShare(stats, scopeLabel, dateISO) {
      const ing = this.shareCart.ingredients;
      const out = [];
      const tax = this.plugin.resolveActiveTaxonomy();
      const liveConstellation = this.plugin.getLiveConstellationContext?.() || null;
      const liveIrr = this.team && this.team.irr ? this.team.irr : null;
      if (ing.includeExecutivePoster) {
        try {
          const posterOpts = {
            taxonomy: tax,
            theme: this.analyticsTheme,
            scopeName: scopeLabel,
            dateISO,
            bucket: this.analyticsVelocityBucket,
            irrResult: liveIrr,
            constellation: liveConstellation,
          };
          const pdfRes = CommandCenterCore.renderAnalyticsChartPDF("executive_one_pager", stats, posterOpts);
          if (pdfRes && pdfRes.bytes) {
            out.push({
              fileName: `Executive_Poster_${dateISO}.pdf`,
              bytes: pdfRes.bytes,
              posterSpec: { chartId: "executive_one_pager", stats, opts: posterOpts },
            });
          }
        } catch (_) {}
      }
      if (ing.includeOledBrief) {
        try {
          const html = CommandCenterCore.renderAnalyticsBriefHTML(stats, {
            activeChartId: this.activeAnalyticsChartId,
            taxonomy: tax,
            title: "OLED Research Progress Brief",
            scopeName: scopeLabel,
            dateISO,
            irrResult: liveIrr,
            constellation: liveConstellation,
          });
          if (html) {
            out.push({ fileName: `OLED_Progress_Brief_${dateISO}.html`, textContent: html });
          }
        } catch (_) {}
      }
      if (ing.includePrismaFunnel) {
        try {
          const svgRes = CommandCenterCore.renderAnalyticsChartSVG("prisma_funnel", stats, {
            taxonomy: tax,
            theme: this.analyticsTheme,
            scopeName: scopeLabel,
            dateISO,
          });
          if (svgRes && svgRes.svg) {
            out.push({ fileName: `PRISMA_Funnel_${dateISO}.svg`, textContent: svgRes.svg });
          }
        } catch (_) {}
      }
      return out;
    }

    buildChronicleFilesForShare(dateISO) {
      const ing = this.shareCart.ingredients;
      const sliceLevels = Array.isArray(this.shareCart.chronicleSliceLevels)
        ? this.shareCart.chronicleSliceLevels
        : [];
      if (!ing.includeStudyChronicle && !ing.includeChronicleSlices && sliceLevels.length === 0) {
        return [];
      }
      const pipeCore =
        (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
        (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.pipeCore);
      if (
        !pipeCore ||
        typeof AporiaPipelineGuideUI === "undefined" ||
        typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime !== "function"
      ) {
        return [];
      }
      const appRef = this.app || (this.plugin && this.plugin.app) || null;
      const rt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(appRef);
      const chron = rt.getDisplayedChronicle();
      if (!chron) return [];
      const traffic = rt.getTrafficLights(chron);
      const theme = this.getUiThemeMode();
      const safeStudy = pipeCore.sanitizeChronicleStudyName(chron.studyName);
      const out = [];

      if (ing.includeStudyChronicle) {
        try {
          out.push({
            fileName: `${safeStudy} - Study Chronicle.md`,
            textContent: pipeCore.formatOverallStudyChronicleMD(chron),
          });
        } catch (_) {}
        try {
          const svg = pipeCore.renderChronicleExecutiveFunnelSVG(chron, traffic, theme);
          if (svg) {
            out.push({
              fileName: `${safeStudy}_Executive_Funnel_${dateISO}.svg`,
              textContent: svg,
            });
          }
        } catch (_) {}
        try {
          const appMd = pipeCore.buildChronicleMethodsAppendixMD(chron, traffic);
          if (appMd) {
            out.push({
              fileName: `${safeStudy}_Methods_Appendix_${dateISO}.md`,
              textContent: appMd,
            });
          }
        } catch (_) {}
      }

      const targetSpecs = [];
      const seenCodes = new Set();
      const pushSpec = (sp) => {
        if (!sp || seenCodes.has(sp.code)) return;
        seenCodes.add(sp.code);
        targetSpecs.push(sp);
      };
      if (ing.includeChronicleSlices) {
        const recorded = pipeCore.CHRONICLE_LEVEL_SPECS.filter(
          (sp) => chron.levels && chron.levels[sp.code] && chron.levels[sp.code].hasRun
        );
        for (const sp of recorded) pushSpec(sp);
        for (const lvl of sliceLevels) {
          const sp = pipeCore.CHRONICLE_LEVEL_SPECS.find((s) => s.code === lvl);
          if (sp) pushSpec(sp);
        }
        if (targetSpecs.length === 0) {
          pushSpec(pipeCore.CHRONICLE_LEVEL_SPECS[0]);
        }
      } else if (sliceLevels.length > 0) {
        for (const lvl of sliceLevels) {
          const sp = pipeCore.CHRONICLE_LEVEL_SPECS.find((s) => s.code === lvl);
          if (sp) pushSpec(sp);
        }
      }

      for (const sp of targetSpecs) {
        try {
          const lv = (chron.levels && chron.levels[sp.code]) || { levelCode: sp.code, hasRun: false };
          out.push({
            fileName: `${safeStudy} ${sp.fileToken}.md`,
            subFolder: "Stage_Slices",
            textContent: pipeCore.formatSingleLevelChronicleMD(chron, lv),
          });
        } catch (_) {}
      }
      return out;
    }

    getLiveQualitativeCodebookForShare() {
      try {
        const reg = this.plugin && typeof this.plugin.getSuiteRegistry === "function" ? this.plugin.getSuiteRegistry() : null;
        const qual = reg && typeof reg.getPlugin === "function" ? reg.getPlugin("qualitative-studio") : null;
        if (qual && typeof qual.getQualitativeCodebookPayload === "function") {
          const payload = qual.getQualitativeCodebookPayload();
          if (payload && payload.codeCount > 0 && payload.qdcXml) return payload;
        }
      } catch (err) {
        if (err && err.isIrbShieldBlock) throw err;
      }
      return null;
    }

    buildActiveShareExportPayload(sharePack, allAssets) {
      const ing = this.shareCart.ingredients;
      const qualCb = ing.includeQdc ? this.getLiveQualitativeCodebookForShare() : null;
      const dateISO = new Date().toISOString().slice(0, 10);
      const scopeLabel = this.app?.vault?.getName?.() || "Workspace Corpus";
      const stats =
        this.triageAnalytics ||
        CommandCenterCore.computeCorpusTriageStats({
          corpusItems: this.plugin._lastCorpusSaturationItems || [],
          assets: allAssets,
          objectives: this.plugin.settings.researchProfiles || [],
          saturation: this.corpusSaturation || [],
          taxonomy: this.plugin.resolveActiveTaxonomy(),
        });
      const extraPacks = this.getResolvedShareExtraPacks();
      const notebookLMPrompts = ing.includeNlmPrompts
        ? this.buildAllLiveNotebookLMPrompts().prompts
        : [];
      const selectedAssets = ing.includeAssets
        ? (allAssets || []).filter((a) => {
            if (!a || !this.selectedAssetIds.has(a.id)) return false;
            if (typeof CommandCenterCore.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(a.path || a.fileName)) return false;
            if (a.path && this.app?.vault?.getAbstractFileByPath && !this.app.vault.getAbstractFileByPath(a.path)) return false;
            return true;
          })
        : [];
      const methodsMarkdown = ing.includeMethodsBoilerplate
        ? CommandCenterCore.buildMethodsTransparencyMD(sharePack, {
            saturation: this.corpusSaturation,
            corpusStats: this.corpusStats,
            dateISO,
          })
        : "";
      const analyticsFiles = this.buildAnalyticsFilesForShare(stats, scopeLabel, dateISO);
      const chronicleFiles = this.buildChronicleFilesForShare(dateISO);
      const previewTree = CommandCenterCore.buildShareKitZipPreviewTree(sharePack, {
        dateISO,
        includeObjectives: ing.includeObjectives,
        includeQdc: ing.includeQdc,
        includeHtml: ing.includeHtml,
        includeJson: ing.includeJson,
        includeMethodsBoilerplate: ing.includeMethodsBoilerplate,
        extraPacks,
        notebookLMPrompts,
        includeNlmPrompts: ing.includeNlmPrompts,
        selectedAssets,
        analyticsFiles,
        includeExecutivePoster: ing.includeExecutivePoster,
        includeOledBrief: ing.includeOledBrief,
        includePrismaFunnel: ing.includePrismaFunnel,
        includeStudyChronicle: ing.includeStudyChronicle,
        includeChronicleSlices: ing.includeChronicleSlices,
        chronicleSliceLevels: this.shareCart.chronicleSliceLevels || [],
        chronicleFiles,
        qualitativeCodebook: qualCb,
      });
      return {
        format: this.shareFormat,
        includeQdc: ing.includeQdc,
        includeHtml: ing.includeHtml,
        includeJson: ing.includeJson,
        includeObjectives: ing.includeObjectives,
        includeMethodsBoilerplate: ing.includeMethodsBoilerplate,
        methodsMarkdown,
        extraPacks,
        notebookLMPrompts,
        selectedAssets,
        analyticsFiles,
        chronicleFiles,
        qualitativeCodebook: qualCb,
        structuredLayout: true,
        expectedFileCount: previewTree.totalFiles,
      };
    }

    async exportAndDraftShareKitEmail(sharePack, opts) {
      const saved = await this.plugin.saveColleagueShareKitToVault(sharePack, opts);
      this.lastExportedShareKitPath = saved?.path || "";
      const revealed = this.plugin.revealVaultFileInExplorer(this.lastExportedShareKitPath);
      const fileName = saved?.name || this.lastExportedShareKitPath.split("/").pop() || "Colleague_Share_Kit.zip";
      const counts = saved?._bundleMeta?.includedCounts || {};
      const manifestLines = [
        `- 9-slot color taxonomy & ${sharePack.objectives.length} Research Objective(s) (/01_Codebook/ + /02_Objectives/)`,
      ];
      if (opts.includeQdc) manifestLines.push(`- REFI-QDA 1.0 Codebook (/01_Codebook/Codebook_CAQDAS.qdc)`);
      if (counts.methodsBoilerplate) manifestLines.push(`- Methods Transparency Protocol (/01_Codebook/Methods_Coding_Protocol.md)`);
      if (counts.studyPacks) manifestLines.push(`- ${counts.studyPacks} Study Pack(s) (/02_Objectives/Study_Packs/)`);
      if (counts.notebookLMPrompts) manifestLines.push(`- ${counts.notebookLMPrompts} NotebookLM grounded prompt(s) (/03_Prompts/)`);
      if (counts.researchAssets) manifestLines.push(`- ${counts.researchAssets} research asset(s) & triaged study file(s) (/04_Triaged_Studies/)`);
      if (counts.analyticsFiles) manifestLines.push(`- ${counts.analyticsFiles} analytics poster / brief file(s) (/05_Analytics/)`);
      if (counts.chronicleFiles) manifestLines.push(`- ${counts.chronicleFiles} Study Chronicle L0–L5 file(s) (/06_Study_Chronicle/)`);

      const subject = encodeURIComponent(`Research Share Kit: ${sharePack.name} (v${sharePack.version})`);
      const bodyText = [
        `Hi,`,
        ``,
        `I am sharing our Research Share Kit "${sharePack.name}" (v${sharePack.version}):`,
        ...manifestLines,
        ``,
        `Attachment: ${fileName}`,
        `To view without installing anything, open Methodology_Handout.html or OLED_Progress_Brief.html. To import into Obsidian or Zotero, load the .zip or Methodology_Pack.md in Aporia Atelier Command Center.`,
      ].join("\n");
      const uri = `mailto:?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
      if (typeof window !== "undefined" && typeof window.open === "function") {
        window.open(uri);
      }
      new Notice(
        revealed
          ? `✉️ Opened email draft & revealed ${fileName} in your file manager (drag-drop it to attach — email links cannot auto-attach files for security).`
          : `✉️ Opened email draft. Attach ${this.lastExportedShareKitPath} from your vault folder (email links cannot auto-attach files for security).`,
        8000
      );
      this.render();
    }

    recomputeTriageAnalytics() {
      try {
        this.triageAnalytics = CommandCenterCore.computeCorpusTriageStats({
          corpusItems: this.plugin._lastCorpusSaturationItems || [],
          assets: this.researchAssets || [],
          objectives: this.plugin.settings.researchProfiles || [],
          saturation: this.corpusSaturation || [],
          taxonomy: this.plugin.resolveActiveTaxonomy(),
        });
      } catch (_) {
        this.triageAnalytics = null;
      }
    }

    async refreshDataAndRender({ rescanVault = true, pingZotero = false } = {}) {
      if (rescanVault) {
        try {
          const scan = await this.plugin.scanVaultCorpusForSaturation();
          this.corpusSaturation = scan.saturation || [];
          this.corpusStats = scan.corpusStats || { paperCount: 0, passageCount: 0, tier1Count: 0 };
          this.corpusScanMeta = {
            truncated: Boolean(scan.truncated),
            totalMatchedCandidates: Number(scan.totalMatchedCandidates || (scan.items || []).length),
            maxPapers: Number(scan.maxPapers || 0),
          };
          this.nlmScopeCache = null;
        } catch (_) {
          this.corpusSaturation = [];
        }
        try {
          this.vaultPacks = await this.plugin.discoverVaultMethodologyPacks();
        } catch (_) {
          this.vaultPacks = [];
        }
        try {
          if (this.plugin?._sharedCartStagedAssetIds instanceof Set) {
            for (const sid of this.plugin._sharedCartStagedAssetIds) {
              if (sid) this.selectedAssetIds.add(String(sid));
            }
          }
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function") {
            const uStore = AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app || this.plugin?.app);
            if (uStore && Array.isArray(uStore.items)) {
              if (this.plugin && !this.plugin._sharedCartStagedAssetIds) this.plugin._sharedCartStagedAssetIds = new Set();
              if (this.plugin && (!this.plugin._sharedCartVirtualAssets || typeof this.plugin._sharedCartVirtualAssets.set !== "function")) {
                this.plugin._sharedCartVirtualAssets = new Map();
              }
              for (const uIt of uStore.items) {
                const key = uIt && (uIt.path || uIt.id);
                if (key) {
                  this.selectedAssetIds.add(String(key));
                  this.plugin?._sharedCartStagedAssetIds?.add(String(key));
                  if (!uIt.path && uIt.id) {
                    this.plugin?._sharedCartVirtualAssets?.set(uIt.id, Object.assign({}, uIt));
                  }
                }
              }
            }
          }
          this.researchAssets = await this.plugin.scanVaultResearchAssets();
          const validIds = new Set(this.researchAssets.map((a) => a.id));
          for (const id of [...this.selectedAssetIds]) {
            if (!validIds.has(id)) this.selectedAssetIds.delete(id);
          }
          this.syncCartStagedFromSelection();
        } catch (_) {
          this.researchAssets = [];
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
      this.recomputeTriageAnalytics();
      this.render();
      if (pingZotero) {
        this.runZoteroPing();
      }
    }

    getZoteroPort() {
      return this.plugin && typeof this.plugin.getZoteroLocalPort === "function"
        ? this.plugin.getZoteroLocalPort()
        : 23119;
    }

    async runZoteroPing() {
      const zPort = this.getZoteroPort();
      this.zoteroPing = { status: "checking", label: `Pinging localhost:${zPort}…`, itemCount: 0 };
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
      if (this._closed || !contentEl) return;

      const scrollSelectors = [".tpt-cc-table-wrap", ".tpt-cc-cart-body", ".tpt-cc-cart-staged-list", ".tpt-cc-transfer-list"];
      const savedScrolls = this._pendingScrollReset
        ? null
        : scrollSelectors.map((sel) =>
            Array.from(contentEl.querySelectorAll(sel)).map((el) => ({
              top: el.scrollTop,
              left: el.scrollLeft,
            }))
          );
      const prevBody = contentEl.querySelector(".tpt-cc-body-scroll");
      const savedBodyTop = this._pendingScrollReset || !prevBody ? 0 : prevBody.scrollTop;
      this._pendingScrollReset = false;

      this.cleanupActiveDrags();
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
      const allAssets = Array.isArray(this.researchAssets) ? this.researchAssets : [];
      const supersededAssetsCount = allAssets.filter((a) => a.isSuperseded).length;

      // ── 1. Unified Cockpit Header (76x46 Bento + L2 TRIAGE micro-pill under Bento + ALL-CAPS Sky-Cyan Title + [<-][->] | [Suite Button Bar] beneath title) ──
      const header = contentEl.createDiv({ cls: "tpt-cc-header" });
      const titleBlock = header.createDiv({ cls: "tpt-cc-title-block" });
      const tptUiTheme = this.getUiThemeMode();
      let topOrbWrap;
      let ccPathSpec = null;
      try {
        const sRef = (this.plugin && this.plugin.settings) || {};
        if (this.activeTab === "chronicle" && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
          const rtRef = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app);
          const dispChron = rtRef && typeof rtRef.getDisplayedChronicle === "function" ? rtRef.getDisplayedChronicle() : null;
          const chronPath = (dispChron && (dispChron.vaultPath || dispChron.filePath)) || "_Study_Chronicles";
          ccPathSpec = {
            path: chronPath,
            label: chronPath.endsWith(".md") ? chronPath : chronPath.replace(/\/+$/, "") + "/",
            icon: chronPath.endsWith(".md") ? "file-text" : "folder",
          };
        } else {
          const rawFolder =
            this.activeTab === "objectives"
              ? sRef.objectivesFolder || "_Research_Objectives"
              : this.activeTab === "visualbooks" || this.activeTab === "visual-books"
              ? sRef.visualBookFolder || "Visual Summaries"
              : sRef.triageReportsFolder || "_Triage_Reports";
          const cleanFolder = String(rawFolder || "_Triage_Reports").replace(/^\/+|\/+$/g, "");
          ccPathSpec = { path: cleanFolder, label: cleanFolder + "/", icon: "folder" };
        }
      } catch (_) {}
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.renderUnifiedHeader === "function") {
        const uhead = AporiaPipelineGuideUI.renderUnifiedHeader(titleBlock, this.app, {
          variant: "workspace",
          extraClass: "tpt-cc-title-top",
          logoClass: "tpt-logo-graphic",
          rightClass: "tpt-cc-brand-right",
          dockClass: "tpt-suite-dock",
          tone: "triage",
          stageId: "l2",
          selfTarget: "command-center",
          bentoSvg: renderTriageLogoBentoSVG(tptUiTheme),
          title: "Command Center",
          titleTip: "Aporia Atelier Command Center — Scholarly Research Suite Cockpit, Palettes, Objectives & Assets",
          pathChip: ccPathSpec,
          navView: this,
          navOpts: {
            getCurrentState: () => this.activeTab || "cockpit",
            onRestoreState: (st) => {
              this.activeTab = st;
              this._pendingScrollReset = true;
              this.render();
            },
          },
        });
        topOrbWrap = uhead.rightEl;
      } else {
        const titleTop = titleBlock.createDiv({ cls: "tpt-cc-title-top" });
        titleTop.createEl("h2", { cls: "aa-ws-title", text: "Command Center" });
        topOrbWrap = titleTop.createDiv({ cls: "tpt-cc-brand-right" });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
        AporiaPipelineGuideUI.appendBetaBadge(topOrbWrap, this.app, {
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Aporia Atelier Command Center",
          activeTab: this.activeTab || "cockpit",
        });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.appendCaptureCartButton === "function") {
        AporiaPipelineGuideUI.appendCaptureCartButton(topOrbWrap, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Aporia Atelier Command Center",
          compartment: this.activeTab === "share" || this.activeTab === "assets" ? "share" : undefined,
        });
      }
      if (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.appendSuiteDoctorButton) {
        AporiaPipelineGuideUI.appendSuiteDoctorButton(topOrbWrap, this.app, {
          compact: true,
          sourcePluginId: "taxonomy-pdf-triage",
          sourcePluginName: "Aporia Atelier Command Center",
          getContext: () => ({ activeTab: this.activeTab || "cockpit" }),
        });
      }
      const topGuideBtn = topOrbWrap.createEl("button", {
        type: "button",
        cls: "aa-guide-icon-btn is-compact",
      });
      topGuideBtn.setAttribute("aria-label", "Open Command Center visual workflow guide for the active tab");
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
        AporiaPipelineGuideUI.mountGuideQuestionIcon(topGuideBtn, 13);
      } else {
        topGuideBtn.textContent = "?";
      }
      setObsTip(topGuideBtn, "Open Command Center visual workflow guide for the active tab");
      topGuideBtn.addEventListener("click", () => {
        if (typeof Modal === "function") {
          const hostDoc = this.contentEl && this.contentEl.ownerDocument;
          if (this.activeTab === "chronicle") {
            new StudyChronicleGuideModal(this.app, { initialTab: "overview", theme: this.getUiThemeMode(), hostDoc }).open();
          } else {
            new TabVisualGuideModal(this.app, {
              tabId: this.activeTab || "cockpit",
              theme: this.getUiThemeMode(),
              hostDoc,
            }).open();
          }
        }
      });

      appendAporiaAtelierMark(topOrbWrap, { label: "Command Center", sealOnly: true, theme: tptUiTheme });

      const moreBtn = topOrbWrap.createEl("button", { type: "button", cls: "tpt-header-more-btn aa-ws-nav-btn" });
      moreBtn.setAttribute("aria-label", "More options");
      if (typeof setIcon === "function") setIcon(moreBtn, "more-vertical"); else moreBtn.textContent = "⋮";
      setObsTip(moreBtn, "More options (view & pane actions)");
      moreBtn.addEventListener("click", (ev) => {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openWorkspaceMoreMenu === "function") {
          AporiaPipelineGuideUI.openWorkspaceMoreMenu(this.app, this, ev, {
            Menu,
            anchorEl: moreBtn,
            sourcePluginId: "taxonomy-pdf-triage",
            sourcePluginName: "Aporia Atelier Command Center",
            activeTab: this.activeTab || "cockpit",
            onOpenGuide: () => topGuideBtn.click(),
            items: [
              { title: "Open Handyman's Workbench…", icon: "wrench", onClick: () => this.openHandymanModal() },
              { title: "Open Study Chronicle Tab", icon: "history", onClick: () => { this.activeTab = "chronicle"; this._pendingScrollReset = true; this.render(); } },
              { title: "Open 6-Bay Package Builder & Share Studio", icon: "package-check", onClick: () => { this.activeTab = "share"; this.shareSubTab = "builder"; this._pendingScrollReset = true; this.render(); } },
            ],
          });
          return;
        }
        if (typeof Menu !== "function") return;
        const menu = new Menu();
        if (typeof this.onPaneMenu === "function") this.onPaneMenu(menu, "more-options");
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.showTrackedWorkspaceMenu === "function") {
          AporiaPipelineGuideUI.showTrackedWorkspaceMenu(this.app, menu, moreBtn, ev, { useEventPosition: true });
        } else {
          menu.showAtMouseEvent(ev);
        }
      });

      // ── 2. Prominent Page Navigation Tabs + Fixed Global Study & Utility Deck (Command Center Blue) ──
      const consoleStack = contentEl.createDiv({ cls: "tpt-cc-console-stack" });
      const nav = consoleStack.createDiv({ cls: "tpt-cc-tabs", attr: { role: "tablist" } });
      const tabs = [
        { id: "cockpit", label: "Cockpit & IRR" },
        { id: "palettes", label: `Palettes (${savedPalettes.length + 1})` },
        { id: "objectives", label: `Objectives (${activeProfiles.length})` },
        { id: "packs", label: `Packs (${packs.length})` },
        { id: "assets", label: `Assets (${allAssets.length})` },
        { id: "notebooklm", label: "NotebookLM" },
        { id: "analytics", label: "Analytics" },
        { id: "chronicle", label: "Chronicle" },
      ];
      for (const tab of tabs) {
        const btn = nav.createEl("button", {
          cls: `tpt-cc-tab-btn${this.activeTab === tab.id ? " is-active" : ""}`,
          text: tab.label,
          attr: { role: "tab", "aria-selected": this.activeTab === tab.id ? "true" : "false", "data-tab-id": tab.id },
        });
        btn.addEventListener("click", () => {
          this._lastDomainTab = tab.id;
          this.activeTab = tab.id;
          this._pendingScrollReset = true;
          this.render();
        });
      }

      const studyDeck = consoleStack.createDiv({ cls: "tpt-cc-study-deck" });
      const titleMeta = studyDeck.createDiv({ cls: "tpt-cc-title-meta tpt-cc-study-telemetry-row" });
      const ccAppRef = this.app || (this.plugin && this.plugin.app) || null;
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
        const chronRt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(ccAppRef);
        const chronStore = chronRt.getStore();
        const chronSettings = (chronStore && chronStore.settings) || {};
        const curChron = chronRt.getDisplayedChronicle();
        const isChronInspecting = chronRt.isInspecting();
        const curTraffic = chronRt.getTrafficLights(curChron);
        const orangeCnt = Math.max(0, Number(curTraffic.orangeCount || 0));
        const compCnt = Math.max(0, Number(curTraffic.completedCount || 0));
        const totCnt = Math.max(1, Number(curTraffic.totalStages || 8));
        const freshCnt = Math.max(0, compCnt - orangeCnt);
        const ledTone = curTraffic.overallStatus === "green" ? "is-fresh" : compCnt > 0 ? "is-active" : "is-idle";
        const chronPill = titleMeta.createEl("button", {
          type: "button",
          cls: `tpt-cc-badge tpt-cc-study-status-btn${this.activeTab === "chronicle" ? " is-current-tab" : ""}`,
        });
        chronPill.createSpan({ cls: `tpt-cc-study-led ${ledTone}` });
        chronPill.createSpan({
          cls: "tpt-cc-study-mode",
          text: isChronInspecting ? "👁️ INSPECT" : "ACTIVE",
        });
        chronPill.createSpan({
          cls: "tpt-cc-study-name",
          text: curChron.studyName,
        });
        chronPill.createSpan({ cls: "tpt-cc-study-sep", text: "·" });
        const progEl = chronPill.createSpan({ cls: "tpt-cc-study-progress" });
        progEl.createSpan({ text: `${compCnt}/${totCnt}` });
        if (compCnt === 0) {
          progEl.createSpan({ cls: "tpt-cc-study-unrun", text: " unrun" });
        } else if (orangeCnt > 0 && freshCnt > 0) {
          progEl.createSpan({ text: " (" });
          progEl.createSpan({ cls: "tpt-cc-study-stale", text: `${orangeCnt} stale` });
          progEl.createSpan({ text: " · " });
          progEl.createSpan({ cls: "tpt-cc-study-fresh", text: `${freshCnt} fresh` });
          progEl.createSpan({ text: ")" });
        } else if (orangeCnt > 0) {
          progEl.createSpan({ text: " " });
          progEl.createSpan({ cls: "tpt-cc-study-stale", text: `(${orangeCnt} stale)` });
        } else {
          progEl.createSpan({ cls: "tpt-cc-study-fresh", text: " fresh" });
        }
        setObsTip(chronPill, `Study Chronicle (${isChronInspecting ? "Read-Only Inspect Mode" : "Active Study"}) — ${curChron.studyName}: ${compCnt}/${totCnt} stages (${curTraffic.overallLabel}). Click to open Study Chronicle & Run Library.`);
        chronPill.addEventListener("click", () => {
          this.activeTab = "chronicle";
          this._pendingScrollReset = true;
          this.render();
        });

        const syncOwn =
          this._chronZoteroSyncOwnership && this._chronZoteroSyncOwnership.studyId === curChron.studyId
            ? this._chronZoteroSyncOwnership
            : null;
        let syncPillText = "🛡️ Isolated per-study";
        let syncPillTip = "Cross-App Zotero sync is OFF — this Study Chronicle stays strictly local and isolated per-study.";
        let syncOwnershipVal = "isolated";
        if (isChronInspecting) {
          syncPillText = "🛡️ Isolated per-study";
          syncPillTip = `Read-Only Inspect Mode ("${curChron.studyId}") — external studies never merge into your active Zotero/Obsidian Chronicle.`;
        } else if (chronSettings.chronicleCrossAppSync) {
          if (syncOwn && (syncOwn.reason === "study-id-mismatch" || syncOwn.reason === "cross-app-sync-disabled")) {
            syncPillText = "🛡️ Isolated per-study";
            syncPillTip =
              syncOwn.reason === "study-id-mismatch"
                ? `Strict studyId isolation active — Zotero Desktop is on a different study, so "${curChron.studyId}" did not merge across studies.`
                : `Zotero Desktop has Cross-App Chronicle Sync disabled — "${curChron.studyId}" remains isolated locally.`;
          } else if (syncOwn && !syncOwn.synced) {
            syncPillText = "🛡️ Isolated per-study";
            syncPillTip = `Strict studyId sync armed for "${curChron.studyId}" — Zotero Desktop :${this.getZoteroPort()} is currently unreachable.`;
          } else {
            syncPillText = "🔗 Syncing exact studyId";
            syncOwnershipVal = "exact-study-id";
            syncPillTip = `Strict studyId sync enabled for "${curChron.studyId}" — only matching studyId runs merge with Zotero Desktop (:${this.getZoteroPort()}); unrelated studies in other vaults stay isolated.`;
          }
        }
        const syncPill = titleMeta.createSpan({
          cls: "tpt-cc-badge tpt-cc-badge-cyan-subtle tpt-cc-chron-sync-pill",
          text: syncPillText,
          attr: { "data-sync-ownership": syncOwnershipVal },
        });
        setObsTip(syncPill, syncPillTip);
      }

      const objSummary = armedCount === activeProfiles.length
        ? `${activeProfiles.length} obj (${armedCount} armed)`
        : `${activeProfiles.length} obj · ${armedCount} armed`;
      const kpiText = `${objSummary} · ${packs.length} packs · ${allAssets.length} asset${allAssets.length === 1 ? "" : "s"} · ${totalDrift} drift`;
      const kpiBadge = titleMeta.createSpan({
        cls: "tpt-cc-badge tpt-cc-badge-cyan-subtle tpt-cc-kpi-readout",
        text: kpiText,
      });
      setObsTip(
        kpiBadge,
        `${activeProfiles.length} active Research Objectives (${armedCount} armed in Batch Queue), ${packs.length} Methodology Packs, ${allAssets.length} indexed Research Assets (${supersededAssetsCount} superseded duplicate(s)), ${driftInfo.driftedCount} drifted suite plugin(s), ${driftedObjCount} objective(s) with unsaved Vault .md edits`
      );

      const headerActions = studyDeck.createDiv({ cls: "tpt-cc-btn-row tpt-cc-study-actions-row" });
      const leftActions = headerActions.createDiv({ cls: "tpt-cc-study-actions-left" });
      const rightActions = headerActions.createDiv({ cls: "tpt-cc-study-actions-right" });

      const newObjBtn = leftActions.createEl("button", {
        cls: "tpt-cc-btn",
        text: "+ New Objective",
      });
      setObsTip(newObjBtn, "Author a new Research Objective with structured analytical lenses right inside the Command Center");
      newObjBtn.addEventListener("click", () => {
        this.activeTab = "objectives";
        this.openObjectiveStudio(null);
      });

      const savePackBtn = leftActions.createEl("button", {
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
        const restoreBtn = leftActions.createEl("button", {
          cls: "tpt-cc-btn",
          text: `↩ Time-Machine… (${snapshots.length})`,
        });
        setObsTip(restoreBtn, "Open Snapshot Time-Machine to inspect & compare saved workspace states before restoring (never modifies vault notes or PDFs)");
        restoreBtn.addEventListener("click", () => {
          this.openSnapshotTimeMachineModal(snapshots[0].id);
        });
      }

      const handymanPill = CommandCenterCore.computeHandymanPassiveBadge({
        audit: this.handymanAudit,
        driftInfo,
        assets: allAssets,
        objectiveDriftCount: driftedObjCount,
      });
      const handymanBtn = rightActions.createEl("button", {
        cls: `tpt-cc-btn tpt-cc-btn-handyman is-${handymanPill.tone}`,
        text: handymanPill.label,
      });
      setObsTip(handymanBtn, handymanPill.tooltip);
      handymanBtn.addEventListener("click", () => {
        this.openHandymanWorkbenchModal({ autoSweep: true });
      });

      if (this.activeTab && this.activeTab !== "share") {
        this._lastDomainTab = this.activeTab;
      }
      const cartCounts = CommandCenterCore.countShareKitCartItems(this.shareCart, {
        assets: allAssets,
        recordedChronicleLevels: this.getRecordedChronicleLevelCodes(),
      });
      const uStoreCta =
        typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function"
          ? AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app)
          : null;
      const globalCartCnt = uStoreCta && Array.isArray(uStoreCta.items) ? uStoreCta.items.length : 0;
      const stagedDeliverables = Math.max(Number(cartCounts.stagedAssetsCount || 0), globalCartCnt);
      const isShareConsoleActive = this.activeTab === "share";
      const shareCtaLabel = stagedDeliverables > 0
        ? `📦 Package & Share (${stagedDeliverables})`
        : "📦 Package & Share";
      const shareCta = rightActions.createEl("button", {
        cls: `mod-cta tpt-cc-share-cta${stagedDeliverables > 0 ? " has-staged" : ""}${isShareConsoleActive ? " is-active" : ""}`,
        text: shareCtaLabel,
        attr: { "aria-pressed": isShareConsoleActive ? "true" : "false" },
      });
      const returnTabKey = this._lastDomainTab && this._lastDomainTab !== "share" ? this._lastDomainTab : "cockpit";
      const DOMAIN_TAB_TITLES = {
        cockpit: "🛰️ Cockpit",
        palettes: "🎨 Palettes",
        objectives: "🎯 Objectives",
        packs: "📦 Study Packs",
        assets: "🗂️ Assets",
        notebooklm: "📓 NotebookLM",
        analytics: "📊 Analytics & Posters",
        chronicle: "📜 Study Chronicle",
      };
      const returnDomainLabel = DOMAIN_TAB_TITLES[returnTabKey] || "🛰️ Cockpit";
      setObsTip(
        shareCta,
        isShareConsoleActive
          ? `Active Global Console: 6-Bay Package Builder, Global Cart & Co-Author Diff — click again to return to ${returnDomainLabel} · Shift+Click for quick Global [🛒] Cart drawer`
          : stagedDeliverables > 0
            ? `${stagedDeliverables} staged deliverable(s) (+ ${cartCounts.stagedIngredientsCount} active bay loadout option(s)) — open global 6-Bay Package & Share Console · Shift+Click for quick Global [🛒] Cart drawer`
            : `Open global 6-Bay Package & Share Console (${cartCounts.stagedIngredientsCount} active bay loadout option(s), .zip / .md / .qdc / OLED .html, Global Cart sync, Co-Author Diff & Methods Protocol) · Shift+Click for quick Global [🛒] Cart drawer`
      );
      shareCta.addEventListener("click", (ev) => {
        if (ev && ev.shiftKey && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openCaptureCartDrawer === "function") {
          AporiaPipelineGuideUI.openCaptureCartDrawer(this.app, {
            initialCompartment: "share",
            sourceEl: shareCta,
          });
          return;
        }
        if (this.activeTab === "share") {
          this.activeTab = this._lastDomainTab && this._lastDomainTab !== "share" ? this._lastDomainTab : "cockpit";
          this._pendingScrollReset = true;
          this.render();
          return;
        }
        if (this.activeTab && this.activeTab !== "share") {
          this._lastDomainTab = this.activeTab;
        }
        this.activeTab = "share";
        this.shareSubTab = "builder";
        this._pendingScrollReset = true;
        this.render();
      });

      // ── 3. Tab Body ───────────────────────────────────────────────────────
      const isMatrixTab = this.activeTab === "objectives" || this.activeTab === "packs" || this.activeTab === "assets";
      const body = contentEl.createDiv({
        cls: isMatrixTab ? "tpt-cc-body tpt-cc-body-matrix" : "tpt-cc-body tpt-cc-body-scroll",
      });

      // Bespoke miniature Bento-style SVG Page Header + ? Visual Guide on every tab
      this.renderTabPageBanner(body, this.activeTab);

      if (this.activeTab === "objectives") {
        this.renderObjectivesTab(body, profiles);
      } else if (this.activeTab === "chronicle") {
        this.renderChronicleTab(body);
      } else if (this.activeTab === "packs") {
        this.renderPacksTab(body, packs, snapshots);
      } else if (this.activeTab === "palettes") {
        this.renderPalettesTab(body, savedPalettes, driftInfo);
      } else if (this.activeTab === "share") {
        this.renderShareDiffMethodsTab(body, profiles, packs);
      } else if (this.activeTab === "assets") {
        this.renderAssetsTab(body, allAssets);
      } else if (this.activeTab === "analytics") {
        this.renderAnalyticsTab(body, allAssets);
      } else if (this.activeTab === "notebooklm") {
        this.renderNotebookLMTab(body, profiles, allAssets);
      } else {
        this.renderCockpitTab(body, driftInfo);
      }

      const restoreScrolls = (onlyIfReset = false) => {
        if (!isMatrixTab && savedBodyTop > 0 && (!onlyIfReset || body.scrollTop === 0)) {
          body.scrollTop = savedBodyTop;
        }
        if (savedScrolls) {
          scrollSelectors.forEach((sel, sIdx) => {
            const entries = savedScrolls[sIdx];
            if (!entries || !entries.length) return;
            const nextEls = contentEl.querySelectorAll(sel);
            nextEls.forEach((el, idx) => {
              const saved = entries[idx];
              if (!saved) return;
              if (saved.top > 0 && (!onlyIfReset || el.scrollTop === 0)) el.scrollTop = saved.top;
              if (saved.left > 0 && (!onlyIfReset || el.scrollLeft === 0)) el.scrollLeft = saved.left;
            });
          });
        }
      };
      restoreScrolls(false);
      const hostWin = (contentEl && contentEl.ownerDocument && contentEl.ownerDocument.defaultView) || (typeof window !== "undefined" ? window : null);
      const rafFn =
        hostWin && typeof hostWin.requestAnimationFrame === "function"
          ? hostWin.requestAnimationFrame.bind(hostWin)
          : typeof requestAnimationFrame === "function"
          ? requestAnimationFrame
          : null;
      if (rafFn) {
        rafFn(() => restoreScrolls(true));
      }
      if (this.popoutStudioModal) {
        this.popoutStudioModal.rerender();
      }
    }

    getUiThemeMode() {
      const hostDoc = (this.contentEl && this.contentEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
      return hostDoc && hostDoc.body?.classList?.contains("theme-light") ? "light" : "dark";
    }

    renderTabPageBanner(container, tabId) {
      const zPort = typeof this.getZoteroPort === "function" ? this.getZoteroPort() : 23119;
      const guide =
        typeof CommandCenterCore.resolveCommandCenterTabGuide === "function"
          ? CommandCenterCore.resolveCommandCenterTabGuide(tabId, { zoteroPort: zPort })
          : CommandCenterCore.COMMAND_CENTER_TAB_GUIDES[tabId];
      if (!guide) return;
      const banner = container.createDiv({ cls: "tpt-cc-page-banner" });
      setCssVar(banner, "--tpt-cc-banner-accent", guide.accent || "#38bdf8");

      const svgBox = banner.createDiv({ cls: "tpt-cc-page-banner-graphic" });
      appendSvgNodeSafely(
        svgBox,
        CommandCenterCore.renderTabBentoBannerSVG(tabId, { theme: this.getUiThemeMode(), variant: "banner" })
      );

      const copy = banner.createDiv({ cls: "tpt-cc-page-banner-copy" });
      const topRow = copy.createDiv({ cls: "tpt-cc-title-line" });
      topRow.createSpan({ cls: "tpt-cc-page-banner-kicker", text: guide.kicker });
      topRow.createEl("h3", { cls: "tpt-cc-page-banner-title", text: guide.title });
      copy.createDiv({ cls: "tpt-cc-page-banner-desc", text: guide.summary });

      const right = banner.createDiv({ cls: "tpt-cc-page-banner-actions" });
      const guideBtn = right.createEl("button", {
        type: "button",
        cls: "aa-guide-icon-btn tpt-cc-guide-btn",
      });
      guideBtn.setAttribute("aria-label", `Open visual overview & workflow tips for ${guide.title}`);
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
        AporiaPipelineGuideUI.mountGuideQuestionIcon(guideBtn, 14);
      } else {
        guideBtn.textContent = "?";
      }
      setObsTip(guideBtn, `Open visual overview & workflow tips for ${guide.title}`);
      guideBtn.addEventListener("click", () => {
        if (typeof Modal === "function") {
          const hostDoc = this.contentEl && this.contentEl.ownerDocument;
          if (tabId === "chronicle") {
            new StudyChronicleGuideModal(this.app, { initialTab: "overview", theme: this.getUiThemeMode(), hostDoc }).open();
          } else {
            new TabVisualGuideModal(this.app, { tabId, theme: this.getUiThemeMode(), hostDoc }).open();
          }
        }
      });
    }

    // ── TAB 1: RESEARCH OBJECTIVES MATRIX + INLINE STUDIO ────────────────────

    openObjectiveStudio(profile) {
      let resolved = profile;
      if (typeof profile === "string") {
        const pid = profile.trim();
        resolved =
          (typeof this.plugin?.getResearchProfileById === "function" && this.plugin.getResearchProfileById(pid)) ||
          CommandCenterCore.normalizeCommandCenterObjectives(this.plugin?.settings?.researchProfiles || []).find((x) => x.id === pid) ||
          null;
        if (!resolved) return;
      }
      if (resolved) {
        this.editingIsNew = false;
        this.editingObjectiveId = resolved.id;
        this.editingDraft = JSON.parse(JSON.stringify(resolved));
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
          boundaryCriteria: "",
          lensEntries: [],
          sources: [],
          enabled: true,
          enabledInBatch: true,
          enabledInPreview: true,
          enabledInConstellation: true,
        });
      }
      this.studioDistillPreview = null;
      this.studioScaffoldState = null;
      this.studioEditingBlankKey = "";
      this.studioCritiqueResult = null;
      this.studioAppliedCritiqueIds = new Set();
      this.studioNeotericResult = null;
      this.studioForkedNeotericIds = new Set();
      this.studioBusy = false;
      this.showRubricPreview = false;
      this.render();
    }

    renderObjectivesTab(container, profiles) {
      if (this.contextFolderPath) {
        const ctxBar = container.createDiv({ cls: "tpt-cc-folder-banner" });
        const left = ctxBar.createDiv({ cls: "tpt-cc-folder-banner-info" });
        left.createEl("strong", { text: `📂 Target Folder: ${this.contextFolderPath}` });
        left.createSpan({
          cls: "tpt-cc-muted",
          text: " — Click “▶ Queue Targeted Batch” on any Objective below or launch all armed Objectives on this folder.",
        });
        const right = ctxBar.createDiv({ cls: "tpt-cc-btn-row" });
        const goFolderBtn = right.createEl("button", { cls: "tpt-cc-mini-btn mod-cta", text: "▶ Launch Batch on Folder" });
        goFolderBtn.addEventListener("click", () => {
          this.plugin.launchTargetedBatchForObjective(null, { folderPath: this.contextFolderPath });
        });
        const clearFolderBtn = right.createEl("button", { cls: "tpt-cc-mini-btn", text: "✕" });
        setObsTip(clearFolderBtn, "Clear folder scope");
        clearFolderBtn.addEventListener("click", () => {
          this.contextFolderPath = "";
          this.render();
        });
      }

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
        const isAct = this.objFilter === opt.id;
        const pBtn = pills.createEl("button", {
          type: "button",
          cls: `tpt-cc-pill${isAct ? " is-active" : ""}`,
          text: opt.label,
          attr: { "aria-pressed": isAct ? "true" : "false" },
        });
        pBtn.addEventListener("click", () => {
          this.objFilter = opt.id;
          this.render();
        });
      }

      const filterNewBtn = bar.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-filter-cta",
        text: "+ New Objective",
      });
      setObsTip(filterNewBtn, "Author a fresh Research Objective with structured analytical lenses");
      filterNewBtn.addEventListener("click", () => {
        this.openObjectiveStudio(null);
      });

      bar.createSpan({
        cls: "tpt-cc-hint",
        text: "Tip: Click any target pill to toggle Batch, Preview, or Constellation Track A arming instantaneously.",
      });

      if (this.editingDraft && !this.popoutStudioModal) {
        const layControls = bar.createDiv({ cls: "tpt-cc-btn-row tpt-cc-layout-controls" });
        const drawerBtn = layControls.createEl("button", {
          type: "button",
          cls: `tpt-cc-mini-btn${this.objTableCollapsed ? " tpt-cc-btn-accent" : ""}`,
          text: this.objTableCollapsed ? "◧ Show Table" : "◧ Collapse Table",
        });
        setObsTip(drawerBtn, "Collapse or expand the left Objectives Matrix drawer to give the Authoring Studio full width");
        drawerBtn.addEventListener("click", () => {
          this.objTableCollapsed = !this.objTableCollapsed;
          this.render();
        });

        const modeBtn = layControls.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: this.objLayoutMode === "stack" ? "◫ Side-by-Side" : "⬓ Stacked View",
        });
        setObsTip(modeBtn, "Switch between stacked top-to-bottom and side-by-side split layout");
        modeBtn.addEventListener("click", () => {
          this.objLayoutMode = this.objLayoutMode === "stack" ? "split" : "stack";
          this.render();
        });
      }

      // Split / Stacked / Always-visible left Drawer layout: rail + matrix + optional resizer + inline authoring studio
      const hasInlineStudio = Boolean(this.editingDraft) && !this.popoutStudioModal;
      const splitCls = [
        "tpt-cc-split",
        hasInlineStudio ? "has-studio" : "",
        hasInlineStudio && this.objLayoutMode === "stack" ? "is-stacked" : "",
        hasInlineStudio && this.objTableCollapsed ? "is-matrix-collapsed" : "",
      ]
        .filter(Boolean)
        .join(" ");

      let splitParent = container;
      const showDrawerRail = hasInlineStudio && (this.objLayoutMode !== "stack" || this.objTableCollapsed);
      if (showDrawerRail) {
        const shell = container.createDiv({ cls: "tpt-cc-obj-shell" });
        const rail = shell.createDiv({
          cls: `tpt-cc-drawer-rail${this.objTableCollapsed ? " is-collapsed" : " is-expanded"}`,
        });
        const tipTxt = this.objTableCollapsed
          ? "Expand Objectives Matrix table"
          : "Collapse Objectives Matrix table";
        setObsTip(rail, tipTxt);
        const toggleBtn = rail.createEl("button", {
          type: "button",
          cls: "tpt-cc-drawer-expand-btn",
          text: this.objTableCollapsed ? "▶" : "◀",
        });
        setObsTip(toggleBtn, tipTxt);
        const toggleDrawer = (ev) => {
          ev.stopPropagation();
          this.objTableCollapsed = !this.objTableCollapsed;
          this.render();
        };
        toggleBtn.addEventListener("click", toggleDrawer);
        rail.createSpan({
          cls: "tpt-cc-drawer-vlabel",
          text: `Objectives (${profiles.filter((p) => !p.archived).length})`,
        });
        rail.addEventListener("click", toggleDrawer);
        splitParent = shell;
      }

      const split = splitParent.createDiv({ cls: splitCls });
      if (hasInlineStudio && !this.objTableCollapsed) {
        if (this.objLayoutMode !== "stack") {
          setCssVar(split, "--tpt-cc-split-left", `${Math.max(26, Math.min(72, this.objSplitPct || 50))}%`);
        } else {
          setCssVar(split, "--tpt-cc-split-top", `${Math.max(110, Math.min(680, this.objStackTopPx || 260))}px`);
        }
      }

      let matrixHost = null;
      if (hasInlineStudio && this.objTableCollapsed) {
        matrixHost = container.createDiv({ cls: "tpt-cc-hidden-host" });
        matrixHost.hidden = true;
      } else {
        matrixHost = split.createDiv({ cls: "tpt-cc-matrix-pane" });
        this.renderObjectivesMatrixBody(matrixHost, profiles);
      }

      if (hasInlineStudio) {
        if (!this.objTableCollapsed) {
          const isStacked = this.objLayoutMode === "stack";
          const resizer = split.createDiv({
            cls: isStacked ? "tpt-cc-resizer is-horizontal" : "tpt-cc-resizer",
          });
          setObsTip(
            resizer,
            isStacked
              ? "Drag up or down to resize Objectives table vs. Authoring Studio (double-click to reset)"
              : "Drag left or right to resize Matrix vs. Authoring Studio (double-click to reset 50/50)"
          );
          resizer.addEventListener("dblclick", () => {
            if (isStacked) {
              this.objStackTopPx = 260;
              setCssVar(split, "--tpt-cc-split-top", "260px");
            } else {
              this.objSplitPct = 50;
              setCssVar(split, "--tpt-cc-split-left", "50%");
            }
          });
          this.bindSplitResizerDrag(resizer, {
            onStart: (ev) => {
              const splitRect = split.getBoundingClientRect();
              if (!splitRect) return false;
              if (!isStacked && splitRect.width < 200) return false;
              if (isStacked && splitRect.height < 220) return false;
              return {
                splitRect,
                startY: ev.clientY,
                startH: matrixHost ? matrixHost.getBoundingClientRect().height : this.objStackTopPx || 260,
              };
            },
            onMove: (mEv, st) => {
              if (isStacked) {
                const maxH = Math.max(220, Math.min(680, Math.round(st.splitRect.height - 160)));
                const nextH = Math.max(110, Math.min(maxH, Math.round(st.startH + (mEv.clientY - st.startY))));
                this.objStackTopPx = nextH;
                setCssVar(split, "--tpt-cc-split-top", `${nextH}px`);
              } else {
                const pct = Math.max(26, Math.min(72, Math.round(((mEv.clientX - st.splitRect.left) / st.splitRect.width) * 100)));
                this.objSplitPct = pct;
                setCssVar(split, "--tpt-cc-split-left", `${pct}%`);
              }
            },
          });
        }
        const studioHost = split.createDiv({ cls: "tpt-cc-studio-pane" });
        this.renderObjectiveAuthoringStudio(studioHost, { isPopout: false });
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

      if (this.corpusScanMeta && this.corpusScanMeta.truncated) {
        host.createDiv({
          cls: "tpt-cc-callout tpt-cc-mb-8",
          text: `Showing ${(this.corpusStats && this.corpusStats.paperCount) || 0} of ${this.corpusScanMeta.totalMatchedCandidates} papers — raise limit in Settings (Scalability & index limits).`,
        });
      }
      const wrap = host.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table tpt-cc-objectives-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Research Objective" });
      hr.createEl("th", { text: "Arming Targets" });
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
        const lead = metaTd.createDiv({ cls: "tpt-cc-row-lead" });
        this.makeDotEl(lead, prof.color);
        const leadBody = lead.createDiv({ cls: "tpt-cc-row-lead-body" });
        const titleLine = leadBody.createDiv({ cls: "tpt-cc-title-line" });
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
              ? "Modified since last Vault .md save — click the Vault .md button to sync"
              : "Not yet saved as a standalone Vault .md note"
          );
        }
        const subText = prof.objective
          ? prof.objective
          : `${prof.lensEntries.length} analytical lens${prof.lensEntries.length === 1 ? "" : "es"}`;
        leadBody.createDiv({ cls: "tpt-cc-item-desc", text: subText });

        const fieldLabels = {
          enabledInBatch: "Batch Queue",
          enabledInPreview: "Single Preview",
          enabledInConstellation: "Constellation Track A",
        };
        const toggleField = async (field) => {
          const list = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles);
          const item = list.find((x) => x.id === prof.id);
          if (!item) return;
          let restored = false;
          if (item.archived) {
            item.archived = false;
            item[field] = true;
            item.enabled = true;
            restored = true;
          } else {
            item[field] = !item[field];
            item.enabled = Boolean(item.enabledInBatch || item.enabledInPreview || item.enabledInConstellation);
          }
          item.updatedAt = new Date().toISOString();
          this.plugin.settings.researchProfiles = list;
          await this.plugin.saveSettings();
          this.plugin.syncBodyCssVars();
          this.plugin.notifyCommandCenterChanged(`objective-toggle:${field}`);
          if (restored) {
            new Notice(`♻️ Restored “${item.name}” from Archive & armed in ${fieldLabels[field] || field}.`);
          }
        };

        const restoreArchivedObjective = async () => {
          const list = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles);
          const item = list.find((x) => x.id === prof.id);
          if (!item) return;
          item.archived = false;
          item.enabled = true;
          item.enabledInBatch = true;
          item.enabledInPreview = true;
          item.enabledInConstellation = true;
          item.updatedAt = new Date().toISOString();
          this.plugin.settings.researchProfiles = list;
          await this.plugin.saveSettings();
          this.plugin.syncBodyCssVars();
          this.plugin.notifyCommandCenterChanged("objective-restore");
          new Notice(`♻️ Restored “${item.name}” to active objectives.`);
        };

        // Col 2: Grouped Arming Targets (Batch · Preview · Track A LED Rockers)
        const armTd = tr.createEl("td", { cls: "tpt-cc-status-cell tpt-cc-arming-cell" });
        const armGroup = armTd.createDiv({ cls: "tpt-cc-arming-group" });
        const batchOn = Boolean(prof.enabledInBatch && !prof.archived);
        const batchPill = armGroup.createEl("button", {
          type: "button",
          cls: `tpt-cc-cell-pill is-arming-rocker ${batchOn ? "is-ok" : "is-disabled"}`,
          text: batchOn ? "● Batch" : "○ Batch",
          attr: { "aria-pressed": batchOn ? "true" : "false" },
        });
        setObsTip(
          batchPill,
          prof.archived
            ? "Archived — click to restore from Archive & arm in Batch Triage Queue"
            : "Toggle whether this objective is armed by default in Batch Triage Queue"
        );
        batchPill.addEventListener("click", () => toggleField("enabledInBatch"));

        const prevOn = Boolean(prof.enabledInPreview && !prof.archived);
        const prevPill = armGroup.createEl("button", {
          type: "button",
          cls: `tpt-cc-cell-pill is-arming-rocker ${prevOn ? "is-ok" : "is-disabled"}`,
          text: prevOn ? "● Preview" : "○ Preview",
          attr: { "aria-pressed": prevOn ? "true" : "false" },
        });
        setObsTip(
          prevPill,
          prof.archived
            ? "Archived — click to restore from Archive & enable in Single Preview"
            : "Toggle whether this objective is pre-checked in single-paper Triage Preview"
        );
        prevPill.addEventListener("click", () => toggleField("enabledInPreview"));

        const conOn = Boolean(prof.enabledInConstellation && !prof.archived);
        const conPill = armGroup.createEl("button", {
          type: "button",
          cls: `tpt-cc-cell-pill is-arming-rocker ${conOn ? "is-ok" : "is-disabled"}`,
          text: conOn ? "● Track A" : "○ Epoché",
          attr: { "aria-pressed": conOn ? "true" : "false" },
        });
        setObsTip(
          conPill,
          prof.archived
            ? "Archived — click to restore from Archive & arm for Constellation Track A"
            : prof.enabledInConstellation
            ? "Armed for Taxonomy Constellation Track A (Objective-Guided synthesis) — click to bracket (Epoché)"
            : "Bracketed out of Taxonomy Constellation Track A — click to arm"
        );
        conPill.addEventListener("click", () => toggleField("enabledInConstellation"));

        // Col 3: Vault .md sync pushbutton
        const mdTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const mdPillCls = !hasSavedHash ? "is-missing" : drifted ? "is-outdated" : "is-ok";
        const mdPillTxt = !hasSavedHash ? "+ Save .md" : drifted ? "● Modified" : "✓ Saved";
        const mdPill = mdTd.createEl("button", {
          type: "button",
          cls: `tpt-cc-cell-pill is-action-btn ${mdPillCls}`,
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

        // Col 4: Live Evidence Saturation telemetry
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
            ? `0p · 0/${sat.totalLenses}L`
            : `${sat.paperCount}p · ${sat.passageCount}q · ${sat.coveredLenses}/${sat.totalLenses}L`;
        const satBadge = satTd.createSpan({ cls: `tpt-cc-sat-pill ${satCls}`, text: satText });
        setObsTip(
          satBadge,
          `Status: ${sat.status} (${sat.saturationPct}%) · ${sat.paperCount} paper(s), ${sat.passageCount} passage(s), ${sat.tier1Count} Tier 1` +
            (sat.uncoveredLenses.length ? `\nUncovered lenses: ${sat.uncoveredLenses.join(", ")}` : "\nAll lenses covered!")
        );

        // Col 5: Stacked Row Actions (compact 2x2 grid so ROW ACTIONS never clips at >=780px)
        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actStack = actTd.createDiv({ cls: "tpt-cc-actions-stack" });
        const actRow1 = actStack.createDiv({ cls: "tpt-cc-btn-row" });
        const actRow2 = actStack.createDiv({ cls: "tpt-cc-btn-row" });

        if (!prof.archived) {
          const qBtn = actRow1.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-queue-btn", text: "▶ Batch" });
          const targetHint = this.contextFolderPath || prof.linkedFolder || "linked folder / vault corpus";
          setObsTip(
            qBtn,
            `Launch Batch Triage pre-armed strictly with “${prof.name}” targeting ${targetHint}`
          );
          qBtn.addEventListener("click", () => {
            this.plugin.launchTargetedBatchForObjective(prof, { folderPath: this.contextFolderPath || "" });
          });
        } else {
          const restBtn = actRow1.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-ok", text: "♻️ Restore" });
          setObsTip(restBtn, `Restore “${prof.name}” from Archive and re-arm across Batch, Preview & Constellation`);
          restBtn.addEventListener("click", restoreArchivedObjective);
        }

        const editBtn = actRow1.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", text: "✎ Edit" });
        setObsTip(editBtn, "Open inline Objective Authoring Studio (supports pop-out dialog)");
        editBtn.addEventListener("click", () => this.openObjectiveStudio(prof));

        const bBtn = actRow2.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Broadcast" });
        setObsTip(bBtn, "Sync active objectives & palette to Taxonomy Constellation and companion Aporia Atelier plugins");
        bBtn.addEventListener("click", async () => {
          const n = await this.plugin.broadcastPaletteToSuite(this.plugin.resolveActiveTaxonomy().slots);
          new Notice(`Broadcast “${prof.name}” & active taxonomy to ${n} suite plugin(s).`);
          this.render();
        });

        const shBtn = actRow2.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Share 📤" });
        setObsTip(shBtn, "Open Colleague Share Kit builder pre-selected for this objective");
        shBtn.addEventListener("click", () => {
          this.shareTargetKey = `obj:${prof.id}`;
          this.shareSubTab = "builder";
          this.activeTab = "share";
          this.render();
        });
      }
    }

    openObjectivePopoutDialog() {
      if (!this.editingDraft || typeof Modal !== "function") return;
      if (this.popoutStudioModal) return;
      const modal = new ObjectiveAuthoringPopoutModal(this.app, this);
      this.popoutStudioModal = modal;
      modal.open();
      this.render();
    }

    renderObjectiveAuthoringStudio(pane, { isPopout = false } = {}) {
      const draft = this.editingDraft;
      if (!draft) return;

      const top = pane.createDiv({ cls: "tpt-cc-studio-head" });
      const titleWrap = top.createDiv({ cls: "tpt-cc-title-line" });
      if (isPopout) {
        const popDoc = pane.ownerDocument || (typeof document !== "undefined" ? document : null);
        const popTheme = popDoc && popDoc.body?.classList?.contains("theme-light") ? "light" : "dark";
        const popLogo = titleWrap.createDiv({ cls: "tpt-modal-bento-logo" });
        appendSvgNodeSafely(popLogo, renderTriageLogoBentoSVG(popTheme));
      }
      this.makeDotEl(titleWrap, draft.color);
      titleWrap.createEl("h3", {
        text: this.editingIsNew ? "New Research Objective" : `Edit: ${draft.name || "Objective"}`,
      });
      const headBtns = top.createDiv({ cls: "tpt-cc-btn-row" });
      if (!this.editingIsNew) {
        const forkBtn = headBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "🧬 Fork" });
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

        const archBtn = headBtns.createEl("button", {
          type: "button",
          cls: `tpt-cc-mini-btn${draft.archived ? " tpt-cc-btn-ok" : ""}`,
          text: draft.archived ? "♻️ Restore" : "📦 Archive",
        });
        setObsTip(
          archBtn,
          draft.archived
            ? "Restore this objective from Archive and re-arm it"
            : "Move this objective to Archive (non-destructive; restore anytime)"
        );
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
      if (!isPopout) {
        const popBtn = headBtns.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: "⤢ Pop Out",
        });
        setObsTip(popBtn, "Open this Research Objective Authoring Studio in a resizable stand-alone dialog");
        popBtn.addEventListener("click", () => this.openObjectivePopoutDialog());
      } else {
        const dockBtn = headBtns.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: "◫ Dock Inline",
        });
        setObsTip(dockBtn, "Return to docked split view inside the Command Center");
        dockBtn.addEventListener("click", () => {
          if (this.popoutStudioModal) this.popoutStudioModal.close();
        });
      }
      const closeBtn = headBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "✕" });
      setObsTip(closeBtn, "Close authoring studio");
      closeBtn.addEventListener("click", () => {
        this.editingDraft = null;
        this.editingObjectiveId = null;
        if (this.popoutStudioModal) this.popoutStudioModal.close();
        else this.render();
      });
      if (isPopout) {
        const popDoc = pane.ownerDocument || (typeof document !== "undefined" ? document : null);
        const popTheme = popDoc && popDoc.body?.classList?.contains("theme-light") ? "light" : "dark";
        if (typeof AporiaPipelineGuideUI !== "undefined") {
          if (typeof AporiaPipelineGuideUI.appendBetaBadge === "function") {
            AporiaPipelineGuideUI.appendBetaBadge(headBtns, this.app, {
              sourcePluginId: "taxonomy-pdf-triage",
              sourcePluginName: "Authoring Studio",
            });
          }
          if (typeof AporiaPipelineGuideUI.appendSuiteDoctorButton === "function") {
            AporiaPipelineGuideUI.appendSuiteDoctorButton(headBtns, this.app, {
              compact: true,
              sourcePluginId: "taxonomy-pdf-triage",
              sourcePluginName: "Authoring Studio",
            });
          }
          if (typeof AporiaPipelineGuideUI.openPipelineGuideModal === "function") {
            const authHelpBtn = headBtns.createEl("button", {
              type: "button",
              cls: "aa-guide-icon-btn is-compact",
              attr: { "aria-label": "Open Objective Authoring Studio Guide" },
            });
            if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
              AporiaPipelineGuideUI.mountGuideQuestionIcon(authHelpBtn, 13);
            } else {
              authHelpBtn.textContent = "?";
            }
            setObsTip(authHelpBtn, "Open Research Objective Authoring Guide");
            authHelpBtn.addEventListener("click", () => {
              if (typeof this.openQuickGuideModal === "function") {
                this.openQuickGuideModal("objectives", authHelpBtn);
              } else {
                AporiaPipelineGuideUI.openPipelineGuideModal(this.app, "l2", authHelpBtn);
              }
            });
          }
        }
        appendAporiaAtelierMark(headBtns, { label: "Authoring Studio", iconOnly: false, theme: popTheme, inModal: true });
      }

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

      // Linked Vault Folder (Optional — used by ▶ Queue Targeted Batch)
      const folderFg = scroll.createDiv({ cls: "tpt-cc-field-group" });
      folderFg.createDiv({ cls: "tpt-cc-field-label", text: "Linked Vault Folder (Optional — for Targeted Batch)" });
      const folderInput = folderFg.createEl("input", {
        type: "text",
        cls: "tpt-cc-input",
        placeholder: "e.g., Literature/Chapter_2_Climate",
      });
      folderInput.value = draft.linkedFolder || "";
      folderInput.addEventListener("input", () => {
        draft.linkedFolder = folderInput.value.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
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

      // Boundary & Scope Criteria (Optional)
      const boundFg = scroll.createDiv({ cls: "tpt-cc-field-group" });
      boundFg.createDiv({ cls: "tpt-cc-field-label", text: "Boundary & Scope Criteria (Optional)" });
      const boundTa = boundFg.createEl("textarea", {
        cls: "tpt-cc-textarea",
        placeholder: "Inclusion / exclusion criteria clarifying what evidence qualifies vs. stays out of scope…",
      });
      boundTa.value = draft.boundaryCriteria || "";
      boundTa.rows = 2;
      boundTa.addEventListener("input", () => {
        draft.boundaryCriteria = boundTa.value;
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
        this.plugin.openProfileVaultSourcePicker(draft, () => this.render(), {
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
        });
      });

      const addZotBtn = srcBtns.createEl("button", { cls: "tpt-cc-mini-btn", text: "+ Zotero Item…" });
      setObsTip(addZotBtn, `Search Zotero Desktop (http://localhost:${typeof this.getZoteroPort === "function" ? this.getZoteroPort() : 23119}) and attach reference sources`);
      addZotBtn.addEventListener("click", () => {
        this.plugin.openProfileZoteroSourcePicker(draft, () => this.render(), {
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
        });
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

      // Authoring Studio 2.0 AI Workbench (Distill · Scaffold · Critique · Neoteric + Dual-Tier Switcher)
      this.renderAuthoringStudio2Workbench(scroll, draft);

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
      leftF.createSpan({
        cls: "tpt-cc-muted",
        text: isPopout ? "Drag bottom-right corner to resize" : "Use 🧬 Fork / 📦 Archive / ⤢ Pop Out above",
      });

      const rightF = foot.createDiv({ cls: "tpt-cc-btn-row" });
      const cancelBtn = rightF.createEl("button", { cls: "tpt-cc-mini-btn", text: "Cancel" });
      cancelBtn.addEventListener("click", () => {
        this.editingDraft = null;
        this.editingObjectiveId = null;
        if (this.popoutStudioModal) this.popoutStudioModal.close();
        else this.render();
      });

      const saveBtn = rightF.createEl("button", { cls: "mod-cta tpt-cc-mini-btn", text: "Save Objective" });
      saveBtn.addEventListener("click", () => this.saveEditingObjective());
    }

    getEffectiveStudioTier() {
      if (this.studioTier === "bulk" || this.studioTier === "frontier") return this.studioTier;
      const info = this.plugin.getFrontierTierInfo();
      return info.defaultHighCognitionTier || "bulk";
    }

    estimateStudioModeTokens(draft, mode) {
      const srcLen = (Array.isArray(draft?.sources) ? draft.sources : []).reduce(
        (acc, s) => acc + Math.min(4800, String(s?.excerpt || s?.title || "").length),
        0
      );
      const draftLen =
        String(draft?.name || "").length +
        String(draft?.objective || "").length +
        String(draft?.contextBrief || "").length +
        String(draft?.boundaryCriteria || "").length +
        (Array.isArray(draft?.lensEntries) ? draft.lensEntries.length * 90 : 0);
      const baseOverhead = mode === "critique" ? 650 : mode === "neoteric" ? 720 : 520;
      return Math.max(150, Math.round((srcLen + draftLen) / 4) + baseOverhead);
    }

    renderAuthoringStudio2Workbench(scroll, draft) {
      const tierInfo = this.plugin.getFrontierTierInfo();
      const activeTier = this.getEffectiveStudioTier();
      const estTokens = this.estimateStudioModeTokens(draft, this.studioMode);

      const wb = scroll.createDiv({ cls: "tpt-cc-studio2-box" });
      const wbHead = wb.createDiv({ cls: "tpt-cc-field-head" });
      const titleGroup = wbHead.createDiv({ cls: "tpt-cc-title-line" });
      titleGroup.createSpan({ cls: "tpt-cc-item-name", text: "🧬 Authoring Studio 2.0" });
      titleGroup.createSpan({ cls: "tpt-cc-item-id", text: `~${estTokens.toLocaleString()} tok` });

      // Live Dual-Tier Escalation Pill
      const tierPill = wbHead.createDiv({ cls: "tpt-cc-tier-pill" });
      const stdBtn = tierPill.createEl("button", {
        type: "button",
        cls: `tpt-cc-tier-btn${activeTier === "bulk" ? " is-active is-bulk" : ""}`,
        text: "⚡ Standard",
      });
      setObsTip(stdBtn, `Use fast Standard bulk model (${tierInfo.bulk.provider} · ${tierInfo.bulk.model})`);
      stdBtn.addEventListener("click", () => {
        this.studioTier = "bulk";
        this.render();
      });

      const frBtn = tierPill.createEl("button", {
        type: "button",
        cls: `tpt-cc-tier-btn${activeTier === "frontier" ? " is-active is-frontier" : ""}`,
        text: tierInfo.frontierConfigured ? "🧠 Frontier" : "🧠 Frontier*",
      });
      setObsTip(
        frBtn,
        tierInfo.frontierConfigured
          ? `Escalate to Frontier reasoning model (${tierInfo.frontier.provider} · ${tierInfo.frontier.model})`
          : "Frontier tier unconfigured in Settings — falls back gracefully to Standard model"
      );
      frBtn.addEventListener("click", () => {
        this.studioTier = "frontier";
        this.render();
      });

      // 4 Mode Tabs
      const modes = [
        { id: "distill", label: "🧪 Distill" },
        { id: "scaffold", label: "🧩 Scaffold" },
        { id: "critique", label: "🔍 Critique" },
        { id: "neoteric", label: "⚡ Neoteric" },
      ];
      const modeBar = wb.createDiv({ cls: "tpt-cc-mode-tabs" });
      for (const m of modes) {
        const mb = modeBar.createEl("button", {
          type: "button",
          cls: `tpt-cc-mode-tab${this.studioMode === m.id ? " is-active" : ""}`,
          text: m.label,
        });
        mb.addEventListener("click", () => {
          this.studioMode = m.id;
          this.render();
        });
      }

      const body = wb.createDiv({ cls: "tpt-cc-studio2-body" });
      if (this.studioMode === "distill") {
        this.renderStudio2DistillMode(body, draft, activeTier);
      } else if (this.studioMode === "scaffold") {
        this.renderStudio2ScaffoldMode(body, draft, activeTier);
      } else if (this.studioMode === "critique") {
        this.renderStudio2CritiqueMode(body, draft, activeTier);
      } else {
        this.renderStudio2NeotericMode(body, draft, activeTier, tierInfo);
      }
    }

    renderStudio2DistillMode(body, draft, activeTier) {
      const srcCount = (draft.sources || []).length;
      body.createDiv({
        cls: "tpt-cc-muted",
        text: `Distills ${srcCount} attached source${srcCount === 1 ? "" : "s"} (up to 8 Vault notes / Zotero items) into structured Title, Research Question, Lenses, Boundary Criteria & Framework Brief.`,
      });
      const actRow = body.createDiv({ cls: "tpt-cc-btn-row" });
      const runBtn = actRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: this.studioBusy ? "Distilling Objective…" : "🧪 Distill Full Objective",
      });
      runBtn.disabled = this.studioBusy;
      runBtn.addEventListener("click", async () => {
        this.studioBusy = true;
        this.render();
        try {
          const { result, cfg } = await this.plugin.runAuthoringDistill(draft, { tier: activeTier });
          this.studioDistillPreview = result;
          new Notice(`🧪 Distilled Objective preview (${cfg.tierLabel}: ${cfg.model}).`);
        } catch (e) {
          new Notice(`Objective distill failed: ${e.message}`);
        } finally {
          this.studioBusy = false;
          this.render();
        }
      });

      const prev = this.studioDistillPreview;
      if (prev) {
        const card = body.createDiv({ cls: "tpt-cc-studio2-card" });
        card.createDiv({ cls: "tpt-cc-item-name", text: prev.title || "(Untitled)" });
        if (prev.researchQuestion) {
          card.createDiv({ cls: "tpt-cc-item-desc", text: `Inquiry: ${prev.researchQuestion}` });
        }
        if (prev.boundaryCriteria) {
          card.createDiv({ cls: "tpt-cc-item-desc", text: `Boundary: ${prev.boundaryCriteria}` });
        }
        if (prev.lenses && prev.lenses.length) {
          const lWrap = card.createDiv({ cls: "tpt-cc-btn-row" });
          for (const l of prev.lenses) {
            lWrap.createSpan({
              cls: "tpt-cc-badge",
              text: l.slotHint ? `${l.name} [S${l.slotHint}]` : l.name,
            });
          }
        }
        if (prev.contextBrief) {
          card.createDiv({ cls: "tpt-cc-muted", text: prev.contextBrief.slice(0, 260) + (prev.contextBrief.length > 260 ? "…" : "") });
        }

        const applyRow = card.createDiv({ cls: "tpt-cc-btn-row" });
        const applyDraftBtn = applyRow.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn tpt-cc-btn-cta",
          text: "✅ Apply to Draft",
        });
        applyDraftBtn.addEventListener("click", () => {
          if (prev.title) draft.name = prev.title;
          if (prev.researchQuestion) draft.objective = prev.researchQuestion;
          if (prev.contextBrief) draft.contextBrief = prev.contextBrief;
          if (prev.boundaryCriteria) draft.boundaryCriteria = prev.boundaryCriteria;
          if (Array.isArray(prev.lenses) && prev.lenses.length) {
            draft.lensEntries = prev.lenses.map((l) => ({ name: l.name, description: l.description || "" }));
            draft.lenses = draft.lensEntries.map((l) => l.name);
          }
          new Notice("Populated draft fields — review and click Save Objective.");
          this.render();
        });

        const applySaveBtn = applyRow.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
          text: "💾 Apply & Save",
        });
        applySaveBtn.addEventListener("click", async () => {
          if (prev.title) draft.name = prev.title;
          if (prev.researchQuestion) draft.objective = prev.researchQuestion;
          if (prev.contextBrief) draft.contextBrief = prev.contextBrief;
          if (prev.boundaryCriteria) draft.boundaryCriteria = prev.boundaryCriteria;
          if (Array.isArray(prev.lenses) && prev.lenses.length) {
            draft.lensEntries = prev.lenses.map((l) => ({ name: l.name, description: l.description || "" }));
            draft.lenses = draft.lensEntries.map((l) => l.name);
          }
          await this.saveEditingObjective();
        });
      }
    }

    renderStudio2ScaffoldMode(body, draft, activeTier) {
      body.createDiv({
        cls: "tpt-cc-muted",
        text: "Click any chip to cycle grounded source options · Double-click a chip to type your own wording · Click 📌 to lock phrases before re-rolling unlocked blanks.",
      });

      const getPinnedMap = () => {
        const map = {};
        if (this.studioScaffoldState && this.studioScaffoldState.pinnedSlots) {
          for (const [k, isLocked] of Object.entries(this.studioScaffoldState.pinnedSlots)) {
            if (isLocked && this.studioScaffoldState.selected && this.studioScaffoldState.selected[k]) {
              map[k] = this.studioScaffoldState.selected[k];
            }
          }
        }
        return map;
      };

      const actRow = body.createDiv({ cls: "tpt-cc-btn-row" });
      const genBtn = actRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: this.studioBusy
          ? "Building Scaffold…"
          : this.studioScaffoldState
          ? "🎲 Re-roll Unlocked Blanks"
          : "🧩 Build Fill-in-Blank Scaffold",
      });
      genBtn.disabled = this.studioBusy;
      genBtn.addEventListener("click", async () => {
        this.studioBusy = true;
        this.render();
        try {
          const pinnedSlots = getPinnedMap();
          const { result, cfg } = await this.plugin.runAuthoringScaffold(draft, {
            tier: activeTier,
            pinnedSlots,
          });
          this.studioScaffoldState = result;
          this.studioEditingBlankKey = "";
          const pinCount = Object.keys(pinnedSlots).length;
          new Notice(
            pinCount > 0
              ? `🎲 Re-rolled unlocked blanks while preserving ${pinCount} pinned slot${pinCount === 1 ? "" : "s"} (${cfg.model}).`
              : `🧩 Built grounded fill-in-the-blank scaffold (${cfg.model}).`
          );
        } catch (e) {
          new Notice(`Scaffold generation failed: ${e.message}`);
        } finally {
          this.studioBusy = false;
          this.render();
        }
      });

      const sc = this.studioScaffoldState;
      if (!sc) return;

      const lockBtn = actRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-cta",
        text: "💾 Lock into Objective",
      });
      lockBtn.addEventListener("click", () => {
        const assembled = CommandCenterCore.assembleScaffoldObjectiveText(sc.templateSegments, sc.selected);
        draft.objective = assembled;
        if (sc.selected && sc.selected.boundary && !draft.boundaryCriteria) {
          draft.boundaryCriteria = `Scoped to: ${sc.selected.boundary}`;
        }
        if (Array.isArray(sc.suggestedLenses) && sc.suggestedLenses.length && !(draft.lensEntries || []).filter((l) => l.name).length) {
          draft.lensEntries = sc.suggestedLenses.map((l) => ({ name: l.name, description: l.description || "" }));
          draft.lenses = draft.lensEntries.map((l) => l.name);
        }
        new Notice("💾 Locked scaffold wording into Research Objective draft.");
        this.render();
      });

      const slotToChipKey = {
        construct: "constructs",
        mechanism: "mechanisms",
        outcome: "outcomes",
        boundary: "boundaries",
      };

      // Interactive Scaffold Sentence Box
      const sentBox = body.createDiv({ cls: "tpt-cc-scaffold-sentence" });
      for (const seg of sc.templateSegments || []) {
        if (seg.type !== "blank") {
          sentBox.createSpan({ text: seg.value || "" });
          continue;
        }
        const sk = seg.slotKey || "construct";
        const ck = slotToChipKey[sk] || "constructs";
        const opts = Array.isArray(sc.chips?.[ck]) ? sc.chips[ck] : [];
        const curVal = String(sc.selected?.[sk] || opts[0] || seg.label || sk);
        const isPinned = Boolean(sc.pinnedSlots?.[sk]);

        const chipWrap = sentBox.createSpan({
          cls: `tpt-cc-blank-wrap${isPinned ? " is-pinned" : ""}`,
        });

        if (this.studioEditingBlankKey === sk) {
          const inp = chipWrap.createEl("input", {
            type: "text",
            cls: "tpt-cc-blank-input",
            value: curVal,
          });
          const commitEdit = () => {
            const val = String(inp.value || "").trim();
            if (val) {
              sc.selected[sk] = val;
              if (!opts.some((o) => o.toLowerCase() === val.toLowerCase())) {
                if (!Array.isArray(sc.chips[ck])) sc.chips[ck] = [];
                sc.chips[ck].unshift(val);
              }
              sc.pinnedSlots[sk] = true; // Auto-pin custom scholar phrasing
            }
            this.studioEditingBlankKey = "";
            this.render();
          };
          inp.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") {
              ev.preventDefault();
              commitEdit();
            } else if (ev.key === "Escape") {
              this.studioEditingBlankKey = "";
              this.render();
            }
          });
          inp.addEventListener("blur", commitEdit);
          setTimeout(() => {
            inp.focus();
            inp.select();
          }, 10);
        } else {
          const chipBtn = chipWrap.createEl("button", {
            type: "button",
            cls: `tpt-cc-blank-chip${isPinned ? " is-pinned" : ""}`,
            text: `[${seg.label || sk.toUpperCase()}: ${curVal} ↻]`,
          });
          setObsTip(
            chipBtn,
            `Click to cycle (${opts.length} options) · Double-click or click ✎ to type a custom phrase`
          );
          let clickTimer = null;
          chipBtn.addEventListener("click", () => {
            if (!opts.length) return;
            if (clickTimer) clearTimeout(clickTimer);
            clickTimer = setTimeout(() => {
              clickTimer = null;
              const curIdx = opts.findIndex((o) => o.toLowerCase() === curVal.toLowerCase());
              const nextVal = opts[(curIdx + 1) % opts.length];
              sc.selected[sk] = nextVal;
              this.render();
            }, 220);
          });
          chipBtn.addEventListener("dblclick", (ev) => {
            ev.preventDefault();
            if (clickTimer) {
              clearTimeout(clickTimer);
              clickTimer = null;
            }
            this.studioEditingBlankKey = sk;
            this.render();
          });

          const editBtn = chipWrap.createEl("button", {
            type: "button",
            cls: "tpt-cc-pin-btn",
            text: "✎",
          });
          setObsTip(editBtn, `Type your own custom wording for ${seg.label || sk} (auto-pins verbatim)`);
          editBtn.addEventListener("click", () => {
            if (clickTimer) {
              clearTimeout(clickTimer);
              clickTimer = null;
            }
            this.studioEditingBlankKey = sk;
            this.render();
          });

          const pinBtn = chipWrap.createEl("button", {
            type: "button",
            cls: `tpt-cc-pin-btn${isPinned ? " is-pinned" : ""}`,
            text: isPinned ? "📌" : "○",
          });
          setObsTip(
            pinBtn,
            isPinned
              ? `Pinned verbatim — click to unlock ${seg.label || sk} for re-rolling`
              : `Pin ${seg.label || sk} verbatim so Re-roll only regenerates unlocked blanks`
          );
          pinBtn.addEventListener("click", () => {
            sc.pinnedSlots[sk] = !isPinned;
            this.render();
          });
        }
      }

      const previewLine = CommandCenterCore.assembleScaffoldObjectiveText(sc.templateSegments, sc.selected);
      body.createDiv({ cls: "tpt-cc-studio2-preview", text: `Preview: ${previewLine}` });
    }

    renderStudio2CritiqueMode(body, draft, activeTier) {
      body.createDiv({
        cls: "tpt-cc-muted",
        text: "Audits your Objective against attached sources, sibling armed Objectives, and corpus saturation — each finding includes a 1-click + Apply patch that bumps minor version (v1.0 → v1.1).",
      });
      const actRow = body.createDiv({ cls: "tpt-cc-btn-row" });
      const runBtn = actRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: this.studioBusy ? "Running Diagnostic Critique…" : "🔍 Run Diagnostic Critique",
      });
      runBtn.disabled = this.studioBusy;
      runBtn.addEventListener("click", async () => {
        this.studioBusy = true;
        this.render();
        try {
          const { result, cfg } = await this.plugin.runAuthoringCritique(draft, { tier: activeTier });
          this.studioCritiqueResult = result;
          this.studioAppliedCritiqueIds = new Set();
          new Notice(`Diagnostic Critique ready (${cfg.tierLabel}: ${cfg.model}).`);
        } catch (e) {
          new Notice(`Diagnostic Critique failed: ${e.message}`);
        } finally {
          this.studioBusy = false;
          this.render();
        }
      });

      const crit = this.studioCritiqueResult;
      if (!crit) return;

      const sections = [
        { key: "unaddressedConstructs", label: "🕳️ Unaddressed Source Constructs" },
        { key: "ambiguities", label: "⚖️ Jingle-Jangle & Ambiguities" },
        { key: "collisions", label: "🔀 Lens / Sibling Collisions" },
        { key: "clarifications", label: "✨ Concrete Clarifications" },
      ];
      let totalItems = 0;
      for (const sec of sections) {
        const items = Array.isArray(crit[sec.key]) ? crit[sec.key] : [];
        if (!items.length) continue;
        totalItems += items.length;
        const secWrap = body.createDiv({ cls: "tpt-cc-crit-section" });
        secWrap.createDiv({ cls: "tpt-cc-field-label", text: `${sec.label} (${items.length})` });
        for (const it of items) {
          const card = secWrap.createDiv({ cls: "tpt-cc-studio2-card" });
          const head = card.createDiv({ cls: "tpt-cc-field-head" });
          const tl = head.createDiv({ cls: "tpt-cc-title-line" });
          tl.createSpan({
            cls: `tpt-cc-badge${it.severity === "high" ? " tpt-cc-badge-warn" : ""}`,
            text: it.severity.toUpperCase(),
          });
          tl.createSpan({ cls: "tpt-cc-item-name", text: it.title });

          const applied = this.studioAppliedCritiqueIds.has(it.id);
          const applyBtn = head.createEl("button", {
            type: "button",
            cls: `tpt-cc-mini-btn${applied ? " tpt-cc-btn-ok" : " tpt-cc-btn-cta"}`,
            text: applied ? "✓ Applied" : it.patch?.label || "+ Apply to Objective",
          });
          applyBtn.disabled = applied;
          applyBtn.addEventListener("click", () => {
            const patched = CommandCenterCore.applyObjectiveCritiquePatch(draft, it.patch);
            Object.assign(draft, patched);
            this.studioAppliedCritiqueIds.add(it.id);
            new Notice(`Applied patch — Objective bumped to v${draft.version}.`);
            this.render();
          });

          if (it.rationale) card.createDiv({ cls: "tpt-cc-item-desc", text: it.rationale });
          if (it.sourceCitation) card.createDiv({ cls: "tpt-cc-muted", text: `Source: ${it.sourceCitation}` });
        }
      }
      if (totalItems === 0) {
        body.createDiv({ cls: "tpt-cc-muted", text: "No issues flagged — Objective is cleanly grounded." });
      }
    }

    renderStudio2NeotericMode(body, draft, activeTier, tierInfo) {
      if (activeTier !== "frontier") {
        const rec = body.createDiv({ cls: "tpt-cc-frontier-rec" });
        rec.createSpan({
          text: tierInfo.frontierConfigured
            ? `💡 Recommended: switch to 🧠 Frontier (${tierInfo.frontier.model}) for deeper contrarian & cross-disciplinary avenues.`
            : "💡 Tip: configure an optional 🧠 Frontier model in Settings for deepest Neoteric synthesis (Standard works fine too).",
        });
        if (tierInfo.frontierConfigured) {
          const swBtn = rec.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-btn-frontier",
            text: "Use 🧠 Frontier",
          });
          swBtn.addEventListener("click", () => {
            this.studioTier = "frontier";
            this.render();
          });
        }
      }

      const actRow = body.createDiv({ cls: "tpt-cc-btn-row" });
      const runBtn = actRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-frontier",
        text: this.studioBusy ? "Synthesizing Neoteric Avenues…" : "⚡ Generate Neoteric Avenues",
      });
      runBtn.disabled = this.studioBusy;
      runBtn.addEventListener("click", async () => {
        this.studioBusy = true;
        this.render();
        try {
          const { result, cfg } = await this.plugin.runAuthoringNeoteric(draft, { tier: activeTier });
          this.studioNeotericResult = result;
          this.studioForkedNeotericIds = new Set();
          new Notice(`⚡ Generated ${(result.avenues || []).length} Neoteric avenue(s) (${cfg.tierLabel}: ${cfg.model}).`);
        } catch (e) {
          new Notice(`Neoteric Spark failed: ${e.message}`);
        } finally {
          this.studioBusy = false;
          this.render();
        }
      });

      const neo = this.studioNeotericResult;
      if (!neo || !Array.isArray(neo.avenues) || !neo.avenues.length) return;

      for (const av of neo.avenues) {
        const card = body.createDiv({ cls: "tpt-cc-studio2-card" });
        const head = card.createDiv({ cls: "tpt-cc-field-head" });
        head.createSpan({ cls: "tpt-cc-item-name", text: `⚡ ${av.title}` });
        const isForked = this.studioForkedNeotericIds.has(av.id);
        const forkBtn = head.createEl("button", {
          type: "button",
          cls: `tpt-cc-mini-btn${isForked ? " tpt-cc-btn-ok" : " tpt-cc-btn-frontier"}`,
          text: isForked ? "✓ Forked to Objectives" : "🧬 Fork as Experimental Objective",
        });
        forkBtn.disabled = isForked;
        forkBtn.addEventListener("click", async () => {
          forkBtn.disabled = true;
          try {
            await this.plugin.saveForkedNeotericObjective(av, draft);
            this.studioForkedNeotericIds.add(av.id);
            this.render();
          } catch (e) {
            new Notice(`Fork failed: ${e.message}`);
            forkBtn.disabled = false;
          }
        });

        if (av.conventionalAssumption) {
          card.createDiv({ cls: "tpt-cc-item-desc", text: `Conventional Assumption: ${av.conventionalAssumption}` });
        }
        if (av.neotericInversion) {
          card.createDiv({ cls: "tpt-cc-item-desc", text: `Neoteric Inversion: ${av.neotericInversion}` });
        }
        if (av.groundingCitations && av.groundingCitations.length) {
          const cRow = card.createDiv({ cls: "tpt-cc-btn-row" });
          for (const cit of av.groundingCitations) {
            cRow.createSpan({ cls: "tpt-cc-badge", text: cit });
          }
        }
        if (av.experimentalLenses && av.experimentalLenses.length) {
          card.createDiv({
            cls: "tpt-cc-muted",
            text: `Experimental Lenses: ${av.experimentalLenses.map((l) => l.name).join(" · ")}`,
          });
        }
      }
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
      if (this.popoutStudioModal) this.popoutStudioModal.close();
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
        const isAct = this.packFilter === id;
        const b = pills.createEl("button", {
          type: "button",
          cls: `tpt-cc-pill${isAct ? " is-active" : ""}`,
          text: label,
          attr: { "aria-pressed": isAct ? "true" : "false" },
        });
        b.addEventListener("click", () => {
          this.packFilter = id;
          this.render();
        });
      }
      if (snapshots.length > 0) {
        const undoPackBtn = bar.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn tpt-cc-btn-undo-prominent",
          text: `↩ Undo Last Install (${snapshots.length})`,
        });
        setObsTip(undoPackBtn, "Inspect & compare saved workspace snapshots before restoring");
        undoPackBtn.addEventListener("click", () => {
          this.openSnapshotTimeMachineModal(snapshots[0].id);
        });
      } else {
        bar.createSpan({
          cls: "tpt-cc-hint",
          text: "Click any green ✓ Active pill to deactivate it, or Install Full Pack (auto-snapshotted for 1-click Undo).",
        });
      }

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
          const rBtn = row.createEl("button", { cls: "tpt-cc-mini-btn", text: "🔍 Inspect / Restore" });
          rBtn.addEventListener("click", () => {
            this.openSnapshotTimeMachineModal(snap.id);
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

        // Col 1: Pack meta + 9-dot ribbon (elevated high-contrast title styling)
        const metaTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const titleLine = metaTd.createDiv({ cls: "tpt-cc-title-line" });
        titleLine.createSpan({ cls: "tpt-cc-pack-title", text: `${pack.icon || "📦"} ${pack.name}` });
        titleLine.createSpan({ cls: "tpt-cc-item-id", text: `v${pack.version}` });
        titleLine.createSpan({
          cls: "tpt-cc-item-id",
          text: pack.origin === "builtin" ? "Built-In" : pack.origin === "vault" ? "Vault .md" : "Saved",
        });
        const isFullyInstalled = Boolean(isCurrentPack || (palMatches && (pack.objectives.length === 0 || objsMatch)));
        if (isFullyInstalled) {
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

        // Col 2: Palette (9) — true toggle: click ✓ Active to deactivate/restore prior palette
        const palTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const palBtn = palTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${palMatches ? "is-ok" : "is-missing"}`,
          text: palMatches ? "✓ Active" : "+ Install",
        });
        setObsTip(
          palBtn,
          palMatches
            ? "Active — click to deactivate this pack's palette and restore your previous palette (or defaults)"
            : "Install only this pack's 9-slot color palette (auto-snapshots current state)"
        );
        palBtn.addEventListener("click", async () => {
          if (palMatches) {
            const res = await this.plugin.deactivateStudyPack(pack, "palette");
            new Notice(
              res.restoredFromPriorSnapshot
                ? `↩ Deactivated “${pack.name}” palette and restored prior palette.`
                : `↩ Deactivated “${pack.name}” palette (reset to defaults; previous state snapshotted).`
            );
          } else {
            await this.plugin.installStudyPack(pack, "palette");
            new Notice(`🎨 Installed 9-slot palette from “${pack.name}” (previous state snapshotted — use ↩ Undo Last Install anytime).`);
          }
          await this.refreshDataAndRender({ rescanVault: false });
        });

        // Col 3: Objectives — true toggle: click ✓ Active (N) to deactivate/archive those pack objectives
        const objTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const objBtn = objTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${objsMatch ? "is-ok" : "is-missing"}`,
          text: objsMatch ? `✓ Active (${pack.objectives.length})` : `+ Install (${pack.objectives.length})`,
        });
        setObsTip(
          objBtn,
          objsMatch
            ? `Active — click to deactivate these ${pack.objectives.length} objective(s) from your workspace (auto-snapshots current state)`
            : `Install this pack's ${pack.objectives.length} Research Objective(s) (auto-snapshots current state)`
        );
        objBtn.addEventListener("click", async () => {
          if (objsMatch) {
            await this.plugin.deactivateStudyPack(pack, "objectives");
            new Notice(`○ Deactivated ${pack.objectives.length} objective(s) from “${pack.name}” (archived safely — ↩ Undo available).`);
          } else {
            await this.plugin.installStudyPack(pack, "objectives");
            const activeAfter = (this.plugin.settings.researchProfiles || []).filter((p) => p && !p.archived).length;
            new Notice(
              activeAfter > 6
                ? `🎯 Installed ${pack.objectives.length} objective(s) from “${pack.name}” (${activeAfter} active total — tip: unarm or archive prior pack objectives in Objectives if switching studies).`
                : `🎯 Installed ${pack.objectives.length} objective(s) from “${pack.name}” (↩ Undo available).`
            );
          }
          await this.refreshDataAndRender({ rescanVault: false });
        });

        // Col 4: Batch Defaults
        const curBd = this.plugin.getCurrentBatchDefaults();
        const bdMatches =
          curBd.layout === pack.batchDefaults.layout && curBd.theme === pack.batchDefaults.theme;
        const bdTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const bdBtn = bdTd.createEl("button", {
          cls: `tpt-cc-cell-pill ${bdMatches ? "is-ok" : "is-missing"}`,
          text: bdMatches ? "✓ Applied" : "+ Apply",
        });
        setObsTip(
          bdBtn,
          bdMatches
            ? `Already applied: layout=${pack.batchDefaults.layout}, theme=${pack.batchDefaults.theme}`
            : `Apply batch defaults: layout=${pack.batchDefaults.layout}, theme=${pack.batchDefaults.theme}`
        );
        bdBtn.addEventListener("click", async () => {
          if (bdMatches) {
            new Notice(`✓ Batch defaults from “${pack.name}” (${pack.batchDefaults.layout} · ${pack.batchDefaults.theme}) are already active.`);
            return;
          }
          await this.plugin.installStudyPack(pack, "batchDefaults");
          new Notice(`⚙️ Applied batch defaults from “${pack.name}”.`);
          await this.refreshDataAndRender({ rescanVault: false });
        });

        // Col 5: Vault .md — click + Save .md to save, click 🗑 Delete .md (when saved) to move note to Trash
        const vmTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
        const matchedVaultPack =
          pack.sourcePath
            ? { sourcePath: pack.sourcePath }
            : (this.vaultPacks || []).find(
                (vp) => vp && vp.sourcePath && String(vp.name || "").trim().toLowerCase() === String(pack.name || "").trim().toLowerCase()
              ) || null;
        const resolvedVaultPath = (matchedVaultPack && matchedVaultPack.sourcePath) || "";
        const hasVaultCopy = Boolean(resolvedVaultPath && this.app.vault.getAbstractFileByPath(resolvedVaultPath));
        const vmBtn = vmTd.createEl("button", {
          type: "button",
          cls: `tpt-cc-cell-pill ${hasVaultCopy ? "is-ok tpt-cc-pill-deletable" : "is-missing"}`,
          text: hasVaultCopy ? "✓ Saved · ✕" : "+ Save .md",
        });
        setObsTip(
          vmBtn,
          hasVaultCopy
            ? `Saved at ${resolvedVaultPath} — click to move this Methodology Pack .md note to Trash`
            : "Save a human-readable, reloadable Methodology Pack .md note into your objectives folder"
        );
        vmBtn.addEventListener("click", async () => {
          if (hasVaultCopy) {
            const existing = this.app.vault.getAbstractFileByPath(resolvedVaultPath);
            if (existing) {
              await this.app.fileManager.trashFile(existing);
              if (pack.sourcePath === resolvedVaultPath) pack.sourcePath = "";
              new Notice(`🗑 Moved Methodology Pack note to Trash: ${resolvedVaultPath}`);
            }
            await this.refreshDataAndRender({ rescanVault: true });
            return;
          }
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

        // Col 6: Row Actions (toggles cleanly between Install Full Pack and Uninstall Full Pack)
        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });

        const instBtn = actRow.createEl("button", {
          cls: isFullyInstalled
            ? "tpt-cc-mini-btn tpt-cc-btn-uninstall"
            : "tpt-cc-mini-btn tpt-cc-btn-accent",
          text: isFullyInstalled ? "✕ Uninstall Full Pack" : "Install Full Pack",
        });
        setObsTip(
          instBtn,
          isFullyInstalled
            ? "Deactivate & uninstall this active pack, restoring your previous palette & objectives (auto-snapshotted)"
            : "Atomically activate Palette, Research Objectives, and Batch Defaults (auto-snapshots current state first)"
        );
        instBtn.addEventListener("click", async () => {
          if (isFullyInstalled) {
            const res = await this.plugin.deactivateStudyPack(pack, "full");
            new Notice(
              res.restoredFromPriorSnapshot
                ? `↩ Uninstalled “${pack.name}” and restored your prior workspace state.`
                : `↩ Uninstalled “${pack.name}” (previous state snapshotted for 1-click restore).`
            );
          } else {
            await this.plugin.installStudyPack(pack, "full");
            const activeAfter = (this.plugin.settings.researchProfiles || []).filter((p) => p && !p.archived).length;
            new Notice(
              activeAfter > 6
                ? `📦 Installed full pack “${pack.name}” (${activeAfter} active objectives total — tip: archive or unarm prior objectives in Objectives, or click ↩ Undo Last Install anytime).`
                : `📦 Installed full pack “${pack.name}” (click ↩ Undo Last Install above anytime to roll back).`
            );
          }
          await this.refreshDataAndRender({ rescanVault: false });
        });

        const diffBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Diff" });
        setObsTip(diffBtn, "Compare this pack side-by-side against your active workspace and cherry-pick individual slots or objectives");
        diffBtn.addEventListener("click", () => {
          this.loadDiffFromParsed(pack);
          this.shareSubTab = "diff";
          this.activeTab = "share";
          this.render();
        });

        const shBtn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: "Share 📤" });
        shBtn.addEventListener("click", () => {
          this.shareTargetKey = `pack:${pack.id}`;
          this.shareSubTab = "builder";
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

    // ── TAB 3: INTERACTIVE TAXONOMY PALETTE STUDIO & SUITE SYNC ──────────────

    async commitActivePaletteSlots(nextSlots, { notice = "" } = {}) {
      const clean = CommandCenterCore.normalizePaletteSlots(nextSlots);
      await this.plugin.applyPaletteLocally(clean);
      this.plugin.notifyCommandCenterChanged("palette-studio-edit");
      if (notice) new Notice(notice);
      this.render();
    }

    renderPalettesTab(container, savedPalettes, driftInfo) {
      const topBar = container.createDiv({ cls: "tpt-cc-filter-bar" });
      const leftBtns = topBar.createDiv({ cls: "tpt-cc-btn-row" });

      const newPalBtn = leftBtns.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: "✨ + New / Build Palette",
      });
      setObsTip(newPalBtn, "Create a new custom or compact purpose-built palette right inside Palette Studio");
      newPalBtn.addEventListener("click", () => {
        this.showNewPaletteBar = !this.showNewPaletteBar;
        if (this.showNewPaletteBar) this.showSavePaletteBar = false;
        this.render();
      });

      const savePalBtn = leftBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "💾 Save Active Palette" });
      setObsTip(savePalBtn, "Save a snapshot of your current Active Codebook into the Saved Palettes list");
      savePalBtn.addEventListener("click", () => {
        this.showSavePaletteBar = !this.showSavePaletteBar;
        if (this.showSavePaletteBar) this.showNewPaletteBar = false;
        this.render();
      });

      const broadcastAllBtn = leftBtns.createEl("button", {
        type: "button",
        cls: "mod-cta tpt-cc-mini-btn",
        text: "Broadcast Active Palette → Suite",
      });
      setObsTip(broadcastAllBtn, "Push active color palette (including custom order & parked swatches) atomically to Note-Taker, Taxonomy Triage & Constellation");
      broadcastAllBtn.addEventListener("click", async () => {
        const n = await this.plugin.broadcastPaletteToSuite(this.plugin.resolveActiveTaxonomy().slots);
        new Notice(`🎨 Broadcast active taxonomy palette to ${n} suite plugin(s).`);
        this.render();
      });

      const expMdBtn = leftBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Export .md" });
      expMdBtn.addEventListener("click", () => this.plugin.exportPaletteCodebookMarkdown({ openAfter: true }));

      const expQdcBtn = leftBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Export .qdc" });
      expQdcBtn.addEventListener("click", () => this.plugin.exportRefiQdaCodebookQdc());

      const copyJsonBtn = leftBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Copy .json" });
      copyJsonBtn.addEventListener("click", () => this.plugin.copyPaletteJson(copyJsonBtn));

      // 1-Click Undo Delete Banner for Saved Palettes
      if (this.deletedPaletteUndo && this.deletedPaletteUndo.palette) {
        const undoBar = container.createDiv({ cls: "tpt-cc-callout tpt-cc-undo-banner" });
        const undoLeft = undoBar.createDiv({ cls: "tpt-cc-title-line" });
        undoLeft.createEl("strong", { text: `🗑️ Deleted saved palette “${this.deletedPaletteUndo.palette.name}”` });
        undoLeft.createSpan({ cls: "tpt-cc-muted", text: " — Recover it in 1 click:" });
        const undoBtns = undoBar.createDiv({ cls: "tpt-cc-btn-row" });
        const undoBtn = undoBtns.createEl("button", {
          type: "button",
          cls: "mod-cta tpt-cc-mini-btn",
          text: "↩ Undo Delete",
        });
        undoBtn.addEventListener("click", async () => {
          const restored = this.deletedPaletteUndo.palette;
          this.plugin.settings.savedPalettes = CommandCenterCore.upsertSavedPalette(
            this.plugin.settings.savedPalettes,
            restored
          );
          this.deletedPaletteUndo = null;
          await this.plugin.saveSettings();
          new Notice(`↩ Restored saved palette “${restored.name}”.`);
          this.render();
        });
        const dismissUndo = undoBtns.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Dismiss" });
        dismissUndo.addEventListener("click", () => {
          this.deletedPaletteUndo = null;
          this.render();
        });
      }

      // Inline New / Build Custom Palette Builder Bar
      if (this.showNewPaletteBar) {
        const bar = container.createDiv({ cls: "tpt-cc-callout tpt-cc-new-palette-bar" });
        bar.createDiv({
          cls: "tpt-cc-field-label",
          text: "✨ Build New Custom Palette (saves & activates immediately for inline editing below)",
        });
        const row = bar.createDiv({ cls: "tpt-cc-save-bar" });
        const nameIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input",
          placeholder: "New Palette name (e.g., Dissertation 5-Color Coding)",
        });
        const templateSel = mountCcAvionicsSelect(row, {
          app: this.app,
          compact: true,
          heading: "PALETTE BASELINE TEMPLATE",
          value: "clone",
          options: [
            { value: "clone", label: "Start from Active Codebook" },
            { value: "default9", label: "Academic 9-Slot Defaults" },
            { value: "compact5", label: "Purpose-Built 5-Slot (4 parked)" },
            { value: "minimal4", label: "Minimal 4-Slot (5 parked)" },
          ],
        });
        const descIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input tpt-cc-flex-grow",
          placeholder: "Optional purpose / study note…",
        });
        const buildBtn = row.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "Create & Edit" });
        buildBtn.addEventListener("click", async () => {
          const name = String(nameIn.value || "").trim();
          if (!name) {
            new Notice("Give your new custom palette a title first.");
            return;
          }
          const tpl = templateSel.value;
          const activeTaxNow = this.plugin.resolveActiveTaxonomy();
          let baseSlots =
            tpl === "clone"
              ? CommandCenterCore.normalizePaletteSlots(activeTaxNow.slots)
              : CommandCenterCore.normalizePaletteSlots(CommandCenterCore.DEFAULT_SLOTS);
          if (tpl === "compact5") {
            baseSlots = baseSlots.map((s, i) => Object.assign({}, s, { enabled: i < 5 }));
          } else if (tpl === "minimal4") {
            baseSlots = baseSlots.map((s, i) => Object.assign({}, s, { enabled: i < 4 }));
          }
          this.plugin.settings.savedPalettes = CommandCenterCore.upsertSavedPalette(
            this.plugin.settings.savedPalettes,
            { name, description: descIn.value, slots: baseSlots }
          );
          await this.plugin.applyPaletteLocally(baseSlots);
          await this.plugin.saveSettings();
          this.showNewPaletteBar = false;
          new Notice(`✨ Created & activated custom palette “${name}” — edit colors, names, keywords & order below.`);
          this.render();
        });
        const cancelNew = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Cancel" });
        cancelNew.addEventListener("click", () => {
          this.showNewPaletteBar = false;
          this.render();
        });
      }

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
        const okBtn = row.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "Save Palette" });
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
        const cancelSave = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Cancel" });
        cancelSave.addEventListener("click", () => {
          this.showSavePaletteBar = false;
          this.render();
        });
      }

      const activeTax = this.plugin.resolveActiveTaxonomy();
      const activeNormSlots = CommandCenterCore.normalizePaletteSlots(activeTax.slots);
      const peers = this.plugin.getSuitePalettePeers();

      const paletteRows = [
        {
          id: "__active__",
          name: "Active Workspace Palette",
          description: `Source: ${activeTax.source}`,
          slots: activeNormSlots,
          isActive: true,
        },
        ...savedPalettes.map((p) => Object.assign({}, p, { isActive: false })),
      ];

      const wrap = container.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Palette (Active Color Ribbon)" });
      for (const peer of peers) {
        hr.createEl("th", { text: peer.name });
      }
      hr.createEl("th", { text: "Row actions" });

      const tbody = table.createEl("tbody");
      for (const row of paletteRows) {
        const tr = tbody.createEl("tr");
        const rowSlots = CommandCenterCore.normalizePaletteSlots(row.slots);
        const rowActiveCount = rowSlots.filter((s) => s.enabled !== false).length;
        const rowDrift = CommandCenterCore.computeSuitePaletteDrift(rowSlots, peers);

        const metaTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const tl = metaTd.createDiv({ cls: "tpt-cc-title-line" });
        tl.createSpan({ cls: "tpt-cc-item-name", text: row.name });
        if (row.isActive) {
          tl.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-ok", text: `Active (${rowActiveCount}/9)` });
        } else {
          tl.createSpan({ cls: "tpt-cc-item-id", text: `${rowActiveCount} active` });
        }
        if (rowDrift.driftedCount > 0) {
          const dd = tl.createSpan({ cls: "tpt-cc-dot-drift" });
          setObsTip(dd, `${rowDrift.driftedCount} installed suite plugin(s) differ from this palette`);
        }
        const ribLine = metaTd.createDiv({ cls: "tpt-cc-pack-sub" });
        this.makeDotRibbon(ribLine, rowSlots.filter((s) => s.enabled !== false));

        for (const peerRes of rowDrift.peers) {
          const td = tr.createEl("td", { cls: "tpt-cc-status-cell" });
          if (peerRes.status === "missing") {
            td.createSpan({ cls: "tpt-cc-cell-pill is-excluded", text: "○ Not installed" });
          } else if (peerRes.status === "synced") {
            td.createSpan({ cls: "tpt-cc-cell-pill is-ok", text: "✓ Synced" });
          } else {
            const btn = td.createEl("button", {
              type: "button",
              cls: "tpt-cc-cell-pill is-outdated",
              text: `↻ Drift (${peerRes.driftedSlots.length})`,
            });
            setObsTip(
              btn,
              `Differs on slot(s): ${peerRes.driftedSlots.join(", ")}. Click to push this palette to ${peerRes.name}.`
            );
            btn.addEventListener("click", async () => {
              await this.plugin.broadcastPaletteToSuite(rowSlots, { targetPluginId: peerRes.id });
              new Notice(`Synced palette to ${peerRes.name}.`);
              this.render();
            });
          }
        }

        const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
        const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });

        const bBtn = actRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Broadcast →" });
        setObsTip(bBtn, "Make active and push to all installed Aporia Atelier plugins");
        bBtn.addEventListener("click", async () => {
          const n = await this.plugin.broadcastPaletteToSuite(rowSlots);
          new Notice(`🎨 Broadcast “${row.name}” across ${n} suite plugin(s).`);
          this.render();
        });

        if (!row.isActive) {
          const loadBtn = actRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Edit" });
          setObsTip(loadBtn, `Load “${row.name}” into the Active Codebook editor below`);
          loadBtn.addEventListener("click", async () => {
            await this.commitActivePaletteSlots(rowSlots, {
              notice: `🎨 Loaded “${row.name}” into Active Codebook Studio below.`,
            });
          });

          const delBtn = actRow.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-btn-danger",
            text: "×",
          });
          setObsTip(delBtn, `Delete saved palette “${row.name}” (1-click ↩ Undo Delete available)`);
          delBtn.addEventListener("click", async () => {
            this.deletedPaletteUndo = {
              palette: JSON.parse(JSON.stringify(row)),
              deletedAt: Date.now(),
            };
            this.plugin.settings.savedPalettes = CommandCenterCore.removeSavedPalette(
              this.plugin.settings.savedPalettes,
              row.id
            );
            await this.plugin.saveSettings();
            new Notice(`Deleted saved palette “${row.name}” — click ↩ Undo Delete to restore.`);
            this.render();
          });
        }
      }

      // ── Interactive Active Codebook Studio + Left Parked Swatches Tray ─────
      const activeSlots = activeNormSlots.filter((s) => s.enabled !== false);
      const parkedSlots = activeNormSlots.filter((s) => s.enabled === false);

      const studioWrap = container.createDiv({ cls: "tpt-cc-palette-studio-wrap tpt-cc-mt-12" });
      const studioHead = studioWrap.createDiv({ cls: "tpt-cc-palette-studio-head" });
      const shLeft = studioHead.createDiv({ cls: "tpt-cc-title-line" });
      shLeft.createEl("h3", {
        cls: "tpt-cc-card-title",
        text: `Active Codebook Studio (${activeSlots.length} Active${parkedSlots.length ? ` · ${parkedSlots.length} Parked` : ""})`,
      });
      shLeft.createSpan({
        cls: "tpt-cc-muted",
        text: "Click any dot for color picker · Click Name or Keywords to edit inline · Drag cards to reorder or park on left",
      });
      const shRight = studioHead.createDiv({ cls: "tpt-cc-btn-row" });
      if (parkedSlots.length > 0) {
        const restoreAllBtn = shRight.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: `↺ Restore All (${parkedSlots.length})`,
        });
        setObsTip(restoreAllBtn, "Move all parked swatches back into the Active Codebook");
        restoreAllBtn.addEventListener("click", async () => {
          const allOn = activeNormSlots.map((s) => Object.assign({}, s, { enabled: true }));
          await this.commitActivePaletteSlots(allOn, { notice: "↺ Restored all 9 swatches to Active Codebook." });
        });
      }

      const studioGrid = studioWrap.createDiv({ cls: "tpt-cc-palette-studio-layout" });

      // LEFT: Parked Swatches Dropzone & Restore Tray
      const parkedTray = studioGrid.createDiv({
        cls: `tpt-cc-parked-tray${parkedSlots.length ? " has-parked" : ""}`,
      });
      const ptHead = parkedTray.createDiv({ cls: "tpt-cc-parked-head" });
      ptHead.createSpan({ cls: "tpt-cc-field-label", text: `🅿️ Parked Swatches (${parkedSlots.length})` });
      parkedTray.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        parkedTray.addClass("is-drag-over");
      });
      parkedTray.addEventListener("dragleave", () => parkedTray.removeClass("is-drag-over"));
      parkedTray.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        parkedTray.removeClass("is-drag-over");
        const fromNum = ev.dataTransfer?.getData("text/plain") || this.draggingSlotNum;
        this.draggingSlotNum = "";
        if (!fromNum) return;
        const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, fromNum, false);
        if (!res.changed && res.reason) {
          new Notice(res.reason);
          return;
        }
        if (res.changed) {
          await this.commitActivePaletteSlots(res.slots, { notice: `🅿️ Parked Slot ${fromNum} — drag it back anytime.` });
        }
      });

      if (!parkedSlots.length) {
        parkedTray.createDiv({
          cls: "tpt-cc-parked-empty",
          text: "Drag any card here (or click × on a card) to build a smaller purpose-built palette. Drag parked swatches back right anytime.",
        });
      } else {
        const ptList = parkedTray.createDiv({ cls: "tpt-cc-parked-list" });
        for (const ps of parkedSlots) {
          const chip = ptList.createDiv({ cls: "tpt-cc-parked-card", attr: { draggable: "true" } });
          setCssVar(chip, "--tpt-cc-dot-color", ps.hex);
          chip.addEventListener("dragstart", (ev) => {
            this.draggingSlotNum = ps.num;
            chip.addClass("is-dragging");
            try { ev.dataTransfer?.setData("text/plain", ps.num); } catch (_) {}
          });
          chip.addEventListener("dragend", () => {
            chip.removeClass("is-dragging");
            this.draggingSlotNum = "";
          });

          const pTop = chip.createDiv({ cls: "tpt-cc-parked-row" });
          this.makeDotEl(pTop, ps.hex);
          pTop.createSpan({ cls: "tpt-cc-item-name", text: ps.name });
          const addBackBtn = pTop.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-parked-restore",
            text: "+ Add",
          });
          setObsTip(addBackBtn, `Restore “${ps.name}” back into the Active Codebook (or drag it over)`);
          addBackBtn.addEventListener("click", async () => {
            const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, ps.num, true);
            if (res.changed) {
              await this.commitActivePaletteSlots(res.slots, { notice: `✓ Restored “${ps.name}” to Active Codebook.` });
            }
          });
          if (ps.label) {
            chip.createDiv({ cls: "tpt-cc-parked-sub", text: ps.label });
          }
        }
      }

      // RIGHT: Active Interactive Codebook Cards Grid (Drag-to-Reorder + Drag-in from Parked + Inline Click-to-Edit!)
      const slotGrid = studioGrid.createDiv({ cls: "tpt-cc-slot-grid tpt-cc-interactive-slot-grid" });
      slotGrid.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        slotGrid.addClass("is-grid-drop-active");
      });
      slotGrid.addEventListener("dragleave", (ev) => {
        if (!slotGrid.contains(ev.relatedTarget)) slotGrid.removeClass("is-grid-drop-active");
      });
      slotGrid.addEventListener("drop", async (ev) => {
        slotGrid.removeClass("is-grid-drop-active");
        // Only handle drops directly onto empty grid space (card-level drop handles positional insertion)
        if (ev.target && ev.target.closest && ev.target.closest(".tpt-cc-slot-card")) return;
        ev.preventDefault();
        const fromNum = ev.dataTransfer?.getData("text/plain") || this.draggingSlotNum;
        this.draggingSlotNum = "";
        if (!fromNum) return;
        const srcSlot = activeNormSlots.find((x) => x.num === fromNum);
        if (srcSlot && srcSlot.enabled === false) {
          const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, fromNum, true);
          if (res.changed) {
            await this.commitActivePaletteSlots(res.slots, { notice: `✓ Restored “${srcSlot.name}” to Active Codebook.` });
          }
        }
      });

      activeSlots.forEach((s, activeIdx) => {
        const card = slotGrid.createDiv({
          cls: "tpt-cc-slot-card tpt-cc-interactive-slot-card",
          attr: { draggable: "true" },
        });
        setCssVar(card, "--tpt-cc-slot-accent", s.hex);

        card.addEventListener("dragstart", (ev) => {
          if (ev.target && ["INPUT", "TEXTAREA"].includes(ev.target.tagName)) {
            ev.preventDefault();
            return;
          }
          this.draggingSlotNum = s.num;
          card.addClass("is-dragging");
          try { ev.dataTransfer?.setData("text/plain", s.num); } catch (_) {}
        });
        card.addEventListener("dragend", () => {
          card.removeClass("is-dragging");
          this.draggingSlotNum = "";
        });
        card.addEventListener("dragover", (ev) => {
          ev.preventDefault();
          if (this.draggingSlotNum && this.draggingSlotNum !== s.num) {
            card.addClass("is-drag-over");
          }
        });
        card.addEventListener("dragleave", () => card.removeClass("is-drag-over"));
        card.addEventListener("drop", async (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          card.removeClass("is-drag-over");
          const fromNum = ev.dataTransfer?.getData("text/plain") || this.draggingSlotNum;
          this.draggingSlotNum = "";
          if (!fromNum || fromNum === s.num) return;
          const res = CommandCenterCore.reorderPaletteSlots(activeNormSlots, fromNum, s.num, { forceEnable: true });
          if (res.changed) {
            await this.commitActivePaletteSlots(res.slots, { notice: "🎨 Updated Active Codebook order (Alt+1..9 synced)." });
          }
        });

        const top = card.createDiv({ cls: "tpt-cc-slot-card-top" });
        const topLeft = top.createDiv({ cls: "tpt-cc-title-line" });

        const grip = topLeft.createSpan({ cls: "tpt-cc-drag-grip", text: "⋮⋮" });
        setObsTip(grip, "Drag card to reorder palette slots (or drag to Parked Swatches on the left)");

        // Clickable true-color dot with native <input type="color"> picker
        const dotLabel = topLeft.createEl("label", { cls: "tpt-cc-color-dot-picker" });
        setObsTip(dotLabel, `Click to pick a custom color for Slot ${s.num} (${s.hex})`);
        this.makeDotEl(dotLabel, s.hex, "tpt-cc-dot-lg");
        const colorIn = dotLabel.createEl("input", {
          type: "color",
          cls: "tpt-cc-sr-color-input",
        });
        colorIn.value = CommandCenterCore.validHex(s.hex, "#FFD400");
        colorIn.addEventListener("change", async () => {
          const res = CommandCenterCore.updatePaletteSlotFields(activeNormSlots, s.num, { hex: colorIn.value });
          if (res.changed) {
            await this.commitActivePaletteSlots(res.slots);
          }
        });

        topLeft.createSpan({ cls: "tpt-cc-item-id", text: `Slot ${s.num}` });
        topLeft.createSpan({ cls: "tpt-cc-item-id", text: s.hex });

        // Top-right micro controls: ← / → reorder & × Park Swatch
        const cardTools = top.createDiv({ cls: "tpt-cc-slot-card-tools" });
        if (activeIdx > 0) {
          const prevSlot = activeSlots[activeIdx - 1];
          const mvL = cardTools.createEl("button", { type: "button", cls: "tpt-cc-slot-micro-btn", text: "←" });
          setObsTip(mvL, "Move slot earlier");
          mvL.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            const res = CommandCenterCore.reorderPaletteSlots(activeNormSlots, s.num, prevSlot.num);
            if (res.changed) await this.commitActivePaletteSlots(res.slots);
          });
        }
        if (activeIdx < activeSlots.length - 1) {
          const nextSlot = activeSlots[activeIdx + 1];
          const mvR = cardTools.createEl("button", { type: "button", cls: "tpt-cc-slot-micro-btn", text: "→" });
          setObsTip(mvR, "Move slot later");
          mvR.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            const res = CommandCenterCore.reorderPaletteSlots(activeNormSlots, nextSlot.num, s.num);
            if (res.changed) await this.commitActivePaletteSlots(res.slots);
          });
        }
        const parkBtn = cardTools.createEl("button", {
          type: "button",
          cls: "tpt-cc-slot-micro-btn is-park",
          text: "×",
        });
        setObsTip(parkBtn, `Remove “${s.name}” from active codebook into Parked Swatches on the left`);
        parkBtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, s.num, false);
          if (!res.changed && res.reason) {
            new Notice(res.reason);
            return;
          }
          if (res.changed) {
            await this.commitActivePaletteSlots(res.slots, { notice: `🅿️ Parked “${s.name}” on the left tray — drag back anytime.` });
          }
        });

        // Row 2: Dedicated full-width inline editable slot name for uniform 2-col & 3-col rhythm
        const nameRow = card.createDiv({ cls: "tpt-cc-slot-card-name-row" });
        const isEditingName = this.editingSlotTarget && this.editingSlotTarget.num === s.num && this.editingSlotTarget.field === "name";
        if (isEditingName) {
          const nameIn = nameRow.createEl("input", {
            type: "text",
            cls: "tpt-cc-input tpt-cc-slot-inline-input",
            value: s.name,
          });
          const commitName = async () => {
            const val = String(nameIn.value || "").trim();
            this.editingSlotTarget = null;
            if (val && val !== s.name) {
              const res = CommandCenterCore.updatePaletteSlotFields(activeNormSlots, s.num, { name: val });
              if (res.changed) {
                await this.commitActivePaletteSlots(res.slots);
                return;
              }
            }
            this.render();
          };
          nameIn.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") { ev.preventDefault(); commitName(); }
            else if (ev.key === "Escape") { this.editingSlotTarget = null; this.render(); }
          });
          nameIn.addEventListener("blur", commitName);
          setTimeout(() => { nameIn.focus(); nameIn.select(); }, 10);
        } else {
          const nameSpan = nameRow.createSpan({ cls: "tpt-cc-item-name tpt-cc-editable-text", text: s.name });
          setObsTip(nameSpan, "Click to rename this color slot inline");
          nameSpan.addEventListener("click", (ev) => {
            ev.stopPropagation();
            this.editingSlotTarget = { num: s.num, field: "name" };
            this.render();
          });
        }

        // Inline Click-to-Edit Semantic Meaning / Keywords
        const isEditingLabel = this.editingSlotTarget && this.editingSlotTarget.num === s.num && this.editingSlotTarget.field === "label";
        if (isEditingLabel) {
          const lblIn = card.createEl("input", {
            type: "text",
            cls: "tpt-cc-input tpt-cc-slot-inline-desc",
            placeholder: "Type keywords or semantic meaning (e.g., Main thesis, core claim, key terms)…",
            value: s.label || "",
          });
          const commitLabel = async () => {
            const val = String(lblIn.value || "").trim();
            this.editingSlotTarget = null;
            if (val !== (s.label || "")) {
              const res = CommandCenterCore.updatePaletteSlotFields(activeNormSlots, s.num, { label: val });
              if (res.changed) {
                await this.commitActivePaletteSlots(res.slots);
                return;
              }
            }
            this.render();
          };
          lblIn.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") { ev.preventDefault(); commitLabel(); }
            else if (ev.key === "Escape") { this.editingSlotTarget = null; this.render(); }
          });
          lblIn.addEventListener("blur", commitLabel);
          setTimeout(() => { lblIn.focus(); lblIn.setSelectionRange(lblIn.value.length, lblIn.value.length); }, 10);
        } else {
          const descEl = card.createDiv({
            cls: "tpt-cc-item-desc tpt-cc-editable-desc",
            text: s.label || "+ Click to add keywords or semantic meaning…",
          });
          setObsTip(descEl, "Click directly inside this card to add or edit keywords / semantic meaning");
          descEl.addEventListener("click", (ev) => {
            ev.stopPropagation();
            this.editingSlotTarget = { num: s.num, field: "label" };
            this.render();
          });
        }
      });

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
      this.diffBundledChronicleMd = parsedIncoming && parsedIncoming.bundledChronicleMd ? String(parsedIncoming.bundledChronicleMd) : "";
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
      const allShareAssets = Array.isArray(this.researchAssets) ? this.researchAssets : [];
      const ing = this.shareCart.ingredients;
      const packSum = this.getPackSummary();
      const cartCounts = CommandCenterCore.countShareKitCartItems(this.shareCart, {
        assets: allShareAssets,
        recordedChronicleLevels: this.getRecordedChronicleLevelCodes(),
      });

      // Recessed 3-Sub-Tab Navigation Bar
      const subNavShell = container.createDiv({ cls: "tpt-cc-chart-tabs-shell tpt-cc-subtab-shell" });
      subNavShell.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: "PACKAGE & SHARE CONSOLE CHANNELS" });
      const subTabsRow = subNavShell.createDiv({ cls: "tpt-cc-chart-tabs", attr: { role: "tablist" } });
      const subTabs = [
        { id: "builder", label: `📦 6-Bay Package Builder${cartCounts.totalStagedCount > 0 ? ` (${cartCounts.totalStagedCount})` : ""}` },
        { id: "diff", label: `🔀 Co-Author Diff & Merge${this.diffResult ? " ●" : ""}` },
        { id: "methods", label: "📝 Methods Boilerplate" },
      ];
      for (const st of subTabs) {
        const isAct = this.shareSubTab === st.id;
        const sb = subTabsRow.createEl("button", {
          type: "button",
          cls: `tpt-cc-chart-tab${isAct ? " is-active" : ""}`,
          text: st.label,
          attr: { role: "tab", "aria-selected": isAct ? "true" : "false" },
        });
        sb.addEventListener("click", () => {
          this.shareSubTab = st.id;
          this.render();
        });
      }

      if (this.shareSubTab === "builder") {
        const shareCard = container.createDiv({ cls: "tpt-cc-card tpt-cc-pb-card" });
        const uiTheme = this.getUiThemeMode();
        const stagedAssets = allShareAssets.filter((a) => this.selectedAssetIds.has(a.id));
        const availableAssets = allShareAssets.filter((a) => !this.selectedAssetIds.has(a.id));
        const liveQualCb = this.getLiveQualitativeCodebookForShare();
        const treeDate = new Date().toISOString().slice(0, 10);
        const previewChronicleFiles = this.buildChronicleFilesForShare(treeDate);
        const previewTree = CommandCenterCore.buildShareKitZipPreviewTree(sharePack, {
          dateISO: treeDate,
          includeObjectives: ing.includeObjectives,
          includeQdc: ing.includeQdc,
          includeHtml: ing.includeHtml,
          includeJson: ing.includeJson,
          includeMethodsBoilerplate: ing.includeMethodsBoilerplate,
          extraPacks: this.getResolvedShareExtraPacks(),
          includeNlmPrompts: ing.includeNlmPrompts,
          selectedAssets: ing.includeAssets ? stagedAssets : [],
          includeExecutivePoster: ing.includeExecutivePoster,
          includeOledBrief: ing.includeOledBrief,
          includePrismaFunnel: ing.includePrismaFunnel,
          includeStudyChronicle: ing.includeStudyChronicle,
          includeChronicleSlices: ing.includeChronicleSlices,
          chronicleSliceLevels: this.shareCart.chronicleSliceLevels || [],
          chronicleFiles: previewChronicleFiles,
          qualitativeCodebook: ing.includeQdc ? liveQualCb : null,
        });

        let extraScrubCount = 0;
        let blockedIrbCount = 0;
        try {
          if (ing.includeNlmPrompts) {
            for (const prm of this.buildAllLiveNotebookLMPrompts().prompts || []) {
              extraScrubCount += CommandCenterCore.scrubForColleagueShare(String(prm.text || ""), { vaultName }).strippedCount;
            }
          }
          for (const cf of previewChronicleFiles) {
            if (typeof cf.textContent === "string") {
              extraScrubCount += CommandCenterCore.scrubForColleagueShare(cf.textContent, { vaultName }).strippedCount;
            }
          }
          for (const sid of this.selectedAssetIds) {
            if (typeof CommandCenterCore.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(sid)) {
              blockedIrbCount++;
            }
          }
        } catch (_) {}
        const totalPreFlightScrubs = privacy.strippedCount + extraScrubCount;

        // Probe live IRB fail-closed key status asynchronously and re-render once if state changes
        if (
          typeof AporiaPipelineGuideUI !== "undefined" &&
          typeof AporiaPipelineGuideUI.loadObsidianIrbShieldFailClosed === "function" &&
          !this._probingIrbStatus
        ) {
          this._probingIrbStatus = true;
          Promise.resolve(AporiaPipelineGuideUI.loadObsidianIrbShieldFailClosed(this.app))
            .then((st) => {
              this._probingIrbStatus = false;
              const nextState = st && st.corruptError
                ? { status: "corrupt", tokenCount: 0, error: String(st.corruptError) }
                : st && st.active && st.tokenCount > 0
                ? { status: "active", tokenCount: Number(st.tokenCount) || 0, error: "" }
                : { status: "clear", tokenCount: 0, error: "" };
              const prev = this._cachedIrbStatus || { status: "clear", tokenCount: 0, error: "" };
              this._cachedIrbStatus = nextState;
              if (
                !this._closed &&
                this.activeTab === "share" &&
                (prev.status !== nextState.status || prev.tokenCount !== nextState.tokenCount || prev.error !== nextState.error)
              ) {
                this.render();
              }
            })
            .catch(() => {
              this._probingIrbStatus = false;
            });
        }
        const irbLive = this._cachedIrbStatus || { status: "clear", tokenCount: 0, error: "" };
        const singleArtifactPreview =
          this.shareFormat === "qdc"
            ? (() => {
                const xml = CommandCenterCore.buildRefiQdaCodebookQDC(privacy.scrubbed, {
                  triageCore: TriageCore,
                  qualitativeCodebook: liveQualCb,
                });
                const codeCnt = 9 + Number((liveQualCb && liveQualCb.codeCount) || 0);
                return {
                  ext: ".qdc",
                  fileName: `Codebook_CAQDAS_${treeDate}.qdc`,
                  lcd: `1 FILE · .QDC · ${codeCnt} CODES (~${CommandCenterCore.formatBytesHuman(xml.length)})`,
                  kicker: `SINGLE-ARTIFACT OUTPUT · REFI-QDA 1.0 XML CODEBOOK (${codeCnt} CODES)`,
                  content: xml,
                };
              })()
            : this.shareFormat === "html"
            ? (() => {
                const htmlStr = CommandCenterCore.buildColleagueHandoutHTML(privacy.scrubbed, { triageCore: TriageCore });
                return {
                  ext: ".html",
                  fileName: `Methodology_Handout_${treeDate}.html`,
                  lcd: `1 FILE · OLED .HTML (~${CommandCenterCore.formatBytesHuman(htmlStr.length)})`,
                  kicker: "SINGLE-ARTIFACT OUTPUT · ZERO-INSTALL STANDALONE OLED METHODOLOGY HANDOUT",
                  content: htmlStr,
                };
              })()
            : this.shareFormat === "md"
            ? (() => {
                const mdStr = CommandCenterCore.formatStudyPackMD(privacy.scrubbed, { triageCore: TriageCore });
                return {
                  ext: ".md",
                  fileName: `Methodology_Pack_${treeDate}.md`,
                  lcd: `1 FILE · PACK .MD (~${CommandCenterCore.formatBytesHuman(mdStr.length)})`,
                  kicker: "SINGLE-ARTIFACT OUTPUT · RELOADABLE MARKDOWN METHODOLOGY PACK",
                  content: mdStr,
                };
              })()
            : null;

        // ── 1. Avionics Payload & 6-Bay Readiness Annunciator Deck ──────────
        const cockpit = shareCard.createDiv({ cls: "tpt-cc-pb-cockpit" });
        const cockpitTop = cockpit.createDiv({ cls: "tpt-cc-pb-cockpit-top" });
        const gaugeHost = cockpitTop.createDiv({ cls: "tpt-cc-pb-gauge" });
        if (typeof CommandCenterCore.renderPackageBuilderTelemetrySVG === "function") {
          const svgTreeArg = singleArtifactPreview
            ? {
                totalFiles: 1,
                estimatedSizeLabel: CommandCenterCore.formatBytesHuman(singleArtifactPreview.content.length),
                folders: [{ id: "codebook", files: [{ name: singleArtifactPreview.fileName, sizeBytes: singleArtifactPreview.content.length }] }],
              }
            : previewTree;
          appendSvgNodeSafely(
            gaugeHost,
            CommandCenterCore.renderPackageBuilderTelemetrySVG(svgTreeArg, {
              theme: uiTheme,
              strippedCount: totalPreFlightScrubs,
              blockedIrbCount,
              irbStatus: irbLive.status,
              irbTokenCount: irbLive.tokenCount,
            })
          );
        }

        const baysCol = cockpitTop.createDiv({ cls: "tpt-cc-pb-bays-col" });
        const baysHead = baysCol.createDiv({ cls: "tpt-cc-pb-bays-head" });
        baysHead.createSpan({
          cls: "tpt-cc-chart-tabs-kicker",
          text: singleArtifactPreview
            ? singleArtifactPreview.kicker
            : "6-BAY ARCHIVE TELEMETRY · CLICK ANY BAY TO INSPECT MANIFEST",
        });
        baysHead.createSpan({
          cls: "tpt-cc-pb-mass-lcd",
          text: singleArtifactPreview
            ? singleArtifactPreview.lcd
            : `${previewTree.totalFiles} FILES · ~${previewTree.estimatedSizeLabel}`,
        });

        const baysGrid = baysCol.createDiv({ cls: "tpt-cc-pb-bays-grid" });
        const bayMeta = [
          { num: "01", short: "CODEBOOK", id: "codebook" },
          { num: "02", short: "OBJECTIVES", id: "objectives" },
          { num: "03", short: "PROMPTS", id: "prompts" },
          { num: "04", short: "STUDIES", id: "studies" },
          { num: "05", short: "ANALYTICS", id: "analytics" },
          { num: "06", short: "CHRONICLE", id: "chronicle" },
        ];
        const syncMockBtnText = (el, txt) => {
          if (el && Object.prototype.hasOwnProperty.call(el, "textContent") && !el.textContent) {
            el.textContent = txt;
          }
        };
        for (const bm of bayMeta) {
          const folder = previewTree.folders.find((f) => f.id === bm.id) || { files: [], path: `/${bm.num}_${bm.short}/` };
          const fCnt = folder.files.length;
          const isBay4Excluded = bm.id === "studies" && stagedAssets.length > 0 && !ing.includeAssets;
          const bayBytes = folder.files.reduce((acc, fi) => acc + Number(fi.sizeBytes || 0), 0);
          const bayBtn = baysGrid.createEl("button", {
            type: "button",
            cls: `tpt-cc-pb-bay-lamp${isBay4Excluded ? " is-excluded" : fCnt > 0 ? " is-armed" : " is-standby"}`,
          });
          setObsTip(
            bayBtn,
            isBay4Excluded
              ? `${folder.path} — ⚠ Bay 04 is OFF (${stagedAssets.length} staged cart item(s) excluded from .zip). Click to inspect manifest or toggle BAY 04 ON below.`
              : `${folder.path} — ${fCnt} file(s)${bayBytes > 0 ? ` (~${CommandCenterCore.formatBytesHuman(bayBytes)})` : ""}. Click to inspect in .zip Flight Manifest.`
          );
          const bTop = bayBtn.createDiv({ cls: "tpt-cc-pb-bay-top" });
          bTop.createSpan({ cls: `tpt-cc-pb-led${isBay4Excluded ? " is-amber" : ""}` });
          bTop.createSpan({ cls: "tpt-cc-pb-bay-num", text: `BAY ${bm.num}` });
          bayBtn.createDiv({ cls: "tpt-cc-pb-bay-name", text: bm.short });
          const bCntLabel = isBay4Excluded
            ? `⚠ ${stagedAssets.length} excl.`
            : fCnt > 0
            ? `${fCnt} file${fCnt === 1 ? "" : "s"}`
            : "STANDBY";
          bayBtn.createDiv({
            cls: "tpt-cc-pb-bay-cnt",
            text: bCntLabel,
          });
          syncMockBtnText(bayBtn, `BAY ${bm.num} ${bm.short} ${bCntLabel}`);
          bayBtn.addEventListener("click", () => {
            const bodyScroll = this.contentEl?.querySelector?.(".tpt-cc-body-scroll");
            const prevBodyTop = bodyScroll ? bodyScroll.scrollTop : 0;
            this.shareFormat = "zip";
            this.shareZipTreeOpen = true;
            this.render();
            const nextBodyScroll = this.contentEl?.querySelector?.(".tpt-cc-body-scroll");
            if (nextBodyScroll) nextBodyScroll.scrollTop = prevBodyTop;
            const treeBody = this.contentEl?.querySelector?.(".tpt-cc-zip-tree-body");
            const targetFolder = treeBody?.querySelector?.(`.tpt-cc-zip-folder[data-bay-id="${bm.id}"]`);
            if (treeBody && targetFolder) {
              treeBody.scrollTop = Math.max(0, targetFolder.offsetTop - treeBody.offsetTop - 6);
              targetFolder.classList.add("is-flash");
              setTimeout(() => {
                try { targetFolder.classList.remove("is-flash"); } catch (_) {}
              }, 950);
            }
          });
        }

        const preflightCls =
          irbLive.status === "corrupt"
            ? "tpt-cc-pb-preflight-bar is-corrupt"
            : irbLive.status === "active"
            ? "tpt-cc-pb-preflight-bar is-active-map"
            : "tpt-cc-pb-preflight-bar";
        const preflightBar = cockpit.createDiv({ cls: preflightCls });
        const pfLeft = preflightBar.createDiv({ cls: "tpt-cc-pb-preflight-status" });
        pfLeft.createSpan({
          cls:
            irbLive.status === "corrupt"
              ? "tpt-cc-pb-led is-crimson"
              : irbLive.status === "active"
              ? "tpt-cc-pb-led is-amber"
              : "tpt-cc-pb-led is-emerald",
        });
        pfLeft.createEl("strong", { text: "IRB & PRIVACY PRE-FLIGHT:" });
        pfLeft.createSpan({
          text:
            irbLive.status === "corrupt"
              ? `⛔ IRB KEY CORRUPT · EXPORT LOCKED — Fix malformed pseudonym key file before exporting (${irbLive.error || "invalid JSON schema"})`
              : irbLive.status === "active"
              ? `PSEUDONYM MAP ACTIVE · Scrubbing ${irbLive.tokenCount} participant token(s)${totalPreFlightScrubs > 0 ? ` + ${totalPreFlightScrubs} local path/URI/secret ref(s)` : ""}${blockedIrbCount > 0 ? ` · ${blockedIrbCount} IRB key file(s) hard-blocked` : ""}`
              : totalPreFlightScrubs > 0 || blockedIrbCount > 0
              ? `CLEAR · Auto-scrubbing ${totalPreFlightScrubs} local path/URI/secret ref(s)${blockedIrbCount > 0 ? ` · ${blockedIrbCount} IRB key file(s) hard-blocked` : ""}`
              : "CLEAR · 0 local paths, vault URIs, API secrets, or restricted IRB keys detected",
        });

        const pfRight = preflightBar.createDiv({ cls: "tpt-cc-btn-row" });
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openCaptureCartDrawer === "function") {
          const uStore = typeof AporiaPipelineGuideUI.getObsidianShareKitCartStore === "function"
            ? AporiaPipelineGuideUI.getObsidianShareKitCartStore(this.app)
            : null;
          const uCnt = uStore && Array.isArray(uStore.items) ? uStore.items.length : 0;
          const openGlobalCartBtn = pfRight.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-pb-cart-bridge-btn",
            text: `🛒 Global Share Cart (${uCnt})`,
          });
          setObsTip(
            openGlobalCartBtn,
            "Open the slide-over Global [🛒] Colleague Share Kit Cart (synced 1:1 with Bay 04 deliverables)"
          );
          openGlobalCartBtn.addEventListener("click", () => {
            AporiaPipelineGuideUI.openCaptureCartDrawer(this.app, {
              compartment: "share",
              targetDoc: this.contentEl && this.contentEl.ownerDocument,
              sourcePluginId: "taxonomy-pdf-triage",
              sourcePluginName: "Package Builder",
            });
          });
        }

        // ── 2. 4-Card Avionics Mission Profile Selector Deck ────────────────
        const recDeckWrap = shareCard.createDiv({ cls: "tpt-cc-mission-wrap" });
        const recDeckHead = recDeckWrap.createDiv({ cls: "tpt-cc-mission-head" });
        recDeckHead.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: "MISSION PROFILES · 1-CLICK BAY LOADOUTS" });
        const recDeck = recDeckWrap.createDiv({ cls: "tpt-cc-mission-deck tpt-cc-recipe-bar" });
        for (const rec of CommandCenterCore.SHARE_KIT_RECIPES) {
          const isAct = this.shareCart.activeRecipe === rec.id;
          const rBtn = recDeck.createEl("button", {
            type: "button",
            cls: `tpt-cc-mission-card tpt-cc-recipe-pill${isAct ? " is-active" : ""}`,
            attr: { "aria-pressed": isAct ? "true" : "false" },
          });
          setObsTip(rBtn, rec.description);
          const mTop = rBtn.createDiv({ cls: "tpt-cc-mission-card-top" });
          const mTitleLine = mTop.createDiv({ cls: "tpt-cc-mission-title-line" });
          mTitleLine.createSpan({ cls: "tpt-cc-pb-led" });
          mTitleLine.createSpan({ cls: "tpt-cc-mission-title", text: `${rec.icon} ${rec.label}` });
          mTop.createSpan({ cls: "tpt-cc-mission-bays-tag", text: rec.baysLabel || "01–06" });
          rBtn.createDiv({
            cls: "tpt-cc-mission-sub",
            text: rec.shortSubtitle || rec.description,
          });
          syncMockBtnText(rBtn, `${rec.icon} ${rec.label} ${rec.baysLabel || ""}`);
          rBtn.addEventListener("click", () => {
            this.shareCart = CommandCenterCore.applyShareKitRecipe(this.shareCart, rec.id);
            this.shareFormat = "zip";
            this.render();
          });
        }

        // ── 3. Scope & Hardware Output Format Switchboard ───────────────────
        const ctlRow = shareCard.createDiv({ cls: "tpt-cc-pb-switchboard tpt-cc-share-ctl-row" });
        const srcCluster = ctlRow.createDiv({ cls: "tpt-cc-pb-scope-cluster" });
        srcCluster.createSpan({ cls: "tpt-cc-pb-ctl-kicker", text: "SCOPE" });
        const pbScopeOpts = [
          { value: "workspace", label: "Active Workspace (All Active Objectives)", tag: "WORKSPACE" },
          ...packs.map((p) => ({ value: `pack:${p.id}`, label: `Pack: ${p.name}`, tag: "PACK" })),
          ...profiles.filter((x) => !x.archived).map((o) => ({ value: `obj:${o.id}`, label: `Objective: ${o.name}`, swatchHex: o.color, tag: "OBJ" })),
        ];
        const srcSel = mountCcAvionicsSelect(srcCluster, {
          app: this.app,
          compact: true,
          cls: "tpt-cc-pb-scope-select",
          heading: "PACKAGE BUILDER SCOPE",
          value: this.shareTargetKey || "workspace",
          options: pbScopeOpts,
          onChange: (v) => {
            this.shareTargetKey = v;
            this.render();
          },
        });

        const fmtCluster = ctlRow.createDiv({ cls: "tpt-cc-pb-fmt-cluster" });
        fmtCluster.createSpan({ cls: "tpt-cc-pb-ctl-kicker", text: "OUTPUT" });
        const fmtSeg = fmtCluster.createDiv({ cls: "tpt-cc-pb-fmt-seg", attr: { role: "radiogroup", "aria-label": "Share Kit Output Format" } });
        for (const [val, lbl, tip] of [
          ["zip", "📦 6-Bay .ZIP", "Structured 6-folder colleague archive (/01_Codebook .. /06_Study_Chronicle + 00_START_HERE.md)"],
          ["md", "📄 Pack .MD", "Single reloadable Markdown Methodology Pack"],
          ["qdc", "🏷️ REFI .QDC", "Standard REFI-QDA 1.0 XML Codebook for NVivo, ATLAS.ti, MAXQDA & Qualitative Studio"],
          ["html", "🖥️ OLED .HTML", "Zero-install standalone browser Methodology Handout"],
        ]) {
          const fb = fmtSeg.createEl("button", {
            type: "button",
            cls: `tpt-cc-pb-fmt-btn${this.shareFormat === val ? " is-active" : ""}`,
            text: lbl,
            attr: { "aria-pressed": this.shareFormat === val ? "true" : "false" },
          });
          setObsTip(fb, tip);
          fb.addEventListener("click", () => {
            this.shareFormat = val;
            this.render();
          });
        }

        if (this.shareFormat === "zip") {
          const layBtn = ctlRow.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-layout-controls",
            text: this.shareBuilderLayoutMode === "split" ? "⬓ Stacked" : "◫ Split",
          });
          setObsTip(layBtn, "Toggle Dual-Pane Transfer Studio between side-by-side and stacked layouts");
          layBtn.addEventListener("click", () => {
            this.shareBuilderLayoutMode = this.shareBuilderLayoutMode === "split" ? "stack" : "split";
            this.render();
          });

          // ── 4. Live L0 -> L5 Cross-Suite Studio Harvesters ────────────────
          const harvBar = shareCard.createDiv({ cls: "tpt-cc-pb-harvester" });
          const harvHead = harvBar.createDiv({ cls: "tpt-cc-pb-harvester-head" });
          harvHead.createSpan({
            cls: "tpt-cc-chart-tabs-kicker",
            text: "⚡ LIVE L0 → L5 STUDIO HARVESTERS · 1-CLICK STAGE TO BAY 04 & GLOBAL [🛒] CART",
          });
          const harvChips = harvBar.createDiv({ cls: "tpt-cc-pb-harvester-chips" });
          const toggleLiveVirtualAsset = (vSpec) => {
            if (this.selectedAssetIds.has(vSpec.id)) {
              this.unstageAssets([vSpec.id]);
            } else {
              const payload = typeof vSpec.build === "function" ? vSpec.build() : null;
              if (!payload || !payload.content) {
                new Notice(vSpec.emptyMsg || "No live data available for this studio yet.");
                return;
              }
              this.shareCart = Object.assign({}, this.shareCart, { activeRecipe: "custom_bundle" });
              this.stageAssets([
                {
                  id: vSpec.id,
                  title: payload.title || vSpec.label,
                  fileName: payload.fileName,
                  ext: payload.ext || ".md",
                  stageId: vSpec.stageId,
                  sourceLabel: vSpec.sourceLabel,
                  content: payload.content,
                  sizeBytes: payload.content.length,
                },
              ]);
            }
          };

          const scopeLabel = this.app?.vault?.getName?.() || "Workspace Corpus";
          const liveStats =
            this.triageAnalytics ||
            CommandCenterCore.computeCorpusTriageStats({
              corpusItems: this.plugin._lastCorpusSaturationItems || [],
              assets: allShareAssets,
              objectives: this.plugin.settings.researchProfiles || [],
              saturation: this.corpusSaturation || [],
              taxonomy: this.plugin.resolveActiveTaxonomy(),
            });
          const liveConstellation = this.plugin.getLiveConstellationContext?.() || null;

          const harvesterSpecs = [
            {
              id: "pb_live_l15_qdc",
              stageCode: "L1.5",
              tone: "l15",
              label: liveQualCb && liveQualCb.codeCount > 0 ? `Qualitative .qdc (${liveQualCb.codeCount})` : "Qualitative .qdc",
              stageId: "l15",
              sourceLabel: "Qualitative Studio · L1.5",
              available: Boolean(liveQualCb && liveQualCb.codeCount > 0 && liveQualCb.qdcXml),
              emptyMsg: "Add or scan inductive #code/subcode tags in Qualitative Studio first.",
              build: () =>
                liveQualCb && liveQualCb.qdcXml
                  ? {
                      title: `Qualitative Studio Codebook (${liveQualCb.codeCount} codes)`,
                      fileName: "Qualitative_Studio_Codebook_Stage.qdc",
                      ext: ".qdc",
                      content: liveQualCb.qdcXml,
                    }
                  : null,
            },
            {
              id: "pb_live_l2_balance_svg",
              stageCode: "L2",
              tone: "l2",
              label: "9-Slot Balance (.svg)",
              stageId: "l2",
              sourceLabel: "Command Center Analytics · L2",
              available: true,
              build: () => {
                const res = CommandCenterCore.renderAnalyticsChartSVG("coding_balance", liveStats, {
                  taxonomy: this.plugin.resolveActiveTaxonomy(),
                  theme: uiTheme,
                  scopeName: scopeLabel,
                  dateISO: treeDate,
                });
                return res && res.svg
                  ? { title: `9-Slot Coding Balance (${scopeLabel})`, fileName: `Coding_Balance_${treeDate}.svg`, ext: ".svg", content: res.svg }
                  : null;
              },
            },
            {
              id: "pb_live_l2_heatmap_svg",
              stageCode: "L2",
              tone: "l2",
              label: "Objective Heatmap (.svg)",
              stageId: "l2",
              sourceLabel: "Command Center Analytics · L2",
              available: true,
              build: () => {
                const res = CommandCenterCore.renderAnalyticsChartSVG("objective_heatmap", liveStats, {
                  taxonomy: this.plugin.resolveActiveTaxonomy(),
                  theme: uiTheme,
                  scopeName: scopeLabel,
                  dateISO: treeDate,
                });
                return res && res.svg
                  ? { title: `Objective × Lens Coverage Heatmap (${scopeLabel})`, fileName: `Objective_Heatmap_${treeDate}.svg`, ext: ".svg", content: res.svg }
                  : null;
              },
            },
            {
              id: "pb_live_l3_constellation_md",
              stageCode: "L3",
              tone: "l3",
              label: "Constellation Brief (.md)",
              stageId: "l3",
              sourceLabel: "Taxonomy Constellation · L3",
              available: Boolean(liveConstellation && liveConstellation.available),
              emptyMsg: "Open Taxonomy Constellation to compute epistemic clusters, clashes, and Swanson bridges first.",
              build: () => {
                if (!liveConstellation || !liveConstellation.available) return null;
                const clashes = Array.isArray(liveConstellation.clashes) ? liveConstellation.clashes : [];
                const bridges = Array.isArray(liveConstellation.bridges) ? liveConstellation.bridges : [];
                const lines = [
                  `# Taxonomy Constellation — Epistemic Graph Digest (${treeDate})`,
                  "",
                  `- **Detected Contradictions / Clashes:** ${clashes.length}`,
                  `- **Swanson A–B–C Literature Bridges:** ${bridges.length}`,
                  "",
                ];
                if (clashes.length) {
                  lines.push("## Epistemic Clashes", "");
                  for (const c of clashes.slice(0, 25)) {
                    lines.push(`- **@${c.citekeyA || "sourceA"} vs. @${c.citekeyB || "sourceB"}:** ${c.summary || ""}`);
                  }
                  lines.push("");
                }
                if (bridges.length) {
                  lines.push("## Swanson Synthesis Bridges", "");
                  for (const b of bridges.slice(0, 25)) {
                    lines.push(`- **@${b.citekeyA || "sourceA"} ↔ @${b.citekeyB || "sourceB"}:** ${b.summary || ""}`);
                  }
                  lines.push("");
                }
                return {
                  title: `Constellation Epistemic Digest (${clashes.length} clashes · ${bridges.length} bridges)`,
                  fileName: `Constellation_Epistemic_Digest_${treeDate}.md`,
                  ext: ".md",
                  content: lines.join("\n"),
                };
              },
            },
            {
              id: "pb_live_chronicle_md",
              stageCode: "L0–L5",
              tone: "l3",
              label: "Study Chronicle (.md)",
              stageId: "l3",
              sourceLabel: "Study Chronicle · L0→L5",
              available: true,
              build: () => {
                const pipeCore =
                  (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
                  (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.pipeCore);
                const rt =
                  typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function"
                    ? AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app)
                    : null;
                const chron = rt && typeof rt.getDisplayedChronicle === "function" ? rt.getDisplayedChronicle() : null;
                if (!chron || !pipeCore || typeof pipeCore.formatOverallStudyChronicleMD !== "function") return null;
                const safeStudy = pipeCore.sanitizeChronicleStudyName(chron.studyName || "Study");
                return {
                  title: `${chron.studyName || "Active Study"} — L0→L5 Chronicle`,
                  fileName: `${safeStudy}_Study_Chronicle.md`,
                  ext: ".md",
                  content: pipeCore.formatOverallStudyChronicleMD(chron),
                };
              },
            },
            {
              id: "pb_live_methods_md",
              stageCode: "L2",
              tone: "l2",
              label: "Methods Protocol (.md)",
              stageId: "l2",
              sourceLabel: "Command Center Methods · L2",
              available: true,
              build: () => {
                const md = CommandCenterCore.buildMethodsTransparencyMD(sharePack, {
                  saturation: this.corpusSaturation,
                  corpusStats: this.corpusStats,
                  dateISO: treeDate,
                });
                return md
                  ? { title: `Methods Transparency Protocol (${sharePack.name})`, fileName: `Methods_Transparency_Protocol_${treeDate}.md`, ext: ".md", content: md }
                  : null;
              },
            },
          ];

          for (const hs of harvesterSpecs) {
            const isStaged = this.selectedAssetIds.has(hs.id);
            const hBtn = harvChips.createEl("button", {
              type: "button",
              cls: `tpt-cc-pb-harvest-btn${isStaged ? " is-staged" : ""}${!hs.available && !isStaged ? " is-dim" : ""}`,
              attr: { "aria-pressed": isStaged ? "true" : "false" },
            });
            hBtn.createSpan({ cls: `tpt-cc-pb-stage-tag is-${hs.tone}`, text: hs.stageCode });
            hBtn.createSpan({ text: `${isStaged ? "✓ " : "+ "}${hs.label}` });
            syncMockBtnText(hBtn, `${hs.stageCode} ${isStaged ? "✓ " : "+ "}${hs.label}`);
            setObsTip(
              hBtn,
              isStaged
                ? `Click to unstage ${hs.label} from Bay 04 and the Global [🛒] Cart`
                : hs.available
                ? `Synthesize & stage live ${hs.label} into Bay 04 and the Global [🛒] Share Kit Cart`
                : hs.emptyMsg || `${hs.label} not yet populated`
            );
            hBtn.addEventListener("click", () => toggleLiveVirtualAsset(hs));
          }

          // ── 5. Dual-Pane Transfer Studio ──────────────────────────────────
          const studioCls = `tpt-cc-transfer-studio${this.shareBuilderLayoutMode === "split" ? " is-side-by-side" : " is-stacked"}`;
          const studio = shareCard.createDiv({ cls: studioCls });
          if (this.shareBuilderLayoutMode === "split") {
            setCssVar(studio, "--tpt-cc-transfer-left", `${Math.max(32, Math.min(68, this.shareBuilderSplitPct || 50))}%`);
          } else {
            setCssVar(studio, "--tpt-cc-transfer-top", `${Math.max(170, Math.min(760, this.shareBuilderStackTopPx || 340))}px`);
          }

          const peekShareAsset = (asset) => {
            if (!asset) return;
            if (
              typeof AporiaPipelineGuideUI !== "undefined" &&
              typeof AporiaPipelineGuideUI.openShareKitItemLightbox === "function" &&
              (asset.itemKind === "virtual" || typeof asset.virtualTextContent === "string" || /\.(?:md|svg|qdc|json|csv|tsv|txt)$/i.test(asset.fileName || ""))
            ) {
              AporiaPipelineGuideUI.openShareKitItemLightbox(
                this.app,
                {
                  id: asset.id,
                  path: asset.path || "",
                  title: asset.scopeName || asset.title || asset.fileName,
                  fileName: asset.fileName,
                  ext: asset.ext || ".md",
                  content: typeof asset.virtualTextContent === "string" ? asset.virtualTextContent : undefined,
                  sizeBytes: asset.sizeBytes,
                },
                this.contentEl && this.contentEl.ownerDocument
              );
              return;
            }
            void this.plugin.openResearchAssetFile(asset);
          };

          // Pane 1: Available Library
          const availPane = studio.createDiv({ cls: "tpt-cc-transfer-pane" });
          const availHead = availPane.createDiv({ cls: "tpt-cc-transfer-head" });
          availHead.createEl("strong", { text: `Available Deliverables (${availableAssets.length} unstaged)` });
          const grpToggle = availHead.createDiv({ cls: "tpt-cc-pb-seg-mini" });
          for (const [m, lbl] of [["grouped", "By Study"], ["flat", "All Files"]]) {
            const gb = grpToggle.createEl("button", {
              type: "button",
              cls: `tpt-cc-pb-seg-btn${this.shareAvailableGroupMode === m ? " is-active" : ""}`,
              text: lbl,
            });
            gb.addEventListener("click", () => {
              this.shareAvailableGroupMode = m;
              this.render();
            });
          }

          const availTools = availPane.createDiv({ cls: "tpt-cc-transfer-tools" });
          const sInp = availTools.createEl("input", {
            type: "search",
            cls: "tpt-cc-search-input tpt-cc-flex-grow",
            placeholder: "Filter studies, Visual Books, Codebooks, Chronicles…",
          });
          sInp.value = this.shareAssetSearch;
          const addAllBtn = availTools.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
            text: "+ Add All Filtered",
          });

          // Flush Underlined Console Channel Tabs (replaces 9 wrapping pills!)
          const catFilterRow = availPane.createDiv({ cls: "tpt-cc-pb-cat-tabs", attr: { role: "tablist" } });
          const catChoices = [
            { id: "all", label: "All" },
            { id: "visual_book", label: "Visuals" },
            { id: "triage_report", label: "Reports" },
            { id: "matrix_prisma", label: "Matrices" },
            { id: "notebooklm", label: "NLM" },
            { id: "refi_qda", label: "CAQDAS" },
            { id: "manuscript", label: "Drafts" },
            { id: "study_chronicle", label: "Chronicles" },
            { id: "other", label: "Other" },
          ];
          const primaryCats = new Set(["visual_book", "triage_report", "matrix_prisma", "notebooklm", "refi_qda", "manuscript", "study_chronicle"]);
          const getFilteredAvailable = () => {
            const q = String(this.shareAssetSearch || "").trim().toLowerCase();
            return availableAssets.filter((a) => {
              if (this.shareAvailableCategory === "other") {
                if (primaryCats.has(a.category)) return false;
              } else if (this.shareAvailableCategory !== "all" && a.category !== this.shareAvailableCategory) {
                return false;
              }
              if (!q) return true;
              const hay = `${a.scopeName || ""} ${a.parentTitle || ""} ${a.fileName || ""} ${a.categoryLabel || ""} ${a.publishedYear || ""}`.toLowerCase();
              return hay.includes(q);
            });
          };

          for (const ch of catChoices) {
            const cCount =
              ch.id === "all"
                ? availableAssets.length
                : ch.id === "other"
                ? availableAssets.filter((a) => !primaryCats.has(a.category)).length
                : availableAssets.filter((a) => a.category === ch.id).length;
            if (ch.id !== "all" && cCount === 0 && this.shareAvailableCategory !== ch.id) continue;
            const cp = catFilterRow.createEl("button", {
              type: "button",
              cls: `tpt-cc-pb-cat-tab${this.shareAvailableCategory === ch.id ? " is-active" : ""}`,
            });
            cp.createSpan({ text: ch.label });
            cp.createSpan({ cls: "tpt-cc-pb-cat-cnt", text: String(cCount) });
            syncMockBtnText(cp, `${ch.label} (${cCount})`);
            cp.addEventListener("click", () => {
              this.shareAvailableCategory = ch.id;
              this.render();
            });
          }

          const availList = availPane.createDiv({ cls: "tpt-cc-transfer-list" });
          const renderAvailList = () => {
            availList.empty();
            const filtered = getFilteredAvailable();
            addAllBtn.disabled = filtered.length === 0;
            addAllBtn.setText(filtered.length > 0 ? `+ Add All (${filtered.length})` : "+ Add All");
            if (!filtered.length) {
              availList.createDiv({
                cls: "tpt-cc-muted tpt-cc-transfer-empty",
                text: availableAssets.length === 0 ? "All indexed research deliverables are already staged in Bay 04." : "No matching unstaged deliverables.",
              });
              return;
            }
            if (this.shareAvailableGroupMode === "grouped") {
              const runs = CommandCenterCore.groupAssetsByStudyRun(filtered, { sortBy: "name" });
              for (const run of runs.slice(0, 120)) {
                const row = availList.createDiv({ cls: "tpt-cc-transfer-row" });
                const stMeta =
                  typeof CommandCenterCore.inferResearchAssetStageCode === "function" && run.assets && run.assets[0]
                    ? CommandCenterCore.inferResearchAssetStageCode(run.assets[0])
                    : { code: "L2", tone: "l2" };
                row.createSpan({ cls: `tpt-cc-pb-stage-tag is-${stMeta.tone}`, text: stMeta.code });
                const info = row.createDiv({ cls: "tpt-cc-transfer-row-info" });
                info.createDiv({ cls: "tpt-cc-transfer-title", text: run.scopeName });
                info.createDiv({ cls: "tpt-cc-muted tpt-cc-transfer-sub", text: `${run.assetCount} deliverable(s) · ${run.totalSizeLabel}` });
                const addBtn = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent tpt-cc-transfer-add-btn", text: "+ Add" });
                addBtn.addEventListener("click", () => {
                  this.shareCart = Object.assign({}, this.shareCart, { activeRecipe: "custom_bundle" });
                  this.stageAssets(run.assets.map((a) => a.id));
                });
              }
            } else {
              for (const asset of filtered.slice(0, 150)) {
                const row = availList.createDiv({ cls: "tpt-cc-transfer-row" });
                const stMeta =
                  typeof CommandCenterCore.inferResearchAssetStageCode === "function"
                    ? CommandCenterCore.inferResearchAssetStageCode(asset)
                    : { code: "L2", tone: "l2" };
                row.createSpan({ cls: `tpt-cc-pb-stage-tag is-${stMeta.tone}`, text: stMeta.code });
                const spec = this.getAssetTypeSpec(asset);
                row.createSpan({ cls: `tpt-cc-type-pill ${spec.cls}`, text: spec.label });
                const info = row.createDiv({ cls: "tpt-cc-transfer-row-info" });
                info.createDiv({ cls: "tpt-cc-transfer-title", text: asset.scopeName || asset.fileName });
                info.createDiv({ cls: "tpt-cc-muted tpt-cc-transfer-sub", text: `${asset.fileName}${asset.sizeLabel ? ` · ${asset.sizeLabel}` : ""}` });
                const peekBtn = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "👁️" });
                setObsTip(peekBtn, `Visual Peek: ${asset.fileName}`);
                peekBtn.addEventListener("click", () => peekShareAsset(asset));
                const addBtn = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent tpt-cc-transfer-add-btn", text: "+ Add" });
                addBtn.addEventListener("click", () => {
                  this.shareCart = Object.assign({}, this.shareCart, { activeRecipe: "custom_bundle" });
                  this.stageAssets([asset.id]);
                });
              }
            }
          };
          sInp.addEventListener("input", () => {
            this.shareAssetSearch = sInp.value;
            renderAvailList();
          });
          addAllBtn.addEventListener("click", () => {
            const ids = getFilteredAvailable().map((a) => a.id);
            if (!ids.length) return;
            this.stageAssets(ids);
          });
          renderAvailList();

          // Resizable Splitter
          const isShareStacked = this.shareBuilderLayoutMode !== "split";
          const resizer = studio.createDiv({
            cls: isShareStacked ? "tpt-cc-resizer is-horizontal" : "tpt-cc-resizer",
          });
          setObsTip(
            resizer,
            isShareStacked
              ? "Drag up or down to resize Available Deliverables vs. Payload Switchboard (double-click to reset)"
              : "Drag left or right to resize Available Deliverables vs. Payload Switchboard (double-click to reset 50/50)"
          );
          resizer.addEventListener("dblclick", () => {
            if (isShareStacked) {
              this.shareBuilderStackTopPx = 340;
              setCssVar(studio, "--tpt-cc-transfer-top", "340px");
            } else {
              this.shareBuilderSplitPct = 50;
              setCssVar(studio, "--tpt-cc-transfer-left", "50%");
            }
          });
          this.bindSplitResizerDrag(resizer, {
            onStart: (ev) => {
              const sr = studio.getBoundingClientRect();
              if (!sr) return false;
              if (!isShareStacked && sr.width < 240) return false;
              return {
                sr,
                startY: ev.clientY,
                startH: availPane.getBoundingClientRect().height || this.shareBuilderStackTopPx || 340,
              };
            },
            onMove: (mEv, st) => {
              if (isShareStacked) {
                const nextH = Math.max(170, Math.min(760, Math.round(st.startH + (mEv.clientY - st.startY))));
                this.shareBuilderStackTopPx = nextH;
                setCssVar(studio, "--tpt-cc-transfer-top", `${nextH}px`);
              } else {
                const pct = Math.max(32, Math.min(68, Math.round(((mEv.clientX - st.sr.left) / st.sr.width) * 100)));
                this.shareBuilderSplitPct = pct;
                setCssVar(studio, "--tpt-cc-transfer-left", `${pct}%`);
              }
            },
          });

          // Pane 2: Payload Switchboard & Staged Manifest
          const stagedPane = studio.createDiv({ cls: "tpt-cc-transfer-pane is-staged-pane" });
          const stagedBytes = stagedAssets.reduce((acc, a) => acc + Number(a.sizeBytes || 0), 0);
          const stagedHead = stagedPane.createDiv({ cls: "tpt-cc-transfer-head" });
          stagedHead.createEl("strong", {
            text: `Payload Switchboard & Staged Files (${stagedAssets.length} in Bay 04 · ${CommandCenterCore.formatBytesHuman(stagedBytes)})`,
          });
          if (stagedAssets.length > 0) {
            const clrBtn = stagedHead.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Clear All" });
            clrBtn.addEventListener("click", () => this.clearStagedAssets());
          }

          // 1. Grouped Avionics Payload Bay LED Rocker Switchboard (replaces 12 raw checkboxes!)
          const ingSec = stagedPane.createDiv({ cls: "tpt-cc-transfer-section tpt-cc-pb-rocker-sec" });
          const bayGroupsGrid = ingSec.createDiv({ cls: "tpt-cc-bay-rocker-grid" });
          const makeBayModule = (bayCode, bayTitle) => {
            const mod = bayGroupsGrid.createDiv({ cls: "tpt-cc-bay-module" });
            const mh = mod.createDiv({ cls: "tpt-cc-bay-module-head" });
            mh.createSpan({ cls: "tpt-cc-bay-module-code", text: bayCode });
            mh.createSpan({ cls: "tpt-cc-bay-module-title", text: bayTitle });
            const body = mod.createDiv({ cls: "tpt-cc-bay-module-rockers" });
            return { mod, body };
          };
          const addRocker = (host, key, label, tip = "") => {
            const isOn = Boolean(ing[key]);
            const btn = host.createEl("button", {
              type: "button",
              cls: `tpt-cc-rocker-btn${isOn ? " is-on" : ""}`,
              attr: { "aria-pressed": isOn ? "true" : "false" },
            });
            btn.createSpan({ cls: "tpt-cc-pb-led" });
            btn.createSpan({ cls: "tpt-cc-rocker-lbl", text: label });
            btn.createSpan({ cls: "tpt-cc-rocker-state", text: isOn ? "ON" : "OFF" });
            syncMockBtnText(btn, `${label} ${isOn ? "ON" : "OFF"}`);
            if (tip) setObsTip(btn, tip);
            btn.addEventListener("click", () => {
              const nextSliceLevels = key === "includeChronicleSlices" ? [] : this.shareCart.chronicleSliceLevels;
              this.shareCart = Object.assign({}, this.shareCart, {
                activeRecipe: "custom_bundle",
                chronicleSliceLevels: nextSliceLevels,
                ingredients: Object.assign({}, this.shareCart.ingredients, { [key]: !isOn }),
              });
              this.render();
            });
          };

          const mBay1 = makeBayModule("BAY 01", "CODEBOOKS & PROTOCOLS");
          const lockedPackRow = mBay1.body.createDiv({ cls: "tpt-cc-rocker-locked" });
          lockedPackRow.createSpan({ cls: "tpt-cc-pb-led is-emerald" });
          lockedPackRow.createSpan({ cls: "tpt-cc-rocker-lbl", text: "Methodology_Pack.md" });
          lockedPackRow.createSpan({ cls: "tpt-cc-rocker-state", text: "ALWAYS" });
          setObsTip(lockedPackRow, "Core reloadable Methodology_Pack.md is always included in /01_Codebook/");
          addRocker(
            mBay1.body,
            "includeQdc",
            liveQualCb && liveQualCb.codeCount > 0 ? `REFI-QDA .qdc (+${liveQualCb.codeCount} Qual)` : "Codebook_CAQDAS.qdc",
            liveQualCb && liveQualCb.codeCount > 0
              ? `Bundles both 9-slot Codebook_CAQDAS.qdc and Qualitative Studio's ${liveQualCb.codeCount}-code Qualitative_Studio_Codebook.qdc (+ .md index)`
              : "Bundles standard REFI-QDA 1.0 Codebook_CAQDAS.qdc into /01_Codebook/"
          );
          addRocker(mBay1.body, "includeHtml", "OLED Handout (.html)");
          addRocker(mBay1.body, "includeJson", "Palette_Only.json");
          addRocker(mBay1.body, "includeMethodsBoilerplate", "Methods Protocol (.md)");

          const mBay2 = makeBayModule("BAY 02", "OBJECTIVES & PACKS");
          addRocker(mBay2.body, "includeObjectives", `Active Objectives (${(sharePack.objectives || []).length})`);
          addRocker(
            mBay2.body,
            "includeSavedPacks",
            `Study Packs (${packSum.totalCount})`,
            `Bundles selected Study Pack scope (${packSum.userCount} saved · ${packSum.builtinCount} built-in) under /02_Objectives/Study_Packs/`
          );
          if (ing.includeSavedPacks) {
            const pkScopeRow = mBay2.mod.createDiv({ cls: "tpt-cc-pb-seg-mini tpt-cc-mt-4" });
            for (const [sc, lbl] of [
              ["all", `All (${packSum.totalCount})`],
              ["user", `Saved (${packSum.userCount})`],
              ["active", `Active (${packSum.activePack ? 1 : 0})`],
            ]) {
              const sb = pkScopeRow.createEl("button", {
                type: "button",
                cls: `tpt-cc-pb-seg-btn${this.shareCart.packScope === sc ? " is-active" : ""}`,
                text: lbl,
              });
              sb.addEventListener("click", () => {
                this.shareCart = Object.assign({}, this.shareCart, { packScope: sc });
                this.render();
              });
            }
          }

          const mBay35 = makeBayModule("BAY 03·05", "PROMPTS & ANALYTICS");
          addRocker(mBay35.body, "includeNlmPrompts", "8 NotebookLM Prompts");
          addRocker(mBay35.body, "includeExecutivePoster", "Executive Poster (.pdf)");
          addRocker(mBay35.body, "includeOledBrief", "OLED Progress Brief (.html)");
          addRocker(mBay35.body, "includePrismaFunnel", "PRISMA Funnel (.svg)");

          const mBay4 = makeBayModule("BAY 04", "STAGED STUDIES & CART");
          addRocker(
            mBay4.body,
            "includeAssets",
            `Staged Studies & Cart (${stagedAssets.length})`,
            "Bundles staged Bay 04 deliverables & Global [🛒] Cart items into /04_Triaged_Studies/"
          );

          const mBay6 = makeBayModule("BAY 06", "STUDY CHRONICLE (L0→L5)");
          addRocker(
            mBay6.body,
            "includeStudyChronicle",
            "Chronicle + Funnel .svg",
            "Bundles the displayed Study Chronicle, Executive Funnel SVG, and Methods Appendix under /06_Study_Chronicle/"
          );
          addRocker(
            mBay6.body,
            "includeChronicleSlices",
            "All L0–L5 Stage Slices",
            "Bundles standalone L0–L5 single-level Chronicle slices under /06_Study_Chronicle/Stage_Slices/"
          );
          const stagedChronSlices = Array.isArray(this.shareCart.chronicleSliceLevels) ? this.shareCart.chronicleSliceLevels : [];
          if (!ing.includeChronicleSlices && stagedChronSlices.length > 0) {
            const slRow = mBay6.mod.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-4" });
            for (const lvl of stagedChronSlices) {
              const sBtn = slRow.createEl("button", {
                type: "button",
                cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
                text: `📜 ${lvl} ×`,
              });
              setObsTip(sBtn, `Remove ${lvl} single-level slice from /06_Study_Chronicle/Stage_Slices/`);
              sBtn.addEventListener("click", () => {
                this.shareCart = CommandCenterCore.toggleChronicleSliceInCart(this.shareCart, lvl);
                this.render();
              });
            }
          }

          // 2. Staged Bay 04 Deliverables (Synced with Global [🛒] Cart!)
          const stSecHead = stagedPane.createDiv({ cls: "tpt-cc-pb-staged-kicker" });
          stSecHead.createSpan({
            cls: "tpt-cc-chart-tabs-kicker",
            text: `BAY 04 · STAGED DELIVERABLES & GLOBAL [🛒] CART ITEMS (${stagedAssets.length})`,
          });
          if (stagedAssets.length > 0 && !ing.includeAssets) {
            const exclBtn = stSecHead.createEl("button", {
              type: "button",
              cls: "tpt-cc-pb-excl-pill",
              text: `⚠ ${stagedAssets.length} cart item${stagedAssets.length === 1 ? "" : "s"} excluded · Click to Arm Bay 04`,
            });
            exclBtn.addEventListener("click", () => {
              this.shareCart = Object.assign({}, this.shareCart, {
                activeRecipe: "custom_bundle",
                ingredients: Object.assign({}, this.shareCart.ingredients, { includeAssets: true }),
              });
              this.render();
            });
          }
          const stList = stagedPane.createDiv({ cls: "tpt-cc-transfer-list is-compact" });
          if (!stagedAssets.length) {
            stList.createDiv({
              cls: "tpt-cc-muted tpt-cc-transfer-empty",
              text: "Bay 04 is empty — click + Add on the left, use a Live L0→L5 Studio Harvester above, or click 🎁 Share Kit in any suite plugin.",
            });
          } else {
            for (const asset of stagedAssets) {
              const row = stList.createDiv({ cls: "tpt-cc-transfer-row" });
              const stMeta =
                typeof CommandCenterCore.inferResearchAssetStageCode === "function"
                  ? CommandCenterCore.inferResearchAssetStageCode(asset)
                  : { code: "L2", tone: "l2" };
              row.createSpan({ cls: `tpt-cc-pb-stage-tag is-${stMeta.tone}`, text: stMeta.code });
              const spec = this.getAssetTypeSpec(asset);
              row.createSpan({ cls: `tpt-cc-type-pill ${spec.cls}`, text: spec.label });
              const info = row.createDiv({ cls: "tpt-cc-transfer-row-info" });
              info.createDiv({ cls: "tpt-cc-transfer-title", text: asset.scopeName || asset.fileName });
              info.createDiv({
                cls: "tpt-cc-muted tpt-cc-transfer-sub",
                text: `${asset.fromGlobalCart ? "🛒 Global Cart · " : ""}${asset.fileName}${asset.sizeLabel ? ` · ${asset.sizeLabel}` : ""}`,
              });
              const peekBtn = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "👁️" });
              setObsTip(peekBtn, `Visual Peek: ${asset.fileName}`);
              peekBtn.addEventListener("click", () => peekShareAsset(asset));
              const rmBtn = row.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger", text: "×" });
              setObsTip(rmBtn, `Remove ${asset.fileName} from Share Kit & Global Cart`);
              rmBtn.addEventListener("click", () => this.unstageAssets([asset.id]));
            }
          }

          // 3. Engraved Flight-Manifest .zip Contents Tree
          const treeBox = stagedPane.createDiv({ cls: "tpt-cc-zip-tree" });
          const treeHead = treeBox.createEl("button", {
            type: "button",
            cls: "tpt-cc-zip-tree-head",
            text: `${this.shareZipTreeOpen ? "▾" : "▸"} FLIGHT MANIFEST · .ZIP ARCHIVE TREE (${previewTree.totalFiles} files · ~${previewTree.estimatedSizeLabel})`,
          });
          treeHead.addEventListener("click", () => {
            this.shareZipTreeOpen = !this.shareZipTreeOpen;
            this.render();
          });
          if (this.shareZipTreeOpen) {
            const treeBody = treeBox.createDiv({ cls: "tpt-cc-zip-tree-body" });
            const rootGuideRow = treeBody.createDiv({
              cls: "tpt-cc-zip-file",
              attr: { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" },
            });
            rootGuideRow.createSpan({ text: `📄 ${previewTree.rootFile} — Itemized Contents & Reader's Guide` });
            const peekGuideBtn = rootGuideRow.createEl("button", {
              type: "button",
              cls: "tpt-cc-mini-btn",
              text: "👁️ Preview Guide",
            });
            setObsTip(peekGuideBtn, "Preview the live itemized 00_Contents.md file that accompanies this .zip package");
            peekGuideBtn.addEventListener("click", () => {
              const liveGuideMd = typeof CommandCenterCore.buildColleagueContentsMD === "function"
                ? CommandCenterCore.buildColleagueContentsMD(sharePack, {
                    dateISO: treeDate,
                    files: previewTree.allPaths,
                    qualitativeCodebook: ing.includeQdc ? liveQualCb : null,
                  })
                : "";
              peekShareAsset({
                id: "virtual:00_Contents.md",
                itemKind: "virtual",
                title: `${previewTree.rootFile} — Itemized Package Contents & Reader's Guide`,
                fileName: previewTree.rootFile,
                ext: ".md",
                virtualTextContent: liveGuideMd,
                sizeBytes: liveGuideMd.length,
              });
            });
            for (const folder of previewTree.folders) {
              const fDiv = treeBody.createDiv({
                cls: `tpt-cc-zip-folder${folder.files.length === 0 ? " is-empty" : ""}`,
                attr: { "data-bay-id": folder.id },
              });
              fDiv.createDiv({
                cls: "tpt-cc-zip-folder-label",
                text: `📁 ${folder.path} (${folder.files.length})`,
              });
              for (const fi of folder.files.slice(0, 12)) {
                fDiv.createDiv({
                  cls: "tpt-cc-zip-file",
                  text: `└─ ${fi.name}${fi.sizeLabel ? ` (${fi.sizeLabel})` : ""}`,
                });
              }
              if (folder.files.length > 12) {
                fDiv.createDiv({ cls: "tpt-cc-zip-file tpt-cc-muted", text: `└─ …+${folder.files.length - 12} more file(s)` });
              }
            }
          }
        } else if (singleArtifactPreview) {
          const prevBox = shareCard.createDiv({ cls: "tpt-cc-pb-single-preview" });
          const prevHead = prevBox.createDiv({ cls: "tpt-cc-pb-single-head" });
          prevHead.createSpan({
            cls: "tpt-cc-chart-tabs-kicker",
            text: `LIVE SINGLE-FILE ARTIFACT PREVIEW · ${singleArtifactPreview.fileName}`,
          });
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.openShareKitItemLightbox === "function") {
            const fullPrevBtn = prevHead.createEl("button", {
              type: "button",
              cls: "tpt-cc-mini-btn",
              text: "👁️ Pop-Out Full Preview",
            });
            fullPrevBtn.addEventListener("click", () => {
              AporiaPipelineGuideUI.openShareKitItemLightbox(
                this.app,
                {
                  id: `virtual:${singleArtifactPreview.fileName}`,
                  itemKind: "virtual",
                  stageId: "kit",
                  title: singleArtifactPreview.fileName,
                  fileName: singleArtifactPreview.fileName,
                  ext: singleArtifactPreview.ext,
                  content: singleArtifactPreview.content,
                  virtualTextContent: singleArtifactPreview.content,
                  sizeBytes: singleArtifactPreview.content.length,
                },
                this.contentEl && this.contentEl.ownerDocument
              );
            });
          }
          prevBox.createEl("pre", {
            cls: "tpt-cc-pb-single-pre",
            text:
              singleArtifactPreview.content.length > 6000
                ? `${singleArtifactPreview.content.slice(0, 6000)}\n\n… [Preview truncated at 6,000 chars — click 👁️ Pop-Out Full Preview or Export to view full ${CommandCenterCore.formatBytesHuman(singleArtifactPreview.content.length)} file]`
                : singleArtifactPreview.content,
          });
        }

        // ── 6. Avionics Dispatch Bar ────────────────────────────────────────
        const shareBtns = shareCard.createDiv({ cls: "tpt-cc-pb-dispatch-bar tpt-cc-btn-row" });
        const exclSuffix =
          this.shareFormat === "zip" && stagedAssets.length > 0 && !ing.includeAssets
            ? ` · ⚠ ${stagedAssets.length} cart excluded`
            : "";
        const expLabel =
          this.shareFormat === "zip"
            ? `📦 Export 6-Bay Share Kit (.zip · ${previewTree.totalFiles} files${exclSuffix})`
            : this.shareFormat === "qdc"
            ? "🏷️ Export REFI-QDA Codebook (.qdc)"
            : this.shareFormat === "html"
            ? "🖥️ Export OLED Handout (.html)"
            : "📄 Export Methodology Pack (.md)";
        const expBtn = shareBtns.createEl("button", { cls: "mod-cta", text: expLabel });
        expBtn.addEventListener("click", async () => {
          try {
            const opts = this.buildActiveShareExportPayload(sharePack, allShareAssets);
            const saved = await this.plugin.saveColleagueShareKitToVault(sharePack, opts);
            this.lastExportedShareKitPath = saved?.path || "";
            const fCount = saved?._bundleMeta?.files?.length || 0;
            new Notice(
              fCount > 0
                ? `📤 Saved Colleague Share Kit (${fCount} files): ${saved.path}`
                : `📤 Saved Colleague Share Kit: ${saved.path}`
            );
            this.render();
          } catch (e) {
            new Notice(`Share export failed: ${e.message}`);
          }
        });

        const mailBtn = shareBtns.createEl("button", { cls: "tpt-cc-btn", text: "✉️ Export .zip & Draft Email" });
        setObsTip(
          mailBtn,
          "Exports the 6-Bay Share Kit .zip, reveals it highlighted in your file manager for 1-drag email attachment, and opens a pre-filled email draft"
        );
        mailBtn.addEventListener("click", async () => {
          try {
            const opts = this.buildActiveShareExportPayload(sharePack, allShareAssets);
            await this.exportAndDraftShareKitEmail(sharePack, opts);
          } catch (e) {
            new Notice(`Export & Email failed: ${e.message}`);
          }
        });

        if (this.lastExportedShareKitPath) {
          const revExt = (/\.[a-z0-9]+$/i.exec(this.lastExportedShareKitPath) || [".zip"])[0];
          const revBtn = shareBtns.createEl("button", { cls: "tpt-cc-btn", text: `📂 Reveal Exported ${revExt}` });
          setObsTip(revBtn, `Highlight ${this.lastExportedShareKitPath} in your OS file manager`);
          revBtn.addEventListener("click", () => {
            if (!this.plugin.revealVaultFileInExplorer(this.lastExportedShareKitPath)) {
              new Notice(`Exported kit path: ${this.lastExportedShareKitPath}`);
            }
          });
        }

        const copyMdBtn = shareBtns.createEl("button", { cls: "tpt-cc-btn", text: "📋 Copy Markdown Pack" });
        copyMdBtn.addEventListener("click", async () => {
          const md = CommandCenterCore.formatStudyPackMD(privacy.scrubbed, { triageCore: TriageCore });
          const ok = await copyCcText(copyMdBtn, md);
          new Notice(ok ? "Copied privacy-scrubbed Methodology Pack Markdown to clipboard." : "Clipboard unavailable.");
        });
        return;
      }

      if (this.shareSubTab === "diff") {
        // Sub-Tab 2: Co-Author Diff & Cherry-Pick Merge Panel (Avionics Bezel + Dropzone)
        const diffCard = container.createDiv({ cls: "tpt-cc-card tpt-cc-pb-card" });
        const diffDeck = diffCard.createDiv({ cls: "tpt-cc-pb-cockpit" });
        const diffHead = diffDeck.createDiv({ cls: "tpt-cc-pb-bays-head" });
        diffHead.createSpan({
          cls: "tpt-cc-chart-tabs-kicker",
          text: "CO-AUTHOR DIFF & CHERRY-PICK MERGE · ZERO-OVERWRITE INGESTION BAY",
        });
        diffHead.createSpan({
          cls: "tpt-cc-pb-mass-lcd",
          text: this.diffResult ? `LOADED · ${this.diffSelectedKeys.size} SELECTED` : "READY · .ZIP / .QDPX / .QDC / .MD / .JSON",
        });
        diffDeck.createDiv({
          cls: "tpt-cc-muted",
          text: "Inspect any colleague 6-Bay .zip Share Kit, REFI-QDA (.qdpx / .qdc), Methodology Pack (.md), or palette (.json) side-by-side and merge only checked changes.",
        });

        const ingestDiskFile = async (f) => {
          if (!f) return;
          try {
            this.diffErrorMsg = "";
            this.diffWrongChronicleRaw = "";
            const isBin = /\.(zip|qdpx|docx)$/i.test(f.name);
            const payload = isBin ? new Uint8Array(await f.arrayBuffer()) : await f.text();
            let parsed;
            try {
              parsed = CommandCenterCore.parseColleagueImportPayload(payload, { triageCore: TriageCore });
            } catch (parseErr) {
              if (parseErr && parseErr.code === "WRONG_FILE_STUDY_CHRONICLE" && typeof payload === "string") {
                this.diffWrongChronicleRaw = payload;
              }
              throw parseErr;
            }
            this.loadDiffFromParsed(parsed);
            this.render();
          } catch (e) {
            this.diffErrorMsg = `${f.name}: ${e.message}`;
            new Notice(`Could not import ${f.name}: ${e.message}`, 7000);
            this.render();
          }
        };

        const dropZone = diffDeck.createDiv({ cls: "tpt-cc-diff-dropzone" });
        dropZone.createDiv({
          cls: "tpt-cc-diff-drop-title",
          text: "📥 Drop Colleague Share Kit (.zip), REFI-QDA (.qdpx / .qdc), Pack (.md), or Palette (.json) Here",
        });
        dropZone.createDiv({
          cls: "tpt-cc-diff-drop-sub",
          text: "Snapshots your current workspace automatically before applying any checked slot, objective, or inductive code.",
        });
        dropZone.addEventListener("dragover", (ev) => {
          ev.preventDefault();
          dropZone.classList.add("is-dragover");
        });
        dropZone.addEventListener("dragleave", () => {
          dropZone.classList.remove("is-dragover");
        });
        dropZone.addEventListener("drop", async (ev) => {
          ev.preventDefault();
          dropZone.classList.remove("is-dragover");
          const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
          if (f) await ingestDiskFile(f);
        });

        const loadRow = dropZone.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-6" });
        const pickVaultBtn = loadRow.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: "📂 Load Vault File (.zip / .qdpx / .qdc / .md / .json)…",
        });
        pickVaultBtn.addEventListener("click", () => {
          this.plugin.openVaultFileForCommandCenterDiff(async (file) => {
            try {
              this.diffErrorMsg = "";
              this.diffWrongChronicleRaw = "";
              const ext = String(file.extension || "").toLowerCase();
              let parsed;
              if (ext === "zip" || ext === "qdpx") {
                const ab = await this.app.vault.readBinary(file);
                parsed = CommandCenterCore.parseColleagueImportPayload(new Uint8Array(ab), { triageCore: TriageCore });
              } else {
                const txt = await this.app.vault.cachedRead(file);
                try {
                  parsed = CommandCenterCore.parseColleagueImportPayload(txt, { triageCore: TriageCore });
                } catch (parseErr) {
                  if (parseErr && parseErr.code === "WRONG_FILE_STUDY_CHRONICLE") {
                    this.diffWrongChronicleRaw = txt;
                  }
                  throw parseErr;
                }
              }
              this.loadDiffFromParsed(parsed);
              this.render();
            } catch (e) {
              this.diffErrorMsg = `${file.name}: ${e.message}`;
              new Notice(`Could not import ${file.basename}: ${e.message}`, 7000);
              this.render();
            }
          });
        });

        const fileInput = loadRow.createEl("input", { type: "file", cls: "tpt-cc-hidden-file" });
        fileInput.accept = ".zip,.qdpx,.qdc,.md,.json,.txt,.xml";
        fileInput.addEventListener("change", async () => {
          const f = fileInput.files && fileInput.files[0];
          try {
            if (f) await ingestDiskFile(f);
          } finally {
            fileInput.value = "";
          }
        });

        const pickDiskBtn = loadRow.createEl("button", {
          type: "button",
          cls: "mod-cta tpt-cc-mini-btn",
          text: "💻 Load From Disk (.zip / .qdpx / .qdc / .md / .json)…",
        });
        pickDiskBtn.addEventListener("click", () => fileInput.click());

        if (this.diffErrorMsg) {
          const errBox = diffCard.createDiv({ cls: "tpt-cc-callout tpt-cc-mb-8" });
          errBox.createEl("strong", { text: "⚠️ Unrecognized or Mismatched File: " });
          errBox.createSpan({ text: this.diffErrorMsg });
          const errActs = errBox.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-6" });
          if (this.diffWrongChronicleRaw && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
            const routeBtn = errActs.createEl("button", {
              type: "button",
              cls: "mod-cta tpt-cc-mini-btn",
              text: "📜 Open in Study Chronicle (Read-Only Inspect)",
            });
            routeBtn.addEventListener("click", async () => {
              const rt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app || this.plugin?.app);
              const res = await rt.importMarkdownText(this.diffWrongChronicleRaw, { activate: false });
              this.diffErrorMsg = "";
              this.diffWrongChronicleRaw = "";
              if (res.ok) {
                this.activeTab = "chronicle";
                new Notice(`Opened "${res.chronicle.studyName}" in Study Chronicle (👁️ Read-Only Inspect Mode).`);
              }
              this.render();
            });
          }
          const disBtn = errActs.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "Dismiss" });
          disBtn.addEventListener("click", () => {
            this.diffErrorMsg = "";
            this.diffWrongChronicleRaw = "";
            this.render();
          });
        }

        if (this.diffResult) {
          const d = this.diffResult;
          const qualCodes = Array.isArray(d.qualitativeCodes) ? d.qualitativeCodes : [];
          const sumBar = diffCard.createDiv({ cls: "tpt-cc-callout" });
          sumBar.createEl("strong", { text: `Comparing against: ${d.incomingTitle} (${d.incomingFormat}) — ` });
          sumBar.createSpan({
            text: `${d.summary.slotChanges} changed slot(s) · ${d.summary.newObjectives} new & ${d.summary.modifiedObjectives} modified objective(s)${qualCodes.length > 0 ? ` · ${qualCodes.length} inductive Qualitative Studio code(s)` : ""}`,
          });
          if (qualCodes.length > 0 || (Array.isArray(d.qualitativeCodeDiffs) && d.qualitativeCodeDiffs.length > 0)) {
            const reg = this.plugin && typeof this.plugin.getSuiteRegistry === "function" ? this.plugin.getSuiteRegistry() : null;
            const qual = reg && typeof reg.getPlugin === "function" ? reg.getPlugin("qualitative-studio") : null;
            const localQualCodes =
              qual && typeof qual.getCodebookCodes === "function"
                ? qual.getCodebookCodes()
                : this.app?.plugins?.plugins?.["qualitative-studio"]?.settings?.codes || [];
            const liveDiff =
              typeof CommandCenterCore.diffInductiveQualitativeCodes === "function" && Array.isArray(localQualCodes) && localQualCodes.length > 0
                ? CommandCenterCore.diffInductiveQualitativeCodes(localQualCodes, qualCodes, { incomingHasCodebook: qualCodes.length > 0 })
                : { items: Array.isArray(d.qualitativeCodeDiffs) ? d.qualitativeCodeDiffs : [], summary: d.qualitativeDiffSummary || null };
            const qDiffItems = Array.isArray(liveDiff.items) && liveDiff.items.length
              ? liveDiff.items
              : qualCodes.map((c) => ({
                  status: "added",
                  path: c.path,
                  depth: c.depth || (String(c.path || "").match(/\//g) || []).length,
                  color: c.color || "#38BDF8",
                  description: c.description || "",
                }));
            const qSum = liveDiff.summary;
            const qBox = diffCard.createDiv({ cls: "tpt-cc-callout tpt-cc-mt-6 tpt-cc-mb-8" });
            const sumParts = [];
            if (qSum) {
              if (qSum.added) sumParts.push(`+${qSum.added} added`);
              if (qSum.renamed) sumParts.push(`${qSum.renamed} renamed`);
              if (qSum.recolored) sumParts.push(`${qSum.recolored} recolored`);
              if (qSum.redefined) sumParts.push(`${qSum.redefined} redefined`);
              if (qSum.deleted) sumParts.push(`${qSum.deleted} local-only`);
              if (qSum.unchanged) sumParts.push(`${qSum.unchanged} unchanged`);
            }
            qBox.createEl("strong", {
              text: `🔬 Inductive Qualitative Codebook Tree Diff (L1.5 CAQDAS · ${qualCodes.length} incoming code${qualCodes.length === 1 ? "" : "s"}${sumParts.length ? ` — ${sumParts.join(" · ")}` : ""})`,
            });
            const qTree = qBox.createDiv({ cls: "tpt-cc-qdc-diff-tree" });
            for (const row of qDiffItems.slice(0, 60)) {
              const rEl = qTree.createDiv({ cls: "tpt-cc-qdc-diff-row" });
              rEl.style.paddingLeft = `${Math.min(6, Number(row.depth) || 0) * 14}px`;
              this.makeDotEl(rEl, row.color || row.incoming?.color || row.current?.color || "#38BDF8");
              rEl.createSpan({ cls: "tpt-cc-qdc-diff-path", text: `#${row.path}` });
              rEl.createSpan({ cls: `tpt-cc-qdc-diff-pill is-${row.status || "added"}`, text: row.status || "added" });
              if (row.status === "renamed" && row.current?.path) {
                rEl.createSpan({ cls: "tpt-cc-muted", text: `(was #${row.current.path})` });
              } else if (row.status === "recolored" && row.current?.color && row.incoming?.color) {
                rEl.createSpan({ cls: "tpt-cc-muted", text: `(${row.current.color} → ${row.incoming.color})` });
              } else if (row.description) {
                const shortDesc = row.description.length > 68 ? `${row.description.slice(0, 65)}…` : row.description;
                rEl.createSpan({ cls: "tpt-cc-muted", text: `— ${shortDesc}` });
              }
            }
            if (qDiffItems.length > 60) {
              qTree.createDiv({ cls: "tpt-cc-muted", text: `…and ${qDiffItems.length - 60} more inductive code(s)` });
            }
            if (qualCodes.length > 0) {
              const qRow = qBox.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-6" });
              const qImpBtn = qRow.createEl("button", {
                type: "button",
                cls: "mod-cta tpt-cc-mini-btn",
                text: `🔬 Import ${qualCodes.length} Inductive Code${qualCodes.length === 1 ? "" : "s"} into Qualitative Studio`,
              });
              qImpBtn.addEventListener("click", async () => {
                if (qual && typeof qual.importQualitativeCodebookXml === "function" && d.qualitativeCodebookXml) {
                  const res = await qual.importQualitativeCodebookXml(d.qualitativeCodebookXml);
                  new Notice(`🔬 Imported ${res.importedCount} inductive code(s) into Qualitative Studio.`);
                  this.render();
                } else if (d.qualitativeCodebookXml) {
                  const saved = await this.plugin.writeVaultTextFileWithExt("_QDA_Imports", "Qualitative_Studio_Codebook", ".qdc", d.qualitativeCodebookXml);
                  new Notice(`💾 Saved Qualitative_Studio_Codebook.qdc to ${saved.path} (enable Qualitative Studio to merge directly).`);
                }
              });
            }
          }
          if (this.diffBundledChronicleMd && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime === "function") {
            const bChronRow = sumBar.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-6" });
            const bChronBtn = bChronRow.createEl("button", {
              type: "button",
              cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
              text: "📜 Inspect Bundled Study Chronicle (Read-Only)",
            });
            setObsTip(bChronBtn, "This Share Kit includes a /06_Study_Chronicle/ snapshot — open it safely in Read-Only Inspect Mode");
            bChronBtn.addEventListener("click", async () => {
              const rt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(this.app || this.plugin?.app);
              const res = await rt.importMarkdownText(this.diffBundledChronicleMd, { activate: false });
              if (res.ok) {
                this.activeTab = "chronicle";
                new Notice(`Opened bundled Study Chronicle "${res.chronicle.studyName}" in 👁️ Read-Only Inspect Mode.`);
                this.render();
              } else {
                new Notice(`Could not parse bundled Study Chronicle: ${res.error}`);
              }
            });
          }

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
        return;
      }

      // Sub-Tab 3: Methods-Section Transparency Boilerplate
      const methCard = container.createDiv({ cls: "tpt-cc-card" });
      methCard.createEl("h3", {
        cls: "tpt-cc-card-title",
        text: "Methods-Section Transparency Boilerplate",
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
        const ok = await copyCcText(copyMethBtn, methodsMd);
        new Notice(ok ? "📋 Copied publication-ready Methods Transparency Boilerplate." : "Clipboard unavailable.");
      });
      const stageMethBtn = methBtns.createEl("button", {
        type: "button",
        cls: `tpt-cc-mini-btn tpt-cc-kit-pill${ing.includeMethodsBoilerplate ? " is-staged" : ""}`,
        text: ing.includeMethodsBoilerplate ? "✓ Staged in Share Kit" : "+ Stage in Share Kit",
      });
      stageMethBtn.addEventListener("click", () => {
        this.shareCart = Object.assign({}, this.shareCart, {
          ingredients: Object.assign({}, this.shareCart.ingredients, {
            includeMethodsBoilerplate: !this.shareCart.ingredients.includeMethodsBoilerplate,
          }),
        });
        this.render();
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

      const popMethBtn = methBtns.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "⤢ Pop Out",
      });
      setObsTip(popMethBtn, "Open Methods-Section Transparency Boilerplate in a spacious, resizable editor dialog");
      popMethBtn.addEventListener("click", () => {
        new TextPopoutModal(this.app, {
          title: "Methods-Section Transparency Boilerplate",
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
          subtitle: "Edit, copy, or save your publication-ready Methods protocol (drag bottom-right corner to resize).",
          text: methodsMd,
          editable: true,
          saveLabel: "💾 Save as Vault .md",
          onSave: async (editedText) => {
            const dateStr = new Date().toISOString().slice(0, 10);
            const file = await this.plugin.writeVaultMarkdownFile(
              this.plugin.settings.objectivesFolder || "_Research_Objectives",
              `Methods_Coding_Protocol_${dateStr}`,
              editedText,
              { openAfter: true }
            );
            new Notice(`Saved Methods Transparency note: ${file.path}`);
          },
        }).open();
      });

      methCard.createEl("pre", { cls: "tpt-cc-rubric-pre tpt-cc-methods-pre", text: methodsMd });
    }

    // ── TAB 5: SUITE COCKPIT & LAUNCHPAD ─────────────────────────────────────

    // ── 👥 TEAM & IRR (Cohen's / Fleiss' κ · Consensus Adjudication) ─────────

    getTeamState() {
      if (!this.team) {
        this.team = { codings: [], units: [], irr: null, harvestNote: "", drafts: {}, theme: "dark", sources: [], adjudications: null };
      }
      if (!Array.isArray(this.team.adjudications)) this.team.adjudications = this.plugin.getIrrAdjudications("vault");
      return this.team;
    }

    recomputeTeamIrr() {
      const team = this.getTeamState();
      const tax = this.plugin.resolveActiveTaxonomy();
      const harvest = CommandCenterCore.buildCodedUnitsFromCodings(team.codings, { taxonomy: { slots: tax.slots } });
      team.units = harvest.units;
      team.irr = CommandCenterCore.computeInterRaterReliability(team.units);
      team.harvestNote = `${team.codings.length} coding(s) from ${team.sources.length} source(s) · ${harvest.multiCoderUnits} shared unit(s) · ${harvest.singletonUnits} single-coder unit(s)${harvest.skipped ? ` · ${harvest.skipped} skipped` : ""}`;
    }

    renderTeamIrrPanel(container) {
      const team = this.getTeamState();
      const card = container.createDiv({ cls: "tpt-cc-card tpt-cc-team-card" });
      card.createEl("h3", { cls: "tpt-cc-card-title", text: "👥 Team & IRR · Multi-Coder Reliability" });

      const pills = card.createDiv({ cls: "tpt-cc-btn-row tpt-cc-team-pills" });
      const coderId = this.plugin.getCoderId();
      const coderPill = pills.createEl("button", {
        cls: `tpt-cc-cell-pill ${coderId ? "is-ok" : "is-outdated"}`,
        text: coderId ? `#coder-${coderId}` : "Set Coder ID…",
      });
      setObsTip(coderPill, "Your coder identity (Settings → Taxonomy Triage → Coder ID)");
      coderPill.addEventListener("click", () => this.plugin.openOwnSettingsTab?.());
      pills.createSpan({ cls: "tpt-cc-muted", text: team.sources.length ? `Sources: ${team.sources.slice(-4).join(", ")}` : "" });

      const acts = card.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-8" });
      const scanBtn = acts.createEl("button", { cls: "tpt-cc-btn tpt-cc-btn-cta", text: "🔍 Scan Vault Notes Tagged #coder-*" });
      scanBtn.addEventListener("click", async () => {
        const res = await this.plugin.scanVaultNotesForCoderCodings();
        team.codings = team.codings.filter((c) => !c._vault).concat(res.codings.map((c) => Object.assign({ _vault: true }, c)));
        if (!team.sources.includes("vault notes")) team.sources.push("vault notes");
        this.recomputeTeamIrr();
        new Notice(`🔍 ${res.notes} coder-tagged note(s): ${team.harvestNote}`);
        this.render();
      });
      const impBtn = acts.createEl("button", { cls: "tpt-cc-btn", text: "📥 Import Coder Bundle (.json / .qdpx)" });
      impBtn.addEventListener("click", () =>
        this.plugin.pickIrrBundleFile((parsed) => {
          for (const c of parsed.codings || []) team.codings.push(c);
          for (const u of parsed.units || []) {
            for (const [cid, slot] of Object.entries(u.ratings || {})) {
              team.codings.push({ coderId: cid, slot, sourceKey: u.sourceKey || "", page: u.page || "", quote: u.quote || "" });
            }
          }
          team.sources.push(parsed.fileName || "bundle");
          this.recomputeTeamIrr();
          new Notice(`📥 Imported ${parsed.fileName}: ${team.harvestNote}`);
          this.render();
        })
      );
      const expBtn = acts.createEl("button", { cls: "tpt-cc-btn", text: "⬆️ Export My Coding Bundle (.json)" });
      expBtn.addEventListener("click", async () => {
        const f = await this.plugin.exportMyIrrCodingBundle(team.codings, { studyName: "Vault" });
        if (f) new Notice(`⬆️ Saved ${f.path}`);
      });
      const resetBtn = acts.createEl("button", { cls: "tpt-cc-mini-btn", text: "Reset" });
      resetBtn.addEventListener("click", () => {
        team.codings = [];
        team.units = [];
        team.irr = null;
        team.sources = [];
        this.render();
      });

      if (!team.irr) {
        card.createDiv({
          cls: "tpt-cc-muted tpt-cc-mt-8",
          text: "Each teammate codes the same sources and shares a .json bundle or REFI-QDA .qdpx (or tags their notes #coder-<id>). Cohen's κ is used for 2 coders and Fleiss' κ for 3 or more.",
        });
        return;
      }
      this.renderTeamIrrResults(card);
    }

    renderTeamIrrResults(card) {
      const team = this.getTeamState();
      const irr = team.irr;
      const tax = this.plugin.resolveActiveTaxonomy();
      const slots = CommandCenterCore.normalizePaletteSlots(tax.slots);
      const prog = CommandCenterCore.summarizeAdjudicationProgress(team.units, team.adjudications);
      card.createDiv({ cls: "tpt-cc-item-desc tpt-cc-mt-8", text: team.harvestNote });

      const kpis = card.createDiv({ cls: "tpt-cc-team-kpis" });
      const kCls = irr.kappa == null ? "" : irr.kappa >= 0.61 ? " is-ok" : irr.kappa >= 0.41 ? " is-warn" : " is-outdated";
      kpis.createSpan({ cls: `tpt-cc-team-kpi${kCls}`, text: irr.kappa == null ? "κ n/a" : `${irr.methodLabel} = ${irr.kappa.toFixed(3)}` });
      kpis.createSpan({ cls: "tpt-cc-team-kpi", text: irr.label });
      kpis.createSpan({ cls: "tpt-cc-team-kpi", text: `Agreement ${irr.percentAgreement == null ? "n/a" : irr.percentAgreement.toFixed(1) + "%"}` });
      kpis.createSpan({ cls: "tpt-cc-team-kpi", text: `${irr.N_coders} coders · ${irr.N_units} units` });
      if (irr.P_o != null) kpis.createSpan({ cls: "tpt-cc-team-kpi", text: `Pₒ ${irr.P_o.toFixed(3)} · Pₑ ${irr.P_e.toFixed(3)}` });
      kpis.createSpan({ cls: "tpt-cc-team-kpi", text: `Adjudicated ${prog.resolvedCount}/${prog.totalDisagreements}` });
      if (irr.method === "none") {
        card.createDiv({ cls: "tpt-cc-muted", text: "At least two coders must code the same passages before κ can be computed." });
        return;
      }

      const bars = card.createDiv({ cls: "tpt-cc-team-bars" });
      for (const ps of irr.perSlot) {
        const s = slots.find((x) => x.num === String(ps.slot)) || slots[0];
        const row = bars.createDiv({ cls: "tpt-cc-team-bar-row" });
        const lbl = row.createSpan({ cls: "tpt-cc-team-bar-label" });
        this.makeDotEl(lbl, s.hex);
        lbl.createSpan({ text: ` ${s.num} · ${s.name}` });
        const track = row.createSpan({ cls: "tpt-cc-team-bar-track" });
        const fillCls = ps.kappa == null ? "" : ps.kappa >= 0.61 ? " is-ok" : ps.kappa >= 0.41 ? " is-warn" : " is-low";
        const fill = track.createSpan({ cls: `tpt-cc-team-bar-fill${fillCls}` });
        const kv = ps.kappa == null ? 0 : Math.max(0, Math.min(1, ps.kappa));
        setCssVar(fill, "--tpt-cc-bar-w", `${(kv * 100).toFixed(1)}%`);
        row.createSpan({ cls: "tpt-cc-team-bar-val", text: ps.kappa == null ? "n/a" : ps.kappa.toFixed(2) });
      }

      const svgRes = CommandCenterCore.renderIrrConfusionMatrixSVG(irr, { taxonomy: { slots: tax.slots }, theme: team.theme });
      const svgHost = card.createDiv({ cls: "tpt-cc-team-svg" });
      appendSvgNodeSafely(svgHost, svgRes.svg);
      const svgEl = svgHost.querySelector("svg");
      if (svgEl) {
        svgEl.setAttribute("width", "100%");
        svgEl.removeAttribute("height");
      }

      const apaText = () =>
        CommandCenterCore.buildApaIrrParagraph(irr, {
          studyName: "",
          resolvedCount: prog.resolvedCount,
          totalDisagreements: prog.totalDisagreements,
          taxonomy: { slots: tax.slots },
        });
      const exp = card.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-8" });
      const apaBtn = exp.createEl("button", { cls: "tpt-cc-btn", text: "📋 Copy APA 7 IRR Paragraph" });
      apaBtn.addEventListener("click", async () => {
        try {
          const ok = await copyCcText(apaBtn, apaText());
          new Notice(ok ? "📋 Copied APA 7 IRR Methods paragraph." : "Clipboard unavailable.");
        } catch (_) {
          new Notice("Clipboard unavailable.");
        }
      });
      const svgBtn = exp.createEl("button", { cls: "tpt-cc-btn", text: "⬇️ Export IRR Confusion Matrix (.svg)" });
      svgBtn.addEventListener("click", async () => {
        const f = await this.plugin.exportIrrConfusionMatrixSvg(svgRes);
        if (f) new Notice(`⬇️ Saved ${f.path}`);
      });
      const themeBtn = exp.createEl("button", { cls: "tpt-cc-mini-btn", text: team.theme === "dark" ? "☀️ Light matrix" : "🌙 OLED matrix" });
      themeBtn.addEventListener("click", () => {
        team.theme = team.theme === "dark" ? "light" : "dark";
        this.render();
      });
      if (team.adjudications.length) {
        const logBtn = exp.createEl("button", { cls: "tpt-cc-btn", text: "📝 Save Adjudication Log Note" });
        logBtn.addEventListener("click", async () => {
          await this.plugin.saveIrrAdjudicationLogNote({ irr, records: team.adjudications, apaParagraph: apaText(), studyName: "Team" });
        });
      }
      card.createEl("p", { cls: "tpt-cc-team-apa", text: apaText() });

      if (prog.coderAlignment.length) {
        card.createDiv({
          cls: "tpt-cc-item-desc",
          text: `Coder alignment with consensus: ${prog.coderAlignment.map((c) => `#coder-${c.coderId} ${c.pct == null ? "n/a" : c.pct.toFixed(0) + "%"} (${c.agree}/${c.n})`).join(" · ")}`,
        });
      }

      const queue = CommandCenterCore.extractDisagreementQueue(team.units, { taxonomy: { slots: tax.slots }, adjudications: team.adjudications });
      const qWrap = card.createEl("details", { cls: "tpt-cc-team-queue" });
      qWrap.open = true;
      qWrap.createEl("summary", { text: `⚖️ Disagreement Adjudication Queue (${queue.length} open · ${prog.resolvedCount} locked)` });
      if (!queue.length) qWrap.createDiv({ cls: "tpt-cc-muted", text: prog.totalDisagreements ? "All disagreements are adjudicated." : "No disagreements." });
      for (const item of queue.slice(0, 60)) {
        const row = qWrap.createDiv({ cls: "tpt-cc-team-q-row" });
        row.createEl("blockquote", { cls: "tpt-cc-team-quote", text: item.quote.length > 420 ? `${item.quote.slice(0, 419)}…` : item.quote });
        const meta = row.createDiv({ cls: "tpt-cc-team-q-meta" });
        meta.createSpan({ cls: "tpt-cc-muted", text: `${item.sourceKey}${item.page ? ` · p. ${item.page}` : ""} · ${item.distinctSlots} codes` });
        for (const c of item.coders) {
          const chip = meta.createSpan({ cls: "tpt-cc-team-coder-chip" });
          this.makeDotEl(chip, c.hex);
          chip.createSpan({ text: ` ${c.coderId.toUpperCase()}: ${c.slot}` });
          setObsTip(chip, `${c.name} (slot ${c.slot})`);
        }
        const draft = team.drafts[item.unitId] || { slot: item.majoritySlot ? String(item.majoritySlot) : "", rationale: "" };
        team.drafts[item.unitId] = draft;
        const ctl = row.createDiv({ cls: "tpt-cc-btn-row" });
        const sel = mountCcAvionicsSelect(ctl, {
          app: this.app,
          compact: true,
          heading: "CONSENSUS TAXONOMY SLOT",
          value: draft.slot || "",
          options: [
            { value: "", label: "Consensus slot…" },
            ...slots.map((s) => ({ value: String(s.num), label: `${s.num} · ${s.name}`, swatchHex: s.hex })),
          ],
          onChange: (v) => {
            draft.slot = v;
          },
        });
        const rat = ctl.createEl("input", { type: "text", cls: "tpt-cc-input tpt-cc-flex-grow", placeholder: "Consensus rationale (documented in the adjudication log)…" });
        rat.value = draft.rationale;
        rat.addEventListener("input", () => {
          draft.rationale = rat.value;
        });
        const lock = ctl.createEl("button", { cls: "tpt-cc-mini-btn tpt-cc-btn-cta", text: "✅ Lock Consensus" });
        lock.addEventListener("click", async () => {
          const rec = CommandCenterCore.buildAdjudicationRecord(item, {
            consensusSlot: draft.slot,
            rationale: draft.rationale,
            adjudicatedBy: this.plugin.getCoderId(),
          });
          if (!rec) {
            new Notice("Choose a consensus slot first.");
            return;
          }
          team.adjudications = team.adjudications.filter((r) => r.unitId !== rec.unitId).concat([rec]);
          await this.plugin.saveIrrAdjudications(team.adjudications, "vault");
          delete team.drafts[item.unitId];
          new Notice(`✅ Locked consensus slot ${rec.consensusSlot}.`);
          this.render();
        });
      }
    }

    renderCockpitTab(container, driftInfo) {
      // Standalone ✨ AI Zing Discoverability Banner for Triage-only users
      if (!this.plugin.hasTaxonomyNoteTakerActive()) {
        const zingTip = container.createDiv({ cls: "tpt-cc-callout tpt-cc-callout-ok tpt-cc-mb-10" });
        zingTip.createEl("strong", { text: "✨ Selective Text AI Zing is Active: " });
        zingTip.createSpan({
          text: "Highlight any sentence or paragraph in a Markdown note and click the floating ✨ AI Zing pill (or right-click → ✨ AI Zing Selected Text) to semantically code just that block. Install optional Taxonomy Note-Taker to unlock Alt+1..9 manual coding and 1-click hover Promote / Re-Slot / Dismiss pills.",
        });
      }

      // Zotero Desktop Live Bridge Status Callout
      const zPort = this.getZoteroPort();
      const zBar = container.createDiv({ cls: "tpt-cc-callout tpt-cc-cockpit-top" });
      const zLeft = zBar.createDiv({ cls: "tpt-cc-title-line" });
      zLeft.createSpan({ cls: "tpt-cc-item-name", text: `Zotero Desktop Local API (http://localhost:${zPort})` });
      const zCls =
        this.zoteroPing.status === "online"
          ? "tpt-cc-badge tpt-cc-badge-ok"
          : this.zoteroPing.status === "limited" || this.zoteroPing.status === "offline"
          ? "tpt-cc-badge tpt-cc-badge-warn"
          : "tpt-cc-badge";
      const zBadge = zLeft.createSpan({ cls: zCls, text: this.zoteroPing.label });
      if (this.zoteroPing && this.zoteroPing.suiteHttpError) {
        const suiteErrBadge = zLeft.createSpan({
          cls: "tpt-cc-badge tpt-cc-badge-warn",
          text: `⚠ ${this.zoteroPing.suiteHttpError}`,
        });
        setObsTip(
          suiteErrBadge,
          "Zotero Local API responded on /api, but /aporia-atelier/suite returned an error (for example, a fail-closed IRB Shield guard or bridge fault)."
        );
      }
      if (this.zoteroPing.status === "limited") {
        setObsTip(
          zBadge,
          `Zotero Desktop IS running on port ${zPort}! To unlock live item search, enable 'Allow other applications on this computer to communicate with Zotero' under Zotero → Settings → Advanced.`
        );
      }
      const pingBtn = zBar.createEl("button", { cls: "tpt-cc-mini-btn", text: "↻ Re-Ping" });
      pingBtn.addEventListener("click", () => this.runZoteroPing());

      // Suite Plugins Matrix Table
      const detected = this.plugin.getDetectedSuitePlugins();
      const driftById = new Map((driftInfo.peers || []).map((p) => [p.id, p]));
      const missingBratSlugs = detected
        .filter((p) => p && !p.installed && p.bratSlug)
        .map((p) => p.bratSlug);
      if (missingBratSlugs.length > 0) {
        const bratRow = container.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mb-8" });
        const copyMissingBtn = bratRow.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: `📋 Copy All Missing BRAT Slugs (${missingBratSlugs.length})`,
        });
        setObsTip(copyMissingBtn, "Copy GitHub BRAT slugs for all uninstalled Aporia Atelier Obsidian companions (one per line)");
        copyMissingBtn.addEventListener("click", () => {
          const text = missingBratSlugs.join("\n");
          const doc = copyMissingBtn.ownerDocument || document;
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.copyTextInHostWindow === "function") {
            void AporiaPipelineGuideUI.copyTextInHostWindow(doc, text);
            AporiaPipelineGuideUI.showWindowAwareNotice(doc, `Copied ${missingBratSlugs.length} BRAT slug(s) to clipboard.`, 3000);
          } else if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
            void navigator.clipboard.writeText(text);
            new Notice(`Copied ${missingBratSlugs.length} BRAT slug(s) to clipboard.`);
          }
        });
      }

      const wrap = container.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const hr = table.createEl("thead").createEl("tr");
      hr.createEl("th", { text: "Aporia Atelier Plugin" });
      hr.createEl("th", { text: "Status & Version" });
      hr.createEl("th", { text: "Palette Sync" });
      hr.createEl("th", { text: "Quick Actions" });

      const resolveCockpitStageId = (pid, layerVal) => {
        const id = String(pid || "");
        if (id === "taxonomy-zotero-sync" || id === "zotlit-zotflow-bridge" || id === "library-sentinel" || id === "zotero-library-sentinel") return "l0";
        if (id === "taxonomy-notetaker" || id === "zotero-taxonomy-notetaker") return "l1";
        if (id === "qualitative-studio" || id === "zotero-qualitative-studio") return "l15";
        if (id === "taxonomy-pdf-triage" || id === "zotero-taxonomy-triage") return "l2";
        if (id === "taxonomy-constellation" || id === "zotero-taxonomy-constellation") return "l3";
        if (id === "evidence-loom" || id === "zotero-evidence-loom") return "l35";
        if (id === "citation-provenance" || id === "zotero-citation-provenance") return "l4";
        if (id === "atelier-organon" || id === "zotero-atelier-organon") return "l5-ai";
        if (id === "vault-fleet-sync" || id === "aporia-atelier-mcp") return "l5-fleet";
        if (layerVal === 0) return "l0";
        if (layerVal === 1) return "l1";
        if (layerVal === 1.5) return "l15";
        if (layerVal === 2) return "l2";
        if (layerVal === 3) return "l3";
        if (layerVal === 3.5) return "l35";
        if (layerVal === 4) return "l4";
        if (layerVal === 5) return "l5-ai";
        if (layerVal === 6) return "l5-fleet";
        return null;
      };

      const tbody = table.createEl("tbody");
      for (const p of detected) {
        const tr = tbody.createEl("tr");
        const mTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
        const tl = mTd.createDiv({ cls: "tpt-cc-title-line" });
        tl.createSpan({ cls: "tpt-cc-item-name", text: p.name });
        const stId = resolveCockpitStageId(p.id, p.layer);
        if (stId && typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.appendPipelineStagePill) {
          AporiaPipelineGuideUI.appendPipelineStagePill(tl, this.app, stId, { compact: true, initialPage: stId });
        } else {
          tl.createSpan({ cls: "tpt-cc-item-id", text: p.layerLabel || `Layer ${p.layer}` });
        }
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
          btn.addEventListener("click", () => act.run(btn));
        }
      }

      // Zotero Desktop & MCP Companion Plugins Matrix (All 8 Zotero Plugins incl. Library Sentinel + MCP)
      const zCompanions =
        typeof this.plugin.getZoteroCompanionSuitePlugins === "function"
          ? this.plugin.getZoteroCompanionSuitePlugins(this.zoteroPing && this.zoteroPing.suitePlugins)
          : [];
      if (zCompanions.length > 0) {
        const zWrap = container.createDiv({ cls: "tpt-cc-table-wrap tpt-cc-mt-12" });
        const zTable = zWrap.createEl("table", { cls: "tpt-cc-table" });
        const zHr = zTable.createEl("thead").createEl("tr");
        zHr.createEl("th", { text: "Zotero Desktop & MCP Suite Companions" });
        zHr.createEl("th", { text: "Live Status" });
        zHr.createEl("th", { text: "Links" });
        const zBody = zTable.createEl("tbody");
        for (const zp of zCompanions) {
          const tr = zBody.createEl("tr");
          const mTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
          const tl = mTd.createDiv({ cls: "tpt-cc-title-line" });
          tl.createSpan({ cls: "tpt-cc-item-name", text: zp.name });
          const zStId = resolveCockpitStageId(zp.id, zp.layer);
          if (zStId && typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.appendPipelineStagePill) {
            AporiaPipelineGuideUI.appendPipelineStagePill(tl, this.app, zStId, { compact: true, initialPage: zStId });
          } else {
            tl.createSpan({ cls: "tpt-cc-item-id", text: zp.layerLabel });
          }
          if (zp.description) mTd.createDiv({ cls: "tpt-cc-item-desc", text: zp.description });

          const stTd = tr.createEl("td", { cls: "tpt-cc-status-cell" });
          stTd.createSpan({
            cls: `tpt-cc-cell-pill ${zp.installed ? "is-ok" : "is-disabled"}`,
            text: zp.statusLabel,
          });

          const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
          const actRow = actTd.createDiv({ cls: "tpt-cc-btn-row" });
          for (const act of zp.actions || []) {
            const btn = actRow.createEl("button", { cls: "tpt-cc-mini-btn", text: act.label });
            if (act.tooltip) setObsTip(btn, act.tooltip);
            btn.addEventListener("click", () => act.run(btn));
          }
        }
      }

      // Team & IRR panel positioned below the Researcher Suite Plugin matrix
      this.renderTeamIrrPanel(container);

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

      const zdPlugin = this.app?.plugins?.plugins?.["taxonomy-zotero-sync"] || null;
      if (zdPlugin && typeof zdPlugin.openSyncSettingsModal === "function") {
        const syncCfgBtn = craftRow.createEl("button", {
          cls: "tpt-cc-btn",
          text: "⇄ Zotero Sync Settings",
        });
        setObsTip(syncCfgBtn, "Open branded Zotero 2-Way Sync & Auto-Sync Control dialog");
        syncCfgBtn.addEventListener("click", () => zdPlugin.openSyncSettingsModal(syncCfgBtn));
      }

      const setBtn = craftRow.createEl("button", {
        cls: "tpt-cc-btn",
        text: "⚙️ Plugin Settings",
      });
      setBtn.addEventListener("click", () => this.plugin.openOwnSettingsTab());

      // Collapsible Handyman's Workbench Pegboard (Pillar 7)
      this.renderHandymanWorkbench(container, driftInfo);
    }

    renderHandymanWorkbench(container, driftInfo) {
      const activeProfiles = (this.plugin.settings.researchProfiles || []).filter((p) => p && !p.archived);
      const driftedObjCount = activeProfiles.filter((p) => CommandCenterCore.isObjectiveDrifted(p)).length;
      const pill = CommandCenterCore.computeHandymanPassiveBadge({
        audit: this.handymanAudit,
        driftInfo,
        assets: this.researchAssets || [],
        objectiveDriftCount: driftedObjCount,
      });
      const strip = container.createDiv({ cls: "tpt-cc-handyman-strip tpt-cc-mt-12" });
      const left = strip.createDiv({ cls: "tpt-cc-handyman-strip-left" });
      const topLine = left.createDiv({ cls: "tpt-cc-title-line" });
      topLine.createSpan({ cls: "tpt-cc-item-name", text: "🔧 Handyman's Workbench" });
      topLine.createSpan({
        cls:
          pill.tone === "warn"
            ? "tpt-cc-badge tpt-cc-badge-warn"
            : pill.tone === "ok"
            ? "tpt-cc-badge tpt-cc-badge-ok"
            : "tpt-cc-badge",
        text: pill.shortStatus,
      });
      const showMottos = this.plugin.settings.showHandymanMottos !== false;
      if (showMottos) {
        const mottoIdx = Number(this.plugin.settings.handymanMottoIndex || 0);
        left.createDiv({
          cls: "tpt-cc-handyman-motto",
          text: `“${CommandCenterCore.getHandymanMotto(mottoIdx)}” — Also pinned in the top bar for 1-click access from any tab.`,
        });
      } else {
        left.createDiv({
          cls: "tpt-cc-muted",
          text: "Dry-run diagnostics, safe 1-click repairs & duplicate cleanup — also pinned in the top bar.",
        });
      }

      const right = strip.createDiv({ cls: "tpt-cc-btn-row" });
      const openBtn = right.createEl("button", {
        type: "button",
        cls: "tpt-cc-btn tpt-cc-btn-handyman is-amber-cta",
        text: "🔧 Open Handyman's Workbench…",
      });
      openBtn.addEventListener("click", () => {
        this.openHandymanWorkbenchModal({ autoSweep: true });
      });
    }

    // ── TAB 6: RESEARCH ASSETS & TRIAGE ANALYTICS ────────────────────────────

    renderAnalyticsTab(container, allAssets) {
      const stats =
        this.triageAnalytics ||
        CommandCenterCore.computeCorpusTriageStats({
          corpusItems: this.plugin._lastCorpusSaturationItems || [],
          assets: allAssets,
          objectives: this.plugin.settings.researchProfiles || [],
          saturation: this.corpusSaturation || [],
          taxonomy: this.plugin.resolveActiveTaxonomy(),
        });
      const activeChartId = CommandCenterCore.normalizeAnalyticsChartId(this.activeAnalyticsChartId);
      const activeChartMeta =
        CommandCenterCore.ANALYTICS_CHARTS.find((c) => c.id === activeChartId) ||
        CommandCenterCore.ANALYTICS_CHARTS[0];
      const liveConstellation = this.plugin.getLiveConstellationContext();
      const liveIrr = this.team && this.team.irr ? this.team.irr : null;
      const scopeLabel = this.app?.vault?.getName?.() || "Workspace Corpus";
      const ac = stats.authorConcentration || { totalAttributed: 0, nEff: 0, echoChamberRisk: false, uniqueAuthors: 0 };
      const ing = this.shareCart.ingredients;
      const anyPosterStaged = Boolean(ing.includeExecutivePoster || ing.includeOledBrief);

      const deck = container.createDiv({ cls: "tpt-cc-analytics-deck" });
      const sum = deck.createDiv({ cls: "tpt-cc-analytics-summary" });
      const sumLeft = sum.createDiv({ cls: "tpt-cc-title-line" });
      sumLeft.createSpan({ cls: "tpt-cc-item-name", text: "📊 8-Chart Pure-Vector Analytics Gallery & Executive Poster" });
      sumLeft.createSpan({
        cls: "tpt-cc-badge",
        text: `${stats.totalPapers} paper${stats.totalPapers === 1 ? "" : "s"} · ${stats.totalPassages} passages · ${stats.totalAssets} assets (${stats.totalAssetSizeLabel})`,
      });
      if (this.corpusScanMeta && this.corpusScanMeta.truncated) {
        const trPill = sumLeft.createSpan({
          cls: "tpt-cc-badge tpt-cc-badge-warn",
          text: `Showing ${stats.totalPapers} of ${this.corpusScanMeta.totalMatchedCandidates}`,
        });
        setObsTip(trPill, "Raise Max corpus scan papers in Settings → Scalability & index limits to scan the entire vault.");
      }
      if (ac.totalAttributed > 0 && ac.echoChamberRisk) {
        const ec = sumLeft.createSpan({
          cls: "tpt-cc-badge tpt-cc-badge-warn",
          text: `N_eff ${ac.nEff.toFixed(1)} (<5)`,
        });
        setObsTip(ec, "Author Concentration N_eff < 5.0 — inspect Chart 6 for single-lab echo-chamber check");
      }
      if (stats.blindSpots && stats.blindSpots.length > 0 && stats.totalSlotCoded > 0) {
        const bs = sumLeft.createSpan({
          cls: "tpt-cc-badge tpt-cc-badge-warn",
          text: `${stats.blindSpots.length} thin slot${stats.blindSpots.length === 1 ? "" : "s"}`,
        });
        setObsTip(bs, `Low-coverage coding slots: ${stats.blindSpots.join(", ")}`);
      }

      const sumBtns = sum.createDiv({ cls: "tpt-cc-btn-row" });
      const themeBtn = sumBtns.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: this.analyticsTheme === "dark" ? "🌙 Dark OLED" : "☀️ Light",
      });
      setObsTip(themeBtn, "Toggle Dark OLED (#05070a) or crisp Light/Print vector theme");
      themeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.analyticsTheme = this.analyticsTheme === "dark" ? "light" : "dark";
        this.render();
      });

      const stagePosterBtn = sumBtns.createEl("button", {
        type: "button",
        cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-share-toggle-btn${anyPosterStaged ? " is-staged is-loaded-toggle" : ""}`,
        text: anyPosterStaged ? "✓ Poster & Brief in Share Kit" : "🎁 Stage Poster / Brief in Share Kit",
        attr: { "aria-pressed": anyPosterStaged ? "true" : "false" },
      });
      setObsTip(
        stagePosterBtn,
        anyPosterStaged
          ? "Executive Poster (.pdf) and OLED Progress Brief (.html) are staged in Share Kit Cart (/05_Analytics/) — click to remove"
          : "Add Executive Poster (.pdf) and OLED Progress Brief (.html) directly to the global Share Kit Cart (/05_Analytics/)"
      );
      stagePosterBtn.addEventListener("click", () => {
        const nextVal = !anyPosterStaged;
        this.shareCart = Object.assign({}, this.shareCart, {
          ingredients: Object.assign({}, this.shareCart.ingredients, {
            includeExecutivePoster: nextVal,
            includeOledBrief: nextVal,
          }),
        });
        new Notice(nextVal ? "🎁 Staged Executive Poster & OLED Progress Brief in Share Kit Cart." : "Removed Poster & Brief from Share Kit Cart.");
        this.render();
      });

      const expSvgBtn = sumBtns.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: "⬇️ Export Chart (.svg)",
      });
      setObsTip(expSvgBtn, `Save "${activeChartMeta.title}" as a pure-vector .svg into Triage Reports`);
      expSvgBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          const f = await this.plugin.exportTriageAnalyticsAsset(stats, {
            format: "svg",
            theme: this.analyticsTheme,
            scopeName: scopeLabel,
            chartId: activeChartId,
            bucket: this.analyticsVelocityBucket,
            irrResult: liveIrr,
            constellation: liveConstellation,
          });
          new Notice(`⬇️ Saved vector chart SVG: ${f.path}`);
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (err) {
          new Notice(`Export SVG failed: ${err.message}`);
        }
      });

      const expPdfBtn = sumBtns.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: "📄 Export Poster (.pdf)",
      });
      setObsTip(expPdfBtn, `Export "${activeChartMeta.title}" as a pure-JS native vector PDF 1.4 poster`);
      expPdfBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          const f = await this.plugin.exportTriageAnalyticsAsset(stats, {
            format: "pdf",
            theme: this.analyticsTheme,
            scopeName: scopeLabel,
            chartId: activeChartId,
            bucket: this.analyticsVelocityBucket,
            irrResult: liveIrr,
            constellation: liveConstellation,
          });
          new Notice(`📄 Saved vector PDF poster: ${f.path}`);
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (err) {
          new Notice(`Export PDF failed: ${err.message}`);
        }
      });

      const expHtmlBtn = sumBtns.createEl("button", {
        cls: "tpt-cc-mini-btn",
        text: "🌐 Export OLED Progress Brief (.html)",
      });
      setObsTip(expHtmlBtn, "Save a self-contained #05070a dark-first HTML progress brief embedding active charts & KPIs");
      expHtmlBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          const f = await this.plugin.exportTriageAnalyticsAsset(stats, {
            format: "html",
            theme: "dark",
            scopeName: scopeLabel,
            chartId: activeChartId,
            bucket: this.analyticsVelocityBucket,
            irrResult: liveIrr,
            constellation: liveConstellation,
          });
          new Notice(`🌐 Saved OLED Progress Brief HTML: ${f.path}`);
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (err) {
          new Notice(`Export HTML failed: ${err.message}`);
        }
      });

      // Compact Staging Strip synced with Share Kit Cart
      const stageBar = deck.createDiv({ cls: "tpt-cc-analytics-stage-bar" });
      stageBar.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: "SHARE KIT /05_ANALYTICS/" });
      for (const [k, lbl] of [
        ["includeExecutivePoster", "Executive Poster (.pdf)"],
        ["includeOledBrief", "OLED Progress Brief (.html)"],
        ["includePrismaFunnel", "PRISMA Funnel (.svg)"],
      ]) {
        const isStagedIng = Boolean(ing[k]);
        const pill = stageBar.createEl("button", {
          type: "button",
          cls: `tpt-cc-pill tpt-cc-kit-pill aa-share-toggle-btn${isStagedIng ? " is-staged is-active is-loaded-toggle" : ""}`,
          text: `${isStagedIng ? "✓" : "🎁 +"} ${lbl}`,
          attr: { "aria-pressed": isStagedIng ? "true" : "false" },
        });
        pill.addEventListener("click", () => {
          this.shareCart = Object.assign({}, this.shareCart, {
            ingredients: Object.assign({}, this.shareCart.ingredients, { [k]: !isStagedIng }),
          });
          this.render();
        });
      }
      const openStudioLink = stageBar.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-layout-controls",
        text: "Open Share Studio →",
      });
      openStudioLink.addEventListener("click", () => {
        this.activeTab = "share";
        this.shareSubTab = "builder";
        this._pendingScrollReset = true;
        this.render();
      });

      const deckBody = deck.createDiv({ cls: "tpt-cc-analytics-body" });

      const kpiGrid = deckBody.createDiv({ cls: "tpt-cc-kpi-grid" });
      const kpiCards = [
        {
          label: "Papers Triaged",
          value: String(stats.totalPapers),
          sub: `🔥 T1: ${stats.tier1Count} · ⚡ T2: ${stats.tier2Count} · 💤 T3: ${stats.tier3Count}`,
          tone: "is-kpi-blue",
        },
        {
          label: "Verified Passages",
          value: String(stats.totalPassages),
          sub: `Avg ${stats.avgPassagesPerPaper} passages / paper`,
          tone: "is-kpi-amber",
        },
        {
          label: "Self-Audit Health",
          value: `${stats.auditHealthyPct}%`,
          sub: stats.auditCheckedCount > 0 ? `${stats.auditHealthyCount}/${stats.auditCheckedCount} audited clean` : "Verbatim text-layer anchored",
          tone: "is-kpi-green",
        },
        {
          label: "Objective Saturation",
          value: `${stats.saturationPortfolio?.avgSaturationPct || 0}%`,
          sub: `${stats.saturationPortfolio?.saturatedCount || 0} sat · ${stats.saturationPortfolio?.growingCount || 0} growing · ${stats.saturationPortfolio?.gapCount || 0} gap`,
          tone: "is-kpi-purple",
        },
        {
          label: "Author Diversity (N_eff)",
          value: ac.totalAttributed > 0 ? ac.nEff.toFixed(1) : "n/a",
          sub:
            ac.totalAttributed > 0
              ? ac.echoChamberRisk
                ? `Echo risk (<5.0 · ${ac.uniqueAuthors} voices)`
                : `Healthy (${ac.uniqueAuthors} distinct voices)`
              : "Add @citekey / author metadata",
          tone: "is-kpi-pink",
        },
      ];
      for (const kc of kpiCards) {
        const c = kpiGrid.createDiv({ cls: `tpt-cc-kpi-card ${kc.tone}` });
        c.createDiv({ cls: "tpt-cc-kpi-label", text: kc.label });
        c.createDiv({ cls: "tpt-cc-kpi-val", text: kc.value });
        c.createDiv({ cls: "tpt-cc-kpi-sub", text: kc.sub });
      }

      const galleryNav = deckBody.createDiv({ cls: "tpt-cc-chart-tabs-shell" });
      galleryNav.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: "CHART VIEWS" });
      const chartPills = galleryNav.createDiv({ cls: "tpt-cc-chart-tabs", attr: { role: "tablist" } });
      for (const ch of CommandCenterCore.ANALYTICS_CHARTS) {
        const isAct = activeChartId === ch.id;
        const cBtn = chartPills.createEl("button", {
          type: "button",
          cls: `tpt-cc-chart-tab${isAct ? " is-active" : ""}`,
          text: ch.shortLabel,
          attr: { role: "tab", "aria-selected": isAct ? "true" : "false" },
        });
        setObsTip(cBtn, `${ch.title} — ${ch.caption}`);
        cBtn.addEventListener("click", () => {
          this.activeAnalyticsChartId = ch.id;
          this.plugin.settings.activeAnalyticsChartId = ch.id;
          Promise.resolve(this.plugin.saveSettings()).catch(() => {});
          this.render();
        });
      }

      const captionBar = deckBody.createDiv({ cls: "tpt-cc-chart-caption-row" });
      captionBar.createSpan({ cls: "tpt-cc-muted", text: `${activeChartMeta.title} — ${activeChartMeta.caption}` });
      const rightControls = captionBar.createDiv({ cls: "tpt-cc-pill-group" });
      if (activeChartId === "velocity_sparkline") {
        for (const [bId, bLbl] of [
          ["auto", "Auto"],
          ["daily", "Daily"],
          ["weekly", "Weekly"],
        ]) {
          const isBuck = this.analyticsVelocityBucket === bId;
          const bBtn = rightControls.createEl("button", {
            type: "button",
            cls: `tpt-cc-pill${isBuck ? " is-active" : ""}`,
            text: bLbl,
            attr: { "aria-pressed": isBuck ? "true" : "false" },
          });
          bBtn.addEventListener("click", () => {
            this.analyticsVelocityBucket = bId;
            this.plugin.settings.analyticsVelocityBucket = bId;
            Promise.resolve(this.plugin.saveSettings()).catch(() => {});
            this.render();
          });
        }
      }

      const renderChartForTheme = (th) =>
        CommandCenterCore.renderAnalyticsChartSVG(activeChartId, stats, {
          taxonomy: this.plugin.resolveActiveTaxonomy(),
          theme: th || this.analyticsTheme,
          scopeName: scopeLabel,
          bucket: this.analyticsVelocityBucket,
          irrResult: liveIrr,
          constellation: liveConstellation,
        });

      const svgRes = renderChartForTheme(this.analyticsTheme);
      const chartBaseSlug = `cc-${activeChartId.replace(/_/g, "-")}`;
      const chartStageMeta = {
        title: `${activeChartMeta.title} (${scopeLabel})`,
        fileNameBase: chartBaseSlug,
        stageId: "l2",
        collection: "Command Center Analytics",
        getSvgForTheme: (th) => renderChartForTheme(th).svg,
      };

      const svgStage = deckBody.createDiv({
        cls: `tpt-cc-svg-stage${activeChartId === "executive_one_pager" ? " is-wide-poster" : ""}`,
      });
      appendSvgNodeSafely(svgStage, svgRes.svg);
      if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.enhanceAporiaChartStage === "function") {
        AporiaPipelineGuideUI.enhanceAporiaChartStage(this.app, svgStage, chartStageMeta);
      }
    }

    renderShareKitCartDrawer(parent, allAssets, profiles, packs) {
      const stagedAssets = allAssets.filter((a) => this.selectedAssetIds.has(a.id));
      const cartCounts = CommandCenterCore.countShareKitCartItems(this.shareCart, {
        assets: allAssets,
        recordedChronicleLevels: this.getRecordedChronicleLevelCodes(),
      });
      const ing = this.shareCart.ingredients;
      const packSum = this.getPackSummary();
      const sharePack = this.resolveSharePack(profiles, packs);
      const vaultName = this.app?.vault?.getName?.() || "";
      const privacy = CommandCenterCore.scrubForColleagueShare(sharePack, { vaultName });

      const drawer = parent.createDiv({ cls: "tpt-cc-cart-drawer" });

      const head = drawer.createDiv({ cls: "tpt-cc-cart-head" });
      const headTop = head.createDiv({ cls: "tpt-cc-title-line" });
      headTop.createEl("strong", { text: "🎁 Share Kit Cart" });
      headTop.createSpan({
        cls: `tpt-cc-badge${cartCounts.totalStagedCount > 0 ? " tpt-cc-badge-accent" : ""}`,
        text: `${cartCounts.totalStagedCount} · ${cartCounts.stagedAssetsSizeLabel}`,
      });
      const closeBtn = head.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "◧",
      });
      setObsTip(closeBtn, "Collapse Share Kit Cart drawer");
      closeBtn.addEventListener("click", () => {
        this.assetsCartOpen = false;
        this.render();
      });

      // Compact Recipe selector inside Cart Drawer
      const recRow = drawer.createDiv({ cls: "tpt-cc-cart-recipe-row" });
      mountCcAvionicsSelect(recRow, {
        app: this.app,
        compact: true,
        cls: "tpt-cc-cart-recipe-select",
        heading: "SHARE KIT MISSION RECIPE",
        value: this.shareCart.activeRecipe || CommandCenterCore.SHARE_KIT_RECIPES[0]?.id || "custom_bundle",
        options: CommandCenterCore.SHARE_KIT_RECIPES.map((rec) => ({
          value: rec.id,
          label: `${rec.icon} ${rec.label}`,
          desc: rec.shortSubtitle || rec.description,
          tag: rec.baysLabel || "",
        })),
        onChange: (v) => {
          this.shareCart = CommandCenterCore.applyShareKitRecipe(this.shareCart, v);
          this.render();
        },
      });

      const body = drawer.createDiv({ cls: "tpt-cc-cart-body" });

      // Staged Assets section
      const stSec = body.createDiv({ cls: "tpt-cc-cart-section" });
      const stHead = stSec.createDiv({ cls: "tpt-cc-cart-sec-head" });
      stHead.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: `STAGED STUDIES & FILES (${stagedAssets.length})` });
      if (stagedAssets.length > 0) {
        const clr = stHead.createEl("button", { type: "button", cls: "tpt-cc-link-btn", text: "Clear" });
        clr.addEventListener("click", () => this.clearStagedAssets());
      }
      if (!stagedAssets.length) {
        stSec.createDiv({
          cls: "tpt-cc-muted tpt-cc-cart-empty",
          text: "Check any row or click + Kit to stage study outputs here.",
        });
      } else {
        const stagedList = stSec.createDiv({ cls: "tpt-cc-cart-staged-list" });
        for (const asset of stagedAssets) {
          const item = stagedList.createDiv({ cls: "tpt-cc-cart-item-row" });
          const spec = this.getAssetTypeSpec(asset);
          item.createSpan({ cls: `tpt-cc-type-pill ${spec.cls}`, text: spec.label });
          const meta = item.createDiv({ cls: "tpt-cc-cart-item-meta" });
          meta.createDiv({ cls: "tpt-cc-cart-item-title", text: asset.scopeName || asset.fileName });
          meta.createDiv({ cls: "tpt-cc-muted tpt-cc-cart-item-sub", text: asset.sizeLabel || "" });
          const rm = item.createEl("button", { type: "button", cls: "tpt-cc-slot-micro-btn is-park", text: "×" });
          setObsTip(rm, `Remove ${asset.fileName} from Share Kit Cart`);
          rm.addEventListener("click", () => this.unstageAssets([asset.id]));
        }
      }

      // Workspace Ingredients pills
      const ingSec = body.createDiv({ cls: "tpt-cc-cart-section tpt-cc-cart-ing-section" });
      ingSec.createDiv({ cls: "tpt-cc-chart-tabs-kicker", text: "WORKSPACE INGREDIENTS" });
      const ingWrap = ingSec.createDiv({ cls: "tpt-cc-cart-ing-grid" });
      const ingItems = [
        ["includeQdc", "Codebook .qdc"],
        ["includeHtml", "OLED Handout"],
        ["includeJson", "Palette .json"],
        ["includeSavedPacks", `Packs (${packSum.totalCount})`],
        ["includeNlmPrompts", "8 NLM Prompts"],
        ["includeExecutivePoster", "Executive Poster"],
        ["includeOledBrief", "OLED Brief"],
        ["includeMethodsBoilerplate", "Methods .md"],
        ["includeStudyChronicle", "Study Chronicle"],
        ["includeChronicleSlices", "L0–L5 Slices"],
      ];
      for (const [key, lbl] of ingItems) {
        const isIngOn = Boolean(ing[key]);
        const pill = ingWrap.createEl("button", {
          type: "button",
          cls: `tpt-cc-cart-ing-pill${isIngOn ? " is-active" : ""}`,
          text: `${isIngOn ? "● " : "○ "}${lbl}`,
          attr: { "aria-pressed": isIngOn ? "true" : "false" },
        });
        pill.addEventListener("click", () => {
          const nextSlices = key === "includeChronicleSlices" ? [] : this.shareCart.chronicleSliceLevels;
          this.shareCart = Object.assign({}, this.shareCart, {
            activeRecipe: "custom_bundle",
            chronicleSliceLevels: nextSlices,
            ingredients: Object.assign({}, this.shareCart.ingredients, { [key]: !isIngOn }),
          });
          this.render();
        });
      }
      if (!ing.includeChronicleSlices && Array.isArray(this.shareCart.chronicleSliceLevels) && this.shareCart.chronicleSliceLevels.length > 0) {
        for (const lvl of this.shareCart.chronicleSliceLevels) {
          const slPill = ingWrap.createEl("button", {
            type: "button",
            cls: "tpt-cc-cart-ing-pill is-active",
            text: `● ${lvl} Slice ×`,
            attr: { "aria-pressed": "true" },
          });
          setObsTip(slPill, `Remove ${lvl} slice from Share Kit Cart`);
          slPill.addEventListener("click", () => {
            this.shareCart = CommandCenterCore.toggleChronicleSliceInCart(this.shareCart, lvl);
            this.render();
          });
        }
      }

      // Sticky Footer: Privacy pill + Actions
      const footer = drawer.createDiv({ cls: "tpt-cc-cart-footer" });
      footer.createDiv({
        cls: "tpt-cc-cart-privacy-pill",
        text:
          privacy.strippedCount > 0
            ? `🛡️ Clean — scrubbed ${privacy.strippedCount} local path/secret ref(s)`
            : "🛡️ Clean — 0 local paths or secrets",
      });

      const actRow = footer.createDiv({ cls: "tpt-cc-btn-row" });
      const expBtn = actRow.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn tpt-cc-flex-grow", text: "📦 Export .zip" });
      expBtn.addEventListener("click", async () => {
        try {
          const opts = Object.assign(this.buildActiveShareExportPayload(sharePack, allAssets), { format: "zip" });
          const saved = await this.plugin.saveColleagueShareKitToVault(sharePack, opts);
          this.lastExportedShareKitPath = saved?.path || "";
          new Notice(`📤 Saved Share Kit .zip: ${saved.path}`);
          this.render();
        } catch (e) {
          new Notice(`Export failed: ${e.message}`);
        }
      });

      const mailBtn = actRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-flex-grow", text: "✉️ Export & Draft Email" });
      mailBtn.addEventListener("click", async () => {
        try {
          const opts = Object.assign(this.buildActiveShareExportPayload(sharePack, allAssets), { format: "zip" });
          await this.exportAndDraftShareKitEmail(sharePack, opts);
        } catch (e) {
          new Notice(`Export & Email failed: ${e.message}`);
        }
      });

      const studioBtn = footer.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent tpt-cc-cart-full-btn",
        text: "🎛️ Open 6-Bay Package Builder →",
      });
      studioBtn.addEventListener("click", () => {
        this.activeTab = "share";
        this.shareSubTab = "builder";
        this._pendingScrollReset = true;
        this.render();
      });
    }

    renderAssetsTab(container, allAssets) {
      const stats =
        this.triageAnalytics ||
        CommandCenterCore.computeCorpusTriageStats({
          corpusItems: this.plugin._lastCorpusSaturationItems || [],
          assets: allAssets,
          objectives: this.plugin.settings.researchProfiles || [],
          saturation: this.corpusSaturation || [],
          taxonomy: this.plugin.resolveActiveTaxonomy(),
        });
      const profiles = CommandCenterCore.normalizeCommandCenterObjectives(this.plugin.settings.researchProfiles || []);
      const packs = this.getUnifiedPacks();
      const supersededList = allAssets.filter((a) => a.isSuperseded);
      const latestInfo = CommandCenterCore.selectLatestOnlyAssets(allAssets);
      const cartCounts = CommandCenterCore.countShareKitCartItems(this.shareCart, {
        assets: allAssets,
        recordedChronicleLevels: this.getRecordedChronicleLevelCodes(),
      });

      const toggleCart = () => {
        this.assetsCartOpen = !this.assetsCartOpen;
        this.render();
      };

      // Compact top workbench viewbar
      const topBar = container.createDiv({ cls: "tpt-cc-assets-viewbar" });
      topBar.createSpan({
        cls: "tpt-cc-badge",
        text: `${stats.totalAssets} assets (${stats.totalAssetSizeLabel}) · ${latestInfo.count} latest · ${supersededList.length} older`,
      });
      const viewCtrls = topBar.createDiv({ cls: "tpt-cc-btn-row tpt-cc-layout-controls" });
      const cartVisBtn = viewCtrls.createEl("button", {
        type: "button",
        cls: `tpt-cc-mini-btn${!this.assetsCartOpen ? " tpt-cc-btn-accent" : ""}`,
        text: this.assetsCartOpen ? "◧ Collapse Cart" : `◀ Cart (${cartCounts.totalStagedCount})`,
      });
      setObsTip(cartVisBtn, "Collapse or expand the live Share Kit Cart drawer");
      cartVisBtn.addEventListener("click", toggleCart);

      const layoutBtn = viewCtrls.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: this.assetsCartLayoutMode === "split" ? "⬓ Stacked" : "◫ Side-by-Side",
      });
      setObsTip(layoutBtn, "Toggle Research Assets & Share Kit Cart between side-by-side and stacked view");
      layoutBtn.addEventListener("click", () => {
        this.assetsCartLayoutMode = this.assetsCartLayoutMode === "split" ? "stack" : "split";
        this.render();
      });

      // Full-Viewport Workbench Shell: [Left Table Pane] [Splitter] [Right Share Kit Cart] [Collapse Rail]
      const shell = container.createDiv({ cls: "tpt-cc-assets-workbench-shell" });
      const splitCls = [
        "tpt-cc-assets-cart-split",
        this.assetsCartOpen && this.assetsCartLayoutMode === "stack" ? "is-stacked" : "is-side-by-side",
        !this.assetsCartOpen ? "is-cart-collapsed" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const split = shell.createDiv({ cls: splitCls });
      if (this.assetsCartOpen) {
        if (this.assetsCartLayoutMode === "split") {
          setCssVar(split, "--tpt-cc-workbench-left", `${Math.max(48, Math.min(82, this.assetsCartSplitPct || 68))}%`);
        } else {
          setCssVar(split, "--tpt-cc-workbench-top", `${Math.max(25, Math.min(78, this.assetsCartStackPct || 56))}%`);
        }
      }

      // Main Assets Table Pane (strict flex column so bulk bar & thead stay permanently locked!)
      const assetsPane = split.createDiv({ cls: "tpt-cc-assets-pane tpt-cc-workbench-main" });
      const bar = assetsPane.createDiv({ cls: "tpt-cc-filter-bar" });
      const searchIn = bar.createEl("input", {
        type: "search",
        cls: "tpt-cc-search-input",
        placeholder: "Search assets, papers, tags…",
      });
      searchIn.value = this.assetSearchQuery;
      searchIn.addEventListener("input", () => {
        this.assetSearchQuery = searchIn.value;
        this.renderAssetsMatrixBody(matrixHost, allAssets);
      });

      const viewToggle = bar.createDiv({ cls: "tpt-cc-pill-group" });
      for (const [mode, lbl] of [
        ["grouped", "📁 Group by Study Run"],
        ["flat", "📄 Flat List"],
      ]) {
        const isMode = this.assetViewMode === mode;
        const b = viewToggle.createEl("button", {
          type: "button",
          cls: `tpt-cc-pill${isMode ? " is-active" : ""}`,
          text: lbl,
          attr: { "aria-pressed": isMode ? "true" : "false" },
        });
        b.addEventListener("click", () => {
          this.assetViewMode = mode;
          this.render();
        });
      }

      const supBtn = bar.createEl("button", {
        type: "button",
        cls: `tpt-cc-pill${this.assetOnlySuperseded ? " is-active" : ""}`,
        text: `🧹 Superseded Only (${supersededList.length})`,
        attr: { "aria-pressed": this.assetOnlySuperseded ? "true" : "false" },
      });
      supBtn.addEventListener("click", () => {
        this.assetOnlySuperseded = !this.assetOnlySuperseded;
        this.render();
      });

      const selLatestBtn = bar.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: `✓ Select Latest Only (${latestInfo.count})`,
      });
      setObsTip(selLatestBtn, "Select every non-superseded, non-archived asset cleanly in 1 click (syncs live to Share Kit Cart)");
      selLatestBtn.addEventListener("click", () => {
        this.selectedAssetIds.clear();
        this.stageAssets(latestInfo.ids);
      });

      if (supersededList.length > 0) {
        const selOldBtn = bar.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: `🧹 Select Older Duplicates (${supersededList.length})`,
        });
        setObsTip(selOldBtn, "Select all superseded older duplicate outputs for 1-click Archive or Trash cleanup");
        selOldBtn.addEventListener("click", () => {
          this.selectedAssetIds.clear();
          for (const a of supersededList) this.selectedAssetIds.add(a.id);
          this.syncCartStagedFromSelection();
          this.render();
        });
      }

      const pubColBtn = bar.createEl("button", {
        type: "button",
        cls: `tpt-cc-pill${this.assetShowPublishedCol ? " is-active" : ""}`,
        text: "📅 Published Col",
        attr: { "aria-pressed": this.assetShowPublishedCol ? "true" : "false" },
      });
      setObsTip(pubColBtn, "Toggle the study's parent publication year column on or off");
      pubColBtn.addEventListener("click", () => {
        this.assetShowPublishedCol = !this.assetShowPublishedCol;
        this.render();
      });

      mountCcAvionicsSelect(bar, {
        app: this.app,
        compact: true,
        cls: "tpt-cc-sort-select",
        heading: "SORT RESEARCH ASSETS",
        value: this.assetSortBy || "newest",
        options: [
          { value: "newest", label: "Sort: Newest" },
          { value: "oldest", label: "Sort: Oldest" },
          { value: "name", label: "Sort: Study Name (A–Z)" },
          { value: "published_newest", label: "Sort: Published (Newest)" },
          { value: "published_oldest", label: "Sort: Published (Oldest)" },
          { value: "largest", label: "Sort: Largest" },
          { value: "scope", label: "Sort: Study Scope" },
        ],
        onChange: (v) => {
          this.assetSortBy = v;
          this.renderAssetsMatrixBody(matrixHost, allAssets);
        },
      });

      const rescanBtn = bar.createEl("button", { cls: "tpt-cc-mini-btn", text: "🔄 Rescan" });
      setObsTip(rescanBtn, "Rescan all Aporia Atelier folders & Corpus Triage statistics");
      rescanBtn.addEventListener("click", () => this.refreshDataAndRender({ rescanVault: true }));

      // Recessed ASSET CATEGORIES tray
      const catShell = assetsPane.createDiv({ cls: "tpt-cc-chart-tabs-shell tpt-cc-subtab-shell" });
      catShell.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: "ASSET CATEGORIES" });
      const catRow = catShell.createDiv({ cls: "tpt-cc-chart-tabs", attr: { role: "tablist" } });
      const allPill = catRow.createEl("button", {
        type: "button",
        cls: `tpt-cc-chart-tab${this.assetCategoryFilter === "all" ? " is-active" : ""}`,
        text: `All (${allAssets.length})`,
      });
      allPill.addEventListener("click", () => {
        this.assetCategoryFilter = "all";
        this.render();
      });

      for (const catId of CommandCenterCore.ASSET_CATEGORY_ORDER) {
        const cat = CommandCenterCore.ASSET_CATEGORIES[catId];
        const count = stats.categoryCounts?.[catId] || 0;
        const cp = catRow.createEl("button", {
          type: "button",
          cls: `tpt-cc-chart-tab${this.assetCategoryFilter === catId ? " is-active" : ""}${count === 0 ? " is-zero" : ""}`,
          text: `${cat.icon} ${cat.shortLabel} (${count})`,
        });
        setObsTip(cp, `Filter by ${cat.label} (${count} asset${count === 1 ? "" : "s"})`);
        cp.addEventListener("click", () => {
          this.assetCategoryFilter = this.assetCategoryFilter === catId ? "all" : catId;
          this.render();
        });
      }

      // Locked/Sticky Purple Bulk Selection Action Bar (sibling outside table scroll container!)
      const selectedAssets = allAssets.filter((a) => this.selectedAssetIds.has(a.id));
      if (selectedAssets.length > 0) {
        const bulkBar = assetsPane.createDiv({ cls: "tpt-cc-bulk-bar tpt-cc-bulk-bar-locked" });
        const selBytes = selectedAssets.reduce((acc, a) => acc + Number(a.sizeBytes || 0), 0);
        const left = bulkBar.createDiv({ cls: "tpt-cc-title-line" });
        left.createEl("strong", {
          text: `${selectedAssets.length} selected (${CommandCenterCore.formatBytesHuman(selBytes)})`,
        });
        const clrBtn = left.createEl("button", { cls: "tpt-cc-mini-btn", text: "Clear" });
        clrBtn.addEventListener("click", () => this.clearStagedAssets());

        const right = bulkBar.createDiv({ cls: "tpt-cc-btn-row" });

        const bundleBtn = right.createEl("button", {
          cls: "mod-cta tpt-cc-mini-btn",
          text: "📦 Bundle & Share (.zip)",
        });
        setObsTip(bundleBtn, "Package checked assets + privacy-scrubbed 00_DELIVERY_MANIFEST.md into a Delivery .zip");
        bundleBtn.addEventListener("click", () => this.openDeliveryBundleModal(selectedAssets));

        const toShareKitBtn = right.createEl("button", {
          cls: "tpt-cc-mini-btn",
          text: "🎁 Add to Share Kit",
        });
        setObsTip(toShareKitBtn, "Open Share Studio → Package Builder with these checked assets staged");
        toShareKitBtn.addEventListener("click", () => {
          this.stageAssets(selectedAssets.map((a) => a.id), { skipRender: true });
          this.shareFormat = "zip";
          this.shareSubTab = "builder";
          this.activeTab = "share";
          this._pendingScrollReset = true;
          this.render();
        });

        const archBtn = right.createEl("button", {
          cls: "tpt-cc-mini-btn",
          text: "🗄️ Archive Selected",
        });
        setObsTip(archBtn, "Move checked files into <folder>/_Archive/ via Obsidian renameFile (preserves wiki-links)");
        archBtn.addEventListener("click", async () => {
          const res = await this.plugin.archiveResearchAssets(selectedAssets);
          this.clearStagedAssets({ skipRender: true });
          new Notice(`🗄️ Archived ${res.archivedCount} asset(s) to _Archive/ (wiki-links preserved).`);
          await this.refreshDataAndRender({ rescanVault: true });
        });

        const trashBtn = right.createEl("button", {
          cls: "tpt-cc-mini-btn tpt-cc-btn-danger",
          text: "🗑️ Move to Trash",
        });
        setObsTip(trashBtn, "Review exact files and move safely to system / Obsidian Trash");
        trashBtn.addEventListener("click", () => this.openTrashConfirmModal(selectedAssets));
      }

      // Scrollable Matrix Host (constrained viewport so thead & bulk bar stay locked)
      const matrixHost = assetsPane.createDiv({ cls: "tpt-cc-assets-matrix tpt-cc-workbench-matrix" });
      this.renderAssetsMatrixBody(matrixHost, allAssets);

      // Resizable splitter + Collapsible Right Share Kit Cart Drawer
      if (this.assetsCartOpen) {
        const isCartStacked = this.assetsCartLayoutMode === "stack";
        const resizer = split.createDiv({
          cls: isCartStacked ? "tpt-cc-resizer is-horizontal" : "tpt-cc-resizer",
        });
        setObsTip(
          resizer,
          isCartStacked
            ? "Drag up or down to resize Assets table vs. Share Kit Cart (double-click to reset 56/44)"
            : "Drag left or right to resize Assets table vs. Share Kit Cart (double-click to reset 68/32)"
        );
        resizer.addEventListener("dblclick", () => {
          if (isCartStacked) {
            this.assetsCartStackPct = 56;
            setCssVar(split, "--tpt-cc-workbench-top", "56%");
          } else {
            this.assetsCartSplitPct = 68;
            setCssVar(split, "--tpt-cc-workbench-left", "68%");
          }
        });
        this.bindSplitResizerDrag(resizer, {
          onStart: () => {
            const sr = split.getBoundingClientRect();
            if (!sr) return false;
            if (!isCartStacked && sr.width < 320) return false;
            if (isCartStacked && sr.height < 260) return false;
            return { sr };
          },
          onMove: (mEv, st) => {
            if (isCartStacked) {
              const pct = Math.max(25, Math.min(78, Math.round(((mEv.clientY - st.sr.top) / st.sr.height) * 100)));
              this.assetsCartStackPct = pct;
              setCssVar(split, "--tpt-cc-workbench-top", `${pct}%`);
            } else {
              const pct = Math.max(48, Math.min(82, Math.round(((mEv.clientX - st.sr.left) / st.sr.width) * 100)));
              this.assetsCartSplitPct = pct;
              setCssVar(split, "--tpt-cc-workbench-left", `${pct}%`);
            }
          },
        });
        this.renderShareKitCartDrawer(split, allAssets, profiles, packs);
      }

      // Always-visible Right Collapse Rail
      const cartRail = shell.createDiv({
        cls: `tpt-cc-drawer-rail is-cart-rail${this.assetsCartOpen ? " is-expanded" : " is-collapsed"}`,
      });
      const cartTip = this.assetsCartOpen ? "Collapse Share Kit Cart drawer" : `Expand Share Kit Cart (${cartCounts.totalStagedCount} staged)`;
      setObsTip(cartRail, cartTip);
      const railBtn = cartRail.createEl("button", {
        type: "button",
        cls: "tpt-cc-drawer-expand-btn",
        text: this.assetsCartOpen ? "▶" : "◀",
      });
      setObsTip(railBtn, cartTip);
      railBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        toggleCart();
      });
      cartRail.createSpan({ cls: "tpt-cc-drawer-vlabel", text: `Cart (${cartCounts.totalStagedCount})` });
      cartRail.addEventListener("click", toggleCart);
    }

    openQuickPeekModal(run) {
      if (!run || typeof Modal !== "function") return;
      new StudyQuickPeekModal(this.app, { run, view: this }).open();
    }

    openDeliveryBundleModal(assets, defaultScopeOverride = "") {
      if (!assets || !assets.length) return;
      const scopes = [...new Set(assets.map((a) => a.scopeName).filter(Boolean))];
      const defaultScope = defaultScopeOverride || (scopes.length === 1 ? scopes[0] : "Research Delivery");
      if (typeof Modal === "function") {
        new AssetBundleConfirmModal(this.app, {
          assets,
          defaultScope,
          vaultName: this.app?.vault?.getName?.() || "",
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
          onConfirm: async (chosenScope) => {
            const res = await this.plugin.bundleAndShareResearchAssets(assets, { scopeName: chosenScope });
            new Notice(`📦 Saved Delivery .zip (${res.bundle.fileCount} assets): ${res.file.path}`);
            await this.refreshDataAndRender({ rescanVault: true });
          },
        }).open();
      } else {
        this.plugin.bundleAndShareResearchAssets(assets, { scopeName: defaultScope }).then((res) => {
          new Notice(`📦 Saved Delivery .zip (${res.bundle.fileCount} assets): ${res.file.path}`);
          this.refreshDataAndRender({ rescanVault: true });
        });
      }
    }

    openTrashConfirmModal(assets) {
      if (!assets || !assets.length) return;
      if (typeof Modal === "function") {
        new AssetTrashConfirmModal(this.app, {
          assets,
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
          onConfirm: async () => {
            const res = await this.plugin.trashResearchAssets(assets);
            this.selectedAssetIds.clear();
            new Notice(`🗑️ Moved ${res.trashedCount} asset(s) safely to Trash.`);
            await this.refreshDataAndRender({ rescanVault: true });
          },
        }).open();
      }
    }

    openSnapshotTimeMachineModal(initialSnapshotId = "") {
      if (typeof Modal === "function") {
        const modal = new SnapshotTimeMachineModal(this.app, {
          view: this,
          initialSnapshotId,
        });
        this.lastSnapshotModal = modal;
        modal.open();
      }
    }

    openHandymanWorkbenchModal({ autoSweep = true, initialCategory = "" } = {}) {
      if (typeof Modal === "function") {
        if (this.lastHandymanModal) {
          this.lastHandymanModal.close();
        }
        const modal = new HandymanWorkbenchModal(this.app, {
          view: this,
          autoSweep,
          initialCategory,
        });
        this.lastHandymanModal = modal;
        modal.open();
      }
    }

    renderAssetsMatrixBody(host, allAssets) {
      const prevWrap = host.querySelector?.(".tpt-cc-table-wrap");
      const savedTop = prevWrap ? prevWrap.scrollTop : 0;
      const savedLeft = prevWrap ? prevWrap.scrollLeft : 0;

      host.empty();
      const filtered = CommandCenterCore.filterAndSortResearchAssets(allAssets, {
        query: this.assetSearchQuery,
        category: this.assetCategoryFilter,
        onlySuperseded: this.assetOnlySuperseded,
        sortBy: this.assetSortBy,
      });

      if (!filtered.length) {
        const empty = host.createDiv({ cls: "tpt-cc-empty" });
        empty.createDiv({
          text:
            allAssets.length === 0
              ? "No Aporia Atelier outputs discovered yet. Run Batch Triage, export a Visual Book, Advisor Brief, REFI-QDA archive, or Study Chronicle to populate your Asset Hub."
              : "No research assets match the active search or category filter.",
        });
        const ctaRow = empty.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-8", attr: { style: "justify-content:center;" } });
        if (this.assetSearchQuery || this.assetCategoryFilter !== "all" || this.assetOnlySuperseded) {
          const clrBtn = ctaRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "✕ Clear Filters" });
          clrBtn.addEventListener("click", () => {
            this.assetSearchQuery = "";
            this.assetCategoryFilter = "all";
            this.assetOnlySuperseded = false;
            this.render();
          });
        }
        if (this.assetCategoryFilter === "study_chronicle") {
          const chBtn = ctaRow.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "📜 Open Study Chronicle →" });
          chBtn.addEventListener("click", () => {
            this.activeTab = "chronicle";
            this.render();
          });
        } else if (this.assetCategoryFilter === "manuscript") {
          const lmBtn = ctaRow.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "🧵 Open Evidence Loom →" });
          lmBtn.addEventListener("click", () => this.plugin.openEvidenceLoomWorkspace());
        } else if (this.assetCategoryFilter === "notebooklm") {
          const nlBtn = ctaRow.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "📓 Open NotebookLM Studio →" });
          nlBtn.addEventListener("click", () => {
            this.activeTab = "notebooklm";
            this.render();
          });
        } else {
          const btBtn = ctaRow.createEl("button", { type: "button", cls: "mod-cta tpt-cc-mini-btn", text: "🧠 Open Batch Triage Queue →" });
          btBtn.addEventListener("click", () => {
            const pdfs = this.plugin.collectAllVaultPdfs();
            this.plugin.openBatchTriageModal(pdfs, `🧠 Batch Analyze Vault PDFs (${pdfs.length} PDF${pdfs.length === 1 ? "" : "s"})`);
          });
        }
        return;
      }

      const wrap = host.createDiv({ cls: "tpt-cc-table-wrap" });
      const table = wrap.createEl("table", { cls: "tpt-cc-table" });
      const thead = table.createEl("thead");
      const hr = thead.createEl("tr");

      const allChecked = filtered.every((a) => this.selectedAssetIds.has(a.id));
      const chkTh = hr.createEl("th", { cls: "tpt-cc-chk-col" });
      const masterCb = chkTh.createEl("input", { type: "checkbox" });
      masterCb.checked = allChecked;
      masterCb.addEventListener("change", () => {
        if (masterCb.checked) this.stageAssets(filtered.map((a) => a.id));
        else this.unstageAssets(filtered.map((a) => a.id));
      });

      if (this.assetViewMode === "grouped") {
        hr.createEl("th", { text: "Study Run / Parent Study" });
        hr.createEl("th", { cls: "tpt-cc-type-col", text: "Type" });
        const linkTh = hr.createEl("th", { cls: "tpt-cc-linked-col" });
        const linkStack = linkTh.createDiv({ cls: "tpt-cc-th-stack" });
        linkStack.createSpan({ text: "Linked" });
        linkStack.createSpan({ text: "Outputs" });
        setObsTip(linkTh, "Linked Outputs (Click any pill to open)");
        if (this.assetShowPublishedCol) {
          const pubTh = hr.createEl("th", { cls: "tpt-cc-pub-col", text: "Yr." });
          setObsTip(pubTh, "Publication Year");
        }
        const dateTh = hr.createEl("th", { text: "Date" });
        setObsTip(dateTh, "Latest output date (hover cells for YYYY-MM-DD)");
        hr.createEl("th", { text: "Size" });
        hr.createEl("th", { text: "Actions" });

        const tbody = table.createEl("tbody");
        const runs = CommandCenterCore.groupAssetsByStudyRun(filtered, { sortBy: this.assetSortBy });

        for (const run of runs) {
          if (!run.isBundle && run.assets.length === 1) {
            this.renderFlatAssetRow(tbody, run.assets[0], {
              showLinkedCol: true,
              preferStudyName: true,
              studyRun: run,
            });
            continue;
          }

          const isExpanded = this.expandedStudyRuns.has(run.id);
          const runAllChecked = run.assets.every((a) => this.selectedAssetIds.has(a.id));
          const tr = tbody.createEl("tr", { cls: `tpt-cc-run-row${isExpanded ? " is-expanded" : ""}` });

          const cbTd = tr.createEl("td", { cls: "tpt-cc-chk-col" });
          const cb = cbTd.createEl("input", { type: "checkbox" });
          cb.checked = runAllChecked;
          cb.addEventListener("change", () => {
            if (cb.checked) this.stageAssets(run.assets.map((a) => a.id));
            else this.unstageAssets(run.assets.map((a) => a.id));
          });

          const metaTd = tr.createEl("td", { cls: "tpt-cc-meta-cell" });
          const lead = metaTd.createDiv({ cls: "tpt-cc-row-lead" });
          const expBtn = lead.createEl("button", {
            cls: "tpt-cc-chevron-btn",
            text: isExpanded ? "▾" : "▸",
          });
          setObsTip(expBtn, isExpanded ? "Collapse study run assets" : "Expand all individual files in this study run");
          expBtn.addEventListener("click", () => {
            if (this.expandedStudyRuns.has(run.id)) this.expandedStudyRuns.delete(run.id);
            else this.expandedStudyRuns.add(run.id);
            this.renderAssetsMatrixBody(host, allAssets);
          });
          const leadBody = lead.createDiv({ cls: "tpt-cc-row-lead-body" });
          const tl = leadBody.createDiv({ cls: "tpt-cc-title-line" });
          tl.createSpan({ cls: "tpt-cc-item-name", text: run.scopeName });
          tl.createSpan({ cls: "tpt-cc-badge", text: `${run.assetCount} linked` });
          if (run.supersededCount > 0) {
            tl.createSpan({
              cls: "tpt-cc-badge tpt-cc-badge-warn",
              text: `● ${run.supersededCount} older`,
            });
          }
          // Per-study VB · REP · NLM · CON coverage micro-indicators
          const descRow = leadBody.createDiv({ cls: "tpt-cc-item-meta-line" });
          descRow.createSpan({ cls: "tpt-cc-item-desc", text: run.summaryLine });
          const cov = run.coverage || CommandCenterCore.computeStudyRunCoverage(run.assets);
          const covStrip = descRow.createDiv({ cls: "tpt-cc-cov-strip" });
          for (const ch of cov.chips) {
            const chipEl = covStrip.createSpan({
              cls: `tpt-cc-cov-chip${ch.present ? " is-present" : " is-missing"}`,
              text: ch.key,
            });
            setObsTip(chipEl, ch.tooltip);
          }

          const typeTd = tr.createEl("td", { cls: "tpt-cc-type-col" });
          const typeStack = typeTd.createDiv({ cls: "tpt-cc-type-stack" });
          const seenTypes = new Set();
          for (const a of run.assets) {
            const spec = this.getAssetTypeSpec(a);
            if (seenTypes.has(spec.label)) continue;
            seenTypes.add(spec.label);
            typeStack.createSpan({ cls: `tpt-cc-type-pill ${spec.cls}`, text: spec.label });
          }

          const chipsTd = tr.createEl("td", { cls: "tpt-cc-chips-cell" });
          const chipRow = chipsTd.createDiv({ cls: "tpt-cc-btn-row" });
          for (const chip of run.categoryChips) {
            const isVB = chip.category === "visual_book";
            const cBtn = chipRow.createEl("button", {
              cls: isVB ? "tpt-cc-cat-chip is-stacked-chip" : "tpt-cc-cat-chip",
              text: isVB ? "" : `${chip.icon} ${chip.shortLabel}${chip.count > 1 ? ` (${chip.count})` : ""}`,
            });
            if (isVB) {
              cBtn.createSpan({ text: `${chip.icon} Visual` });
              cBtn.createSpan({ text: `Book${chip.count > 1 ? ` (${chip.count})` : ""}` });
            }
            setCssVar(cBtn, "--tpt-cc-chip-accent", chip.badgeColor);
            setObsTip(cBtn, `Open latest ${chip.label}: ${chip.primaryAsset.fileName}`);
            cBtn.addEventListener("click", () => this.plugin.openResearchAssetFile(chip.primaryAsset));
          }

          if (this.assetShowPublishedCol) {
            tr.createEl("td", { cls: "tpt-cc-status-cell tpt-cc-pub-col tpt-cc-muted", text: run.publishedYear || "—" });
          }
          const runDateRaw = String(run.latestDateISO || "").trim();
          const runDateTd = tr.createEl("td", {
            cls: "tpt-cc-status-cell tpt-cc-muted",
            text: CommandCenterCore.formatCompactAssetDate(runDateRaw),
          });
          if (runDateRaw) {
            setObsTip(runDateTd, runDateRaw);
            runDateTd.setAttribute("aria-label", runDateRaw);
          }
          tr.createEl("td", { cls: "tpt-cc-status-cell tpt-cc-muted", text: run.totalSizeLabel });

          // Vertically stacked 2-row compact Action Buttons
          const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
          const actStack = actTd.createDiv({ cls: "tpt-cc-actions-stack" });
          const actRow1 = actStack.createDiv({ cls: "tpt-cc-btn-row" });
          const actRow2 = actStack.createDiv({ cls: "tpt-cc-btn-row" });
          const primaryAsset = run.assets[0];

          const kitBtn = actRow1.createEl("button", {
            type: "button",
            cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-share-toggle-btn${runAllChecked ? " is-staged is-loaded-toggle" : ""}`,
            text: runAllChecked ? "✓ In Kit" : "🎁 + Kit",
            attr: { "aria-pressed": runAllChecked ? "true" : "false" },
          });
          setObsTip(kitBtn, runAllChecked ? "Remove study run from Share Kit Cart" : "Stage all files in this study run into Share Kit Cart");
          kitBtn.addEventListener("click", () => {
            if (runAllChecked) this.unstageAssets(run.assets.map((a) => a.id));
            else this.stageAssets(run.assets.map((a) => a.id));
          });

          const peekBtn = actRow1.createEl("button", {
            type: "button",
            cls: "tpt-cc-mini-btn",
            text: "👁",
          });
          setObsTip(peekBtn, `Quick Peek "${run.scopeName}" — view linked files, sizes, dates & coverage`);
          peekBtn.addEventListener("click", () => this.openQuickPeekModal(run));

          const bunBtn = actRow1.createEl("button", { cls: "tpt-cc-mini-btn tpt-cc-btn-accent", text: "Bundle" });
          setObsTip(bunBtn, `Package all current assets in "${run.scopeName}" into a Delivery .zip`);
          bunBtn.addEventListener("click", () => {
            const current = run.assets.filter((a) => !a.isSuperseded);
            this.openDeliveryBundleModal(current.length ? current : run.assets, run.scopeName);
          });

          const conBtn = actRow2.createEl("button", { cls: "tpt-cc-mini-btn", text: "Constellation" });
          setObsTip(conBtn, "Open this study folder in Taxonomy Constellation");
          conBtn.addEventListener("click", () => this.plugin.openAssetInConstellation(primaryAsset));

          const rrBtn = actRow2.createEl("button", { cls: "tpt-cc-mini-btn", text: "Re-Run" });
          setObsTip(rrBtn, "Open Batch Triage pre-targeted for regeneration / re-synthesis");
          rrBtn.addEventListener("click", () => this.plugin.rerunBatchForAsset(primaryAsset));

          const mdAssetInRun = run.assets.find((a) => a.ext === ".md");
          if (mdAssetInRun) {
            const histBtn = actRow2.createEl("button", {
              cls: "tpt-cc-mini-btn",
              text: mdAssetInRun.runCount > 0 ? `${mdAssetInRun.latestRunVersion || `v${mdAssetInRun.runCount}`}` : "History",
            });
            setObsTip(histBtn, "Open Run History Timeline, Side-by-Side Diff & Surgical Pass-2 Re-Synthesize");
            histBtn.addEventListener("click", () =>
              this.plugin.openRunHistoryDiffModal(mdAssetInRun.path, {
                onUpdated: () => this.refreshDataAndRender({ rescanVault: true }),
              })
            );
          }

          if (isExpanded) {
            for (const child of run.assets) {
              this.renderFlatAssetRow(tbody, child, { isSubrow: true, showLinkedCol: true });
            }
          }
        }
      } else {
        hr.createEl("th", { text: "Research Asset" });
        hr.createEl("th", { cls: "tpt-cc-type-col", text: "Type" });
        hr.createEl("th", { text: "Category" });
        if (this.assetShowPublishedCol) {
          const pubTh = hr.createEl("th", { cls: "tpt-cc-pub-col", text: "Yr." });
          setObsTip(pubTh, "Publication Year");
        }
        const dateTh = hr.createEl("th", { text: "Date" });
        setObsTip(dateTh, "Output date (hover cells for YYYY-MM-DD)");
        hr.createEl("th", { text: "Size" });
        hr.createEl("th", { text: "Actions" });

        const tbody = table.createEl("tbody");
        for (const asset of filtered) {
          this.renderFlatAssetRow(tbody, asset, { showLinkedCol: false });
        }
      }

      if (savedTop > 0) wrap.scrollTop = savedTop;
      if (savedLeft > 0) wrap.scrollLeft = savedLeft;
    }

    getAssetTypeSpec(asset) {
      if (!asset) return { label: "FILE", cls: "is-type-other" };
      const rawExt = String(asset.ext || "").replace(/^\./, "").trim().toLowerCase();
      const nameLow = String(asset.fileName || asset.title || "").toLowerCase();
      if (rawExt.includes("excalidraw") || nameLow.endsWith(".excalidraw.md")) {
        return { label: "EXCAL", cls: "is-type-excal" };
      }
      if (!rawExt) return { label: "FILE", cls: "is-type-other" };
      if (rawExt === "pdf") return { label: "PDF", cls: "is-type-pdf" };
      if (rawExt === "svg") return { label: "SVG", cls: "is-type-svg" };
      if (rawExt === "html" || rawExt === "htm") return { label: "HTML", cls: "is-type-html" };
      if (rawExt === "md" || rawExt === "markdown") return { label: "MD", cls: "is-type-md" };
      if (rawExt === "docx" || rawExt === "odt") return { label: rawExt.toUpperCase(), cls: "is-type-pdf" };
      if (rawExt === "tex" || rawExt === "qmd" || rawExt === "typ" || rawExt === "bib") {
        return { label: rawExt.toUpperCase(), cls: "is-type-md" };
      }
      if (rawExt === "csv" || rawExt === "tsv") return { label: rawExt.toUpperCase(), cls: "is-type-csv" };
      if (rawExt === "qdpx" || rawExt === "qdc" || rawExt === "zip" || rawExt === "json") {
        return { label: rawExt.toUpperCase(), cls: "is-type-archive" };
      }
      return { label: rawExt.toUpperCase().slice(0, 6), cls: "is-type-other" };
    }

    renderFlatAssetRow(tbody, asset, { isSubrow = false, showLinkedCol = false, preferStudyName = false, studyRun = null } = {}) {
      const tr = tbody.createEl("tr", {
        cls: `${isSubrow ? "tpt-cc-subrow" : ""}${asset.isSuperseded ? " is-superseded" : ""}`.trim(),
      });
      const isStaged = this.selectedAssetIds.has(asset.id);

      const cbTd = tr.createEl("td", { cls: "tpt-cc-chk-col" });
      const cb = cbTd.createEl("input", { type: "checkbox" });
      cb.checked = isStaged;
      cb.addEventListener("change", () => {
        if (cb.checked) this.stageAssets([asset.id]);
        else this.unstageAssets([asset.id]);
      });

      const metaTd = tr.createEl("td", {
        cls: `tpt-cc-meta-cell${isSubrow ? " tpt-cc-sub-meta-cell" : ""}`,
      });
      const lead = metaTd.createDiv({ cls: "tpt-cc-row-lead" });
      if (isSubrow) lead.createSpan({ cls: "tpt-cc-sub-indent", text: "↳" });
      const leadBody = lead.createDiv({ cls: "tpt-cc-row-lead-body" });
      const tl = leadBody.createDiv({ cls: "tpt-cc-title-line" });
      const primaryTitle =
        preferStudyName && !isSubrow
          ? (studyRun && studyRun.scopeName) || asset.parentTitle || asset.scopeName || asset.fileName || asset.title
          : asset.fileName || asset.title;
      tl.createSpan({ cls: isSubrow ? "tpt-cc-sub-item-name" : "tpt-cc-item-name", text: primaryTitle });
      if (asset.runCount > 0) {
        const verPill = tl.createSpan({
          cls: `tpt-cc-badge${asset.latestRunTier === "frontier" ? " tpt-cc-badge-frontier" : " tpt-cc-badge-accent"}`,
          text: `🕰️ ${asset.latestRunVersion || `v${asset.runCount}`} (${asset.runCount})`,
        });
        setObsTip(verPill, `${asset.runCount} immutable tpt-run-v1 provenance record(s)`);
      }
      if (asset.isSuperseded) {
        const sup = tl.createSpan({ cls: "tpt-cc-badge tpt-cc-badge-warn", text: "● Superseded" });
        setObsTip(sup, "An updated run of this same output exists — safe candidate to Archive or Trash");
      }
      if (!isSubrow) {
        const descText =
          preferStudyName && asset.fileName && asset.fileName !== primaryTitle
            ? asset.path || asset.fileName
            : asset.path || asset.scopeName;
        const descRow = leadBody.createDiv({ cls: "tpt-cc-item-meta-line" });
        descRow.createSpan({ cls: "tpt-cc-item-desc", text: descText });
        if (preferStudyName && studyRun) {
          const cov = studyRun.coverage || CommandCenterCore.computeStudyRunCoverage(studyRun.assets || [asset]);
          const covStrip = descRow.createDiv({ cls: "tpt-cc-cov-strip" });
          for (const ch of cov.chips) {
            const chipEl = covStrip.createSpan({
              cls: `tpt-cc-cov-chip${ch.present ? " is-present" : " is-missing"}`,
              text: ch.key,
            });
            setObsTip(chipEl, ch.tooltip);
          }
        }
      }

      const typeSpec = this.getAssetTypeSpec(asset);
      const typeTd = tr.createEl("td", { cls: "tpt-cc-type-col" });
      typeTd.createSpan({ cls: `tpt-cc-type-pill ${typeSpec.cls}`, text: typeSpec.label });

      const catTd = tr.createEl("td", { cls: showLinkedCol ? "tpt-cc-chips-cell" : "tpt-cc-status-cell" });
      const isVBAsset = asset.category === "visual_book";
      const catChip = catTd.createEl("button", {
        cls: isVBAsset ? "tpt-cc-cat-chip is-stacked-chip" : "tpt-cc-cat-chip",
        text: isVBAsset ? "" : `${asset.icon} ${asset.categoryLabel}`,
      });
      if (isVBAsset) {
        catChip.createSpan({ text: `${asset.icon} Visual` });
        catChip.createSpan({ text: "Book" });
      }
      setCssVar(catChip, "--tpt-cc-chip-accent", asset.badgeColor);
      setObsTip(catChip, `Open ${asset.fileName}`);
      catChip.addEventListener("click", () => this.plugin.openResearchAssetFile(asset));

      if (this.assetShowPublishedCol) {
        tr.createEl("td", {
          cls: "tpt-cc-status-cell tpt-cc-pub-col tpt-cc-muted",
          text: (studyRun && studyRun.publishedYear) || asset.publishedYear || "—",
        });
      }
      const assetDateRaw = String(asset.dateISO || "").trim();
      const assetDateTd = tr.createEl("td", {
        cls: "tpt-cc-status-cell tpt-cc-muted",
        text: CommandCenterCore.formatCompactAssetDate(assetDateRaw),
      });
      if (assetDateRaw) {
        setObsTip(assetDateTd, assetDateRaw);
        assetDateTd.setAttribute("aria-label", assetDateRaw);
      }
      tr.createEl("td", { cls: "tpt-cc-status-cell tpt-cc-muted", text: asset.sizeLabel });

      // Compact 2-row stacked actions
      const actTd = tr.createEl("td", { cls: "tpt-cc-actions-cell" });
      const actStack = actTd.createDiv({ cls: "tpt-cc-actions-stack" });
      const actRow1 = actStack.createDiv({ cls: "tpt-cc-btn-row" });
      const actRow2 = actStack.createDiv({ cls: "tpt-cc-btn-row" });

      const kitBtn = actRow1.createEl("button", {
        type: "button",
        cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-share-toggle-btn${isStaged ? " is-staged is-loaded-toggle" : ""}`,
        text: isStaged ? "✓ In Kit" : "🎁 + Kit",
        attr: { "aria-pressed": isStaged ? "true" : "false" },
      });
      setObsTip(kitBtn, isStaged ? "Remove from Share Kit Cart" : "Stage in Share Kit Cart");
      kitBtn.addEventListener("click", () => {
        if (isStaged) this.unstageAssets([asset.id]);
        else this.stageAssets([asset.id]);
      });

      if (preferStudyName && !isSubrow) {
        const peekBtn = actRow1.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "👁" });
        setObsTip(peekBtn, `Quick Peek "${primaryTitle}"`);
        peekBtn.addEventListener("click", () => this.openQuickPeekModal(studyRun || { scopeName: primaryTitle, assets: [asset], assetCount: 1, totalSizeLabel: asset.sizeLabel }));
      }

      const isExternal = [".html", ".htm", ".qdpx", ".qdc", ".tsv", ".zip"].includes(String(asset.ext || "").toLowerCase());
      const openBtn = actRow1.createEl("button", {
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: isExternal && typeof this.app?.openWithDefaultApp === "function" ? "Open App" : "Open",
      });
      setObsTip(
        openBtn,
        isExternal
          ? "Open in default desktop app (or copy vault path / download on mobile)"
          : "Open in a new Obsidian workspace tab"
      );
      openBtn.addEventListener("click", () => this.plugin.openResearchAssetFile(asset));
      if (!isExternal && typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function") {
        AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
          openBtn,
          () => this.plugin.openResearchAssetFile(asset, { newWindow: true }),
          { title: "Open asset in a floating pop-out window" }
        );
      }

      let hasRow2 = false;
      if (asset.category === "triage_report" || asset.category === "constellation") {
        hasRow2 = true;
        const conBtn = actRow2.createEl("button", { cls: "tpt-cc-mini-btn", text: "Constellation" });
        setObsTip(conBtn, "Open in Taxonomy Constellation");
        conBtn.addEventListener("click", () => this.plugin.openAssetInConstellation(asset));
      }

      if (asset.category === "triage_report" || asset.category === "visual_book" || asset.category === "advisor_brief") {
        hasRow2 = true;
        const rrBtn = actRow2.createEl("button", { cls: "tpt-cc-mini-btn", text: "Re-Run" });
        setObsTip(rrBtn, "Re-Run / Re-Synthesize in Batch Triage");
        rrBtn.addEventListener("click", () => this.plugin.rerunBatchForAsset(asset));
      }

      if (asset.category === "notebooklm" && asset.ext === ".md") {
        hasRow2 = true;
        const verBtn = actRow2.createEl("button", { cls: "tpt-cc-mini-btn", text: "Verify" });
        setObsTip(verBtn, "Verify quotes & citations in Citation Provenance");
        verBtn.addEventListener("click", () => this.plugin.verifyNoteInCitationProvenanceAuditor(asset.path));
      }

      if (asset.ext === ".md") {
        hasRow2 = true;
        const histBtn = actRow2.createEl("button", { cls: "tpt-cc-mini-btn", text: "History" });
        setObsTip(histBtn, "Run History, Side-by-Side Diff & 1-Click Surgical Pass-2 Re-Synthesize");
        histBtn.addEventListener("click", () =>
          this.plugin.openRunHistoryDiffModal(asset.path, {
            onUpdated: () => this.refreshDataAndRender({ rescanVault: true }),
          })
        );
      }
      if (!hasRow2) actRow2.remove?.();
    }

    // ── TAB 7: NOTEBOOKLM STUDIO & GROUNDED PROMPT WORKBENCH (Pillar 6) ──────

    buildAllLiveNotebookLMPrompts() {
      const allAssets = Array.isArray(this.researchAssets) ? this.researchAssets : [];
      const constellation = this.plugin.getLiveConstellationContext();
      const scopeCtx = this.resolveSyncNotebookLMScope(allAssets, constellation);
      const activeObjectives = (this.plugin.settings.researchProfiles || []).filter((p) => p && !p.archived);
      const stats = this.triageAnalytics || CommandCenterCore.computeCorpusTriageStats({
        items: scopeCtx.items,
        assets: allAssets,
        profiles: activeObjectives,
      });
      const ledgerState = this.plugin.settings.notebooklmSyncLedger || {};
      const activeNotebookId = ledgerState.activeNotebookId || "default";
      const delta = CommandCenterCore.computeNotebookLMDelta(scopeCtx.items, ledgerState, activeNotebookId);
      const prompts = CommandCenterCore.NOTEBOOKLM_TEMPLATES.map((tpl) => ({
        id: tpl.id,
        label: tpl.label,
        description: tpl.description,
        text: CommandCenterCore.generateNotebookLMPrompt(tpl.id, {
          scopeName: scopeCtx.scopeName,
          isDelta: this.nlmPacketMode === "delta",
          deltaCount: delta.deltaCount,
          totalSources: scopeCtx.items.length,
          items: scopeCtx.items,
          objectives: activeObjectives,
          slot2Limitations: scopeCtx.slot2Limitations,
          slot7Gaps: scopeCtx.slot7Gaps,
          blindSpots: stats.blindSpots || [],
          authorConcentration: stats.authorConcentration || null,
          constellation,
        }),
      }));
      return { scopeName: scopeCtx.scopeName, prompts };
    }

    resolveSyncNotebookLMScope(allAssets, constellation) {
      const allItems = Array.isArray(this.plugin._lastCorpusSaturationItems) ? this.plugin._lastCorpusSaturationItems : [];
      const key = String(this.nlmScopeKey || "all");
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
        const cl = (constellation.clusters || []).find((c) => String(c.id) === cid);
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
      return { scopeName, items: filtered, slot2Limitations, slot7Gaps };
    }

    renderNotebookLMTab(container, profiles, allAssets) {
      const constellation = this.plugin.getLiveConstellationContext();
      const scopes = this.plugin.listNotebookLMScopes(allAssets, constellation);
      if (
        this.nlmScopeKey &&
        this.nlmScopeKey.startsWith("folder:") &&
        !scopes.some((s) => s.key === this.nlmScopeKey)
      ) {
        scopes.push({
          key: this.nlmScopeKey,
          label: `Folder: ${this.nlmScopeKey.slice(7)}`,
        });
      }
      if (!scopes.some((s) => s.key === this.nlmScopeKey)) {
        this.nlmScopeKey = "all";
      }
      const scopeCtx = this.resolveSyncNotebookLMScope(allAssets, constellation);
      const ledgers = this.plugin.getNotebookLMLedgers();
      const activeLedger = this.plugin.getActiveNotebookLMLedger();
      const delta = CommandCenterCore.computeNotebookLMDelta(scopeCtx.items, activeLedger);
      const stats = this.triageAnalytics || {};
      const activeObjectives = profiles.filter((p) => !p.archived && p.enabledInBatch !== false);

      // ── Card 1: Source Scope & Delta Sync Ledger Bar ─────────────────────
      const pktCard = container.createDiv({ cls: "tpt-cc-card" });
      const pktHead = pktCard.createDiv({ cls: "tpt-cc-field-head" });
      pktHead.createEl("h3", {
        cls: "tpt-cc-card-title",
        text: "1. Citation-Anchored [p. X | @citekey] Packet Compiler & Delta Sync Ledger",
      });
      pktHead.createSpan({
        cls: delta.hasDelta ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge tpt-cc-badge-ok",
        text: delta.hasDelta
          ? `⚡ ${delta.newCount} new · ${delta.updatedCount} updated · ${delta.unchangedCount} synced`
          : `✓ All ${delta.totalCount} in sync`,
      });

      const ctlRow = pktCard.createDiv({ cls: "tpt-cc-form-row" });
      ctlRow.createSpan({ cls: "tpt-cc-muted", text: "Scope:" });
      mountCcAvionicsSelect(ctlRow, {
        app: this.app,
        compact: true,
        heading: "NOTEBOOKLM PACKET SCOPE",
        value: this.nlmScopeKey || "all",
        options: scopes.map((sc) => ({
          value: sc.key,
          label: sc.label,
          tag: sc.key.startsWith("folder:") ? "FOLDER" : sc.key.startsWith("cluster:") ? "CLUSTER" : sc.key.startsWith("run:") ? "RUN" : "CORPUS",
        })),
        onChange: (v) => {
          this.nlmScopeKey = v;
          this.nlmCompiledPreview = "";
          this.render();
        },
      });

      ctlRow.createSpan({ cls: "tpt-cc-muted", text: "Notebook Ledger:" });
      mountCcAvionicsSelect(ctlRow, {
        app: this.app,
        compact: true,
        heading: "NOTEBOOKLM DELTA SYNC LEDGER",
        value: activeLedger.notebookId,
        options: ledgers.map((l) => {
          const syncedCount = Object.keys(l.syncedHashes || {}).length;
          return {
            value: l.notebookId,
            label: `${l.label} (${syncedCount} synced${l.lastSyncedISO ? ` · ${l.lastSyncedISO.slice(0, 10)}` : ""})`,
          };
        }),
        onChange: async (v) => {
          this.plugin.settings.activeNotebooklmLedgerId = v;
          await this.plugin.saveSettings();
          this.render();
        },
      });

      const newLedBtn = ctlRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: this.nlmShowNewLedgerBar ? "Cancel" : "+ New Notebook",
      });
      setObsTip(
        newLedBtn,
        this.nlmShowNewLedgerBar
          ? "Close the new NotebookLM Sync Ledger form"
          : "Create a named NotebookLM Sync Ledger to track uploaded sources and delta packets"
      );
      newLedBtn.addEventListener("click", () => {
        this.nlmShowNewLedgerBar = !this.nlmShowNewLedgerBar;
        this.render();
      });

      if (activeLedger.url) {
        const openNlmBtn = ctlRow.createEl("button", {
          type: "button",
          cls: "tpt-cc-mini-btn",
          text: "↗ Open NotebookLM",
        });
        setObsTip(openNlmBtn, activeLedger.url);
        openNlmBtn.addEventListener("click", () => {
          const url = String(activeLedger.url || "").trim();
          if (!/^https:\/\//i.test(url)) {
            new Notice("Blocked NotebookLM URL: only https:// links are allowed.");
            return;
          }
          if (typeof window !== "undefined" && typeof window.open === "function") {
            window.open(url, "_blank", "noopener,noreferrer");
          }
        });
      }

      if (this.nlmShowNewLedgerBar) {
        const newBar = pktCard.createDiv({ cls: "tpt-cc-callout tpt-cc-mb-8" });
        const row = newBar.createDiv({ cls: "tpt-cc-save-bar" });
        const lblIn = row.createEl("input", {
          type: "text",
          cls: "tpt-cc-input",
          placeholder: "Notebook label (e.g., Ch. 2 Literature Review Notebook)",
        });
        const urlIn = row.createEl("input", {
          type: "url",
          cls: "tpt-cc-input tpt-cc-flex-grow",
          placeholder: "Optional https://notebooklm.google.com/notebook/... URL",
        });
        const createBtn = row.createEl("button", {
          type: "button",
          cls: "mod-cta tpt-cc-mini-btn",
          text: "Save Notebook Ledger",
        });
        createBtn.addEventListener("click", async () => {
          const label = String(lblIn.value || "").trim();
          if (!label) {
            new Notice("Enter a Notebook label first.");
            return;
          }
          await this.plugin.upsertNotebookLMLedger({
            notebookId: `nlm_${Date.now().toString(36)}`,
            label,
            url: String(urlIn.value || "").trim(),
          });
          this.nlmShowNewLedgerBar = false;
          new Notice(`📓 Created NotebookLM Sync Ledger "${label}".`);
          this.render();
        });
      }

      const actionRow = pktCard.createDiv({ cls: "tpt-cc-btn-row tpt-cc-nlm-action-bar" });
      const modePills = actionRow.createDiv({ cls: "tpt-cc-pill-group" });
      const deltaPill = modePills.createEl("button", {
        type: "button",
        cls: `tpt-cc-pill${this.nlmPacketMode === "delta" ? " is-active" : ""}`,
        text: `⚡ Delta Packet (${delta.deltaCount} new)`,
        attr: { "aria-pressed": this.nlmPacketMode === "delta" ? "true" : "false" },
      });
      setObsTip(deltaPill, "Emits ONLY newly triaged or re-synthesized sources since your last confirmed NotebookLM upload");
      deltaPill.addEventListener("click", () => {
        this.nlmPacketMode = "delta";
        this.render();
      });

      const fullPill = modePills.createEl("button", {
        type: "button",
        cls: `tpt-cc-pill${this.nlmPacketMode === "full" ? " is-active" : ""}`,
        text: `📚 Full Packet (${delta.totalCount})`,
        attr: { "aria-pressed": this.nlmPacketMode === "full" ? "true" : "false" },
      });
      setObsTip(fullPill, "Emits every triaged source in the active scope");
      fullPill.addEventListener("click", () => {
        this.nlmPacketMode = "full";
        this.render();
      });

      const depthPills = actionRow.createDiv({ cls: "tpt-cc-pill-group" });
      const hlDepthPill = depthPills.createEl("button", {
        type: "button",
        cls: `tpt-cc-pill${this.nlmPacketDepth !== "fulltext" ? " is-active" : ""}`,
        text: "🖍️ Highlights Only",
        attr: { "aria-pressed": this.nlmPacketDepth !== "fulltext" ? "true" : "false" },
      });
      setObsTip(hlDepthPill, "Compiles verified highlights and thesis anchors only (fastest)");
      hlDepthPill.addEventListener("click", () => {
        this.nlmPacketDepth = "highlights";
        this.render();
      });

      const ftDepthPill = depthPills.createEl("button", {
        type: "button",
        cls: `tpt-cc-pill${this.nlmPacketDepth === "fulltext" ? " is-active" : ""}`,
        text: "📖 Full-Text (350k Chunked)",
        attr: { "aria-pressed": this.nlmPacketDepth === "fulltext" ? "true" : "false" },
      });
      setObsTip(ftDepthPill, "Compiles page-anchored [p. X | @citekey] full text split into 350,000-word NotebookLM bundles");
      ftDepthPill.addEventListener("click", () => {
        this.nlmPacketDepth = "fulltext";
        this.render();
      });

      const compileBtn = actionRow.createEl("button", {
        type: "button",
        cls: "mod-cta tpt-cc-mini-btn",
        text: "📦 Compile & Save Packet (.md)",
      });
      setObsTip(
        compileBtn,
        "Compiles [p. X | @citekey] packet to Triage Reports (does NOT mark ledger synced until you confirm upload)"
      );
      compileBtn.addEventListener("click", async () => {
        try {
          let compiled;
          if (this.nlmPacketDepth === "fulltext") {
            const hydrated = typeof this.plugin.hydrateItemsForFullTextNotebookLM === "function"
              ? await this.plugin.hydrateItemsForFullTextNotebookLM(scopeCtx.items)
              : scopeCtx.items;
            compiled = CommandCenterCore.compileFullTextNotebookLMBundles(hydrated, {
              maxWordsPerBundle: this.plugin.settings.notebooklmMaxWordsPerBundle || 350000,
              scopeName: scopeCtx.scopeName,
              notebookLabel: activeLedger.label,
              mode: this.nlmPacketMode,
              ledger: activeLedger,
            });
          } else {
            compiled = CommandCenterCore.compileNotebookLMStudioPacket(scopeCtx.items, {
              taxonomy: this.plugin.resolveActiveTaxonomy(),
              triageCore: TriageCore,
              scopeName: scopeCtx.scopeName,
              notebookLabel: activeLedger.label,
              mode: this.nlmPacketMode,
              ledger: activeLedger,
            });
          }
          // Fail-closed IRB Pseudonym Shield egress scrubbing on NotebookLM packets (W2-FA-02)
          if (typeof this.plugin.scrubCompiledNotebookLMPacketForIrb === "function") {
            await this.plugin.scrubCompiledNotebookLMPacketForIrb(compiled);
          }
          this.nlmCompiledPreview = compiled.markdown;
          const file = await this.plugin.saveNotebookLMPacketToVault(compiled);
          const bundleNote = compiled.bundleCount > 1 ? ` · ${compiled.bundleCount} bundles` : "";
          new Notice(
            `📦 Saved ${compiled.isDelta ? "Delta" : "Full"} Packet (${compiled.itemCount} source${compiled.itemCount === 1 ? "" : "s"}${bundleNote}): ${file.path}. Click "✓ Mark Synced After Upload" once uploaded to NotebookLM.`
          );
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (e) {
          new Notice(`Compile packet failed: ${e.message}`);
        }
      });

      const copyPktBtn = actionRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "📋 Copy Packet",
      });
      setObsTip(copyPktBtn, "Copies compiled [p. X | @citekey] NotebookLM packet to clipboard");
      copyPktBtn.addEventListener("click", async () => {
        try {
          let compiled;
          if (this.nlmPacketDepth === "fulltext") {
            const hydrated = typeof this.plugin.hydrateItemsForFullTextNotebookLM === "function"
              ? await this.plugin.hydrateItemsForFullTextNotebookLM(scopeCtx.items)
              : scopeCtx.items;
            compiled = CommandCenterCore.compileFullTextNotebookLMBundles(hydrated, {
              maxWordsPerBundle: this.plugin.settings.notebooklmMaxWordsPerBundle || 350000,
              scopeName: scopeCtx.scopeName,
              notebookLabel: activeLedger.label,
              mode: this.nlmPacketMode,
              ledger: activeLedger,
            });
          } else {
            compiled = CommandCenterCore.compileNotebookLMStudioPacket(scopeCtx.items, {
              taxonomy: this.plugin.resolveActiveTaxonomy(),
              triageCore: TriageCore,
              scopeName: scopeCtx.scopeName,
              notebookLabel: activeLedger.label,
              mode: this.nlmPacketMode,
              ledger: activeLedger,
            });
          }
          if (typeof this.plugin.scrubCompiledNotebookLMPacketForIrb === "function") {
            await this.plugin.scrubCompiledNotebookLMPacketForIrb(compiled);
          }
          this.nlmCompiledPreview = compiled.markdown;
          const ok = await copyCcText(copyPktBtn, compiled.markdown);
          new Notice(ok ? `📋 Copied ${compiled.itemCount}-source NotebookLM packet to clipboard.` : "Clipboard unavailable.");
          this.render();
        } catch (e) {
          new Notice(`Copy packet blocked: ${e.message}`);
        }
      });

      const markTargetItems = this.nlmPacketMode === "delta" ? delta.deltaItems : scopeCtx.items;
      const markBtn = actionRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-ok",
        text: "✓ Mark Synced After Upload",
      });
      setObsTip(
        markBtn,
        `Explicitly confirm you uploaded these ${markTargetItems.length} source(s) into "${activeLedger.label}"`
      );
      markBtn.disabled = markTargetItems.length === 0;
      markBtn.addEventListener("click", async () => {
        const stamped = await this.plugin.markActiveNotebookLMLedgerSynced(markTargetItems);
        new Notice(
          `✓ Marked ${markTargetItems.length} source(s) synced in "${stamped.label}" (${Object.keys(stamped.syncedHashes).length} total tracked).`
        );
        this.render();
      });

      if (this.nlmCompiledPreview) {
        const prevDet = pktCard.createEl("details", { cls: "tpt-cc-snapshots-tray tpt-cc-mt-8" });
        prevDet.createEl("summary", { text: "Preview Compiled [p. X | @citekey] Packet Markdown" });
        prevDet.createEl("pre", {
          cls: "tpt-cc-rubric-pre tpt-cc-nlm-pre",
          text: this.nlmCompiledPreview.slice(0, 6000) + (this.nlmCompiledPreview.length > 6000 ? "\n…(truncated in preview)" : ""),
        });
      }

      // ── Card 2: 8-Template Context-Aware Grounded Prompt Workbench ───────
      const prmCard = container.createDiv({ cls: "tpt-cc-card tpt-cc-mt-12" });
      prmCard.createEl("h3", {
        cls: "tpt-cc-card-title",
        text: "2. Grounded Prompt Workbench (8 Live Context-Aware Templates)",
      });

      const activeTplId = CommandCenterCore.normalizeNotebookLMTemplateId(this.nlmActiveTemplateId);
      const activeTplMeta =
        CommandCenterCore.NOTEBOOKLM_TEMPLATES.find((t) => t.id === activeTplId) ||
        CommandCenterCore.NOTEBOOKLM_TEMPLATES[0];

      const tplShell = prmCard.createDiv({ cls: "tpt-cc-chart-tabs-shell tpt-cc-subtab-shell tpt-cc-mb-8" });
      tplShell.createSpan({ cls: "tpt-cc-chart-tabs-kicker", text: "PROMPT TEMPLATES (8 LIVE)" });
      const tplPills = tplShell.createDiv({ cls: "tpt-cc-chart-tabs tpt-cc-nlm-tpl-pills", attr: { role: "tablist" } });
      for (const tpl of CommandCenterCore.NOTEBOOKLM_TEMPLATES) {
        const isTrackB = String(tpl.id || "").startsWith("track_b");
        const trackPrefix = isTrackB ? "" : "Track A · ";
        const pBtn = tplPills.createEl("button", {
          type: "button",
          cls: `tpt-cc-chart-tab${activeTplId === tpl.id ? " is-active" : ""}`,
          text: tpl.shortLabel,
        });
        setObsTip(pBtn, `${trackPrefix}${tpl.description}`);
        pBtn.addEventListener("click", () => {
          this.nlmActiveTemplateId = tpl.id;
          this.render();
        });
      }

      const ctxTelemetry = prmCard.createDiv({ cls: "tpt-cc-callout tpt-cc-mb-8" });
      if (activeTplId === "track_b_epoche") {
        ctxTelemetry.createEl("strong", { text: "🔭 Epoché Bracketing Active: " });
        ctxTelemetry.createSpan({
          text: "Your Research Objectives and lenses are deliberately withheld from this prompt to surface unframed themes and rival hypotheses without confirmation bias.",
        });
      } else {
        ctxTelemetry.createEl("strong", { text: "Live Grounding Telemetry: " });
        const conMsg = constellation.available
          ? `${constellation.clashes.length} Constellation clash(es) & ${constellation.bridges.length} Swanson bridge(s) live`
          : constellation.installed
          ? "Constellation not run on a vault scope yet (using verified Triage passages; open Constellation to inject live graph edges)"
          : "Constellation optional (using verified Triage passages)";
        ctxTelemetry.createSpan({
          text: `${activeObjectives.length} active Objective(s) · ${scopeCtx.slot2Limitations.length} Slot-2 limitation(s) · ${scopeCtx.slot7Gaps.length} Slot-7 gap(s) · ${conMsg}.`,
        });
      }

      const livePromptText = CommandCenterCore.generateNotebookLMPrompt(activeTplId, {
        scopeName: scopeCtx.scopeName,
        isDelta: this.nlmPacketMode === "delta",
        deltaCount: delta.deltaCount,
        totalSources: scopeCtx.items.length,
        items: scopeCtx.items,
        objectives: activeObjectives,
        slot2Limitations: scopeCtx.slot2Limitations,
        slot7Gaps: scopeCtx.slot7Gaps,
        blindSpots: stats.blindSpots || [],
        authorConcentration: stats.authorConcentration || null,
        constellation,
      });

      const prmActs = prmCard.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mb-8" });
      const copyPrmBtn = prmActs.createEl("button", {
        type: "button",
        cls: "mod-cta tpt-cc-mini-btn",
        text: "📋 Copy Prompt",
      });
      copyPrmBtn.addEventListener("click", async () => {
        try {
          let outPrompt = livePromptText;
          if (typeof this.plugin.scrubTextForIrbIfExternal === "function") {
            const sc = await this.plugin.scrubTextForIrbIfExternal(livePromptText, "notebooklm");
            if (sc && typeof sc.text === "string") outPrompt = sc.text;
          }
          const ok = await copyCcText(copyPrmBtn, outPrompt);
          new Notice(ok ? `📋 Copied "${activeTplMeta.label}" prompt to clipboard.` : "Clipboard unavailable.");
        } catch (e) {
          new Notice(`Copy prompt blocked: ${e.message}`);
        }
      });

      const savePrmBtn = prmActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "💾 Save Prompt (.md)",
      });
      savePrmBtn.addEventListener("click", async () => {
        try {
          const f = await this.plugin.saveNotebookLMPromptToVault(livePromptText, {
            templateId: activeTplId,
            templateLabel: activeTplMeta.label,
            scopeName: scopeCtx.scopeName,
          });
          new Notice(`💾 Saved NotebookLM Prompt to Research Assets: ${f.path}`);
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (e) {
          new Notice(`Save prompt failed: ${e.message}`);
        }
      });

      const saveAllPrmBtn = prmActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        text: `📚 Save ALL Prompts (${CommandCenterCore.NOTEBOOKLM_TEMPLATES.length})`,
      });
      setObsTip(saveAllPrmBtn, "Generate and save all 8 live context-aware NotebookLM prompts into one vault Markdown file");
      saveAllPrmBtn.addEventListener("click", async () => {
        try {
          const allPrompts = CommandCenterCore.NOTEBOOKLM_TEMPLATES.map((tpl) => ({
            id: tpl.id,
            label: tpl.label,
            description: tpl.description,
            text: CommandCenterCore.generateNotebookLMPrompt(tpl.id, {
              scopeName: scopeCtx.scopeName,
              isDelta: this.nlmPacketMode === "delta",
              deltaCount: delta.deltaCount,
              totalSources: scopeCtx.items.length,
              items: scopeCtx.items,
              objectives: activeObjectives,
              slot2Limitations: scopeCtx.slot2Limitations,
              slot7Gaps: scopeCtx.slot7Gaps,
              blindSpots: stats.blindSpots || [],
              authorConcentration: stats.authorConcentration || null,
              constellation,
            }),
          }));
          const f = await this.plugin.saveAllNotebookLMPromptsToVault(allPrompts, {
            scopeName: scopeCtx.scopeName,
          });
          new Notice(`📚 Saved all ${allPrompts.length} NotebookLM prompts: ${f.path}`);
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (e) {
          new Notice(`Save all prompts failed: ${e.message}`);
        }
      });

      const popPrmBtn = prmActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "⤢ Pop Out",
      });
      setObsTip(popPrmBtn, "Open this NotebookLM prompt in a resizable stand-alone editor dialog");
      popPrmBtn.addEventListener("click", () => {
        new TextPopoutModal(this.app, {
          title: `NotebookLM Prompt — ${activeTplMeta.label}`,
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
          subtitle: activeTplMeta.description,
          text: livePromptText,
          editable: true,
          saveLabel: "💾 Save Prompt (.md)",
          onSave: async (editedText) => {
            const f = await this.plugin.saveNotebookLMPromptToVault(editedText, {
              templateId: activeTplId,
              templateLabel: activeTplMeta.label,
              scopeName: scopeCtx.scopeName,
            });
            new Notice(`💾 Saved NotebookLM Prompt to Research Assets: ${f.path}`);
            await this.refreshDataAndRender({ rescanVault: true });
          },
        }).open();
      });

      prmActs.createSpan({ cls: "tpt-cc-muted", text: activeTplMeta.description });
      prmCard.createEl("pre", { cls: "tpt-cc-rubric-pre tpt-cc-nlm-pre", text: livePromptText });

      // ── Card 3: Verified Return Loop -> Citation Provenance ──────────────
      const retCard = container.createDiv({ cls: "tpt-cc-card tpt-cc-mt-12" });
      retCard.createEl("h3", {
        cls: "tpt-cc-card-title",
        text: "3. 📥 Capture & Verify NotebookLM Synthesis (Return Loop → Citation Provenance)",
      });
      retCard.createDiv({
        cls: "tpt-cc-muted tpt-cc-mb-8",
        text: "Paste NotebookLM's synthesis below. Every @citekey and [p. X | @citekey] token resolves automatically into clickable [[@citekey]] (p. X) Obsidian links, stamps source_tool: notebooklm YAML metadata, flags unanchored direct quotes, and indexes directly in Research Assets.",
      });

      const titleRow = retCard.createDiv({ cls: "tpt-cc-form-row" });
      titleRow.createSpan({ cls: "tpt-cc-muted", text: "Synthesis Title:" });
      const titleIn = titleRow.createEl("input", {
        type: "text",
        cls: "tpt-cc-input tpt-cc-flex-grow",
        placeholder: `NotebookLM Synthesis — ${scopeCtx.scopeName}`,
      });
      titleIn.value = this.nlmSynthesisTitle;
      titleIn.addEventListener("input", () => {
        this.nlmSynthesisTitle = titleIn.value;
      });
      const popSynthBtn = titleRow.createEl("button", {
        type: "button",
        cls: "tpt-cc-mini-btn",
        text: "⤢ Pop Out",
      });
      setObsTip(popSynthBtn, "Open the NotebookLM synthesis paste/editor box in a resizable stand-alone dialog");
      popSynthBtn.addEventListener("click", () => {
        new TextPopoutModal(this.app, {
          title: "Capture & Verify NotebookLM Synthesis",
          hostDoc: this.contentEl && this.contentEl.ownerDocument,
          subtitle: "Paste or refine NotebookLM's response with [p. X | @citekey] anchors (changes sync live back to the studio).",
          text: this.nlmSynthesisRaw,
          editable: true,
          placeholder: 'Paste NotebookLM response containing [p. 14 | @author2024] anchors and verbatim "..." quotes…',
          onInput: (val) => {
            this.nlmSynthesisRaw = val;
            synthArea.value = val;
          },
        }).open();
      });

      const synthArea = retCard.createEl("textarea", {
        cls: "tpt-cc-textarea tpt-cc-nlm-textarea",
        placeholder: 'Paste NotebookLM response containing [p. 14 | @author2024] anchors and verbatim "..." quotes…',
      });
      synthArea.rows = 7;
      synthArea.value = this.nlmSynthesisRaw;
      synthArea.addEventListener("input", () => {
        this.nlmSynthesisRaw = synthArea.value;
      });

      const retActs = retCard.createDiv({ cls: "tpt-cc-btn-row tpt-cc-mt-8" });
      const saveSynthBtn = retActs.createEl("button", {
        type: "button",
        cls: "mod-cta",
        text: "💾 Save to Assets & Link Citations",
      });
      saveSynthBtn.addEventListener("click", async () => {
        const raw = String(this.nlmSynthesisRaw || "").trim();
        if (!raw) {
          new Notice("Paste a NotebookLM synthesis response first.");
          return;
        }
        try {
          const effTitle = String(this.nlmSynthesisTitle || "").trim() || `${scopeCtx.scopeName} Synthesis`;
          const saved = await this.plugin.saveNotebookLMSynthesisToVault(raw, {
            title: effTitle,
            notebookLabel: activeLedger.label,
            templateId: activeTplId,
            scopeName: scopeCtx.scopeName,
          });
          this.nlmLastSavedSynthesis = saved;
          const qWarn = saved.resolved.unverifiedBareQuotes.length;
          new Notice(
            `📥 Saved NotebookLM synthesis (${saved.resolved.citedKeys.length} cited source(s)${qWarn ? ` · ${qWarn} bare quote(s) flagged` : ""}): ${saved.file.path}`
          );
          await this.refreshDataAndRender({ rescanVault: true });
        } catch (e) {
          new Notice(`Save synthesis failed: ${e.message}`);
        }
      });

      const lastSaved = this.nlmLastSavedSynthesis;
      const hasProv = Boolean(this.plugin.getCitationProvenancePlugin());
      const verBtn = retActs.createEl("button", {
        type: "button",
        cls: "tpt-cc-btn tpt-cc-btn-accent",
        text: "🛡️ Audit Claims & Quotes",
      });
      setObsTip(
        verBtn,
        hasProv
          ? "Save/open the current NotebookLM synthesis (or latest saved synthesis asset) and audit every quote & page locator via Citation Provenance"
          : "Enable Citation Provenance for automated claim-to-quote verification"
      );
      verBtn.addEventListener("click", async () => {
        if (lastSaved && lastSaved.file) {
          await this.plugin.verifyNoteInCitationProvenanceAuditor(lastSaved.file);
          return;
        }
        const raw = String(this.nlmSynthesisRaw || "").trim();
        if (raw) {
          try {
            const effTitle = String(this.nlmSynthesisTitle || "").trim() || `${scopeCtx.scopeName} Synthesis`;
            const saved = await this.plugin.saveNotebookLMSynthesisToVault(raw, {
              title: effTitle,
              notebookLabel: activeLedger.label,
              templateId: activeTplId,
              scopeName: scopeCtx.scopeName,
            });
            this.nlmLastSavedSynthesis = saved;
            await this.refreshDataAndRender({ rescanVault: true });
            await this.plugin.verifyNoteInCitationProvenanceAuditor(saved.file);
          } catch (e) {
            new Notice(`Save & audit failed: ${e.message}`);
          }
          return;
        }
        const latestNlm = (allAssets || [])
          .filter((a) => a && a.category === "notebooklm" && a.ext === ".md" && a.path)
          .sort((a, b) => Number(b.mtime || 0) - Number(a.mtime || 0))[0];
        if (latestNlm) {
          await this.plugin.verifyNoteInCitationProvenanceAuditor(latestNlm.path);
          return;
        }
        const activeFile = this.app && this.app.workspace && this.app.workspace.getActiveFile ? this.app.workspace.getActiveFile() : null;
        if (activeFile && activeFile.extension === "md") {
          await this.plugin.verifyNoteInCitationProvenanceAuditor(activeFile);
          return;
        }
        new Notice("Paste or save a NotebookLM synthesis first, or open a draft note to audit.");
      });
      if (lastSaved && lastSaved.file) {
        const openSavedBtn = retActs.createEl("button", {
          type: "button",
          cls: "tpt-cc-btn",
          text: "📄 Open Synthesis Note",
        });
        openSavedBtn.addEventListener("click", () => {
          this.plugin.openResearchAssetFile({
            path: lastSaved.file.path,
            ext: ".md",
            fileName: lastSaved.file.name,
          });
        });

        const resBanner = retCard.createDiv({
          cls: lastSaved.resolved.hasUnverifiedQuotes
            ? "tpt-cc-callout tpt-cc-mt-8"
            : "tpt-cc-callout tpt-cc-callout-ok tpt-cc-mt-8",
        });
        resBanner.createEl("strong", {
          text: lastSaved.resolved.hasUnverifiedQuotes
            ? `⚠️ Provenance Pre-Flight (${lastSaved.resolved.unverifiedBareQuotes.length} unanchored bare quote${lastSaved.resolved.unverifiedBareQuotes.length === 1 ? "" : "s"}): `
            : "✓ Citation Links Resolved: ",
        });
        resBanner.createSpan({
          text: `Saved to ${lastSaved.file.path} (indexed in Research Assets under 📚 NotebookLM) · ${lastSaved.resolved.resolvedLinkCount} citation link(s) across ${lastSaved.resolved.citedKeys.length} unique @citekey(s).`,
        });
      }
    }

    renderChronicleTab(body) {
      const pipeCore = (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
        (typeof AporiaPipelineGuideUI !== "undefined" && AporiaPipelineGuideUI.pipeCore);
      if (!pipeCore || typeof AporiaPipelineGuideUI === "undefined" || typeof AporiaPipelineGuideUI.getObsidianChronicleRuntime !== "function") {
        const card = body.createDiv({ cls: "tpt-cc-card" });
        card.createEl("h3", { text: "Study Chronicle" });
        card.createDiv({ cls: "tpt-cc-muted", text: "Study Chronicle runtime is initializing." });
        return;
      }

      const appRef = this.app || (this.plugin && this.plugin.app) || null;
      const hostDoc = (this.contentEl && this.contentEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
      const notifyHere = (msg, ms) => {
        if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.showWindowAwareNotice === "function") {
          return AporiaPipelineGuideUI.showWindowAwareNotice(hostDoc, msg, ms);
        }
        return new Notice(msg, ms);
      };
      const openChronGuide = (tabId) => {
        if (typeof Modal === "function") {
          new StudyChronicleGuideModal(this.app, { initialTab: tabId || "overview", theme: this.getUiThemeMode(), hostDoc }).open();
        }
      };

      const rt = AporiaPipelineGuideUI.getObsidianChronicleRuntime(appRef);
      const store = rt.getStore();
      const settings = store.settings;
      const chron = rt.getDisplayedChronicle();
      const activeChron = rt.getActiveChronicle();
      const inspecting = rt.isInspecting();
      const traffic = rt.getTrafficLights(chron);
      const theme = this.getUiThemeMode();

      body.addClass("tpt-cc-chron-tab-wrap");

      if (inspecting) {
        const ib = body.createDiv({ cls: "tpt-cc-chron-inspect-banner" });
        const ibLeft = ib.createDiv();
        ibLeft.createEl("strong", { text: `👁️ Read-Only Inspect Mode — Viewing "${chron.studyName}"` });
        ibLeft.createDiv({
          cls: "tpt-cc-muted",
          text: `Your live active workspace remains "${activeChron.studyName}". Click "Make Entire Chronicle Active" to switch to this study (with 1-click Undo), or "Return to Active" to turn Inspect Mode off without changes.`,
        });
        const ibActs = ib.createDiv({ attr: { style: "display:flex;gap:6px;flex-wrap:wrap;align-items:center;" } });
        const actFullBtn = ibActs.createEl("button", { type: "button", cls: "mod-cta tpt-cc-btn", text: "⚡ Make Entire Chronicle Active" });
        actFullBtn.addEventListener("click", async () => {
          await rt.activateStudyOrLevels(chron.studyId, null);
          notifyHere(`Activated Study Chronicle "${chron.studyName}" across the suite (undo snapshot saved).`);
          this.render();
        });
        const backBtn = ibActs.createEl("button", { type: "button", cls: "tpt-cc-btn", text: `↩ Return to Active (${activeChron.studyName})` });
        backBtn.addEventListener("click", async () => {
          await rt.selectForInspect(activeChron.studyId);
          notifyHere(`Exited Inspect Mode — back on Active Study "${activeChron.studyName}".`);
          this.render();
        });
        const inspHelpBtn = ibActs.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
        inspHelpBtn.setAttribute("aria-label", "Learn how Read-Only Inspect Mode & Make Active work");
        if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
          AporiaPipelineGuideUI.mountGuideQuestionIcon(inspHelpBtn, 13);
        } else {
          inspHelpBtn.textContent = "?";
        }
        setObsTip(inspHelpBtn, "How to turn Inspect Mode off or activate a loaded study");
        inspHelpBtn.addEventListener("click", () => openChronGuide("inspect"));
      }

      const topCard = body.createDiv({ cls: "tpt-cc-card tpt-cc-chron-top-card" });
      const row1 = topCard.createDiv({ cls: "tpt-cc-chron-top-row tpt-cc-chron-identity-row" });
      const studyFieldGroup = row1.createDiv({ cls: "tpt-cc-chron-name-field-wrap" });
      studyFieldGroup.createEl("label", {
        cls: "tpt-cc-chron-name-label",
        text: inspecting ? "INSPECTING STUDY (READ-ONLY)" : "ACTIVE RESEARCH STUDY",
      });
      const nameControls = studyFieldGroup.createDiv({ cls: "tpt-cc-chron-name-controls" });
      const nameIn = nameControls.createEl("input", {
        type: "text",
        cls: "tpt-cc-chron-name-input",
        value: chron.studyName,
        attr: { placeholder: "Name your active research study…" },
      });
      if (inspecting) {
        nameIn.readOnly = true;
        setObsTip(nameIn, "Read-Only Inspect Mode — click '⚡ Make Entire Chronicle Active' above before renaming this study.");
      }
      const doRename = async () => {
        if (inspecting) return;
        const trimmed = String(nameIn.value || "").trim();
        if (!trimmed || trimmed === chron.studyName) {
          nameIn.focus();
          nameIn.select();
          return;
        }
        const nextName = await rt.renameStudy(trimmed);
        notifyHere(`Renamed Active Study Chronicle to "${nextName}" (vault .md updated cleanly).`);
        this.render();
      };
      let editBtn = null;
      if (!inspecting) {
        editBtn = nameControls.createEl("button", { type: "button", cls: "tpt-cc-btn tpt-cc-chron-edit-btn", text: "✏️ Rename" });
        setObsTip(editBtn, "Click to edit your Active Study Chronicle title (or save once edited; renames existing vault .md in place)");
        nameIn.addEventListener("input", () => {
          const dirty = String(nameIn.value || "").trim() !== chron.studyName && String(nameIn.value || "").trim().length > 0;
          editBtn.setText(dirty ? "✓ Save Name" : "✏️ Rename");
          editBtn.toggleClass("mod-cta", dirty);
        });
        nameIn.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") {
            ev.preventDefault();
            void doRename();
          }
        });
        editBtn.addEventListener("click", () => void doRename());
      }
      if (this._focusNewChronNameInput && !inspecting) {
        this._focusNewChronNameInput = false;
        setTimeout(() => {
          try {
            if (nameIn.isConnected) {
              nameIn.focus();
              nameIn.select();
            }
          } catch (_) {}
        }, 20);
      }

      const newStudyBtn = nameControls.createEl("button", { type: "button", cls: "mod-cta tpt-cc-btn tpt-cc-chron-new-btn", text: "➕ New" });
      setObsTip(newStudyBtn, "Start a brand-new Study Chronicle (safely stores your current study in Chronicle Library and focuses the title field)");
      newStudyBtn.addEventListener("click", async () => {
        const baseName = `Study ${Object.keys(store.studies).length + 1}`;
        await rt.createNewStudy(baseName, true);
        this._focusNewChronNameInput = true;
        notifyHere(`Created new active Study Chronicle "${baseName}" — type to give it a study title.`);
        this.render();
      });

      const actBar = topCard.createDiv({ cls: "tpt-cc-chron-top-row tpt-cc-chron-act-row" });
      const snapAllBtn = actBar.createEl("button", {
        type: "button",
        cls: "tpt-cc-btn tpt-cc-btn-purple-outline",
        text: "🔄 Snapshot Active Suite (L0–L5)",
      });
      snapAllBtn.disabled = inspecting;
      setObsTip(
        snapAllBtn,
        inspecting
          ? "Disabled in 👁️ Read-Only Inspect Mode — return to your Active Study or click 'Make Entire Chronicle Active' first"
          : "Collect live telemetry from installed L0–L5 plugins with recorded activity (unrun stages stay Grey Unrun)"
      );
      snapAllBtn.addEventListener("click", async () => {
        if (inspecting) return;
        const res = await rt.captureAllInstalledLevels({ writeVaultMd: true });
        const capTxt = Array.isArray(res.capturedCodes) && res.capturedCodes.length ? ` (${res.capturedCodes.join(", ")})` : "";
        const skipTxt = Array.isArray(res.skippedCodes) && res.skippedCodes.length ? ` · ${res.skippedCodes.length} unrun (${res.skippedCodes.join(", ")})` : "";
        notifyHere(`Captured ${res.capturedCount} active stage(s)${capTxt} into "${res.chronicle.studyName}"${skipTxt}.`);
        this.render();
      });

      const saveMdBtn = actBar.createEl("button", { type: "button", cls: "tpt-cc-btn", text: "📘 Save Overall Chronicle (.md)" });
      setObsTip(saveMdBtn, "Surgically update the vault Study Chronicle .md file (preserving all custom YAML and manual notes above the machine state divider)");
      saveMdBtn.addEventListener("click", async () => {
        const p = await rt.writeOverallMarkdown(chron);
        if (this.plugin && typeof this.plugin.scanVaultResearchAssets === "function") {
          this.plugin.scanVaultResearchAssets().then((res) => {
            const scanned = Array.isArray(res) ? res : res && Array.isArray(res.assets) ? res.assets : null;
            if (scanned) {
              this.researchAssets = scanned;
              this.recomputeTriageAnalytics();
              this.render();
            }
          }).catch(() => {});
        }
        notifyHere(`Saved Overall Study Chronicle: ${p}`);
      });

      const chronInCart = Boolean(this.shareCart?.ingredients?.includeStudyChronicle);
      const addChronCartBtn = actBar.createEl("button", {
        type: "button",
        cls: `tpt-cc-btn aa-share-toggle-btn${chronInCart ? " is-loaded-toggle" : ""}`,
        text: chronInCart ? "✓ In Share Kit" : "🎁 + Share Kit",
        attr: { "aria-pressed": chronInCart ? "true" : "false" },
      });
      setObsTip(
        addChronCartBtn,
        chronInCart
          ? "Study Chronicle (.md + Funnel .svg + Appendix) is staged in Share Kit Cart (/06_Study_Chronicle/) — click to remove"
          : "Stage the Overall Study Chronicle (.md), Executive Funnel (.svg), and Methods Appendix (.md) into your Share Kit Cart (/06_Study_Chronicle/)"
      );
      addChronCartBtn.addEventListener("click", () => {
        const nextVal = !Boolean(this.shareCart?.ingredients?.includeStudyChronicle);
        this.shareCart = Object.assign({}, this.shareCart, {
          activeRecipe: "custom_bundle",
          ingredients: Object.assign({}, this.shareCart.ingredients, { includeStudyChronicle: nextVal }),
        });
        notifyHere(
          nextVal
            ? `Added "${chron.studyName}" Study Chronicle (.md + Funnel .svg + Appendix) to Share Kit Cart (/06_Study_Chronicle/).`
            : `Removed Study Chronicle from Share Kit Cart.`
        );
        this.render();
      });

      const zChronPort = this.getZoteroPort();
      const syncZotBtn = actBar.createEl("button", { type: "button", cls: "tpt-cc-btn", text: `⇄ Sync Zotero (:${zChronPort})` });
      setObsTip(syncZotBtn, settings.chronicleCrossAppSync
        ? `Merge newer stage runs with Zotero Desktop over localhost:${zChronPort}`
        : "Cross-App Zotero ↔ Obsidian Chronicle Sync is currently turned OFF in Chronicle Controls");
      syncZotBtn.addEventListener("click", async () => {
        if (!settings.chronicleCrossAppSync) {
          notifyHere("Cross-App Chronicle Sync is turned OFF. Enable it in Chronicle & Sentinel to sync with Zotero.");
          return;
        }
        const res = await rt.syncWithZotero();
        this._chronZoteroSyncOwnership = {
          studyId: chron.studyId,
          synced: Boolean(res && res.synced),
          merged: Boolean(res && res.merged),
          reason: String((res && res.reason) || ""),
          at: Date.now(),
        };
        const errMsg = res.httpStatus || res.status
          ? `Zotero Chronicle bridge returned HTTP ${res.httpStatus || res.status}${res.reason ? ` (${res.reason})` : ""}.`
          : `Zotero Desktop bridge not reachable on :${zChronPort} (start Zotero Desktop or enable Local API in Settings → Advanced).`;
        notifyHere(
          res.synced
            ? res.reason === "study-id-mismatch"
              ? `🛡️ Isolated per-study: Zotero is on a different studyId than "${chron.studyId}" — skipped merge.`
              : res.reason === "cross-app-sync-disabled"
              ? "🛡️ Isolated per-study: Cross-App Sync is disabled inside Zotero Desktop."
              : res.merged
              ? "🔗 Merged newer stage runs for exact studyId from Zotero Desktop."
              : "🔗 Zotero & Obsidian Chronicles are in sync for this studyId."
            : errMsg
        );
        this.render();
      });

      const methodsBtn = actBar.createEl("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-with-icon" });
      const copyIconHost = methodsBtn.createSpan({ cls: "tpt-cc-btn-svg-icon" });
      if (typeof AporiaPipelineGuideUI.mountCopySheetsIcon === "function") {
        AporiaPipelineGuideUI.mountCopySheetsIcon(copyIconHost, 14);
      }
      methodsBtn.createSpan({ text: "Copy Methods Appendix" });
      setObsTip(methodsBtn, "Copy $0.00 constructivist-safe Reproducible Workflow & Audit Appendix to clipboard");
      methodsBtn.addEventListener("click", async () => {
        const md = pipeCore.buildChronicleMethodsAppendixMD(chron, traffic);
        try {
          const ok = await copyCcText(methodsBtn, md);
          notifyHere(ok ? "Copied $0.00 Reproducible Workflow & Audit Appendix to clipboard." : "Clipboard unavailable.");
        } catch (_) {
          notifyHere("Clipboard unavailable.");
        }
      });

      if (store.activationUndoStack && store.activationUndoStack.length > 0) {
        const topUndo = store.activationUndoStack[0];
        const prevStudy = topUndo && topUndo.previousActiveStudyId && store.studies[topUndo.previousActiveStudyId];
        const undoBtn = actBar.createEl("button", {
          type: "button",
          cls: "tpt-cc-btn",
          text: `↩ Undo Activation (${store.activationUndoStack.length})`,
        });
        setObsTip(
          undoBtn,
          `Restore previous active workspace state${prevStudy ? ` ("${prevStudy.studyName}")` : ""}${topUndo?.savedAt ? ` saved at ${topUndo.savedAt.slice(0, 16).replace("T", " ")}` : ""}`
        );
        undoBtn.addEventListener("click", async () => {
          const res = await rt.undoLastActivation();
          if (res.ok) {
            notifyHere("Restored previous active Study Chronicle & workspace state.");
            this.render();
          }
        });
      }

      // Unified Full-Width Executive Funnel + Embedded 8-Stage Traffic Lights (single visual strip)
      const vizCard = body.createDiv({ cls: "tpt-cc-card" });
      const funnelBox = vizCard.createDiv({ cls: "tpt-cc-chron-svg-box" });
      appendSvgNodeSafely(funnelBox, pipeCore.renderChronicleExecutiveFunnelSVG(chron, traffic, theme));
      const wireSvgFocus = (box) => {
        box.querySelectorAll("[data-chronicle-level]").forEach((node) => {
          node.setAttribute("style", "cursor:pointer;");
          node.setAttribute("tabindex", "0");
          node.setAttribute("role", "button");
          const triggerFocus = () => {
            const lvl = node.getAttribute("data-chronicle-level");
            if (lvl && this.plugin) {
              this.plugin._focusChronicleLevel = lvl;
              this.render();
            }
          };
          node.addEventListener("click", triggerFocus);
          node.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              triggerFocus();
            }
          });
        });
      };
      wireSvgFocus(funnelBox);

      const layout = body.createDiv({ cls: "tpt-cc-chron-layout" });
      const rail = layout.createDiv({ cls: "tpt-cc-chron-rail" });
      const main = layout.createDiv({ cls: "tpt-cc-chron-main" });

      const renderChronCardHeader = (card, bentoKind, titleText, helpTabId, helpTip) => {
        const hdr = card.createDiv({ cls: "tpt-cc-chron-card-head" });
        const left = hdr.createDiv({ cls: "tpt-cc-chron-card-head-left" });
        if (typeof pipeCore.renderChronicleRailBentoSVG === "function") {
          const bHost = left.createDiv({ cls: "tpt-cc-chron-mini-bento" });
          appendSvgNodeSafely(bHost, pipeCore.renderChronicleRailBentoSVG(bentoKind, theme));
        }
        left.createEl("h4", { cls: "tpt-cc-chron-card-h", text: titleText });
        const qBtn = hdr.createEl("button", { type: "button", cls: "aa-guide-icon-btn is-compact" });
        qBtn.setAttribute("aria-label", helpTip);
        if (typeof AporiaPipelineGuideUI.mountGuideQuestionIcon === "function") {
          AporiaPipelineGuideUI.mountGuideQuestionIcon(qBtn, 13);
        } else {
          qBtn.textContent = "?";
        }
        setObsTip(qBtn, helpTip);
        qBtn.addEventListener("click", () => openChronGuide(helpTabId));
        return hdr;
      };

      const libCard = rail.createDiv({ cls: "tpt-cc-card" });
      const studiesList = Object.values(store.studies);
      renderChronCardHeader(
        libCard,
        "library",
        `Chronicle Library (${studiesList.length})`,
        "inspect",
        "Help: Loading studies, Read-Only Inspect Mode, and switching Active studies"
      );
      if (studiesList.length >= 2) {
        const libSearch = libCard.createEl("input", {
          type: "search",
          value: this._chronLibSearch || "",
          attr: { placeholder: "Filter Chronicles…", style: "width:100%;margin-top:5px;padding:4px 7px;font-size:11px;" },
        });
        libSearch.addEventListener("input", () => {
          this._chronLibSearch = libSearch.value;
          this.render();
        });
      }
      const libQuery = String(this._chronLibSearch || "").trim().toLowerCase();
      const filteredStudies = libQuery
        ? studiesList.filter((s) => s.studyName.toLowerCase().includes(libQuery) || s.studyId.toLowerCase().includes(libQuery))
        : studiesList;
      const listWrap = libCard.createDiv({ attr: { style: "display:flex;flex-direction:column;gap:6px;margin-top:6px;" } });
      if (!filteredStudies.length && libQuery) {
        const noMatch = listWrap.createDiv({ cls: "tpt-cc-muted", attr: { style: "font-size:10.5px;padding:4px 0;" } });
        noMatch.createSpan({ text: `No stored Chronicles match "${this._chronLibSearch}". ` });
        const clrSearch = noMatch.createEl("button", { type: "button", cls: "tpt-cc-link-btn", text: "Clear Search" });
        clrSearch.addEventListener("click", () => {
          this._chronLibSearch = "";
          this.render();
        });
      }
      for (const stItem of filteredStudies) {
        const stTraffic = rt.getTrafficLights(stItem);
        const isDisp = stItem.studyId === chron.studyId;
        const isAct = stItem.studyId === store.activeStudyId;
        const row = listWrap.createDiv({
          cls: `tpt-cc-chron-study-row${isDisp ? " is-selected" : ""}`,
          attr: { role: "button", tabindex: "0" },
        });
        const leftInfo = row.createDiv({ attr: { style: "min-width:0;flex:1 1 auto;" } });
        leftInfo.createDiv({
          attr: { style: "font-weight:700;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" },
          text: `${stTraffic.overallGlyph} ${stItem.studyName}`,
        });
        leftInfo.createDiv({
          cls: "tpt-cc-muted",
          attr: { style: "font-size:10px;" },
          text: `${isAct ? "⚡ Active" : "👁️ Stored"} · ${stTraffic.completedCount}/${stTraffic.totalStages} stages`,
        });
        const selectRow = async () => {
          await rt.selectForInspect(stItem.studyId);
          this.render();
        };
        leftInfo.addEventListener("click", selectRow);
        row.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            void selectRow();
          }
        });
        if (!isAct) {
          const makeActBtn = row.createEl("button", { type: "button", cls: "tpt-cc-btn", text: "⚡", attr: { style: "padding:2px 6px;" } });
          setObsTip(makeActBtn, `Make "${stItem.studyName}" active for the suite (with 1-click Undo)`);
          makeActBtn.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            await rt.activateStudyOrLevels(stItem.studyId, null);
            notifyHere(`Activated "${stItem.studyName}" (undo snapshot saved).`);
            this.render();
          });
        }
      }

      const vaultMdFiles = (appRef && appRef.vault && typeof appRef.vault.getMarkdownFiles === "function" ? appRef.vault.getMarkdownFiles() : []).filter((f) => {
        if (!f || f.path.toLowerCase().endsWith(".excalidraw.md")) return false;
        const fm = appRef.metadataCache?.getFileCache?.(f)?.frontmatter || null;
        if (fm && (fm.aa_chronicle_schema || fm.aa_chronicle_level)) return true;
        return /-\s*Study Chronicle\.md$|\sL(?:0|1|1\.5|2|3|3\.5|4|5)\.md$/i.test(f.name);
      });
      const loadBox = libCard.createDiv({ attr: { style: "margin-top:10px;padding-top:8px;border-top:1px solid var(--background-modifier-border);" } });
      loadBox.createDiv({ attr: { style: "font-size:10.5px;font-weight:700;margin-bottom:4px;" }, text: "Load Vault Study Chronicle or Level Slice" });
      let activateOnThisLoad = Boolean(settings.chronicleAutoActivateOnImport);
      const handleChronImportText = async (raw, sourceName) => {
        this._chronImportWarn = "";
        const res = await rt.importMarkdownText(raw, { activate: activateOnThisLoad });
        if (res.ok) {
          notifyHere(
            res.mode === "activated"
              ? `Loaded & activated ${res.kind === "single-level" ? res.levelCode + " slice" : "Study Chronicle"} ("${res.chronicle.studyName}").`
              : `Opened "${res.chronicle.studyName}" in 👁️ Read-Only Inspect Mode — click "Make Entire Chronicle Active" or "Return to Active" in the top banner.`
          );
        } else {
          this._chronImportWarn = `${sourceName ? `${sourceName}: ` : ""}${res.error || "Not a Study Chronicle Markdown file."}`;
          notifyHere(`Could not load Study Chronicle: ${res.error}`, 7000);
        }
        this.render();
      };
      if (vaultMdFiles.length > 0) {
        const fileSel = mountCcAvionicsSelect(loadBox, {
          app: this.app,
          compact: true,
          cls: "tpt-cc-full-width-sel",
          heading: "VAULT STUDY CHRONICLES & SLICES",
          value: vaultMdFiles[0].path,
          options: vaultMdFiles.slice(0, 40).map((vf) => ({ value: vf.path, label: vf.name })),
        });
        fileSel.style.width = "100%";
        fileSel.style.marginBottom = "6px";
        const rockerHost = loadBox.createDiv({ attr: { style: "margin-bottom:6px;" } });
        mountCcAvionicsRocker(rockerHost, {
          compact: true,
          label: "Make Active immediately",
          value: activateOnThisLoad,
          tip: "OFF opens safely in Read-Only Inspect Mode first; ON activates immediately with 1-click Undo",
          onChange: (v) => {
            activateOnThisLoad = Boolean(v);
          },
        });

        const loadVaultBtn = loadBox.createEl("button", { type: "button", cls: "tpt-cc-btn", text: "📂 Load Selected Study", attr: { style: "width:100%;" } });
        setObsTip(loadVaultBtn, "Load the selected vault Study Chronicle or L0–L5 slice (opens safely in 👁️ Inspect Mode unless Make Active is ON)");
        loadVaultBtn.addEventListener("click", async () => {
          const af = appRef && appRef.vault && appRef.vault.getAbstractFileByPath(fileSel.value);
          if (!af) return;
          const raw = await appRef.vault.read(af);
          await handleChronImportText(raw, af.name);
        });
      } else {
        loadBox.createDiv({ cls: "tpt-cc-muted", attr: { style: "font-size:10px;margin-bottom:6px;" }, text: `Saved Chronicle & single-level .md files in "${settings.chronicleVaultFolder}/" appear here automatically.` });
      }
      const chronDiskIn = loadBox.createEl("input", { type: "file", cls: "tpt-cc-hidden-file" });
      chronDiskIn.accept = ".md,.txt,.zip";
      chronDiskIn.addEventListener("change", async () => {
        const f = chronDiskIn.files && chronDiskIn.files[0];
        if (!f) return;
        try {
          if (/\.zip$/i.test(f.name) && typeof CommandCenterCore.extractChronicleMarkdownFromZipBytes === "function") {
            const zipBytes = new Uint8Array(await f.arrayBuffer());
            const extracted = CommandCenterCore.extractChronicleMarkdownFromZipBytes(zipBytes);
            if (extracted && extracted.markdown) {
              await handleChronImportText(extracted.markdown, `${f.name} → ${extracted.entryName}`);
              return;
            }
            this._chronImportWarn = `${f.name} does not contain a /06_Study_Chronicle/ Markdown file. Load Colleague Share Kits without Chronicles in Share & Diff → Co-Author Diff.`;
            notifyHere(this._chronImportWarn, 7000);
            this.render();
            return;
          }
          if (/\.(qdpx|docx|pdf)$/i.test(f.name)) {
            this._chronImportWarn = `${f.name} is a binary ${f.name.split(".").pop().toUpperCase()} file, not a Study Chronicle (.md). Load a Study Chronicle .md or Colleague Share Kit .zip containing /06_Study_Chronicle/.`;
            notifyHere(this._chronImportWarn, 7000);
            this.render();
            return;
          }
          const raw = await f.text();
          await handleChronImportText(raw, f.name);
        } finally {
          chronDiskIn.value = "";
        }
      });
      const chronDiskBtn = loadBox.createEl("button", {
        type: "button",
        cls: "tpt-cc-btn",
        text: "💻 Load Chronicle .md / .zip From Disk…",
        attr: { style: "width:100%;margin-top:5px;" },
      });
      setObsTip(chronDiskBtn, "Load an external Study Chronicle (.md), L0–L5 stage slice (.md), or Colleague Share Kit (.zip with /06_Study_Chronicle/) from disk (defaults to 👁️ Read-Only Inspect Mode)");
      chronDiskBtn.addEventListener("click", () => chronDiskIn.click());
      if (this._chronImportWarn) {
        const wBox = loadBox.createDiv({ cls: "tpt-cc-callout", attr: { style: "margin-top:7px;padding:6px 8px;font-size:10.5px;" } });
        wBox.createDiv({ text: `⚠️ ${this._chronImportWarn}` });
        const wDis = wBox.createEl("button", { type: "button", cls: "tpt-cc-link-btn", text: "Dismiss", attr: { style: "margin-top:4px;font-size:10px;" } });
        wDis.addEventListener("click", () => {
          this._chronImportWarn = "";
          this.render();
        });
      }

      const histCard = rail.createDiv({ cls: "tpt-cc-card" });
      const pinnedCount = store.runHistory.filter((r) => r && r.pinned).length;
      renderChronCardHeader(
        histCard,
        "history",
        `Pinnable Run History (${store.runHistory.length}${pinnedCount ? ` · ${pinnedCount} pinned` : ""})`,
        "history",
        "Help: 50-run history cap, 📌 Pinning milestones, and Longitudinal Delta comparison"
      );
      const histFilter = this._chronHistFilter || "ALL";
      const filterSel = mountCcAvionicsSelect(histCard, {
        app: this.app,
        compact: true,
        cls: "tpt-cc-full-width-sel",
        heading: "FILTER RUN HISTORY STAGE",
        value: histFilter,
        options: [
          { value: "ALL", label: "All Stages (L0–L5)" },
          ...pipeCore.CHRONICLE_LEVEL_SPECS.map((sp) => ({ value: sp.code, label: `${sp.code} — ${sp.title}` })),
        ],
        onChange: (v) => {
          this._chronHistFilter = v;
          this.render();
        },
      });
      filterSel.style.width = "100%";
      filterSel.style.margin = "4px 0 6px";
      const pinOnlyHost = histCard.createDiv({ attr: { style: "margin-bottom:6px;" } });
      mountCcAvionicsRocker(pinOnlyHost, {
        compact: true,
        label: "Pinned milestones only",
        value: Boolean(this._chronHistPinnedOnly),
        tip: "Filter Run History strictly to pinned milestone runs",
        onChange: (v) => {
          this._chronHistPinnedOnly = Boolean(v);
          this.render();
        },
      });

      const matchingRuns = store.runHistory.filter((r) => (histFilter === "ALL" || r.levelCode === histFilter) && (!this._chronHistPinnedOnly || r.pinned));
      const maxShown = this._chronHistShowAll ? 60 : 12;
      const runs = matchingRuns.slice(0, maxShown);
      if (!runs.length) {
        histCard.createDiv({ cls: "tpt-cc-muted", attr: { style: "font-size:10.5px;" }, text: "No runs recorded for this filter yet. Click Snapshot Active Suite or run any stage." });
      } else {
        const rList = histCard.createDiv({ attr: { style: "display:flex;flex-direction:column;gap:5px;" } });
        for (const r of runs) {
          const rRow = rList.createDiv({ attr: { style: "display:flex;align-items:center;justify-content:space-between;gap:5px;padding:5px 7px;border-radius:6px;background:var(--background-primary);border:1px solid var(--background-modifier-border);" } });
          const rCopy = rRow.createDiv({ attr: { style: "min-width:0;flex:1 1 auto;" } });
          const studyTag = studiesList.length > 1 && r.studyName ? ` · ${r.studyName}` : "";
          rCopy.createDiv({ attr: { style: "font-size:10.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" }, text: `${r.levelCode} · ${r.runAt ? r.runAt.slice(0, 16).replace("T", " ") : ""}${studyTag}` });
          rCopy.createDiv({ cls: "tpt-cc-muted", attr: { style: "font-size:9.8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" }, text: r.headline || r.studyName });
          const pinBtn = rRow.createEl("button", {
            type: "button",
            cls: `tpt-cc-btn${r.pinned ? " tpt-cc-btn-accent" : ""}`,
            attr: { style: `padding:2px 5px;opacity:${r.pinned ? "1" : "0.55"};`, "aria-pressed": r.pinned ? "true" : "false" },
            text: "📌",
          });
          setObsTip(pinBtn, r.pinned ? "Pinned milestone (never ages out) — click to unpin" : "Pin this milestone run so it never ages out of auto-save history");
          pinBtn.addEventListener("click", async () => {
            await rt.togglePinRun(r.runId);
            this.render();
          });
        }
        if (matchingRuns.length > 12) {
          const moreBtn = histCard.createEl("button", {
            type: "button",
            cls: "tpt-cc-btn",
            attr: { style: "width:100%;margin-top:6px;font-size:10.5px;" },
            text: this._chronHistShowAll ? "Show fewer runs" : `Show all ${matchingRuns.length} matching runs`,
          });
          moreBtn.addEventListener("click", () => {
            this._chronHistShowAll = !this._chronHistShowAll;
            this.render();
          });
        }
      }

      const cfgCard = rail.createDiv({ cls: "tpt-cc-card" });
      renderChronCardHeader(
        cfgCard,
        "controls",
        "Chronicle & Sentinel",
        "lights",
        "Help: Auto-save, Auto-activate safety, Cross-App Sync, and Library Sentinel Stale Watch"
      );
      const mkToggle = (label, checked, tip, onChange) => {
        const rowHost = cfgCard.createDiv({ attr: { style: "margin-top:6px;" } });
        const rk = mountCcAvionicsRocker(rowHost, {
          compact: true,
          label,
          value: Boolean(checked),
          tip,
          onChange: (v) => onChange(Boolean(v)),
        });
        rk.style.width = "100%";
        rk.style.justifyContent = "space-between";
      };
      mkToggle("Auto-save stage runs internally", settings.chronicleAutoSaveInternal, "Automatically record stage runs to rolling Run History", async (v) => {
        await rt.updateSettings({ chronicleAutoSaveInternal: v });
        this.render();
      });
      mkToggle("Auto-update vault Chronicle .md", settings.chronicleAutoWriteVaultMd, "Surgically update the Active Study Chronicle .md file (preserving manual prose & custom YAML)", async (v) => {
        await rt.updateSettings({ chronicleAutoWriteVaultMd: v });
        this.render();
      });
      mkToggle("Auto-activate on .md import", settings.chronicleAutoActivateOnImport, "Default OFF so loaded Chronicles open safely in 👁️ Inspect Mode first", async (v) => {
        await rt.updateSettings({ chronicleAutoActivateOnImport: v });
        this.render();
      });
      mkToggle("Cross-App Zotero ↔ Obsidian sync", settings.chronicleCrossAppSync, `Sync active Study Chronicle over localhost:${zChronPort}. Turn OFF to inspect external studies in Zotero while isolating your Obsidian study.`, async (v) => {
        await rt.updateSettings({ chronicleCrossAppSync: v });
        this.render();
      });

      const sentWrap = cfgCard.createDiv({ attr: { style: "margin-top:9px;" } });
      const sentTitle = sentWrap.createDiv({ attr: { style: "font-size:10.5px;font-weight:700;margin-bottom:3px;" }, text: "Library Sentinel Stale Watch" });
      setObsTip(
        sentTitle,
        "Watches 6 upstream hygiene signals across your active cohort: (1) Retracted papers, (2) Upgraded preprints, (3) Missing/broken PDF attachments, (4) Missing DOIs, (5) Unmerged duplicates, and (6) Unverified Citation Provenance quotes."
      );
      const sentSel = mountCcAvionicsSelect(sentWrap, {
        app: this.app,
        compact: true,
        cls: "tpt-cc-full-width-sel",
        heading: "LIBRARY SENTINEL STALE WATCH",
        value: settings.sentinelStaleMode || "auto",
        options: [
          { value: "auto", label: "Auto — Flag Active Study Stale (Default)" },
          { value: "on", label: "On — Flag All Chronicles in Library" },
          { value: "off", label: "Off — Disable Sentinel Stale Alerts" },
        ],
        onChange: async (v) => {
          await rt.updateSettings({ sentinelStaleMode: v });
          this.render();
        },
      });
      sentSel.style.width = "100%";

      const grid = main.createDiv({ cls: "tpt-cc-chron-levels-grid" });
      for (const spec of pipeCore.CHRONICLE_LEVEL_SPECS) {
        const lv = chron.levels[spec.code];
        const st = traffic.byLevel[spec.code];
        const isFocused = this.plugin && this.plugin._focusChronicleLevel === spec.code;
        const lCard = grid.createDiv({
          cls: `tpt-cc-chron-level-card is-${st.light}`,
          attr: isFocused ? { style: "box-shadow:0 0 0 2px #818cf8;" } : {},
        });
        const lHead = lCard.createDiv({ attr: { style: "display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;" } });
        lHead.createEl("strong", { text: `${st.glyph} ${spec.code} — ${spec.title}` });
        lHead.createSpan({
          cls: st.light === "orange" ? "tpt-cc-badge tpt-cc-badge-warn" : st.light === "green" ? "tpt-cc-badge tpt-cc-badge-ok" : "tpt-cc-badge",
          text: st.statusLabel,
        });

        lCard.createDiv({
          cls: lv && lv.hasRun ? "tpt-cc-chron-level-headline" : "tpt-cc-muted tpt-cc-chron-level-headline",
          text: (lv && lv.hasRun && lv.headline) ? lv.headline : `No run recorded yet (${spec.pluginsLabel}).`,
        });

        if (st.reasons && st.reasons.length > 0) {
          lCard.createDiv({
            cls: "tpt-cc-callout",
            attr: { style: "padding:5px 8px;font-size:10.5px;" },
            text: `🟠 ${st.reasons.join(" · ")}`,
          });
        }

        const mKeys = lv && lv.metrics ? Object.keys(lv.metrics) : [];
        if (mKeys.length > 0) {
          const pills = lCard.createDiv({ attr: { style: "display:flex;flex-wrap:wrap;gap:5px;" } });
          for (const mk of mKeys.slice(0, 6)) {
            const labelTxt = typeof pipeCore.humanizeChronicleMetricKey === "function"
              ? pipeCore.humanizeChronicleMetricKey(mk)
              : mk;
            pills.createSpan({
              cls: "tpt-cc-badge",
              text: `${labelTxt}: ${lv.metrics[mk]}`,
            });
          }
        }

        // Compact 9-slot chromatic swatch strip on L1 / L2 cards when paletteSlots are captured
        const pSlots = lv && lv.rehydration && Array.isArray(lv.rehydration.paletteSlots) ? lv.rehydration.paletteSlots : [];
        if ((spec.code === "L1" || spec.code === "L2") && pSlots.length > 0) {
          const swRow = lCard.createDiv({ cls: "tpt-cc-chron-slots-ribbon" });
          for (let si = 0; si < pSlots.length; si++) {
            const sl = pSlots[si];
            const nearWhite = CommandCenterCore.isNearWhiteHex(sl.hex || "");
            const dot = swRow.createSpan({ cls: `tpt-cc-chron-slot-dot${nearWhite ? " is-near-white" : ""}` });
            dot.style.backgroundColor = sl.hex || "#38bdf8";
            dot.style.opacity = sl.enabled === false ? "0.25" : "1";
            const sc = lv.slotCounts && lv.slotCounts[String(sl.num || si + 1)];
            const semLbl = sl.label ? ` — ${sl.label}` : "";
            setObsTip(dot, `Slot ${sl.num || si + 1}: ${sl.name}${semLbl} (${sl.hex || ""})${sc != null ? ` · ${sc} coded` : ""}`);
          }
        }

        if (lv && lv.hasRun && lv.runAt) {
          const metaSub = lCard.createDiv({ cls: "tpt-cc-chron-level-meta" });
          metaSub.createSpan({ text: `Recorded ${lv.runAt.slice(0, 16).replace("T", " ")} UTC` });
          if (lv.pluginName) metaSub.createSpan({ text: ` · ${lv.pluginName}` });
          if (Array.isArray(lv.artifacts) && lv.artifacts.length > 0) {
            metaSub.createSpan({ text: ` · ${lv.artifacts.length} artifact${lv.artifacts.length === 1 ? "" : "s"}` });
          }
        } else {
          lCard.createDiv({
            cls: "tpt-cc-chron-level-meta",
            text: `Stage plugins: ${spec.pluginsLabel}`,
          });
        }

        const cActs = lCard.createDiv({ cls: "tpt-cc-chron-card-actions" });
        const recLabel = st.light === "orange" ? `🔄 Re-Record ${spec.code}` : `📸 Record ${spec.code}`;
        const recBtn = cActs.createEl("button", { type: "button", cls: "tpt-cc-btn", text: recLabel });
        recBtn.disabled = inspecting;
        setObsTip(
          recBtn,
          inspecting
            ? "Disabled in 👁️ Read-Only Inspect Mode — switch back to your Active Study to record live runs"
            : st.light === "orange"
            ? `Re-capture live ${spec.code} (${spec.title}) telemetry after upstream changes`
            : `Capture live ${spec.code} (${spec.title}) telemetry from ${spec.pluginsLabel}`
        );
        recBtn.addEventListener("click", async () => {
          if (inspecting) return;
          const res = await rt.captureAndSaveLevel(spec.code, { writeVaultMd: settings.chronicleAutoWriteVaultMd });
          if (res && res.unrun) {
            notifyHere(`${spec.code} (${spec.title}) has no recorded activity yet — open ${spec.pluginsLabel} to run this stage first.`);
          } else {
            notifyHere(`Recorded ${spec.code} telemetry (${res?.report?.headline || spec.title}).`);
          }
          this.render();
        });

        const openStageMap = {
          L0: ["taxonomy-zotero-sync:open-command-center", "Zotero Desk", null, "zotero-sync-command-center"],
          L1: ["taxonomy-notetaker:taxonomy-open-floating-palette", "Taxonomy Note-Taker", "taxonomy-notetaker:taxonomy-quick-start-guide", null],
          "L1.5": ["qualitative-studio:open-qualitative-studio", "Qualitative Studio", null, "qualitative-studio-view"],
          L2: ["taxonomy-pdf-triage:batch-analyze-vault-pdfs", "Batch Triage", null, null],
          L3: ["taxonomy-constellation:open-constellation", "Constellation", null, "taxonomy-constellation-view"],
          "L3.5": ["evidence-loom:open-evidence-loom", "Evidence Loom", null, "evidence-loom-workspace"],
          L4: ["citation-provenance:open-sidebar", "Citation Provenance", null, "citation-provenance-audit"],
          L5: ["atelier-organon:open-workbench", "Atelier Organon", null, "atelier-organon-workbench"],
        };
        const stageLaunch = openStageMap[spec.code];
        const stagePrimaryCmd = stageLaunch && appRef?.commands?.commands?.[stageLaunch[0]] ? stageLaunch[0] : null;
        const stageFallbackCmd = stageLaunch && stageLaunch[2] && appRef?.commands?.commands?.[stageLaunch[2]] ? stageLaunch[2] : null;
        const stageViewType = stageLaunch && stageLaunch[3] && appRef?.viewRegistry?.viewByType?.[stageLaunch[3]] ? stageLaunch[3] : null;
        if (stageLaunch && (stagePrimaryCmd || stageFallbackCmd)) {
          const runStageDefault = () => {
            try {
              if (spec.code === "L1" && stagePrimaryCmd && stageFallbackCmd) {
                const tnt = appRef?.plugins?.plugins?.["taxonomy-notetaker"];
                const hasEd = typeof tnt?.getActiveEditorAnyView === "function" ? Boolean(tnt.getActiveEditorAnyView()) : true;
                appRef.commands.executeCommandById(hasEd ? stagePrimaryCmd : stageFallbackCmd);
                return;
              }
              appRef.commands.executeCommandById(stagePrimaryCmd || stageFallbackCmd);
            } catch (_) {}
          };
          const openStBtn = cActs.createEl("button", { type: "button", cls: "tpt-cc-btn", text: "↗ Open" });
          setObsTip(openStBtn, `Open ${stageLaunch[1]} (${spec.code})`);
          openStBtn.addEventListener("click", runStageDefault);
          if (typeof AporiaPipelineGuideUI !== "undefined" && typeof AporiaPipelineGuideUI.pairButtonWithDualOpenPopout === "function") {
            AporiaPipelineGuideUI.pairButtonWithDualOpenPopout(
              openStBtn,
              async () => {
                try {
                  if (stageViewType && appRef?.workspace && typeof appRef.workspace.getLeaf === "function") {
                    const winLeaf = appRef.workspace.getLeaf("window");
                    if (winLeaf && typeof winLeaf.setViewState === "function") {
                      await winLeaf.setViewState({ type: stageViewType, active: true });
                      appRef.workspace.revealLeaf?.(winLeaf);
                      return;
                    }
                  }
                } catch (_) {}
                runStageDefault();
              },
              { title: `Open ${stageLaunch[1]} (${spec.code}) in a floating pop-out window` }
            );
          }
        }

        const saveOneBtn = cActs.createEl("button", { type: "button", cls: "tpt-cc-btn", text: `💾 Save ${spec.code}.md` });
        setObsTip(saveOneBtn, `Export standalone level slice "${chron.studyName} ${spec.fileToken}.md"`);
        saveOneBtn.addEventListener("click", async () => {
          const p = await rt.exportSingleLevelMarkdown(spec.code, chron);
          if (this.plugin && typeof this.plugin.scanVaultResearchAssets === "function") {
            this.plugin.scanVaultResearchAssets().then((res) => {
              const scanned = Array.isArray(res) ? res : res && Array.isArray(res.assets) ? res.assets : null;
              if (scanned) {
                this.researchAssets = scanned;
                this.recomputeTriageAnalytics();
                this.render();
              }
            }).catch(() => {});
          }
          notifyHere(`Saved standalone level report: ${p}`);
        });

        const allSlicesInCart = Boolean(this.shareCart?.ingredients?.includeChronicleSlices);
        const sliceLevelsArr = Array.isArray(this.shareCart?.chronicleSliceLevels) ? this.shareCart.chronicleSliceLevels : [];
        const sliceInCart = (allSlicesInCart && Boolean(lv && lv.hasRun)) || sliceLevelsArr.includes(spec.code);
        const kitSliceBtn = cActs.createEl("button", {
          type: "button",
          cls: `tpt-cc-btn aa-share-toggle-btn${sliceInCart ? " is-loaded-toggle" : ""}`,
          text: sliceInCart ? "✓ In Kit" : "🎁 + Kit",
          attr: { "aria-pressed": sliceInCart ? "true" : "false" },
        });
        setObsTip(
          kitSliceBtn,
          sliceInCart
            ? `${spec.code} slice is staged in Share Kit Cart (/06_Study_Chronicle/Stage_Slices/) — click to remove`
            : `Stage standalone ${spec.code} (${spec.title}) slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/)`
        );
        kitSliceBtn.addEventListener("click", () => {
          const recordedCodes = pipeCore.CHRONICLE_LEVEL_SPECS
            .filter((sp) => chron.levels && chron.levels[sp.code] && chron.levels[sp.code].hasRun)
            .map((sp) => sp.code);
          if (allSlicesInCart && lv && lv.hasRun) {
            const otherRecorded = recordedCodes.filter((c) => c !== spec.code);
            this.shareCart = Object.assign({}, this.shareCart, {
              activeRecipe: "custom_bundle",
              chronicleSliceLevels: otherRecorded,
              ingredients: Object.assign({}, this.shareCart.ingredients, { includeChronicleSlices: false }),
            });
            notifyHere(`Removed ${spec.code} slice from Share Kit Cart.`);
          } else if (allSlicesInCart && !(lv && lv.hasRun) && !sliceLevelsArr.includes(spec.code)) {
            const expanded = [...new Set([...recordedCodes, ...sliceLevelsArr, spec.code])];
            this.shareCart = Object.assign({}, this.shareCart, {
              activeRecipe: "custom_bundle",
              chronicleSliceLevels: expanded,
              ingredients: Object.assign({}, this.shareCart.ingredients, { includeChronicleSlices: false }),
            });
            notifyHere(`Staged ${spec.code} slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/).`);
          } else {
            const wasIn = sliceLevelsArr.includes(spec.code);
            this.shareCart = CommandCenterCore.toggleChronicleSliceInCart(this.shareCart, spec.code);
            notifyHere(
              wasIn
                ? `Removed ${spec.code} slice from Share Kit Cart.`
                : `Staged ${spec.code} slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/).`
            );
          }
          this.render();
        });

        if (inspecting && lv && lv.hasRun) {
          const actOneBtn = cActs.createEl("button", { type: "button", cls: "tpt-cc-btn", text: `⚡ Activate ${spec.code}` });
          setObsTip(actOneBtn, `Apply only ${spec.code}'s cohort/palette/objectives into your live workspace (with 1-click Undo snapshot)`);
          actOneBtn.addEventListener("click", async () => {
            await rt.activateStudyOrLevels(chron.studyId, [spec.code]);
            const whatChanged = spec.code === "L1" || spec.code === "L2" ? "palette, objectives & cohort" : "stage cohort & scope";
            notifyHere(`Applied ${spec.code} (${whatChanged}) from "${chron.studyName}" into your live workspace (click ↩ Undo Activation to revert).`);
            this.render();
          });
        }
        if (isFocused) {
          setTimeout(() => {
            try {
              hostDoc?.defaultView?.focus?.();
              if (lCard.isConnected && typeof lCard.scrollIntoView === "function") {
                lCard.scrollIntoView({ behavior: "smooth", block: "center" });
              }
            } catch (_) {}
          }, 25);
        }
      }
      if (this.plugin && this.plugin._focusChronicleLevel) {
        this.plugin._focusChronicleLevel = "";
      }

      const diffCard = main.createDiv({ cls: "tpt-cc-card" });
      renderChronCardHeader(
        diffCard,
        "delta",
        "Longitudinal Chronicle Delta View (Compare A ↔ B)",
        "history",
        "Help: Comparing two Study Chronicles side by side"
      );
      if (studiesList.length < 2) {
        diffCard.createDiv({
          cls: "tpt-cc-muted",
          attr: { style: "font-size:11px;margin-top:4px;" },
          text: "Create a second study (➕ New) or load an external Chronicle (.md / .zip) in Chronicle Library to compare stage metrics and @citekey cohorts side by side.",
        });
      } else {
        const selRow = diffCard.createDiv({ attr: { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0;" } });
        const idA = this._chronDiffA && store.studies[this._chronDiffA] ? this._chronDiffA : studiesList[0].studyId;
        const idB = this._chronDiffB && store.studies[this._chronDiffB] ? this._chronDiffB : studiesList[Math.min(1, studiesList.length - 1)].studyId;
        mountCcAvionicsSelect(selRow, {
          app: this.app,
          compact: true,
          heading: "BASELINE STUDY CHRONICLE (A)",
          value: idA,
          options: studiesList.map((s) => ({ value: s.studyId, label: `Baseline A: ${s.studyName}` })),
          onChange: (v) => {
            this._chronDiffA = v;
            this.render();
          },
        });
        mountCcAvionicsSelect(selRow, {
          app: this.app,
          compact: true,
          heading: "COMPARISON STUDY CHRONICLE (B)",
          value: idB,
          options: studiesList.map((s) => ({ value: s.studyId, label: `Comparison B: ${s.studyName}` })),
          onChange: (v) => {
            this._chronDiffB = v;
            this.render();
          },
        });

        const cmp = pipeCore.compareStudyChronicles(store.studies[idA], store.studies[idB]);
        const copyDeltaBtn = selRow.createEl("button", { type: "button", cls: "tpt-cc-mini-btn", text: "📋 Copy Delta Table (.md)" });
        copyDeltaBtn.addEventListener("click", async () => {
          const mdLines = [
            `### Longitudinal Study Chronicle Comparison: ${cmp.studyAName} → ${cmp.studyBName}`,
            `- Changed stages: ${cmp.changedLevelCount} · Added @citekeys: +${cmp.addedCitekeys.length} · Removed @citekeys: -${cmp.removedCitekeys.length}`,
            "",
            "| Stage | Baseline A | Comparison B | Metric Deltas |",
            "| :--- | :--- | :--- | :--- |",
          ];
          for (const ld of cmp.levelDeltas) {
            if (!ld.changed && !ld.fromHasRun && !ld.toHasRun) continue;
            const mTxt = ld.metricDiffs
              .map((m) => `${pipeCore.humanizeChronicleMetricKey(m.key)}: ${m.delta}`)
              .join("; ") || (ld.changed ? "Status/headline updated" : "Unchanged");
            mdLines.push(`| ${ld.levelCode} (${ld.title}) | ${ld.fromHeadline || "Unrun"} | ${ld.toHeadline || "Unrun"} | ${mTxt} |`);
          }
          try {
            const ok = await copyCcText(copyDeltaBtn, mdLines.join("\n"));
            notifyHere(ok ? "Copied Longitudinal Chronicle Delta Table (.md) to clipboard." : "Clipboard unavailable.");
          } catch (_) {
            notifyHere("Clipboard unavailable.");
          }
        });

        diffCard.createDiv({
          cls: "tpt-cc-muted",
          text: `${cmp.changedLevelCount} stage(s) differ · +${cmp.addedCitekeys.length} added @citekeys · -${cmp.removedCitekeys.length} removed @citekeys`,
        });
        const visibleDeltas = cmp.levelDeltas.filter((ld) => ld.changed || ld.fromHasRun || ld.toHasRun);
        if (visibleDeltas.length > 0) {
          const tbl = diffCard.createEl("table", { cls: "tpt-cc-chron-delta-table" });
          const thr = tbl.createEl("thead").createEl("tr");
          thr.createEl("th", { text: "Stage" });
          thr.createEl("th", { text: `Baseline A (${cmp.studyAName})` });
          thr.createEl("th", { text: `Comparison B (${cmp.studyBName})` });
          thr.createEl("th", { text: "Delta (B − A)" });
          const tb = tbl.createEl("tbody");
          for (const ld of visibleDeltas) {
            const r = tb.createEl("tr");
            r.createEl("td").createEl("strong", { text: `${ld.levelCode}` });
            r.createEl("td", { cls: "tpt-cc-muted", text: ld.fromHeadline || "Unrun" });
            r.createEl("td", { text: ld.toHeadline || "Unrun" });
            const mTxt = ld.metricDiffs
              .map((m) => `${pipeCore.humanizeChronicleMetricKey(m.key)}: ${m.delta}`)
              .join(" · ");
            r.createEl("td", { text: mTxt || (ld.changed ? "Updated" : "Identical") });
          }
        }
      }
    }
  }

  return CommandCenterView;
}

if (typeof module === "object" && module && module.exports) {
  module.exports = { createCommandCenterViewClass };
}
