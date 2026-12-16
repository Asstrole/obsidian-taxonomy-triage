/* Taxonomy PDF Triage for Obsidian (MIT) — bundled build */
const TriageCore = (() => {
  const module = { exports: {} };
/* Taxonomy PDF Triage shared core (MIT). Pure JS; host injects http. */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.TaxonomyTriageCore = api;
})(function () {
  "use strict";

  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const MIN_KEY_LEN = 20;
  const DEFAULT_OBJECTIVE_COLOR = "#FFD400";
  const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
  const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";

  const GEMINI_MODEL_PRESETS = [
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Recommended — fast & thorough)" },
    { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Next-gen fast)" },
    { id: "gemini-4-neon", label: "Gemini 4 Neon (High-depth research)" },
    { id: "gemini-4-carbon", label: "Gemini 4 Carbon (Maximum reasoning)" },
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra-low-cost)" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Legacy)" },
  ];

  const ANTHROPIC_MODEL_PRESETS = [
    { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (Recommended)" },
    { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (Fast & economical)" },
    { id: "claude-opus-5-5", label: "Claude Opus 5.5 (Deep synthesis)" },
  ];

  const OPENAI_ENDPOINT_PRESETS = [
    { id: "ollama", label: "Local Ollama", baseURL: "http://localhost:11434/v1", model: "qwen2.5:7b", needsKey: false },
    { id: "lmstudio", label: "LM Studio (Local)", baseURL: "http://localhost:1234/v1", model: "local-model", needsKey: false },
    { id: "openai", label: "OpenAI", baseURL: "https://api.openai.com/v1", model: "gpt-4o-mini", needsKey: true },
    { id: "openrouter", label: "OpenRouter", baseURL: "https://openrouter.ai/api/v1", model: "anthropic/claude-sonnet-4", needsKey: true },
    { id: "groq", label: "Groq", baseURL: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", needsKey: true },
  ];

  const RESEARCH_OBJECTIVES_GUIDE = {
    title: "How Research Objectives & Project Lenses Work",
    sections: [
      {
        heading: "1. Verbatim Quotes vs. Conceptual Connections (Two-Pass Grounding)",
        body: "Taxonomy PDF Triage separates evidence extraction from interpretive synthesis so you get rich conceptual analysis without fabricated quotes:\n• Pass 1 (Verbatim Highlighting): Every highlighted passage in the PDF must appear character-for-character in the PDF text layer so coordinates stay accurate and zero quotes are invented. Active Research Objectives act as a soft reading-priority cue so relevant passages are captured.\n• Pass 2 (Conceptual Synthesis — Why It Matters): Your theoretical frameworks, research questions, and novel working constructs do NOT need to appear verbatim in the target article. The AI bridges the article's verified findings, mechanisms, and gaps to each of your lenses, anchoring every insight to real verified highlight page links.",
      },
      {
        heading: "2. Priming With Reference Articles, Notes & Novel Working Constructs",
        body: "Writing a bare term (especially a novel or working construct) is rarely enough on its own. For deep, accurate synthesis:\n• Attach 1 or more foundational reference items or concept notes from your library/vault as Context Sources.\n• Click 'Distill Sources into Framework Brief' once to build a concise, editable ~300-word primer stored on the profile (fast & cheap on every future triage).\n• Define each lens using 'Lens Name: clear definition or what to look for' (one per line) so even brand-new working constructs are applied faithfully.",
      },
      {
        heading: "3. Multiple Objectives & Per-Objective Colors",
        body: "Assign a distinct color to each Research Objective (for example, warm yellow #FFD400 for your core theoretical framework and cyan #2EA8E5 for a methods/grant lens) and check all objectives you want evaluated together. Each active objective renders as its own color-coded 'Why It Matters' block in Summary Notes, Excalidraw canvases, SVG Visual Boards, and Shareable PDF Visual Books.",
      },
      {
        heading: "Example Research Objective Setup",
        body: "Name: Urban Commons Governance Framework\nColor: #FFD400 (Yellow)\nObjective: Evaluate how empirical community-stewardship studies inform institutional durability, social trust, and hybrid digital coordination.\nContext Sources: [Attached: Ostrom (1990) Governing the Commons] + [Attached Note: Working Construct — Civic-Digital Stewardship]\nLenses (one per line, Name: definition):\n  Institutional: Rules, lease tenure, municipal charters, and sanctioning structures\n  Relational: Face-to-face reciprocity, neighbor reliability, and shared maintenance rituals\n  Civic-Digital (Working Construct): Hybrid coordination where online platforms mediate physical commons participation without eroding offline trust",
      },
    ],
  };

  const DEFAULT_SLOTS = [
    { num: "1", id: "yellow",  emoji: "●", hex: "#FFD400", name: "Yellow",         label: "Noteworthy, Emphasis, Important, Directives",               mark: "hl-yellow" },
    { num: "2", id: "orange",  emoji: "●", hex: "#F19837", name: "Orange",         label: "Questions, Ethics, Conflict, Doubt, Ambiguity, Speculation", mark: "hl-orange" },
    { num: "3", id: "red",     emoji: "●", hex: "#FF6666", name: "Red",            label: "Reserved, Consequential Emphasis, Imperatives",             mark: "hl-red" },
    { num: "4", id: "green",   emoji: "●", hex: "#5FB236", name: "Green",          label: "Results, Findings, Assertions, Outcomes, Effects",          mark: "hl-green" },
    { num: "5", id: "blue",    emoji: "●", hex: "#2EA8E5", name: "Blue",           label: "Framework, Theories, Concepts, Variables, Terms",           mark: "hl-blue" },
    { num: "6", id: "violet",  emoji: "●", hex: "#9956BE", name: "Deep Violet",    label: "Purpose, Methods, Procedures, Research Questions, Hypotheses", mark: "hl-violet" },
    { num: "7", id: "magenta", emoji: "●", hex: "#E56EEE", name: "Bright Magenta", label: "Knowledge Gaps, Further Research",                          mark: "hl-magenta" },
    { num: "8", id: "gray",    emoji: "●", hex: "#7E8386", name: "Slate Gray",     label: "Manavelins, Literature Abstracts, Archival Context",        mark: "hl-gray" },
    { num: "9", id: "white",   emoji: "●", hex: "#FFFFFF", name: "Pure White",     label: "Crisp White Standout Emphasis",                             mark: "hl-white" },
  ];

  function validHex(v, fallback) {
    let s = String(v || "").trim();
    if (/^[0-9a-f]{6}$/i.test(s)) s = "#" + s;
    return HEX_RE.test(s) ? s.toUpperCase() : (fallback !== undefined ? fallback : "");
  }

  function hexToRgb(hex) {
    const h = validHex(hex, "#888888").slice(1);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function isNearWhiteHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.88;
  }

  function formatSlotDotHTML(hex, { includeClass = true } = {}) {
    const norm = validHex(hex, "#888888");
    if (includeClass && isNearWhiteHex(norm)) {
      return `<span class="tnt-dot-glyph" style="color: ${norm};">●</span>`;
    }
    return `<span style="color: ${norm};">●</span>`;
  }

  function nearestEmoji(hex) {
    const norm = validHex(hex, "");
    return norm ? "●" : "●";
  }

  function normalizeSlotEmoji(rawEmoji) {
    const s = String(rawEmoji || "").trim();
    // Auto-upgrade legacy color circle emojis & historical Slot-7 flower to crisp ●
    if (!s || /^[\u{1F338}\u{1F7E0}-\u{1F7EB}\u{1FA76}\u26AA\u26AB\u25CF\u25CB\u25AA\u25AB\uFE0F]+$/u.test(s)) {
      return "●";
    }
    return s;
  }

  function resolveTaxonomy({ external = null, own = null, enabled = null } = {}) {
    const hasExternal = Array.isArray(external);
    const source = hasExternal ? "taxonomy-notetaker" : "built-in";
    const rawList = hasExternal ? external : (Array.isArray(own) ? own : DEFAULT_SLOTS);
    const enabledSet = Array.isArray(enabled) ? new Set(enabled.map((x) => String(x))) : null;

    const slots = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== "object") continue;
      const num = String(item.num != null ? item.num : i + 1).trim();
      if (num === "soft" || !/^[1-9]$/.test(num)) continue;
      const hex = validHex(item.hex, "");
      if (!hex) continue;
      const name = String(item.name || "").trim();
      const label = String(item.label || "").trim();
      if (!name && !label) continue;
      const emoji = item.emoji && String(item.emoji).trim()
        ? normalizeSlotEmoji(item.emoji)
        : nearestEmoji(hex);
      const defSlot = DEFAULT_SLOTS.find((d) => d.num === num);
      const mark =
        item.mark && String(item.mark).trim()
          ? String(item.mark).trim()
          : defSlot && defSlot.mark
          ? defSlot.mark
          : `hl-slot-${num}`;
      slots.push({
        num,
        hex,
        name,
        label,
        emoji,
        mark,
        enabled: enabledSet ? enabledSet.has(num) : true,
      });
    }
    return { source, slots };
  }

  function comparePalettes(activeSlots, noteTakerSlots, { paletteSource = "auto" } = {}) {
    const hasNoteTaker = Array.isArray(noteTakerSlots) && noteTakerSlots.length > 0;
    if (!hasNoteTaker) {
      return {
        hasNoteTaker: false,
        inSync: true,
        diffCount: 0,
        diffs: [],
        status: "standalone",
        badgeText: "🎨 Built-in / Standalone Palette",
      };
    }
    if (paletteSource === "auto") {
      return {
        hasNoteTaker: true,
        inSync: true,
        diffCount: 0,
        diffs: [],
        status: "inherited",
        badgeText: "🔗 Inherited from Note-Taker",
      };
    }
    const ntMap = new Map();
    for (const s of noteTakerSlots) {
      if (s && /^[1-9]$/.test(String(s.num))) {
        ntMap.set(String(s.num), {
          hex: validHex(s.hex, ""),
          name: String(s.name || "").trim(),
          label: String(s.label || "").trim(),
        });
      }
    }
    const actMap = new Map();
    for (const s of Array.isArray(activeSlots) ? activeSlots : []) {
      if (s && /^[1-9]$/.test(String(s.num))) {
        actMap.set(String(s.num), {
          hex: validHex(s.hex, ""),
          name: String(s.name || "").trim(),
          label: String(s.label || "").trim(),
        });
      }
    }
    const diffs = [];
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      const a = actMap.get(k);
      const b = ntMap.get(k);
      if (!a && !b) continue;
      if (
        !a ||
        !b ||
        a.hex !== b.hex ||
        a.name !== b.name ||
        a.label !== b.label
      ) {
        diffs.push({
          num: k,
          localHex: a ? a.hex : "",
          ntHex: b ? b.hex : "",
          localName: a ? a.name : "",
          ntName: b ? b.name : "",
          localLabel: a ? a.label : "",
          ntLabel: b ? b.label : "",
        });
      }
    }
    if (!diffs.length) {
      return {
        hasNoteTaker: true,
        inSync: true,
        diffCount: 0,
        diffs: [],
        status: "synced",
        badgeText: "🔗 Custom Override Matches Note-Taker",
      };
    }
    return {
      hasNoteTaker: true,
      inSync: false,
      diffCount: diffs.length,
      diffs,
      status: "drifted",
      badgeText: `⚠️ Custom Override Differs on ${diffs.length} Slot${diffs.length === 1 ? "" : "s"}`,
    };
  }

  function parsePaletteJSON(obj) {
    if (!obj || typeof obj !== "object") throw new Error("Expected a JSON object");
    const src = obj.slots && typeof obj.slots === "object" ? obj.slots : obj;
    const out = {};
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      const inc = Array.isArray(src)
        ? src.find((x) => x && String(x.num) === k)
        : src[k];
      if (!inc || typeof inc !== "object") continue;
      const hex = validHex(inc.hex, "");
      if (!hex) continue;
      const name = typeof inc.name === "string" ? inc.name.trim() : "";
      const label = typeof inc.label === "string" ? inc.label.trim() : "";
      out[k] = { hex, name, label };
    }
    if (Object.keys(out).length === 0) {
      throw new Error("No valid numbered slots (1..9) found in Palette JSON");
    }
    return out;
  }

  function parseLensLines(raw) {
    let entries = [];
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item) continue;
        if (typeof item === "object") {
          const name = String(item.name || item.lens || "").trim();
          const description = String(item.description || item.desc || "").trim();
          if (name) entries.push({ name, description });
        } else {
          const s = String(item).trim();
          if (!s) continue;
          const sep = /^([^:\n—–]{1,60}?)\s*(?::|—|–)\s+(.+)$/.exec(s);
          if (sep && !/^https?$/i.test(sep[1].trim())) {
            entries.push({ name: sep[1].trim(), description: sep[2].trim() });
          } else {
            entries.push({ name: s, description: "" });
          }
        }
      }
    } else if (typeof raw === "string") {
      const str = raw.replace(/\r\n?/g, "\n").trim();
      if (!str) return [];
      const useLines = str.includes("\n") || /[^:\n]{1,60}:\s+\S/.test(str);
      const parts = useLines ? str.split("\n") : str.split(",");
      for (const part of parts) {
        const s = part.replace(/^[\s•\-\*▸★]+/, "").trim();
        if (!s) continue;
        const sep = /^([^:\n—–]{1,60}?)\s*(?::|—|–)\s+(.+)$/.exec(s);
        if (sep && !/^https?$/i.test(sep[1].trim())) {
          entries.push({ name: sep[1].trim(), description: sep[2].trim() });
        } else {
          entries.push({ name: s, description: "" });
        }
      }
    }
    const seen = new Set();
    return entries.filter((e) => {
      const k = e.name.toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function formatLensLines(lensEntries) {
    const list = parseLensLines(lensEntries);
    return list
      .map((l) => (l.description ? `${l.name}: ${l.description}` : l.name))
      .join("\n");
  }

  function normalizeProfileSources(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    const seen = new Set();
    for (const src of list) {
      if (!src || typeof src !== "object") continue;
      const kind = String(src.kind || (src.path ? "obsidian-note" : "zotero-item")).trim();
      const key = String(src.key || "").trim();
      const path = String(src.path || "").trim();
      const title = String(src.title || path || key || "").trim();
      const excerpt = String(src.excerpt || "").trim().slice(0, 4000);
      if (!title && !key && !path) continue;
      const dedupeKey = `${kind}:${(key || path || title).toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      out.push({ kind, key, path, title, excerpt });
    }
    return out;
  }

  function normalizeResearchProfiles(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p || typeof p !== "object") continue;
      const id = String(p.id || `profile_${i + 1}`).trim() || `profile_${i + 1}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const name = String(p.name || "").trim() || `Project ${out.length + 1}`;
      const archived = Boolean(p.archived);
      const enabled = archived ? false : p.enabled !== false;
      const color = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
      const objective = String(p.objective || "").trim();
      const contextBrief = String(p.contextBrief || "").trim();
      const sources = normalizeProfileSources(p.sources);
      const lensEntries = parseLensLines(
        Array.isArray(p.lensEntries) && p.lensEntries.length ? p.lensEntries : p.lenses
      );
      const lenses = lensEntries.map((l) => l.name);
      out.push({ id, name, enabled, archived, color, objective, contextBrief, sources, lensEntries, lenses });
    }
    return out;
  }

  function buildFrameworkPrimerPrompt(profile, sourceBlocks = []) {
    const pName = String((profile && profile.name) || "Research Objective").trim();
    const pObj = String((profile && profile.objective) || "").trim();
    const existingLenses = parseLensLines(profile && (profile.lensEntries || profile.lenses));
    const chunks = [];
    for (const src of Array.isArray(sourceBlocks) ? sourceBlocks : []) {
      if (!src) continue;
      const title = String(src.title || src.path || src.key || "Reference Source").trim();
      const text = String(src.text || src.excerpt || "").trim().slice(0, 8000);
      if (!text) continue;
      chunks.push(`### Source: ${title}\n${text}`);
    }
    const system = [
      "You are a scholarly research assistant distilling reference material into a compact, high-precision theoretical framework brief.",
      "Rely ONLY on the supplied reference sources, notes, and user objective below. Do NOT invent citations or claims.",
      "Produce strictly valid JSON containing:",
      "1. `contextBrief`: A dense, clear 180-350 word scholarly summary defining the core framework, its constructs/dimensions, operational criteria, and any working or novel constructs described in the sources, so an analyst can apply this framework accurately when evaluating future papers.",
      "2. `suggestedLenses`: An array of 2 to 6 structured analytical lenses (`{ name, description }`) extracted from the framework and user objective (each `description` 12-35 words defining what mechanisms, evidence, or tensions to look for in target articles).",
    ].join("\n");

    const userParts = [`Research Profile: ${pName}`];
    if (pObj) userParts.push(`User Objective / Goal: ${pObj}`);
    if (existingLenses.length) {
      userParts.push(`Existing Lenses:\n${formatLensLines(existingLenses)}`);
    }
    userParts.push("", "Attached Reference Sources & Notes:", chunks.join("\n\n") || "(No source text provided — summarize strictly from the user objective and lenses above.)");

    const schema = {
      type: "OBJECT",
      properties: {
        contextBrief: { type: "STRING" },
        suggestedLenses: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              description: { type: "STRING" },
            },
            required: ["name", "description"],
          },
        },
      },
      required: ["contextBrief", "suggestedLenses"],
    };

    const jsonExample =
      'Respond ONLY with a single valid JSON object: {"contextBrief":"...","suggestedLenses":[{"name":"Dimension","description":"What to examine in target articles"}]}.';

    return { system, user: userParts.join("\n"), schema, jsonExample };
  }

  function parseFrameworkPrimerResponse(rawText) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) {
      throw new Error("No JSON object found in framework primer response");
    }
    const obj = JSON.parse(s.slice(first, last + 1));
    const contextBrief = String(obj.contextBrief || "").replace(/\r\n?/g, "\n").trim().slice(0, 3000);
    const suggestedLenses = parseLensLines(Array.isArray(obj.suggestedLenses) ? obj.suggestedLenses : []);
    return { contextBrief, suggestedLenses };
  }

  function buildPaletteJSON(slots, { researchProfiles = null } = {}) {
    const map = {};
    const list = Array.isArray(slots) ? slots : DEFAULT_SLOTS;
    for (const s of list) {
      if (!s || !/^[1-9]$/.test(String(s.num))) continue;
      const hex = validHex(s.hex, "");
      if (!hex) continue;
      map[String(s.num)] = {
        hex,
        name: String(s.name || "").trim(),
        label: String(s.label || "").trim(),
      };
    }
    const payload = { version: 1, slots: map };
    const normProfs = normalizeResearchProfiles(researchProfiles);
    if (normProfs.length) {
      payload.objectives = normProfs;
    }
    return payload;
  }

  function buildObjectivesJSON(researchProfiles) {
    return {
      version: 1,
      objectives: normalizeResearchProfiles(researchProfiles),
    };
  }

  function parseObjectivesJSON(obj) {
    if (!obj || typeof obj !== "object") throw new Error("Expected a JSON object");
    const raw = Array.isArray(obj) ? obj : Array.isArray(obj.objectives) ? obj.objectives : Array.isArray(obj.researchProfiles) ? obj.researchProfiles : null;
    if (!raw) throw new Error("No objectives array found in JSON");
    return normalizeResearchProfiles(raw);
  }

  // ── PDF Text Extraction Normalization ─────────────────────────────────────

  function itemsFromTextContent(textContent) {
    const rawItems = Array.isArray(textContent)
      ? textContent
      : (textContent && Array.isArray(textContent.items) ? textContent.items : []);
    const out = [];
    let prevRight = null;
    let prevF = null;
    let prevH = null;
    let prevStr = "";
    let prevHasEOL = false;

    for (let idx = 0; idx < rawItems.length; idx++) {
      const item = rawItems[idx];
      if (!item) continue;
      const str = typeof item.str === "string" ? item.str : "";
      const hasEOL = !!item.hasEOL;

      if (!str) {
        if (hasEOL && out.length > 0) {
          out[out.length - 1].sep = "\n";
          prevHasEOL = true;
        }
        continue;
      }

      const t = Array.isArray(item.transform) && item.transform.length >= 6
        ? item.transform
        : [1, 0, 0, 1, 0, 0];
      const e = Number(t[4]) || 0;
      const f = Number(t[5]) || 0;
      const h = (Number(item.height) || Math.hypot(Number(t[2]) || 0, Number(t[3]) || 0) || Math.hypot(Number(t[0]) || 0, Number(t[1]) || 0) || 10);
      const width = Number(item.width) || 0;

      if (out.length > 0) {
        const last = out[out.length - 1];
        const maxH = Math.max(h, prevH || h);
        const gap = prevRight !== null ? (e - prevRight) : 0;
        if (prevHasEOL || (prevF !== null && Math.abs(f - prevF) > 0.5 * maxH)) {
          last.sep = "\n";
        } else if (prevRight !== null && gap > 1.5 * maxH) {
          last.sep = "\n";
        } else if (prevRight !== null && gap > 0.15 * maxH) {
          if (!/\s$/.test(prevStr) && !/^\s/.test(str)) {
            last.sep = " ";
          }
        }
      }

      const chars = Array.from(str);
      const len = chars.length || 1;
      for (let k = 0; k < chars.length; k++) {
        const x0 = e + width * (k / len);
        const x1 = e + width * ((k + 1) / len);
        out.push({
          str: chars[k],
          rect: [x0, f - 0.2 * h, x1, f + 0.8 * h],
          sep: "",
        });
      }

      if (hasEOL && out.length > 0) {
        out[out.length - 1].sep = "\n";
      }

      if (str.trim().length > 0) {
        prevRight = e + width;
        prevF = f;
        prevH = h;
        prevStr = str;
      }
      prevHasEOL = hasEOL;
    }
    return out;
  }

  function itemsFromZoteroPageData(pageData) {
    const chars = pageData && Array.isArray(pageData.chars) ? pageData.chars : [];
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (!ch) continue;
      const raw = ch.u != null ? String(ch.u) : (ch.c != null ? String(ch.c) : "");
      const sep = (ch.lineBreakAfter || ch.paragraphBreakAfter)
        ? "\n"
        : ((ch.spaceAfter || ch.wordBreakAfter) ? " " : "");
      if (!raw) {
        if (sep && out.length > 0 && out[out.length - 1].sep !== "\n") {
          out[out.length - 1].sep = sep;
        }
        continue;
      }
      const r = Array.isArray(ch.rect) && ch.rect.length >= 4
        ? [Number(ch.rect[0]) || 0, Number(ch.rect[1]) || 0, Number(ch.rect[2]) || 0, Number(ch.rect[3]) || 0]
        : [0, 0, 0, 0];
      if (out.length > 0 && raw.trim().length > 0) {
        const prev = out[out.length - 1];
        const h = Math.max(r[3] - r[1], prev.rect[3] - prev.rect[1]) || 10;
        if (prev.sep !== "\n" && Math.abs(r[1] - prev.rect[1]) <= 0.5 * h && (r[0] - prev.rect[2]) > 1.5 * h) {
          prev.sep = "\n";
        }
      }
      const item = { str: raw, rect: r, sep };
      if (typeof ch.offset === "number") item.offset = ch.offset;
      out.push(item);
    }
    return out;
  }

  // ── Verbatim Key Space & Matching ─────────────────────────────────────────

  const DASH_RE = /[\u00AD\-\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g;
  const SQUOTE_RE = /[\u2018\u2019\u201A\u201B]/g;
  const DQUOTE_RE = /[\u201C\u201D\u201E\u201F]/g;

  function normalizeKey(str) {
    return String(str || "")
      .normalize("NFKC")
      .replace(SQUOTE_RE, "'")
      .replace(DQUOTE_RE, '"')
      .replace(DASH_RE, "")
      .replace(/\s+/g, "");
  }

  function buildPageIndex(items, order = null) {
    const parts = [];
    const keyMap = [];
    const seqMap = [];
    const seq = Array.isArray(order) ? order : items.map((_, i) => i);
    for (let s = 0; s < seq.length; s++) {
      const idx = seq[s];
      const it = items[idx];
      if (!it || !it.str) continue;
      const k = normalizeKey(it.str);
      if (!k) continue;
      parts.push(k);
      for (let c = 0; c < k.length; c++) {
        keyMap.push(idx);
        seqMap.push(s);
      }
    }
    return { key: parts.join(""), keyMap, seqMap, seq };
  }

  function groupIntoLines(items) {
    const lines = [];
    let cur = [];
    for (let i = 0; i < items.length; i++) {
      cur.push(i);
      if (items[i].sep === "\n" || i === items.length - 1) {
        let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
        for (const idx of cur) {
          const r = items[idx].rect;
          if (!r || r.length < 4) continue;
          if (r[0] < x1) x1 = r[0];
          if (r[1] < y1) y1 = r[1];
          if (r[2] > x2) x2 = r[2];
          if (r[3] > y2) y2 = r[3];
        }
        if (x1 === Infinity) {
          x1 = y1 = x2 = y2 = 0;
        }
        lines.push({ idxs: cur, x1, y1, x2, y2 });
        cur = [];
      }
    }
    return lines;
  }

  function linePlainText(items, idxs) {
    let out = "";
    for (let i = 0; i < idxs.length; i++) {
      const it = items[idxs[i]];
      if (!it) continue;
      out += it.str || "";
      if (i < idxs.length - 1 && it.sep) out += it.sep === "\n" ? " " : it.sep;
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function isRunningHeaderOrFooterLine(ln, items, page, viewBottom, viewTop, totalLines) {
    if (totalLines < 5) return false;
    const viewH = Math.max(100, viewTop - viewBottom);
    const inTopBand = ln.y1 >= viewTop - 0.075 * viewH;
    const inBottomBand = ln.y2 <= viewBottom + 0.065 * viewH;
    if (!inTopBand && !inBottomBand) return false;
    const txt = linePlainText(items, ln.idxs);
    if (!txt) return true;
    const lbl = String((page && page.label) || "").trim();
    if (/^\d{1,4}$/.test(txt) || (lbl && txt === lbl) || /^[ivxlcdm]{1,6}$/i.test(txt)) {
      return true;
    }
    if (txt.length <= 72 && !/[.?!]$/.test(txt)) {
      return true;
    }
    if (txt.length <= 55 && /\bet\s+al\./i.test(txt)) {
      return true;
    }
    return false;
  }

  function splitColumnLines(page) {
    const items = page && Array.isArray(page.items) ? page.items : [];
    const lines = groupIntoLines(items);
    if (!lines.length) {
      return { left: [], right: [], fullAbove: [], fullBelow: [], headersFooters: [], hasColumns: false };
    }

    const hasView = Array.isArray(page.view) && page.view.length >= 4 && page.view[2] > page.view[0];
    const viewBottom = hasView ? Number(page.view[1]) : Math.min(...lines.map((l) => l.y1));
    const viewTop = hasView ? Number(page.view[3]) : Math.max(...lines.map((l) => l.y2));

    let mid;
    if (hasView) {
      mid = (page.view[0] + page.view[2]) / 2;
    } else {
      const minX = Math.min(...lines.map((l) => l.x1));
      const maxX = Math.max(...lines.map((l) => l.x2));
      mid = (minX + maxX) / 2;
    }

    const headersFooters = [];
    const bodyLines = [];
    for (const ln of lines) {
      if (isRunningHeaderOrFooterLine(ln, items, page, viewBottom, viewTop, lines.length)) {
        headersFooters.push(ln);
      } else {
        bodyLines.push(ln);
      }
    }

    const left = [];
    const right = [];
    const full = [];
    for (const ln of bodyLines) {
      if (ln.x2 <= mid + 5) left.push(ln);
      else if (ln.x1 >= mid - 5) right.push(ln);
      else full.push(ln);
    }

    const colLines = [...left, ...right];
    const colTopY = colLines.length ? Math.max(...colLines.map((l) => l.y2)) : Infinity;
    const fullAbove = [];
    const fullBelow = [];
    for (const ln of full) {
      const cy = (ln.y1 + ln.y2) / 2;
      if (colLines.length && cy >= colTopY - 2) fullAbove.push(ln);
      else if (!colLines.length) fullAbove.push(ln);
      else fullBelow.push(ln);
    }

    const byTopDesc = (a, b) => (b.y2 - a.y2) || (a.x1 - b.x1);
    fullAbove.sort(byTopDesc);
    left.sort(byTopDesc);
    right.sort(byTopDesc);
    fullBelow.sort(byTopDesc);
    headersFooters.sort(byTopDesc);

    const leftRange = left.length ? [Math.min(...left.map((l) => l.y1)), Math.max(...left.map((l) => l.y2))] : null;
    const rightRange = right.length ? [Math.min(...right.map((l) => l.y1)), Math.max(...right.map((l) => l.y2))] : null;
    const verticalOverlap = leftRange && rightRange && Math.min(leftRange[1], rightRange[1]) > Math.max(leftRange[0], rightRange[0]);
    const hasColumns = left.length >= 2 && right.length >= 2 && !!verticalOverlap;

    return { left, right, fullAbove, fullBelow, headersFooters, hasColumns };
  }

  function columnOrder(page) {
    const { left, right, fullAbove, fullBelow, headersFooters } = splitColumnLines(page);
    const out = [];
    for (const grp of [fullAbove, left, right, fullBelow, headersFooters]) {
      for (const ln of grp) {
        for (const idx of ln.idxs) out.push(idx);
      }
    }
    return out;
  }

  function sliceSeqIdxs(indexObj, start, end) {
    const firstSeq = indexObj.seqMap[start];
    const lastSeq = indexObj.seqMap[end - 1];
    return indexObj.seq.slice(firstSeq, lastSeq + 1);
  }

  function matchQuote(page, quote) {
    const qKey = normalizeKey(quote);
    if (qKey.length < MIN_KEY_LEN) return null;
    const items = page && Array.isArray(page.items) ? page.items : [];
    if (!items.length) return null;

    const nativeIdx = page._nativeIdx || (page._nativeIdx = buildPageIndex(items));
    const pos = nativeIdx.key.indexOf(qKey);
    if (pos !== -1) {
      const end = pos + qKey.length;
      return {
        start: pos,
        end,
        itemIdxs: sliceSeqIdxs(nativeIdx, pos, end),
        order: "native",
      };
    }

    const colIdx = page._colIdx || (page._colIdx = buildPageIndex(items, columnOrder(page)));
    const cpos = colIdx.key.indexOf(qKey);
    if (cpos !== -1) {
      const end = cpos + qKey.length;
      return {
        start: cpos,
        end,
        itemIdxs: sliceSeqIdxs(colIdx, cpos, end),
        order: "columns",
      };
    }

    return null;
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function rectsForItems(items, idxs) {
    if (!Array.isArray(idxs) || !idxs.length) return [];
    const merged = [];
    for (const idx of idxs) {
      const it = items[idx];
      if (!it || !Array.isArray(it.rect) || it.rect.length < 4) continue;
      const r = it.rect;
      if (!(r[2] > r[0]) && !(r[3] > r[1])) continue;
      if (r[2] - r[0] <= 0 && /^\s*$/.test(it.str || "")) continue;

      if (!merged.length) {
        merged.push([r[0], r[1], r[2], r[3]]);
        continue;
      }
      const prev = merged[merged.length - 1];
      const overlapY = Math.min(prev[3], r[3]) - Math.max(prev[1], r[1]);
      const minH = Math.min(prev[3] - prev[1], r[3] - r[1]);
      if ((minH > 0 && overlapY > 0.5 * minH) || (minH === 0 && Math.abs(prev[1] - r[1]) < 0.5)) {
        prev[0] = Math.min(prev[0], r[0]);
        prev[1] = Math.min(prev[1], r[1]);
        prev[2] = Math.max(prev[2], r[2]);
        prev[3] = Math.max(prev[3], r[3]);
      } else {
        merged.push([r[0], r[1], r[2], r[3]]);
      }
    }
    merged.sort((a, b) => (b[3] - a[3]) || (a[0] - b[0]));
    return merged.map((r) => [round3(r[0]), round3(r[1]), round3(r[2]), round3(r[3])]);
  }

  function textForItems(items, idxs) {
    if (!Array.isArray(idxs) || !idxs.length) return "";
    let raw = "";
    for (let i = 0; i < idxs.length; i++) {
      const it = items[idxs[i]];
      if (!it) continue;
      raw += it.str || "";
      if (i < idxs.length - 1 && it.sep) {
        raw += it.sep;
      }
    }
    return raw
      .replace(/([A-Za-z\u00C0-\u024F])[\-\u00AD]\n([a-z\u00DF-\u00F6\u00F8-\u00FF])/g, "$1$2")
      .replace(/\u00AD\n/g, "")
      .replace(/\s+/g, " ")
      .replace(/\s+([,.;:?!)}\]])(?=\s|$|[,.;:?!)}\]])/g, "$1")
      .replace(/([(\[{])\s+/g, "$1")
      .trim();
  }

  function sortIndexFor(pageIndex, offset, rects, view) {
    const p = String(Math.max(0, Math.floor(Number(pageIndex) || 0))).padStart(5, "0");
    const o = String(Math.max(0, Math.floor(Number(offset) || 0))).padStart(6, "0");
    const maxY = Array.isArray(rects) && rects.length
      ? Math.max(...rects.map((r) => r[3]))
      : 0;
    const viewTop = Array.isArray(view) && view.length >= 4 ? Number(view[3]) : 792;
    const top = Math.max(0, Math.floor(viewTop - maxY));
    const t = String(top).padStart(5, "0");
    return `${p}|${o}|${t}`;
  }

  function pageDisplayText(page) {
    const items = page && Array.isArray(page.items) ? page.items : [];
    if (!items.length) return "";
    const split = splitColumnLines(page);
    if (split.hasColumns || split.headersFooters.length) {
      const order = [];
      for (const grp of [split.fullAbove, split.left, split.right, split.fullBelow]) {
        for (const ln of grp) {
          for (const idx of ln.idxs) order.push(idx);
        }
      }
      if (order.length) return textForItems(items, order);
    }
    return textForItems(items, items.map((_, i) => i));
  }

  const BOILERPLATE_PATTERNS = [
    /This\s+document\s+is\s+copyrighted\s+by\s+the\s+American\s+Psychological\s+Association\s+or\s+one\s+of\s+its\s+allied\s+publishers\.?/gi,
    /This\s+article\s+is\s+intended\s+solely\s+for\s+the\s+personal\s+use\s+of\s+the\s+individual\s+user\s+and\s+is\s+not\s+to\s+be\s+disseminated\s+broadly\.?/gi,
    /Reproduced\s+with\s+permission\s+of\s+copyright\s+owner\.\s*Further\s+reproduction\s+prohibited\s+without\s+permission\.?/gi,
    /Copyright\s+of\s+[^.]{3,140}\s+is\s+the\s+property\s+of\s+[^.]{3,280}\.(?:\s*However,\s*users\s+may\s+print[^.]*\.)?(?:\s*This\s+article\s+may\s+be\s+used[^.]*\.)?/gi,
    /No\s+potential\s+confl?i?ct\s+of\s+interest\s+was\s+reported\s+by\s+the\s+author(?:\s*\(s\)|s)?\.?/gi,
    /Conflicts?\s+of\s+Interest:\s*The\s+authors?\s+declares?\s+no\s+confl?i?ct\s+of\s+interest\.?/gi,
    /Funding:\s*This\s+research\s+received\s+no\s+external\s+funding\.?/gi,
    /Institutional\s+Review\s+Board\s+Statement:\s*Not\s+applicable\.?/gi,
    /Informed\s+Consent\s+Statement:\s*Not\s+applicable\.?/gi,
    /Data\s+Availability\s+Statement:\s*(?:Not\s+applicable|No\s+new\s+data\s+were\s+created)[^.]*\.?/gi,
    /Publisher['’]s\s+Note:\s*MDPI\s+stays\s+neutral[^.]*\.?/gi,
    /See\s+discussions,\s*stats,\s*and\s+author\s+profiles\s+for\s+this\s+publication\s+at:\s*\S+/gi,
    /All\s+content\s+following\s+this\s+page\s+was\s+uploaded\s+by\s+[^.\n]{2,120}\.?/gi,
    /https?\s*:\s*\/\s*\/\s*(?:www\.\s*)?researchgate\.\s*net\s*\/\s*publication\b[^\n]*/gi,
    /(?:All\s+rights\s+reserved\.\s*No\s+part\s+of\s+this\s+(?:article|publication|document)|may\s+not\s+be\s+reproduced\s+or\s+transmitted\s+in\s+any\s+form)[^.]*\.?/gi,
    /(?:legal\s+restrictions\s+on\s+the\s+use\s+of\s+(?:the\s+)?(?:research\s+)?data|for\s+personal\s+use\s+only;\s*commercial\s+use\s+is\s+prohibited)[^.]*\.?/gi,
  ];

  function sanitizePromptPageText(text) {
    let s = String(text || "");
    if (!s) return "";
    for (const re of BOILERPLATE_PATTERNS) {
      s = s.replace(re, " ");
    }
    return s.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }

  function findReferencesHeadingOffset(text) {
    const s = String(text || "");
    if (!s) return -1;
    // Match Title-Case or ALL-CAPS bibliography headings either on their own line or directly preceding citation entries
    const lineRe = /(?:^|\n)[ \t]*(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)[ \t]*(?:\n|$)/g;
    let m = lineRe.exec(s);
    if (m) return m.index;

    const inlineRe = /(?:^|[\n.!?]\s+|\d+\s+|[a-z0-9*)]\s+)(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)\s+(?=[A-Z][a-zA-Z'\u2019-]+,\s*(?:[A-Z]\.|[A-Z][a-z]{2,})|\[?\d+\]?\s+[A-Z])/g;
    m = inlineRe.exec(s);
    if (m) {
      const headPos = m[0].search(/(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)/);
      return m.index + Math.max(0, headPos);
    }
    return -1;
  }

  function hasReferencesHeadingInText(text) {
    return findReferencesHeadingOffset(text) >= 0;
  }

  function trimReferencesTail(text, { pageIndex = 0, totalPages = 1 } = {}) {
    const s = String(text || "");
    if (!s || totalPages < 3) return { text: s, trimmed: false };
    if (pageIndex < Math.floor(totalPages * 0.4)) return { text: s, trimmed: false };
    const off = findReferencesHeadingOffset(s);
    if (off < 0) return { text: s, trimmed: false };
    // Verify text after heading actually looks bibliographic (protects against prose mentioning "References")
    const tail = s.slice(off);
    const tailYearParen = (tail.match(/\(\s*(?:18|19|20)\d{2}[a-z]?\s*\)/g) || []).length;
    const tailAuthorYear = (tail.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*(?:[A-Z][a-zA-Z'\u2019-]+(?:\s+[A-Z]\.?)?|[A-Z]\.(?:\s*[A-Z]\.)?)\.?\s*(?:18|19|20)\d{2}[a-z]?\b/g) || []).length;
    const tailAuthorComma = (tail.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*[A-Z][a-zA-Z'\u2019.-]+/g) || []).length;
    const tailDoiUrl = (tail.match(/(?:https?:\/\/|doi\.org|doi:\s*10\.|\[CrossRef\]|Available\s+online:)/gi) || []).length;
    const tailAuthorInit = (tail.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*[A-Z]\./g) || []).length;
    if (tailYearParen >= 2 || tailAuthorYear >= 2 || tailAuthorInit >= 2 || tailDoiUrl >= 1 || tailAuthorComma >= 3 || tail.length < 300) {
      return { text: s.slice(0, off).trim(), trimmed: true };
    }
    return { text: s, trimmed: false };
  }

  function isBibliographyPageText(text, { pageIndex = 0, totalPages = 1, seenReferences = false } = {}) {
    const s = String(text || "").trim();
    if (!s || totalPages < 3) return false;
    if (pageIndex < Math.floor(totalPages * 0.4)) return false;

    const head = s.slice(0, 180);
    const startsWithRefs = /(?:^|\n|\s)(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)\b/.test(head);
    const yearCiteCount = (s.match(/\(\s*(?:18|19|20)\d{2}[a-z]?\s*\)/g) || []).length;
    const doiOrUrlCount = (s.match(/(?:https?:\/\/|doi\.org|doi:\s*10\.|10\.\d{4,9}\/|\[CrossRef\]|Available\s+online:)/gi) || []).length;
    const authorInitCount = (s.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*[A-Z]\./g) || []).length;
    // Chicago / MDPI / Taylor & Francis / AER style: "Last, First. 2020." or "Last, First M. 1986." or "Last, A. N. 2019."
    const authorYearEntryCount = (
      s.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*(?:[A-Z][a-zA-Z'\u2019-]+(?:\s+[A-Z]\.?)?|[A-Z]\.(?:\s*[A-Z]\.)?)\.?\s*(?:18|19|20)\d{2}[a-z]?\b/g) || []
    ).length;
    // Strong bibliography-only markers (never bare https:// alone, which appears in law-review footnotes)
    const bibOnlyMarkerCount = (
      s.match(/(?:\[CrossRef\]|Available\s+online:|Accessed\s+on\s+\d|doi:\s*10\.|(?:Spring|Summer|Autumn|Fall|Winter)\s+(?:18|19|20)\d{2},\s*\d+\(\d+\))/gi) || []
    ).length;

    const hasAppendixProse = /\b(?:appendix(?:\s+[a-z0-9])?|supplementary\s+material)\b/i.test(head);

    if (
      startsWithRefs &&
      (yearCiteCount >= 4 || authorInitCount >= 4 || authorYearEntryCount >= 3 || doiOrUrlCount >= 2 || bibOnlyMarkerCount >= 2)
    ) {
      return true;
    }
    if (
      seenReferences &&
      !hasAppendixProse &&
      (yearCiteCount >= 5 ||
        authorInitCount >= 5 ||
        authorYearEntryCount >= 2 ||
        (yearCiteCount >= 3 && doiOrUrlCount >= 2) ||
        (bibOnlyMarkerCount >= 2 && (authorYearEntryCount >= 1 || authorInitCount >= 1 || doiOrUrlCount >= 2)) ||
        (s.length < 1400 && (authorYearEntryCount >= 1 || authorInitCount >= 2) && (doiOrUrlCount >= 1 || /\b(?:18|19|20)\d{2}\b/.test(s))))
    ) {
      return true;
    }
    // Back-half pure bibliography pages even if heading lacked standard formatting (strictly requires structured Author, First. YYYY. entries so law-review footnotes never false-positive)
    if (
      !hasAppendixProse &&
      pageIndex >= Math.floor(totalPages * 0.55) &&
      (authorYearEntryCount >= 5 || (authorYearEntryCount >= 3 && bibOnlyMarkerCount >= 3))
    ) {
      return true;
    }
    return false;
  }

  function isNoiseHighlight(text) {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s) return "too-short";

    // Reject ultra-short proper-noun / heading fragments (< 6 words)
    const words = s.split(/\s+/).filter((w) => /[A-Za-z0-9\u00C0-\u024F]/.test(w));
    if (words.length < 6) return "too-short";

    // Reject publisher copyright watermarks, COI, funding, and ethics boilerplate
    for (const re of BOILERPLATE_PATTERNS) {
      re.lastIndex = 0;
      if (re.test(s)) return "boilerplate";
    }
    if (/^\s*Copyright\s*(?:©|\(c\))?\s*(?:19|20)\d{2}\b/i.test(s)) return "boilerplate";

    // Reject pure bibliography entries (MDPI / Chicago / APA / CrossRef / URL-only reference rows)
    const hasBibMarker = /\[CrossRef\]|Available\s+online:\s*https?\s*:|doi:\s*10\.\d{4,9}\//i.test(s);
    const startsLikeBibEntry =
      /^(?:[A-Z][a-zA-Z]+\s+\d{4},\s*\d+,\s*\d+\s+\d+\s+of\s+\d+\s+)?[A-Z][a-zA-Z'\u2019-]+,\s+(?:[A-Z][a-zA-Z'\u2019-]+(?:\s+[A-Z]\.?)?|[A-Z]\.(?:\s*[A-Z]\.)?)\.?\s*(?:\(?\s*(?:18|19|20)\d{2}[a-z]?\s*\)?)\./.test(s);
    if (startsLikeBibEntry || (hasBibMarker && /\b(?:18|19|20)\d{2}\b/.test(s))) {
      return "bibliography-entry";
    }

    // Reject pure numerical tables / factor-loading dumps (e.g., CFA loading rows)
    const numTokens = words.filter((w) => /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)[%.,;:)\]]*$/.test(w)).length;
    if (numTokens >= 8 && numTokens / words.length >= 0.45) {
      return "numeric-table";
    }

    return null;
  }

  function isLocalLLM(cfg) {
    if (!cfg || String(cfg.provider || "").toLowerCase() !== "openai") return false;
    return /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(String(cfg.baseURL || "").trim());
  }

  function hasExtractableText(pages, { minChars = 40 } = {}) {
    const list = Array.isArray(pages) ? pages : [];
    let totalChars = 0;
    let nonEmptyPages = 0;
    for (const p of list) {
      const txt = pageDisplayText(p).replace(/\s+/g, " ").trim();
      const nonSpace = txt.replace(/\s+/g, "").length;
      totalChars += txt.length;
      if (nonSpace >= 10) nonEmptyPages++;
    }
    const threshold = Math.max(1, Number(minChars) || 40);
    return {
      hasText: totalChars >= threshold,
      totalChars,
      nonEmptyPages,
      pageCount: list.length,
    };
  }

  function effectiveChunkOpts(cfg, opts = {}) {
    const ppc = Math.max(1, Number(opts.pagesPerChunk) || 4);
    const ov = Math.max(0, opts.overlapPages != null ? Number(opts.overlapPages) : Number(opts.overlap ?? 1));
    const maxC = Math.max(500, Number(opts.maxCharsPerChunk != null ? opts.maxCharsPerChunk : opts.maxChars) || 24000);
    const maxPerPage = Math.max(1, Number(opts.maxPerPage) || 3);
    const skipReferences = opts.skipReferences !== false;
    const isLocalOllama =
      cfg &&
      cfg.provider === "openai" &&
      /(?:localhost|127\.0\.0\.1|\[::1\]):11434\b/i.test(String(cfg.baseURL || ""));
    if (!isLocalOllama) {
      return { pagesPerChunk: ppc, overlapPages: ov, maxCharsPerChunk: maxC, maxPerPage, skipReferences };
    }
    const safePpc = Math.min(ppc, 3);
    const safeMaxC = Math.min(maxC, 10000);
    const safeOv = Math.min(ov, Math.max(0, safePpc - 1));
    return { pagesPerChunk: safePpc, overlapPages: safeOv, maxCharsPerChunk: safeMaxC, maxPerPage, skipReferences };
  }

  function chunkPages(pages, { pagesPerChunk = 4, overlap = 1, maxChars = 24000, skipReferences = true } = {}) {
    const list = Array.isArray(pages) ? pages : [];
    if (!list.length) return [];
    const ppc = Math.max(1, Math.floor(pagesPerChunk));
    const ov = Math.max(0, Math.min(ppc - 1, Math.floor(overlap)));
    const budget = Math.max(500, Math.floor(maxChars));

    let seenReferences = false;
    const prepared = [];
    for (let idx = 0; idx < list.length; idx++) {
      const p = list[idx];
      const rawDisplay = pageDisplayText(p);
      let display = sanitizePromptPageText(rawDisplay);
      if (skipReferences) {
        // First trim any mid-page References tail so concluding prose above References is preserved!
        const trimmed = trimReferencesTail(display, { pageIndex: idx, totalPages: list.length });
        if (trimmed.trimmed) {
          seenReferences = true;
          display = trimmed.text;
          if (display.length < 45) continue;
        } else if (isBibliographyPageText(display, { pageIndex: idx, totalPages: list.length, seenReferences })) {
          seenReferences = true;
          continue;
        }
      } else if (hasReferencesHeadingInText(display)) {
        seenReferences = true;
      }
      // Skip pure publisher-copyright pages that become near-empty after boilerplate stripping
      if (rawDisplay.length >= 80 && display.length < 60) {
        continue;
      }
      prepared.push({ page: p, display });
    }
    if (!prepared.length) {
      for (const p of list) prepared.push({ page: p, display: sanitizePromptPageText(pageDisplayText(p)) || pageDisplayText(p) });
    }

    const chunks = [];
    let i = 0;
    while (i < prepared.length) {
      let end = i;
      let chars = 0;
      const chunkItems = [];
      while (end < prepared.length && chunkItems.length < ppc) {
        const entry = prepared[end];
        const addLen = entry.display.length + 32;
        if (chunkItems.length > 0 && chars + addLen > budget) break;
        chunkItems.push(entry);
        chars += addLen;
        end++;
      }
      chunks.push({
        index: chunks.length,
        pages: chunkItems.map((e) => e.page),
        texts: chunkItems.map((e) => e.display),
      });
      if (end >= prepared.length) break;
      i = Math.max(i + 1, end - ov);
    }
    return chunks;
  }

  // ── Prompt & Schema Builder ───────────────────────────────────────────────

  function buildPrompt(chunk, taxonomy, { maxPerPage = 3, activeProfiles = null } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    if (!activeSlots.length) {
      throw new Error("At least one taxonomy slot must be enabled");
    }

    const pages = chunk && Array.isArray(chunk.pages) ? chunk.pages : [];
    const texts = chunk && Array.isArray(chunk.texts) ? chunk.texts : pages.map(pageDisplayText);
    const cap = Math.max(1, Number(maxPerPage) || 3);
    const nPages = Math.max(1, pages.length);
    const minTarget = Math.min(nPages * cap, Math.max(3, nPages));
    const maxTarget = nPages * cap;

    const slotIds = activeSlots.map((s) => s.num);
    const catLines = activeSlots
      .map((s) => `- Slot "${s.num}" | ${s.name || "Slot " + s.num} | ${s.label || s.name}`)
      .join("\n");

    const focusProfiles = normalizeResearchProfiles(activeProfiles).filter(
      (p) => p.enabled !== false && (p.objective || p.contextBrief || p.lensEntries.length)
    );
    const focusLines = [];
    if (focusProfiles.length) {
      focusLines.push(
        "",
        "Researcher Reading Focus (optional priority cue — quotes MUST still be strictly verbatim from the page text and assigned to the best-fitting taxonomy slot above):"
      );
      for (const fp of focusProfiles.slice(0, 4)) {
        const lensTxt = fp.lensEntries
          .slice(0, 6)
          .map((l) => (l.description ? `${l.name} (${l.description.slice(0, 90)})` : l.name))
          .join("; ");
        const briefSnippet = (fp.contextBrief || fp.objective || "").replace(/\s+/g, " ").slice(0, 260);
        focusLines.push(
          `- ${fp.name}: ${briefSnippet}${lensTxt ? ` | Lenses: ${lensTxt}` : ""}`
        );
      }
    }

    const system = [
      "You are an academic reading assistant performing a thorough first-pass scholarly triage on PDF page text.",
      "Classify high-signal passages across the entire chunk using ONLY the user's active semantic taxonomy categories listed below:",
      catLines,
      ...focusLines,
      "",
      "Strict rules:",
      "1. Copy quotes character-for-character verbatim from a single page's body prose (1 to 3 complete sentences, 8 to 65 words). Never use ellipses, never paraphrase, never merge text across pages, and never include article titles, author bylines, running headers/footers, publisher copyright notices, COI/funding disclosures, numerical tables, or bibliography entries.",
      `2. Scan EVERY substantive body page in this chunk from first to last. Do NOT stop after the first page or two: aim for 1 to ${cap} high-signal highlights on every substantive page (typically ${minTarget} to ${maxTarget} highlights across this ${nPages}-page chunk when substantive text is present).`,
      `3. Match each quote STRICTLY to the single enabled slot whose label genuinely describes that passage's role. Use ONLY these exact slot IDs: ${slotIds.map((id) => `"${id}"`).join(", ")}. NEVER force a quote into a category just to use that slot (for example, ONLY assign Knowledge Gaps / Future Research when the authors explicitly state an unresolved gap, limitation, or call for future study — NEVER tag hypotheses being tested, experimental manipulations, replications, power/sample-size analyses, alternative model tests, or empirical p-value findings as Knowledge Gaps; classify study designs/tests under Methods and statistical outcomes under Results). Use ALL enabled slots naturally whenever passages fit (including Noteworthy/Emphasis, Context/Background, and Standout Emphasis when enabled).`,
      "4. Provide a concise reason (25 words or fewer) explaining why the quote fits that slot.",
      "5. Provide 1 to 3 synthesized takeaways per slot that actually has highlights, listing the exact `highlightIds` supporting each takeaway.",
      "6. Every highlight `id` must be a unique string (e.g. \"h1\", \"h2\").",
      "7. Return strictly valid JSON matching the requested schema.",
    ].join("\n");

    const userParts = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pageNum = (p.pageIndex || 0) + 1;
      const lbl = p.label != null && String(p.label).trim() !== "" ? String(p.label) : String(pageNum);
      userParts.push(`[[PAGE ${pageNum} | label ${lbl}]]\n${texts[i] || ""}`);
    }
    const user = userParts.join("\n\n");

    const schema = {
      type: "OBJECT",
      properties: {
        highlights: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              id: { type: "STRING" },
              page: { type: "INTEGER" },
              slot: { type: "STRING", enum: slotIds },
              quote: { type: "STRING" },
              reason: { type: "STRING" },
            },
            required: ["id", "page", "slot", "quote", "reason"],
          },
        },
        takeaways: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              slot: { type: "STRING", enum: slotIds },
              text: { type: "STRING" },
              highlightIds: { type: "ARRAY", items: { type: "STRING" } },
            },
            required: ["slot", "text", "highlightIds"],
          },
        },
      },
      required: ["highlights", "takeaways"],
    };

    return { system, user, schema };
  }

  // ── BYOK LLM Adapter ──────────────────────────────────────────────────────

  function redactKey(text, apiKey) {
    let out = String(text || "");
    if (apiKey && String(apiKey).length >= 4) {
      out = out.split(String(apiKey)).join("[REDACTED]");
    }
    return out;
  }

  function buildGeminiRequest(cfg, prompt) {
    const model = encodeURIComponent(String(cfg.model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const headers = {
      "Content-Type": "application/json",
      "x-goog-api-key": String(cfg.apiKey || ""),
    };
    const body = {
      systemInstruction: {
        parts: [{ text: prompt.system }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: prompt.user }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 32768,
        responseMimeType: "application/json",
        responseSchema: prompt.schema,
      },
    };
    return { url, method: "POST", headers, body: JSON.stringify(body) };
  }

  function extractGeminiText(json) {
    const cand = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
    const parts = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
    const nonThought = parts.filter((p) => p && !p.thought && typeof p.text === "string");
    const chosen = nonThought.length ? nonThought : parts.filter((p) => p && typeof p.text === "string");
    return chosen.map((p) => p.text).join("").trim();
  }

  function buildAnthropicRequest(cfg, prompt) {
    const base = String(cfg.baseURL || "https://api.anthropic.com").trim().replace(/\/+$/, "");
    const url = /\/v1\/messages$/i.test(base) ? base : `${base}/v1/messages`;
    const headers = {
      "Content-Type": "application/json",
      "x-api-key": String(cfg.apiKey || ""),
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    };
    const jsonExample =
      (prompt && typeof prompt.jsonExample === "string" && prompt.jsonExample.trim()) ||
      'Respond ONLY with a single valid JSON object in this exact shape: {"highlights":[{"id":"h1","page":1,"slot":"1","quote":"verbatim sentence from page","reason":"brief explanation"}],"takeaways":[{"slot":"1","text":"synthesized takeaway","highlightIds":["h1"]}]}.';
    const bodyObj = {
      model: String(cfg.model || DEFAULT_ANTHROPIC_MODEL).trim() || DEFAULT_ANTHROPIC_MODEL,
      max_tokens: 16384,
      temperature: 0.2,
      system: prompt.system + "\n\n" + jsonExample,
      messages: [
        { role: "user", content: prompt.user },
      ],
    };
    return { url, method: "POST", headers, body: JSON.stringify(bodyObj) };
  }

  function extractAnthropicText(json) {
    const blocks = json && Array.isArray(json.content) ? json.content : [];
    return blocks
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("")
      .trim();
  }

  function buildOpenAIRequest(cfg, prompt) {
    const base = String(cfg.baseURL || "http://localhost:11434/v1").trim().replace(/\/+$/, "");
    const url = `${base}/chat/completions`;
    const headers = {
      "Content-Type": "application/json",
    };
    const apiKey = String(cfg.apiKey || "").trim();
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const jsonExample =
      (prompt && typeof prompt.jsonExample === "string" && prompt.jsonExample.trim()) ||
      'Respond ONLY with a single valid JSON object in this exact shape: {"highlights":[{"id":"h1","page":1,"slot":"1","quote":"verbatim sentence from page","reason":"brief explanation"}],"takeaways":[{"slot":"1","text":"synthesized takeaway","highlightIds":["h1"]}]}.';
    const bodyObj = {
      model: String(cfg.model || "llama3.1").trim() || "llama3.1",
      temperature: 0.2,
      messages: [
        { role: "system", content: prompt.system + "\n\n" + jsonExample },
        { role: "user", content: prompt.user },
      ],
    };
    if (cfg.jsonMode) {
      bodyObj.response_format = { type: "json_object" };
    }
    return { url, method: "POST", headers, body: JSON.stringify(bodyObj) };
  }

  function extractOpenAIText(json) {
    const choice = json && Array.isArray(json.choices) ? json.choices[0] : null;
    const msg = choice && choice.message ? choice.message : null;
    return msg && typeof msg.content === "string" ? msg.content.trim() : "";
  }

  async function listProviderModels(cfg, http) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String((cfg && cfg.provider) || "gemini").toLowerCase();
    const apiKey = String((cfg && cfg.apiKey) || "").trim();
    let req;
    if (provider === "gemini") {
      if (!apiKey) throw new Error("Enter a Gemini API key first.");
      req = {
        url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
        method: "GET",
        headers: { "x-goog-api-key": apiKey },
        responseType: "text",
      };
    } else if (provider === "anthropic") {
      if (!apiKey) throw new Error("Enter an Anthropic API key first.");
      const base = String((cfg && cfg.baseURL) || "https://api.anthropic.com").trim().replace(/\/+$/, "");
      req = {
        url: `${base}/v1/models`,
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        responseType: "text",
      };
    } else {
      const base = String((cfg && cfg.baseURL) || "http://localhost:11434/v1").trim().replace(/\/+$/, "");
      const headers = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      req = { url: `${base}/models`, method: "GET", headers, responseType: "text" };
    }

    const res = await http(req);
    const status = res && typeof res.status === "number" ? res.status : 0;
    let parsed = res && res.json ? res.json : null;
    if (!parsed && res && typeof res.text === "string") {
      try { parsed = JSON.parse(res.text); } catch (_) { parsed = null; }
    }
    if (status < 200 || status >= 300) {
      const msg = (parsed && parsed.error && (parsed.error.message || JSON.stringify(parsed.error))) || `HTTP ${status}`;
      throw new Error(redactKey(msg, apiKey));
    }

    if (provider === "gemini") {
      const models = Array.isArray(parsed && parsed.models) ? parsed.models : [];
      return models
        .filter((m) => {
          const methods = Array.isArray(m && m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
          if (!methods.includes("generateContent")) return false;
          const id = String(m.name || "").replace(/^models\//, "");
          if (/(?:tts|image|embedding|lyria|transcribe|computer-use|aqa|robotics|veo|imagen)/i.test(id)) return false;
          return /^gemini-/i.test(id);
        })
        .map((m) => ({
          id: String(m.name || "").replace(/^models\//, ""),
          label: String(m.displayName || m.name || "").replace(/^models\//, ""),
        }));
    }

    const list = Array.isArray(parsed && parsed.data)
      ? parsed.data
      : Array.isArray(parsed && parsed.models)
      ? parsed.models
      : [];
    return list
      .map((m) => {
        const id = String((m && (m.id || m.name)) || "").trim();
        const label = String((m && (m.display_name || m.displayName || m.id || m.name)) || id).trim();
        return id ? { id, label } : null;
      })
      .filter(Boolean);
  }

  const RETRYABLE_HTTP_STATUS = new Set([429, 500, 502, 503, 504, 529]);
  const RETRYABLE_ERR_RE = /timeout|timed out|network|econnreset|socket|temporar|failed to fetch|ns_error_net|rate.?limit|overloaded/i;

  function parseRetryAfterMs(headers, maxDelayMs) {
    const raw = headerValue(headers, "Retry-After").trim();
    if (!raw) return null;
    if (/^\d+(?:\.\d+)?$/.test(raw)) {
      return Math.min(maxDelayMs, Math.max(0, Math.round(Number(raw) * 1000)));
    }
    const ts = Date.parse(raw);
    if (Number.isFinite(ts)) {
      return Math.min(maxDelayMs, Math.max(0, ts - Date.now()));
    }
    return null;
  }

  async function sleepCancelable(ms, isCancelled, customSleep) {
    const wait = Math.max(0, Number(ms) || 0);
    if (typeof isCancelled === "function" && isCancelled()) {
      throw new Error("Triage cancelled");
    }
    if (wait <= 0) return;
    if (typeof customSleep === "function") {
      await customSleep(wait);
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      return;
    }
    const deadline = Date.now() + wait;
    while (Date.now() < deadline) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      const slice = Math.min(150, Math.max(1, deadline - Date.now()));
      await new Promise((r) => setTimeout(r, slice));
    }
    if (typeof isCancelled === "function" && isCancelled()) {
      throw new Error("Triage cancelled");
    }
  }

  async function callLLM(cfg, prompt, http, opts = {}) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String(cfg && cfg.provider ? cfg.provider : "gemini").toLowerCase();
    const req =
      provider === "openai"
        ? buildOpenAIRequest(cfg, prompt)
        : provider === "anthropic"
        ? buildAnthropicRequest(cfg, prompt)
        : buildGeminiRequest(cfg, prompt);

    const maxRetriesRaw =
      opts && opts.maxRetries != null
        ? opts.maxRetries
        : cfg && cfg.maxRetries != null
        ? cfg.maxRetries
        : 2;
    const maxRetries = Math.max(0, Math.min(6, Math.floor(Number(maxRetriesRaw) || 0)));
    const baseDelayMs = opts && opts.baseDelayMs != null ? Math.max(0, Number(opts.baseDelayMs)) : 1500;
    const maxDelayMs = opts && opts.maxDelayMs != null ? Math.max(baseDelayMs, Number(opts.maxDelayMs)) : 30000;
    const isCancelled = opts && typeof opts.isCancelled === "function" ? opts.isCancelled : null;
    const onRetry = opts && typeof opts.onRetry === "function" ? opts.onRetry : null;
    const customSleep = opts && typeof opts.sleep === "function" ? opts.sleep : null;

    for (let attempt = 0; ; attempt++) {
      if (isCancelled && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      let res = null;
      let transportErr = null;
      try {
        res = await http({
          url: req.url,
          method: req.method,
          headers: req.headers,
          body: req.body,
          responseType: "text",
        });
      } catch (e) {
        transportErr = new Error(redactKey(e && e.message ? e.message : String(e), cfg && cfg.apiKey));
      }

      if (transportErr) {
        const retryable = attempt < maxRetries && RETRYABLE_ERR_RE.test(transportErr.message);
        if (!retryable) throw transportErr;
        const delayMs =
          baseDelayMs === 0
            ? 0
            : Math.min(maxDelayMs, Math.round(baseDelayMs * Math.pow(2, attempt) + Math.random() * Math.min(350, baseDelayMs * 0.2)));
        if (onRetry) {
          onRetry({ attempt: attempt + 1, maxRetries, delayMs, status: 0, reason: transportErr.message });
        }
        await sleepCancelable(delayMs, isCancelled, customSleep);
        continue;
      }

      const status = res && typeof res.status === "number" ? res.status : 0;
      let parsedJson = res && res.json ? res.json : null;
      if (!parsedJson && res && typeof res.text === "string") {
        try { parsedJson = JSON.parse(res.text); } catch (_) { parsedJson = null; }
      }

      if (status < 200 || status >= 300) {
        const errMsg = (parsedJson && parsedJson.error && (parsedJson.error.message || JSON.stringify(parsedJson.error)))
          || (res && res.text ? res.text.slice(0, 300) : "")
          || `HTTP ${status}`;
        const safeMsg = redactKey(errMsg, cfg && cfg.apiKey);
        if (attempt < maxRetries && (RETRYABLE_HTTP_STATUS.has(status) || status === 0)) {
          const retryAfter = parseRetryAfterMs(res && res.headers, maxDelayMs);
          const backoff =
            baseDelayMs === 0
              ? 0
              : Math.min(maxDelayMs, Math.round(baseDelayMs * Math.pow(2, attempt) + Math.random() * Math.min(350, baseDelayMs * 0.2)));
          const delayMs = retryAfter != null ? retryAfter : backoff;
          if (onRetry) {
            onRetry({ attempt: attempt + 1, maxRetries, delayMs, status, reason: safeMsg });
          }
          await sleepCancelable(delayMs, isCancelled, customSleep);
          continue;
        }
        throw new Error(`LLM request failed (${status}): ${safeMsg}`);
      }

      const outText =
        provider === "openai"
          ? extractOpenAIText(parsedJson)
          : provider === "anthropic"
          ? extractAnthropicText(parsedJson)
          : extractGeminiText(parsedJson);
      if (!outText) {
        throw new Error("LLM returned an empty response");
      }
      return outText;
    }
  }

  function extractBalancedObjectsFromArray(src, keyName) {
    const keyRe = new RegExp(`"${keyName}"\\s*:\\s*\\[`);
    const m = keyRe.exec(src);
    if (!m) return [];
    let i = m.index + m[0].length;
    const items = [];
    let inStr = false;
    let esc = false;
    let objStart = -1;
    let depth = 0;

    for (; i < src.length; i++) {
      const ch = src[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === "{") {
        if (depth === 0) objStart = i;
        depth++;
      } else if (ch === "}") {
        if (depth > 0) {
          depth--;
          if (depth === 0 && objStart !== -1) {
            try {
              const parsed = JSON.parse(src.slice(objStart, i + 1));
              if (parsed && typeof parsed === "object") items.push(parsed);
            } catch (_) {}
            objStart = -1;
          }
        }
      } else if (ch === "]" && depth === 0) {
        break;
      }
    }
    return items;
  }

  function parseLLMJson(text) {
    let s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    else if (/^```(?:json)?\s*/i.test(s)) {
      s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    }
    const first = s.indexOf("{");
    if (first === -1) {
      throw new Error("No JSON object found in LLM response");
    }
    const last = s.lastIndexOf("}");
    let parseErr = null;
    if (last >= first) {
      try {
        const obj = JSON.parse(s.slice(first, last + 1));
        return {
          highlights: Array.isArray(obj.highlights) ? obj.highlights : [],
          takeaways: Array.isArray(obj.takeaways) ? obj.takeaways : [],
        };
      } catch (e) {
        parseErr = e;
      }
    } else {
      parseErr = new Error("Truncated JSON response (missing closing brace)");
    }

    // Graceful salvage for truncated JSON (e.g., MAX_TOKENS cut off mid-array)
    const slice = s.slice(first);
    const salvagedHl = extractBalancedObjectsFromArray(slice, "highlights").filter(
      (h) => h && typeof h.quote === "string" && h.quote.trim() && h.slot != null
    );
    const salvagedTw = extractBalancedObjectsFromArray(slice, "takeaways").filter(
      (t) => t && typeof t.text === "string" && t.text.trim() && t.slot != null
    );
    if (salvagedHl.length > 0) {
      return {
        highlights: salvagedHl,
        takeaways: salvagedTw,
        salvaged: true,
      };
    }
    throw parseErr || new Error("Malformed JSON in LLM response");
  }

  // ── Verbatim Triage Pipeline ──────────────────────────────────────────────

  function rangeOverlapRatio(aStart, aEnd, bStart, bEnd) {
    const inter = Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
    const minLen = Math.min(aEnd - aStart, bEnd - bStart);
    return minLen > 0 ? inter / minLen : 0;
  }

  async function runTriage({ pages, taxonomy, llm, opts = {}, onProgress = null, isCancelled = null } = {}) {
    const pageList = Array.isArray(pages) ? pages : [];
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    const activeSlotMap = new Map(activeSlots.map((s) => [String(s.num), s]));

    const chunks = chunkPages(pageList, {
      pagesPerChunk: opts.pagesPerChunk,
      overlap: opts.overlapPages != null ? opts.overlapPages : opts.overlap,
      maxChars: opts.maxCharsPerChunk != null ? opts.maxCharsPerChunk : opts.maxChars,
      skipReferences: opts.skipReferences !== false,
    });

    const pageByNum = new Map();
    for (const p of pageList) {
      pageByNum.set((p.pageIndex || 0) + 1, p);
    }

    const highlights = [];
    const skipped = [];
    const verifiedById = new Map();
    const keptRangesByPage = new Map(); // pageIndex -> [{ start, end, order }]
    const keptTextKeys = new Set(); // intra-document exact quote dedup across pages
    const takeawaysBySlot = new Map();
    let droppedTakeaways = 0;
    let autoHealedChunks = 0;
    const enableAutoHeal = opts.autoHealThinChunks !== false;

    for (let k = 0; k < chunks.length; k++) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      if (typeof onProgress === "function") {
        onProgress({ chunkIndex: k, totalChunks: chunks.length, pagesScanned: pageList.length });
      }
      const chunk = chunks[k];
      const basePrompt = buildPrompt(chunk, taxonomy, {
        maxPerPage: opts.maxPerPage,
        activeProfiles: opts.activeProfiles || null,
      });
      const chunkBodyChars = (Array.isArray(chunk.texts) ? chunk.texts : []).reduce(
        (sum, t) => sum + String(t || "").trim().length,
        0
      );

      const processChunkPass = async (promptObj, passSuffix) => {
        let parsed = null;
        for (let parseTry = 0; parseTry < 2; parseTry++) {
          if (typeof isCancelled === "function" && isCancelled()) {
            throw new Error("Triage cancelled");
          }
          const raw = await llm(promptObj, chunk);
          try {
            parsed = parseLLMJson(raw);
            break;
          } catch (parseErr) {
            if (parseTry === 1) {
              throw new Error(`Chunk ${k + 1}/${chunks.length} returned malformed/truncated JSON: ${parseErr.message || parseErr}`);
            }
          }
        }

        const idMap = new Map();
        const chunkPageSet = new Set(chunk.pages);
        const passVerified = [];
        const passSkipped = [];

        for (const h of parsed.highlights) {
          if (!h || typeof h !== "object") continue;
          const slotNum = String(h.slot || "").trim();
          const quote = String(h.quote || "").trim();
          const claimedPageNum = Number(h.page) || 0;
          const rawId = String(h.id || "");
          const prefixedId = `c${k}${passSuffix}_${rawId || String(highlights.length + passVerified.length + skipped.length + passSkipped.length + 1)}`;

          if (!activeSlotMap.has(slotNum)) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "disabled-or-unknown-slot" });
            continue;
          }
          const qNormKey = normalizeKey(quote);
          if (qNormKey.length < MIN_KEY_LEN) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "too-short" });
            continue;
          }
          const noiseReason = isNoiseHighlight(quote);
          if (noiseReason) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: noiseReason });
            continue;
          }
          if (keptTextKeys.has(qNormKey)) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "duplicate" });
            continue;
          }

          const searchOrder = [];
          const claimedPage = pageByNum.get(claimedPageNum);
          if (claimedPage) searchOrder.push(claimedPage);
          for (const cp of chunk.pages) {
            if (cp !== claimedPage) searchOrder.push(cp);
          }
          for (const ap of pageList) {
            if (!chunkPageSet.has(ap) && ap !== claimedPage) searchOrder.push(ap);
          }

          let matched = null;
          let matchedPage = null;
          for (const candidate of searchOrder) {
            const m = matchQuote(candidate, quote);
            if (m) {
              matched = m;
              matchedPage = candidate;
              break;
            }
          }

          if (!matched || !matchedPage) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "not-verbatim" });
            continue;
          }

          const existingRanges = keptRangesByPage.get(matchedPage.pageIndex) || [];
          const isDup = existingRanges.some(
            (r) => r.order === matched.order && rangeOverlapRatio(r.start, r.end, matched.start, matched.end) >= 0.5
          );
          if (isDup) {
            passSkipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "duplicate" });
            continue;
          }

          const rects = rectsForItems(matchedPage.items, matched.itemIdxs);
          if (!rects.length) {
            passSkipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "not-verbatim" });
            continue;
          }

          const text = textForItems(matchedPage.items, matched.itemIdxs);
          const firstItem = matchedPage.items[matched.itemIdxs[0]];
          const offset = firstItem && typeof firstItem.offset === "number" ? firstItem.offset : matched.itemIdxs[0];
          const sortIndex = sortIndexFor(matchedPage.pageIndex, offset, rects, matchedPage.view);
          const pageLabel = matchedPage.label != null && String(matchedPage.label).trim() !== ""
            ? String(matchedPage.label)
            : String(matchedPage.pageIndex + 1);
          const actualPageNum = matchedPage.pageIndex + 1;
          const relocatedFrom = claimedPageNum && claimedPageNum !== actualPageNum ? claimedPageNum : null;

          existingRanges.push({ start: matched.start, end: matched.end, order: matched.order });
          keptRangesByPage.set(matchedPage.pageIndex, existingRanges);
          keptTextKeys.add(qNormKey);

          const rec = {
            id: prefixedId,
            pageIndex: matchedPage.pageIndex,
            pageLabel,
            slot: slotNum,
            quote,
            text,
            rects,
            sortIndex,
            reason: String(h.reason || "").trim(),
            order: matched.order,
            relocatedFrom,
          };
          passVerified.push(rec);
          verifiedById.set(prefixedId, rec);
          if (rawId) idMap.set(rawId, prefixedId);
        }

        return { parsed, idMap, passVerified, passSkipped };
      };

      let passRes = await processChunkPass(basePrompt, "");
      const notVerbatimCount = passRes.passSkipped.filter((s) => s.reason === "not-verbatim").length;
      if (
        enableAutoHeal &&
        chunkBodyChars >= 1800 &&
        passRes.passVerified.length === 0 &&
        (passRes.parsed.highlights.length === 0 || notVerbatimCount >= 2)
      ) {
        const healPrompt = Object.assign({}, basePrompt, {
          system:
            basePrompt.system +
            "\n\nSELF-CORRECTION: Your previous pass over this substantive chunk yielded 0 exact verbatim matches (quotes were either missing or paraphrased). Copy 2 to 6 exact, unmodified complete sentences character-for-character verbatim from the page text below (zero paraphrasing, zero ellipses).",
        });
        try {
          const retryRes = await processChunkPass(healPrompt, "r");
          if (retryRes.passVerified.length > 0) {
            autoHealedChunks++;
            passRes = retryRes;
          }
        } catch (_) {
          // Keep original pass result if heal pass errors
        }
      }

      highlights.push(...passRes.passVerified);
      skipped.push(...passRes.passSkipped);

      for (const tw of passRes.parsed.takeaways) {
        if (!tw || typeof tw !== "object") continue;
        const slotNum = String(tw.slot || "").trim();
        const twText = String(tw.text || "").trim();
        if (!activeSlotMap.has(slotNum) || !twText) {
          droppedTakeaways++;
          continue;
        }
        const refs = Array.isArray(tw.highlightIds) ? tw.highlightIds : [];
        const validRefs = [];
        for (const r of refs) {
          const mapped =
            passRes.idMap.get(String(r)) ||
            (verifiedById.has(`c${k}_${r}`) ? `c${k}_${r}` : null) ||
            (verifiedById.has(`c${k}r_${r}`) ? `c${k}r_${r}` : null);
          if (mapped && !validRefs.includes(mapped)) {
            validRefs.push(mapped);
          }
        }
        if (!validRefs.length) {
          droppedTakeaways++;
          continue;
        }
        if (!takeawaysBySlot.has(slotNum)) takeawaysBySlot.set(slotNum, []);
        const arr = takeawaysBySlot.get(slotNum);
        if (arr.length < 5) {
          arr.push({ slot: slotNum, text: twText, highlightIds: validRefs });
        }
      }
    }

    const takeaways = [];
    for (const s of activeSlots) {
      const list = takeawaysBySlot.get(s.num);
      if (list) takeaways.push(...list);
    }

    const bySlot = {};
    for (const h of highlights) {
      bySlot[h.slot] = (bySlot[h.slot] || 0) + 1;
    }

    const bodyPagesCount = new Set(chunks.flatMap((c) => c.pages.map((p) => p.pageIndex))).size;

    return {
      pagesScanned: pageList.length,
      bodyPagesScanned: bodyPagesCount,
      chunks: chunks.length,
      highlights,
      skipped,
      takeaways,
      stats: {
        verified: highlights.length,
        skipped: skipped.length,
        bySlot,
        droppedTakeaways,
        autoHealedChunks,
      },
    };
  }

  // ── Lightweight On-the-Fly Self-Auditor (Zero Extra LLM Cost) ─────────────

  function auditTriagePlan(plan, { pages = null, taxonomy = null, synthesis = null, activeProfiles = null } = {}) {
    const hl = Array.isArray(plan && plan.highlights) ? plan.highlights : [];
    const sk = Array.isArray(plan && plan.skipped) ? plan.skipped : [];
    const verified = hl.length;
    const skipped = sk.length;
    const precisionPct = verified + skipped > 0 ? Math.round((1000 * verified) / (verified + skipped)) / 10 : 100;

    // Identify substantive body pages
    let bodyPageIndices = [];
    if (Array.isArray(pages) && pages.length) {
      let seenRefs = false;
      for (let idx = 0; idx < pages.length; idx++) {
        const raw = pageDisplayText(pages[idx]);
        let disp = sanitizePromptPageText(raw);
        const trimmed = trimReferencesTail(disp, { pageIndex: idx, totalPages: pages.length });
        if (trimmed.trimmed) {
          seenRefs = true;
          disp = trimmed.text;
          if (disp.length >= 45) bodyPageIndices.push(pages[idx].pageIndex);
          continue;
        }
        if (isBibliographyPageText(disp, { pageIndex: idx, totalPages: pages.length, seenReferences: seenRefs })) {
          seenRefs = true;
          continue;
        }
        if (disp.length >= 300) bodyPageIndices.push(pages[idx].pageIndex);
      }
      if (!bodyPageIndices.length) bodyPageIndices = pages.map((p) => p.pageIndex);
    } else {
      const total = Math.max(1, Number((plan && (plan.bodyPagesScanned || plan.pagesScanned)) || 0));
      for (let i = 0; i < total; i++) bodyPageIndices.push(i);
    }

    const coveredSet = new Set(hl.map((h) => Number(h.pageIndex)));
    const bodyPages = bodyPageIndices.length;
    const bodyCovered = bodyPageIndices.filter((pi) => coveredSet.has(pi)).length;
    const bodyCoveragePct = bodyPages > 0 ? Math.round((1000 * bodyCovered) / bodyPages) / 10 : 100;

    // Longest consecutive unhighlighted body-page gap
    let maxGap = 0;
    let maxGapRange = null;
    let runStart = null;
    let runLen = 0;
    for (let i = 0; i < bodyPageIndices.length; i++) {
      const pi = bodyPageIndices[i];
      if (!coveredSet.has(pi)) {
        if (runLen === 0) runStart = pi + 1;
        runLen++;
        if (runLen > maxGap) {
          maxGap = runLen;
          maxGapRange = [runStart, pi + 1];
        }
      } else {
        runLen = 0;
      }
    }

    // Slot balance & gap-slot drift heuristic
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s.enabled !== false
    );
    const slotByNum = new Map(activeSlots.map((s) => [String(s.num), s]));
    const bySlot = {};
    let suspectedGapDriftCount = 0;
    const gapCueRe = /\b(?:future|further|gap|gaps|remain|remains|unclear|unknown|unexplored|limit|limitation|limitations|challenge|challenges|hurdle|unresolved|open\s+question|warrant|merit|need\s+(?:for|to)|caveat|shortcoming|debate|question|tension|paradox|lack(?:s|ing)?)\b/i;

    for (const h of hl) {
      const k = String(h.slot);
      bySlot[k] = (bySlot[k] || 0) + 1;
      const slotMeta = slotByNum.get(k);
      if (slotMeta && /\b(?:gap|further\s+research|future)\b/i.test(String(slotMeta.label || ""))) {
        if (!gapCueRe.test(String(h.text || ""))) {
          suspectedGapDriftCount++;
        }
      }
    }
    const slotsUsed = Object.keys(bySlot).length;
    let dominantSlot = null;
    let dominantCount = 0;
    for (const [k, v] of Object.entries(bySlot)) {
      if (v > dominantCount) {
        dominantCount = v;
        dominantSlot = k;
      }
    }
    const dominantPct = verified > 0 ? Math.round((1000 * dominantCount) / verified) / 10 : 0;

    // Pass 2 lens grounding & identical anchor-set check
    const profiles = resolveActiveProfilesArg(null, activeProfiles);
    const connList = Array.isArray(synthesis && synthesis.projectConnectionsList)
      ? synthesis.projectConnectionsList
      : Array.isArray(plan && plan.projectConnectionsList)
      ? plan.projectConnectionsList
      : [];
    const expectedLenses = profiles.reduce((sum, p) => sum + (p.lenses ? p.lenses.length : 0), 0);
    const groundedLenses = connList.reduce((sum, blk) => sum + (Array.isArray(blk.items) ? blk.items.length : 0), 0);
    let identicalAnchorSets = 0;
    for (const blk of connList) {
      const items = Array.isArray(blk.items) ? blk.items : [];
      if (items.length >= 3) {
        const sigs = items.map((it) => (Array.isArray(it.highlightIds) ? [...it.highlightIds].sort().join(",") : ""));
        if (sigs[0] && sigs.every((sg) => sg === sigs[0])) {
          identicalAnchorSets++;
        }
      }
    }

    const warnings = [];
    if (verified === 0) {
      warnings.push({ code: "zero-highlights", severity: "warn", message: "0 verified highlights produced." });
    } else {
      if (verified + skipped >= 5 && precisionPct < 60) {
        warnings.push({
          code: "low-precision",
          severity: "warn",
          message: `Low verbatim precision (${precisionPct}% — ${skipped} candidates dropped). Consider a stronger model or cleaner OCR.`,
        });
      }
      if (bodyPages >= 6 && bodyCoveragePct < 55) {
        warnings.push({
          code: "low-coverage",
          severity: "warn",
          message: `Low body-page coverage (${bodyCovered}/${bodyPages} pages, ${bodyCoveragePct}%).`,
        });
      }
      if (maxGap >= 4 && maxGapRange) {
        warnings.push({
          code: "page-gap",
          severity: "warn",
          message: `${maxGap} consecutive unhighlighted body pages (pp. ${maxGapRange[0]}–${maxGapRange[1]}).`,
        });
      }
      if (bodyPages >= 6 && verified / bodyPages < 0.45) {
        warnings.push({
          code: "low-yield",
          severity: "warn",
          message: `Thin highlight density (${verified} highlights across ${bodyPages} body pages).`,
        });
      }
      if (verified >= 10 && activeSlots.length >= 4 && dominantPct >= 50) {
        const domName = (slotByNum.get(dominantSlot) && slotByNum.get(dominantSlot).name) || `Slot ${dominantSlot}`;
        warnings.push({
          code: "slot-skew",
          severity: "warn",
          message: `Heavy category skew: ${dominantPct}% of highlights concentrated in ${domName}.`,
        });
      }
      if (suspectedGapDriftCount >= 3) {
        warnings.push({
          code: "gap-slot-drift",
          severity: "warn",
          message: `${suspectedGapDriftCount} Knowledge Gaps highlights lack explicit gap/future-study language — spot-check slot assignment.`,
        });
      }
      if (identicalAnchorSets > 0) {
        warnings.push({
          code: "identical-lens-anchors",
          severity: "info",
          message: "All lenses in a Why It Matters block cited the exact same passage set — verify lens specificity.",
        });
      }
    }

    const autoHealed = Number((plan && plan.stats && plan.stats.autoHealedChunks) || 0);
    const warnCount = warnings.filter((w) => w.severity === "warn").length;
    const status = warnCount > 0 ? "warn" : "healthy";
    const summaryBadge =
      status === "healthy"
        ? `✅ Healthy · ${Math.round(bodyCoveragePct)}% cov · ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}${autoHealed ? ` · ${autoHealed} healed` : ""}`
        : `⚠️ ${warnCount} check${warnCount === 1 ? "" : "s"} · ${Math.round(bodyCoveragePct)}% cov · ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}`;

    return {
      ok: status === "healthy",
      status,
      verified,
      skipped,
      precisionPct,
      bodyPages,
      bodyCovered,
      bodyCoveragePct,
      maxGap,
      maxGapRange,
      slotsUsed,
      activeSlotCount: activeSlots.length,
      bySlot,
      dominantSlot,
      dominantPct,
      suspectedGapDriftCount,
      lensStats: {
        expectedLenses,
        groundedLenses,
        droppedConnections: Number((synthesis && synthesis.droppedConnections) || 0),
        identicalAnchorSets,
      },
      autoHealedChunks: autoHealed,
      warnings,
      summaryBadge,
    };
  }

  // ── Conceptual Synthesis & Multi-Objective Project Lens Grounding ─────────

  function resolveActiveProfilesArg(activeProfile, activeProfiles) {
    const rawList = Array.isArray(activeProfiles) && activeProfiles.length
      ? activeProfiles
      : activeProfile
      ? [activeProfile]
      : [];
    return normalizeResearchProfiles(rawList).filter(
      (p) => p.enabled !== false && (p.objective || p.contextBrief || p.lensEntries.length || p.sources.length)
    );
  }

  function buildSynthesisPrompt({ title = "Document", highlights = [], takeaways = [], taxonomy = null, activeProfile = null, activeProfiles = null } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    const slotIds = activeSlots.length ? activeSlots.map((s) => String(s.num)) : ["1"];
    const slotDesc = activeSlots
      .map((s) => `- Slot "${s.num}": ${s.name}${s.label ? " — " + s.label : ""}`)
      .join("\n");

    const profiles = resolveActiveProfilesArg(activeProfile, activeProfiles);
    const hasProfiles = profiles.length > 0;
    const isMultiProfile = profiles.length > 1;

    const sysLines = [
      "You are an academic synthesis assistant building a conceptual overview from ALREADY-VERIFIED paper highlights.",
      "Never fabricate claims or quotes about what the target article says. Anchor every claim in the verified highlights and takeaways provided below.",
      "",
      "Active taxonomy slots:",
      slotDesc || '- Slot "1": General',
      "",
      "Produce strictly valid JSON containing:",
      "1. `thesis`: One crisp 1-2 sentence synthesis of the document's core argument.",
      "2. `diagramTitle`: Short descriptive title (3-7 words) for a conceptual flow diagram.",
      "3. `nodes`: 3 to 5 concise concept nodes ({ id, label (<= 32 chars), sublabel (<= 48 chars), slot (exact active slot ID) }).",
      "4. `edges`: 2 to 6 directed relationships between node IDs ({ from, to, label (<= 22 chars) }).",
    ];

    if (hasProfiles) {
      sysLines.push(
        isMultiProfile
          ? "5. `objectiveBlocks`: Perform deep conceptual bridging for EACH of the user's active Research Objectives below."
          : `5. \`projectConnections\`: Perform deep conceptual bridging for the user's active Research Objective "${profiles[0].name}":`,
        "   - IMPORTANT: The user's theoretical framework terms, external citation names, or novel working constructs do NOT need to appear verbatim in the target article!",
        "   - Your job is scholarly interpretive synthesis: examine how the verified findings, psychological/social mechanisms, tensions, methods, or gaps in THIS article inform, support, challenge, parallel, or contextualize each lens.",
        "   - STRICT CONCEPT BOUNDARY: Keep the user's Research Objective framework and the target article's concepts strictly distinct. NEVER attribute a concept, variable, model assumption, or statistical condition from the target article to the user's framework.",
        "   - RESPECT LENS DEFINITIONS: Interpret each lens strictly according to its definition in the Research Objective / Primed Theoretical Context — NOT by generic everyday dictionary meanings of a single word (for example, do not conflate 'historical authenticity' [provenance/origin] with general history, or 'values authenticity' [moral/expressive integrity] with monetary price).",
        isMultiProfile
          ? "   - Return one entry in `objectiveBlocks` per active objective (`{ profileId, items: [{ lens, text, highlightIds }] }`)."
          : "   - Return an array of `{ lens, text, highlightIds }` items inside `projectConnections`.",
        "   - For every lens that connects substantively, write a crisp, insightful 1-2 sentence synthesis in `text` explaining the concrete conceptual link, and cite 1 or more exact `highlightIds` from the verified list below as empirical anchor. If a lens has NO genuine, substantive link to this article's verified evidence, OMIT that lens rather than forcing a strained or fabricated parallel."
      );
      for (const prof of profiles) {
        sysLines.push("", `   === Research Objective [profileId="${prof.id}"]: ${prof.name} ===`);
        if (prof.objective) sysLines.push(`   Overarching Goal / Framework: ${prof.objective}`);
        const sourceExcerpts = !prof.contextBrief && prof.sources.length
          ? prof.sources
              .map((s) => `[${s.title}] ${s.excerpt || ""}`.trim())
              .filter(Boolean)
              .join(" | ")
              .slice(0, 1400)
          : "";
        const primer = prof.contextBrief || sourceExcerpts;
        if (primer) {
          sysLines.push(`   Primed Theoretical Context: ${primer.slice(0, 2200)}`);
        }
        if (prof.lensEntries.length) {
          sysLines.push(`   Analytical Lenses (${prof.lenses.join(", ")}):`);
          for (const l of prof.lensEntries) {
            sysLines.push(l.description ? `     - ${l.name}: ${l.description}` : `     - ${l.name}`);
          }
        }
      }
    }

    const hlLines = (Array.isArray(highlights) ? highlights : []).slice(0, 50).map((h) => {
      const snippet = String(h.text || "").slice(0, 340);
      return `- [${h.id}] (slot "${h.slot}", p. ${h.pageLabel || "?"}): "${snippet}"${h.reason ? ` — Note: ${h.reason}` : ""}`;
    });
    const twLines = (Array.isArray(takeaways) ? takeaways : []).slice(0, 24).map((t) => {
      const refs = Array.isArray(t.highlightIds) ? t.highlightIds.join(", ") : "";
      return `- (slot "${t.slot}", refs: ${refs}): ${t.text}`;
    });

    const userParts = [`Document: ${title}`, "", "Verified Highlights:", hlLines.join("\n") || "(none)"];
    if (twLines.length) {
      userParts.push("", "Takeaways:", twLines.join("\n"));
    }

    const properties = {
      thesis: { type: "STRING" },
      diagramTitle: { type: "STRING" },
      nodes: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            id: { type: "STRING" },
            label: { type: "STRING" },
            sublabel: { type: "STRING" },
            slot: { type: "STRING", enum: slotIds },
          },
          required: ["id", "label", "slot"],
        },
      },
      edges: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            from: { type: "STRING" },
            to: { type: "STRING" },
            label: { type: "STRING" },
          },
          required: ["from", "to", "label"],
        },
      },
    };
    const required = ["thesis", "diagramTitle", "nodes", "edges"];

    if (hasProfiles) {
      const connItemSchema = {
        type: "OBJECT",
        properties: {
          lens: { type: "STRING" },
          text: { type: "STRING" },
          highlightIds: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["lens", "text", "highlightIds"],
      };
      if (isMultiProfile) {
        properties.objectiveBlocks = {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              profileId: { type: "STRING" },
              items: { type: "ARRAY", items: connItemSchema },
            },
            required: ["profileId", "items"],
          },
        };
        required.push("objectiveBlocks");
      } else {
        properties.projectConnections = {
          type: "ARRAY",
          items: connItemSchema,
        };
        required.push("projectConnections");
      }
    }

    const jsonExample = !hasProfiles
      ? 'Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}]}.'
      : isMultiProfile
      ? `Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}],"objectiveBlocks":[{"profileId":"${profiles[0].id}","items":[{"lens":"Lens","text":"Grounded conceptual connection","highlightIds":["c0_h1"]}]}]}.`
      : 'Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}],"projectConnections":[{"lens":"Lens","text":"Grounded conceptual connection","highlightIds":["c0_h1"]}]}.';

    return {
      system: sysLines.join("\n"),
      user: userParts.join("\n"),
      schema: { type: "OBJECT", properties, required },
      jsonExample,
    };
  }

  function parseAndValidateSynthesis(rawText, { highlights = [], taxonomy = null, activeProfile = null, activeProfiles = null } = {}) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) {
      throw new Error("No JSON object found in synthesis response");
    }
    const obj = JSON.parse(s.slice(first, last + 1));

    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const activeSlotIds = new Set(slots.filter((sl) => sl.enabled !== false).map((sl) => String(sl.num)));
    const fallbackSlot = slots[0] ? String(slots[0].num) : "1";

    const thesis = String(obj.thesis || "").replace(/\s+/g, " ").trim().slice(0, 420);
    const diagramTitle = String(obj.diagramTitle || "Conceptual Synthesis").replace(/\s+/g, " ").trim().slice(0, 80);

    const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
    const nodes = [];
    const seenIds = new Set();
    for (const n of rawNodes) {
      if (!n || typeof n !== "object") continue;
      const id = String(n.id || "").trim();
      const label = String(n.label || "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (!id || !label || seenIds.has(id)) continue;
      seenIds.add(id);
      const rawSlot = String(n.slot || "").trim();
      const slot = activeSlotIds.has(rawSlot) ? rawSlot : fallbackSlot;
      const sublabel = String(n.sublabel || "").replace(/\s+/g, " ").trim().slice(0, 90);
      nodes.push({ id, label, sublabel, slot });
      if (nodes.length >= 6) break;
    }

    const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];
    const edges = [];
    for (const e of rawEdges) {
      if (!e || typeof e !== "object") continue;
      const from = String(e.from || "").trim();
      const to = String(e.to || "").trim();
      if (!from || !to || from === to || !seenIds.has(from) || !seenIds.has(to)) continue;
      const label = String(e.label || "").replace(/\s+/g, " ").trim().slice(0, 40);
      edges.push({ from, to, label });
      if (edges.length >= 8) break;
    }

    const diagram = nodes.length >= 2 ? { title: diagramTitle, nodes, edges } : null;

    const profiles = resolveActiveProfilesArg(activeProfile, activeProfiles);
    const verifiedIdSet = new Set((Array.isArray(highlights) ? highlights : []).map((h) => String(h.id)));
    let droppedConnections = 0;

    const validateItems = (rawItems) => {
      const valid = [];
      let dropped = 0;
      for (const item of Array.isArray(rawItems) ? rawItems : []) {
        if (!item || typeof item !== "object") continue;
        const text = String(item.text || "").replace(/\s+/g, " ").trim();
        if (!text) {
          dropped++;
          continue;
        }
        const refs = Array.isArray(item.highlightIds) ? item.highlightIds : [];
        const validIds = [];
        for (const r of refs) {
          const idStr = String(r || "").trim();
          if (verifiedIdSet.has(idStr) && !validIds.includes(idStr)) {
            validIds.push(idStr);
          }
        }
        if (!validIds.length) {
          dropped++;
          continue;
        }
        const lens = String(item.lens || "Project Lens").replace(/\s+/g, " ").trim().slice(0, 64) || "Project Lens";
        valid.push({ lens, text, highlightIds: validIds });
      }
      droppedConnections += dropped;
      return { valid, dropped };
    };

    const projectConnectionsList = [];
    const objectiveDiagnostics = [];

    if (profiles.length) {
      const rawBlocks = Array.isArray(obj.objectiveBlocks) ? obj.objectiveBlocks : [];
      const legacyItems = Array.isArray(obj.projectConnections) ? obj.projectConnections : [];

      for (let idx = 0; idx < profiles.length; idx++) {
        const prof = profiles[idx];
        let matchedBlock = rawBlocks.find(
          (b) => b && String(b.profileId || "").trim() === prof.id
        );
        if (!matchedBlock && rawBlocks.length === profiles.length && rawBlocks[idx]) {
          matchedBlock = rawBlocks[idx];
        }
        const rawItems = matchedBlock && Array.isArray(matchedBlock.items)
          ? matchedBlock.items
          : idx === 0 && legacyItems.length
          ? legacyItems
          : [];
        const { valid, dropped } = validateItems(rawItems);
        objectiveDiagnostics.push({
          profileId: prof.id,
          projectTitle: prof.name,
          color: prof.color,
          kept: valid.length,
          dropped,
        });
        if (valid.length) {
          projectConnectionsList.push({
            profileId: prof.id,
            projectTitle: prof.name,
            color: prof.color,
            items: valid,
          });
        }
      }
    }

    const projectConnections = projectConnectionsList[0] || null;
    return {
      thesis,
      diagram,
      projectConnections,
      projectConnectionsList,
      droppedConnections,
      objectiveDiagnostics,
    };
  }

  // ── Formatters & Utilities ────────────────────────────────────────────────

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeMd(s) {
    return String(s || "").replace(/([\\`*_{}\[\]()#+\-.!|>])/g, "\\$1");
  }

  function sanitizeFileName(name) {
    return String(name || "Summary")
      .replace(/[\\/:*?"<>|#^[\]]+/g, "-")
      .replace(/\s+/g, " ")
      .trim() || "Summary";
  }

  const SUMMARY_START = "<!-- TNT_AI_SUMMARY_START -->";
  const SUMMARY_END = "<!-- TNT_AI_SUMMARY_END -->";
  const VISUAL_BOOK_LINK_START = "<!-- TNT_VISUAL_BOOK_LINK_START -->";
  const VISUAL_BOOK_LINK_END = "<!-- TNT_VISUAL_BOOK_LINK_END -->";

  function upsertVisualBookLinkBanner(doc, bannerContent) {
    const s = String(doc || "");
    const block = `${VISUAL_BOOK_LINK_START}\n${String(bannerContent || "").trim()}\n${VISUAL_BOOK_LINK_END}`;
    const startIdx = s.indexOf(VISUAL_BOOK_LINK_START);
    const endIdx = s.indexOf(VISUAL_BOOK_LINK_END);
    if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
      return s.slice(0, startIdx) + block + s.slice(endIdx + VISUAL_BOOK_LINK_END.length);
    }
    const fm = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(s);
    if (fm) {
      const rest = s.slice(fm[0].length).replace(/^\r?\n+/, "");
      return `${fm[0]}\n${block}\n\n${rest}`;
    }
    return s ? `${block}\n\n${s}` : `${block}\n`;
  }

  function dedupeHighlightsByPage(highlights) {
    const out = [];
    const seen = new Set();
    for (const h of Array.isArray(highlights) ? highlights : []) {
      if (!h) continue;
      const key = String(h.pageLabel != null && String(h.pageLabel).trim() !== "" ? h.pageLabel : (h.pageIndex || 0) + 1);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(h);
    }
    return out;
  }

  function buildObsidianTaxonomyKeyBlock(taxonomy, includeSet = null) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s.enabled !== false && (!includeSet || includeSet.has(String(s.num)))
    );
    if (!slots.length) return "";
    const lines = [
      "> [!info]- 🎨 Color Taxonomy Key",
      "> | Slot | Color | Meaning |",
      "> | :---: | :--- | :--- |",
    ];
    for (const s of slots) {
      const hex = validHex(s.hex, "#888888");
      const name = String(s.name || `Slot ${s.num}`).replace(/\|/g, "/");
      const label = String(s.label || "").replace(/\|/g, "/");
      lines.push(`> | \`${s.num}\` | ${formatSlotDotHTML(hex)} **${name}** (\`${hex}\`) | ${label} |`);
    }
    return lines.join("\n");
  }

  function buildObsidianObjectiveBriefBlocks(profiles) {
    const list = normalizeResearchProfiles(profiles).filter(
      (p) => p.enabled !== false && !p.archived && (p.objective || p.contextBrief || p.lensEntries.length)
    );
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const calloutType = i === 0 ? "tnt-objective" : `tnt-objective-${i + 1}`;
      const lines = [`> [!${calloutType}]- 📋 Research Objective Brief — ${p.name}`];
      if (p.objective) lines.push(`> **Overarching Framework / Goal:** ${p.objective}`);
      if (p.contextBrief) {
        lines.push(">", `> **Primed Framework Brief:** ${p.contextBrief.replace(/\r?\n+/g, " ")}`);
      }
      if (p.lensEntries.length) {
        lines.push(">", "> **Analytical Lenses:**");
        for (const l of p.lensEntries) {
          lines.push(l.description ? `> - **${l.name}:** ${l.description}` : `> - **${l.name}**`);
        }
      }
      if (p.sources.length) {
        const srcNames = p.sources.map((s) => s.title || s.path || s.key).filter(Boolean);
        if (srcNames.length) lines.push(">", `> **Context Sources:** ${srcNames.join(" · ")}`);
      }
      out.push(lines.join("\n"));
    }
    return out;
  }

  function buildZoteroTaxonomyKeyHTML(taxonomy, includeSet = null) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s.enabled !== false && (!includeSet || includeSet.has(String(s.num)))
    );
    if (!slots.length) return "";
    const rows = slots.map((s) => {
      const hex = validHex(s.hex, "#888888");
      const bg = `${hex.toLowerCase() === "#ffffff" ? "#999999" : hex.toLowerCase()}30`;
      const name = s.name || `Slot ${s.num}`;
      const meaning = s.label ? ` — ${escapeHtml(s.label)}` : "";
      return `<li><p><span style="background-color: ${escapeHtml(bg)}">${formatSlotDotHTML(hex, { includeClass: false })} <span style="color: ${escapeHtml(hex)}"><strong>${escapeHtml(name)}</strong></span></span> <code>${escapeHtml(hex)}</code>${meaning}</p></li>`;
    });
    return `<blockquote><h2>🎨 Color Taxonomy Key</h2><ul>${rows.join("")}</ul></blockquote>`;
  }

  function buildZoteroObjectiveBriefHTML(profiles) {
    const list = normalizeResearchProfiles(profiles).filter(
      (p) => p.enabled !== false && !p.archived && (p.objective || p.contextBrief || p.lensEntries.length)
    );
    const blocks = [];
    for (const p of list) {
      const hex = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
      const bg = `${hex.toLowerCase() === "#ffffff" ? "#999999" : hex.toLowerCase()}30`;
      const inner = [
        `<blockquote><h2><span style="background-color: ${escapeHtml(bg)}"><span style="color: ${escapeHtml(hex)}">📋 Research Objective Brief — ${escapeHtml(p.name)}</span></span></h2>`,
      ];
      if (p.objective) inner.push(`<p><strong>Overarching Framework / Goal:</strong> ${escapeHtml(p.objective)}</p>`);
      if (p.contextBrief) inner.push(`<p><strong>Primed Framework Brief:</strong> ${escapeHtml(p.contextBrief)}</p>`);
      if (p.lensEntries.length) {
        const lRows = p.lensEntries.map((l) =>
          l.description
            ? `<li><p><strong>${escapeHtml(l.name)}:</strong> ${escapeHtml(l.description)}</p></li>`
            : `<li><p><strong>${escapeHtml(l.name)}</strong></p></li>`
        );
        inner.push(`<p><strong>Analytical Lenses:</strong></p><ul>${lRows.join("")}</ul>`);
      }
      if (p.sources.length) {
        const srcNames = p.sources.map((s) => s.title || s.path || s.key).filter(Boolean);
        if (srcNames.length) inner.push(`<p><strong>Context Sources:</strong> ${escapeHtml(srcNames.join(" · "))}</p>`);
      }
      inner.push("</blockquote>");
      blocks.push(inner.join(""));
    }
    return blocks.join("");
  }

  function formatObsidianSummary(
    plan,
    taxonomy,
    {
      title = "Document",
      linkFor = null,
      provider = "",
      model = "",
      dateISO = "",
      includeSlots = null,
      projectConnections = null,
      projectConnectionsList = null,
      visualLinks = null,
      includeTaxonomyKey = "off",
      includeObjectiveBrief = "off",
      activeProfiles = null,
      audit = null,
    } = {}
  ) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : []);
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHighlights = (plan.highlights || []).filter(
      (h) => !includeSet || includeSet.has(String(h.slot))
    );
    const byId = new Map(filteredHighlights.map((h) => [h.id, h]));

    const mkLink = (h) => {
      if (typeof linkFor === "function") return linkFor(h);
      return `p. ${h.pageLabel}`;
    };

    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const metaParts = [];
    if (provider) metaParts.push(provider);
    if (model) metaParts.push(model);
    metaParts.push(dateStr);
    metaParts.push(`${filteredHighlights.length} verified`);
    metaParts.push(`${(plan.skipped || []).length} skipped`);
    if (audit && audit.summaryBadge) metaParts.push(audit.summaryBadge);
    metaParts.push("AI first pass: verify before citing");

    const validVisualLinks = (Array.isArray(visualLinks) ? visualLinks : [])
      .map((v) => {
        if (!v || typeof v !== "object") return "";
        if (v.markdownLink && String(v.markdownLink).trim()) return String(v.markdownLink).trim();
        if (v.url && String(v.url).trim()) {
          const lbl = String(v.label || "Visual Output").trim();
          return `[${lbl}](${String(v.url).trim()})`;
        }
        return "";
      })
      .filter(Boolean);

    const headerLines = [
      `> [!info] 📊 AI Taxonomy Summary — ${title}`,
      `> ${metaParts.join(" · ")}`,
    ];
    if (validVisualLinks.length) {
      headerLines.push(`> **Visual Outputs:** ${validVisualLinks.join(" · ")}`);
    }

    const keyPos = String(includeTaxonomyKey || "off").toLowerCase();
    const briefPos = String(includeObjectiveBrief || "off").toLowerCase();
    const taxKeyBlock = keyPos === "top" || keyPos === "bottom" ? buildObsidianTaxonomyKeyBlock(taxonomy, includeSet) : "";
    const briefBlocks = briefPos === "top" || briefPos === "bottom" ? buildObsidianObjectiveBriefBlocks(activeProfiles) : [];

    const blocks = [
      SUMMARY_START,
      headerLines.join("\n"),
    ];
    if (keyPos === "top" && taxKeyBlock) blocks.push(taxKeyBlock);
    if (briefPos === "top" && briefBlocks.length) blocks.push(...briefBlocks);

    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan.takeaways || []).filter((t) => {
        if (String(t.slot) !== String(s.num)) return false;
        return (t.highlightIds || []).some((id) => byId.has(id));
      });

      const headingLabel = s.label ? `${s.name} — ${s.label}` : s.name;
      const normHex = validHex(s.hex, "#FFD400");
      const lines = [
        `> [!tnt-${s.num}]+ ${formatSlotDotHTML(normHex)} ${headingLabel} (${slotHl.length})`,
      ];

      if (slotTw.length) {
        lines.push("> **Takeaways**");
        for (const tw of slotTw) {
          const uniqHl = dedupeHighlightsByPage((tw.highlightIds || []).map((id) => byId.get(id)).filter(Boolean));
          const links = uniqHl.map((h) => mkLink(h));
          const suffix = links.length ? ` (${links.join(", ")})` : "";
          lines.push(`> - ${tw.text}${suffix}`);
        }
        lines.push(">");
      }

      lines.push("> **Verified passages**");
      for (const h of slotHl) {
        lines.push(`> - "${h.text}" — ${mkLink(h)}`);
        if (h.reason) {
          lines.push(`>   - *[AI] ${h.reason}*`);
        }
      }

      blocks.push(lines.join("\n"));
    }

    const rawObjList =
      Array.isArray(projectConnectionsList) && projectConnectionsList.length
        ? projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : projectConnections || (plan && plan.projectConnections)
        ? [projectConnections || (plan && plan.projectConnections)]
        : [];

    for (let oIdx = 0; oIdx < rawObjList.length; oIdx++) {
      const projConn = rawObjList[oIdx];
      if (!projConn || !Array.isArray(projConn.items) || !projConn.items.length) continue;
      const validItems = projConn.items
        .map((it) => {
          const uniqHl = dedupeHighlightsByPage(
            (Array.isArray(it.highlightIds) ? it.highlightIds : []).map((id) => byId.get(id)).filter(Boolean)
          );
          const validLinks = uniqHl.map((h) => mkLink(h));
          if (!validLinks.length) return null;
          return { lens: it.lens || "Project Lens", text: it.text, links: validLinks };
        })
        .filter(Boolean);
      if (validItems.length) {
        const pTitle = String(projConn.projectTitle || "Research Objectives").trim();
        const calloutType = oIdx === 0 ? "tnt-objective" : `tnt-objective-${oIdx + 1}`;
        const objLines = [`> [!${calloutType}]+ 🎯 Why It Matters — ${pTitle}`];
        for (const item of validItems) {
          objLines.push(`> - **${item.lens}:** ${item.text} (${item.links.join(", ")})`);
        }
        blocks.push(objLines.join("\n"));
      }
    }

    if (briefPos === "bottom" && briefBlocks.length) blocks.push(...briefBlocks);
    if (keyPos === "bottom" && taxKeyBlock) blocks.push(taxKeyBlock);

    blocks.push(SUMMARY_END);
    return blocks.join("\n\n");
  }

  function upsertSummaryBlock(doc, block) {
    const s = String(doc || "");
    const startIdx = s.indexOf(SUMMARY_START);
    const endIdx = s.indexOf(SUMMARY_END);
    if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
      return null;
    }
    return s.slice(0, startIdx) + block + s.slice(endIdx + SUMMARY_END.length);
  }

  function formatZoteroSummaryHTML(
    plan,
    taxonomy,
    {
      title = "Document",
      linkFor = null,
      provider = "",
      model = "",
      dateISO = "",
      includeSlots = null,
      projectConnections = null,
      projectConnectionsList = null,
      visualLinks = null,
      includeTaxonomyKey = "off",
      includeObjectiveBrief = "off",
      activeProfiles = null,
      audit = null,
    } = {}
  ) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : []);
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHighlights = (plan.highlights || []).filter(
      (h) => !includeSet || includeSet.has(String(h.slot))
    );
    const byId = new Map(filteredHighlights.map((h) => [h.id, h]));

    const mkHref = (h) => (typeof linkFor === "function" ? linkFor(h) : "");

    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const metaParts = [];
    if (provider) metaParts.push(provider);
    if (model) metaParts.push(model);
    metaParts.push(dateStr);
    metaParts.push(`${filteredHighlights.length} verified`);
    metaParts.push(`${(plan.skipped || []).length} skipped`);
    if (audit && audit.summaryBadge) metaParts.push(audit.summaryBadge);
    metaParts.push("AI first pass: verify before citing");

    const parts = [
      `<div data-schema-version="9">`,
      `<h1>📊 AI Taxonomy Summary — ${escapeHtml(title)}</h1>`,
      `<p>${escapeHtml(metaParts.join(" · "))}</p>`,
    ];

    const validVisualLinks = (Array.isArray(visualLinks) ? visualLinks : [])
      .filter((v) => v && typeof v === "object" && (v.href || v.url))
      .map((v) => {
        const href = String(v.href || v.url).trim();
        const label = String(v.label || "Visual Output").trim();
        return `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
      });
    if (validVisualLinks.length) {
      parts.push(`<p><strong>🎨 Visual Outputs:</strong> ${validVisualLinks.join(" · ")}</p>`);
    }

    const keyPos = String(includeTaxonomyKey || "off").toLowerCase();
    const briefPos = String(includeObjectiveBrief || "off").toLowerCase();
    const taxKeyHtml = keyPos === "top" || keyPos === "bottom" ? buildZoteroTaxonomyKeyHTML(taxonomy, includeSet) : "";
    const briefHtml = briefPos === "top" || briefPos === "bottom" ? buildZoteroObjectiveBriefHTML(activeProfiles) : "";

    if (keyPos === "top" && taxKeyHtml) parts.push(taxKeyHtml);
    if (briefPos === "top" && briefHtml) parts.push(briefHtml);

    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan.takeaways || []).filter((t) => {
        if (String(t.slot) !== String(s.num)) return false;
        return (t.highlightIds || []).some((id) => byId.has(id));
      });

      const headingLabel = s.label ? `${s.name} — ${s.label}` : s.name;
      const normHex = validHex(s.hex, "#FFD400");
      const hexLower = normHex.toLowerCase();
      const bannerBg = `${hexLower === "#ffffff" ? "#999999" : hexLower}30`;
      parts.push(
        `<blockquote><h2><span style="background-color: ${escapeHtml(bannerBg)}">${formatSlotDotHTML(normHex, { includeClass: false })} <span style="color: ${escapeHtml(normHex)}">${escapeHtml(headingLabel)} (${slotHl.length})</span></span></h2>`
      );

      if (slotTw.length) {
        parts.push("<ul>");
        for (const tw of slotTw) {
          const uniqHl = dedupeHighlightsByPage((tw.highlightIds || []).map((id) => byId.get(id)).filter(Boolean));
          const refLinks = uniqHl.map((h) => {
            const href = mkHref(h);
            const lbl = `(p. ${escapeHtml(h.pageLabel)})`;
            return href ? `<a href="${escapeHtml(href)}">${lbl}</a>` : lbl;
          });
          const suffix = refLinks.length ? ` ${refLinks.join(" ")}` : "";
          parts.push(`<li><p><strong>Takeaway:</strong> ${escapeHtml(tw.text)}${suffix}</p></li>`);
        }
        parts.push("</ul>");
      }

      parts.push("<ul>");
      for (const h of slotHl) {
        const href = mkHref(h);
        const pageTag = href
          ? `<a href="${escapeHtml(href)}">(p. ${escapeHtml(h.pageLabel)})</a>`
          : `(p. ${escapeHtml(h.pageLabel)})`;
        const reasonBlock = h.reason ? `<ul><li><p><em>[AI]</em> ${escapeHtml(h.reason)}</p></li></ul>` : "";
        parts.push(`<li><p>“${escapeHtml(h.text)}” ${pageTag}</p>${reasonBlock}</li>`);
      }
      parts.push("</ul></blockquote>");
    }

    const rawObjList =
      Array.isArray(projectConnectionsList) && projectConnectionsList.length
        ? projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : projectConnections || (plan && plan.projectConnections)
        ? [projectConnections || (plan && plan.projectConnections)]
        : [];

    for (const projConn of rawObjList) {
      if (!projConn || !Array.isArray(projConn.items) || !projConn.items.length) continue;
      const validItems = projConn.items
        .map((it) => {
          const uniqHl = dedupeHighlightsByPage(
            (Array.isArray(it.highlightIds) ? it.highlightIds : []).map((id) => byId.get(id)).filter(Boolean)
          );
          const refLinks = uniqHl.map((h) => {
            const href = mkHref(h);
            const lbl = `(p. ${escapeHtml(h.pageLabel)})`;
            return href ? `<a href="${escapeHtml(href)}">${lbl}</a>` : lbl;
          });
          if (!refLinks.length) return null;
          return { lens: it.lens || "Project Lens", text: it.text, refLinks };
        })
        .filter(Boolean);
      if (validItems.length) {
        const pTitle = String(projConn.projectTitle || "Research Objectives").trim();
        const objHex = validHex(projConn.color, DEFAULT_OBJECTIVE_COLOR);
        const objLower = objHex.toLowerCase();
        const objBg = `${objLower === "#ffffff" ? "#999999" : objLower}30`;
        parts.push(
          `<blockquote><h2><span style="background-color: ${escapeHtml(objBg)}"><span style="color: ${escapeHtml(objHex)}">🎯 Why It Matters — ${escapeHtml(pTitle)}</span></span></h2><ul>`
        );
        for (const item of validItems) {
          parts.push(
            `<li><p><strong>${escapeHtml(item.lens)}:</strong> ${escapeHtml(item.text)} ${item.refLinks.join(" ")}</p></li>`
          );
        }
        parts.push("</ul></blockquote>");
      }
    }

    if (briefPos === "bottom" && briefHtml) parts.push(briefHtml);
    if (keyPos === "bottom" && taxKeyHtml) parts.push(taxKeyHtml);

    parts.push("</div>");
    return parts.join("");
  }

  // ── Round-Trippable Codebooks, Research Objectives, Methodology Packs & Reports ─

  function unescapeHtmlLoose(s) {
    return String(s || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6]|pre|code)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  }

  function extractTaggedJsonBlock(rawText, tagNames) {
    const raw = String(rawText || "");
    const candidates = [raw];
    if (/<[a-z][^>]*>/i.test(raw)) {
      candidates.push(unescapeHtmlLoose(raw));
    }
    const tags = Array.isArray(tagNames) ? tagNames : [tagNames];
    for (const text of candidates) {
      for (const tag of tags) {
        const escTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // 1. HTML comment marker <!-- TAG_START --> ... <!-- TAG_END -->
        const cmRe = new RegExp(`<!--\\s*${escTag}\\s*-->([\\s\\S]*?)<!--\\s*\\/${escTag}\\s*-->`, "i");
        const cm = cmRe.exec(text);
        if (cm) {
          const inner = cm[1].replace(/^[\s\S]*?```(?:json)?\s*/i, "").replace(/\s*```[\s\S]*$/, "").trim();
          try {
            return JSON.parse(inner);
          } catch (_) {}
        }
        // 2. Fenced code block right after tag label (e.g. inside <details><summary>...tag...</summary>)
        const detRe = new RegExp(`${escTag}[\\s\\S]{0,160}?\`\`\`(?:json)?\\s*([\\s\\S]*?)\\s*\`\`\``, "i");
        const dm = detRe.exec(text);
        if (dm) {
          try {
            return JSON.parse(dm[1].trim());
          } catch (_) {}
        }
      }
      // 3. Any fenced json block whose parsed object carries a matching schema field
      const fenceRe = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi;
      let fm;
      while ((fm = fenceRe.exec(text)) !== null) {
        try {
          const obj = JSON.parse(fm[1]);
          if (obj && typeof obj === "object") {
            const sch = String(obj.schema || obj.tpt_schema || "").toLowerCase();
            if (!tags.length || tags.some((t) => sch === t.toLowerCase()) || obj.palette || obj.slots || obj.objectives || obj.objective) {
              return obj;
            }
          }
        } catch (_) {}
      }
    }
    return null;
  }

  function formatTaxonomyCodebookMD(taxonomy, { title = "Semantic Color Taxonomy Codebook", dateISO = "", softSlot = null } = {}) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : Array.isArray(taxonomy) ? taxonomy : DEFAULT_SLOTS);
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const payload = buildPaletteJSON(slots);
    payload.schema = "tnt-palette-v1";
    // Include enabled flags cleanly for Note-Taker 1.4+ compatibility
    for (const s of slots) {
      if (payload.slots[String(s.num)]) {
        payload.slots[String(s.num)].enabled = s.enabled !== false;
      }
    }
    if (softSlot && typeof softSlot === "object" && validHex(softSlot.hex, "")) {
      payload.softSlot = {
        hex: validHex(softSlot.hex, "#8E939A"),
        name: String(softSlot.name || "Soft Gray").trim(),
        label: String(softSlot.label || "Subtle / Default Gray").trim(),
        enabled: softSlot.enabled !== false,
      };
    }

    const lines = [
      "---",
      'tpt_schema: "tnt-palette-v1"',
      `title: "${String(title).replace(/"/g, '\\"')}"`,
      `updated: "${dateStr}"`,
      "tags:",
      "  - taxonomy-codebook",
      "  - taxonomy-notetaker",
      "---",
      "",
      `# 🎨 ${title}`,
      "",
      `> Shareable semantic color palette exported on ${dateStr}. Import directly into **Taxonomy Note-Taker** or **Taxonomy PDF Triage** (Obsidian or Zotero).`,
      "",
      "| Slot | Color | Hex | Meaning / Semantic Role | Active |",
      "| :---: | :--- | :---: | :--- | :---: |",
    ];
    for (const s of slots) {
      if (!s || !/^[1-9]$/.test(String(s.num))) continue;
      const hex = validHex(s.hex, "#888888");
      const name = String(s.name || `Slot ${s.num}`).replace(/\|/g, "/");
      const label = String(s.label || "").replace(/\|/g, "/");
      lines.push(`| \`${s.num}\` | ${formatSlotDotHTML(hex)} **${name}** | \`${hex}\` | ${label} | ${s.enabled !== false ? "✅" : "⬜"} |`);
    }
    if (payload.softSlot) {
      lines.push(
        `| \`soft\` | ${formatSlotDotHTML(payload.softSlot.hex)} **${payload.softSlot.name.replace(/\|/g, "/")}** | \`${payload.softSlot.hex}\` | ${payload.softSlot.label.replace(/\|/g, "/")} | ${payload.softSlot.enabled ? "✅" : "⬜"} |`
      );
    }
    lines.push(
      "",
      "<details>",
      "<summary>Machine-Readable Palette (tnt-palette-v1 — do not delete if re-importing)</summary>",
      "",
      "```json",
      JSON.stringify(payload, null, 2),
      "```",
      "",
      "</details>",
      ""
    );
    return lines.join("\n");
  }

  function paletteObjToSlotsArray(palObj) {
    const map = parsePaletteJSON(palObj);
    const src = palObj && palObj.slots && typeof palObj.slots === "object" ? palObj.slots : palObj;
    const arr = [];
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      if (!map[k]) continue;
      const rawEntry = Array.isArray(src) ? src.find((x) => x && String(x.num) === k) : src && src[k];
      const enabled = rawEntry && typeof rawEntry.enabled === "boolean" ? rawEntry.enabled : true;
      arr.push({
        num: k,
        hex: map[k].hex,
        name: map[k].name,
        label: map[k].label,
        emoji: nearestEmoji(map[k].hex),
        enabled,
      });
    }
    return { slots: arr, slotsMap: map, raw: palObj };
  }

  function parseTaxonomyCodebookMD(rawText) {
    const s = String(rawText || "").trim();
    if (!s) throw new Error("Empty taxonomy input");

    // 1. Direct JSON object
    if (s.startsWith("{")) {
      const obj = JSON.parse(s);
      const pal = obj.palette && obj.palette.slots ? obj.palette : obj;
      return paletteObjToSlotsArray(pal);
    }

    // 2. Embedded machine-readable JSON block inside Markdown / Methodology Pack / Report / HTML note
    const embedded = extractTaggedJsonBlock(s, ["tnt-palette-v1", "tpt-methodology-pack-v1"]);
    if (embedded) {
      const palObj = embedded.palette && embedded.palette.slots ? embedded.palette : embedded;
      if (palObj && palObj.slots) {
        return paletteObjToSlotsArray(palObj);
      }
    }

    // 3. Fallback: parse human-readable Markdown legend table rows containing hex codes
    const plain = /<[a-z][^>]*>/i.test(s) ? unescapeHtmlLoose(s) : s;
    const rows = [];
    for (const line of plain.split(/\r?\n/)) {
      if (!line.trim().startsWith("|")) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 3) continue;
      const numMatch = /^`?([1-9])`?$/.exec(cells[0]);
      if (!numMatch) continue;
      const hexMatch = /#[0-9a-f]{6}/i.exec(cells.join(" "));
      if (!hexMatch) continue;
      const num = numMatch[1];
      const hex = validHex(hexMatch[0], "");
      const nameCell = cells[1]
        .replace(/<[^>]+>/g, "")
        .replace(/`#[0-9a-f]{6}`|\(#[0-9a-f]{6}\)/gi, "")
        .replace(/\*\*/g, "")
        .replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u25CF\u25CB\u25AA\u25AB\u2022\uFE0F\s]+/u, "")
        .replace(/^[^\w]+/, "")
        .trim();
      const meaningCell = (cells.length >= 4 && !/^`?#[0-9a-f]{6}`?$/i.test(cells[3]) ? cells[3] : cells[2] || "")
        .replace(/`#[0-9a-f]{6}`/gi, "")
        .trim();
      const activeCell = cells[cells.length - 1] || "";
      const enabled = !/^(?:⬜|no|false|off|disabled)$/i.test(activeCell);
      rows.push({ num, hex, name: nameCell || `Slot ${num}`, label: meaningCell, emoji: nearestEmoji(hex), enabled });
    }
    if (rows.length) {
      return { slots: rows, raw: buildPaletteJSON(rows) };
    }
    throw new Error("No valid Taxonomy Palette JSON or Markdown codebook table found");
  }

  function formatResearchObjectiveMD(profile, { dateISO = "" } = {}) {
    const norm = normalizeResearchProfiles([profile])[0];
    if (!norm) throw new Error("Invalid research objective profile");
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const machine = {
      schema: "research-objective-v1",
      version: 1,
      objective: {
        id: norm.id,
        name: norm.name,
        enabled: norm.enabled,
        archived: norm.archived,
        color: norm.color,
        objective: norm.objective,
        contextBrief: norm.contextBrief,
        lensEntries: norm.lensEntries,
        lenses: norm.lenses,
        sources: norm.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      },
    };

    const lines = [
      "---",
      'tpt_schema: "research-objective-v1"',
      `id: "${norm.id.replace(/"/g, '\\"')}"`,
      `name: "${norm.name.replace(/"/g, '\\"')}"`,
      `color: "${norm.color}"`,
      `updated: "${dateStr}"`,
      "tags:",
      "  - research-objective",
      "  - taxonomy-triage",
      "---",
      "",
      `# 🎯 Research Objective — ${norm.name}`,
      "",
      `> **Color:** \`${norm.color}\` · **Lenses:** ${norm.lensEntries.length} · **Updated:** ${dateStr}`,
      "",
    ];
    if (norm.objective) {
      lines.push("## Overarching Framework / Goal", "", norm.objective, "");
    }
    if (norm.lensEntries.length) {
      lines.push("## Analytical Lenses", "");
      for (const l of norm.lensEntries) {
        lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
      }
      lines.push("");
    }
    if (norm.contextBrief) {
      lines.push("## Primed Framework Brief", "", norm.contextBrief, "");
    }
    if (norm.sources.length) {
      lines.push("## Context Sources", "");
      for (const s of norm.sources) {
        lines.push(`- ${s.title || s.path || s.key}${s.kind ? ` *(${s.kind})*` : ""}`);
      }
      lines.push("");
    }
    lines.push(
      "<details>",
      "<summary>Machine-Readable Objective (research-objective-v1 — reloadable in Obsidian & Zotero)</summary>",
      "",
      "```json",
      JSON.stringify(machine, null, 2),
      "```",
      "",
      "</details>",
      ""
    );
    return lines.join("\n");
  }

  function formatResearchObjectiveHTML(profile, { dateISO = "" } = {}) {
    const norm = normalizeResearchProfiles([profile])[0];
    if (!norm) throw new Error("Invalid research objective profile");
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const hex = validHex(norm.color, DEFAULT_OBJECTIVE_COLOR);
    const bg = `${hex.toLowerCase() === "#ffffff" ? "#999999" : hex.toLowerCase()}30`;
    const machine = {
      schema: "research-objective-v1",
      version: 1,
      objective: {
        id: norm.id,
        name: norm.name,
        enabled: norm.enabled,
        archived: norm.archived,
        color: norm.color,
        objective: norm.objective,
        contextBrief: norm.contextBrief,
        lensEntries: norm.lensEntries,
        lenses: norm.lenses,
        sources: norm.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      },
    };
    const parts = [
      `<div data-schema-version="9">`,
      `<h1><span style="background-color: ${escapeHtml(bg)}"><span style="color: ${escapeHtml(hex)}">🎯 Research Objective — ${escapeHtml(norm.name)}</span></span></h1>`,
      `<p><strong>Color:</strong> <code>${escapeHtml(hex)}</code> · <strong>Lenses:</strong> ${norm.lensEntries.length} · <strong>Updated:</strong> ${escapeHtml(dateStr)}</p>`,
    ];
    if (norm.objective) parts.push(`<h2>Overarching Framework / Goal</h2><p>${escapeHtml(norm.objective)}</p>`);
    if (norm.lensEntries.length) {
      const lis = norm.lensEntries.map((l) =>
        l.description
          ? `<li><p><strong>${escapeHtml(l.name)}:</strong> ${escapeHtml(l.description)}</p></li>`
          : `<li><p><strong>${escapeHtml(l.name)}</strong></p></li>`
      );
      parts.push(`<h2>Analytical Lenses</h2><ul>${lis.join("")}</ul>`);
    }
    if (norm.contextBrief) parts.push(`<h2>Primed Framework Brief</h2><p>${escapeHtml(norm.contextBrief)}</p>`);
    if (norm.sources.length) {
      const slis = norm.sources.map((s) => `<li><p>${escapeHtml(s.title || s.path || s.key)}</p></li>`);
      parts.push(`<h2>Context Sources</h2><ul>${slis.join("")}</ul>`);
    }
    parts.push(
      `<hr/><p><em>Machine-Readable Objective (research-objective-v1 — reloadable via Taxonomy PDF Triage Import):</em></p>`,
      `<pre><code>${escapeHtml(JSON.stringify(machine, null, 2))}</code></pre>`,
      `</div>`
    );
    return parts.join("");
  }

  function parseResearchObjectiveMD(rawText) {
    const pack = parseMethodologyPack(rawText);
    if (!pack.objectives || !pack.objectives.length) {
      throw new Error("No Research Objective found in input");
    }
    return pack.objectives;
  }

  function formatMethodologyPackMD({ taxonomy = null, profiles = [], title = "Research Methodology Pack (Taxonomy & Objectives)", dateISO = "" } = {}) {
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const normSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : Array.isArray(taxonomy) ? taxonomy : DEFAULT_SLOTS);
    const normProfs = normalizeResearchProfiles(profiles);
    const palPayload = buildPaletteJSON(normSlots);
    for (const s of normSlots) {
      if (palPayload.slots[String(s.num)]) {
        palPayload.slots[String(s.num)].enabled = s.enabled !== false;
      }
    }
    const machine = {
      schema: "tpt-methodology-pack-v1",
      version: 1,
      title,
      updated: dateStr,
      palette: palPayload,
      objectives: normProfs.map((p) => ({
        id: p.id,
        name: p.name,
        enabled: p.enabled,
        archived: p.archived,
        color: p.color,
        objective: p.objective,
        contextBrief: p.contextBrief,
        lensEntries: p.lensEntries,
        lenses: p.lenses,
        sources: p.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      })),
    };

    const lines = [
      "---",
      'tpt_schema: "tpt-methodology-pack-v1"',
      `title: "${String(title).replace(/"/g, '\\"')}"`,
      `updated: "${dateStr}"`,
      `objectives_count: ${normProfs.length}`,
      "tags:",
      "  - methodology-pack",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📦 ${title}`,
      "",
      `> Exported ${dateStr} · **${normSlots.filter((s) => s.enabled !== false).length}** active taxonomy categories · **${normProfs.length}** research objective${normProfs.length === 1 ? "" : "s"}. Re-import into **Taxonomy PDF Triage** (Full Pack, Objectives Only, or Taxonomy Only) or **Taxonomy Note-Taker** (Taxonomy Only).`,
      "",
      "## 1. Color Taxonomy Codebook",
      "",
      "| Slot | Color | Hex | Meaning / Semantic Role | Active |",
      "| :---: | :--- | :---: | :--- | :---: |",
    ];
    for (const s of normSlots) {
      if (!s || !/^[1-9]$/.test(String(s.num))) continue;
      const hex = validHex(s.hex, "#888888");
      lines.push(
        `| \`${s.num}\` | ${formatSlotDotHTML(hex)} **${String(s.name || "Slot " + s.num).replace(/\|/g, "/")}** | \`${hex}\` | ${String(s.label || "").replace(/\|/g, "/")} | ${s.enabled !== false ? "✅" : "⬜"} |`
      );
    }

    lines.push("", "## 2. Research Objectives & Analytical Lenses", "");
    if (!normProfs.length) {
      lines.push("*(No research objectives included.)*", "");
    } else {
      for (const p of normProfs) {
        lines.push(`### 🎯 ${p.name} (\`${p.color}\`${p.enabled ? "" : ", inactive"})`, "");
        if (p.objective) lines.push(`**Overarching Framework / Goal:** ${p.objective}`, "");
        if (p.lensEntries.length) {
          lines.push("**Analytical Lenses:**");
          for (const l of p.lensEntries) {
            lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
          }
          lines.push("");
        }
        if (p.contextBrief) lines.push("**Primed Framework Brief:**", "", p.contextBrief, "");
        if (p.sources.length) {
          lines.push(`**Context Sources:** ${p.sources.map((s) => s.title || s.path || s.key).filter(Boolean).join(" · ")}`, "");
        }
      }
    }

    lines.push(
      "<details>",
      "<summary>Machine-Readable Methodology Pack (tpt-methodology-pack-v1 — reloadable)</summary>",
      "",
      "```json",
      JSON.stringify(machine, null, 2),
      "```",
      "",
      "</details>",
      ""
    );
    return lines.join("\n");
  }

  function parseMethodologyPack(rawText) {
    const s = String(rawText || "").trim();
    if (!s) throw new Error("Empty import input");

    const parseJsonCandidate = (obj) => {
      if (!obj || typeof obj !== "object") return null;
      let palette = null;
      let objectives = [];
      let kind = "unknown";

      if (Array.isArray(obj)) {
        objectives = normalizeResearchProfiles(obj);
        kind = "objectives";
      } else {
        if (obj.palette && obj.palette.slots) {
          palette = paletteObjToSlotsArray(obj.palette);
        } else if (obj.slots && typeof obj.slots === "object") {
          palette = paletteObjToSlotsArray(obj);
        }
        if (Array.isArray(obj.objectives) && obj.objectives.length) {
          objectives = normalizeResearchProfiles(obj.objectives);
        } else if (Array.isArray(obj.researchProfiles) && obj.researchProfiles.length) {
          objectives = normalizeResearchProfiles(obj.researchProfiles);
        } else if (obj.objective && typeof obj.objective === "object" && (obj.objective.name || obj.objective.objective || obj.objective.contextBrief)) {
          objectives = normalizeResearchProfiles([obj.objective]);
        } else if (obj.name && (obj.objective || obj.contextBrief || Array.isArray(obj.lenses) || Array.isArray(obj.lensEntries))) {
          objectives = normalizeResearchProfiles([obj]);
        }
        if (palette && objectives.length) kind = "methodology-pack";
        else if (objectives.length) kind = "objectives";
        else if (palette) kind = "palette";
      }

      if (!palette && !objectives.length) return null;
      return { kind, palette, objectives, title: String(obj.title || (objectives[0] && objectives[0].name) || "").trim() };
    };

    // 1. Direct JSON
    if (s.startsWith("{") || s.startsWith("[")) {
      try {
        const res = parseJsonCandidate(JSON.parse(s));
        if (res) return res;
      } catch (_) {}
    }

    // 2. Embedded JSON block inside Markdown / HTML Zotero Note / Triage Report
    const plain = /<[a-z][^>]*>/i.test(s) ? unescapeHtmlLoose(s) : s;
    const embedded = extractTaggedJsonBlock(s, ["tpt-methodology-pack-v1", "research-objective-v1", "tnt-palette-v1"]);
    if (embedded) {
      const res = parseJsonCandidate(embedded);
      if (res) return res;
    }

    // 3. Also inspect any <pre><code>{...}</code></pre> block (Zotero HTML notes)
    const preRe = /<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi;
    let pm;
    while ((pm = preRe.exec(s)) !== null) {
      try {
        const res = parseJsonCandidate(JSON.parse(unescapeHtmlLoose(pm[1]).trim()));
        if (res) return res;
      } catch (_) {}
    }

    // 4. Fallback: parse human-authored Markdown Research Objective with YAML frontmatter + ## headings
    const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(plain);
    if (fmMatch || /^#\s+.*Research Objective/im.test(plain)) {
      const fm = fmMatch ? fmMatch[1] : "";
      const getFm = (k) => {
        const m = new RegExp(`^${k}:\\s*["']?([^"'\\r\\n]+)["']?\\s*$`, "im").exec(fm);
        return m ? m[1].trim() : "";
      };
      const nameFromH1 = /^#\s+(?:🎯\s*)?(?:Research Objective\s*[—-]\s*)?(.+)$/im.exec(plain);
      const name = getFm("name") || (nameFromH1 ? nameFromH1[1].trim() : "");
      const color = validHex(getFm("color"), DEFAULT_OBJECTIVE_COLOR);
      const id = getFm("id") || `prof_${Date.now().toString(36)}`;
      const section = (headingRe) => {
        const m = new RegExp(`^##\\s+${headingRe}[^\\r\\n]*\\r?\\n([\\s\\S]*?)(?=\\r?\\n##\\s+|\\r?\\n<details|$(?![\\r\\n]))`, "im").exec(plain);
        return m ? m[1].trim() : "";
      };
      const objective = section("(?:Overarching|Research Goal|Framework)");
      const contextBrief = section("(?:Primed Framework Brief|Framework Brief|Context Brief)");
      const lensSec = section("(?:Analytical Lenses|Lenses)");
      const lensLines = lensSec
        .split(/\r?\n/)
        .map((ln) => ln.replace(/^\s*[-*]\s+/, "").replace(/\*\*/g, "").trim())
        .filter(Boolean);
      const lensEntries = parseLensLines(lensLines);
      if (name && (objective || contextBrief || lensEntries.length)) {
        const prof = normalizeResearchProfiles([
          { id, name, enabled: true, color, objective, contextBrief, lensEntries, lenses: lensEntries.map((l) => l.name) },
        ]);
        return { kind: "objectives", palette: null, objectives: prof, title: name };
      }
    }

    // 5. Fallback: Markdown Taxonomy legend table
    try {
      const pal = parseTaxonomyCodebookMD(s);
      if (pal && pal.slots && pal.slots.length) {
        return { kind: "palette", palette: pal, objectives: [], title: "Taxonomy Codebook" };
      }
    } catch (_) {}

    throw new Error("Could not recognize a valid Methodology Pack, Research Objective, Triage Report, or Taxonomy Palette in the supplied text.");
  }

  function estimateBatchPreflight({
    itemCount = 0,
    pdfCount = 0,
    noteCount = 0,
    totalBytes = 0,
    pagesPerChunk = 4,
    provider = "gemini",
    model = "",
    isLocal = false,
    delayMs = 0,
    mode = "highlights+summary",
    activeProfileCount = 0,
  } = {}) {
    const nItems = Math.max(0, Number(itemCount) || (Number(pdfCount) + Number(noteCount)));
    const nPdf = Math.max(0, Number(pdfCount) || (noteCount ? 0 : nItems));
    const nNote = Math.max(0, Number(noteCount) || 0);
    const fmtDur = (sec) => {
      const s = Math.max(1, Math.round(sec));
      if (s >= 3600) return `~${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
      if (s >= 60) return `~${Math.floor(s / 60)}m ${s % 60}s`;
      return `~${s}s`;
    };
    const fmtTok = (t) => (t >= 1000000 ? `${(t / 1000000).toFixed(1)}M` : t >= 1000 ? `${(t / 1000).toFixed(1)}k` : String(t));

    if (!nItems) {
      return {
        itemCount: 0,
        estPages: 0,
        estChunks: 0,
        estInputTokens: 0,
        estOutputTokens: 0,
        estTotalTokens: 0,
        estSeconds: 0,
        estTimeLabel: "0s",
        costLabel: "$0",
        summaryText: "Pre-flight: 0 items selected",
      };
    }

    if (mode === "offline-visuals") {
      const sec = Math.max(2, nItems * 2);
      return {
        itemCount: nItems,
        estPages: 0,
        estChunks: 0,
        estInputTokens: 0,
        estOutputTokens: 0,
        estTotalTokens: 0,
        estSeconds: sec,
        estTimeLabel: fmtDur(sec),
        costLabel: "$0 (Offline)",
        summaryText: `⚡ Pre-flight: ${nItems} item${nItems === 1 ? "" : "s"} · 0 LLM tokens · ${fmtDur(sec)} · $0 (Offline)`,
      };
    }

    const ppc = Math.max(1, Number(pagesPerChunk) || 4);
    const avgPagesPerPdf =
      nPdf > 0 && totalBytes > 0
        ? Math.max(5, Math.min(45, Math.round(totalBytes / nPdf / 85000)))
        : 14;
    const estPages = nPdf * avgPagesPerPdf;
    const pdfChunks = nPdf > 0 ? nPdf * Math.max(1, Math.ceil(avgPagesPerPdf / ppc)) : 0;
    const noteChunks = nNote * 2;
    const isResynth = mode === "resynthesize-objectives";
    const pass1Chunks = isResynth ? 0 : pdfChunks + noteChunks;
    const needsPass2 = mode !== "inline-only" && (mode !== "summary" || activeProfileCount > 0);
    const pass2Calls = isResynth ? nItems : needsPass2 ? nItems : 0;

    const estInputTokens = pass1Chunks * 4800 + pass2Calls * (2200 + activeProfileCount * 600);
    const estOutputTokens = pass1Chunks * 1100 + pass2Calls * (900 + activeProfileCount * 350);
    const estTotalTokens = estInputTokens + estOutputTokens;

    const secPerChunk = isLocal ? 12 : 4.5;
    const secPerPass2 = isLocal ? 8 : 3.5;
    const pacingSec = Math.max(0, nItems - 1) * (Math.max(0, Number(delayMs) || 0) / 1000);
    const estSeconds = Math.max(3, Math.round(pass1Chunks * secPerChunk + pass2Calls * secPerPass2 + pacingSec));
    const estTimeLabel = fmtDur(estSeconds);

    let costLabel = "$0 (Local)";
    if (!isLocal) {
      const prov = String(provider || "").toLowerCase();
      const mod = String(model || "").toLowerCase();
      // Approximate blended $/1M rates (input/output)
      let inRate = 0.25;
      let outRate = 1.0;
      if (prov === "anthropic" || mod.includes("claude")) {
        inRate = mod.includes("opus") ? 15 : mod.includes("haiku") ? 0.8 : 3.0;
        outRate = mod.includes("opus") ? 75 : mod.includes("haiku") ? 4.0 : 15.0;
      } else if (prov === "gemini" || mod.includes("gemini")) {
        inRate = mod.includes("pro") || mod.includes("carbon") ? 1.25 : 0.15;
        outRate = mod.includes("pro") || mod.includes("carbon") ? 5.0 : 0.6;
      } else {
        inRate = 0.5;
        outRate = 1.5;
      }
      const usd = (estInputTokens / 1e6) * inRate + (estOutputTokens / 1e6) * outRate;
      costLabel = usd < 0.01 ? "<$0.01" : `~$${usd.toFixed(2)}`;
    }

    const scopeBit =
      nPdf > 0 && nNote > 0
        ? `${nPdf} PDF${nPdf === 1 ? "" : "s"} + ${nNote} note${nNote === 1 ? "" : "s"}`
        : nNote > 0
        ? `${nNote} note${nNote === 1 ? "" : "s"}`
        : `${nPdf} PDF${nPdf === 1 ? "" : "s"} (~${estPages} pp)`;
    const summaryText = `⏱️ Pre-flight: ${scopeBit} · ${pass1Chunks + pass2Calls} LLM call${pass1Chunks + pass2Calls === 1 ? "" : "s"} · ~${fmtTok(estTotalTokens)} tok · ${estTimeLabel} · ${costLabel}`;

    return {
      itemCount: nItems,
      estPages,
      estChunks: pass1Chunks + pass2Calls,
      estInputTokens,
      estOutputTokens,
      estTotalTokens,
      estSeconds,
      estTimeLabel,
      costLabel,
      summaryText,
    };
  }

  function formatReportElapsed(report = {}) {
    if (report && typeof report.elapsed === "string" && report.elapsed.trim()) {
      return report.elapsed.trim();
    }
    const ms = Number(report && report.elapsedMs);
    if (!Number.isFinite(ms) || ms <= 0) return "—";
    const totalSec = Math.round(ms / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  }

  function classifyBatchReportItems(items, mode = "") {
    const list = Array.isArray(items) ? items : [];
    const hasExplicitKind = list.some(
      (it) => it && (it.kind != null || it.sourceKind != null || typeof it.isMarkdown === "boolean")
    );
    const defaultNote = !hasExplicitKind && String(mode || "").toLowerCase() === "inline-only";
    let pdfCount = 0;
    let noteCount = 0;
    for (const it of list) {
      if (!it) continue;
      const k = String(it.kind || it.sourceKind || "").toLowerCase();
      const isNote = k === "note" || k === "markdown" || k === "md" || it.isMarkdown === true || defaultNote;
      if (isNote) noteCount++;
      else pdfCount++;
    }
    let label = "0 items";
    if (pdfCount > 0 && noteCount > 0) label = `${pdfCount} PDF(s) · ${noteCount} note(s)`;
    else if (noteCount > 0) label = `${noteCount} note(s)`;
    else if (pdfCount > 0) label = `${pdfCount} PDF(s)`;
    return { pdfCount, noteCount, label };
  }

  function collectBatchAggregateSlots(items, report = {}) {
    const aggSlots = {};
    const addMap = (m) => {
      if (!m || typeof m !== "object") return;
      for (const [k, v] of Object.entries(m)) {
        const n = Number(v || 0);
        if (n > 0) aggSlots[String(k)] = (aggSlots[String(k)] || 0) + n;
      }
    };
    for (const it of Array.isArray(items) ? items : []) {
      if (!it) continue;
      const src =
        (it.bySlot && Object.keys(it.bySlot).length && it.bySlot) ||
        (it.slotCounts && Object.keys(it.slotCounts).length && it.slotCounts) ||
        (it.audit && it.audit.bySlot && Object.keys(it.audit.bySlot).length && it.audit.bySlot) ||
        null;
      if (src) {
        addMap(src);
      } else if (Array.isArray(it.spans) && it.spans.length) {
        for (const sp of it.spans) {
          if (sp && sp.slot != null) {
            const k = String(sp.slot);
            aggSlots[k] = (aggSlots[k] || 0) + 1;
          }
        }
      }
    }
    if (!Object.keys(aggSlots).length) {
      addMap(report.aggregateBySlot || report.slotCounts);
    }
    return aggSlots;
  }

  function formatBatchTriageReportMD(report = {}) {
    const dateStr = report.dateISO || new Date().toISOString().slice(0, 10);
    const timeStr = report.timestamp || report.timestampISO || new Date().toISOString().replace("T", " ").slice(0, 19);
    const elapsedStr = formatReportElapsed(report);
    const scopeName = String(report.scopeName || "Batch Run").trim();
    const items = Array.isArray(report.items) ? report.items : [];
    const taxonomy = report.taxonomy || resolveTaxonomy();
    const activeProfiles = normalizeResearchProfiles(report.activeProfiles || []);

    let totVer = 0;
    let totSkip = 0;
    let totNotes = 0;
    let totVisuals = 0;
    let totErr = 0;
    for (const it of items) {
      totVer += Number(it.verified || 0);
      totSkip += Number(it.skipped || 0);
      if (it.noteCreated) totNotes++;
      totVisuals += Number(it.visualsCreated || 0);
      if (it.status === "error") totErr++;
    }
    const aggSlots = collectBatchAggregateSlots(items, report);
    const aggSlotTotal = Object.values(aggSlots).reduce((a, b) => a + b, 0);
    const slotShareDenom = totVer > 0 ? totVer : aggSlotTotal;
    const aggPrec = totVer + totSkip > 0 ? Math.round((1000 * totVer) / (totVer + totSkip)) / 10 : 100;
    const itemCounts = classifyBatchReportItems(items, report.mode);
    const perItemHeading = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0
      ? "## 2. Per-Note Self-Audit & Coverage Summary"
      : itemCounts.noteCount > 0
      ? "## 2. Per-Source Self-Audit & Coverage Summary"
      : "## 2. Per-PDF Self-Audit & Coverage Summary";
    const colLabel = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0 ? "Note" : itemCounts.noteCount > 0 ? "Source" : "Paper";
    const unitsColLabel = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0 ? "Sections" : itemCounts.noteCount > 0 ? "Pages / Sec" : "Pages";

    const lines = [
      "---",
      'tpt_schema: "tpt-batch-report-v1"',
      `scope: "${scopeName.replace(/"/g, '\\"')}"`,
      `date: "${dateStr}"`,
      `provider: "${String(report.provider || "").replace(/"/g, '\\"')}"`,
      `model: "${String(report.model || "").replace(/"/g, '\\"')}"`,
      `plugin_version: "${String(report.pluginVersion || "").replace(/"/g, '\\"')}"`,
      "tags:",
      "  - triage-report",
      "  - methodology-pack",
      "---",
      "",
      `# 📊 Full Triage Run Report — ${scopeName}`,
      "",
      "## 1. Run Configuration & Technical Metadata",
      "",
      "| Parameter | Value |",
      "| :--- | :--- |",
      `| **Timestamp** | ${timeStr} |`,
      `| **Host / Version** | ${report.host || "Taxonomy PDF Triage"} ${report.pluginVersion || ""} |`,
      `| **Provider & Model** | \`${report.provider || "unknown"} · ${report.model || "unknown"}\` |`,
      `| **Mode** | ${report.mode || "highlights+summary"} |`,
      `| **Visual Layout / Theme** | ${report.layout || "bento"} / ${report.theme || "dark"} |`,
      `| **Elapsed Time** | ${elapsedStr} |`,
      `| **Totals** | ${itemCounts.label} · **${totVer}** verified / **${totSkip}** dropped (**${aggPrec}%** precision) · ${totNotes} summaries · ${totVisuals} visuals · ${totErr} errors |`,
      "",
      perItemHeading,
      "",
      `| ${colLabel} | ${unitsColLabel} | Verified / Drop (Prec%) | Body Cov | Slots | Lenses | Self-Audit Health |`,
      "| :--- | :---: | :---: | :---: | :---: | :---: | :--- |",
    ];

    const allWarnings = [];
    for (const it of items) {
      const a = it.audit || {};
      const statusStr =
        it.status === "error"
          ? `⚠️ Error: ${String(it.error || "failed").slice(0, 80)}`
          : it.status === "skipped"
          ? `⏭ Skipped (${it.skipReason || "already triaged"})`
          : a.summaryBadge || "✅ Done";
      const ver = it.verified != null ? it.verified : a.verified || 0;
      const skp = it.skipped != null ? it.skipped : a.skipped || 0;
      const prec = ver + skp > 0 ? `${Math.round((1000 * ver) / (ver + skp)) / 10}%` : "—";
      const cov = a.bodyPages ? `${a.bodyCovered}/${a.bodyPages} (${a.bodyCoveragePct}%)` : "—";
      const sl = a.slotsUsed != null ? `${a.slotsUsed}/${a.activeSlotCount || 9}` : "—";
      const ln = a.lensStats && a.lensStats.expectedLenses ? `${a.lensStats.groundedLenses}/${a.lensStats.expectedLenses}` : "—";
      lines.push(
        `| ${String(it.title || "Untitled").replace(/\|/g, "/")} | ${it.pagesScanned || "—"} | ${ver} / ${skp} (${prec}) | ${cov} | ${sl} | ${ln} | ${statusStr.replace(/\|/g, "/")} |`
      );
      if (Array.isArray(a.warnings) && a.warnings.length) {
        for (const w of a.warnings) {
          allWarnings.push(`- **${it.title || "Untitled"}** [${w.code}]: ${w.message}`);
        }
      }
    }

    if (allWarnings.length) {
      lines.push("", "### ⚠️ Self-Audit Checkpoints", "", ...allWarnings);
    }

    // Aggregate slot breakdown
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS);
    lines.push("", "## 3. Aggregate Taxonomy Slot Distribution", "", "| Slot | Color | Highlights | Share |", "| :---: | :--- | :---: | :---: |");
    for (const s of activeSlots) {
      const cnt = aggSlots[String(s.num)] || 0;
      if (!cnt && s.enabled === false) continue;
      const pct = slotShareDenom > 0 ? `${Math.round((1000 * cnt) / slotShareDenom) / 10}%` : "0%";
      const hex = validHex(s.hex, "#888888");
      lines.push(`| \`${s.num}\` | ${formatSlotDotHTML(hex)} ${String(s.name || "").replace(/\|/g, "/")} | ${cnt} | ${pct} |`);
    }

    // Optional PRISMA Screening Scorecard (when any item carries a reading tier)
    const hasTiers = items.some((it) => it && it.tier && it.tier.tier);
    if (hasTiers || report.includePrismaScorecard) {
      const prismaMd = formatPrismaScorecardMD(report);
      if (prismaMd) lines.push("", prismaMd);
    }

    // Embed full reloadable Research Methodology Pack
    const packMd = formatMethodologyPackMD({
      taxonomy,
      profiles: activeProfiles,
      title: `Embedded Research Methodology Pack — ${scopeName}`,
      dateISO: dateStr,
    });
    const packBody = packMd.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
    lines.push("", "---", "", packBody, "");
    return lines.join("\n");
  }

  function formatBatchTriageReportHTML(report = {}) {
    const md = formatBatchTriageReportMD(report);
    const dateStr = report.dateISO || new Date().toISOString().slice(0, 10);
    const scopeName = String(report.scopeName || "Batch Run").trim();
    const items = Array.isArray(report.items) ? report.items : [];
    const taxonomy = report.taxonomy || resolveTaxonomy();
    const activeProfiles = normalizeResearchProfiles(report.activeProfiles || []);

    let totVer = 0;
    let totSkip = 0;
    for (const it of items) {
      totVer += Number(it.verified || 0);
      totSkip += Number(it.skipped || 0);
    }
    const aggSlots = collectBatchAggregateSlots(items, report);
    const aggSlotTotal = Object.values(aggSlots).reduce((a, b) => a + b, 0);
    const slotShareDenom = totVer > 0 ? totVer : aggSlotTotal;
    const aggPrec = totVer + totSkip > 0 ? Math.round((1000 * totVer) / (totVer + totSkip)) / 10 : 100;
    const itemCounts = classifyBatchReportItems(items, report.mode);
    const perItemHeadingHtml = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0
      ? "Per-Note Self-Audit &amp; Coverage"
      : itemCounts.noteCount > 0
      ? "Per-Source Self-Audit &amp; Coverage"
      : "Per-PDF Self-Audit &amp; Coverage";

    const parts = [
      `<div data-schema-version="9">`,
      `<h1>📊 Full Triage Run Report — ${escapeHtml(scopeName)}</h1>`,
      `<p><strong>Date:</strong> ${escapeHtml(report.timestamp || report.timestampISO || dateStr)} · <strong>Model:</strong> <code>${escapeHtml(report.provider || "")} · ${escapeHtml(report.model || "")}</code> · <strong>Version:</strong> ${escapeHtml(report.pluginVersion || "")} · <strong>Mode:</strong> ${escapeHtml(report.mode || "")} · <strong>Elapsed:</strong> ${escapeHtml(formatReportElapsed(report))}</p>`,
      `<p><strong>Totals:</strong> ${escapeHtml(itemCounts.label)} · <strong>${totVer}</strong> verified / <strong>${totSkip}</strong> dropped (${aggPrec}% precision)</p>`,
      `<h2>${perItemHeadingHtml}</h2><ul>`,
    ];

    for (const it of items) {
      const a = it.audit || {};
      const badge =
        it.status === "error"
          ? `⚠️ Error: ${it.error || "failed"}`
          : it.status === "skipped"
          ? `⏭ Skipped (${it.skipReason || "already triaged"})`
          : a.summaryBadge || "✅ Done";
      const cov = a.bodyPages ? `${a.bodyCovered}/${a.bodyPages} pp (${a.bodyCoveragePct}%)` : "";
      const warnLis =
        Array.isArray(a.warnings) && a.warnings.length
          ? `<ul>${a.warnings.map((w) => `<li><p><em>[${escapeHtml(w.code)}]</em> ${escapeHtml(w.message)}</p></li>`).join("")}</ul>`
          : "";
      parts.push(
        `<li><p><strong>${escapeHtml(it.title || "Untitled")}</strong> — ${it.verified || 0} ver / ${it.skipped || 0} drop${cov ? ` · ${escapeHtml(cov)}` : ""} · ${escapeHtml(badge)}</p>${warnLis}</li>`
      );
    }
    parts.push("</ul>");

    // Aggregate Taxonomy Slot Distribution in Zotero HTML too
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS);
    const slotLis = [];
    for (const s of activeSlots) {
      const cnt = aggSlots[String(s.num)] || 0;
      if (!cnt && s.enabled === false) continue;
      const pct = slotShareDenom > 0 ? `${Math.round((1000 * cnt) / slotShareDenom) / 10}%` : "0%";
      const hex = validHex(s.hex, "#888888");
      slotLis.push(
        `<li><p>${formatSlotDotHTML(hex, { includeClass: false })} <strong>${escapeHtml(s.name || "Slot " + s.num)}</strong>: ${cnt} (${pct})</p></li>`
      );
    }
    if (slotLis.length) {
      parts.push(`<h2>Aggregate Taxonomy Slot Distribution</h2><ul>${slotLis.join("")}</ul>`);
    }

    // PRISMA Screening Scorecard in Zotero HTML when reading tiers are present
    const hasHtmlTiers = items.some((it) => it && it.tier && it.tier.tier);
    if (hasHtmlTiers || report.includePrismaScorecard) {
      const ps = summarizePrismaScreening(items);
      const tierLis = items
        .filter((it) => it && it.tier && it.tier.tier)
        .map((it) => {
          const t = it.tier;
          return `<li><p>${formatSlotDotHTML(t.colorHex || "#64748B", { includeClass: false })} <strong>${escapeHtml(it.title || "Untitled")}</strong> — <strong>${escapeHtml(t.label)}</strong>${t.rationale ? `: ${escapeHtml(t.rationale)}` : ""}</p></li>`;
        });
      parts.push(
        `<h2>PRISMA Screening Scorecard &amp; Reading Tiers</h2>`,
        `<p><strong>Identified:</strong> ${ps.identified} · <strong>Screened:</strong> ${ps.screened} · ${formatSlotDotHTML("#E8590C", { includeClass: false })} <strong>Tier 1 Full Read:</strong> ${ps.tier1} · ${formatSlotDotHTML("#F59F00", { includeClass: false })} <strong>Tier 2 Skim:</strong> ${ps.tier2} · ${formatSlotDotHTML("#64748B", { includeClass: false })} <strong>Tier 3 Parked:</strong> ${ps.tier3}${ps.skipped || ps.errors ? ` · <strong>Skipped/Errors:</strong> ${ps.skipped + ps.errors}` : ""}</p>`,
        tierLis.length ? `<ul>${tierLis.join("")}</ul>` : ""
      );
    }

    parts.push(buildZoteroTaxonomyKeyHTML(taxonomy));
    if (activeProfiles.length) parts.push(buildZoteroObjectiveBriefHTML(activeProfiles));

    // Extract machine-readable methodology pack JSON from md so the Zotero report note is 100% reloadable!
    const packObj = extractTaggedJsonBlock(md, ["tpt-methodology-pack-v1"]);
    if (packObj) {
      parts.push(
        `<hr/><p><em>Machine-Readable Research Methodology Pack (tpt-methodology-pack-v1 — reloadable via Taxonomy PDF Triage &amp; Taxonomy Note-Taker Import):</em></p>`,
        `<pre><code>${escapeHtml(JSON.stringify(packObj, null, 2))}</code></pre>`
      );
    }
    parts.push("</div>");
    return parts.join("");
  }

  // ── Section D Outputs: PRISMA Screening, Literature Matrix & NotebookLM ───

  const LITERATURE_MATRIX_COLUMNS = [
    "title",
    "citekey",
    "year",
    "thesis",
    "methods",
    "findings_count",
    "open_gaps",
    "lens_alignment",
    "reading_tier",
    "audit_health",
  ];

  const READING_TIER_META = {
    1: { tier: 1, label: "🔥 Tier 1 Full Read", shortLabel: "Tier 1", colorHex: "#E8590C", zoteroTag: "#triage-tier-1" },
    2: { tier: 2, label: "⚡ Tier 2 Skim", shortLabel: "Tier 2", colorHex: "#F59F00", zoteroTag: "#triage-tier-2" },
    3: { tier: 3, label: "💤 Tier 3 Parked", shortLabel: "Tier 3", colorHex: "#64748B", zoteroTag: "#triage-tier-3" },
  };

  function findSlotNumbersMatching(taxonomy, regex, fallbackNums = []) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS;
    const hits = new Set();
    for (const s of slots) {
      if (!s) continue;
      const hay = `${s.name || ""} ${s.label || ""} ${s.id || ""}`;
      if (regex.test(hay)) hits.add(String(s.num));
    }
    if (!hits.size) {
      for (const n of fallbackNums) hits.add(String(n));
    }
    return hits;
  }

  function computeReadingTier(plan = null, { synthesis = null, activeProfiles = null, audit = null, taxonomy = null } = {}) {
    const hl = Array.isArray(plan && plan.highlights) ? plan.highlights : [];
    const verified = hl.length || Number((audit && audit.verified) || (plan && plan.stats && plan.stats.verified) || 0);
    const bySlot = {};
    const rawBySlot =
      (audit && audit.bySlot && Object.keys(audit.bySlot).length && audit.bySlot) ||
      (plan && plan.stats && plan.stats.bySlot && Object.keys(plan.stats.bySlot).length && plan.stats.bySlot) ||
      null;
    if (rawBySlot) {
      for (const [k, v] of Object.entries(rawBySlot)) {
        if (Number(v) > 0) bySlot[String(k)] = Number(v);
      }
    } else {
      for (const h of hl) {
        if (h && h.slot != null) {
          const k = String(h.slot);
          bySlot[k] = (bySlot[k] || 0) + 1;
        }
      }
    }
    const slotsUsed = Object.values(bySlot).filter((n) => n > 0).length || Number((audit && audit.slotsUsed) || 0);
    const findingNums = findSlotNumbersMatching(taxonomy, /\b(?:finding|findings|result|results|empirical|evidence|outcome)\b/i, ["4"]);
    let findingsCount = 0;
    for (const n of findingNums) findingsCount += Number(bySlot[n] || 0);

    const profiles = resolveActiveProfilesArg(null, activeProfiles);
    const expectedLenses =
      profiles.reduce((sum, p) => sum + ((p.lensEntries && p.lensEntries.length) || (p.lenses && p.lenses.length) || 0), 0) ||
      Number((audit && audit.lensStats && audit.lensStats.expectedLenses) || 0);

    const connList =
      (Array.isArray(synthesis && synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
        ? synthesis.projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : synthesis && synthesis.projectConnections
        ? [synthesis.projectConnections]
        : plan && plan.projectConnections
        ? [plan.projectConnections]
        : []);
    const groundedLenses =
      connList.reduce((sum, blk) => sum + (Array.isArray(blk && blk.items) ? blk.items.length : 0), 0) ||
      Number((audit && audit.lensStats && audit.lensStats.groundedLenses) || 0);

    let tierNum = 3;
    let score = 0;
    let rationale = "";

    if (verified === 0 && groundedLenses === 0) {
      tierNum = 3;
      score = 0;
      rationale = "No verified passages or objective lens connections extracted.";
    } else if (expectedLenses > 0) {
      const lensRatio = groundedLenses / Math.max(1, expectedLenses);
      score = Math.round(lensRatio * 60 + Math.min(25, verified * 1.5) + Math.min(15, slotsUsed * 3));
      if ((groundedLenses >= 2 || (lensRatio >= 0.5 && groundedLenses >= 1)) && (verified >= 6 || (verified >= 4 && slotsUsed >= 3))) {
        tierNum = 1;
        rationale = `Grounds ${groundedLenses}/${expectedLenses} objective lens${expectedLenses === 1 ? "" : "es"} across ${verified} verified passages (${slotsUsed} slots${findingsCount ? `, ${findingsCount} findings` : ""}).`;
      } else if (groundedLenses >= 1 || (verified >= 5 && slotsUsed >= 2)) {
        tierNum = 2;
        rationale =
          groundedLenses >= 1
            ? `Partial objective match (${groundedLenses}/${expectedLenses} lens${expectedLenses === 1 ? "" : "es"}, ${verified} verified passages across ${slotsUsed} slots).`
            : `0/${expectedLenses} objective lenses grounded, but substantive taxonomy yield (${verified} passages across ${slotsUsed} slots).`;
      } else {
        tierNum = 3;
        rationale = `0/${expectedLenses} objective lenses grounded with low passage yield (${verified} passage${verified === 1 ? "" : "s"}, ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}).`;
      }
    } else {
      score = Math.round(Math.min(55, verified * 3.5) + Math.min(30, slotsUsed * 6) + Math.min(15, findingsCount * 4));
      if ((verified >= 10 && slotsUsed >= 4) || (verified >= 8 && slotsUsed >= 3 && findingsCount >= 2)) {
        tierNum = 1;
        rationale = `High multi-slot evidence density (${verified} verified passages across ${slotsUsed} slots${findingsCount ? `, ${findingsCount} findings` : ""}).`;
      } else if (verified >= 4 && slotsUsed >= 2) {
        tierNum = 2;
        rationale = `Moderate taxonomy signal (${verified} verified passages across ${slotsUsed} slots).`;
      } else {
        tierNum = 3;
        rationale = `Sparse taxonomy signal (${verified} verified passage${verified === 1 ? "" : "s"} across ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}).`;
      }
    }

    const meta = READING_TIER_META[tierNum];
    return {
      ...meta,
      score,
      rationale,
      groundedLenses,
      expectedLenses,
      verified,
      slotsUsed,
      findingsCount,
    };
  }

  function summarizePrismaScreening(items = []) {
    const list = Array.isArray(items) ? items : [];
    let identified = list.length;
    let screened = 0;
    let tier1 = 0;
    let tier2 = 0;
    let tier3 = 0;
    let skipped = 0;
    let errors = 0;
    let unassigned = 0;

    for (const it of list) {
      if (!it) continue;
      if (it.status === "error") {
        errors++;
        continue;
      }
      if (it.status === "skipped") {
        skipped++;
        continue;
      }
      screened++;
      const tNum = Number((it.tier && it.tier.tier) || it.readingTierNum || 0);
      if (tNum === 1) tier1++;
      else if (tNum === 2) tier2++;
      else if (tNum === 3) tier3++;
      else unassigned++;
    }

    return {
      identified,
      screened,
      included: tier1 + tier2,
      parked: tier3,
      tier1,
      tier2,
      tier3,
      skipped,
      errors,
      unassigned,
    };
  }

  function formatPrismaScorecardMD(report = {}) {
    const items = Array.isArray(report.items) ? report.items : [];
    const st = summarizePrismaScreening(items);
    const pct = (n, d) => (d > 0 ? `${Math.round((1000 * n) / d) / 10}%` : "0%");
    const lines = [
      "## 4. PRISMA Screening Scorecard & Reading Tiers",
      "",
      "| Screening Stage | Count | Share |",
      "| :--- | :---: | :---: |",
      `| **Records Identified** | ${st.identified} | 100% |`,
      `| **Records Screened** | ${st.screened} | ${pct(st.screened, st.identified)} |`,
      `| ${formatSlotDotHTML("#E8590C")} **🔥 Tier 1 Full Read** | ${st.tier1} | ${pct(st.tier1, st.screened)} |`,
      `| ${formatSlotDotHTML("#F59F00")} **⚡ Tier 2 Skim** | ${st.tier2} | ${pct(st.tier2, st.screened)} |`,
      `| ${formatSlotDotHTML("#64748B")} **💤 Tier 3 Parked** | ${st.tier3} | ${pct(st.tier3, st.screened)} |`,
    ];
    if (st.skipped > 0 || st.errors > 0) {
      lines.push(`| **Skipped / Errors** | ${st.skipped + st.errors} (${st.skipped} skipped · ${st.errors} err) | ${pct(st.skipped + st.errors, st.identified)} |`);
    }

    const tiered = items.filter((it) => it && it.tier && it.tier.tier);
    if (tiered.length) {
      lines.push(
        "",
        "| Paper | Reading Tier | Tag | Rationale |",
        "| :--- | :--- | :---: | :--- |"
      );
      for (const it of tiered) {
        const t = it.tier;
        lines.push(
          `| ${String(it.title || "Untitled").replace(/\|/g, "/")} | ${formatSlotDotHTML(t.colorHex || "#64748B")} ${t.label} | \`${t.zoteroTag}\` | ${String(t.rationale || "").replace(/\|/g, "/")} |`
        );
      }
    }
    return lines.join("\n");
  }

  function renderPrismaFlowSVG(stats = {}, { theme = "dark", title = "PRISMA Screening Summary", scopeName = "", dateISO = "" } = {}) {
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const bg = isLight ? "#F8FAFC" : "#0F172A";
    const cardBg = isLight ? "#FFFFFF" : "#1E293B";
    const border = isLight ? "#CBD5E1" : "#334155";
    const titleCol = isLight ? "#0F172A" : "#F8FAFC";
    const mutedCol = isLight ? "#475569" : "#94A3B8";
    const arrowCol = isLight ? "#64748B" : "#94A3B8";
    const fontStack = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

    const identified = Math.max(0, Number(stats.identified || 0));
    const screened = Math.max(0, Number(stats.screened || 0));
    const tier1 = Math.max(0, Number(stats.tier1 || 0));
    const tier2 = Math.max(0, Number(stats.tier2 || 0));
    const tier3 = Math.max(0, Number(stats.tier3 || 0));
    const skipped = Math.max(0, Number(stats.skipped || 0));
    const errors = Math.max(0, Number(stats.errors || 0));
    const excluded = skipped + errors;
    const included = tier1 + tier2;
    const pct = (n, d) => (d > 0 ? `${Math.round((100 * n) / d)}%` : "0%");

    const esc = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const W = 780;
    const H = 440;
    const subParts = [];
    if (scopeName) subParts.push(scopeName);
    if (dateISO) subParts.push(dateISO);
    subParts.push(`Included (T1+T2): ${included}/${screened || identified}`);
    const subtitle = subParts.join(" · ");

    const tiers = [
      { x: 34, label: "Tier 1: Full Read", sub: "#triage-tier-1", count: tier1, share: pct(tier1, screened), hex: "#E8590C", tint: isLight ? "#FFF4ED" : "#2D1810" },
      { x: 278, label: "Tier 2: Skim", sub: "#triage-tier-2", count: tier2, share: pct(tier2, screened), hex: "#F59F00", tint: isLight ? "#FFFBEB" : "#2A210D" },
      { x: 522, label: "Tier 3: Parked", sub: "#triage-tier-3", count: tier3, share: pct(tier3, screened), hex: "#64748B", tint: isLight ? "#F1F5F9" : "#1C2433" },
    ];

    const parts = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
      `<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${bg}" stroke="${border}" stroke-width="1.5"/>`,
      `<text x="34" y="40" font-family="${fontStack}" font-size="20" font-weight="700" fill="${titleCol}">${esc(title)}</text>`,
      `<text x="34" y="62" font-family="${fontStack}" font-size="12.5" fill="${mutedCol}">${esc(subtitle)}</text>`,
      `<line x1="34" y1="76" x2="${W - 34}" y2="76" stroke="${border}" stroke-width="1"/>`,

      // Stage 1: Records Identified
      `<rect x="230" y="94" width="320" height="58" rx="10" fill="${cardBg}" stroke="#3B82F6" stroke-width="2"/>`,
      `<circle cx="252" cy="123" r="6" fill="#3B82F6"/>`,
      `<text x="268" y="119" font-family="${fontStack}" font-size="14" font-weight="700" fill="${titleCol}">Records Identified</text>`,
      `<text x="268" y="138" font-family="${fontStack}" font-size="12" fill="${mutedCol}">Total batch queue records</text>`,
      `<text x="530" y="131" font-family="${fontStack}" font-size="22" font-weight="700" fill="#3B82F6" text-anchor="end">${identified}</text>`,

      // Arrow 1 -> 2
      `<line x1="390" y1="152" x2="390" y2="180" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="390,186 384,176 396,176" fill="${arrowCol}"/>`,

      // Stage 2: Records Screened
      `<rect x="230" y="186" width="320" height="58" rx="10" fill="${cardBg}" stroke="#10B981" stroke-width="2"/>`,
      `<circle cx="252" cy="215" r="6" fill="#10B981"/>`,
      `<text x="268" y="211" font-family="${fontStack}" font-size="14" font-weight="700" fill="${titleCol}">Records Screened</text>`,
      `<text x="268" y="230" font-family="${fontStack}" font-size="12" fill="${mutedCol}">${pct(screened, identified)} of identified records</text>`,
      `<text x="530" y="223" font-family="${fontStack}" font-size="22" font-weight="700" fill="#10B981" text-anchor="end">${screened}</text>`,
    ];

    if (excluded > 0) {
      parts.push(
        `<line x1="550" y1="215" x2="582" y2="215" stroke="${arrowCol}" stroke-width="2" stroke-dasharray="4 3"/>`,
        `<polygon points="588,215 578,210 578,220" fill="${arrowCol}"/>`,
        `<rect x="588" y="186" width="158" height="58" rx="10" fill="${cardBg}" stroke="#EF4444" stroke-width="1.5"/>`,
        `<circle cx="606" cy="208" r="5" fill="#EF4444"/>`,
        `<text x="618" y="212" font-family="${fontStack}" font-size="12.5" font-weight="700" fill="${titleCol}">Skipped / Err</text>`,
        `<text x="602" y="231" font-family="${fontStack}" font-size="11.5" fill="${mutedCol}">${skipped} skip · ${errors} err</text>`,
        `<text x="734" y="213" font-family="${fontStack}" font-size="16" font-weight="700" fill="#EF4444" text-anchor="end">${excluded}</text>`
      );
    }

    // Fan-out connector from Stage 2 to 3 tier cards
    parts.push(
      `<line x1="390" y1="244" x2="390" y2="268" stroke="${arrowCol}" stroke-width="2"/>`,
      `<line x1="146" y1="268" x2="634" y2="268" stroke="${arrowCol}" stroke-width="2"/>`,
      `<line x1="146" y1="268" x2="146" y2="288" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="146,294 140,284 152,284" fill="${arrowCol}"/>`,
      `<line x1="390" y1="268" x2="390" y2="288" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="390,294 384,284 396,284" fill="${arrowCol}"/>`,
      `<line x1="634" y1="268" x2="634" y2="288" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="634,294 628,284 640,284" fill="${arrowCol}"/>`
    );

    for (const t of tiers) {
      parts.push(
        `<rect x="${t.x}" y="294" width="224" height="104" rx="10" fill="${t.tint}" stroke="${t.hex}" stroke-width="2"/>`,
        `<circle cx="${t.x + 20}" cy="318" r="6" fill="${t.hex}"/>`,
        `<text x="${t.x + 34}" y="323" font-family="${fontStack}" font-size="14" font-weight="700" fill="${titleCol}">${esc(t.label)}</text>`,
        `<text x="${t.x + 20}" y="364" font-family="${fontStack}" font-size="30" font-weight="700" fill="${t.hex}">${t.count}</text>`,
        `<text x="${t.x + 204}" y="360" font-family="${fontStack}" font-size="13" font-weight="600" fill="${mutedCol}" text-anchor="end">${t.share} of screened</text>`,
        `<text x="${t.x + 20}" y="385" font-family="${fontStack}" font-size="11.5" fill="${mutedCol}">${esc(t.sub)}</text>`
      );
    }

    parts.push(
      `<text x="34" y="422" font-family="${fontStack}" font-size="11.5" fill="${mutedCol}">Taxonomy PDF Triage · Objective-grounded PRISMA screening disposition</text>`,
      `</svg>`
    );

    return { svg: parts.join("\n"), width: W, height: H, stats: { identified, screened, included, tier1, tier2, tier3, skipped, errors } };
  }

  function clipMatrixText(str, maxLen = 240) {
    const clean = String(str || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return "";
    return clean.length > maxLen ? clean.slice(0, maxLen - 1).trimEnd() + "…" : clean;
  }

  function summarizeSlotEvidence(plan, slotNumSet, maxLen = 240) {
    const tw = (Array.isArray(plan && plan.takeaways) ? plan.takeaways : [])
      .filter((t) => t && slotNumSet.has(String(t.slot)) && String(t.text || "").trim())
      .map((t) => String(t.text).trim());
    if (tw.length) return clipMatrixText(tw.slice(0, 2).join(" · "), maxLen);
    const hl = (Array.isArray(plan && plan.highlights) ? plan.highlights : [])
      .filter((h) => h && slotNumSet.has(String(h.slot)) && String(h.text || "").trim())
      .map((h) => String(h.text).trim());
    if (hl.length) return clipMatrixText(hl.slice(0, 2).join(" · "), maxLen);
    return "";
  }

  function deriveCitekeyFromItem(item = {}) {
    const direct = String(item.citekey || item.citationKey || "").replace(/^@/, "").trim();
    if (direct) return direct;
    const raw = String(item.title || item.sourceName || "source")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32);
    return raw || "source";
  }

  function deriveYearFromItem(item = {}) {
    const direct = String(item.year || "").trim();
    if (/^\d{4}$/.test(direct)) return direct;
    const hay = `${item.year || ""} ${item.citation || ""} ${item.citekey || ""} ${item.title || ""}`;
    const m = /\b(19\d{2}|20\d{2})\b/.exec(hay);
    return m ? m[1] : "";
  }

  function extractLiteratureMatrixRow(item = {}, { taxonomy = null, activeProfiles = null } = {}) {
    const plan = item.plan || null;
    const synthesis = item.synthesis || null;
    const audit = item.audit || (plan && plan.audit) || null;
    const tax = taxonomy || resolveTaxonomy();

    const methodSlots = findSlotNumbersMatching(tax, /\b(?:method|methods|methodology|design|data|protocol|sample)\b/i, ["6"]);
    const findingSlots = findSlotNumbersMatching(tax, /\b(?:finding|findings|result|results|empirical|evidence|outcome)\b/i, ["4"]);
    const gapSlots = findSlotNumbersMatching(tax, /\b(?:gap|gaps|future|limitation|limitations|open|unexplored)\b/i, ["7"]);
    const thesisSlots = findSlotNumbersMatching(tax, /\b(?:directive|claim|argument|thesis|core|key)\b/i, ["1", "3"]);

    const bySlot =
      (item.bySlot && Object.keys(item.bySlot).length && item.bySlot) ||
      (item.slotCounts && Object.keys(item.slotCounts).length && item.slotCounts) ||
      (audit && audit.bySlot && Object.keys(audit.bySlot).length && audit.bySlot) ||
      (plan && plan.stats && plan.stats.bySlot) ||
      {};
    let findingsCount = 0;
    if (plan && Array.isArray(plan.highlights) && plan.highlights.length) {
      findingsCount = plan.highlights.filter((h) => h && findingSlots.has(String(h.slot))).length;
    } else {
      for (const n of findingSlots) findingsCount += Number(bySlot[n] || 0);
    }

    const thesis =
      clipMatrixText(item.thesis || (synthesis && synthesis.thesis) || "", 260) ||
      summarizeSlotEvidence(plan, thesisSlots, 240);
    const methods = clipMatrixText(item.methods || "", 240) || summarizeSlotEvidence(plan, methodSlots, 240);
    const openGaps = clipMatrixText(item.open_gaps || item.openGaps || "", 240) || summarizeSlotEvidence(plan, gapSlots, 240);

    const connList =
      (Array.isArray(synthesis && synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
        ? synthesis.projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : synthesis && synthesis.projectConnections
        ? [synthesis.projectConnections]
        : plan && plan.projectConnections
        ? [plan.projectConnections]
        : []);
    const lensParts = [];
    for (const blk of connList) {
      for (const conn of Array.isArray(blk && blk.items) ? blk.items : []) {
        if (!conn || !conn.lens) continue;
        const cnt = Array.isArray(conn.highlightIds) ? conn.highlightIds.length : 1;
        lensParts.push(`${conn.lens} (${cnt})`);
      }
    }
    const lensAlignment = item.lens_alignment || (lensParts.length ? lensParts.join("; ") : "None");

    const tier = item.tier || computeReadingTier(plan, { synthesis, activeProfiles, audit, taxonomy: tax });
    const auditHealth =
      item.status === "error"
        ? `⚠️ Error: ${clipMatrixText(item.error || "failed", 60)}`
        : item.status === "skipped"
        ? `⏭ Skipped`
        : (audit && audit.summaryBadge) || "✅ Healthy";

    return {
      title: String(item.title || "Untitled").trim(),
      citekey: deriveCitekeyFromItem(item),
      year: deriveYearFromItem(item),
      thesis,
      methods,
      findings_count: findingsCount,
      open_gaps: openGaps,
      lens_alignment: lensAlignment,
      reading_tier: tier.label,
      audit_health: auditHealth,
      _tier: tier,
    };
  }

  function csvEscapeField(val, delimiter = ",") {
    const s = val == null ? "" : String(val);
    if (s.includes(delimiter) || s.includes('"') || s.includes("\n") || s.includes("\r")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function formatLiteratureMatrixCSV(rows = [], { delimiter = ",", includeHeader = true } = {}) {
    const del = delimiter === "\t" ? "\t" : ",";
    const lines = [];
    if (includeHeader) {
      lines.push(LITERATURE_MATRIX_COLUMNS.map((c) => csvEscapeField(c, del)).join(del));
    }
    for (const r of Array.isArray(rows) ? rows : []) {
      if (!r || typeof r !== "object") continue;
      lines.push(LITERATURE_MATRIX_COLUMNS.map((col) => csvEscapeField(r[col] != null ? r[col] : "", del)).join(del));
    }
    return lines.join("\n") + "\n";
  }

  function formatObsidianLiteratureBase({ folder = "", scopeName = "Literature Matrix", dateISO = "" } = {}) {
    const safeScope = String(scopeName || "Literature Matrix").replace(/"/g, '\\"');
    const cleanFolder = String(folder || "").replace(/^\/+|\/+$/g, "");
    const filterLines = [
      '    - \'file.ext == "md"\'',
      "    - 'note.tpt_reading_tier != null'",
    ];
    if (cleanFolder) {
      filterLines.push(`    - 'file.inFolder("${cleanFolder.replace(/"/g, '\\"')}")'`);
    }
    return [
      `# Taxonomy PDF Triage — Living Literature Matrix (${safeScope}${dateISO ? ` · ${dateISO}` : ""})`,
      "filters:",
      "  and:",
      ...filterLines,
      "properties:",
      "  title:",
      "    displayName: Title",
      "  citekey:",
      "    displayName: Citekey",
      "  year:",
      "    displayName: Year",
      "  tpt_reading_tier:",
      "    displayName: Reading Tier",
      "  tpt_thesis:",
      "    displayName: Core Thesis",
      "  tpt_methods:",
      "    displayName: Methods",
      "  tpt_findings_count:",
      "    displayName: Findings",
      "  tpt_open_gaps:",
      "    displayName: Open Gaps",
      "  tpt_lens_alignment:",
      "    displayName: Lens Alignment",
      "  tpt_audit_health:",
      "    displayName: Audit Health",
      "views:",
      "  - type: table",
      `    name: "${safeScope}"`,
      "    order:",
      "      - file.name",
      "      - citekey",
      "      - year",
      "      - tpt_reading_tier",
      "      - tpt_thesis",
      "      - tpt_methods",
      "      - tpt_findings_count",
      "      - tpt_open_gaps",
      "      - tpt_lens_alignment",
      "      - tpt_audit_health",
      "    sort:",
      "      - property: tpt_reading_tier",
      "        direction: ASC",
      "      - property: tpt_findings_count",
      "        direction: DESC",
      "  - type: table",
      '    name: "Tier 1 Full Read Queue"',
      "    filters:",
      "      and:",
      '        - \'note.tpt_reading_tier.contains("Tier 1")\'',
      "    order:",
      "      - file.name",
      "      - citekey",
      "      - year",
      "      - tpt_thesis",
      "      - tpt_lens_alignment",
      "      - tpt_open_gaps",
      "",
    ].join("\n");
  }

  function formatYamlScalar(val) {
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "boolean") return val ? "true" : "false";
    const s = String(val == null ? "" : val)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\r?\n/g, " ")
      .trim();
    return `"${s}"`;
  }

  function upsertFrontmatterProperties(markdownDoc, props = {}) {
    const src = String(markdownDoc || "");
    const entries = Object.entries(props || {}).filter(
      ([k, v]) => /^[A-Za-z0-9_-]+$/.test(k) && v !== undefined && v !== null && String(v).trim() !== ""
    );
    if (!entries.length) return src;

    const fmRe = /^---(\r?\n)([\s\S]*?)(\r?\n)---(\r?\n|$)/;
    const m = fmRe.exec(src);
    if (!m) {
      const yamlLines = entries.map(([k, v]) => `${k}: ${formatYamlScalar(v)}`);
      return `---\n${yamlLines.join("\n")}\n---\n\n${src.replace(/^\r?\n+/, "")}`;
    }

    const eol = m[1] || "\n";
    const bodyLines = m[2].split(/\r?\n/);
    const remaining = new Map(entries);
    const outLines = [];

    for (const line of bodyLines) {
      const keyMatch = /^([A-Za-z0-9_-]+)\s*:/.exec(line);
      if (keyMatch && remaining.has(keyMatch[1])) {
        const k = keyMatch[1];
        outLines.push(`${k}: ${formatYamlScalar(remaining.get(k))}`);
        remaining.delete(k);
      } else {
        outLines.push(line);
      }
    }
    for (const [k, v] of remaining.entries()) {
      outLines.push(`${k}: ${formatYamlScalar(v)}`);
    }

    const rest = src.slice(m[0].length);
    return `---${eol}${outLines.join(eol)}${m[3]}---${m[4]}${rest}`;
  }

  function stripNotebookLMChrome(text) {
    return String(text || "")
      .replace(/<span[^>]*>\s*[●○▪▫•]?\s*<\/span>/gi, "")
      .replace(/<[^>]+>/g, "")
      .replace(/^>\s*\[![^\]]+\][+-]?\s*/gm, "")
      .replace(/^>\s?/gm, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatAnchorTag(pageLabel, citekey) {
    const ck = String(citekey || "source").replace(/^@/, "").trim() || "source";
    const rawP = String(pageLabel || "").replace(/^p\.?\s*/i, "").trim();
    return rawP ? `[p. ${rawP} | @${ck}]` : `[@${ck}]`;
  }

  function formatNotebookLMPacketMD(
    items = [],
    taxonomy = null,
    { groupBy = "lens", scopeName = "Synthesis Packet", dateISO = "", includeTakeaways = true } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS).filter((s) => s.enabled !== false);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const mode = String(groupBy || "lens").toLowerCase() === "slot" ? "slot" : "lens";

    const normalizedItems = (Array.isArray(items) ? items : [])
      .filter((it) => it && it.status !== "error" && it.status !== "skipped")
      .map((it) => {
        const ck = deriveCitekeyFromItem(it);
        const yr = deriveYearFromItem(it);
        const plan = it.plan || {};
        const hl = Array.isArray(plan.highlights) ? plan.highlights : [];
        const byId = new Map(hl.map((h) => [String(h.id), h]));
        const connList =
          (Array.isArray(it.synthesis && it.synthesis.projectConnectionsList) && it.synthesis.projectConnectionsList.length
            ? it.synthesis.projectConnectionsList
            : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
            ? plan.projectConnectionsList
            : it.synthesis && it.synthesis.projectConnections
            ? [it.synthesis.projectConnections]
            : plan.projectConnections
            ? [plan.projectConnections]
            : []);
        return {
          title: stripNotebookLMChrome(it.title || "Untitled"),
          citekey: ck,
          year: yr,
          citation: stripNotebookLMChrome(it.citation || ""),
          thesis: stripNotebookLMChrome(it.thesis || (it.synthesis && it.synthesis.thesis) || ""),
          tierLabel: it.tier && it.tier.shortLabel ? it.tier.shortLabel : "",
          highlights: hl,
          byId,
          takeaways: Array.isArray(plan.takeaways) ? plan.takeaways : [],
          connList,
        };
      });

    const lines = [
      `# NotebookLM Synthesis Anchor Packet — ${stripNotebookLMChrome(scopeName)}`,
      "",
      `Generated: ${dateStr} | Sources: ${normalizedItems.length} | Grouping: ${mode === "lens" ? "Research Objective Lens" : "Taxonomy Slot"}`,
      "Anchor Format: Every verbatim quotation carries a traceable `[p. X | @citekey]` provenance anchor.",
      "",
      "## Source Manifest",
      "",
    ];

    for (const src of normalizedItems) {
      const yrBit = src.year ? ` (${src.year})` : "";
      const tierBit = src.tierLabel ? ` [${src.tierLabel}]` : "";
      lines.push(`- @${src.citekey} — ${src.title}${yrBit}${tierBit}`);
      if (src.thesis) lines.push(`  - Core Thesis: ${src.thesis} [@${src.citekey}]`);
    }

    const citedGlobalKeys = new Set();

    if (mode === "lens") {
      // Group across all sources by Research Objective -> Lens
      const objMap = new Map();
      for (const src of normalizedItems) {
        for (const blk of src.connList) {
          const objTitle = stripNotebookLMChrome(blk.projectTitle || "Research Objectives");
          if (!objMap.has(objTitle)) objMap.set(objTitle, new Map());
          const lensMap = objMap.get(objTitle);
          for (const conn of Array.isArray(blk.items) ? blk.items : []) {
            if (!conn || !conn.lens) continue;
            const lensName = stripNotebookLMChrome(conn.lens);
            if (!lensMap.has(lensName)) lensMap.set(lensName, []);
            const anchoredQuotes = [];
            for (const hid of Array.isArray(conn.highlightIds) ? conn.highlightIds : []) {
              const h = src.byId.get(String(hid));
              if (!h) continue;
              citedGlobalKeys.add(`${src.citekey}::${h.id}`);
              anchoredQuotes.push(h);
            }
            lensMap.get(lensName).push({
              citekey: src.citekey,
              title: src.title,
              synthesisText: stripNotebookLMChrome(conn.text || ""),
              quotes: anchoredQuotes,
            });
          }
        }
      }

      if (objMap.size > 0) {
        for (const [objTitle, lensMap] of objMap.entries()) {
          lines.push("", `## Objective: ${objTitle}`);
          for (const [lensName, entries] of lensMap.entries()) {
            lines.push("", `### Lens: ${lensName}`, "");
            for (const entry of entries) {
              const firstPage = entry.quotes[0] ? entry.quotes[0].pageLabel : "";
              if (entry.synthesisText) {
                lines.push(`- Synthesis: ${entry.synthesisText} ${formatAnchorTag(firstPage, entry.citekey)}`);
              }
              for (const q of entry.quotes) {
                const cleanQ = stripNotebookLMChrome(q.text);
                if (!cleanQ) continue;
                const slotMeta = slotByNum.get(String(q.slot));
                const slotTag = slotMeta ? `${slotMeta.name}: ` : "";
                lines.push(`  - ${slotTag}"${cleanQ}" ${formatAnchorTag(q.pageLabel, entry.citekey)}`);
              }
            }
          }
        }
      }
    }

    // Emit Taxonomy Slot sections (either primary in mode === "slot", or remaining unmapped passages in mode === "lens")
    const slotBuckets = new Map();
    for (const src of normalizedItems) {
      for (const h of src.highlights) {
        if (!h || !h.text) continue;
        if (mode === "lens" && citedGlobalKeys.has(`${src.citekey}::${h.id}`)) continue;
        const sk = String(h.slot);
        if (!slotBuckets.has(sk)) slotBuckets.set(sk, { takeaways: [], quotes: [] });
        slotBuckets.get(sk).quotes.push({ src, h });
      }
      if (includeTakeaways) {
        for (const tw of src.takeaways) {
          if (!tw || !tw.text) continue;
          const sk = String(tw.slot);
          if (!slotBuckets.has(sk)) slotBuckets.set(sk, { takeaways: [], quotes: [] });
          const firstH = (Array.isArray(tw.highlightIds) ? tw.highlightIds : [])
            .map((id) => src.byId.get(String(id)))
            .find(Boolean);
          slotBuckets.get(sk).takeaways.push({
            src,
            text: stripNotebookLMChrome(tw.text),
            pageLabel: firstH ? firstH.pageLabel : "",
          });
        }
      }
    }

    if (slotBuckets.size > 0) {
      if (mode === "lens" && citedGlobalKeys.size > 0) {
        lines.push("", "## Additional Verified Evidence (By Taxonomy Slot)");
      }
      const orderedKeys = [
        ...slots.map((s) => String(s.num)).filter((k) => slotBuckets.has(k)),
        ...[...slotBuckets.keys()].filter((k) => !slotByNum.has(k)),
      ];
      for (const sk of orderedKeys) {
        const bucket = slotBuckets.get(sk);
        if (!bucket || (!bucket.quotes.length && !bucket.takeaways.length)) continue;
        const sMeta = slotByNum.get(sk);
        const sHeading = sMeta
          ? `Slot ${sMeta.num}: ${sMeta.name}${sMeta.label ? ` — ${sMeta.label}` : ""}`
          : `Slot ${sk}`;
        lines.push("", mode === "lens" && citedGlobalKeys.size > 0 ? `### ${sHeading}` : `## ${sHeading}`, "");
        if (includeTakeaways && bucket.takeaways.length) {
          for (const tw of bucket.takeaways) {
            if (!tw.text) continue;
            lines.push(`- Key Takeaway: ${tw.text} ${formatAnchorTag(tw.pageLabel, tw.src.citekey)}`);
          }
        }
        for (const { src, h } of bucket.quotes) {
          const cleanQ = stripNotebookLMChrome(h.text);
          if (!cleanQ) continue;
          const reason = stripNotebookLMChrome(h.reason || "");
          const noteBit = reason ? ` (Note: ${reason})` : "";
          lines.push(`- "${cleanQ}" ${formatAnchorTag(h.pageLabel, src.citekey)}${noteBit}`);
        }
      }
    }

    return lines.join("\n").trimEnd() + "\n";
  }

  // ── Zotero Web API v3 Helpers ─────────────────────────────────────────────

  function buildWebAnnotation(h, slot, { parentKey, tag = "#ai-first-pass", commentPrefix = true } = {}) {
    const hex = validHex(slot && slot.hex, "#FFD400").toLowerCase();
    const reason = String(h.reason || "").trim();
    const comment = reason ? (commentPrefix ? `[AI] ${reason}` : reason) : (commentPrefix ? "[AI]" : "");
    const tags = tag ? [{ tag: String(tag) }] : [];
    return {
      itemType: "annotation",
      parentItem: String(parentKey || ""),
      annotationType: "highlight",
      annotationText: String(h.text || ""),
      annotationComment: comment,
      annotationColor: hex,
      annotationPageLabel: String(h.pageLabel || ""),
      annotationSortIndex: String(h.sortIndex || ""),
      annotationPosition: JSON.stringify({
        pageIndex: Number(h.pageIndex) || 0,
        rects: Array.isArray(h.rects) ? h.rects : [],
      }),
      tags,
    };
  }

  function zoteroHeaders(apiKey, extra = {}) {
    return Object.assign(
      {
        "Zotero-API-Key": String(apiKey || ""),
        "Zotero-API-Version": "3",
      },
      extra
    );
  }

  function headerValue(headers, name) {
    if (!headers || typeof headers !== "object") return "";
    if (typeof headers.get === "function") {
      try {
        const v = headers.get(name) || headers.get(String(name).toLowerCase());
        if (v != null && String(v) !== "") return String(v);
      } catch (_) {}
    }
    const target = String(name).toLowerCase();
    for (const k of Object.keys(headers)) {
      if (String(k).toLowerCase() === target) return String(headers[k]);
    }
    return "";
  }

  function parseZotLitIndexedKey(raw) {
    const s = String(raw || "").trim();
    const m = /^([A-Z0-9]{8})(?:g(\d+))?$/i.exec(s);
    if (!m) return null;
    return { key: m[1].toUpperCase(), groupID: m[2] ? m[2] : null };
  }

  function libPrefixFor(libraryId, userID) {
    const lib = String(libraryId || "").trim();
    const uid = String(userID || "").trim();
    if (!lib || lib === "0" || lib === "1" || (uid && lib === uid)) return `users/${uid || lib}`;
    return `groups/${lib}`;
  }

  function randomWriteToken() {
    let out = "";
    for (let i = 0; i < 32; i++) {
      out += Math.floor(Math.random() * 16).toString(16);
    }
    return out;
  }

  async function zoteroRequest(http, { url, method = "GET", apiKey, headers = {}, body = undefined, responseType = "text" }) {
    const res = await http({
      url,
      method,
      headers: zoteroHeaders(apiKey, headers),
      body,
      responseType,
    });
    const status = res && typeof res.status === "number" ? res.status : 0;
    if (status < 200 || status >= 300) {
      const msg = (res && res.text ? res.text.slice(0, 250) : "") || `HTTP ${status}`;
      throw new Error(`Zotero Web API failed (${status}): ${redactKey(msg, apiKey)}`);
    }
    return res;
  }

  async function zoteroGetKeyInfo(http, apiKey) {
    const res = await zoteroRequest(http, {
      url: "https://api.zotero.org/keys/current",
      apiKey,
    });
    return res.json || JSON.parse(res.text);
  }

  async function zoteroFindPdfAttachment(http, { apiKey, libPrefix, key }) {
    const base = `https://api.zotero.org/${libPrefix}`;
    const itemRes = await zoteroRequest(http, {
      url: `${base}/items/${encodeURIComponent(key)}`,
      apiKey,
    });
    const item = itemRes.json || JSON.parse(itemRes.text);
    const data = item && item.data ? item.data : item;
    if (data && data.itemType === "attachment" && data.contentType === "application/pdf") {
      return item;
    }
    const chRes = await zoteroRequest(http, {
      url: `${base}/items/${encodeURIComponent(key)}/children`,
      apiKey,
    });
    const children = chRes.json || JSON.parse(chRes.text);
    if (Array.isArray(children)) {
      const pdf = children.find((c) => c && c.data && c.data.itemType === "attachment" && c.data.contentType === "application/pdf");
      if (pdf) return pdf;
    }
    return null;
  }

  async function zoteroDownloadFile(http, { apiKey, libPrefix, attKey }) {
    const res = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(attKey)}/file`,
      apiKey,
      responseType: "arraybuffer",
    });
    return res.arrayBuffer;
  }

  async function zoteroCreateItems(http, { apiKey, libPrefix, items }) {
    const list = Array.isArray(items) ? items : [];
    const created = {};
    for (let i = 0; i < list.length; i += 50) {
      const batch = list.slice(i, i + 50);
      const res = await zoteroRequest(http, {
        url: `https://api.zotero.org/${libPrefix}/items`,
        method: "POST",
        apiKey,
        headers: {
          "Content-Type": "application/json",
          "Zotero-Write-Token": randomWriteToken(),
        },
        body: JSON.stringify(batch),
      });
      const json = res.json || JSON.parse(res.text || "{}");
      if (json && json.successful) {
        for (const idx of Object.keys(json.successful)) {
          const entry = json.successful[idx];
          if (entry && entry.key) {
            created[i + Number(idx)] = entry.key;
          }
        }
      } else if (json && json.success) {
        for (const idx of Object.keys(json.success)) {
          created[i + Number(idx)] = json.success[idx];
        }
      }
    }
    return created;
  }

  async function zoteroListTaggedChildKeys(http, { apiKey, libPrefix, attKey, tag = "#ai-first-pass" }) {
    const encTag = encodeURIComponent(tag);
    const res = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(attKey)}/children?itemType=annotation&tag=${encTag}&format=keys`,
      apiKey,
    });
    const keys = String(res.text || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const version = headerValue(res.headers, "Last-Modified-Version");
    return { keys, version };
  }

  function buildZoteroVisualBookAttachment({ parentKey, title, url, tag = "🎨 Visual Book" } = {}) {
    const cleanTitle = String(title || "Visual Book").trim();
    const fullTitle = /^🎨\s*Visual Book/i.test(cleanTitle)
      ? cleanTitle
      : `🎨 Visual Book (Excalidraw): ${cleanTitle}`;
    return {
      itemType: "attachment",
      linkMode: "linked_url",
      parentItem: String(parentKey || "").trim().toUpperCase(),
      title: fullTitle,
      url: String(url || "").trim(),
      tags: tag ? [{ tag: String(tag).trim() }] : [],
    };
  }

  async function zoteroGetItem(http, { apiKey, libPrefix, key }) {
    const res = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(key)}`,
      apiKey,
    });
    return res.json || JSON.parse(res.text || "{}");
  }

  async function zoteroUpsertVisualBookAttachment(http, { apiKey, libPrefix, parentKey, title, url, tag = "🎨 Visual Book" } = {}) {
    const pKey = String(parentKey || "").trim().toUpperCase();
    if (!pKey) throw new Error("Zotero parentItem key is required to attach Visual Book");
    const payload = buildZoteroVisualBookAttachment({ parentKey: pKey, title, url, tag });

    const chRes = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(pKey)}/children?itemType=attachment`,
      apiKey,
    });
    const children = chRes.json || JSON.parse(chRes.text || "[]");
    const list = Array.isArray(children) ? children : [];

    const hasTargetTag = (d) =>
      tag && Array.isArray(d.tags) && d.tags.some((t) => t && String(t.tag || "").trim() === String(tag).trim());

    const linkedAtts = list.filter((c) => c && c.data && c.data.linkMode === "linked_url");
    let existing =
      linkedAtts.find((c) => String(c.data.url || "").trim() === payload.url) ||
      linkedAtts.find((c) => String(c.data.title || "").trim() === payload.title) ||
      linkedAtts.find((c) => hasTargetTag(c.data));

    if (existing) {
      const d = existing.data;
      const alreadyHasTag = !tag || hasTargetTag(d);
      if (String(d.url || "").trim() === payload.url && String(d.title || "").trim() === payload.title && alreadyHasTag) {
        return { action: "unchanged", key: existing.key || d.key || "" };
      }
      const nextTags = Array.isArray(d.tags) ? d.tags.map((t) => Object.assign({}, t)) : [];
      if (tag && !alreadyHasTag) nextTags.push({ tag: String(tag).trim() });
      const ver = existing.version != null ? existing.version : d.version;
      const headers = { "Content-Type": "application/json" };
      if (ver !== undefined && ver !== null && String(ver) !== "") {
        headers["If-Unmodified-Since-Version"] = String(ver);
      }
      await zoteroRequest(http, {
        url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(existing.key || d.key)}`,
        method: "PATCH",
        apiKey,
        headers,
        body: JSON.stringify({
          title: payload.title,
          url: payload.url,
          tags: nextTags,
        }),
      });
      return { action: "updated", key: existing.key || d.key || "" };
    }

    const created = await zoteroCreateItems(http, { apiKey, libPrefix, items: [payload] });
    return { action: "created", key: created[0] || "" };
  }

  async function zoteroDeleteItems(http, { apiKey, libPrefix, keys, version }) {
    const list = Array.isArray(keys) ? keys : [];
    let currentVersion = version;
    let deleted = 0;
    for (let i = 0; i < list.length; i += 50) {
      const batch = list.slice(i, i + 50);
      const headers = {};
      if (currentVersion !== undefined && currentVersion !== null && String(currentVersion) !== "") {
        headers["If-Unmodified-Since-Version"] = String(currentVersion);
      }
      const res = await zoteroRequest(http, {
        url: `https://api.zotero.org/${libPrefix}/items?itemKey=${batch.map(encodeURIComponent).join(",")}`,
        method: "DELETE",
        apiKey,
        headers,
      });
      const nextVer = headerValue(res.headers, "Last-Modified-Version");
      if (nextVer) currentVersion = nextVer;
      deleted += batch.length;
    }
    return deleted;
  }

  // ── Verbatim Markdown Semantic Highlighting Engine ("Zing" + Batch .md Triage) ──

  const MD_HIGHLIGHT_STYLES = ["layered", "highlight", "text", "underline"];
  const MD_DENSITY_PRESETS = ["sparse", "balanced", "thorough"];
  const MD_LAYERED_MODES = ["same-color", "cross-code"];

  function escapeHtmlAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\r?\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function mergeIntervals(intervals) {
    if (!intervals.length) return [];
    const sorted = intervals
      .filter((r) => Array.isArray(r) && r[1] > r[0])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (!sorted.length) return [];
    const out = [sorted[0].slice()];
    for (let i = 1; i < sorted.length; i++) {
      const cur = sorted[i];
      const prev = out[out.length - 1];
      if (cur[0] <= prev[1]) {
        if (cur[1] > prev[1]) prev[1] = cur[1];
      } else {
        out.push(cur.slice());
      }
    }
    return out;
  }

  function scanProtectedMarkdownRanges(text, { permitLayeringOnManual = false } = {}) {
    const src = String(text || "");
    const ranges = [];
    const addRegex = (re) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src)) !== null) {
        if (m[0].length > 0) {
          ranges.push([m.index, m.index + m[0].length]);
        } else {
          re.lastIndex++;
        }
      }
    };

    // 1. YAML frontmatter at start of document
    const fm = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(src);
    if (fm) ranges.push([0, fm[0].length]);

    // 2. Generated TNT AI summary & visual-book banner blocks
    addRegex(/<!--\s*TNT_AI_SUMMARY_START\s*-->[\s\S]*?<!--\s*TNT_AI_SUMMARY_END\s*-->/g);
    addRegex(/<!--\s*TNT_VISUAL_BOOK_LINK_START\s*-->[\s\S]*?<!--\s*TNT_VISUAL_BOOK_LINK_END\s*-->/g);
    addRegex(/<!--\s*TNT_METHODOLOGY_PACK_START\s*-->[\s\S]*?<!--\s*TNT_METHODOLOGY_PACK_END\s*-->/g);

    // 3. Fenced code blocks & inline code
    addRegex(/(^|\r?\n)[ \t]*(```+|~~~+)[^\n]*\r?\n[\s\S]*?\r?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g);
    addRegex(/`[^`\r\n]+`/g);

    // 4. LaTeX display & inline math
    addRegex(/\$\$[\s\S]*?\$\$/g);
    addRegex(/(?<!\\)\$(?!\s)[^$\r\n]+?(?<!\s)\$/g);

    // 5. Existing styled tags (preserve manual Note-Taker & ZotFlow highlights intact unless Permit Layering is on) + raw HTML tags
    if (!permitLayeringOnManual) {
      addRegex(/<mark\b[^>]*>[\s\S]*?<\/mark>/gi);
      addRegex(/<span\b[^>]*style=["'][^"']*(?:background-color|color)\s*:[^"']*["'][^>]*>[\s\S]*?<\/span>/gi);
      addRegex(/<u\b[^>]*style=["'][^"']*text-decoration-color\s*:[^"']*["'][^>]*>[\s\S]*?<\/u>/gi);
    }
    addRegex(/<!--[\s\S]*?-->/g);
    // Raw HTML tags themselves are ALWAYS protected so matches never straddle tag boundaries or break HTML nesting
    addRegex(/<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[^<>]*)?\/?>/g);

    // 6. Wikilinks, embeds, Markdown links/images, bare URLs
    addRegex(/!?\[\[[^\]\r\n]+\]\]/g);
    addRegex(/!?\[[^\]\r\n]*\]\([^)\r\n]+\)/g);
    addRegex(/(?:https?|zotero|obsidian):\/\/[^\s<>)\]]+/gi);

    // 7. Markdown structural prefixes (callout headers, ATX heading prefixes, blockquotes, list markers, table separators, block-refs)
    addRegex(/(^|\r?\n)[ \t]*>[ \t]*\[![^\]\r\n]+\][+-]?[^\r\n]*/g);
    addRegex(/(^|\r?\n)[ \t]*#{1,6}[ \t]+/g);
    addRegex(/(^|\r?\n)[ \t]*(?:>+[ \t]*|[-*+][ \t]+|\d+\.[ \t]+)(?:\[[ xX]\][ \t]+)?/g);
    addRegex(/(^|\r?\n)[ \t]*\|?(?:[ \t]*:?-{3,}:?[ \t]*\|)+[ \t]*:?-{3,}:?[ \t]*\|?[ \t]*(?=\r?\n|$)/g);
    addRegex(/[ \t]+\^[A-Za-z0-9_-]+(?=[ \t]*(?:\r?\n|$))/g);

    return mergeIntervals(ranges);
  }

  function intervalOverlapsAny(start, end, protectedRanges) {
    for (let i = 0; i < protectedRanges.length; i++) {
      const r = protectedRanges[i];
      if (r[0] >= end) break;
      if (r[1] > start && r[0] < end) return true;
    }
    return false;
  }

  function hasAIMarkdownHighlights(text) {
    return /data-tnt-ai=["']1["']/i.test(String(text || ""));
  }

  function stripAIMarkdownHighlights(text) {
    let out = String(text || "");
    const re = /<(mark|span|u)\b(?=[^>]*\bdata-tnt-ai=["']1["'])[^>]*>([\s\S]*?)<\/\1>/gi;
    // Unwrap nested AI tags (e.g. <mark data-tnt-ai="1"><u data-tnt-ai="1">...</u></mark>) cleanly
    for (let pass = 0; pass < 6; pass++) {
      const next = out.replace(re, "$2");
      if (next === out) break;
      out = next;
    }
    return out;
  }

  function chunkMarkdownForTriage(text, maxChars = 10000) {
    const src = String(text || "");
    const budget = Math.max(1500, Number(maxChars) || 10000);
    let bodyStart = 0;
    const fm = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(src);
    if (fm) bodyStart = fm[0].length;

    const summaryIdx = src.indexOf(SUMMARY_START, bodyStart);
    const summaryEndIdx = summaryIdx >= 0 ? src.indexOf(SUMMARY_END, summaryIdx) : -1;
    const skipRanges = [];
    if (summaryIdx >= 0 && summaryEndIdx > summaryIdx) {
      skipRanges.push([summaryIdx, summaryEndIdx + SUMMARY_END.length]);
    }

    const lineStarts = [0];
    for (let i = 0; i < src.length; i++) {
      if (src[i] === "\n") lineStarts.push(i + 1);
    }
    const lineNumAt = (pos) => {
      let lo = 0;
      let hi = lineStarts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStarts[mid] <= pos) lo = mid;
        else hi = mid - 1;
      }
      return lo + 1;
    };

    const segments = [];
    let pos = bodyStart;
    let activeHeading = "";
    const paraRe = /\r?\n[ \t]*\r?\n/g;
    paraRe.lastIndex = bodyStart;
    const pushSeg = (s, e) => {
      if (e <= s) return;
      for (const sr of skipRanges) {
        if (s < sr[1] && e > sr[0]) {
          if (s < sr[0]) pushSeg(s, sr[0]);
          if (e > sr[1]) pushSeg(sr[1], e);
          return;
        }
      }
      const slice = src.slice(s, e);
      const hMatch = /^\s*#{1,6}\s+(.+?)\s*$/m.exec(slice);
      if (hMatch) activeHeading = hMatch[1].trim();
      if (!slice.trim()) return;
      segments.push({ start: s, end: e, text: slice, heading: activeHeading, line: lineNumAt(s) });
    };

    let m;
    while ((m = paraRe.exec(src)) !== null) {
      pushSeg(pos, m.index);
      pos = m.index + m[0].length;
    }
    pushSeg(pos, src.length);

    if (!segments.length) return [];

    const chunks = [];
    let curStart = segments[0].start;
    let curEnd = segments[0].end;
    let curHeading = segments[0].heading;
    let curLine = segments[0].line;

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const combinedLen = seg.end - curStart;
      const jumpsOverSkip = skipRanges.some((sr) => sr[0] >= curEnd && sr[1] <= seg.start);
      if (!jumpsOverSkip && combinedLen <= budget) {
        curEnd = seg.end;
      } else {
        chunks.push({
          startOffset: curStart,
          endOffset: curEnd,
          text: src.slice(curStart, curEnd),
          heading: curHeading,
          startLine: curLine,
        });
        curStart = seg.start;
        curEnd = seg.end;
        curHeading = seg.heading;
        curLine = seg.line;
      }
    }
    chunks.push({
      startOffset: curStart,
      endOffset: curEnd,
      text: src.slice(curStart, curEnd),
      heading: curHeading,
      startLine: curLine,
    });
    return chunks;
  }

  function buildMarkdownCodingPrompt(
    text,
    taxonomy,
    {
      style = "layered",
      density = "balanced",
      layeredMode = "same-color",
      includeSlots = null,
      isWholeNote = false,
      permitLayeringOnManual = false,
    } = {}
  ) {
    const effStyle = MD_HIGHLIGHT_STYLES.includes(String(style || "").toLowerCase())
      ? String(style).toLowerCase()
      : "layered";
    const effDensity = MD_DENSITY_PRESETS.includes(String(density || "").toLowerCase())
      ? String(density).toLowerCase()
      : "balanced";
    const effLayered = MD_LAYERED_MODES.includes(String(layeredMode || "").toLowerCase())
      ? String(layeredMode).toLowerCase()
      : "same-color";

    const includeSet = Array.isArray(includeSlots) && includeSlots.length ? new Set(includeSlots.map(String)) : null;
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s && s.enabled !== false && (!includeSet || includeSet.has(String(s.num)))
    );

    const slotLines = activeSlots.map(
      (s) => `- Slot "${s.num}" (${s.name}${s.hex ? ` ${s.hex}` : ""}): ${s.label || s.name}`
    );

    const densityGuide =
      effDensity === "sparse"
        ? "SPARSE density (~15-25% of prose): Select ONLY the highest-signal claims, key concepts, or critical terms. Leave most sentences unmarked so the page stays calm and scannable — NEVER turn the passage into a wall of color."
        : effDensity === "thorough"
        ? "THOROUGH density (~50-65% of prose): Perform detailed qualitative coding of substantive clauses, arguments, evidence, methods, and caveats across the passage while still skipping filler transitions and boilerplate."
        : "BALANCED density (~30-45% of prose): Highlight the meaningful core claims, concepts, findings, methods, and tensions while keeping routine transitions unmarked so the visual hierarchy stays crisp (avoid turning the entire paragraph into a rainbow).";

    const layeredGuide =
      effStyle !== "layered"
        ? 'Set "emphasis" to "base" for all spans and leave "secondarySlot" as "".'
        : effLayered === "cross-code"
        ? [
            'LAYERED CROSS-CODE MODE: For standard coded clauses, set "emphasis": "base" and "secondarySlot": "".',
            'For the 1-3 highest-salience anchor phrases (which may be standalone OR a crisp key phrase nested inside a longer "base" quote), set "emphasis": "anchor" so it receives BOTH a highlight AND a bright colored underline.',
            'When a passage genuinely embodies TWO distinct taxonomy categories simultaneously (e.g., an empirical finding that also defines a core theoretical construct), set "emphasis": "anchor" and set "secondarySlot" to the second active slot number (different from "slot") so it gets a contrasting secondary-color underline. Only use "secondarySlot" when a dual-category overlap is genuinely substantive — otherwise leave "secondarySlot": "" for same-color emphasis.',
          ].join(" ")
        : [
            'LAYERED SAME-COLOR EMPHASIS MODE: For standard coded sentences/clauses, set "emphasis": "base" (soft highlight).',
            'For the 1-3 most pivotal thesis terms, anchor phrases, or standout findings (which may be standalone OR a short crisp phrase nested INSIDE a longer "base" quote!), set "emphasis": "anchor" so it receives BOTH a highlight AND a bright matching-color underline for 2-tier visual hierarchy. Leave "secondarySlot": "".',
          ].join(" ");

    const system = [
      "You are an expert scholarly qualitative coder applying a user's custom semantic color taxonomy to Markdown research prose.",
      "",
      "ACTIVE TAXONOMY SLOTS (use ONLY these slot numbers):",
      ...slotLines,
      "",
      "STRICT RULES:",
      "1. HARD VERBATIM REQUIREMENT: Every `quote` MUST be copied character-for-character verbatim from the provided Markdown text. Never paraphrase, never fix typos, never merge non-contiguous text with ellipses.",
      permitLayeringOnManual
        ? "2. SYNTAX BOUNDARIES (PERMIT LAYERING ON MANUAL HIGHLIGHTS): Never copy across blank lines, YAML frontmatter, fenced code blocks, inline `code`, `$math$`, `[[wikilinks]]`, `[markdown](links)`, URLs, `#` heading markers, `> [!callout]` headers, or HTML tag syntax itself. You MAY quote clean inner prose inside existing manual `<mark>`, `<span>`, or `<u>` highlights (stay wholly inside the inner text without including `<...>` tags) so semantic coding layers cleanly alongside the user's manual highlight."
        : "2. SYNTAX BOUNDARIES: Never copy across blank lines, YAML frontmatter, fenced code blocks, inline `code`, `$math$`, `[[wikilinks]]`, `[markdown](links)`, URLs, `#` heading markers, `> [!callout]` headers, or existing HTML tags (`<mark>`, `<span>`, `<u>`). Keep every quote purely inside normal prose text.",
      `3. DENSITY DISCIPLINE: ${densityGuide}`,
      `4. EMPHASIS & LAYERING: ${layeredGuide}`,
      "5. SLOT DISCIPLINE: Match each slot's exact semantic meaning. Reserve Knowledge Gaps / Further Research strictly for explicit unresolved gaps or future-study calls (never for empirical findings or methods being reported).",
      "6. RATIONALE: Include a concise `reason` (<= 14 words) explaining why this quote belongs to its slot.",
      isWholeNote
        ? "7. TAKEAWAYS: Also include up to 6 concise slot-grouped `takeaways` summarizing the note's main themes."
        : "7. FOCUS: Return ONLY the `spans` array for the selected passage.",
    ].join("\n");

    const user = [
      isWholeNote
        ? "Code the following Markdown research note verbatim using the active taxonomy:"
        : "Code the following selected Markdown passage verbatim using the active taxonomy:",
      "",
      "<<<MARKDOWN_TEXT",
      String(text || ""),
      "MARKDOWN_TEXT>>>",
    ].join("\n");

    const spanProps = {
      quote: { type: "STRING" },
      slot: { type: "STRING" },
      emphasis: { type: "STRING" },
      secondarySlot: { type: "STRING" },
      reason: { type: "STRING" },
    };

    const schema = {
      type: "OBJECT",
      properties: {
        spans: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: spanProps,
            required: ["quote", "slot", "emphasis", "reason"],
          },
        },
        ...(isWholeNote
          ? {
              takeaways: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    slot: { type: "STRING" },
                    text: { type: "STRING" },
                  },
                  required: ["slot", "text"],
                },
              },
            }
          : {}),
      },
      required: ["spans"],
    };

    const spanExample =
      effStyle !== "layered"
        ? '{"quote":"exact verbatim phrase","slot":"1","emphasis":"base","secondarySlot":"","reason":"brief rationale"}'
        : effLayered === "cross-code"
        ? '{"quote":"exact verbatim clause","slot":"1","emphasis":"base","secondarySlot":"","reason":"primary claim"},{"quote":"key dual-coded phrase","slot":"1","emphasis":"anchor","secondarySlot":"5","reason":"pivotal theoretical anchor"}'
        : '{"quote":"exact verbatim clause","slot":"1","emphasis":"base","secondarySlot":"","reason":"supporting detail"},{"quote":"most pivotal phrase","slot":"1","emphasis":"anchor","secondarySlot":"","reason":"core standout anchor (gets highlight + underline)"}';

    const jsonExample = isWholeNote
      ? `Respond ONLY with a single valid JSON object: {"spans":[${spanExample}],"takeaways":[{"slot":"1","text":"concise takeaway"}]}.`
      : `Respond ONLY with a single valid JSON object: {"spans":[${spanExample}]}.`;

    return { system, user, schema, jsonExample };
  }

  function parseMarkdownCodingResponse(rawText, taxonomy) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    else if (/^```(?:json)?\s*/i.test(s)) {
      s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    }
    const first = s.indexOf("{");
    if (first === -1) {
      throw new Error("No JSON object found in LLM response");
    }
    const last = s.lastIndexOf("}");
    let parsed = null;
    if (last >= first) {
      try {
        parsed = JSON.parse(s.slice(first, last + 1));
      } catch (_) {
        parsed = null;
      }
    }
    if (!parsed) {
      const slice = s.slice(first);
      const salvagedSpans = extractBalancedObjectsFromArray(slice, "spans");
      const salvagedHl = salvagedSpans.length ? salvagedSpans : extractBalancedObjectsFromArray(slice, "highlights");
      const salvagedTw = extractBalancedObjectsFromArray(slice, "takeaways");
      if (!salvagedHl.length) {
        throw new Error("Failed to parse Markdown coding JSON response");
      }
      parsed = { spans: salvagedHl, takeaways: salvagedTw };
    }

    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS;
    const validSlotNums = new Set(slots.filter((sl) => sl && sl.enabled !== false).map((sl) => String(sl.num)));

    const rawSpans = Array.isArray(parsed?.spans)
      ? parsed.spans
      : Array.isArray(parsed?.highlights)
      ? parsed.highlights
      : [];
    const spans = [];
    for (const item of rawSpans) {
      if (!item || typeof item !== "object") continue;
      const quote = String(item.quote || item.text || "").trim();
      const slot = String(item.slot || "").trim();
      if (!quote || quote.length < 4 || !validSlotNums.has(slot)) continue;
      const emphasis = String(item.emphasis || "base").toLowerCase() === "anchor" ? "anchor" : "base";
      const rawSec = String(item.secondarySlot || "").trim();
      const secondarySlot = rawSec && rawSec !== slot && validSlotNums.has(rawSec) ? rawSec : "";
      const reason = String(item.reason || "").trim().slice(0, 180);
      spans.push({ quote, slot, emphasis, secondarySlot, reason });
    }

    const rawTw = Array.isArray(parsed?.takeaways) ? parsed.takeaways : [];
    const takeaways = [];
    for (const tw of rawTw) {
      if (!tw || typeof tw !== "object") continue;
      const slot = String(tw.slot || "").trim();
      const txt = String(tw.text || "").trim();
      if (!txt || !validSlotNums.has(slot)) continue;
      takeaways.push({ slot, text: txt });
    }

    return { spans, takeaways };
  }

  function findQuoteInMarkdown(src, quote, protectedRanges, usedExactStarts) {
    const q = String(quote || "").trim();
    if (!q || q.length < 4) return null;

    let from = 0;
    while (from <= src.length - q.length) {
      const idx = src.indexOf(q, from);
      if (idx < 0) break;
      const end = idx + q.length;
      const key = `${idx}:${end}`;
      if (!usedExactStarts.has(key) && !/\r?\n[ \t]*\r?\n/.test(src.slice(idx, end)) && !intervalOverlapsAny(idx, end, protectedRanges)) {
        return { start: idx, end, matchedText: src.slice(idx, end) };
      }
      from = idx + 1;
    }

    const parts = q.split(/\s+/).filter(Boolean).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (parts.length >= 2) {
      const rx = new RegExp(parts.join("[ \\t]+(?:\\r?\\n[ \\t]*)?"), "g");
      let m;
      while ((m = rx.exec(src)) !== null) {
        const idx = m.index;
        const end = idx + m[0].length;
        const key = `${idx}:${end}`;
        if (!usedExactStarts.has(key) && !/\r?\n[ \t]*\r?\n/.test(m[0]) && !intervalOverlapsAny(idx, end, protectedRanges)) {
          return { start: idx, end, matchedText: m[0] };
        }
      }
    }
    return null;
  }

  function matchMarkdownSpans(text, proposedSpans, { protectedRanges = null, permitLayeringOnManual = false } = {}) {
    const src = String(text || "");
    const prot = Array.isArray(protectedRanges)
      ? protectedRanges
      : scanProtectedMarkdownRanges(src, { permitLayeringOnManual });
    const usedKeys = new Set();
    const matched = [];
    const dropped = [];

    for (const sp of Array.isArray(proposedSpans) ? proposedSpans : []) {
      const hit = findQuoteInMarkdown(src, sp.quote, prot, usedKeys);
      if (!hit) {
        dropped.push({ quote: sp.quote, slot: sp.slot, reason: "unverified-or-protected" });
        continue;
      }
      usedKeys.add(`${hit.start}:${hit.end}`);
      matched.push({
        start: hit.start,
        end: hit.end,
        text: hit.matchedText,
        slot: sp.slot,
        emphasis: sp.emphasis || "base",
        secondarySlot: sp.secondarySlot || "",
        reason: sp.reason || "",
        nestedAnchors: [],
      });
    }

    matched.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

    const accepted = [];
    for (const cand of matched) {
      const container = accepted.find((ex) => cand.start >= ex.start && cand.end <= ex.end);
      if (container) {
        if (cand.start === container.start && cand.end === container.end) {
          if (cand.emphasis === "anchor") {
            container.emphasis = "anchor";
            if (cand.secondarySlot) container.secondarySlot = cand.secondarySlot;
          }
          continue;
        }
        if (cand.emphasis === "anchor") {
          const overlapsInner = container.nestedAnchors.some((n) => cand.start < n.end && cand.end > n.start);
          if (!overlapsInner) {
            container.nestedAnchors.push(cand);
            continue;
          }
        }
        dropped.push({ quote: cand.text, slot: cand.slot, reason: "overlapping-span" });
        continue;
      }

      const partialOverlap = accepted.some((ex) => cand.start < ex.end && cand.end > ex.start);
      if (partialOverlap) {
        dropped.push({ quote: cand.text, slot: cand.slot, reason: "partial-overlap" });
        continue;
      }
      accepted.push(cand);
    }

    accepted.sort((a, b) => a.start - b.start);
    return { verified: accepted, dropped };
  }

  function scanManualStyleEnclosures(text) {
    const src = String(text || "");
    const out = [];
    const add = (re, kind) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src)) !== null) {
        if (!/data-tnt-ai=["']1["']/i.test(m[0])) {
          out.push({ start: m.index, end: m.index + m[0].length, kind });
        }
      }
    };
    add(/<mark\b[^>]*>[\s\S]*?<\/mark>/gi, "bg");
    add(/<span\b[^>]*style=["'][^"']*background-color\s*:[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, "bg");
    add(/<span\b[^>]*style=["'](?:[^"']*[;\s])?color\s*:[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, "text");
    add(/<u\b[^>]*style=["'][^"']*text-decoration-color\s*:[^"']*["'][^>]*>[\s\S]*?<\/u>/gi, "underline");
    return out;
  }

  function applyMarkdownHighlights(
    text,
    verifiedSpans,
    taxonomy,
    {
      style = "layered",
      layeredMode = "same-color",
      includeTooltips = true,
      highlightFormat = "mark",
      backgroundAlpha = "80",
      permitLayeringOnManual = false,
    } = {}
  ) {
    const src = String(text || "");
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS;
    const slotMap = new Map(slots.map((s) => [String(s.num), s]));
    const effStyle = MD_HIGHLIGHT_STYLES.includes(String(style || "").toLowerCase())
      ? String(style).toLowerCase()
      : "layered";
    const effLayered = MD_LAYERED_MODES.includes(String(layeredMode || "").toLowerCase())
      ? String(layeredMode).toLowerCase()
      : "same-color";
    const useSpanBg = String(highlightFormat || "mark").toLowerCase() === "span";
    const alpha = /^[0-9a-f]{2}$/i.test(String(backgroundAlpha || "")) ? String(backgroundAlpha).toLowerCase() : "80";

    const buildTitleAttr = (slotObj, reason, secSlotObj) => {
      if (!includeTooltips) return "";
      const parts = [`[AI] ${slotObj?.name || "Taxonomy"}`];
      if (secSlotObj) parts[0] += ` + ${secSlotObj.name}`;
      if (reason) parts.push(reason);
      return ` title="${escapeHtmlAttr(parts.join(": "))}"`;
    };

    const wrapHighlight = (inner, slotObj, titleAttr) => {
      const hex = validHex(slotObj?.hex, "#FFD400");
      if (useSpanBg) {
        return `<span style="background-color: ${hex}${alpha}" data-tnt-ai="1"${titleAttr}>${inner}</span>`;
      }
      const cls = slotObj?.mark || `hl-slot-${slotObj?.num || "1"}`;
      return `<mark class="${escapeHtmlAttr(cls)}" data-tnt-ai="1"${titleAttr}>${inner}</mark>`;
    };

    const wrapTextColor = (inner, slotObj, titleAttr) => {
      const hex = validHex(slotObj?.hex, "#FFD400");
      return `<span style="color: ${hex}" data-tnt-ai="1"${titleAttr}>${inner}</span>`;
    };

    const wrapUnderline = (inner, hex, titleAttr) => {
      const c = validHex(hex, "#FFD400");
      return `<u style="text-decoration-color: ${c}" data-tnt-ai="1"${titleAttr}>${inner}</u>`;
    };

    const manualEnclosures = permitLayeringOnManual ? scanManualStyleEnclosures(src) : [];
    const enclosingKinds = (s, e) => {
      let bg = false;
      let txt = false;
      let ul = false;
      for (const enc of manualEnclosures) {
        if (s >= enc.start && e <= enc.end) {
          if (enc.kind === "bg") bg = true;
          else if (enc.kind === "text") txt = true;
          else if (enc.kind === "underline") ul = true;
        }
      }
      return { bg, txt, ul };
    };

    const ordered = (Array.isArray(verifiedSpans) ? verifiedSpans : [])
      .slice()
      .sort((a, b) => b.start - a.start);

    let out = src;
    let appliedCount = 0;

    for (const sp of ordered) {
      if (sp.start < 0 || sp.end > out.length || sp.end <= sp.start) continue;
      const slotObj = slotMap.get(String(sp.slot));
      if (!slotObj) continue;
      const secSlotObj =
        effStyle === "layered" && effLayered === "cross-code" && sp.secondarySlot
          ? slotMap.get(String(sp.secondarySlot)) || null
          : null;
      const enc = permitLayeringOnManual ? enclosingKinds(sp.start, sp.end) : { bg: false, txt: false, ul: false };

      let inner = out.slice(sp.start, sp.end);

      if (effStyle === "layered" && !enc.bg && Array.isArray(sp.nestedAnchors) && sp.nestedAnchors.length) {
        const nested = sp.nestedAnchors.slice().sort((a, b) => b.start - a.start);
        for (const n of nested) {
          const relStart = n.start - sp.start;
          const relEnd = n.end - sp.start;
          if (relStart < 0 || relEnd > inner.length || relEnd <= relStart) continue;
          const nSlotObj = slotMap.get(String(n.slot)) || slotObj;
          const nSecObj = effLayered === "cross-code" && n.secondarySlot ? slotMap.get(String(n.secondarySlot)) : null;
          const uHex = effLayered === "cross-code" ? (nSecObj || nSlotObj).hex : slotObj.hex;
          const nTitle = buildTitleAttr(nSlotObj, n.reason, nSecObj);
          inner =
            inner.slice(0, relStart) +
            wrapUnderline(inner.slice(relStart, relEnd), uHex, nTitle) +
            inner.slice(relEnd);
        }
      }

      const titleAttr = buildTitleAttr(slotObj, sp.reason, secSlotObj);
      let wrapped = inner;
      if (effStyle === "text") {
        wrapped = enc.txt ? wrapUnderline(inner, slotObj.hex, titleAttr) : wrapTextColor(inner, slotObj, titleAttr);
      } else if (effStyle === "underline") {
        wrapped = enc.ul ? wrapHighlight(inner, slotObj, titleAttr) : wrapUnderline(inner, slotObj.hex, titleAttr);
      } else if (effStyle === "highlight") {
        if (enc.bg) {
          wrapped = enc.ul ? wrapTextColor(inner, slotObj, titleAttr) : wrapUnderline(inner, slotObj.hex, titleAttr);
        } else {
          wrapped = wrapHighlight(inner, slotObj, titleAttr);
        }
      } else {
        // "layered"
        if (enc.bg) {
          const uHex = secSlotObj ? secSlotObj.hex : slotObj.hex;
          wrapped = enc.ul ? wrapTextColor(inner, slotObj, titleAttr) : wrapUnderline(inner, uHex, titleAttr);
        } else if (sp.emphasis === "anchor" && (!sp.nestedAnchors || !sp.nestedAnchors.length)) {
          const uHex = secSlotObj ? secSlotObj.hex : slotObj.hex;
          wrapped = enc.ul ? wrapHighlight(inner, slotObj, titleAttr) : wrapHighlight(wrapUnderline(inner, uHex, ""), slotObj, titleAttr);
        } else {
          wrapped = wrapHighlight(inner, slotObj, titleAttr);
        }
      }

      out = out.slice(0, sp.start) + wrapped + out.slice(sp.end);
      appliedCount++;
    }

    return { text: out, appliedCount, spans: verifiedSpans };
  }

  function markdownSpansToTriagePlan(text, verifiedSpans, taxonomy, { takeaways = [], dropped = [], chunksScanned = 1 } = {}) {
    const src = String(text || "");
    const lineStarts = [0];
    for (let i = 0; i < src.length; i++) {
      if (src[i] === "\n") lineStarts.push(i + 1);
    }
    const lineAt = (offset) => {
      let lo = 0;
      let hi = lineStarts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStarts[mid] <= offset) lo = mid;
        else hi = mid - 1;
      }
      return lo + 1;
    };

    const highlights = [];
    let hid = 1;
    for (const sp of Array.isArray(verifiedSpans) ? verifiedSpans : []) {
      const ln = lineAt(sp.start || 0);
      highlights.push({
        id: `m${hid++}`,
        slot: String(sp.slot),
        pageIndex: Math.max(0, ln - 1),
        pageLabel: `L${ln}`,
        line: ln,
        text: sp.text,
        reason: sp.reason || "",
        emphasis: sp.emphasis || "base",
        secondarySlot: sp.secondarySlot || "",
        rects: [],
      });
    }

    const bySlotIds = new Map();
    for (const h of highlights) {
      if (!bySlotIds.has(h.slot)) bySlotIds.set(h.slot, []);
      bySlotIds.get(h.slot).push(h.id);
    }

    const mappedTakeaways = (Array.isArray(takeaways) ? takeaways : [])
      .map((tw) => {
        const ids = bySlotIds.get(String(tw.slot)) || [];
        if (!ids.length) return null;
        return { slot: String(tw.slot), text: tw.text, highlightIds: ids.slice(0, 3) };
      })
      .filter(Boolean);

    const totalLines = Math.max(1, lineStarts.length);
    const plan = {
      highlights,
      takeaways: mappedTakeaways,
      skipped: Array.isArray(dropped) ? dropped : [],
      pagesScanned: chunksScanned || 1,
      bodyPages: Math.max(1, Math.min(totalLines, chunksScanned || 1)),
      totalPages: Math.max(1, chunksScanned || 1),
      sourceKind: "markdown",
    };

    const verifiedCount = highlights.length;
    const droppedCount = plan.skipped.length;
    const denom = verifiedCount + droppedCount;
    const precisionPct = denom > 0 ? Math.round((verifiedCount / denom) * 1000) / 10 : 100;
    const activeSlotsUsed = new Set(highlights.map((h) => h.slot)).size;
    const warnings = [];
    if (verifiedCount === 0) {
      warnings.push({ severity: "warn", message: "No verifiable Markdown spans were matched." });
    } else if (precisionPct < 75) {
      warnings.push({ severity: "warn", message: `Low verbatim match precision (${precisionPct}%).` });
    }
    const status = warnings.length ? "warn" : "healthy";
    plan.audit = {
      ok: status === "healthy",
      status,
      verified: verifiedCount,
      skipped: droppedCount,
      precisionPct,
      bodyPages: plan.bodyPages,
      bodyCovered: verifiedCount > 0 ? plan.bodyPages : 0,
      bodyCoveragePct: verifiedCount > 0 ? 100 : 0,
      maxGap: 0,
      slotsUsed: activeSlotsUsed,
      warnings,
      summaryBadge:
        status === "healthy"
          ? `✅ Healthy · ${verifiedCount} spans · ${activeSlotsUsed} slot${activeSlotsUsed === 1 ? "" : "s"}`
          : `⚠️ ${warnings.length} check${warnings.length === 1 ? "" : "s"} · ${verifiedCount} spans`,
    };
    return plan;
  }

  async function runMarkdownTriage({
    text,
    taxonomy,
    llmConfig,
    http,
    style = "layered",
    density = "balanced",
    layeredMode = "same-color",
    includeTooltips = true,
    highlightFormat = "mark",
    backgroundAlpha = "80",
    includeSlots = null,
    isWholeNote = false,
    permitLayeringOnManual = false,
    onProgress = null,
    isCancelled = null,
    llmOverride = null,
  } = {}) {
    const src = String(text || "");
    const maxChars = isLocalLLM(llmConfig) ? 7500 : 14000;
    const chunks = isWholeNote
      ? chunkMarkdownForTriage(src, maxChars)
      : [{ startOffset: 0, endOffset: src.length, text: src, heading: "", startLine: 1 }];

    if (!chunks.length) {
      return {
        text: src,
        appliedCount: 0,
        droppedCount: 0,
        spans: [],
        plan: markdownSpansToTriagePlan(src, [], taxonomy, { chunksScanned: 0 }),
        chunksScanned: 0,
      };
    }

    const fullProt = scanProtectedMarkdownRanges(src, { permitLayeringOnManual });
    const allVerified = [];
    const allDropped = [];
    const allTakeaways = [];

    for (let i = 0; i < chunks.length; i++) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      const ch = chunks[i];
      if (typeof onProgress === "function") {
        onProgress({
          stage: "coding",
          chunkIndex: i + 1,
          totalChunks: chunks.length,
          message:
            chunks.length > 1
              ? `Coding section ${i + 1}/${chunks.length}${ch.heading ? ` (${ch.heading})` : ""}…`
              : "Coding passage…",
        });
      }

      const prompt = buildMarkdownCodingPrompt(ch.text, taxonomy, {
        style,
        density,
        layeredMode,
        includeSlots,
        isWholeNote,
        permitLayeringOnManual,
      });

      const raw =
        typeof llmOverride === "function"
          ? await llmOverride(prompt, { chunkIndex: i, totalChunks: chunks.length })
          : await callLLM(llmConfig, prompt, http, { isCancelled });

      const parsed = parseMarkdownCodingResponse(raw, taxonomy);
      const localProt = fullProt
        .filter((r) => r[1] > ch.startOffset && r[0] < ch.endOffset)
        .map((r) => [Math.max(0, r[0] - ch.startOffset), Math.min(ch.text.length, r[1] - ch.startOffset)]);

      const matched = matchMarkdownSpans(ch.text, parsed.spans, {
        protectedRanges: localProt,
        permitLayeringOnManual,
      });
      for (const sp of matched.verified) {
        allVerified.push({
          ...sp,
          start: sp.start + ch.startOffset,
          end: sp.end + ch.startOffset,
          nestedAnchors: (sp.nestedAnchors || []).map((n) => ({
            ...n,
            start: n.start + ch.startOffset,
            end: n.end + ch.startOffset,
          })),
        });
      }
      allDropped.push(...matched.dropped);
      allTakeaways.push(...parsed.takeaways);
    }

    const applied = applyMarkdownHighlights(src, allVerified, taxonomy, {
      style,
      layeredMode,
      includeTooltips,
      highlightFormat,
      backgroundAlpha,
      permitLayeringOnManual,
    });

    const plan = markdownSpansToTriagePlan(src, allVerified, taxonomy, {
      takeaways: allTakeaways,
      dropped: allDropped,
      chunksScanned: chunks.length,
    });

    return {
      text: applied.text,
      appliedCount: applied.appliedCount,
      droppedCount: allDropped.length,
      spans: allVerified,
      plan,
      audit: plan.audit,
      chunksScanned: chunks.length,
    };
  }

  // ── v1.10.0 Curated Zero-PII Discipline Methodology Packs, Milestones & Playground ──

  const BUILTIN_DISCIPLINE_PACKS = [
    {
      id: "experimental-cognitive-psychology",
      icon: "🧠",
      name: "Experimental & Cognitive Psychology",
      discipline: "Psychology & Behavioral Sciences",
      summary: "9-slot experimental coding palette + 2 pre-primed objectives for cognitive mechanisms, internal validity, power, and replication boundaries.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Core Hypothesis", label: "Primary directional predictions, preregistered aims, and central claims" },
        { num: "2", hex: "#F19837", name: "Confounds & Moderators", label: "Boundary conditions, demand characteristics, and alternative explanations" },
        { num: "3", hex: "#FF6666", name: "Nulls & Replication Risk", label: "Failed replications, underpowered cells, and reversal warnings" },
        { num: "4", hex: "#5FB236", name: "Empirical Effects", label: "Observed effect sizes, confidence intervals, manipulation checks, and outcomes" },
        { num: "5", hex: "#2EA8E5", name: "Cognitive Mechanism", label: "Latent constructs, process models, mediators, and theoretical architecture" },
        { num: "6", hex: "#9956BE", name: "Design & Stimuli", label: "Sample size, randomization, task paradigm, stimuli, and exclusion rules" },
        { num: "7", hex: "#E56EEE", name: "Ecological & Open Gaps", label: "Unresolved mechanism questions, cross-cultural transfer, and longitudinal gaps" },
        { num: "8", hex: "#7E8386", name: "Prior Paradigm Context", label: "Classic benchmark tasks, meta-analytic baselines, and historical lineage" },
        { num: "9", hex: "#FFFFFF", name: "Operational Definition", label: "Exact measurement scale, response-time cutoffs, and scoring formulas" },
      ],
      profiles: [
        {
          id: "preset_psych_mechanism",
          name: "Cognitive Mechanism & Internal Validity",
          enabled: true,
          color: "#2EA8E5",
          objective: "Evaluate how experimental manipulations isolate the target cognitive process from task artifacts and competing explanations.",
          contextBrief: "Prioritizes clear causal chain evidence: whether manipulation checks confirm construct activation, whether process-tracing or mediation distinguishes competing cognitive models, and whether stimulus controls rule out perceptual or response-bias confounds.",
          lensEntries: [
            { name: "Construct & Manipulation Fidelity", description: "How cleanly the experimental task operationalizes the target cognitive construct" },
            { name: "Process & Mediator Evidence", description: "Behavioral, computational, or physiological evidence isolating the underlying mechanism" },
            { name: "Competing Explanations", description: "Rival accounts such as speed-accuracy trade-offs, demand effects, or stimulus familiarity" },
          ],
        },
        {
          id: "preset_psych_replication",
          name: "Statistical Power & Generalizability",
          enabled: true,
          color: "#5FB236",
          objective: "Assess effect stability, sample adequacy, and boundary conditions across populations and ecological settings.",
          contextBrief: "Examines statistical precision (sample power, effect-size intervals, multiple-comparison discipline) alongside external validity constraints across participant demographics, task modalities, and naturalistic decision environments.",
          lensEntries: [
            { name: "Power & Effect Precision", description: "Sample adequacy, effect magnitude, variance, and sensitivity analyses" },
            { name: "Boundary Moderators", description: "Task parameters or individual differences where the effect attenuates or reverses" },
            { name: "Ecological Transfer", description: "Extent to which laboratory task performance generalizes to real-world settings" },
          ],
        },
      ],
    },
    {
      id: "qualitative-phenomenology-rta",
      icon: "🪶",
      name: "Qualitative Phenomenology & Reflexive Thematic Analysis",
      discipline: "Qualitative Inquiry & Interpretive Social Science",
      summary: "Interpretive 9-slot palette + 2 pre-primed objectives for lived-experience meaning-making, positionality, thick description, and negative cases.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Salient Lived Anchor", label: "Core experiential turning points and central interpretive insights" },
        { num: "2", hex: "#F19837", name: "Tensions & Reflexivity", label: "Ambivalence, researcher positionality, contradiction, and interpretive doubt" },
        { num: "3", hex: "#FF6666", name: "Rupture & Divergent Case", label: "Disconfirming accounts, negative cases, and structural breakdowns" },
        { num: "4", hex: "#5FB236", name: "Emergent Themes", label: "Developed thematic patterns, situated meanings, and cross-participant resonances" },
        { num: "5", hex: "#2EA8E5", name: "Sensitizing Concepts", label: "Phenomenological, hermeneutic, or sociocultural theoretical lenses" },
        { num: "6", hex: "#9956BE", name: "Elicitation & Analytic Craft", label: "Interview/ethnographic design, purposive sampling, coding, and bracketing" },
        { num: "7", hex: "#E56EEE", name: "Silences & Unasked Openings", label: "Unvoiced populations, temporal blind spots, and directions for deeper inquiry" },
        { num: "8", hex: "#7E8386", name: "Lifeworld & Archive Context", label: "Institutional setting, historical milieu, and situated background" },
        { num: "9", hex: "#FFFFFF", name: "Verbatim Voice Standout", label: "Vivid participant idioms, metaphors, and direct experiential expressions" },
      ],
      profiles: [
        {
          id: "preset_qual_lifeworld",
          name: "Lived Experience & Situated Meaning-Making",
          enabled: true,
          color: "#E56EEE",
          objective: "Explore how participants construct, negotiate, and narrate meaning within their concrete social and material lifeworlds.",
          contextBrief: "Focuses on rich experiential texture rather than variable reduction: how embodied routines, institutional encounters, and intersubjective norms shape participants' lived sense-making, identity work, and moments of aporia or transition.",
          lensEntries: [
            { name: "Embodied Lifeworld Texture", description: "Concrete sensory, temporal, and relational dimensions of participants' accounts" },
            { name: "Identity & Meaning Negotiation", description: "How participants interpret tensions between personal agency and social expectations" },
            { name: "Divergent & Negative Voices", description: "Accounts that complicate or resist the dominant thematic narrative" },
          ],
        },
        {
          id: "preset_qual_trustworthiness",
          name: "Methodological Integrity & Reflexive Depth",
          enabled: true,
          color: "#F19837",
          objective: "Examine analytic transparency, researcher reflexivity, and contextual transferability across qualitative interpretations.",
          contextBrief: "Evaluates qualitative rigor on constructivist terms: reflexive accounting of researcher positionality, clarity of theme development beyond topic summaries, and thick contextual grounding supporting reader transferability.",
          lensEntries: [
            { name: "Reflexivity & Bracketing", description: "Explicit reflection on how researcher standpoint and elicitation shaped data co-construction" },
            { name: "Analytic Depth vs. Topic Summary", description: "Whether themes capture shared latent meaning rather than surface interview questions" },
            { name: "Thick Contextual Grounding", description: "Sufficiency of setting and participant context to judge transferability" },
          ],
        },
      ],
    },
    {
      id: "legal-governance-policy",
      icon: "⚖️",
      name: "Legal, Governance & Policy Analysis",
      discipline: "Law, Regulation & Public Policy",
      summary: "Doctrinal & regulatory 9-slot palette + 2 pre-primed objectives for statutory rules, jurisdictional splits, enforcement, and distributional equity.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Holding & Mandate", label: "Controlling legal holding, statutory command, or primary policy directive" },
        { num: "2", hex: "#F19837", name: "Doctrinal Friction", label: "Circuit splits, constitutional tensions, ambiguity, and competing canons" },
        { num: "3", hex: "#FF6666", name: "Prohibitions & Remedies", label: "Mandatory exclusions, sanctions, injunctive relief, and liability thresholds" },
        { num: "4", hex: "#5FB236", name: "Compliance & Policy Effects", label: "Empirical regulatory outcomes, institutional behavior, and enforcement yield" },
        { num: "5", hex: "#2EA8E5", name: "Doctrinal Test & Standard", label: "Multi-prong legal tests, standards of review, and statutory definitions" },
        { num: "6", hex: "#9956BE", name: "Jurisdiction & Posture", label: "Forum, standing, procedural posture, agency mandate, and evidentiary record" },
        { num: "7", hex: "#E56EEE", name: "Regulatory Gaps & Reform", label: "Statutory loopholes, emerging technology gaps, and de lege ferenda proposals" },
        { num: "8", hex: "#7E8386", name: "Precedent & Legislative History", label: "Foundational cases, treaty lineage, committee reports, and prior rulemaking" },
        { num: "9", hex: "#FFFFFF", name: "Operative Clause", label: "Exact statutory text, treaty article, or contractual provision" },
      ],
      profiles: [
        {
          id: "preset_law_doctrine",
          name: "Doctrinal Architecture & Institutional Authority",
          enabled: true,
          color: "#FFD400",
          objective: "Analyze the controlling legal standard, allocation of institutional competence, and remedial scope across authorities.",
          contextBrief: "Maps how courts, legislatures, and administrative agencies allocate interpretive authority, define multi-factor doctrinal tests, resolve jurisdictional overlaps, and structure enforceable remedies.",
          lensEntries: [
            { name: "Controlling Standard & Elements", description: "Exact legal test, burden allocation, and threshold definitions" },
            { name: "Institutional Competence", description: "Allocation of authority among courts, agencies, states, and private actors" },
            { name: "Enforcement & Remedies", description: "Sanctions, safe harbors, private rights of action, and compliance mechanisms" },
          ],
        },
        {
          id: "preset_law_equity",
          name: "Regulatory Implementation & Distributional Impact",
          enabled: true,
          color: "#FF6666",
          objective: "Examine administrative feasibility, compliance evasion risks, and distributional consequences across affected stakeholders.",
          contextBrief: "Bridges black-letter rules with real-world governance: administrative capacity bottlenecks, strategic regulatory arbitrage, and asymmetric compliance burdens on smaller or marginalized constituencies.",
          lensEntries: [
            { name: "Administrative Feasibility", description: "Agency monitoring capacity, evidentiary burdens, and implementation costs" },
            { name: "Arbitrage & Loophole Risk", description: "Where statutory drafting leaves room for formal compliance that defeats substantive intent" },
            { name: "Distributional & Civic Equity", description: "Differential effects across stakeholders, market entrants, and vulnerable groups" },
          ],
        },
      ],
    },
    {
      id: "cs-ai-hci",
      icon: "💻",
      name: "Computer Science, AI & Human-Computer Interaction (HCI)",
      discipline: "Computing, Machine Learning & Interactive Systems",
      summary: "Systems & HCI 9-slot palette + 2 pre-primed objectives for architectural novelty, ablation rigor, compute trade-offs, and human-AI calibration.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Core Contribution", label: "Primary algorithmic, architectural, or interaction design breakthrough" },
        { num: "2", hex: "#F19837", name: "Failure Modes & Risks", label: "Hallucinations, adversarial fragility, overreliance, and socio-technical trade-offs" },
        { num: "3", hex: "#FF6666", name: "Hard Bounds & Safety", label: "Complexity lower bounds, threat models, privacy invariants, and critical constraints" },
        { num: "4", hex: "#5FB236", name: "Benchmarks & User Outcomes", label: "Quantitative metrics, ablation deltas, latency/throughput, and user study findings" },
        { num: "5", hex: "#2EA8E5", name: "Architecture & Formalism", label: "Model components, objective functions, data structures, and interaction abstractions" },
        { num: "6", hex: "#9956BE", name: "Evaluation & Baselines", label: "Datasets, baseline configurations, hyperparameters, and user-study protocols" },
        { num: "7", hex: "#E56EEE", name: "Scaling & Open Bottlenecks", label: "Out-of-distribution limits, deployment bottlenecks, and open research problems" },
        { num: "8", hex: "#7E8386", name: "Prior Systems & Baselines", label: "Comparative systems, prior SOTA benchmarks, and design lineage" },
        { num: "9", hex: "#FFFFFF", name: "Reproducibility Spec", label: "Exact loss terms, hardware budget, prompt/interface specs, and open-source artifacts" },
      ],
      profiles: [
        {
          id: "preset_cs_architecture",
          name: "Algorithmic Novelty & Ablation Rigor",
          enabled: true,
          color: "#2EA8E5",
          objective: "Separate genuine architectural or algorithmic gains from compute scaling, data leakage, or weak baseline tuning.",
          contextBrief: "Scrutinizes technical attribution: which specific component drives the ablation delta, whether baselines received matched tuning and compute budgets, and how memory, latency, and tail-case behavior scale under realistic workloads.",
          lensEntries: [
            { name: "Component Attribution (Ablations)", description: "Evidence isolating which module or design choice produces the observed gain" },
            { name: "Baseline Parity & Leakage Guards", description: "Fairness of baseline tuning, dataset contamination checks, and variance reporting" },
            { name: "Systems Efficiency & Scaling", description: "Compute, memory, latency, and cost trade-offs as input size or traffic grows" },
          ],
        },
        {
          id: "preset_cs_hci",
          name: "Human-Centered Interaction, Agency & Robustness",
          enabled: true,
          color: "#9956BE",
          objective: "Evaluate how interactive systems shape user mental models, error recovery, calibrated trust, and real-world workflow fit.",
          contextBrief: "Examines human-in-the-loop dynamics: how interface affordances communicate uncertainty, preserve user agency and inspectability, mitigate automation bias, and hold up outside short laboratory sessions.",
          lensEntries: [
            { name: "Mental Models & Inspectability", description: "How clearly users can inspect provenance, system state, and failure boundaries" },
            { name: "Calibrated Reliance & Recovery", description: "Support for detecting system errors and recovering gracefully without workflow lock-in" },
            { name: "Longitudinal Workflow Ecological Fit", description: "Evidence beyond novelty effects in realistic domain tasks" },
          ],
        },
      ],
    },
    {
      id: "biomedical-clinical-evidence",
      icon: "🩺",
      name: "Biomedical & Clinical Evidence Synthesis",
      discipline: "Medicine, Public Health & Translational Science",
      summary: "PICO & GRADE-aligned 9-slot palette + 2 pre-primed objectives for primary clinical endpoints, mechanistic biomarkers, risk of bias, and safety.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Clinical Takeaway", label: "Practice-changing conclusion, guideline implication, or primary trial verdict" },
        { num: "2", hex: "#F19837", name: "Adverse Events & Bias", label: "Toxicity signals, attrition, unblinding, confounding, and risk-of-bias flags" },
        { num: "3", hex: "#FF6666", name: "Contraindications & Safety", label: "Severe adverse events, stopping rules, black-box warnings, and exclusion hazards" },
        { num: "4", hex: "#5FB236", name: "Clinical Endpoints", label: "Primary/secondary efficacy outcomes, hazard/odds ratios, CIs, and NNT/NNH" },
        { num: "5", hex: "#2EA8E5", name: "Mechanism & Biomarkers", label: "Pathophysiology, molecular target engagement, pharmacokinetics, and surrogates" },
        { num: "6", hex: "#9956BE", name: "PICO & Trial Design", label: "Cohort inclusion criteria, randomization, dosing regimen, comparator, and follow-up" },
        { num: "7", hex: "#E56EEE", name: "Translational & Follow-Up Gaps", label: "Long-term durability unknowns, underrepresented cohorts, and next-phase trial needs" },
        { num: "8", hex: "#7E8386", name: "Prior Trials & Standard of Care", label: "Historical standard-of-care benchmarks, prior phase results, and systematic reviews" },
        { num: "9", hex: "#FFFFFF", name: "Protocol & Dosing Threshold", label: "Exact assay cutoff, dosing schedule, staging criteria, or diagnostic threshold" },
      ],
      profiles: [
        {
          id: "preset_biomed_pico",
          name: "PICO Efficacy & Clinical Magnitude",
          enabled: true,
          color: "#5FB236",
          objective: "Evaluate clinical versus statistical significance across PICO elements, comparator fidelity, and prespecified subgroups.",
          contextBrief: "Distinguishes surrogate shifts from patient-centered clinical benefit: whether comparator arms reflect current standard of care, whether absolute risk reductions and confidence intervals cross minimal clinically important differences, and whether subgroup claims are prespecified.",
          lensEntries: [
            { name: "Cohort & Comparator Fidelity", description: "Representativeness of enrolled patients and appropriateness of the control arm" },
            { name: "Clinical Effect Magnitude", description: "Absolute risk difference, confidence interval precision, and patient-relevant endpoints" },
            { name: "Subgroup & Biomarker Stratification", description: "Credibility of responder heterogeneity and target-engagement biomarkers" },
          ],
        },
        {
          id: "preset_biomed_safety",
          name: "Risk of Bias, Safety & Translational Readiness",
          enabled: true,
          color: "#F19837",
          objective: "Assess internal risk of bias (randomization, attrition, selective reporting), adverse-event profile, and real-world care feasibility.",
          contextBrief: "Applies structured critical appraisal: completeness of follow-up, intention-to-treat vs. per-protocol divergence, grade 3+ or delayed adverse events, and practical monitoring requirements in routine clinical settings.",
          lensEntries: [
            { name: "Internal Risk of Bias", description: "Allocation concealment, blinding integrity, missing-data handling, and outcome switching" },
            { name: "Safety & Tolerability Profile", description: "Adverse-event incidence, treatment discontinuation, and dose-limiting toxicities" },
            { name: "Clinical Implementation Feasibility", description: "Diagnostic prerequisites, monitoring burden, and generalizability to routine care" },
          ],
        },
      ],
    },
  ];

  function getBuiltinDisciplinePacks() {
    return BUILTIN_DISCIPLINE_PACKS.map((p) => {
      const slots = p.slots.map((s) => ({
        num: String(s.num),
        id: `slot-${s.num}`,
        enabled: true,
        hex: validHex(s.hex, "#FFD400"),
        name: s.name,
        label: s.label,
        emoji: "●",
      }));
      const profiles = normalizeResearchProfiles(JSON.parse(JSON.stringify(p.profiles)));
      return {
        id: p.id,
        icon: p.icon,
        name: p.name,
        title: p.name,
        discipline: p.discipline,
        summary: p.summary,
        slots,
        taxonomy: {
          source: "preset",
          slots,
        },
        profiles,
        objectives: profiles,
      };
    });
  }

  function getDisciplinePackById(packId) {
    const id = String(packId || "").trim().toLowerCase();
    return getBuiltinDisciplinePacks().find((p) => p.id === id) || null;
  }

  function buildDisciplinePackMarkdown(packId) {
    const pack = typeof packId === "object" && packId ? packId : getDisciplinePackById(packId);
    if (!pack) return "";
    return formatMethodologyPackMD({
      title: `${pack.name} — Methodology Pack`,
      taxonomy: pack.taxonomy,
      profiles: pack.profiles,
      pluginVersion: "1.11.0",
    });
  }

  const MILESTONE_THRESHOLDS = [10, 50, 100, 250, 500];

  const MILESTONE_APHORISMS = {
    10: [
      "10 papers triaged. A pattern is no longer an anecdote, though Reviewer 2 still has follow-up questions.",
      "10 papers triaged. Your margin notes have officially outgrown the back of an envelope.",
    ],
    50: [
      "50 papers triaged. Popper still wants to know what would falsify it.",
      "50 papers triaged. Kuhn would call this normal science; your literature matrix calls it progress.",
    ],
    100: [
      "100 papers triaged. Lakatos would admire the protective belt around your research programme.",
      "100 papers triaged. At this altitude, even the footnotes start citing one another.",
    ],
    250: [
      "250 papers triaged. Borges envisioned an infinite library; you are indexing yours with page numbers.",
    ],
    500: [
      "500 papers triaged. Your synthesis corpus now qualifies as its own epistemic archive.",
    ],
    swanson: [
      "First Swanson A-B-C bridge discovered: two non-citing literatures just connected across an unshared concept.",
      "Swanson A-B-C bridge mapped: Don Swanson linked dietary fish oil and Raynaud syndrome this way in 1986.",
    ],
  };

  function resolveTriageMilestone(prevTotal, nextTotal, alreadyShown = [], rotationSeed = 0) {
    const prev = Math.max(0, Math.floor(Number(prevTotal) || 0));
    const next = Math.max(0, Math.floor(Number(nextTotal) || 0));
    if (next <= prev) return null;
    const seen = new Set((Array.isArray(alreadyShown) ? alreadyShown : []).map((x) => Number(x)));
    let hit = null;
    for (const m of MILESTONE_THRESHOLDS) {
      if (prev < m && next >= m && !seen.has(m)) {
        hit = m;
      }
    }
    if (!hit) return null;
    const pool = MILESTONE_APHORISMS[hit] || MILESTONE_APHORISMS[50];
    const idx = Math.abs(Math.floor(Number(rotationSeed) || 0)) % pool.length;
    return {
      milestone: hit,
      totalTriaged: next,
      aphorism: pool[idx],
    };
  }

  function buildPlaygroundSampleMarkdown({ taxonomy = null, dateISO = "" } = {}) {
    const tax = taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length ? taxonomy : resolveTaxonomy();
    const slotHex = (num, fb) => {
      const found = tax.slots.find((s) => String(s.num) === String(num));
      return validHex(found && found.hex, fb);
    };
    const h4 = slotHex("4", "#5FB236").toLowerCase();
    const h5 = slotHex("5", "#2EA8E5").toLowerCase();
    const h2 = slotHex("2", "#F19837").toLowerCase();
    const h7 = slotHex("7", "#E56EEE").toLowerCase();
    const iso = dateISO || new Date().toISOString().slice(0, 10);

    return [
      "---",
      'title: "60-Second Live Playground — Urban Microclimate Sensors & Civic Adaptation"',
      'citekey: "sandbox2026microclimate"',
      "year: 2026",
      `created: "${iso}"`,
      "tags:",
      "  - taxonomy-playground",
      "  - cc-by-sandbox",
      "---",
      "",
      "# 🧪 60-Second Researcher Suite Playground (CC-BY 4.0 Sandbox)",
      "",
      "> [!tip]+ Try Every Feature Right Here in 60 Seconds (Zero Downloads Required)",
      "> 1. **10s — Manual Palette (`Alt+1..9`):** Highlight any sentence in **Paragraph 1** below to pop up the floating 9-color semantic palette (or press `Alt+6` for Methods, `Alt+4` for Findings, `Alt+7` for Gaps).",
      "> 2. **25s — AI Semantic Zing (`✨ Zing`):** Select **Paragraph 2** (60+ characters) and click **`✨ Zing`** below your selection (uses local Ollama or your BYOK key).",
      "> 3. **40s — Summary Card & Offline Visual Book (Works Offline Right Now!):** Paragraph 3 is already pre-coded below. Run **`Taxonomy Note-Taker: Insert/update taxonomy summary card`** or **`Taxonomy PDF Triage: Build offline Excalidraw visual book from current note`** (or open **Taxonomy Constellation**) to generate a full visual synthesis immediately with **zero API key**!",
      "> 4. **55s — Collector Easter Egg (*Epoché!*):** Press **`Alt+Shift+E`** (or rapid-click the **`✨`** sparkle icon 5×) to unlock the 4 museum-grade **Atelier Visual Book Themes** (*1890s Cyanotype*, *Illuminated Parchment*, *Swiss Bauhaus*, and *Obsidian Synthwave*).",
      "",
      "## 1. Methods & Deployment Scope *(Select a sentence here to test `Alt+1..9`)*",
      "",
      "Across fourteen consecutive months, eighteen solar-powered microclimate sensor nodes were co-deployed with public branch libraries and neighborhood cooling coalitions across three dense transit corridors (N = 18 stations, 5-minute sampling intervals) [p. 14]. Calibration audits paired low-cost aspirated thermistors against reference meteorological stations while resident stewards logged canopy shade, pavement albedo, and evening plaza occupancy in shared field ledgers [p. 15].",
      "",
      "## 2. Empirical Cooling & Governance Dynamics *(Select this paragraph to test `✨ Zing`)*",
      "",
      " Block-level street-tree corridors combined with permeable courtyard surfacing reduced nocturnal ambient temperatures by a mean of 2.4 °C compared with adjacent unshaded arterial blocks during four July heat-advisory waves (95% CI: 1.9–2.8 °C) [p. 19]. Crucially, sensor stations co-maintained by library youth fellows and tenant associations achieved 96.4% continuous data uptime, outperforming contractor-only municipal kiosks by twenty-two percentage points while directly informing hyperlocal misting-station hours [p. 21].",
      "",
      "## 3. Pre-Coded Synthesis Paragraph *(Ready right now for Summary Card, Offline Visual Book & Constellation!)*",
      "",
      `<span style="background-color: ${h5}40" title="Framework & Concepts">Civic microclimate commons treat environmental sensing not merely as passive telemetry, but as accountable public infrastructure linking neighborhood observation to municipal adaptation budgets</span> [p. 22]. <span style="background-color: ${h4}40" title="Empirical Findings">Neighborhoods that paired open telemetry dashboards with quarterly cooling-charter hearings secured three times as many shade-corridor retrofits within a single budget cycle</span> [p. 23]. <span style="background-color: ${h2}40" title="Tensions & Limits">However, short-term grant horizons and fragmented liability rules around sidewalk hardware repeatedly delayed sensor mounting on privately owned commercial facades</span> [p. 24]. <span style="background-color: ${h7}40" title="Knowledge Gaps">Future longitudinal studies should examine whether participatory thermal mapping sustains municipal maintenance funding across multi-year administrative transitions</span> [p. 26].`,
      "",
    ].join("\n");
  }

  function buildPlaygroundSampleZoteroHTML({ taxonomy = null } = {}) {
    const tax = taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length ? taxonomy : resolveTaxonomy();
    const slotHex = (num, fb) => {
      const found = tax.slots.find((s) => String(s.num) === String(num));
      return validHex(found && found.hex, fb);
    };
    const h4 = slotHex("4", "#5FB236").toLowerCase();
    const h5 = slotHex("5", "#2EA8E5").toLowerCase();
    const h2 = slotHex("2", "#F19837").toLowerCase();
    const h7 = slotHex("7", "#E56EEE").toLowerCase();

    return [
      "<h1>🧪 60-Second Researcher Suite Playground (CC-BY 4.0 Sandbox)</h1>",
      "<blockquote>",
      "<p><strong>Try Every Feature Right Here in 60 Seconds (Zero Downloads Required):</strong></p>",
      "<ol>",
      "<li><p><strong>10s — Manual Palette (Alt+1..9):</strong> Select any sentence in <em>Section 1</em> below to pop up the floating 9-color palette (or press <code>Alt+6</code> for Methods, <code>Alt+4</code> for Findings, <code>Alt+7</code> for Gaps).</p></li>",
      "<li><p><strong>25s — AI Semantic Zing (✨ Zing):</strong> Select <em>Section 2</em> (60+ chars) to surface the frosted-glass <strong>✨ Zing</strong> strip below your selection (when Taxonomy PDF Triage is installed).</p></li>",
      "<li><p><strong>40s — Summary Card:</strong> Click the <strong>📊 Card</strong> button on the floating palette to compile Section 3's pre-coded highlights into a structured summary block immediately!</p></li>",
      "<li><p><strong>55s — Atelier Easter Egg (Epoché!):</strong> Press <strong>Alt+Shift+E</strong> (or rapid-click the <strong>✨</strong> sparkle icon 5×) to shimmer-unlock the 4 museum-grade <strong>Atelier Visual Book Themes</strong>.</p></li>",
      "</ol>",
      "</blockquote>",
      "<h2>1. Methods &amp; Deployment Scope (Select text here to test Alt+1..9)</h2>",
      "<p>Across fourteen consecutive months, eighteen solar-powered microclimate sensor nodes were co-deployed with public branch libraries and neighborhood cooling coalitions across three dense transit corridors (N = 18 stations, 5-minute sampling intervals) [p. 14]. Calibration audits paired low-cost aspirated thermistors against reference meteorological stations while resident stewards logged canopy shade, pavement albedo, and evening plaza occupancy in shared field ledgers [p. 15].</p>",
      "<h2>2. Empirical Cooling &amp; Governance Dynamics (Select this paragraph to test ✨ Zing)</h2>",
      "<p>Block-level street-tree corridors combined with permeable courtyard surfacing reduced nocturnal ambient temperatures by a mean of 2.4 °C compared with adjacent unshaded arterial blocks during four July heat-advisory waves (95% CI: 1.9–2.8 °C) [p. 19]. Crucially, sensor stations co-maintained by library youth fellows and tenant associations achieved 96.4% continuous data uptime, outperforming contractor-only municipal kiosks by twenty-two percentage points [p. 21].</p>",
      "<h2>3. Pre-Coded Synthesis Paragraph (Ready for 📊 Summary Card!)</h2>",
      `<p><span style="background-color: ${h5}80">Civic microclimate commons treat environmental sensing not merely as passive telemetry, but as accountable public infrastructure linking neighborhood observation to municipal adaptation budgets</span> [p. 22]. <span style="background-color: ${h4}80">Neighborhoods that paired open telemetry dashboards with quarterly cooling-charter hearings secured three times as many shade-corridor retrofits within a single budget cycle</span> [p. 23]. <span style="background-color: ${h2}80">However, short-term grant horizons and fragmented liability rules around sidewalk hardware repeatedly delayed sensor mounting on privately owned commercial facades</span> [p. 24]. <span style="background-color: ${h7}80">Future longitudinal studies should examine whether participatory thermal mapping sustains municipal maintenance funding across multi-year administrative transitions</span> [p. 26].</p>`,
    ].join("");
  }

  // ── Wave 4A Output #5: Standalone Interactive Advisor / Committee HTML Brief ──

  function stripFlowerGlyph(str) {
    return String(str || "").replace(/\uD83C\uDF38/g, "●");
  }

  function safeBriefHref(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    if (/^zotero:\/\//i.test(u) || /^#[A-Za-z0-9_-]+$/.test(u)) return u;
    return "";
  }

  function sanitizeInlineSvg(raw) {
    const s = String(raw || "")
      .replace(/<\?xml[\s\S]*?\?>/gi, "")
      .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
      .replace(/<script\b[\s\S]*?<\/script>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\b(?:href|xlink:href)\s*=\s*(?:"(?:https?:|javascript:)[^"]*"|'(?:https?:|javascript:)[^']*')/gi, "")
      .trim();
    if (!s.includes("<svg") || !s.includes("</svg>")) return "";
    return stripFlowerGlyph(s);
  }

  function formatBriefDotHTML(hex) {
    const clean = validHex(hex, "#888888");
    const cls = isNearWhiteHex(clean) ? "tpt-dot tpt-dot-light" : "tpt-dot";
    return `<span class="${cls}" style="color:${clean};" aria-hidden="true">●</span>`;
  }

  function renderCompactTaxonomySvg({
    title = "Taxonomy Evidence Profile",
    subtitle = "",
    slots = [],
    counts = {},
    total = 0,
    activeProfiles = [],
    theme = "dark",
  } = {}) {
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const bg = isLight ? "#FFFFFF" : "#0B0E14";
    const cardBg = isLight ? "#F8FAFC" : "#10141C";
    const border = isLight ? "#CBD5E1" : "#1E2636";
    const titleCol = isLight ? "#0F172A" : "#EEF2F7";
    const textCol = isLight ? "#334155" : "#C2C7D0";
    const mutedCol = isLight ? "#64748B" : "#8B95A5";
    const trackCol = isLight ? "#E2E8F0" : "#182030";
    const fontStack = "ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

    const activeSlots = (Array.isArray(slots) && slots.length ? slots : DEFAULT_SLOTS)
      .filter((s) => s && (Number(counts[String(s.num)] || 0) > 0 || s.enabled !== false))
      .slice(0, 9);
    const maxCnt = Math.max(1, ...activeSlots.map((s) => Number(counts[String(s.num)] || 0)));
    const denom = Math.max(1, Number(total) || activeSlots.reduce((acc, s) => acc + Number(counts[String(s.num)] || 0), 0));
    const profs = Array.isArray(activeProfiles) ? activeProfiles.filter(Boolean).slice(0, 4) : [];

    const W = 880;
    const rowH = 34;
    const topY = 92;
    const barsEndY = topY + Math.max(1, activeSlots.length) * rowH + 14;
    const profBlockH = profs.length ? 48 : 0;
    const H = barsEndY + profBlockH + 34;

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeHtml(stripFlowerGlyph(title))}">`,
      `<rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="${bg}" stroke="${border}" stroke-width="1.5"/>`,
      `<text x="28" y="38" font-family="${fontStack}" font-size="18" font-weight="700" fill="${titleCol}">${escapeHtml(stripFlowerGlyph(title))}</text>`,
      `<text x="28" y="60" font-family="${fontStack}" font-size="12" fill="${mutedCol}">${escapeHtml(stripFlowerGlyph(subtitle || `${denom} verified passage(s) across ${activeSlots.length} taxonomy slots`))}</text>`,
      `<line x1="28" y1="74" x2="${W - 28}" y2="74" stroke="${border}" stroke-width="1"/>`,
    ];

    const labelX = 48;
    const barX = 270;
    const barW = 470;
    for (let i = 0; i < activeSlots.length; i++) {
      const s = activeSlots[i];
      const num = String(s.num);
      const cnt = Number(counts[num] || 0);
      const pct = denom > 0 ? Math.round((1000 * cnt) / denom) / 10 : 0;
      const hex = validHex(s.hex, "#38BDF8");
      const y = topY + i * rowH;
      const fillW = cnt > 0 ? Math.max(8, Math.round((cnt / maxCnt) * barW)) : 0;
      const dotStroke = isNearWhiteHex(hex) ? ` stroke="#64748B" stroke-width="1"` : "";
      const sName = stripFlowerGlyph(s.name || `Slot ${num}`).slice(0, 26);

      parts.push(
        `<circle cx="34" cy="${y + 11}" r="6" fill="${hex}"${dotStroke}/>`,
        `<text x="${labelX}" y="${y + 15}" font-family="${fontStack}" font-size="12.5" font-weight="600" fill="${textCol}">${escapeHtml(sName)}</text>`,
        `<rect x="${barX}" y="${y + 3}" width="${barW}" height="16" rx="8" fill="${trackCol}"/>`,
        fillW > 0
          ? `<rect x="${barX}" y="${y + 3}" width="${fillW}" height="16" rx="8" fill="${hex}" fill-opacity="0.88"${dotStroke}/>`
          : "",
        `<text x="${W - 28}" y="${y + 15}" font-family="${fontStack}" font-size="12" font-weight="600" fill="${titleCol}" text-anchor="end">${cnt} (${pct}%)</text>`
      );
    }

    if (profs.length) {
      const py = barsEndY + 8;
      parts.push(`<rect x="28" y="${py}" width="${W - 56}" height="34" rx="8" fill="${cardBg}" stroke="${border}" stroke-width="1"/>`);
      let px = 42;
      parts.push(`<text x="${px}" y="${py + 21}" font-family="${fontStack}" font-size="11.5" font-weight="700" fill="${mutedCol}">OBJECTIVES:</text>`);
      px += 86;
      for (const p of profs) {
        const pHex = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
        const rawPName = stripFlowerGlyph(p.name || "Objective").trim();
        const pName = rawPName.length > 36 ? rawPName.slice(0, 35).trimEnd() + "…" : rawPName;
        const chipW = Math.min(260, Math.max(92, pName.length * 6.5 + 26));
        if (px + chipW > W - 36) break;
        parts.push(
          `<circle cx="${px + 6}" cy="${py + 17}" r="4.5" fill="${pHex}"/>`,
          `<text x="${px + 16}" y="${py + 21}" font-family="${fontStack}" font-size="11.5" font-weight="600" fill="${textCol}">${escapeHtml(pName)}</text>`
        );
        px += chipW + 10;
      }
    }

    parts.push(
      `<text x="28" y="${H - 12}" font-family="${fontStack}" font-size="11" fill="${mutedCol}">Taxonomy PDF Triage · Pure-Vector Offline Synthesis Map</text>`,
      `</svg>`
    );
    return parts.filter(Boolean).join("\n");
  }

  function renderSparkbarHTML(bySlot, slots) {
    const list = Array.isArray(slots) && slots.length ? slots : DEFAULT_SLOTS;
    const segs = [];
    let total = 0;
    for (const s of list) {
      const cnt = Number((bySlot && bySlot[String(s.num)]) || 0);
      if (cnt > 0) {
        total += cnt;
        segs.push({ slot: s, cnt });
      }
    }
    if (!total) return `<span class="tpt-muted-sm">—</span>`;
    const bars = segs
      .map(({ slot, cnt }) => {
        const w = Math.max(3, Math.round((1000 * cnt) / total) / 10);
        const hex = validHex(slot.hex, "#38BDF8");
        const title = `${stripFlowerGlyph(slot.name || `Slot ${slot.num}`)}: ${cnt}`;
        return `<span class="tpt-spark-seg" style="width:${w}%;background:${hex};" title="${escapeHtml(title)}"></span>`;
      })
      .join("");
    return `<div class="tpt-spark" aria-label="Taxonomy slot distribution">${bars}</div>`;
  }

  function renderAdvisorBriefHTML(data = {}, opts = {}) {
    const src = data && typeof data === "object" ? data : {};
    const options = opts && typeof opts === "object" ? opts : {};
    const isBatch =
      options.mode === "batch" ||
      (options.mode !== "single" && Array.isArray(src.items));
    const taxonomy = options.taxonomy || src.taxonomy || resolveTaxonomy();
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length
      ? taxonomy.slots
      : DEFAULT_SLOTS
    ).map((s) => ({
      ...s,
      num: String(s.num),
      hex: validHex(s.hex, "#38BDF8"),
      name: stripFlowerGlyph(s.name || `Slot ${s.num}`),
      label: stripFlowerGlyph(s.label || ""),
      emoji: "●",
    }));
    const slotByNum = new Map(activeSlots.map((s) => [s.num, s]));
    const activeProfiles = normalizeResearchProfiles(options.activeProfiles || src.activeProfiles || []);
    const dateISO = String(options.dateISO || src.dateISO || new Date().toISOString().slice(0, 10));
    const provider = String(options.provider || src.provider || "").trim();
    const model = String(options.model || src.model || "").trim();
    const includeColorKey = options.includeColorKey !== false;
    const includeObjectiveBriefs = options.includeObjectiveBriefs !== false;

    const normalizeSingleItem = (rawItem, idx) => {
      const it = rawItem && typeof rawItem === "object" ? rawItem : {};
      const plan = it.plan && typeof it.plan === "object" ? it.plan : {};
      const synthesis = it.synthesis && typeof it.synthesis === "object" ? it.synthesis : {};
      const highlights = Array.isArray(plan.highlights)
        ? plan.highlights
        : Array.isArray(it.highlights)
        ? it.highlights
        : [];
      const takeaways = Array.isArray(plan.takeaways)
        ? plan.takeaways
        : Array.isArray(it.takeaways)
        ? it.takeaways
        : [];
      const byId = new Map(highlights.map((h) => [String(h.id), h]));
      const bySlot = {};
      const rawBySlot =
        (it.bySlot && Object.keys(it.bySlot).length && it.bySlot) ||
        (it.slotCounts && Object.keys(it.slotCounts).length && it.slotCounts) ||
        (it.audit && it.audit.bySlot && Object.keys(it.audit.bySlot).length && it.audit.bySlot) ||
        (plan.stats && plan.stats.bySlot && Object.keys(plan.stats.bySlot).length && plan.stats.bySlot) ||
        null;
      if (rawBySlot) {
        for (const [k, v] of Object.entries(rawBySlot)) {
          if (Number(v) > 0) bySlot[String(k)] = Number(v);
        }
      } else {
        for (const h of highlights) {
          if (h && h.slot != null) {
            const k = String(h.slot);
            bySlot[k] = (bySlot[k] || 0) + 1;
          }
        }
      }
      const audit =
        it.audit ||
        plan.audit ||
        (highlights.length
          ? auditTriagePlan(plan, { taxonomy, synthesis, activeProfiles })
          : null);
      const tier =
        it.tier ||
        (it.status !== "error" && it.status !== "skipped"
          ? computeReadingTier(plan, { synthesis, activeProfiles, audit, taxonomy })
          : null);
      const connList =
        (Array.isArray(synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
          ? synthesis.projectConnectionsList
          : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
          ? plan.projectConnectionsList
          : synthesis.projectConnections
          ? [synthesis.projectConnections]
          : plan.projectConnections
          ? [plan.projectConnections]
          : []);
      const linkForFn = typeof it.linkFor === "function" ? it.linkFor : typeof options.linkFor === "function" ? options.linkFor : null;
      const resolveLink = (h) => {
        if (!h) return "";
        if (h.zoteroUri) return safeBriefHref(h.zoteroUri);
        if (h.linkUrl) return safeBriefHref(h.linkUrl);
        if (linkForFn) {
          try {
            return safeBriefHref(linkForFn(h));
          } catch (_) {}
        }
        return "";
      };

      const verifiedCount = Number(
        it.verified != null ? it.verified : highlights.length || (plan.stats && plan.stats.verified) || 0
      );
      const skippedCount = Number(
        it.skipped != null ? it.skipped : (plan.skipped && plan.skipped.length) || (plan.stats && plan.stats.skipped) || 0
      );

      return {
        paperIndex: idx,
        paperAnchor: `paper-${idx + 1}`,
        title: stripFlowerGlyph(it.title || "Untitled Document"),
        subtitle: stripFlowerGlyph(it.subtitle || ""),
        citekey: deriveCitekeyFromItem(it),
        year: deriveYearFromItem(it),
        citation: stripFlowerGlyph(it.citation || ""),
        status: it.status || "done",
        error: stripFlowerGlyph(it.error || ""),
        pagesScanned: Number(it.pagesScanned || plan.pagesScanned || 0),
        verified: verifiedCount,
        skipped: skippedCount,
        thesis: stripFlowerGlyph(it.thesis || synthesis.thesis || ""),
        highlights,
        takeaways,
        byId,
        bySlot,
        audit,
        tier,
        connList,
        visualBookSvg: sanitizeInlineSvg(it.visualBookSvg || ""),
        resolveLink,
        rawPlan: plan,
        rawSynthesis: synthesis,
      };
    };

    const items = isBatch
      ? (Array.isArray(src.items) ? src.items : []).map((it, idx) => normalizeSingleItem(it, idx))
      : [normalizeSingleItem(src, 0)];

    const doneItems = items.filter((it) => it.status !== "error" && it.status !== "skipped");

    const briefTitle = stripFlowerGlyph(
      options.title ||
        (isBatch
          ? `Advisor Research Brief — ${src.scopeName || src.title || "Batch Triage"}`
          : `Advisor Research Brief — ${items[0] ? items[0].title : "Document"}`)
    );
    const briefSubtitle = stripFlowerGlyph(
      options.subtitle ||
        (isBatch
          ? `${doneItems.length}/${items.length} source${items.length === 1 ? "" : "s"} triaged · ${dateISO}${model ? ` · ${provider ? `${provider} / ` : ""}${model}` : ""}`
          : [
              items[0] && items[0].citation ? items[0].citation : items[0] && items[0].citekey ? `@${items[0].citekey}${items[0].year ? ` (${items[0].year})` : ""}` : "",
              dateISO,
              model ? `${provider ? `${provider} / ` : ""}${model}` : "",
            ]
              .filter(Boolean)
              .join(" · "))
    );

    const aggSlotCounts = {};
    let totalHighlights = 0;
    for (const it of doneItems) {
      if (it.highlights.length) {
        for (const h of it.highlights) {
          const sk = String(h.slot);
          aggSlotCounts[sk] = (aggSlotCounts[sk] || 0) + 1;
          totalHighlights++;
        }
      } else {
        for (const [sk, cnt] of Object.entries(it.bySlot || {})) {
          const n = Number(cnt || 0);
          if (n > 0) {
            aggSlotCounts[sk] = (aggSlotCounts[sk] || 0) + n;
            totalHighlights += n;
          }
        }
      }
    }

    let primarySvg = sanitizeInlineSvg(options.visualBookSvg || src.visualBookSvg || "");
    if (!primarySvg && !isBatch && items[0] && items[0].highlights.length && options.visualBookCore) {
      try {
        const vb = options.visualBookCore;
        if (typeof vb.buildVisualBookFromPlan === "function" && typeof vb.renderVisualBoardSVG === "function") {
          const p0 = items[0];
          const vbInput = vb.buildVisualBookFromPlan({
            plan: p0.rawPlan,
            taxonomy,
            title: p0.title,
            subtitle: p0.subtitle,
            citekey: p0.citekey,
            citation: p0.citation,
            thesis: p0.thesis,
            modelLabel: model ? `${provider ? `${provider} (` : ""}${model}${provider ? ")" : ""}` : "",
            dateISO,
            diagram: p0.rawSynthesis && p0.rawSynthesis.diagram ? p0.rawSynthesis.diagram : null,
            projectConnections: p0.rawSynthesis && p0.rawSynthesis.projectConnections ? p0.rawSynthesis.projectConnections : null,
            projectConnectionsList: p0.connList,
            taxonomyKeySlots: activeSlots,
            objectiveBriefs: activeProfiles,
            includeTaxonomyKey: includeColorKey,
            includeObjectiveBrief: includeObjectiveBriefs,
            linkFor: p0.resolveLink,
          });
          const res = vb.renderVisualBoardSVG(vbInput, {
            layout: options.layout || src.layout || "bento",
            theme: options.visualTheme || "dark",
            includeTaxonomyKey: includeColorKey,
            includeObjectiveBrief: includeObjectiveBriefs,
          });
          primarySvg = sanitizeInlineSvg(res && res.svg);
        }
      } catch (_) {}
    }
    if (!primarySvg) {
      primarySvg = sanitizeInlineSvg(
        renderCompactTaxonomySvg({
          title: isBatch ? `${src.scopeName || "Batch"} — Corpus Taxonomy Distribution` : `${items[0] ? items[0].title : "Paper"} — Evidence Map`,
          subtitle: `${totalHighlights} verified passage${totalHighlights === 1 ? "" : "s"} · ${doneItems.length} source${doneItems.length === 1 ? "" : "s"}`,
          slots: activeSlots,
          counts: aggSlotCounts,
          total: totalHighlights,
          activeProfiles,
          theme: "dark",
        })
      );
    }

    const prismaStats = isBatch ? summarizePrismaScreening(items) : null;
    let prismaSvg = "";
    if (isBatch) {
      prismaSvg = sanitizeInlineSvg(
        options.prismaSvg ||
          src.prismaSvg ||
          renderPrismaFlowSVG(prismaStats, {
            theme: "dark",
            title: "PRISMA Screening Flow",
            scopeName: src.scopeName || "Batch Screening",
            dateISO,
          }).svg
      );
    }

    const renderAuditPillHTML = (audit, status, errMsg) => {
      if (status === "error") {
        return `<span class="tpt-badge tpt-badge-err" title="${escapeHtml(errMsg || "Error")}">⚠ Error</span>`;
      }
      if (status === "skipped") {
        return `<span class="tpt-badge tpt-badge-muted" title="${escapeHtml(errMsg || "Skipped")}">⏭ Skipped</span>`;
      }
      if (!audit) return `<span class="tpt-badge tpt-badge-ok">✓ Verified</span>`;
      const healthy = audit.ok === true || audit.status === "healthy";
      const warns = Array.isArray(audit.warnings) ? audit.warnings : [];
      const tip = warns.length
        ? warns.map((w) => `[${w.severity || "warn"}] ${w.message}`).join(" | ")
        : `Precision: ${audit.precisionPct != null ? audit.precisionPct + "%" : "100%"} · All checks passed`;
      return `<span class="tpt-badge ${healthy ? "tpt-badge-ok" : "tpt-badge-warn"}" title="${escapeHtml(tip)}">${escapeHtml(stripFlowerGlyph(audit.summaryBadge || (healthy ? "✓ Healthy" : "⚠ Checks")))}</span>`;
    };

    const renderTierPillHTML = (tier) => {
      if (!tier || !tier.label) return "";
      const hex = validHex(tier.colorHex, "#64748B");
      return `<span class="tpt-badge tpt-tier-badge" style="border-color:${hex};" title="${escapeHtml(tier.rationale || tier.label)}">${formatBriefDotHTML(hex)} ${escapeHtml(stripFlowerGlyph(tier.label))}</span>`;
    };

    const renderObjectiveConnectionsHTML = (item) => {
      if (!item.connList || !item.connList.length) return "";
      const blocks = [];
      for (const blk of item.connList) {
        if (!blk || !Array.isArray(blk.items) || !blk.items.length) continue;
        const pHex = validHex(blk.projectColor, DEFAULT_OBJECTIVE_COLOR);
        const rows = blk.items
          .map((c) => {
            const pages = (Array.isArray(c.highlightIds) ? c.highlightIds : [])
              .map((hid) => item.byId.get(String(hid)))
              .filter(Boolean)
              .map((h) => {
                const href = item.resolveLink(h);
                const pTxt = `p. ${h.pageLabel || h.pageIndex + 1}`;
                return href
                  ? `<a class="tpt-page-chip" href="${escapeHtml(href)}" title="Optional — opens highlight in Zotero if installed">${escapeHtml(pTxt)} ↗</a>`
                  : `<span class="tpt-page-chip">${escapeHtml(pTxt)}</span>`;
              });
            const uniquePages = [...new Set(pages)];
            const searchBlob = `${c.lens || ""} ${c.text || ""} ${blk.projectTitle || ""} ${item.title}`.toLowerCase();
            return `<li class="tpt-conn-item" data-search="${escapeHtml(searchBlob)}"><strong>${escapeHtml(stripFlowerGlyph(c.lens || "Lens"))}:</strong> ${escapeHtml(stripFlowerGlyph(c.text || ""))}${uniquePages.length ? ` <span class="tpt-chip-row">${uniquePages.join(" ")}</span>` : ""}</li>`;
          })
          .join("");
        blocks.push(
          `<div class="tpt-obj-conn" style="border-left-color:${pHex};">` +
            `<div class="tpt-obj-conn-head">${formatBriefDotHTML(pHex)} <span>Why It Matters — ${escapeHtml(stripFlowerGlyph(blk.projectTitle || "Research Objective"))}</span></div>` +
            `<ul class="tpt-conn-list">${rows}</ul>` +
          `</div>`
        );
      }
      return blocks.join("");
    };

    const renderPaperQuoteDrawersHTML = (item) => {
      const grouped = new Map();
      for (const h of item.highlights) {
        const sk = String(h.slot);
        if (!grouped.has(sk)) grouped.set(sk, { quotes: [], takeaways: [] });
        grouped.get(sk).quotes.push(h);
      }
      for (const tw of item.takeaways) {
        const sk = String(tw.slot);
        if (!grouped.has(sk)) grouped.set(sk, { quotes: [], takeaways: [] });
        grouped.get(sk).takeaways.push(tw);
      }

      const orderedSlotNums = [
        ...activeSlots.map((s) => s.num).filter((n) => grouped.has(n)),
        ...[...grouped.keys()].filter((k) => !slotByNum.has(k)),
      ];

      if (!orderedSlotNums.length) {
        return `<p class="tpt-muted-sm">No verbatim passages recorded for this source.</p>`;
      }

      const drawers = [];
      for (const sk of orderedSlotNums) {
        const bucket = grouped.get(sk);
        const slot = slotByNum.get(sk) || { num: sk, hex: "#38BDF8", name: `Slot ${sk}`, label: "" };
        const hex = validHex(slot.hex, "#38BDF8");

        const twHtml = bucket.takeaways.length
          ? `<div class="tpt-takeaways"><div class="tpt-sub-kicker">Key Takeaways</div><ul>${bucket.takeaways
              .map((tw) => {
                const text = stripFlowerGlyph(tw.text || "");
                const searchBlob = `${text} ${slot.name} ${item.title} ${item.citekey}`.toLowerCase();
                return `<li class="tpt-takeaway-item" data-slot="${escapeHtml(sk)}" data-paper="${escapeHtml(item.paperAnchor)}" data-search="${escapeHtml(searchBlob)}">${escapeHtml(text)}</li>`;
              })
              .join("")}</ul></div>`
          : "";

        const quotesHtml = bucket.quotes
          .map((h) => {
            const qText = stripFlowerGlyph(h.text || "");
            const reason = stripFlowerGlyph(h.reason || "").trim();
            const pageLabel = String(h.pageLabel || (h.pageIndex != null ? h.pageIndex + 1 : "")).trim();
            const href = item.resolveLink(h);
            const searchBlob = `${qText} ${reason} ${pageLabel} ${slot.name} ${item.title} ${item.citekey}`.toLowerCase();
            return (
              `<article class="tpt-quote-card" style="border-left-color:${hex};" data-slot="${escapeHtml(sk)}" data-paper="${escapeHtml(item.paperAnchor)}" data-search="${escapeHtml(searchBlob)}">` +
                `<div class="tpt-quote-meta">` +
                  `<span class="tpt-quote-slot">${formatBriefDotHTML(hex)} ${escapeHtml(slot.name)}</span>` +
                  (pageLabel ? `<span class="tpt-page-pill">p. ${escapeHtml(pageLabel)}</span>` : "") +
                  (href
                    ? `<a class="tpt-zot-link no-print" href="${escapeHtml(href)}" title="Optional — opens highlight directly in Zotero if installed locally; full quote is displayed verbatim here">Open in Zotero ↗</a>`
                    : "") +
                `</div>` +
                `<blockquote class="tpt-quote-text">“${escapeHtml(qText)}”</blockquote>` +
                (reason
                  ? `<div class="tpt-quote-reason"><span class="tpt-ai-tag">[AI]</span> ${escapeHtml(reason)}</div>`
                  : "") +
              `</article>`
            );
          })
          .join("");

        drawers.push(
          `<details class="tpt-drawer" open data-slot="${escapeHtml(sk)}" data-paper="${escapeHtml(item.paperAnchor)}">` +
            `<summary class="tpt-drawer-head">` +
              `<span class="tpt-drawer-title">${formatBriefDotHTML(hex)} <strong>${escapeHtml(slot.name)}</strong>${slot.label ? ` <span class="tpt-drawer-sub">— ${escapeHtml(slot.label)}</span>` : ""}</span>` +
              `<span class="tpt-drawer-count" data-base-count="${bucket.quotes.length}">${bucket.quotes.length} passage${bucket.quotes.length === 1 ? "" : "s"}</span>` +
            `</summary>` +
            `<div class="tpt-drawer-body">${twHtml}<div class="tpt-quote-grid">${quotesHtml}</div></div>` +
          `</details>`
        );
      }
      return drawers.join("");
    };

    const slotPillsHtml = [
      `<button type="button" class="tpt-slot-pill is-active" data-slot="all" aria-pressed="true"><span class="tpt-dot" style="color:var(--accent);" aria-hidden="true">●</span> All <span class="tpt-pill-count">${totalHighlights}</span></button>`,
      ...activeSlots
        .filter((s) => Number(aggSlotCounts[s.num] || 0) > 0)
        .map((s) => {
          const cnt = Number(aggSlotCounts[s.num] || 0);
          return `<button type="button" class="tpt-slot-pill" data-slot="${escapeHtml(s.num)}" style="--pill-hex:${s.hex};" aria-pressed="false" title="${escapeHtml(s.label || s.name)}">${formatBriefDotHTML(s.hex)} ${escapeHtml(s.name)} <span class="tpt-pill-count">${cnt}</span></button>`;
        }),
    ].join("");

    let objectiveBriefsHtml = "";
    if (includeObjectiveBriefs && activeProfiles.length) {
      const cards = activeProfiles
        .map((p) => {
          const pHex = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
          const lenses = (Array.isArray(p.lensEntries) && p.lensEntries.length
            ? p.lensEntries
            : (Array.isArray(p.lenses) ? p.lenses : []).map((name) => ({ name, description: "" }))
          )
            .map(
              (l) =>
                `<li><strong>${escapeHtml(stripFlowerGlyph(l.name))}</strong>${l.description ? `: ${escapeHtml(stripFlowerGlyph(l.description))}` : ""}</li>`
            )
            .join("");
          return (
            `<div class="tpt-obj-card" style="border-left-color:${pHex};">` +
              `<div class="tpt-obj-card-title">${formatBriefDotHTML(pHex)} ${escapeHtml(stripFlowerGlyph(p.name || "Research Objective"))}</div>` +
              (p.objective ? `<p class="tpt-obj-goal">${escapeHtml(stripFlowerGlyph(p.objective))}</p>` : "") +
              (p.contextBrief ? `<p class="tpt-obj-brief">${escapeHtml(stripFlowerGlyph(p.contextBrief))}</p>` : "") +
              (lenses ? `<ul class="tpt-lens-list">${lenses}</ul>` : "") +
            `</div>`
          );
        })
        .join("");
      objectiveBriefsHtml =
        `<section class="tpt-section" id="sec-objectives">` +
          `<h2 class="tpt-sec-title">Research Objectives &amp; Analytical Lenses</h2>` +
          `<div class="tpt-obj-grid">${cards}</div>` +
        `</section>`;
    }

    let batchExecHtml = "";
    if (isBatch) {
      const healthyCount = doneItems.filter((it) => !it.audit || it.audit.ok === true || it.audit.status === "healthy").length;
      const kpis = [
        { label: "Sources Identified", val: prismaStats.identified, accent: "#38BDF8" },
        { label: "Screened / Triaged", val: prismaStats.screened, accent: "#22C55E" },
        { label: "Verified Passages", val: totalHighlights, accent: "var(--kpi-gold)" },
        { label: "Tier 1 Full Read", val: prismaStats.tier1, accent: "#E8590C" },
        { label: "Tier 2 Skim", val: prismaStats.tier2, accent: "#F59F00" },
        { label: "Tier 3 Parked", val: prismaStats.tier3, accent: "#64748B" },
        { label: "Self-Audit Healthy", val: `${healthyCount}/${doneItems.length}`, accent: "#10B981" },
      ]
        .map(
          (k) =>
            `<div class="tpt-kpi"><div class="tpt-kpi-val" style="color:${k.accent};">${escapeHtml(String(k.val))}</div><div class="tpt-kpi-lbl">${escapeHtml(k.label)}</div></div>`
        )
        .join("");

      const tableRows = items
        .map((it) => {
          const searchBlob = `${it.title} ${it.citekey} ${it.year} ${it.thesis} ${it.tier ? it.tier.label : ""}`.toLowerCase();
          return (
            `<tr class="tpt-batch-row" data-paper="${escapeHtml(it.paperAnchor)}" data-search="${escapeHtml(searchBlob)}">` +
              `<td><a class="tpt-paper-jump" href="#${escapeHtml(it.paperAnchor)}">${escapeHtml(it.title)}</a>` +
                `<div class="tpt-row-meta">@${escapeHtml(it.citekey)}${it.year ? ` · ${escapeHtml(it.year)}` : ""}${it.pagesScanned ? ` · ${it.pagesScanned} pp` : ""}</div></td>` +
              `<td>${renderTierPillHTML(it.tier) || `<span class="tpt-muted-sm">—</span>`}</td>` +
              `<td class="tpt-num">${it.verified}</td>` +
              `<td class="tpt-spark-cell">${renderSparkbarHTML(it.bySlot, activeSlots)}</td>` +
              `<td>${renderAuditPillHTML(it.audit, it.status, it.error)}</td>` +
            `</tr>`
          );
        })
        .join("");

      batchExecHtml =
        `<section class="tpt-section" id="sec-executive">` +
          `<h2 class="tpt-sec-title">Executive Batch Screening Summary</h2>` +
          `<div class="tpt-kpi-grid">${kpis}</div>` +
          `<div class="tpt-table-wrap">` +
            `<table class="tpt-exec-table">` +
              `<thead><tr><th>Source</th><th>PRISMA Tier</th><th class="tpt-num">Passages</th><th>Taxonomy Distribution</th><th>Self-Audit Health</th></tr></thead>` +
              `<tbody>${tableRows}</tbody>` +
            `</table>` +
          `</div>` +
          (prismaSvg
            ? `<details class="tpt-drawer tpt-svg-drawer" open><summary class="tpt-drawer-head"><span class="tpt-drawer-title">PRISMA Screening Flow Diagram</span><span class="tpt-drawer-count">${prismaStats.included}/${prismaStats.screened} included</span></summary><div class="tpt-prisma-box">${prismaSvg}</div></details>`
            : "") +
        `</section>`;
    }

    const visualMapHtml = primarySvg
      ? `<section class="tpt-section" id="sec-visual">` +
          `<div class="tpt-sec-head">` +
            `<h2 class="tpt-sec-title">Visual Synthesis Map</h2>` +
            `<div class="tpt-zoom-bar no-print" role="toolbar" aria-label="SVG zoom controls">` +
              `<button type="button" class="tpt-btn" data-zoom="out" title="Zoom out">−</button>` +
              `<span class="tpt-zoom-readout" id="tpt-zoom-pct">100%</span>` +
              `<button type="button" class="tpt-btn" data-zoom="in" title="Zoom in">+</button>` +
              `<button type="button" class="tpt-btn" data-zoom="reset" title="Fit to width">Fit</button>` +
            `</div>` +
          `</div>` +
          `<div class="tpt-svg-viewport" id="tpt-svg-viewport" tabindex="0" aria-label="Zoomable vector visual book">` +
            `<div class="tpt-svg-stage" id="tpt-svg-stage">${primarySvg}</div>` +
          `</div>` +
        `</section>`
      : "";

    const paperSelectHtml =
      isBatch && doneItems.length > 1
        ? `<select id="tpt-paper-filter" class="tpt-select" aria-label="Filter by paper">` +
            `<option value="all">All Papers (${doneItems.length})</option>` +
            doneItems
              .map((it) => `<option value="${escapeHtml(it.paperAnchor)}">${escapeHtml(it.title.slice(0, 72))}</option>`)
              .join("") +
          `</select>`
        : "";

    const papersHtml = doneItems
      .map((it) => {
        const singleHeader = isBatch
          ? `<div class="tpt-paper-head">` +
              `<div><h3 class="tpt-paper-title">${escapeHtml(it.title)}</h3>` +
                `<div class="tpt-paper-sub">@${escapeHtml(it.citekey)}${it.year ? ` (${escapeHtml(it.year)})` : ""}${it.citation ? ` · ${escapeHtml(it.citation)}` : ""}</div>` +
              `</div>` +
              `<div class="tpt-badge-group">${renderTierPillHTML(it.tier)}${renderAuditPillHTML(it.audit, it.status, it.error)}</div>` +
            `</div>`
          : "";
        const thesisHtml = it.thesis
          ? `<div class="tpt-thesis-card"><div class="tpt-sub-kicker">Core Thesis</div><p>${escapeHtml(it.thesis)}</p></div>`
          : "";
        const perPaperSvgHtml =
          isBatch && it.visualBookSvg
            ? `<details class="tpt-drawer tpt-svg-drawer"><summary class="tpt-drawer-head"><span class="tpt-drawer-title">Visual Book Map — ${escapeHtml(it.title)}</span><span class="tpt-drawer-count">Vector SVG</span></summary><div class="tpt-prisma-box">${it.visualBookSvg}</div></details>`
            : "";
        return (
          `<section class="tpt-paper-section" id="${escapeHtml(it.paperAnchor)}" data-paper="${escapeHtml(it.paperAnchor)}">` +
            singleHeader +
            thesisHtml +
            renderObjectiveConnectionsHTML(it) +
            perPaperSvgHtml +
            renderPaperQuoteDrawersHTML(it) +
          `</section>`
        );
      })
      .join("");

    const topBadgesHtml = !isBatch && items[0]
      ? `<div class="tpt-badge-group">` +
          renderTierPillHTML(items[0].tier) +
          renderAuditPillHTML(items[0].audit, items[0].status, items[0].error) +
          `<span class="tpt-badge tpt-badge-muted">${items[0].verified} verified · ${items[0].pagesScanned || 0} pp</span>` +
        `</div>`
      : `<div class="tpt-badge-group">` +
          `<span class="tpt-badge tpt-badge-muted">${doneItems.length} source${doneItems.length === 1 ? "" : "s"} · ${totalHighlights} passages</span>` +
        `</div>`;

    const colorKeyHtml = includeColorKey
      ? `<section class="tpt-section tpt-key-section" id="sec-key">` +
          `<h2 class="tpt-sec-title">Color Taxonomy Codebook</h2>` +
          `<div class="tpt-key-grid">` +
            activeSlots
              .map(
                (s) =>
                  `<div class="tpt-key-item">${formatBriefDotHTML(s.hex)} <div><strong>${escapeHtml(s.name)}</strong>${s.label ? `<div class="tpt-muted-sm">${escapeHtml(s.label)}</div>` : ""}</div></div>`
              )
              .join("") +
          `</div>` +
        `</section>`
      : "";

    const css = [
      `:root,[data-theme="dark"]{color-scheme:dark;--bg-page:#05070a;--bg-surface:#0b0e14;--bg-card:#10141c;--bg-elev:#151b26;--bg-input:#0d1118;--text-primary:#eef2f7;--text-prose:#c2c7d0;--text-muted:#8b95a5;--border:#1e2636;--border-strong:#2c374d;--accent:#38bdf8;--kpi-gold:#ffd400;--ok:#22c55e;--warn:#f59e0b;--err:#ef4444;}`,
      `[data-theme="light"]{color-scheme:light;--bg-page:#f6f8fb;--bg-surface:#ffffff;--bg-card:#ffffff;--bg-elev:#f1f5f9;--bg-input:#ffffff;--text-primary:#0f172a;--text-prose:#334155;--text-muted:#64748b;--border:#e2e8f0;--border-strong:#cbd5e1;--accent:#0284c7;--kpi-gold:#b45309;--ok:#15803d;--warn:#b45309;--err:#b91c1c;}`,
      `*,*::before,*::after{box-sizing:border-box;}`,
      `html,body{margin:0;padding:0;background:var(--bg-page);color:var(--text-prose);font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.58;-webkit-font-smoothing:antialiased;}`,
      `a{color:var(--accent);text-decoration:none;}a:hover{text-decoration:underline;}`,
      `.tpt-topbar{position:sticky;top:0;z-index:20;background:var(--bg-surface);border-bottom:1px solid var(--border);backdrop-filter:blur(10px);}`,
      `.tpt-topbar-inner{max-width:1180px;margin:0 auto;padding:14px 22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;}`,
      `.tpt-title-block h1{margin:0;font-size:1.28rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.01em;}`,
      `.tpt-subtitle{font-size:0.84rem;color:var(--text-muted);margin-top:3px;}`,
      `.tpt-top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}`,
      `.tpt-btn{appearance:none;background:var(--bg-card);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:8px;padding:6px 11px;font-size:0.82rem;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s;}`,
      `.tpt-btn:hover{background:var(--bg-elev);border-color:var(--accent);}`,
      `.tpt-main{max-width:1180px;margin:0 auto;padding:22px 22px 56px;display:flex;flex-direction:column;gap:22px;}`,
      `.tpt-section{background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;}`,
      `.tpt-sec-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;}`,
      `.tpt-sec-title{margin:0 0 12px;font-size:1.02rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.01em;}`,
      `.tpt-sec-head .tpt-sec-title{margin-bottom:0;}`,
      `.tpt-badge-group{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}`,
      `.tpt-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:0.76rem;font-weight:600;border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text-primary);}`,
      `.tpt-badge-ok{border-color:rgba(34,197,94,.45);color:var(--ok);}`,
      `.tpt-badge-warn{border-color:rgba(245,158,11,.5);color:var(--warn);}`,
      `.tpt-badge-err{border-color:rgba(239,68,68,.5);color:var(--err);}`,
      `.tpt-badge-muted{color:var(--text-muted);}`,
      `.tpt-dot{display:inline-block;font-size:0.95em;line-height:1;vertical-align:baseline;}`,
      `.tpt-dot-light{text-shadow:0 0 1px #475569,0 0 2px #475569;}`,
      `.tpt-kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px;}`,
      `.tpt-kpi{background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:12px 14px;}`,
      `.tpt-kpi-val{font-size:1.45rem;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums;}`,
      `.tpt-kpi-lbl{font-size:0.75rem;color:var(--text-muted);margin-top:4px;}`,
      `.tpt-table-wrap{overflow-x:auto;border:1px solid var(--border);border-radius:10px;margin-bottom:14px;}`,
      `.tpt-exec-table{width:100%;border-collapse:collapse;font-size:0.86rem;}`,
      `.tpt-exec-table th,.tpt-exec-table td{padding:10px 12px;border-bottom:1px solid var(--border);text-align:left;vertical-align:middle;}`,
      `.tpt-exec-table th{background:var(--bg-card);color:var(--text-muted);font-size:0.75rem;text-transform:uppercase;letter-spacing:0.04em;}`,
      `.tpt-exec-table tr:last-child td{border-bottom:none;}`,
      `.tpt-exec-table tr.is-hidden{display:none;}`,
      `.tpt-num{text-align:right;font-variant-numeric:tabular-nums;font-weight:600;}`,
      `.tpt-paper-jump{color:var(--text-primary);font-weight:600;}`,
      `.tpt-row-meta{font-size:0.76rem;color:var(--text-muted);margin-top:2px;}`,
      `.tpt-spark-cell{min-width:130px;}`,
      `.tpt-spark{display:flex;height:9px;border-radius:999px;overflow:hidden;background:var(--bg-elev);border:1px solid var(--border);}`,
      `.tpt-spark-seg{display:block;height:100%;}`,
      `.tpt-zoom-bar{display:inline-flex;align-items:center;gap:6px;}`,
      `.tpt-zoom-readout{font-size:0.8rem;color:var(--text-muted);min-width:44px;text-align:center;font-variant-numeric:tabular-nums;}`,
      `.tpt-svg-viewport{overflow:auto;background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:12px;max-height:72vh;cursor:grab;}`,
      `.tpt-svg-viewport:active{cursor:grabbing;}`,
      `.tpt-svg-stage{transform-origin:0 0;transition:transform .08s ease-out;display:inline-block;min-width:100%;}`,
      `.tpt-svg-stage svg,.tpt-prisma-box svg{max-width:100%;height:auto;display:block;margin:0 auto;}`,
      `.tpt-prisma-box{padding:12px;overflow-x:auto;}`,
      `.tpt-toolbar{background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;padding:14px 18px;display:flex;flex-direction:column;gap:12px;}`,
      `.tpt-filter-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;}`,
      `.tpt-search-wrap{display:flex;align-items:center;gap:8px;flex:1 1 280px;}`,
      `.tpt-search{width:100%;background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:8px;padding:8px 12px;font-size:0.88rem;}`,
      `.tpt-search:focus{outline:2px solid var(--accent);outline-offset:1px;}`,
      `.tpt-select{background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:8px;padding:8px 10px;font-size:0.84rem;max-width:280px;}`,
      `.tpt-pills{display:flex;flex-wrap:wrap;gap:7px;}`,
      `.tpt-slot-pill{appearance:none;display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;background:var(--bg-card);color:var(--text-prose);border:1px solid var(--border-strong);font-size:0.8rem;font-weight:600;cursor:pointer;transition:all .15s;}`,
      `.tpt-slot-pill:hover{background:var(--bg-elev);}`,
      `.tpt-slot-pill.is-active{background:var(--bg-elev);color:var(--text-primary);border-color:var(--pill-hex,var(--accent));box-shadow:0 0 0 1px var(--pill-hex,var(--accent));}`,
      `.tpt-pill-count{font-size:0.74rem;color:var(--text-muted);font-variant-numeric:tabular-nums;}`,
      `.tpt-match-status{font-size:0.8rem;color:var(--text-muted);}`,
      `.tpt-obj-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;}`,
      `.tpt-obj-card{background:var(--bg-card);border:1px solid var(--border);border-left:4px solid var(--accent);border-radius:10px;padding:14px 16px;}`,
      `.tpt-obj-card-title{font-weight:700;color:var(--text-primary);font-size:0.95rem;margin-bottom:6px;}`,
      `.tpt-obj-goal{margin:0 0 6px;font-size:0.87rem;color:var(--text-primary);}`,
      `.tpt-obj-brief{margin:0 0 8px;font-size:0.83rem;color:var(--text-prose);}`,
      `.tpt-lens-list{margin:0;padding-left:18px;font-size:0.82rem;color:var(--text-prose);}`,
      `.tpt-lens-list li{margin-bottom:4px;}`,
      `.tpt-paper-section{background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:14px;scroll-margin-top:84px;}`,
      `.tpt-paper-section.is-hidden{display:none;}`,
      `.tpt-paper-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border);}`,
      `.tpt-paper-title{margin:0;font-size:1.08rem;color:var(--text-primary);}`,
      `.tpt-paper-sub{font-size:0.8rem;color:var(--text-muted);margin-top:2px;}`,
      `.tpt-thesis-card{background:var(--bg-card);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:10px;padding:12px 15px;}`,
      `.tpt-thesis-card p{margin:4px 0 0;color:var(--text-primary);font-size:0.93rem;}`,
      `.tpt-sub-kicker{font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);}`,
      `.tpt-obj-conn{background:var(--bg-card);border:1px solid var(--border);border-left:4px solid var(--accent);border-radius:10px;padding:12px 15px;}`,
      `.tpt-obj-conn-head{font-weight:700;color:var(--text-primary);font-size:0.9rem;margin-bottom:8px;display:flex;align-items:center;gap:6px;}`,
      `.tpt-conn-list{margin:0;padding-left:18px;font-size:0.87rem;display:flex;flex-direction:column;gap:6px;}`,
      `.tpt-conn-item.is-hidden{display:none;}`,
      `.tpt-chip-row{display:inline-flex;flex-wrap:wrap;gap:4px;margin-left:4px;}`,
      `.tpt-page-chip{display:inline-block;padding:1px 6px;border-radius:6px;font-size:0.75rem;background:var(--bg-elev);border:1px solid var(--border-strong);color:var(--accent);font-variant-numeric:tabular-nums;}`,
      `.tpt-drawer{background:var(--bg-card);border:1px solid var(--border);border-radius:10px;overflow:hidden;}`,
      `.tpt-drawer.is-hidden{display:none;}`,
      `.tpt-drawer-head{list-style:none;cursor:pointer;padding:11px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--bg-elev);user-select:none;}`,
      `.tpt-drawer-head::-webkit-details-marker{display:none;}`,
      `.tpt-drawer-title{font-size:0.9rem;color:var(--text-primary);display:flex;align-items:center;gap:7px;flex-wrap:wrap;}`,
      `.tpt-drawer-sub{font-size:0.79rem;color:var(--text-muted);font-weight:400;}`,
      `.tpt-drawer-count{font-size:0.76rem;color:var(--text-muted);white-space:nowrap;font-variant-numeric:tabular-nums;}`,
      `.tpt-drawer-body{padding:12px 14px;display:flex;flex-direction:column;gap:10px;}`,
      `.tpt-takeaways{background:var(--bg-surface);border:1px solid var(--border);border-radius:8px;padding:10px 12px;}`,
      `.tpt-takeaways ul{margin:6px 0 0;padding-left:18px;font-size:0.86rem;}`,
      `.tpt-takeaway-item.is-hidden{display:none;}`,
      `.tpt-quote-grid{display:flex;flex-direction:column;gap:10px;}`,
      `.tpt-quote-card{background:var(--bg-surface);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:8px;padding:11px 14px;break-inside:avoid;}`,
      `.tpt-quote-card.is-hidden{display:none;}`,
      `.tpt-quote-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px;font-size:0.78rem;}`,
      `.tpt-quote-slot{font-weight:600;color:var(--text-primary);display:inline-flex;align-items:center;gap:5px;}`,
      `.tpt-page-pill{padding:1px 7px;border-radius:6px;background:var(--bg-elev);border:1px solid var(--border-strong);color:var(--text-primary);font-weight:600;font-variant-numeric:tabular-nums;}`,
      `.tpt-zot-link{margin-left:auto;font-size:0.76rem;color:var(--accent);font-weight:600;}`,
      `.tpt-quote-text{margin:0;padding:0;font-size:0.9rem;color:var(--text-prose);}`,
      `.tpt-quote-reason{margin-top:7px;font-size:0.81rem;color:var(--text-muted);}`,
      `.tpt-ai-tag{font-weight:700;color:var(--accent);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.75rem;}`,
      `.tpt-key-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;}`,
      `.tpt-key-item{display:flex;align-items:flex-start;gap:8px;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;padding:9px 11px;font-size:0.83rem;}`,
      `.tpt-muted-sm{font-size:0.8rem;color:var(--text-muted);}`,
      `.tpt-footer{text-align:center;font-size:0.78rem;color:var(--text-muted);padding-top:12px;border-top:1px solid var(--border);}`,
      `@media print{`,
      `  :root,[data-theme="dark"],[data-theme="light"]{color-scheme:light;--bg-page:#ffffff;--bg-surface:#ffffff;--bg-card:#ffffff;--bg-elev:#f8fafc;--text-primary:#111827;--text-prose:#1f2937;--text-muted:#4b5563;--border:#d1d5db;--border-strong:#9ca3af;--accent:#0369a1;--kpi-gold:#b45309;}`,
      `  html,body{background:#ffffff;color:#1f2937;print-color-adjust:exact;-webkit-print-color-adjust:exact;}`,
      `  .no-print{display:none;}`,
      `  .tpt-topbar{position:static;border-bottom:2px solid #d1d5db;}`,
      `  .tpt-main{max-width:none;padding:12px 0;}`,
      `  .tpt-section,.tpt-paper-section,.tpt-drawer,.tpt-quote-card{break-inside:avoid;}`,
      `  .tpt-svg-viewport{max-height:none;overflow:visible;border:none;padding:0;}`,
      `  .tpt-svg-stage{transform:none;}`,
      `}`,
    ].join("\n");

    const script = `(function(){
  var root = document.documentElement;
  var themeBtn = document.getElementById("tpt-theme-btn");
  function applyTheme(t) {
    var mode = t === "light" ? "light" : "dark";
    root.setAttribute("data-theme", mode);
    root.style.colorScheme = mode;
    root.style.background = mode === "light" ? "#f6f8fb" : "#05070a";
    if (themeBtn) themeBtn.textContent = mode === "dark" ? "☀️ Light" : "🌙 Dark";
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var cur = root.getAttribute("data-theme") || "dark";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }
  var printBtn = document.getElementById("tpt-print-btn");
  if (printBtn) {
    printBtn.addEventListener("click", function () { window.print(); });
  }

  var activeSlot = "all";
  var searchEl = document.getElementById("tpt-search");
  var paperEl = document.getElementById("tpt-paper-filter");
  var matchEl = document.getElementById("tpt-match-status");
  var pills = Array.prototype.slice.call(document.querySelectorAll(".tpt-slot-pill"));
  var quotes = Array.prototype.slice.call(document.querySelectorAll(".tpt-quote-card"));
  var takeaways = Array.prototype.slice.call(document.querySelectorAll(".tpt-takeaway-item"));
  var drawers = Array.prototype.slice.call(document.querySelectorAll(".tpt-drawer[data-slot]"));
  var papers = Array.prototype.slice.call(document.querySelectorAll(".tpt-paper-section"));
  var batchRows = Array.prototype.slice.call(document.querySelectorAll(".tpt-batch-row"));

  function applyFilters() {
    var q = (searchEl && searchEl.value ? searchEl.value : "").trim().toLowerCase();
    var pFilter = paperEl ? paperEl.value : "all";
    var visibleQuotes = 0;

    for (var i = 0; i < quotes.length; i++) {
      var el = quotes[i];
      var slotOk = activeSlot === "all" || el.getAttribute("data-slot") === activeSlot;
      var paperOk = pFilter === "all" || el.getAttribute("data-paper") === pFilter;
      var textOk = !q || (el.getAttribute("data-search") || "").indexOf(q) !== -1;
      var show = slotOk && paperOk && textOk;
      el.classList.toggle("is-hidden", !show);
      if (show) visibleQuotes++;
    }
    for (var t = 0; t < takeaways.length; t++) {
      var tw = takeaways[t];
      var twSlotOk = activeSlot === "all" || tw.getAttribute("data-slot") === activeSlot;
      var twPaperOk = pFilter === "all" || tw.getAttribute("data-paper") === pFilter;
      var twTextOk = !q || (tw.getAttribute("data-search") || "").indexOf(q) !== -1;
      tw.classList.toggle("is-hidden", !(twSlotOk && twPaperOk && twTextOk));
    }
    for (var d = 0; d < drawers.length; d++) {
      var dr = drawers[d];
      var drSlotOk = activeSlot === "all" || dr.getAttribute("data-slot") === activeSlot;
      var drPaperOk = pFilter === "all" || dr.getAttribute("data-paper") === pFilter;
      var visInDr = dr.querySelectorAll(".tpt-quote-card:not(.is-hidden)").length;
      var visTwInDr = dr.querySelectorAll(".tpt-takeaway-item:not(.is-hidden)").length;
      var showDr = drSlotOk && drPaperOk && (visInDr > 0 || visTwInDr > 0);
      dr.classList.toggle("is-hidden", !showDr);
      var cntEl = dr.querySelector(".tpt-drawer-count");
      if (cntEl) cntEl.textContent = visInDr + " passage" + (visInDr === 1 ? "" : "s");
    }
    for (var p = 0; p < papers.length; p++) {
      var sec = papers[p];
      var pid = sec.getAttribute("data-paper");
      var hideSec = pFilter !== "all" && pid !== pFilter;
      sec.classList.toggle("is-hidden", hideSec);
    }
    for (var r = 0; r < batchRows.length; r++) {
      var row = batchRows[r];
      var rPaperOk = pFilter === "all" || row.getAttribute("data-paper") === pFilter;
      var rTextOk = !q || (row.getAttribute("data-search") || "").indexOf(q) !== -1;
      row.classList.toggle("is-hidden", !(rPaperOk && rTextOk));
    }
    if (matchEl) {
      matchEl.textContent = "Showing " + visibleQuotes + " of " + quotes.length + " verified passage" + (quotes.length === 1 ? "" : "s");
    }
  }

  pills.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var val = btn.getAttribute("data-slot") || "all";
      activeSlot = activeSlot === val && val !== "all" ? "all" : val;
      pills.forEach(function (b) {
        var isOn = (b.getAttribute("data-slot") || "all") === activeSlot;
        b.classList.toggle("is-active", isOn);
        b.setAttribute("aria-pressed", String(isOn));
      });
      applyFilters();
    });
  });
  if (searchEl) {
    searchEl.addEventListener("input", applyFilters);
    searchEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { searchEl.value = ""; applyFilters(); }
    });
  }
  if (paperEl) paperEl.addEventListener("change", applyFilters);

  var expBtn = document.getElementById("tpt-expand-all");
  var colBtn = document.getElementById("tpt-collapse-all");
  if (expBtn) expBtn.addEventListener("click", function () {
    document.querySelectorAll(".tpt-drawer").forEach(function (d) { d.open = true; });
  });
  if (colBtn) colBtn.addEventListener("click", function () {
    document.querySelectorAll(".tpt-drawer").forEach(function (d) { d.open = false; });
  });

  var vp = document.getElementById("tpt-svg-viewport");
  var stage = document.getElementById("tpt-svg-stage");
  var pctEl = document.getElementById("tpt-zoom-pct");
  var scale = 1;
  function setZoom(next) {
    scale = Math.max(0.4, Math.min(3.5, Math.round(next * 100) / 100));
    if (stage) stage.style.transform = "scale(" + scale + ")";
    if (pctEl) pctEl.textContent = Math.round(scale * 100) + "%";
  }
  document.querySelectorAll("[data-zoom]").forEach(function (b) {
    b.addEventListener("click", function () {
      var act = b.getAttribute("data-zoom");
      if (act === "in") setZoom(scale + 0.2);
      else if (act === "out") setZoom(scale - 0.2);
      else setZoom(1);
    });
  });
  if (vp) {
    vp.addEventListener("wheel", function (ev) {
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
        setZoom(scale + (ev.deltaY < 0 ? 0.15 : -0.15));
      }
    }, { passive: false });
    var dragging = false, sx = 0, sy = 0, sl = 0, st = 0;
    vp.addEventListener("mousedown", function (ev) {
      if (ev.button !== 0) return;
      dragging = true;
      sx = ev.clientX; sy = ev.clientY;
      sl = vp.scrollLeft; st = vp.scrollTop;
    });
    window.addEventListener("mousemove", function (ev) {
      if (!dragging) return;
      vp.scrollLeft = sl - (ev.clientX - sx);
      vp.scrollTop = st - (ev.clientY - sy);
    });
    window.addEventListener("mouseup", function () { dragging = false; });
  }
  applyFilters();
})();`;

    const html = [
      `<!DOCTYPE html>`,
      `<html lang="en" data-theme="dark" style="color-scheme:dark;background:#05070a;">`,
      `<head>`,
      `<meta charset="utf-8">`,
      `<meta name="viewport" content="width=device-width,initial-scale=1">`,
      `<meta name="color-scheme" content="dark light">`,
      `<title>${escapeHtml(briefTitle)}</title>`,
      `<style>${css}</style>`,
      `</head>`,
      `<body>`,
      `<header class="tpt-topbar">`,
      `  <div class="tpt-topbar-inner">`,
      `    <div class="tpt-title-block">`,
      `      <h1>${escapeHtml(briefTitle)}</h1>`,
      `      <div class="tpt-subtitle">${escapeHtml(briefSubtitle)}</div>`,
      `    </div>`,
      `    <div class="tpt-top-actions">`,
      `      ${topBadgesHtml}`,
      `      <button type="button" class="tpt-btn no-print" id="tpt-print-btn" title="Print or save as crisp light-paper PDF">🖨️ Print / PDF</button>`,
      `      <button type="button" class="tpt-btn no-print" id="tpt-theme-btn" title="Switch between OLED Dark and Light Paper themes">☀️ Light</button>`,
      `    </div>`,
      `  </div>`,
      `</header>`,
      `<main class="tpt-main">`,
      batchExecHtml,
      visualMapHtml,
      objectiveBriefsHtml,
      `<section class="tpt-toolbar no-print" aria-label="Evidence filters">`,
      `  <div class="tpt-filter-row">`,
      `    <div class="tpt-search-wrap">`,
      `      <input type="search" id="tpt-search" class="tpt-search" placeholder="Search verbatim quotes, rationales, pages, or concepts…" aria-label="Search verbatim quotes">`,
      `      ${paperSelectHtml}`,
      `    </div>`,
      `    <div class="tpt-top-actions">`,
      `      <button type="button" class="tpt-btn" id="tpt-expand-all">Expand All</button>`,
      `      <button type="button" class="tpt-btn" id="tpt-collapse-all">Collapse All</button>`,
      `    </div>`,
      `  </div>`,
      `  <div class="tpt-pills" role="group" aria-label="Filter by taxonomy category">${slotPillsHtml}</div>`,
      `  <div class="tpt-match-status" id="tpt-match-status">Showing ${totalHighlights} of ${totalHighlights} verified passage${totalHighlights === 1 ? "" : "s"}</div>`,
      `</section>`,
      papersHtml,
      colorKeyHtml,
      `<footer class="tpt-footer">100% offline self-contained research brief · Generated by Taxonomy PDF Triage (${escapeHtml(dateISO)}) · Every passage verified verbatim against source text layers.</footer>`,
      `</main>`,
      `<script>${script}</script>`,
      `</body>`,
      `</html>`,
    ]
      .filter(Boolean)
      .join("\n");

    return stripFlowerGlyph(html);
  }

  // ── Wave 4A Output #6: Verbatim-Grounded Defense / Qualifying Exam / Viva Prep Q&A Deck ──

  const DEFENSE_QA_ARCHETYPES = {
    operationalization: {
      id: "operationalization",
      label: "Operationalization & Construct",
      shortLabel: "Operationalization",
      tag: "operationalization",
      defaultSlots: ["5"],
      promptHint: "How did the author define, conceptualize, or operationalize a key construct or variable?",
    },
    methodology: {
      id: "methodology",
      label: "Methodological Scrutiny",
      shortLabel: "Methodology",
      tag: "methodology",
      defaultSlots: ["6", "2"],
      promptHint: "What research design choice, sampling boundary, ethical tension, or limitation constrains the claim?",
    },
    finding: {
      id: "finding",
      label: "Empirical Finding & Evidence",
      shortLabel: "Finding",
      tag: "finding",
      defaultSlots: ["4"],
      promptHint: "What core empirical finding, effect, or evidence did the author report on the cited page?",
    },
    gap_defense: {
      id: "gap_defense",
      label: "Knowledge Gap & Committee Defense",
      shortLabel: "Gap & Defense",
      tag: "gap-defense",
      defaultSlots: ["7"],
      promptHint: "What open knowledge gap remains for our study, and how might an exam committee probe or challenge it?",
    },
  };

  function normalizeDefenseArchetype(raw, slotNum = "") {
    const k = String(raw || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (DEFENSE_QA_ARCHETYPES[k]) return DEFENSE_QA_ARCHETYPES[k];
    if (/operat|construct|defin|concept|framework|theor/.test(k)) return DEFENSE_QA_ARCHETYPES.operationalization;
    if (/method|scrutin|design|limit|ethic|tension|sample/.test(k)) return DEFENSE_QA_ARCHETYPES.methodology;
    if (/find|empir|result|evid|outcome/.test(k)) return DEFENSE_QA_ARCHETYPES.finding;
    if (/gap|defen|viva|committee|future|matter|lens/.test(k)) return DEFENSE_QA_ARCHETYPES.gap_defense;
    const sn = String(slotNum || "");
    if (sn === "5") return DEFENSE_QA_ARCHETYPES.operationalization;
    if (sn === "6" || sn === "2") return DEFENSE_QA_ARCHETYPES.methodology;
    if (sn === "4") return DEFENSE_QA_ARCHETYPES.finding;
    if (sn === "7") return DEFENSE_QA_ARCHETYPES.gap_defense;
    return DEFENSE_QA_ARCHETYPES.finding;
  }

  function sanitizeAnkiTagToken(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "slot";
  }

  function tsvEscapeField(val) {
    return stripFlowerGlyph(String(val == null ? "" : val))
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "")
      .replace(/\t+/g, " ")
      .replace(/\n/g, "<br>")
      .trim();
  }

  function formatSourceAuthorYear(item = {}) {
    const ck = deriveCitekeyFromItem(item);
    const yr = deriveYearFromItem(item);
    const cit = stripFlowerGlyph(item.citation || "").trim();
    if (cit && cit.length <= 42) return cit;
    if (ck && ck !== "source") {
      return yr && !ck.includes(yr) ? `@${ck} (${yr})` : `@${ck}`;
    }
    const t = stripFlowerGlyph(item.title || "Source").trim();
    const shortT = t.length > 44 ? t.slice(0, 41).trimEnd() + "…" : t;
    return yr ? `${shortT} (${yr})` : shortT;
  }

  function extractClozePromptCue(text, reason = "") {
    const cleanReason = stripFlowerGlyph(reason || "").replace(/^\[AI\]\s*/i, "").trim();
    const cleanText = stripFlowerGlyph(text || "").replace(/\s+/g, " ").trim();
    if (cleanReason && cleanReason.length >= 12 && cleanReason.length <= 120) {
      return cleanReason.replace(/[.?!]+$/, "");
    }
    // Pick a salient clause or noun phrase from the verbatim quote
    const firstSentence = cleanText.split(/(?<=[.!?])\s+/)[0] || cleanText;
    if (firstSentence.length <= 110) return firstSentence.replace(/[.?!]+$/, "");
    return firstSentence.slice(0, 100).replace(/\s+\S*$/, "").trim() + "…";
  }

  function buildClozeSnippet(quote) {
    const clean = stripFlowerGlyph(quote || "").replace(/\s+/g, " ").trim();
    if (!clean) return { clozeText: "", clozeTerm: "" };
    // Prefer a quantitative stat or quoted/capitalized multi-word phrase, else a mid-sentence 2-4 word span
    const statM = /\b(\d+(?:\.\d+)?\s*(?:%|°C|ms|pp|times|fold|SD|CI|p\s*[<>=]\s*0?\.\d+|N\s*=\s*\d+))\b/i.exec(clean);
    if (statM && statM[1]) {
      return {
        clozeTerm: statM[1],
        clozeText: clean.replace(statM[1], `==${statM[1]}==`),
      };
    }
    const words = clean.split(" ");
    if (words.length >= 8) {
      const startIdx = Math.min(words.length - 4, Math.max(2, Math.floor(words.length * 0.35)));
      const span = words.slice(startIdx, startIdx + 3).join(" ").replace(/^[,;:"'()]+|[,;:"'().!?]+$/g, "");
      if (span.length >= 6) {
        return {
          clozeTerm: span,
          clozeText: clean.replace(span, `==${span}==`),
        };
      }
    }
    return { clozeTerm: "", clozeText: clean };
  }

  function buildDefenseQAPrompt({
    title = "Untitled",
    citation = "",
    citekey = "",
    year = "",
    plan = null,
    highlights = null,
    takeaways = null,
    synthesis = null,
    taxonomy = null,
    activeProfiles = [],
    maxCards = 8,
  } = {}) {
    const tax = taxonomy || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const hlList = (Array.isArray(highlights) ? highlights : Array.isArray(plan && plan.highlights) ? plan.highlights : [])
      .filter((h) => h && h.id && String(h.text || "").trim() && String(h.pageLabel || "").trim());
    const twList = Array.isArray(takeaways) ? takeaways : Array.isArray(plan && plan.takeaways) ? plan.takeaways : [];
    const connList =
      (Array.isArray(synthesis && synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
        ? synthesis.projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : synthesis && synthesis.projectConnections
        ? [synthesis.projectConnections]
        : plan && plan.projectConnections
        ? [plan.projectConnections]
        : []);
    const profiles = normalizeResearchProfiles(activeProfiles || []);

    const sourceLabel = formatSourceAuthorYear({ title, citation, citekey, year });
    const evidenceLines = hlList.slice(0, 60).map((h) => {
      const s = slotByNum.get(String(h.slot));
      const sName = s ? stripFlowerGlyph(s.name) : `Slot ${h.slot}`;
      const rBit = h.reason ? ` | Note: ${stripFlowerGlyph(h.reason).slice(0, 140)}` : "";
      return `- [${h.id}] (Slot ${h.slot}: ${sName} | p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).slice(0, 320)}"${rBit}`;
    });

    const connLines = [];
    for (const blk of connList) {
      if (!blk || !Array.isArray(blk.items)) continue;
      for (const c of blk.items) {
        if (!c || !c.text) continue;
        const ids = Array.isArray(c.highlightIds) ? c.highlightIds.join(", ") : "";
        connLines.push(
          `- [${stripFlowerGlyph(blk.projectTitle || "Objective")} / ${stripFlowerGlyph(c.lens || "Lens")}] (IDs: ${ids}): ${stripFlowerGlyph(c.text)}`
        );
      }
    }

    const twLines = twList.slice(0, 12).map((tw) => {
      const ids = Array.isArray(tw.highlightIds) ? tw.highlightIds.join(", ") : "";
      return `- (Slot ${tw.slot} | IDs: ${ids}): ${stripFlowerGlyph(tw.text)}`;
    });

    const limit = Math.max(2, Math.min(16, Number(maxCards) || 8));

    return [
      `You are preparing a doctoral Qualifying Exam / Dissertation Defense / Viva Voce Q&A study deck for the paper "${stripFlowerGlyph(title)}" (${sourceLabel}).`,
      "",
      "STRICT GROUNDING RULES (NON-NEGOTIABLE):",
      "1. EVERY card MUST cite one or more exact highlightIds from the VERIFIED PASSAGES list below.",
      "2. Cards without a valid surviving highlightId or without a verified printed page number are AUTOMATICALLY DISCARDED.",
      "3. Never fabricate statistics, findings, methods, or page numbers not explicitly present in the verified passages.",
      `4. Return at most ${limit} high-leverage scholarly critique & recall cards covering these 4 archetypes where evidence exists:`,
      '   - "operationalization" (Slot 5 / Constructs): How did the author define, conceptualize, or operationalize a key construct or variable?',
      '   - "methodology" (Slot 6 + Slot 2 / Design & Limitations): What design choice, boundary condition, ethical tension, or methodological limitation constrains the claim?',
      '   - "finding" (Slot 4 / Empirical Results): What core empirical finding or evidence did the author report on the cited page?',
      '   - "gap_defense" (Slot 7 + Why It Matters): What open knowledge gap remains for our study, and how might a committee member probe or challenge it?',
      "",
      "Return ONLY valid JSON matching this schema:",
      "{",
      '  "cards": [',
      "    {",
      '      "archetype": "operationalization" | "methodology" | "finding" | "gap_defense",',
      '      "slot": "5",',
      '      "question": "Specific exam/defense question referencing Author (Year) and construct/page",',
      '      "answer": "Concise, rigorous, evidence-backed answer grounded strictly in the cited passage(s)",',
      '      "committeeProbe": "One sharp follow-up question an examiner or Reviewer #2 might ask next",',
      '      "highlightIds": ["h1"]',
      "    }",
      "  ]",
      "}",
      "",
      profiles.length
        ? `ACTIVE RESEARCH OBJECTIVES:\n${profiles.map((p) => `- ${stripFlowerGlyph(p.name)}: ${stripFlowerGlyph(p.objective || "")}`).join("\n")}\n`
        : "",
      connLines.length ? `GROUNDED "WHY IT MATTERS" CONNECTIONS:\n${connLines.join("\n")}\n` : "",
      twLines.length ? `SYNTHESIZED TAKEAWAYS:\n${twLines.join("\n")}\n` : "",
      `VERIFIED PASSAGES (${hlList.length} total):`,
      evidenceLines.join("\n"),
    ]
      .filter((x) => x !== "")
      .join("\n");
  }

  function parseAndValidateDefenseQA(
    rawText,
    {
      plan = null,
      highlights = null,
      taxonomy = null,
      title = "Untitled",
      citekey = "",
      year = "",
      citation = "",
      linkFor = null,
      pdfPath = "",
    } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const hlList = Array.isArray(highlights) ? highlights : Array.isArray(plan && plan.highlights) ? plan.highlights : [];
    const byId = new Map();
    for (const h of hlList) {
      if (h && h.id != null) byId.set(String(h.id), h);
    }

    let parsed = null;
    if (rawText && typeof rawText === "object") {
      parsed = rawText;
    } else {
      try {
        let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        const fence = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(s);
        if (fence) s = fence[1].trim();
        const firstObj = s.indexOf("{");
        const lastObj = s.lastIndexOf("}");
        const firstArr = s.indexOf("[");
        const lastArr = s.lastIndexOf("]");
        if (firstArr !== -1 && lastArr > firstArr && (firstObj === -1 || firstArr < firstObj)) {
          parsed = JSON.parse(s.slice(firstArr, lastArr + 1));
        } else if (firstObj !== -1 && lastObj > firstObj) {
          parsed = JSON.parse(s.slice(firstObj, lastObj + 1));
        }
      } catch (_) {
        parsed = null;
      }
    }

    const rawCards = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.cards)
      ? parsed.cards
      : parsed && Array.isArray(parsed.qa)
      ? parsed.qa
      : [];

    const ck = deriveCitekeyFromItem({ title, citekey, citation });
    const yr = deriveYearFromItem({ title, citekey, year, citation });
    const srcAuthorYear = formatSourceAuthorYear({ title, citekey: ck, year: yr, citation });
    const cards = [];
    const dropped = [];
    const seenKeys = new Set();

    const resolveBacklink = (h) => {
      if (!h) return "";
      if (h.zoteroUri && /^zotero:\/\//i.test(String(h.zoteroUri))) return String(h.zoteroUri);
      if (h.linkUrl && /^(?:zotero:\/\/|\[\[)/i.test(String(h.linkUrl))) return String(h.linkUrl);
      if (typeof linkFor === "function") {
        try {
          const u = String(linkFor(h) || "").trim();
          if (u) return u;
        } catch (_) {}
      }
      if (pdfPath && h.pageIndex != null) {
        return `[[${pdfPath}#page=${Number(h.pageIndex) + 1}]]`;
      }
      return "";
    };

    for (let i = 0; i < rawCards.length; i++) {
      const c = rawCards[i];
      if (!c || typeof c !== "object") {
        dropped.push({ reason: "invalid_entry", index: i });
        continue;
      }
      const question = stripFlowerGlyph(c.question || c.front || c.q || "").replace(/[ \t\r\n]+/g, " ").trim();
      const answer = stripFlowerGlyph(c.answer || c.back || c.a || "")
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((ln) => ln.replace(/[ \t]+/g, " ").trim())
        .filter(Boolean)
        .join("\n")
        .trim();
      if (!question || !answer) {
        dropped.push({ reason: "empty_qa", question, answer });
        continue;
      }

      const rawIds = Array.isArray(c.highlightIds)
        ? c.highlightIds
        : c.highlightId != null
        ? [c.highlightId]
        : Array.isArray(c.highlight_ids)
        ? c.highlight_ids
        : [];
      const surviving = [];
      const seenHids = new Set();
      for (const rid of rawIds) {
        const key = String(rid || "").trim();
        if (!key || seenHids.has(key)) continue;
        const found = byId.get(key);
        if (found) {
          seenHids.add(key);
          surviving.push(found);
        }
      }

      if (!surviving.length) {
        dropped.push({
          reason: "ungrounded_highlight_id",
          question,
          proposedIds: rawIds.map(String),
        });
        continue;
      }

      const pageLabels = [
        ...new Set(
          surviving
            .map((h) => String(h.pageLabel || "").trim())
            .filter(Boolean)
        ),
      ];
      if (!pageLabels.length) {
        dropped.push({
          reason: "missing_page_citation",
          question,
          highlightIds: surviving.map((h) => String(h.id)),
        });
        continue;
      }

      const firstH = surviving[0];
      const slotNum =
        c.slot != null && surviving.some((h) => String(h.slot) === String(c.slot))
          ? String(c.slot)
          : String(firstH.slot || "1");
      const slotMeta = slotByNum.get(slotNum) || { num: slotNum, hex: "#38BDF8", name: `Slot ${slotNum}`, label: "" };
      const arch = normalizeDefenseArchetype(c.archetype || c.type, slotNum);
      const dedupKey = `${arch.id}::${question.toLowerCase().slice(0, 96)}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const cloze = buildClozeSnippet(firstH.text);
      cards.push({
        id: `qa_${cards.length + 1}`,
        archetype: arch.id,
        archetypeLabel: arch.label,
        archetypeTag: arch.tag,
        slot: slotNum,
        slotName: stripFlowerGlyph(slotMeta.name || `Slot ${slotNum}`),
        slotHex: validHex(slotMeta.hex, "#38BDF8"),
        question,
        answer,
        committeeProbe: stripFlowerGlyph(c.committeeProbe || c.probe || "").replace(/\s+/g, " ").trim(),
        clozeTerm: stripFlowerGlyph(c.clozeTerm || cloze.clozeTerm || "").trim(),
        clozeText: cloze.clozeText,
        highlightIds: surviving.map((h) => String(h.id)),
        pageLabels,
        quotes: surviving.map((h) => ({
          id: String(h.id),
          slot: String(h.slot),
          pageLabel: String(h.pageLabel).trim(),
          text: stripFlowerGlyph(h.text || "").trim(),
          reason: stripFlowerGlyph(h.reason || "").trim(),
          backlink: resolveBacklink(h),
        })),
        citekey: ck,
        year: yr,
        sourceTitle: stripFlowerGlyph(title || "Untitled").trim(),
        citation: stripFlowerGlyph(citation || "").trim(),
        authorYear: srcAuthorYear,
        backlink: resolveBacklink(firstH),
        grounded: true,
        mode: "llm",
      });
    }

    return {
      cards,
      dropped,
      stats: {
        totalProposed: rawCards.length,
        grounded: cards.length,
        dropped: dropped.length,
      },
      mode: "llm",
    };
  }

  function buildOfflineDefenseQADeck(input = {}, opts = {}) {
    const options = opts && typeof opts === "object" ? opts : {};
    const tax = options.taxonomy || (input && input.taxonomy) || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const maxCardsPerPaper = Math.max(1, Math.min(24, Number(options.maxCardsPerPaper) || 12));

    const opSlots = findSlotNumbersMatching(tax, /\b(?:framework|theor|concept|variable|term|construct|operat|defin|mechanism|standard|formalism)\b/i, ["5"]);
    const methSlots = findSlotNumbersMatching(tax, /\b(?:method|design|procedure|protocol|sample|question|hypothes|ethic|conflict|doubt|ambigu|tension|confound|bias|risk|posture|evaluation)\b/i, ["6", "2"]);
    const findSlots = findSlotNumbersMatching(tax, /\b(?:finding|result|empirical|evidence|outcome|effect|theme|benchmark|endpoint)\b/i, ["4"]);
    const gapSlots = findSlotNumbersMatching(tax, /\b(?:gap|future|open|unexplored|silence|bottleneck|loophole|translational)\b/i, ["7"]);

    const rawItems = Array.isArray(input)
      ? input
      : input && Array.isArray(input.items)
      ? input.items
      : [input];

    const cards = [];
    const dropped = [];

    for (const rawIt of rawItems) {
      if (!rawIt || typeof rawIt !== "object") continue;
      if (rawIt.status === "error" || rawIt.status === "skipped") continue;
      const plan = rawIt.plan && typeof rawIt.plan === "object" ? rawIt.plan : rawIt;
      const synthesis = rawIt.synthesis && typeof rawIt.synthesis === "object" ? rawIt.synthesis : {};
      const allHl = Array.isArray(plan.highlights) ? plan.highlights : Array.isArray(rawIt.highlights) ? rawIt.highlights : [];
      const validHl = allHl.filter((h) => h && h.id != null && String(h.text || "").trim() && String(h.pageLabel || "").trim());
      if (!validHl.length) continue;

      const byId = new Map(validHl.map((h) => [String(h.id), h]));
      const title = stripFlowerGlyph(rawIt.title || options.title || "Untitled").trim();
      const ck = deriveCitekeyFromItem(rawIt);
      const yr = deriveYearFromItem(rawIt);
      const citation = stripFlowerGlyph(rawIt.citation || "").trim();
      const authorYear = formatSourceAuthorYear({ title, citekey: ck, year: yr, citation });
      const pdfPath = String(rawIt.pdfPath || options.pdfPath || "").trim();
      const linkForFn = typeof rawIt.linkFor === "function" ? rawIt.linkFor : typeof options.linkFor === "function" ? options.linkFor : null;

      const resolveBacklink = (h) => {
        if (!h) return "";
        if (h.zoteroUri && /^zotero:\/\//i.test(String(h.zoteroUri))) return String(h.zoteroUri);
        if (h.linkUrl && /^(?:zotero:\/\/|\[\[)/i.test(String(h.linkUrl))) return String(h.linkUrl);
        if (linkForFn) {
          try {
            const u = String(linkForFn(h) || "").trim();
            if (u) return u;
          } catch (_) {}
        }
        if (pdfPath && h.pageIndex != null) return `[[${pdfPath}#page=${Number(h.pageIndex) + 1}]]`;
        return "";
      };

      const paperCards = [];
      const usedHids = new Set();

      const pushOfflineCard = (archetypeId, hlArr, { question, answer, committeeProbe = "" }) => {
        if (paperCards.length >= maxCardsPerPaper) return;
        const surviving = (Array.isArray(hlArr) ? hlArr : [hlArr]).filter(Boolean);
        if (!surviving.length) return;
        const pageLabels = [...new Set(surviving.map((h) => String(h.pageLabel || "").trim()).filter(Boolean))];
        if (!pageLabels.length) return;
        const firstH = surviving[0];
        const slotNum = String(firstH.slot || "1");
        const slotMeta = slotByNum.get(slotNum) || { num: slotNum, hex: "#38BDF8", name: `Slot ${slotNum}`, label: "" };
        const arch = DEFENSE_QA_ARCHETYPES[archetypeId] || normalizeDefenseArchetype(archetypeId, slotNum);
        const cloze = buildClozeSnippet(firstH.text);
        for (const h of surviving) usedHids.add(String(h.id));
        paperCards.push({
          id: `qa_${cards.length + paperCards.length + 1}`,
          archetype: arch.id,
          archetypeLabel: arch.label,
          archetypeTag: arch.tag,
          slot: slotNum,
          slotName: stripFlowerGlyph(slotMeta.name || `Slot ${slotNum}`),
          slotHex: validHex(slotMeta.hex, "#38BDF8"),
          question: stripFlowerGlyph(question).replace(/\s+/g, " ").trim(),
          answer: stripFlowerGlyph(answer).replace(/\s+/g, " ").trim(),
          committeeProbe: stripFlowerGlyph(committeeProbe).replace(/\s+/g, " ").trim(),
          clozeTerm: cloze.clozeTerm,
          clozeText: cloze.clozeText,
          highlightIds: surviving.map((h) => String(h.id)),
          pageLabels,
          quotes: surviving.map((h) => ({
            id: String(h.id),
            slot: String(h.slot),
            pageLabel: String(h.pageLabel).trim(),
            text: stripFlowerGlyph(h.text || "").trim(),
            reason: stripFlowerGlyph(h.reason || "").trim(),
            backlink: resolveBacklink(h),
          })),
          citekey: ck,
          year: yr,
          sourceTitle: title,
          citation,
          authorYear,
          backlink: resolveBacklink(firstH),
          grounded: true,
          mode: "offline",
        });
      };

      const cleanReasonLead = (raw) =>
        stripFlowerGlyph(raw || "")
          .replace(/^\[AI\]\s*/i, "")
          .trim()
          .replace(/[.?!]+$/, "");

      // 1. Operationalization & Construct (Slot 5)
      for (const h of validHl.filter((x) => opSlots.has(String(x.slot))).slice(0, 3)) {
        const cue = extractClozePromptCue(h.text, h.reason);
        const rClean = cleanReasonLead(h.reason);
        pushOfflineCard("operationalization", [h], {
          question: `How does ${authorYear} define or operationalize the construct highlighted on p. ${h.pageLabel} (${cue})?`,
          answer: rClean
            ? `${rClean}. Verbatim evidence (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
            : `On p. ${h.pageLabel}, ${authorYear} specifies: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `How does this operationalization align with—or diverge from—the construct definition used in your own study?`,
        });
      }

      // 2. Methodological Scrutiny (Slot 6 + Slot 2)
      const methHl = validHl.filter((x) => methSlots.has(String(x.slot)));
      for (const h of methHl.slice(0, 3)) {
        const isLim = String(h.slot) === "2";
        const rClean = cleanReasonLead(h.reason);
        pushOfflineCard("methodology", [h], {
          question: isLim
            ? `What boundary tension, ethical constraint, or limitation does ${authorYear} surface on p. ${h.pageLabel}?`
            : `What methodological design or analytic choice in ${authorYear} (p. ${h.pageLabel}) shapes or constrains their conclusions?`,
          answer: rClean
            ? `${rClean}. Verbatim record (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
            : `Documented on p. ${h.pageLabel}: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `If a committee member asks whether this design choice threatens transferability or validity, how would you evaluate it?`,
        });
      }

      // 3. Empirical Finding & Evidence (Slot 4)
      for (const h of validHl.filter((x) => findSlots.has(String(x.slot))).slice(0, 3)) {
        const rClean = cleanReasonLead(h.reason);
        const cue = extractClozePromptCue(h.text, h.reason);
        pushOfflineCard("finding", [h], {
          question: `What core empirical finding or outcome does ${authorYear} report on p. ${h.pageLabel} regarding ${cue}?`,
          answer: rClean
            ? `${rClean}. Reported verbatim on p. ${h.pageLabel}: "${stripFlowerGlyph(h.text).trim()}"`
            : `On p. ${h.pageLabel}, ${authorYear} reports: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `What methodological assumptions or sample conditions bound this finding, and which other studies corroborate or contradict it?`,
        });
      }

      // 4. Knowledge Gap & Committee Defense (Slot 7 + Grounded Why It Matters connections)
      const connList =
        (Array.isArray(synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
          ? synthesis.projectConnectionsList
          : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
          ? plan.projectConnectionsList
          : synthesis.projectConnections
          ? [synthesis.projectConnections]
          : plan.projectConnections
          ? [plan.projectConnections]
          : []);
      for (const blk of connList) {
        if (!blk || !Array.isArray(blk.items)) continue;
        for (const c of blk.items.slice(0, 2)) {
          const matchedH = (Array.isArray(c.highlightIds) ? c.highlightIds : [])
            .map((id) => byId.get(String(id)))
            .filter(Boolean);
          if (!matchedH.length) continue;
          const pList = [...new Set(matchedH.map((h) => `p. ${h.pageLabel}`))].join(", ");
          const lensName = stripFlowerGlyph(c.lens || blk.projectTitle || "our analytical lens");
          pushOfflineCard("gap_defense", matchedH, {
            question: `How does ${authorYear} (${pList}) inform or leave an open gap for "${lensName}", and how would you defend your positioning before a committee?`,
            answer: `${stripFlowerGlyph(c.text || "").trim()} (Grounded in ${pList}: "${stripFlowerGlyph(matchedH[0].text).trim()}")`,
            committeeProbe: `What disconfirming evidence from ${authorYear} would a skeptical reviewer raise against your interpretation of "${lensName}"?`,
          });
        }
      }
      for (const h of validHl.filter((x) => gapSlots.has(String(x.slot))).slice(0, 3)) {
        if (usedHids.has(String(h.id))) continue;
        const rClean = cleanReasonLead(h.reason);
        pushOfflineCard("gap_defense", [h], {
          question: `What open knowledge gap or future research need does ${authorYear} identify on p. ${h.pageLabel}, and how does our inquiry address it?`,
          answer: rClean
            ? `${rClean}. Verbatim gap statement (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
            : `On p. ${h.pageLabel}, ${authorYear} notes: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `Why has this gap remained unresolved, and what concrete evidence in your study will answer it?`,
        });
      }

      // Fallback for remaining active slots (e.g., Slot 1/3/8/9) if paper yielded fewer than 3 cards
      if (paperCards.length < 3) {
        for (const h of validHl) {
          if (paperCards.length >= Math.min(6, maxCardsPerPaper)) break;
          if (usedHids.has(String(h.id))) continue;
          const slotMeta = slotByNum.get(String(h.slot));
          const sName = slotMeta ? stripFlowerGlyph(slotMeta.name) : `Slot ${h.slot}`;
          const rClean = cleanReasonLead(h.reason);
          pushOfflineCard("finding", [h], {
            question: `What key scholarly point (${sName}) does ${authorYear} make on p. ${h.pageLabel}?`,
            answer: rClean
              ? `${rClean}. Verbatim passage (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
              : `On p. ${h.pageLabel}: "${stripFlowerGlyph(h.text).trim()}"`,
            committeeProbe: `How does this claim connect to the paper's central thesis and your broader synthesis?`,
          });
        }
      }

      cards.push(...paperCards);
    }

    return {
      cards,
      dropped,
      stats: {
        totalProposed: cards.length,
        grounded: cards.length,
        dropped: 0,
      },
      mode: "offline",
    };
  }

  async function generateDefenseQADeck(
    input = {},
    {
      taxonomy = null,
      activeProfiles = [],
      llm = null,
      offlineOnly = false,
      maxCards = 8,
      linkFor = null,
      pdfPath = "",
    } = {}
  ) {
    const tax = taxonomy || (input && input.taxonomy) || resolveTaxonomy();
    const isBatch = Array.isArray(input) || (input && Array.isArray(input.items));
    if (offlineOnly || typeof llm !== "function" || isBatch) {
      return buildOfflineDefenseQADeck(input, { taxonomy: tax, linkFor, pdfPath, maxCardsPerPaper: maxCards });
    }
    try {
      const prompt = buildDefenseQAPrompt({
        title: input.title,
        citation: input.citation,
        citekey: input.citekey,
        year: input.year,
        plan: input.plan || input,
        synthesis: input.synthesis || null,
        taxonomy: tax,
        activeProfiles,
        maxCards,
      });
      const raw = await llm(prompt);
      const validated = parseAndValidateDefenseQA(raw, {
        plan: input.plan || input,
        taxonomy: tax,
        title: input.title,
        citekey: input.citekey,
        year: input.year,
        citation: input.citation,
        linkFor,
        pdfPath,
      });
      if (validated.cards.length > 0) return validated;
    } catch (_) {}
    return buildOfflineDefenseQADeck(input, { taxonomy: tax, linkFor, pdfPath, maxCardsPerPaper: maxCards });
  }

  function resolveDeckCards(deckOrInput, taxonomy, opts = {}) {
    if (Array.isArray(deckOrInput)) {
      return { cards: deckOrInput.filter((c) => c && c.question && c.answer && Array.isArray(c.highlightIds) && c.highlightIds.length), mode: "custom" };
    }
    if (deckOrInput && Array.isArray(deckOrInput.cards)) {
      return {
        cards: deckOrInput.cards.filter((c) => c && c.question && c.answer && Array.isArray(c.highlightIds) && c.highlightIds.length),
        mode: deckOrInput.mode || "llm",
      };
    }
    return buildOfflineDefenseQADeck(deckOrInput, Object.assign({ taxonomy }, opts));
  }

  function formatCardPageLinkMD(card, fallbackPdfPath = "") {
    const pStr = Array.isArray(card.pageLabels) && card.pageLabels.length
      ? card.pageLabels.map((p) => `p. ${p}`).join(", ")
      : "p. ?";
    const link = String(card.backlink || "").trim();
    if (/^zotero:\/\//i.test(link)) {
      return `[${pStr}](${link})`;
    }
    if (/^\[\[/.test(link)) {
      const inner = link.replace(/^\[\[|\]\]$/g, "").split("|")[0];
      return `[[${inner}|${pStr}]]`;
    }
    if (fallbackPdfPath && card.pageLabels && card.pageLabels[0]) {
      const pNum = String(card.pageLabels[0]).replace(/[^\d]/g, "");
      if (pNum) return `[[${fallbackPdfPath}#page=${pNum}|${pStr}]]`;
    }
    return pStr;
  }

  function formatDefenseQAMarkdown(
    deckOrInput,
    taxonomy = null,
    {
      scopeName = "Defense Prep Deck",
      dateISO = "",
      pdfPath = "",
      includeInlineCloze = true,
      tag = "#flashcards/triage",
    } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const { cards, mode } = resolveDeckCards(deckOrInput, tax, { pdfPath });
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const safeScope = stripFlowerGlyph(scopeName || "Defense Prep Deck").trim();
    const uniqueSources = [...new Set(cards.map((c) => c.citekey || c.sourceTitle).filter(Boolean))];
    const deckTag = String(tag || "#flashcards/triage").startsWith("#") ? String(tag || "#flashcards/triage") : `#${tag}`;
    const yamlTag = deckTag.replace(/^#/, "");

    const lines = [
      "---",
      `title: "Defense & Exam Prep Q&A — ${safeScope.replace(/"/g, '\\"')}"`,
      `generated: "${dateStr}"`,
      `qa_mode: "${mode}"`,
      `cards_count: ${cards.length}`,
      `sources_count: ${uniqueSources.length}`,
      "tags:",
      `  - ${yamlTag}`,
      "  - defense-prep",
      "---",
      "",
      `# 🎓 Defense / Qualifying Exam Q&A Deck — ${safeScope}`,
      "",
      `${deckTag}`,
      "",
      `> **Grounded Study Deck** · ${cards.length} verified card${cards.length === 1 ? "" : "s"} across ${uniqueSources.length} source${uniqueSources.length === 1 ? "" : "s"} · Mode: \`${mode}\` · Every card is strictly anchored to a surviving verbatim Pass 1 highlight ID and printed page number.`,
      "",
    ];

    if (!cards.length) {
      lines.push("*No verbatim-grounded Q&A cards available yet. Run Taxonomy PDF Triage with verified Pass 1 highlights first.*");
      return lines.join("\n") + "\n";
    }

    lines.push("## 1. Deep Critique & Committee Defense Cards (`?` Multi-Line Spaced Repetition)", "");

    for (const card of cards) {
      const dot = formatSlotDotHTML(card.slotHex || "#38BDF8");
      const pLink = formatCardPageLinkMD(card, pdfPath);
      const qLine = `${dot} **${stripFlowerGlyph(card.archetypeLabel || "Defense Q&A")}** · \`${stripFlowerGlyph(card.authorYear || card.citekey || "Source")}\` — ${stripFlowerGlyph(card.question)}`;
      lines.push(qLine);
      lines.push("?");
      lines.push(`**Grounded Answer:** ${stripFlowerGlyph(card.answer)}`);
      for (const q of (Array.isArray(card.quotes) ? card.quotes : []).slice(0, 2)) {
        const qLink = q.backlink && /^zotero:\/\//i.test(q.backlink)
          ? `[p. ${q.pageLabel}](${q.backlink})`
          : q.backlink && /^\[\[/.test(q.backlink)
          ? `[[${q.backlink.replace(/^\[\[|\]\]$/g, "").split("|")[0]}|p. ${q.pageLabel}]]`
          : pLink;
        lines.push(`> “${stripFlowerGlyph(q.text)}” — ${qLink}`);
      }
      if (card.committeeProbe) {
        lines.push(`**Committee Probe:** ${stripFlowerGlyph(card.committeeProbe)}`);
      }
      lines.push(
        `*Source:* \`@${card.citekey || "source"}\` · *Slot:* ${dot} ${stripFlowerGlyph(card.slotName || `Slot ${card.slot}`)} · *Verified IDs:* \`${card.highlightIds.join(", ")}\``
      );
      lines.push("");
    }

    if (includeInlineCloze) {
      lines.push("## 2. Rapid-Recall Cards (`::` Single-Line Spaced Repetition)", "");
      for (const card of cards) {
        const dot = formatSlotDotHTML(card.slotHex || "#38BDF8");
        const pLink = formatCardPageLinkMD(card, pdfPath);
        const flatQ = stripFlowerGlyph(card.question).replace(/::/g, ":").replace(/\r?\n/g, " ");
        const flatA = stripFlowerGlyph(card.answer).replace(/::/g, ":").replace(/\r?\n/g, " ");
        lines.push(`${dot} [${stripFlowerGlyph(card.authorYear || card.citekey)}] ${flatQ} :: ${flatA} (${pLink})`);
      }
      lines.push("");
    }

    return stripFlowerGlyph(lines.join("\n").trimEnd()) + "\n";
  }

  function formatDefenseQAAnkiTSV(
    deckOrInput,
    taxonomy = null,
    { includeAnkiDirectives = true, pdfPath = "" } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const { cards } = resolveDeckCards(deckOrInput, tax, { pdfPath });
    const lines = [];
    if (includeAnkiDirectives) {
      lines.push("#separator:tab");
      lines.push("#html:true");
      lines.push("#columns:Front\tBack\tSource Citation\tTaxonomy Slot Tag\tSlot Badge");
      lines.push("#tags column:4");
    }

    for (const card of cards) {
      const hex = validHex(card.slotHex, "#38BDF8");
      const dotHtml = `<span style="color:${hex};">●</span>`;
      const pagesStr = (Array.isArray(card.pageLabels) ? card.pageLabels : []).map((p) => `p. ${p}`).join(", ");
      const archLabel = escapeHtml(stripFlowerGlyph(card.archetypeLabel || "Defense Q&A"));
      const qHtml = escapeHtml(stripFlowerGlyph(card.question));
      const srcShort = escapeHtml(stripFlowerGlyph(card.authorYear || `@${card.citekey || "source"}`));

      const front = `${dotHtml} <strong>${archLabel}</strong> — ${qHtml} <em>(${srcShort}${pagesStr ? `, ${escapeHtml(pagesStr)}` : ""})</em>`;

      const backParts = [`<div><strong>Answer:</strong> ${escapeHtml(stripFlowerGlyph(card.answer))}</div>`];
      for (const q of (Array.isArray(card.quotes) ? card.quotes : []).slice(0, 2)) {
        const zHref = q.backlink && /^zotero:\/\//i.test(q.backlink) ? q.backlink : "";
        const pChip = zHref
          ? `<a href="${escapeHtml(zHref)}">p. ${escapeHtml(q.pageLabel)} ↗</a>`
          : `p. ${escapeHtml(q.pageLabel)}`;
        backParts.push(`<blockquote>“${escapeHtml(stripFlowerGlyph(q.text))}” — ${pChip}</blockquote>`);
      }
      if (card.committeeProbe) {
        backParts.push(`<div><strong>Committee Probe:</strong> ${escapeHtml(stripFlowerGlyph(card.committeeProbe))}</div>`);
      }
      const back = backParts.join(" ");

      const sourceCitation = `${card.citekey ? `@${card.citekey} · ` : ""}${stripFlowerGlyph(card.sourceTitle || "Untitled")}${card.year ? ` (${card.year})` : ""}${pagesStr ? ` [${pagesStr}]` : ""}`;
      const slotSlug = sanitizeAnkiTagToken(card.slotName || `slot-${card.slot}`);
      const archSlug = sanitizeAnkiTagToken(card.archetypeTag || card.archetype || "defense");
      const tagCol = `triage::slot-${card.slot}-${slotSlug} triage::${archSlug} triage::defense-prep`;
      const badgeCol = `${dotHtml} ${escapeHtml(stripFlowerGlyph(card.slotName || `Slot ${card.slot}`))}`;

      lines.push(
        [front, back, sourceCitation, tagCol, badgeCol].map(tsvEscapeField).join("\t")
      );
    }

    return stripFlowerGlyph(lines.join("\n")) + "\n";
  }

  return {
    DEFAULT_SLOTS,
    DEFAULT_OBJECTIVE_COLOR,
    DEFAULT_GEMINI_MODEL,
    DEFAULT_ANTHROPIC_MODEL,
    GEMINI_MODEL_PRESETS,
    ANTHROPIC_MODEL_PRESETS,
    OPENAI_ENDPOINT_PRESETS,
    RESEARCH_OBJECTIVES_GUIDE,
    MIN_KEY_LEN,
    validHex,
    hexToRgb,
    isNearWhiteHex,
    formatSlotDotHTML,
    nearestEmoji,
    normalizeSlotEmoji,
    resolveTaxonomy,
    comparePalettes,
    parsePaletteJSON,
    buildPaletteJSON,
    parseLensLines,
    formatLensLines,
    normalizeProfileSources,
    normalizeResearchProfiles,
    buildFrameworkPrimerPrompt,
    parseFrameworkPrimerResponse,
    buildObjectivesJSON,
    parseObjectivesJSON,
    itemsFromTextContent,
    itemsFromZoteroPageData,
    normalizeKey,
    buildPageIndex,
    columnOrder,
    matchQuote,
    rectsForItems,
    textForItems,
    sortIndexFor,
    pageDisplayText,
    sanitizePromptPageText,
    findReferencesHeadingOffset,
    trimReferencesTail,
    isBibliographyPageText,
    hasReferencesHeadingInText,
    isNoiseHighlight,
    isLocalLLM,
    hasExtractableText,
    effectiveChunkOpts,
    chunkPages,
    buildPrompt,
    buildSynthesisPrompt,
    parseAndValidateSynthesis,
    buildGeminiRequest,
    extractGeminiText,
    buildAnthropicRequest,
    extractAnthropicText,
    buildOpenAIRequest,
    extractOpenAIText,
    listProviderModels,
    callLLM,
    parseLLMJson,
    runTriage,
    auditTriagePlan,
    escapeHtml,
    escapeMd,
    sanitizeFileName,
    SUMMARY_START,
    SUMMARY_END,
    VISUAL_BOOK_LINK_START,
    VISUAL_BOOK_LINK_END,
    upsertVisualBookLinkBanner,
    formatObsidianSummary,
    upsertSummaryBlock,
    formatZoteroSummaryHTML,
    formatTaxonomyCodebookMD,
    parseTaxonomyCodebookMD,
    formatResearchObjectiveMD,
    formatResearchObjectiveHTML,
    parseResearchObjectiveMD,
    formatMethodologyPackMD,
    parseMethodologyPack,
    formatBatchTriageReportMD,
    formatBatchTriageReportHTML,
    estimateBatchPreflight,
    LITERATURE_MATRIX_COLUMNS,
    READING_TIER_META,
    computeReadingTier,
    summarizePrismaScreening,
    formatPrismaScorecardMD,
    renderPrismaFlowSVG,
    extractLiteratureMatrixRow,
    formatLiteratureMatrixCSV,
    formatObsidianLiteratureBase,
    upsertFrontmatterProperties,
    formatNotebookLMPacketMD,
    buildWebAnnotation,
    buildZoteroVisualBookAttachment,
    parseZotLitIndexedKey,
    zoteroGetKeyInfo,
    zoteroGetItem,
    libPrefixFor,
    zoteroFindPdfAttachment,
    zoteroDownloadFile,
    zoteroCreateItems,
    zoteroUpsertVisualBookAttachment,
    zoteroListTaggedChildKeys,
    zoteroDeleteItems,
    MD_HIGHLIGHT_STYLES,
    MD_DENSITY_PRESETS,
    MD_LAYERED_MODES,
    scanProtectedMarkdownRanges,
    hasAIMarkdownHighlights,
    stripAIMarkdownHighlights,
    chunkMarkdownForTriage,
    buildMarkdownCodingPrompt,
    parseMarkdownCodingResponse,
    matchMarkdownSpans,
    applyMarkdownHighlights,
    markdownSpansToTriagePlan,
    runMarkdownTriage,
    BUILTIN_DISCIPLINE_PACKS,
    getBuiltinDisciplinePacks,
    getDisciplinePackById,
    buildDisciplinePackMarkdown,
    MILESTONE_THRESHOLDS,
    MILESTONE_APHORISMS,
    resolveTriageMilestone,
    buildPlaygroundSampleMarkdown,
    buildPlaygroundSampleZoteroHTML,
    renderAdvisorBriefHTML,
    DEFENSE_QA_ARCHETYPES,
    buildDefenseQAPrompt,
    parseAndValidateDefenseQA,
    buildOfflineDefenseQADeck,
    generateDefenseQADeck,
    formatDefenseQAMarkdown,
    formatDefenseQAAnkiTSV,
  };
});

  return module.exports;
})();

const VisualBookCore = (() => {
  const module = { exports: {} };
/* Taxonomy PDF Triage — Pure-JS Deterministic Excalidraw Visual Book Engine (MIT).
 * Zero DOM, Node, fs, or network dependencies (Desktop, Mobile & Zotero 7+ compatible).
 */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.TaxonomyVisualBookCore = api;
})(function () {
  "use strict";

  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const EXCALIDRAW_SOURCE = "https://github.com/zsviczian/obsidian-excalidraw-plugin";
  const DEFAULT_FONT_FAMILY = 2; // Helvetica / clean sans-serif universally supported in Excalidraw v2

  // ── Color & Contrast Helpers (100% Dynamic, Zero Hardcoded Taxonomy) ─────

  function validHex(v, fallback = "#888888") {
    let s = String(v || "").trim();
    if (/^[0-9a-f]{6}$/i.test(s)) s = "#" + s;
    return HEX_RE.test(s) ? s.toUpperCase() : fallback;
  }

  function hexToRgb(hex) {
    const h = validHex(hex, "#888888").slice(1);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
    return (
      "#" +
      [clamp(r), clamp(g), clamp(b)]
        .map((c) => c.toString(16).padStart(2, "0"))
        .join("")
        .toLowerCase()
    );
  }

  function mixHex(hexA, hexB, weightA) {
    const w = Math.max(0, Math.min(1, Number(weightA)));
    const [r1, g1, b1] = hexToRgb(hexA);
    const [r2, g2, b2] = hexToRgb(hexB);
    return rgbToHex(r1 * w + r2 * (1 - w), g1 * w + g2 * (1 - w), b1 * w + b2 * (1 - w));
  }

  function relativeLuminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(hexA, hexB) {
    const l1 = relativeLuminance(hexA);
    const l2 = relativeLuminance(hexB);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function ensureContrast(fgHex, bgHex, minRatio = 4.6, darkFallback = "#0f172a", lightFallback = "#f8fafc") {
    if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;
    const cDark = contrastRatio(darkFallback, bgHex);
    const cLight = contrastRatio(lightFallback, bgHex);
    if (cDark >= minRatio && cLight >= minRatio) {
      return relativeLuminance(bgHex) > 0.35 ? darkFallback : lightFallback;
    }
    return cDark >= cLight ? darkFallback : lightFallback;
  }

  const VISUAL_BOOK_THEMES = [
    {
      id: "dark",
      label: "Dark",
      menuLabel: "🌙 Scholarly Dark",
      atelier: false,
      excalidrawTheme: "dark",
      description: "Deep slate scholarly canvas with luminous category accents.",
    },
    {
      id: "light",
      label: "Light",
      menuLabel: "☀️ Warm Paper Light",
      atelier: false,
      excalidrawTheme: "light",
      description: "Clean warm archival paper with high-contrast ink.",
    },
    {
      id: "cyanotype",
      label: "📐 1890s Blueprint Cyanotype",
      menuLabel: "📐 1890s Blueprint Cyanotype (Atelier)",
      atelier: true,
      excalidrawTheme: "dark",
      description: "Prussian-blue drafting paper, subtle architectural hairlines, crisp chalk-white ink & precision tick marks.",
    },
    {
      id: "parchment",
      label: "📜 Illuminated Manuscript Parchment",
      menuLabel: "📜 Illuminated Manuscript Parchment (Atelier)",
      atelier: true,
      excalidrawTheme: "light",
      description: "Warm archival vellum, deep sepia typography, rubricated margins & gold-leaf objective medallions.",
    },
    {
      id: "bauhaus",
      label: "🟥 Swiss Bauhaus Grid",
      menuLabel: "🟥 Swiss Bauhaus Grid (Atelier)",
      atelier: true,
      excalidrawTheme: "light",
      description: "High-contrast modernist grid rules, geometric primary accents & bold typographic hierarchy.",
    },
    {
      id: "synthwave",
      label: "🌃 Obsidian Synthwave",
      menuLabel: "🌃 Obsidian Synthwave (Atelier)",
      atelier: true,
      excalidrawTheme: "dark",
      description: "Midnight indigo slate with crisp cyan/magenta neon hairlines.",
    },
  ];

  const ATELIER_THEME_IDS = ["cyanotype", "parchment", "bauhaus", "synthwave"];

  function normalizeThemeName(themeName) {
    const raw = String(themeName || "dark").trim().toLowerCase();
    if (raw === "light" || raw === "cyanotype" || raw === "parchment" || raw === "bauhaus" || raw === "synthwave") {
      return raw;
    }
    return "dark";
  }

  function getCanvasTheme(themeName) {
    const mode = normalizeThemeName(themeName);
    if (mode === "cyanotype") {
      return {
        theme: "cyanotype",
        excalidrawTheme: "dark",
        isAtelier: true,
        cardRoundness: null,
        canvasBg: "#0a2948",
        gridMinor: "#103962",
        gridMajor: "#184c80",
        ornamentPrimary: "#7ec8fa",
        ornamentSecondary: "#2c6fa8",
        heroBg: "#0e355c",
        heroBorder: "#8ed0fc",
        heroAccent: "#e6f5ff",
        heroTitle: "#f5fbff",
        heroSubtitle: "#b6defa",
        thesisBg: "#12406e",
        thesisBorder: "#7ec8fa",
        thesisText: "#f5fbff",
        badgeBg: "#144677",
        badgeBorder: "#8ed0fc",
        badgeText: "#f2f9ff",
        linkBadgeBg: "#164d82",
        linkBadgeBorder: "#a8dcff",
        linkBadgeText: "#f5fbff",
        diagramBg: "#0c3054",
        diagramBorder: "#5698cf",
        diagramHeaderBg: "#12406e",
        diagramTitle: "#f5fbff",
        diagramMuted: "#aed8f5",
        arrowNeutral: "#9fd2f7",
        edgeLabelBg: "#0e355c",
        edgeLabelText: "#f2f9ff",
        footerBg: "#0c2f52",
        footerBorder: "#4583b8",
        footerText: "#ebf7ff",
        footerMuted: "#a8d4f2",
        objective: {
          border: "#dff2ff",
          cardBg: "#103b66",
          headerBg: "#174b80",
          quoteBg: "#0b2c4d",
          quoteBorder: "#6dbaf0",
          headerText: "#ffffff",
          bodyText: "#f0f9ff",
          mutedText: "#b8dff8",
          pillBg: "#1d5894",
          pillText: "#ffffff",
        },
      };
    }
    if (mode === "parchment") {
      return {
        theme: "parchment",
        excalidrawTheme: "light",
        isAtelier: true,
        cardRoundness: { type: 3 },
        canvasBg: "#f3e7ce",
        gridMinor: "#e6d6b5",
        gridMajor: "#d4be94",
        ornamentPrimary: "#9e2a2b",
        ornamentSecondary: "#c59b27",
        heroBg: "#fbf5e6",
        heroBorder: "#8c2d19",
        heroAccent: "#9e2a2b",
        heroTitle: "#241608",
        heroSubtitle: "#5c4024",
        thesisBg: "#f5ebd4",
        thesisBorder: "#b0821e",
        thesisText: "#291a0a",
        badgeBg: "#efe1c1",
        badgeBorder: "#9e7322",
        badgeText: "#2b1b0a",
        linkBadgeBg: "#f7ecd2",
        linkBadgeBorder: "#8c2d19",
        linkBadgeText: "#6e1d1b",
        diagramBg: "#faf3e3",
        diagramBorder: "#bfa577",
        diagramHeaderBg: "#efe2c4",
        diagramTitle: "#241608",
        diagramMuted: "#5c4024",
        arrowNeutral: "#6e4e2e",
        edgeLabelBg: "#fbf5e6",
        edgeLabelText: "#2b1b0a",
        footerBg: "#eadbc0",
        footerBorder: "#bfa577",
        footerText: "#2b1b0a",
        footerMuted: "#5c4024",
        objective: {
          border: "#a67812",
          cardBg: "#fcf5e1",
          headerBg: "#f2e0b1",
          quoteBg: "#fffdf7",
          quoteBorder: "#c59b27",
          headerText: "#4a2e05",
          bodyText: "#241608",
          mutedText: "#5e4019",
          pillBg: "#e8d196",
          pillText: "#3b2303",
        },
      };
    }
    if (mode === "bauhaus") {
      return {
        theme: "bauhaus",
        excalidrawTheme: "light",
        isAtelier: true,
        cardRoundness: null,
        canvasBg: "#f2f0e8",
        gridMinor: "#dedad0",
        gridMajor: "#111111",
        ornamentPrimary: "#d92b2b",
        ornamentSecondary: "#1b4db8",
        ornamentTertiary: "#f2b705",
        heroBg: "#ffffff",
        heroBorder: "#111111",
        heroAccent: "#d92b2b",
        heroTitle: "#111111",
        heroSubtitle: "#3f3f46",
        thesisBg: "#f7f5ee",
        thesisBorder: "#111111",
        thesisText: "#111111",
        badgeBg: "#111111",
        badgeBorder: "#111111",
        badgeText: "#ffffff",
        linkBadgeBg: "#eef2ff",
        linkBadgeBorder: "#1b4db8",
        linkBadgeText: "#153b8f",
        diagramBg: "#ffffff",
        diagramBorder: "#111111",
        diagramHeaderBg: "#ece9df",
        diagramTitle: "#111111",
        diagramMuted: "#3f3f46",
        arrowNeutral: "#18181b",
        edgeLabelBg: "#ffffff",
        edgeLabelText: "#111111",
        footerBg: "#e6e3d8",
        footerBorder: "#111111",
        footerText: "#111111",
        footerMuted: "#3f3f46",
        objective: {
          border: "#111111",
          cardBg: "#ffffff",
          headerBg: "#fde68a",
          quoteBg: "#f8f7f2",
          quoteBorder: "#111111",
          headerText: "#111111",
          bodyText: "#111111",
          mutedText: "#3f3f46",
          pillBg: "#d92b2b",
          pillText: "#ffffff",
        },
      };
    }
    if (mode === "synthwave") {
      return {
        theme: "synthwave",
        excalidrawTheme: "dark",
        isAtelier: true,
        cardRoundness: { type: 3 },
        canvasBg: "#0b0719",
        gridMinor: "#181036",
        gridMajor: "#2b1959",
        ornamentPrimary: "#00f0ff",
        ornamentSecondary: "#ff2a85",
        heroBg: "#140d2b",
        heroBorder: "#00f0ff",
        heroAccent: "#ff2a85",
        heroTitle: "#f8f5ff",
        heroSubtitle: "#c2b5e8",
        thesisBg: "#1c123b",
        thesisBorder: "#ff2a85",
        thesisText: "#f5f0ff",
        badgeBg: "#211545",
        badgeBorder: "#00f0ff",
        badgeText: "#e6fbff",
        linkBadgeBg: "#28134a",
        linkBadgeBorder: "#ff2a85",
        linkBadgeText: "#ffd1e6",
        diagramBg: "#110b24",
        diagramBorder: "#4e2f91",
        diagramHeaderBg: "#1b1238",
        diagramTitle: "#f8f5ff",
        diagramMuted: "#b9addb",
        arrowNeutral: "#00d9eb",
        edgeLabelBg: "#150e2e",
        edgeLabelText: "#f0ebff",
        footerBg: "#110a22",
        footerBorder: "#43277d",
        footerText: "#ede6ff",
        footerMuted: "#b3a5d6",
        objective: {
          border: "#ffb800",
          cardBg: "#1e132c",
          headerBg: "#2e1b3f",
          quoteBg: "#140c21",
          quoteBorder: "#d97706",
          headerText: "#ffe58f",
          bodyText: "#f8f2ff",
          mutedText: "#dfC896".toLowerCase(),
          pillBg: "#422352",
          pillText: "#ffe58f",
        },
      };
    }
    if (mode === "light") {
      return {
        theme: "light",
        excalidrawTheme: "light",
        isAtelier: false,
        cardRoundness: { type: 3 },
        canvasBg: "#f7f6f1",
        heroBg: "#ffffff",
        heroBorder: "#1e293b",
        heroAccent: "#334155",
        heroTitle: "#0f172a",
        heroSubtitle: "#475569",
        thesisBg: "#f1f5f9",
        thesisBorder: "#64748b",
        thesisText: "#1e293b",
        badgeBg: "#e2e8f0",
        badgeBorder: "#94a3b8",
        badgeText: "#1e293b",
        linkBadgeBg: "#eff6ff",
        linkBadgeBorder: "#3b82f6",
        linkBadgeText: "#1d4ed8",
        diagramBg: "#ffffff",
        diagramBorder: "#cbd5e1",
        diagramHeaderBg: "#f1f5f9",
        diagramTitle: "#0f172a",
        diagramMuted: "#475569",
        arrowNeutral: "#475569",
        edgeLabelBg: "#ffffff",
        edgeLabelText: "#334155",
        footerBg: "#efeee8",
        footerBorder: "#cbd5e1",
        footerText: "#334155",
        footerMuted: "#64748b",
        objective: {
          border: "#d97706",
          cardBg: "#fffbeb",
          headerBg: "#fef3c7",
          quoteBg: "#ffffff",
          quoteBorder: "#f59e0b",
          headerText: "#92400e",
          bodyText: "#1f2937",
          mutedText: "#78350f",
          pillBg: "#fde68a",
          pillText: "#78350f",
        },
      };
    }
    return {
      theme: "dark",
      excalidrawTheme: "dark",
      isAtelier: false,
      cardRoundness: { type: 3 },
      canvasBg: "#12151e",
      heroBg: "#1b2030",
      heroBorder: "#44506d",
      heroAccent: "#60a5fa",
      heroTitle: "#f8fafc",
      heroSubtitle: "#9aa8c2",
      thesisBg: "#232a3e",
      thesisBorder: "#56688f",
      thesisText: "#e8eef9",
      badgeBg: "#252c40",
      badgeBorder: "#4a5778",
      badgeText: "#cbd5e1",
      linkBadgeBg: "#1e2e4a",
      linkBadgeBorder: "#60a5fa",
      linkBadgeText: "#93c5fd",
      diagramBg: "#171c29",
      diagramBorder: "#38435e",
      diagramHeaderBg: "#20273a",
      diagramTitle: "#f1f5f9",
      diagramMuted: "#94a3b8",
      arrowNeutral: "#94a3b8",
      edgeLabelBg: "#1b2131",
      edgeLabelText: "#cbd5e1",
      footerBg: "#171b26",
      footerBorder: "#323b52",
      footerText: "#cbd5e1",
      footerMuted: "#8d9bb5",
      objective: {
        border: "#eab308",
        cardBg: "#231e12",
        headerBg: "#362c16",
        quoteBg: "#1c180f",
        quoteBorder: "#a16207",
        headerText: "#fde68a",
        bodyText: "#f5f0df",
        mutedText: "#d6c596",
        pillBg: "#4a3b18",
        pillText: "#fef08a",
      },
    };
  }

  function computeSlotPalette(slotHex, themeName) {
    const raw = validHex(slotHex, "#64748B");
    const mode = normalizeThemeName(themeName);
    const lum = relativeLuminance(raw);

    if (mode === "cyanotype") {
      // Harmonize slot pigment with chalk-cyan on Prussian drafting paper while preserving slot hue identity
      const border = lum < 0.20 ? mixHex(raw, "#bfe6ff", 0.42) : mixHex(raw, "#ccebff", 0.68);
      const cardBg = mixHex(border, "#0d3257", 0.11);
      const headerBg = mixHex(border, "#123f6d", 0.20);
      const quoteBg = "#092542";
      const quoteBorder = mixHex(border, "#27649b", 0.48);
      const headerText = ensureContrast(mixHex(border, "#ffffff", 0.28), headerBg, 5.2, "#071d33", "#f5fbff");
      const pillBg = mixHex(border, "#0f3861", 0.24);
      const pillText = ensureContrast("#f5fbff", pillBg, 4.8, "#071d33", "#f5fbff");
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#edf7ff",
        mutedText: "#b0daf7",
        pillBg,
        pillText,
      };
    }

    if (mode === "parchment") {
      // Translate slot hex into archival manuscript pigment with deep sepia legibility on warm vellum
      const border = lum > 0.72
        ? mixHex(raw, "#5c3a18", 0.38)
        : lum > 0.48
        ? mixHex(raw, "#4a2c11", 0.62)
        : mixHex(raw, "#3b230d", 0.78);
      const cardBg = lum > 0.92 ? "#fbf4e3" : mixHex(border, "#fcf6e8", 0.07);
      const headerBg = lum > 0.92 ? "#ede0c2" : mixHex(border, "#f2e5c9", 0.18);
      const quoteBg = "#fffdf7";
      const quoteBorder = mixHex(border, "#c9b38c", 0.52);
      const headerText = ensureContrast(mixHex(border, "#241608", 0.34), headerBg, 5.2, "#241608", "#fffdf7");
      const pillBg = mixHex(border, "#efe1c2", 0.22);
      const pillText = ensureContrast(headerText, pillBg, 4.8, "#241608", "#fffdf7");
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#241608",
        mutedText: "#593e22",
        pillBg,
        pillText,
      };
    }

    if (mode === "bauhaus") {
      // Stark modernist geometry: bold graphic border + crisp black ink + inverted counter pill
      const border = lum > 0.74
        ? mixHex(raw, "#111111", 0.42)
        : lum > 0.52
        ? mixHex(raw, "#111111", 0.68)
        : raw.toLowerCase();
      const cardBg = "#ffffff";
      const headerBg = lum > 0.90 ? "#eae7dc" : mixHex(raw, "#f7f5ee", 0.22);
      const quoteBg = "#f6f4ec";
      const quoteBorder = "#18181b";
      const headerText = ensureContrast("#111111", headerBg, 5.5, "#111111", "#ffffff");
      const pillBg = "#111111";
      const pillText = "#ffffff";
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#111111",
        mutedText: "#3f3f46",
        pillBg,
        pillText,
      };
    }

    if (mode === "synthwave") {
      // Luminous neon accents against midnight indigo slate
      const border = lum < 0.16 ? mixHex(raw, "#00f0ff", 0.46) : raw.toLowerCase();
      const cardBg = mixHex(border, "#140d2b", 0.11);
      const headerBg = mixHex(border, "#1d133d", 0.24);
      const quoteBg = "#0f0921";
      const quoteBorder = mixHex(border, "#352169", 0.48);
      const headerText = ensureContrast(mixHex(border, "#ffffff", 0.36), headerBg, 5.2, "#0b0719", "#f8f5ff");
      const pillBg = mixHex(border, "#170f33", 0.28);
      const pillText = ensureContrast("#f8f5ff", pillBg, 4.8, "#0b0719", "#f8f5ff");
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#f1ecff",
        mutedText: "#b8acd9",
        pillBg,
        pillText,
      };
    }

    if (mode === "light") {
      // Ensure borders & headers remain legible on warm paper even for #FFFFFF or bright yellow
      const border = lum > 0.72 ? mixHex(raw, "#334155", 0.44) : lum > 0.55 ? mixHex(raw, "#1e293b", 0.65) : raw.toLowerCase();
      const cardBg = lum > 0.92 ? "#f8fafc" : mixHex(raw, "#ffffff", 0.08);
      const headerBg = lum > 0.92 ? "#e2e8f0" : mixHex(raw, "#ffffff", 0.22);
      const quoteBg = "#ffffff";
      const quoteBorder = mixHex(border, "#cbd5e1", 0.55);
      let headerText = mixHex(raw, "#0f172a", 0.32);
      if (contrastRatio(headerText, headerBg) < 4.8) {
        headerText = "#0f172a";
      }
      const pillBg = mixHex(border, "#ffffff", 0.22);
      const pillText = contrastRatio(headerText, pillBg) >= 4.5 ? headerText : "#0f172a";
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#1e293b",
        mutedText: "#475569",
        pillBg,
        pillText,
      };
    }

    // Dark canvas: lift very dark user colors so borders & headings pop cleanly
    const border = lum < 0.14 ? mixHex(raw, "#cbd5e1", 0.45) : raw.toLowerCase();
    const cardBg = mixHex(border, "#181d29", 0.11);
    const headerBg = mixHex(border, "#1a202e", 0.24);
    const quoteBg = mixHex(border, "#131722", 0.07);
    const quoteBorder = mixHex(border, "#2b3347", 0.45);
    let headerText = mixHex(border, "#ffffff", 0.42);
    if (contrastRatio(headerText, headerBg) < 5.0) {
      headerText = "#f8fafc";
    }
    const pillBg = mixHex(border, "#12151e", 0.30);
    const pillText = contrastRatio("#f8fafc", pillBg) >= 4.5 ? "#f8fafc" : "#0f172a";
    return {
      accent: border,
      border,
      cardBg,
      headerBg,
      quoteBg,
      quoteBorder,
      headerText,
      bodyText: "#e6ebf4",
      mutedText: "#9aa6be",
      pillBg,
      pillText,
    };
  }

  // ── Pure-JS Deterministic Text Measurement & Word Wrapping ────────────────

  function estimateCharEm(ch) {
    if (!ch) return 0;
    const cp = ch.codePointAt(0);
    if (cp > 0x2000) {
      // CJK, emoji, wide symbols
      if (cp >= 0x2013 && cp <= 0x2022) return 0.72; // dashes, quotes, bullet
      return 1.12;
    }
    if (ch === " ") return 0.30;
    if ("ilIjtf|!.,:;'`".includes(ch)) return 0.34;
    if ("()[]{}-/\\1r".includes(ch)) return 0.42;
    if ("mw".includes(ch)) return 0.86;
    if ("MW".includes(ch)) return 0.94;
    if (ch >= "A" && ch <= "Z") return 0.70;
    if (ch >= "0" && ch <= "9") return 0.58;
    return 0.56;
  }

  function measureLineWidth(line, fontSize = 16) {
    const fs = Number(fontSize) || 16;
    let em = 0;
    for (const ch of Array.from(String(line || ""))) {
      em += estimateCharEm(ch);
    }
    // 1.06 safety factor prevents Excalidraw/SVG glyph clipping on wider system fonts
    return Math.ceil(em * fs * 1.06);
  }

  function sanitizeTextForExcalidraw(raw) {
    // Prevent lines starting with Markdown headings or ending with block-ref tokens from confusing Excalidraw's parsed mode
    return String(raw || "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((ln) => {
        let s = ln.replace(/^(\s*)(#{1,6}\s)/, "$1＃ ");
        s = s.replace(/\s+\^[A-Za-z0-9_-]+$/, "");
        return s;
      })
      .join("\n");
  }

  function wrapText(text, maxChars = 60) {
    const limit = Math.max(8, Math.floor(Number(maxChars) || 60));
    const paragraphs = sanitizeTextForExcalidraw(text).split("\n");
    const out = [];

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        out.push("");
        continue;
      }
      const words = trimmed.split(/\s+/);
      let cur = "";
      for (const word of words) {
        if (!cur) {
          if (word.length <= limit) {
            cur = word;
          } else {
            let rem = word;
            while (rem.length > limit) {
              out.push(rem.slice(0, limit - 1) + "-");
              rem = rem.slice(limit - 1);
            }
            cur = rem;
          }
          continue;
        }
        if (cur.length + 1 + word.length <= limit) {
          cur += " " + word;
        } else {
          out.push(cur);
          if (word.length <= limit) {
            cur = word;
          } else {
            let rem = word;
            while (rem.length > limit) {
              out.push(rem.slice(0, limit - 1) + "-");
              rem = rem.slice(limit - 1);
            }
            cur = rem;
          }
        }
      }
      if (cur) out.push(cur);
    }
    return out.length ? out : [""];
  }

  function wrapTextToWidth(text, maxWidthPx, fontSize = 16, { prefix = "", hangingIndent = "" } = {}) {
    const maxW = Math.max(60, Number(maxWidthPx) || 300);
    const fs = Number(fontSize) || 16;
    const paragraphs = sanitizeTextForExcalidraw(text).split("\n");
    const out = [];

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const rawLine = paragraphs[pIdx].trim();
      if (!rawLine) {
        out.push("");
        continue;
      }
      const firstLead = pIdx === 0 ? prefix : hangingIndent;
      const words = rawLine.split(/\s+/);
      let cur = firstLead;
      let hasWord = false;

      const pushBrokenWord = (word) => {
        const chars = Array.from(word);
        let chunk = hasWord ? "" : cur;
        for (const ch of chars) {
          if (measureLineWidth(chunk + ch, fs) > maxW && chunk.length > (hasWord ? 0 : cur.length)) {
            out.push(chunk);
            chunk = hangingIndent + ch;
            hasWord = true;
          } else {
            chunk += ch;
          }
        }
        cur = chunk;
        hasWord = true;
      };

      for (const word of words) {
        const candidate = hasWord ? cur + " " + word : cur + word;
        if (measureLineWidth(candidate, fs) <= maxW) {
          cur = candidate;
          hasWord = true;
        } else if (!hasWord) {
          pushBrokenWord(word);
        } else {
          out.push(cur);
          cur = hangingIndent;
          hasWord = false;
          if (measureLineWidth(cur + word, fs) <= maxW) {
            cur = cur + word;
            hasWord = true;
          } else {
            pushBrokenWord(word);
          }
        }
      }
      if (hasWord || cur) out.push(cur);
    }
    return out.length ? out : [""];
  }

  function measureTextBlock(lines, fontSize = 16, lineHeight = 1.32) {
    const arr = Array.isArray(lines) ? lines : String(lines || "").split("\n");
    const fs = Number(fontSize) || 16;
    const lh = Number(lineHeight) || 1.32;
    let maxW = 0;
    for (const ln of arr) {
      const w = measureLineWidth(ln, fs);
      if (w > maxW) maxW = w;
    }
    const h = Math.ceil(Math.max(1, arr.length) * fs * lh);
    return { width: Math.max(12, maxW), height: h, lines: arr };
  }

  function measureBoxHeight(lines, fontSize = 16, lineHeight = 1.32, padding = 16) {
    const blk = measureTextBlock(lines, fontSize, lineHeight);
    const padTop = typeof padding === "object" && padding ? Number(padding.top || 0) : Number(padding) || 0;
    const padBottom = typeof padding === "object" && padding ? Number(padding.bottom || 0) : Number(padding) || 0;
    return blk.height + padTop + padBottom;
  }

  // ── Deterministic Hash & Manual-Edit Guard ────────────────────────────────

  function fnv1a32(str, seed) {
    let h = seed >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }

  function computeContentHash(bodyStr) {
    const norm = String(bodyStr || "").replace(/\r\n?/g, "\n").trim();
    return fnv1a32(norm, 0x811c9dc5) + fnv1a32(norm, 0x9e3779b9);
  }

  function extractExcalidrawBodyForHash(markdownText) {
    const norm = String(markdownText || "").replace(/\r\n?/g, "\n");
    const idx = norm.indexOf("# Excalidraw Data");
    return idx >= 0 ? norm.slice(idx).trim() : norm.trim();
  }

  function extractGeneratedHash(markdownText) {
    const norm = String(markdownText || "").replace(/\r\n?/g, "\n");
    const fm = /^---\n([\s\S]*?)\n---/.exec(norm);
    if (!fm) return "";
    const m = /^tpt_generated_hash:\s*["']?([0-9a-f]{8,64})["']?\s*$/im.exec(fm[1]);
    return m ? m[1].toLowerCase() : "";
  }

  function isUntouchedAutoGenerated(markdownText) {
    const storedHash = extractGeneratedHash(markdownText);
    const actualHash = computeContentHash(extractExcalidrawBodyForHash(markdownText));
    return {
      hasHash: Boolean(storedHash),
      storedHash,
      actualHash,
      untouched: Boolean(storedHash) && storedHash === actualHash,
    };
  }

  // ── Link Normalization & Element Builders ─────────────────────────────────

  function normalizeExcalidrawLink(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    const wiki = /^\[\[([^\]]+)\]\]$/.exec(s);
    if (wiki) {
      const target = wiki[1].split("|")[0].trim();
      return target ? `[[${target}]]` : null;
    }
    const md = /^\[[^\]]*\]\(([^)]+)\)$/.exec(s);
    if (md) {
      return md[1].trim() || null;
    }
    if (/^(?:zotero:|obsidian:|https?:)/i.test(s)) return s;
    // Bare vault path (e.g. folder/file.pdf#page=3 or notes/Paper.md)
    if (/\.(?:md|pdf)(?:#.*)?$/i.test(s) || s.includes("/")) {
      return `[[${s.replace(/\.md$/i, "")}]]`;
    }
    return s;
  }

  function createIdFactory(seedBase) {
    let state = (Number(seedBase) || 0x4a51c3d7) >>> 0;
    let counter = 0;
    const nextRand = () => {
      // Mulberry32 deterministic PRNG
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0);
    };
    const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    return {
      id(prefix = "e") {
        counter++;
        let suffix = "";
        for (let i = 0; i < 7; i++) {
          suffix += alpha[nextRand() % alpha.length];
        }
        return `${prefix}${counter.toString(36)}${suffix}`;
      },
      seed() {
        return nextRand() % 2000000000;
      },
      nonce() {
        return (nextRand() % 2000000000) + 1;
      },
    };
  }

  function createCanvasBuilder(themeName, seedBase) {
    const ids = createIdFactory(seedBase);
    const updatedTs = 1760000000000;
    const elements = [];
    const topLevelCards = [];
    const themeObj = getCanvasTheme(themeName);
    const defaultRoundness = themeObj.cardRoundness !== undefined ? themeObj.cardRoundness : { type: 3 };

    function addRect({
      x,
      y,
      width,
      height,
      strokeColor = "transparent",
      backgroundColor = "transparent",
      strokeWidth = 2,
      strokeStyle = "solid",
      fillStyle = "solid",
      roundness = defaultRoundness,
      opacity = 100,
      groupIds = [],
      link = null,
      boundElements = [],
      customData = undefined,
      topCardKind = "",
      locked = false,
    }) {
      const id = ids.id("r");
      const el = {
        id,
        type: "rectangle",
        x: Math.round(x),
        y: Math.round(y),
        width: Math.max(2, Math.round(width)),
        height: Math.max(2, Math.round(height)),
        angle: 0,
        strokeColor,
        backgroundColor,
        fillStyle,
        strokeWidth,
        strokeStyle,
        roughness: 0,
        opacity,
        groupIds: [...groupIds],
        frameId: null,
        roundness,
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [...boundElements],
        updated: updatedTs,
        link: normalizeExcalidrawLink(link),
        locked: Boolean(locked),
      };
      if (customData || topCardKind) {
        el.customData = Object.assign(
          {},
          customData || {},
          topCardKind ? { tptRole: "top-card", tptKind: topCardKind } : {}
        );
      }
      elements.push(el);
      if (topCardKind) {
        topLevelCards.push({
          id: el.id,
          kind: topCardKind,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
        });
      }
      return el;
    }

    function addEllipse({
      x,
      y,
      width,
      height,
      strokeColor = "transparent",
      backgroundColor = "transparent",
      strokeWidth = 1.5,
      strokeStyle = "solid",
      fillStyle = "solid",
      opacity = 100,
      groupIds = [],
      customData = undefined,
    }) {
      const id = ids.id("e");
      const el = {
        id,
        type: "ellipse",
        x: Math.round(x),
        y: Math.round(y),
        width: Math.max(4, Math.round(width)),
        height: Math.max(4, Math.round(height)),
        angle: 0,
        strokeColor,
        backgroundColor,
        fillStyle,
        strokeWidth,
        strokeStyle,
        roughness: 0,
        opacity,
        groupIds: [...groupIds],
        frameId: null,
        roundness: { type: 2 },
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [],
        updated: updatedTs,
        link: null,
        locked: false,
      };
      if (customData) el.customData = Object.assign({}, customData);
      elements.push(el);
      return el;
    }

    function addText({
      x,
      y,
      width,
      height,
      text,
      fontSize = 16,
      lineHeight = 1.32,
      strokeColor = "#e6ebf4",
      textAlign = "left",
      verticalAlign = "top",
      containerId = null,
      groupIds = [],
      link = null,
      customData = undefined,
    }) {
      const clean = sanitizeTextForExcalidraw(text);
      const id = ids.id("t");
      const el = {
        id,
        type: "text",
        x: Math.round(x),
        y: Math.round(y),
        width: Math.max(8, Math.round(width)),
        height: Math.max(12, Math.round(height)),
        angle: 0,
        strokeColor,
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 1,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [...groupIds],
        frameId: null,
        roundness: null,
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [],
        updated: updatedTs,
        link: normalizeExcalidrawLink(link),
        locked: false,
        text: clean,
        rawText: clean,
        originalText: clean,
        fontSize,
        fontFamily: DEFAULT_FONT_FAMILY,
        textAlign,
        verticalAlign,
        containerId,
        autoResize: true,
        lineHeight,
      };
      if (customData) el.customData = Object.assign({}, customData);
      elements.push(el);
      return el;
    }

    function addBoundPill({
      x,
      y,
      width,
      height,
      text,
      fontSize = 13,
      lineHeight = 1.25,
      strokeColor,
      backgroundColor,
      textColor,
      strokeWidth = 1.5,
      groupIds = [],
      link = null,
      customData = undefined,
    }) {
      const padX = 12;
      const padY = 6;
      const lines = wrapTextToWidth(text, Math.max(40, width - padX * 2), fontSize);
      const blk = measureTextBlock(lines, fontSize, lineHeight);
      const boxW = Math.max(width, blk.width + padX * 2);
      const boxH = Math.max(height, blk.height + padY * 2);
      const rect = addRect({
        x,
        y,
        width: boxW,
        height: boxH,
        strokeColor,
        backgroundColor,
        strokeWidth,
        roundness: defaultRoundness,
        groupIds,
        link,
        customData,
      });
      const txtX = rect.x + Math.max(padX, Math.floor((rect.width - blk.width) / 2));
      const txtY = rect.y + Math.max(padY, Math.floor((rect.height - blk.height) / 2));
      const textCustom = {};
      if (customData && typeof customData === "object") {
        if (customData.tptParentCardId) textCustom.tptParentCardId = customData.tptParentCardId;
        if (customData.tptFontWeight) textCustom.tptFontWeight = customData.tptFontWeight;
        if (customData.tptSwatchColor) textCustom.tptSwatchColor = customData.tptSwatchColor;
        if (customData.tptSwatchRing) textCustom.tptSwatchRing = customData.tptSwatchRing;
      }
      const txt = addText({
        x: txtX,
        y: txtY,
        width: Math.min(blk.width, rect.width - padX * 2),
        height: Math.min(blk.height, rect.height - padY * 2),
        text: lines.join("\n"),
        fontSize,
        lineHeight,
        strokeColor: textColor,
        textAlign: "center",
        verticalAlign: "middle",
        containerId: rect.id,
        groupIds,
        link,
        customData: Object.keys(textCustom).length ? textCustom : undefined,
      });
      rect.boundElements.push({ id: txt.id, type: "text" });
      return { rect, text: txt };
    }

    function addArrow({
      startX,
      startY,
      endX,
      endY,
      curveOffsetX = 0,
      curveOffsetY = 0,
      strokeColor = "#94a3b8",
      strokeWidth = 2,
      strokeStyle = "solid",
      startRect = null,
      endRect = null,
      groupIds = [],
    }) {
      const dx = Math.round(endX - startX);
      const dy = Math.round(endY - startY);
      const points =
        curveOffsetX || curveOffsetY
          ? [
              [0, 0],
              [Math.round(dx / 2 + curveOffsetX), Math.round(dy / 2 + curveOffsetY)],
              [dx, dy],
            ]
          : [
              [0, 0],
              [dx, dy],
            ];
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      const id = ids.id("a");
      const el = {
        id,
        type: "arrow",
        x: Math.round(startX),
        y: Math.round(startY),
        width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
        height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
        angle: 0,
        strokeColor,
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth,
        strokeStyle,
        roughness: 0,
        opacity: 92,
        groupIds: [...groupIds],
        frameId: null,
        roundness: { type: 2 },
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [],
        updated: updatedTs,
        link: null,
        locked: false,
        points,
        lastCommittedPoint: null,
        startBinding: startRect ? { elementId: startRect.id, focus: 0, gap: 6 } : null,
        endBinding: endRect ? { elementId: endRect.id, focus: 0, gap: 6 } : null,
        startArrowhead: null,
        endArrowhead: "arrow",
        elbowed: false,
      };
      elements.push(el);
      if (startRect) startRect.boundElements.push({ id, type: "arrow" });
      if (endRect) endRect.boundElements.push({ id, type: "arrow" });
      return el;
    }

    return {
      ids,
      elements,
      topLevelCards,
      addRect,
      addEllipse,
      addText,
      addBoundPill,
      addArrow,
      theme: themeObj,
    };
  }

  // ── Section Spec Measurement & Rendering ──────────────────────────────────

  function buildZoteroSelectLink(input) {
    if (!input || !input.zoteroParentKey) return null;
    const lib = input.zoteroLibPath && /^groups\/\d+$/i.test(input.zoteroLibPath) ? input.zoteroLibPath : "library";
    return `zotero://select/${lib}/items/${String(input.zoteroParentKey).trim().toUpperCase()}`;
  }

  function buildHeroCard(builder, input, x, y, width) {
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 28;
    const padTop = 22;
    const padBottom = 24;
    const innerW = width - padX * 2;

    // Quick-jump header links
    const jumpLinks = [];
    if (input.sourceNotePath) {
      jumpLinks.push({ label: "📝 Source Note", link: normalizeExcalidrawLink(input.sourceNotePath) });
    }
    if (input.pdfPath) {
      jumpLinks.push({ label: "📄 Open PDF", link: normalizeExcalidrawLink(input.pdfPath) });
    }
    const zSel = buildZoteroSelectLink(input);
    if (zSel) {
      jumpLinks.push({ label: "📚 Open in Zotero", link: zSel });
    }

    const modeBadgeText =
      input.stats && input.stats.mode === "offline"
        ? "🎨 Offline Highlights Visual Book"
        : "🧠 Taxonomy Visual Book";
    const badgeH = 30;
    const badgeGap = 10;

    // Compute pill row wrapping if narrow (e.g., radial center hub)
    const leftBadgeW = measureLineWidth(modeBadgeText, 13) + 26;
    const linkPills = jumpLinks.map((jl) => ({
      label: jl.label,
      link: jl.link,
      w: measureLineWidth(jl.label, 13) + 26,
    }));
    const totalLinksW = linkPills.reduce((acc, p) => acc + p.w + badgeGap, 0);
    const pillsTwoRows = leftBadgeW + 16 + totalLinksW > innerW && linkPills.length > 0;
    const pillBlockH = pillsTwoRows ? badgeH * 2 + 10 : badgeH;

    // Title
    const titleFs = width >= 900 ? 30 : 25;
    const titleLines = wrapTextToWidth(input.title || "Untitled Visual Book", innerW, titleFs);
    const titleBlk = measureTextBlock(titleLines, titleFs, 1.24);

    // Subtitle / Metadata
    const subParts = [];
    if (input.subtitle) subParts.push(input.subtitle);
    if (input.citekey) subParts.push(`@${String(input.citekey).replace(/^@/, "")}`);
    if (input.dateISO) subParts.push(input.dateISO);
    const subText = subParts.join("  ·  ");
    const subLines = subText ? wrapTextToWidth(subText, innerW, 15) : [];
    const subBlk = subLines.length ? measureTextBlock(subLines, 15, 1.3) : null;

    // Optional Core Thesis Ribbon
    const thesisText = String(input.thesis || "").trim();
    const thesisPadX = 18;
    const thesisPadY = 12;
    const thesisLines = thesisText
      ? wrapTextToWidth(`✦ Core Thesis: ${thesisText}`, innerW - thesisPadX * 2, 16)
      : [];
    const thesisBlk = thesisLines.length ? measureTextBlock(thesisLines, 16, 1.35) : null;
    const thesisBoxH = thesisBlk ? thesisBlk.height + thesisPadY * 2 : 0;

    let totalH = padTop + pillBlockH + 16 + titleBlk.height;
    if (subBlk) totalH += 8 + subBlk.height;
    if (thesisBoxH) totalH += 16 + thesisBoxH;
    totalH += padBottom;

    const primaryLink = zSel || normalizeExcalidrawLink(input.sourceNotePath) || normalizeExcalidrawLink(input.pdfPath);
    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.heroBorder,
      backgroundColor: T.heroBg,
      strokeWidth: 2.5,
      groupIds: [gid],
      topCardKind: "hero",
    });

    // Top accent rule inside hero banner
    if (T.theme === "bauhaus") {
      const wA = Math.floor((width - 4) * 0.46);
      const wB = Math.floor((width - 4) * 0.30);
      const wC = Math.max(8, width - 4 - wA - wB);
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: wA,
        height: 7,
        strokeColor: "transparent",
        backgroundColor: "#d92b2b",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2 + wA,
        y: y + 2,
        width: wB,
        height: 7,
        strokeColor: "transparent",
        backgroundColor: "#f2b705",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2 + wA + wB,
        y: y + 2,
        width: wC,
        height: 7,
        strokeColor: "transparent",
        backgroundColor: "#1b4db8",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    } else if (T.theme === "parchment") {
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: width - 4,
        height: 4,
        strokeColor: "transparent",
        backgroundColor: "#9e2a2b",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2,
        y: y + 6,
        width: width - 4,
        height: 3,
        strokeColor: "transparent",
        backgroundColor: "#c59b27",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    } else if (T.theme === "synthwave") {
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: width - 4,
        height: 3,
        strokeColor: "transparent",
        backgroundColor: "#00f0ff",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2,
        y: y + 5,
        width: width - 4,
        height: 3,
        strokeColor: "transparent",
        backgroundColor: "#ff2a85",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    } else {
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: width - 4,
        height: 6,
        strokeColor: "transparent",
        backgroundColor: T.heroAccent,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    let curY = y + padTop;

    // Mode badge pill on left
    builder.addBoundPill({
      x: x + padX,
      y: curY,
      width: leftBadgeW,
      height: badgeH,
      text: modeBadgeText,
      fontSize: 13,
      strokeColor: T.badgeBorder,
      backgroundColor: T.badgeBg,
      textColor: T.badgeText,
      groupIds: [gid],
      customData: { tptFontWeight: "bold", tptSwatchColor: T.heroAccent },
    });

    // Quick-jump link pills on right (or second row if narrow)
    if (linkPills.length) {
      let px;
      let py;
      if (pillsTwoRows) {
        px = x + padX;
        py = curY + badgeH + 10;
      } else {
        px = x + width - padX - (totalLinksW - badgeGap);
        py = curY;
      }
      for (const p of linkPills) {
        if (px + p.w > x + width - padX + 1) break;
        builder.addBoundPill({
          x: px,
          y: py,
          width: p.w,
          height: badgeH,
          text: p.label,
          fontSize: 13,
          strokeColor: T.linkBadgeBorder,
          backgroundColor: T.linkBadgeBg,
          textColor: T.linkBadgeText,
          groupIds: [gid],
          link: p.link,
          customData: { tptFontWeight: "bold", tptSwatchColor: T.linkBadgeBorder },
        });
        px += p.w + badgeGap;
      }
    }

    curY += pillBlockH + 16;

    // Title text
    builder.addText({
      x: x + padX,
      y: curY,
      width: Math.min(titleBlk.width, innerW),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: titleFs,
      lineHeight: 1.24,
      strokeColor: T.heroTitle,
      groupIds: [gid],
      link: primaryLink,
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
    });
    curY += titleBlk.height;

    if (subBlk) {
      curY += 8;
      builder.addText({
        x: x + padX,
        y: curY,
        width: Math.min(subBlk.width, innerW),
        height: subBlk.height,
        text: subLines.join("\n"),
        fontSize: 15,
        lineHeight: 1.3,
        strokeColor: T.heroSubtitle,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      curY += subBlk.height;
    }

    if (thesisBlk) {
      curY += 16;
      const thesisRect = builder.addRect({
        x: x + padX,
        y: curY,
        width: innerW,
        height: thesisBoxH,
        strokeColor: T.thesisBorder,
        backgroundColor: T.thesisBg,
        strokeWidth: 1.5,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addText({
        x: thesisRect.x + thesisPadX,
        y: thesisRect.y + thesisPadY,
        width: Math.min(thesisBlk.width, innerW - thesisPadX * 2),
        height: thesisBlk.height,
        text: thesisLines.join("\n"),
        fontSize: 16,
        lineHeight: 1.35,
        strokeColor: T.thesisText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    return { rect: cardRect, height: totalH };
  }

  function buildDiagramCard(builder, diagram, slotMap, x, y, width) {
    const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes.filter((n) => n && n.id && n.label).slice(0, 6) : [];
    if (nodes.length < 2) return null;
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 28;
    const padTop = 20;
    const padBottom = 26;
    const innerW = width - padX * 2;

    const titleText = `◈ ${diagram.title || "Conceptual Synthesis"}`;
    const titleLines = wrapTextToWidth(titleText, innerW, 18);
    const titleBlk = measureTextBlock(titleLines, 18, 1.25);

    const subText = String(diagram.subtitle || "").trim();
    const subLines = subText ? wrapTextToWidth(subText, innerW, 13) : [];
    const subBlk = subLines.length ? measureTextBlock(subLines, 13, 1.28) : null;

    const headerH = padTop + titleBlk.height + (subBlk ? 4 + subBlk.height : 0) + 14;

    // Choose 1 row (<= 4 nodes and wide enough) or 2 rows (5-6 nodes or narrow center hub)
    const maxPerRow = width < 820 ? Math.min(2, nodes.length) : nodes.length <= 4 ? nodes.length : Math.ceil(nodes.length / 2);
    const rows = [];
    for (let i = 0; i < nodes.length; i += maxPerRow) {
      rows.push(nodes.slice(i, i + maxPerRow));
    }

    const nodeGapX = width < 820 ? 72 : 84;
    const nodeGapY = rows.length >= 2 ? 124 : 96;
    const maxCols = Math.max(...rows.map((r) => r.length));
    const pillW = Math.min(320, Math.max(170, Math.floor((innerW - (maxCols - 1) * nodeGapX) / maxCols)));
    const pillPadX = 14;
    const pillPadY = 12;

    // Pre-measure every node pill height
    const measuredNodes = nodes.map((n) => {
      const slotObj =
        typeof n.slot === "object" && n.slot
          ? n.slot
          : slotMap.get(String(n.slot || "")) || null;
      const rawHex = slotObj ? validHex(slotObj.hex, "#64748B") : "#64748B";
      const slotPal = computeSlotPalette(rawHex, T.theme);
      const headLine = stripLeadingVisualGlyph(n.label) || String(n.label).trim();
      const fullText = n.sublabel ? `${headLine}\n${String(n.sublabel).trim()}` : headLine;
      const lines = wrapTextToWidth(fullText, pillW - pillPadX * 2, 14);
      const blk = measureTextBlock(lines, 14, 1.3);
      return {
        node: n,
        rawHex,
        pal: slotPal,
        lines,
        blk,
        width: pillW,
        height: Math.max(62, blk.height + pillPadY * 2),
      };
    });

    const rowHeights = rows.map((row) =>
      Math.max(...row.map((n) => measuredNodes.find((m) => m.node.id === n.id).height))
    );

    const validEdges = (Array.isArray(diagram.edges) ? diagram.edges : [])
      .filter((e) => e && e.from && e.to && e.from !== e.to && nodes.some((n) => n.id === e.from) && nodes.some((n) => n.id === e.to))
      .slice(0, 8);

    // Extra vertical space below bottom row if any same-row skip-node edge curves underneath
    let hasSkipArc = false;
    const posIndex = new Map();
    rows.forEach((row, rIdx) => row.forEach((n, cIdx) => posIndex.set(n.id, { row: rIdx, col: cIdx })));
    for (const e of validEdges) {
      const a = posIndex.get(e.from);
      const b = posIndex.get(e.to);
      if (a && b && a.row === b.row && Math.abs(a.col - b.col) > 1) hasSkipArc = true;
    }

    const contentH =
      rowHeights.reduce((a, b) => a + b, 0) +
      Math.max(0, rows.length - 1) * nodeGapY +
      (hasSkipArc ? 46 : 0);
    const totalH = headerH + 22 + contentH + padBottom;

    const frameRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.diagramBorder,
      backgroundColor: T.diagramBg,
      strokeWidth: 2,
      groupIds: [gid],
      topCardKind: "diagram",
    });

    // Header band inside diagram frame
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: width - 4,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: T.diagramHeaderBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: frameRect.id },
    });

    builder.addText({
      x: x + padX,
      y: y + padTop,
      width: Math.min(titleBlk.width, innerW),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: 18,
      lineHeight: 1.25,
      strokeColor: T.diagramTitle,
      groupIds: [gid],
      customData: { tptParentCardId: frameRect.id, tptFontWeight: "bold", tptSwatchColor: T.heroAccent },
    });
    if (subBlk) {
      builder.addText({
        x: x + padX,
        y: y + padTop + titleBlk.height + 4,
        width: Math.min(subBlk.width, innerW),
        height: subBlk.height,
        text: subLines.join("\n"),
        fontSize: 13,
        lineHeight: 1.28,
        strokeColor: T.diagramMuted,
        groupIds: [gid],
        customData: { tptParentCardId: frameRect.id },
      });
    }

    // Place node pills centered in each row
    const nodeRectById = new Map();
    let rowY = y + headerH + 22;
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      const rh = rowHeights[rIdx];
      const rowTotalW = row.length * pillW + (row.length - 1) * nodeGapX;
      let colX = x + Math.floor((width - rowTotalW) / 2);

      for (const n of row) {
        const m = measuredNodes.find((it) => it.node.id === n.id);
        const ny = rowY + Math.floor((rh - m.height) / 2);
        const nRect = builder.addRect({
          x: colX,
          y: ny,
          width: m.width,
          height: m.height,
          strokeColor: m.pal.border,
          backgroundColor: m.pal.headerBg,
          strokeWidth: 2,
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptNodeId: n.id },
        });
        builder.addEllipse({
          x: nRect.x + 8,
          y: nRect.y + 8,
          width: 8,
          height: 8,
          strokeColor: m.pal.border,
          backgroundColor: m.rawHex,
          strokeWidth: 1,
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptRole: "swatch-dot", tptExcalidrawOnly: true },
        });
        const txtX = nRect.x + Math.max(pillPadX, Math.floor((nRect.width - m.blk.width) / 2));
        const txtY = nRect.y + Math.max(pillPadY, Math.floor((nRect.height - m.blk.height) / 2));
        const nTxt = builder.addText({
          x: txtX,
          y: txtY,
          width: Math.min(m.blk.width, nRect.width - pillPadX * 2),
          height: Math.min(m.blk.height, nRect.height - pillPadY * 2),
          text: m.lines.join("\n"),
          fontSize: 14,
          lineHeight: 1.3,
          strokeColor: m.pal.headerText,
          textAlign: "center",
          verticalAlign: "middle",
          containerId: nRect.id,
          groupIds: [gid],
          customData: {
            tptParentCardId: frameRect.id,
            tptFirstLineBold: true,
            tptSwatchColor: m.rawHex,
            tptSwatchRing: m.pal.border,
          },
        });
        nRect.boundElements.push({ id: nTxt.id, type: "text" });
        nodeRectById.set(n.id, { rect: nRect, pal: m.pal, row: rIdx, col: posIndex.get(n.id).col });
        colX += pillW + nodeGapX;
      }
      rowY += rh + nodeGapY;
    }

    // Draw edges & non-overlapping labels cleanly
    const placedEdgeLabels = [];
    for (let eIdx = 0; eIdx < validEdges.length; eIdx++) {
      const edge = validEdges[eIdx];
      const fromInfo = nodeRectById.get(edge.from);
      const toInfo = nodeRectById.get(edge.to);
      if (!fromInfo || !toInfo) continue;

      const a = fromInfo.rect;
      const b = toInfo.rect;
      let sx, sy, ex, ey;
      let curveX = 0;
      let curveY = 0;
      let lblX, lblY;

      if (fromInfo.row === toInfo.row) {
        const rightDir = b.x > a.x;
        if (Math.abs(fromInfo.col - toInfo.col) === 1) {
          // Adjacent horizontal nodes
          sx = rightDir ? a.x + a.width + 4 : a.x - 4;
          sy = a.y + Math.floor(a.height / 2);
          ex = rightDir ? b.x - 4 : b.x + b.width + 4;
          ey = b.y + Math.floor(b.height / 2);
          lblX = Math.floor((sx + ex) / 2);
          lblY = sy - 22;
        } else {
          // Non-adjacent on same row: curve cleanly underneath to avoid crossing intermediate nodes
          sx = a.x + Math.floor(a.width / 2);
          sy = a.y + a.height + 4;
          ex = b.x + Math.floor(b.width / 2);
          ey = b.y + b.height + 4;
          curveY = 36 + (eIdx % 2) * 12;
          lblX = Math.floor((sx + ex) / 2);
          lblY = Math.max(sy, ey) + Math.floor(curveY * 0.56);
        }
      } else {
        // Cross-row edge (stagger diagonal label anchors so crossing X-edges never collide at center)
        const goingDown = b.y > a.y;
        sx = a.x + Math.floor(a.width / 2);
        sy = goingDown ? a.y + a.height + 4 : a.y - 4;
        ex = b.x + Math.floor(b.width / 2);
        ey = goingDown ? b.y - 4 : b.y + b.height + 4;
        const isDiagonal = fromInfo.col !== toInfo.col;
        const diagAnchors = [0.28, 0.72, 0.42, 0.58];
        const t = !isDiagonal
          ? 0.5
          : fromInfo.col < toInfo.col
          ? diagAnchors[eIdx % 2 === 0 ? 0 : 2]
          : diagAnchors[eIdx % 2 === 0 ? 1 : 3];
        lblX = Math.round(sx + (ex - sx) * t);
        lblY = Math.round(sy + (ey - sy) * t) - 8;
      }

      builder.addArrow({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        curveOffsetX: curveX,
        curveOffsetY: curveY,
        strokeColor: fromInfo.pal.border || T.arrowNeutral,
        strokeWidth: 2,
        startRect: a,
        endRect: b,
        groupIds: [gid],
      });

      const edgeLabel = String(edge.label || "").trim();
      if (edgeLabel) {
        const shortLbl = edgeLabel.length > 22 ? edgeLabel.slice(0, 19) + "…" : edgeLabel;
        const lw = Math.min(160, measureLineWidth(shortLbl, 11.5) + 10);
        const lh = Math.ceil(11.5 * 1.25);
        let lx = Math.max(x + 12, Math.min(x + width - 12 - lw, Math.round(lblX - lw / 2)));
        let ly = Math.max(y + headerH + 4, Math.min(y + totalH - 8 - lh, Math.round(lblY)));

        // De-collide against previously placed edge labels
        const overlapsPrev = (cx, cy) =>
          placedEdgeLabels.some(
            (p) => !(cx + lw + 4 <= p.x || p.x + p.w + 4 <= cx || cy + lh + 2 <= p.y || p.y + p.h + 2 <= cy)
          );
        for (let attempt = 0; attempt < 6 && overlapsPrev(lx, ly); attempt++) {
          const shift = (attempt % 2 === 0 ? 1 : -1) * (lh + 6) * (Math.floor(attempt / 2) + 1);
          const candY = Math.max(y + headerH + 4, Math.min(y + totalH - 8 - lh, ly + shift));
          if (!overlapsPrev(lx, candY)) {
            ly = candY;
            break;
          }
        }
        placedEdgeLabels.push({ x: lx, y: ly, w: lw, h: lh });

        // Crisp background mask pill behind edge labels so crossing arrows never strike through text
        builder.addRect({
          x: lx - 4,
          y: ly - 2,
          width: lw + 8,
          height: lh + 4,
          strokeColor: "transparent",
          backgroundColor: T.diagramBg,
          strokeWidth: 0,
          roundness: { type: 3 },
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptEdgeLabelBg: true },
        });

        builder.addText({
          x: lx,
          y: ly,
          width: lw,
          height: lh,
          text: shortLbl,
          fontSize: 11.5,
          lineHeight: 1.25,
          strokeColor: T.edgeLabelText,
          textAlign: "center",
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptEdgeLabel: true },
        });
      }
    }

    return { rect: frameRect, height: totalH };
  }

  function measureCategoryCardSpec(group, width, themeName, maxQuotesPerCard = 12) {
    const slot = group.slot || { num: "1", hex: "#FFD400", name: "Category", label: "", emoji: "●" };
    const pal = computeSlotPalette(slot.hex, themeName);
    const padLeft = 26; // leaves room for 6px accent bar + breathing room
    const padRight = 22;
    const innerW = width - padLeft - padRight;

    const allQuotes = Array.isArray(group.quotes) ? group.quotes : [];
    const shownQuotes = allQuotes.slice(0, maxQuotesPerCard);
    const hiddenQuoteCount = Math.max(0, allQuotes.length - shownQuotes.length);
    const takeaways = Array.isArray(group.takeaways) ? group.takeaways : [];

    // Header measurement (20px reserved on left for true-color circular dot)
    const countText = `${allQuotes.length || takeaways.length}`;
    const countPillW = Math.max(36, measureLineWidth(countText, 13) + 20);
    const dotReserve = 20;
    const titleAvailW = Math.max(80, innerW - countPillW - 14 - dotReserve);
    const headerTitle = stripLeadingVisualGlyph(slot.name || "Slot " + slot.num) || ("Slot " + slot.num);
    const headerTitleLines = wrapTextToWidth(headerTitle, titleAvailW, 19);
    const headerTitleBlk = measureTextBlock(headerTitleLines, 19, 1.22);

    const headerSub = String(slot.label || "").trim();
    const headerSubLines = headerSub ? wrapTextToWidth(headerSub, innerW, 13) : [];
    const headerSubBlk = headerSubLines.length ? measureTextBlock(headerSubLines, 13, 1.28) : null;

    const headerPadTop = 14;
    const headerPadBottom = 12;
    const headerH = headerPadTop + headerTitleBlk.height + (headerSubBlk ? 4 + headerSubBlk.height : 0) + headerPadBottom;

    let bodyH = 16; // top gap below header
    const takeawaySpecs = [];
    if (takeaways.length) {
      bodyH += 22; // section kicker
      for (const tw of takeaways) {
        const twText = typeof tw === "string" ? tw : String(tw?.text || "").trim();
        if (!twText) continue;
        const pageSuffix =
          typeof tw === "object" && Array.isArray(tw.links) && tw.links.length
            ? ` (${tw.links.map((l) => l.label || "p.").join(", ")})`
            : "";
        const lines = wrapTextToWidth(twText + pageSuffix, innerW, 15, { prefix: "▸ ", hangingIndent: "  " });
        const blk = measureTextBlock(lines, 15, 1.34);
        const firstLink =
          typeof tw === "object" && Array.isArray(tw.links) && tw.links[0] ? tw.links[0].url : null;
        takeawaySpecs.push({ lines, blk, link: firstLink });
        bodyH += blk.height + 8;
      }
      if (shownQuotes.length) bodyH += 8;
    }

    const quoteSpecs = [];
    const qPadX = 14;
    const qPadY = 10;
    const qInnerW = innerW - qPadX * 2;
    if (shownQuotes.length) {
      if (takeaways.length) bodyH += 22; // section kicker
      for (const q of shownQuotes) {
        const qText = String(q?.text || "").trim();
        if (!qText) continue;
        const pageSuffix = q.pageLabel ? `  — p. ${String(q.pageLabel).replace(/^p\.?\s*/i, "")}` : "";
        const qLines = wrapTextToWidth(`❝ “${qText}”${pageSuffix}`, qInnerW, 14);
        const qBlk = measureTextBlock(qLines, 14, 1.34);
        const reasonStr = String(q.reason || "").trim();
        const rLines = reasonStr ? wrapTextToWidth(`↳ ${reasonStr}`, qInnerW, 12.5) : [];
        const rBlk = rLines.length ? measureTextBlock(rLines, 12.5, 1.3) : null;
        const boxH = qPadY + qBlk.height + (rBlk ? 6 + rBlk.height : 0) + qPadY;
        quoteSpecs.push({
          qLines,
          qBlk,
          rLines,
          rBlk,
          boxH,
          link: q.linkUrl || null,
        });
        bodyH += boxH + 10;
      }
    }

    let moreBlk = null;
    let moreLines = [];
    if (hiddenQuoteCount > 0) {
      moreLines = wrapTextToWidth(`+ ${hiddenQuoteCount} additional passage(s) in source note`, innerW, 13);
      moreBlk = measureTextBlock(moreLines, 13, 1.25);
      bodyH += moreBlk.height + 8;
    }

    const totalH = Math.max(headerH + 40, headerH + bodyH + 14);

    return {
      slot,
      pal,
      width,
      height: totalH,
      padLeft,
      padRight,
      innerW,
      countText,
      countPillW,
      headerH,
      headerPadTop,
      headerTitleLines,
      headerTitleBlk,
      headerSubLines,
      headerSubBlk,
      takeawaySpecs,
      quoteSpecs,
      qPadX,
      qPadY,
      moreLines,
      moreBlk,
    };
  }

  function renderCategoryCard(builder, spec, x, y) {
    const gid = builder.ids.id("grp");
    const pal = spec.pal;
    const cardRect = builder.addRect({
      x,
      y,
      width: spec.width,
      height: spec.height,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 2,
      groupIds: [gid],
      topCardKind: "category",
      customData: { tptSlotNum: String(spec.slot.num || "") },
    });

    // Header band inside card
    builder.addRect({
      x: x + 8,
      y: y + 2,
      width: spec.width - 10,
      height: spec.headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    // Left color accent bar strictly inside card
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 6,
      height: spec.height - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    // True-color vector circular swatch dot + Header title
    builder.addEllipse({
      x: x + spec.padLeft,
      y: y + spec.headerPadTop + 5,
      width: 12,
      height: 12,
      strokeColor: pal.border,
      backgroundColor: validHex(spec.slot.hex, pal.border),
      strokeWidth: 1.4,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptRole: "swatch-dot" },
    });
    builder.addText({
      x: x + spec.padLeft + 20,
      y: y + spec.headerPadTop,
      width: Math.min(spec.headerTitleBlk.width, Math.max(80, spec.innerW - spec.countPillW - 34)),
      height: spec.headerTitleBlk.height,
      text: spec.headerTitleLines.join("\n"),
      fontSize: 19,
      lineHeight: 1.22,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: {
        tptParentCardId: cardRect.id,
        tptFontWeight: "bold",
      },
    });

    // Count pill on right of header
    builder.addBoundPill({
      x: x + spec.width - spec.padRight - spec.countPillW,
      y: y + spec.headerPadTop - 2,
      width: spec.countPillW,
      height: 26,
      text: spec.countText,
      fontSize: 13,
      strokeColor: pal.border,
      backgroundColor: pal.pillBg,
      textColor: pal.pillText,
      strokeWidth: 1,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
    });

    // Optional semantic label subtitle
    if (spec.headerSubBlk) {
      builder.addText({
        x: x + spec.padLeft,
        y: y + spec.headerPadTop + spec.headerTitleBlk.height + 4,
        width: Math.min(spec.headerSubBlk.width, spec.innerW),
        height: spec.headerSubBlk.height,
        text: spec.headerSubLines.join("\n"),
        fontSize: 13,
        lineHeight: 1.28,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    let curY = y + spec.headerH + 16;

    // Takeaways
    if (spec.takeawaySpecs.length) {
      builder.addText({
        x: x + spec.padLeft,
        y: curY,
        width: Math.min(measureLineWidth("KEY TAKEAWAYS", 11.5), spec.innerW),
        height: 16,
        text: "KEY TAKEAWAYS",
        fontSize: 11.5,
        lineHeight: 1.2,
        strokeColor: pal.headerText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
      });
      curY += 22;
      for (const tw of spec.takeawaySpecs) {
        builder.addText({
          x: x + spec.padLeft,
          y: curY,
          width: Math.min(tw.blk.width, spec.innerW),
          height: tw.blk.height,
          text: tw.lines.join("\n"),
          fontSize: 15,
          lineHeight: 1.34,
          strokeColor: pal.bodyText,
          groupIds: [gid],
          link: tw.link,
          customData: { tptParentCardId: cardRect.id },
        });
        curY += tw.blk.height + 8;
      }
      if (spec.quoteSpecs.length) curY += 8;
    }

    // Clickable Quote Sub-Cards
    if (spec.quoteSpecs.length) {
      if (spec.takeawaySpecs.length) {
        builder.addText({
          x: x + spec.padLeft,
          y: curY,
          width: Math.min(measureLineWidth("ANCHORED PASSAGES", 11.5), spec.innerW),
          height: 16,
          text: "ANCHORED PASSAGES",
          fontSize: 11.5,
          lineHeight: 1.2,
          strokeColor: pal.headerText,
          groupIds: [gid],
          customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
        });
        curY += 22;
      }
      for (const q of spec.quoteSpecs) {
        const qGid = builder.ids.id("q");
        const qRect = builder.addRect({
          x: x + spec.padLeft,
          y: curY,
          width: spec.innerW,
          height: q.boxH,
          strokeColor: pal.quoteBorder,
          backgroundColor: pal.quoteBg,
          strokeWidth: 1,
          groupIds: [gid, qGid],
          link: q.link,
          customData: { tptParentCardId: cardRect.id, tptSubCard: "quote" },
        });
        builder.addText({
          x: qRect.x + spec.qPadX,
          y: qRect.y + spec.qPadY,
          width: Math.min(q.qBlk.width, spec.innerW - spec.qPadX * 2),
          height: q.qBlk.height,
          text: q.qLines.join("\n"),
          fontSize: 14,
          lineHeight: 1.34,
          strokeColor: pal.bodyText,
          groupIds: [gid, qGid],
          link: q.link,
          customData: { tptParentCardId: cardRect.id, tptQuoteRectId: qRect.id },
        });
        if (q.rBlk) {
          builder.addText({
            x: qRect.x + spec.qPadX,
            y: qRect.y + spec.qPadY + q.qBlk.height + 6,
            width: Math.min(q.rBlk.width, spec.innerW - spec.qPadX * 2),
            height: q.rBlk.height,
            text: q.rLines.join("\n"),
            fontSize: 12.5,
            lineHeight: 1.3,
            strokeColor: pal.mutedText,
            groupIds: [gid, qGid],
            link: q.link,
            customData: { tptParentCardId: cardRect.id, tptQuoteRectId: qRect.id },
          });
        }
        curY += q.boxH + 10;
      }
    }

    if (spec.moreBlk) {
      builder.addText({
        x: x + spec.padLeft,
        y: curY,
        width: Math.min(spec.moreBlk.width, spec.innerW),
        height: spec.moreBlk.height,
        text: spec.moreLines.join("\n"),
        fontSize: 13,
        lineHeight: 1.25,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    return { rect: cardRect, height: spec.height, pal };
  }

  function resolveObjectivePalette(projectConnections, themeObj) {
    const customHex = validHex(projectConnections && projectConnections.color, "");
    if (!customHex) return themeObj.objective;
    const sp = computeSlotPalette(customHex, themeObj.theme);
    return {
      border: sp.border,
      cardBg: sp.cardBg,
      headerBg: sp.headerBg,
      headerText: sp.headerText,
      bodyText: sp.bodyText,
      quoteBg: sp.quoteBg,
      quoteBorder: sp.quoteBorder,
      pillBg: sp.pillBg,
      pillText: sp.pillText,
      rawHex: customHex,
    };
  }

  function getProjectConnectionsList(input) {
    if (Array.isArray(input && input.projectConnectionsList) && input.projectConnectionsList.length) {
      return input.projectConnectionsList.filter((p) => p && Array.isArray(p.items) && p.items.length);
    }
    if (input && input.projectConnections && Array.isArray(input.projectConnections.items) && input.projectConnections.items.length) {
      return [input.projectConnections];
    }
    return [];
  }

  function buildProjectConnectionsCard(builder, projectConnections, x, y, width) {
    const items = Array.isArray(projectConnections?.items)
      ? projectConnections.items.filter((it) => it && String(it.text || "").trim())
      : [];
    if (!items.length) return null;

    const pal = resolveObjectivePalette(projectConnections, builder.theme);
    const isParchment = builder.theme.theme === "parchment";
    const gid = builder.ids.id("grp");
    const padLeft = 28;
    const padRight = 24;
    const innerW = width - padLeft - padRight;
    const titleOffsetLeft = isParchment ? 26 : 0;

    const projectTitle = String(projectConnections.projectTitle || "Research Objectives").trim();
    const headerTitle = `🎯 Why It Matters — ${projectTitle}`;
    const countText = `${items.length} lens${items.length === 1 ? "" : "es"}`;
    const countPillW = measureLineWidth(countText, 13) + 22;
    const titleLines = wrapTextToWidth(headerTitle, innerW - countPillW - 16 - titleOffsetLeft, 19);
    const titleBlk = measureTextBlock(titleLines, 19, 1.22);
    const headerPadTop = 14;
    const headerH = headerPadTop + titleBlk.height + 14;

    const rowPadX = 16;
    const rowPadY = 10;
    const rowInnerW = innerW - rowPadX * 2;
    const rowSpecs = [];
    let bodyH = 16;

    for (const it of items) {
      const lensLabel = String(it.lens || "Project Lens").trim().toUpperCase();
      const linksArr = Array.isArray(it.links) ? it.links : [];
      const pageSuffix = linksArr.length
        ? ` (${linksArr.map((l) => (typeof l === "string" ? l : l.label || "p.")).join(", ")})`
        : "";
      const firstUrl = linksArr.length
        ? (typeof linksArr[0] === "string" ? null : linksArr[0].url || null)
        : null;
      const lines = wrapTextToWidth(`★ ${lensLabel} — ${String(it.text).trim()}${pageSuffix}`, rowInnerW, 15);
      const blk = measureTextBlock(lines, 15, 1.34);
      const boxH = blk.height + rowPadY * 2;
      rowSpecs.push({ lines, blk, boxH, link: firstUrl });
      bodyH += boxH + 10;
    }

    const totalH = headerH + bodyH + 12;
    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 2.5,
      groupIds: [gid],
      topCardKind: "project-connections",
    });

    // Header band
    builder.addRect({
      x: x + 8,
      y: y + 2,
      width: width - 10,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    // Left gold accent bar
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 6,
      height: totalH - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    if (isParchment) {
      // Concentric gold-leaf & vermilion illuminated objective medallion
      builder.addEllipse({
        x: x + padLeft,
        y: y + headerPadTop + 2,
        width: 18,
        height: 18,
        strokeColor: "#8c620a",
        backgroundColor: "#f2cd5c",
        strokeWidth: 1.6,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion" },
      });
      builder.addEllipse({
        x: x + padLeft + 5,
        y: y + headerPadTop + 7,
        width: 8,
        height: 8,
        strokeColor: "#8c620a",
        backgroundColor: "#9e2a2b",
        strokeWidth: 0.9,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion-core" },
      });
    }

    builder.addText({
      x: x + padLeft + titleOffsetLeft,
      y: y + headerPadTop,
      width: Math.min(titleBlk.width, innerW - countPillW - 16 - titleOffsetLeft),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: 19,
      lineHeight: 1.22,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: isParchment
        ? {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
          }
        : {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
            tptSwatchColor: pal.border,
            tptSwatchRing: pal.headerText,
          },
    });

    builder.addBoundPill({
      x: x + width - padRight - countPillW,
      y: y + headerPadTop - 2,
      width: countPillW,
      height: 26,
      text: countText,
      fontSize: 13,
      strokeColor: pal.border,
      backgroundColor: pal.pillBg,
      textColor: pal.pillText,
      strokeWidth: 1,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
    });

    let curY = y + headerH + 16;
    for (const r of rowSpecs) {
      const rGid = builder.ids.id("obj");
      const rRect = builder.addRect({
        x: x + padLeft,
        y: curY,
        width: innerW,
        height: r.boxH,
        strokeColor: pal.quoteBorder,
        backgroundColor: pal.quoteBg,
        strokeWidth: 1,
        groupIds: [gid, rGid],
        link: r.link,
        customData: { tptParentCardId: cardRect.id, tptSubCard: "objective" },
      });
      builder.addText({
        x: rRect.x + rowPadX,
        y: rRect.y + rowPadY,
        width: Math.min(r.blk.width, rowInnerW),
        height: r.blk.height,
        text: r.lines.join("\n"),
        fontSize: 15,
        lineHeight: 1.34,
        strokeColor: pal.bodyText,
        groupIds: [gid, rGid],
        link: r.link,
        customData: { tptParentCardId: cardRect.id, tptQuoteRectId: rRect.id },
      });
      curY += r.boxH + 10;
    }

    return { rect: cardRect, height: totalH };
  }

  function buildTaxonomyKeyCard(builder, slots, x, y, width) {
    const list = (Array.isArray(slots) ? slots : []).filter((s) => s && s.enabled !== false && (s.name || s.label));
    if (!list.length) return null;
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 24;
    const padTop = 16;
    const padBottom = 18;
    const innerW = width - padX * 2;

    const headText = "🎨 Color Taxonomy Key";
    const headLines = wrapTextToWidth(headText, innerW, 16);
    const headBlk = measureTextBlock(headLines, 16, 1.25);

    const cols = width >= 1500 ? 3 : width >= 960 ? 2 : 1;
    const gapX = 14;
    const gapY = 10;
    const itemW = Math.floor((innerW - (cols - 1) * gapX) / cols);
    const itemPadX = 12;
    const itemPadY = 8;

    const specs = list.map((s) => {
      const hex = validHex(s.hex, "#64748B");
      const pal = computeSlotPalette(hex, T.theme);
      const cleanName = stripLeadingVisualGlyph(s.name || "Slot " + s.num) || ("Slot " + s.num);
      const titleLine = `${cleanName} (${hex})`;
      const fullTxt = s.label ? `${titleLine}\n${String(s.label).trim()}` : titleLine;
      const lines = wrapTextToWidth(fullTxt, Math.max(60, itemW - itemPadX * 2 - 20), 12.5);
      const blk = measureTextBlock(lines, 12.5, 1.28);
      return { slot: s, hex, pal, lines, blk, h: Math.max(42, blk.height + itemPadY * 2) };
    });

    const rows = [];
    for (let i = 0; i < specs.length; i += cols) {
      rows.push(specs.slice(i, i + cols));
    }
    const rowHs = rows.map((r) => Math.max(...r.map((it) => it.h)));
    const gridH = rowHs.reduce((a, b) => a + b, 0) + Math.max(0, rows.length - 1) * gapY;
    const totalH = padTop + headBlk.height + 12 + gridH + padBottom;

    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.footerBorder,
      backgroundColor: T.diagramBg,
      strokeWidth: 1.5,
      groupIds: [gid],
      topCardKind: "taxonomy-key",
    });

    builder.addText({
      x: x + padX,
      y: y + padTop,
      width: Math.min(headBlk.width, innerW),
      height: headBlk.height,
      text: headLines.join("\n"),
      fontSize: 16,
      lineHeight: 1.25,
      strokeColor: T.diagramTitle,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold", tptSwatchColor: T.heroAccent },
    });

    let curY = y + padTop + headBlk.height + 12;
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      const rh = rowHs[rIdx];
      for (let cIdx = 0; cIdx < row.length; cIdx++) {
        const it = row[cIdx];
        const ix = x + padX + cIdx * (itemW + gapX);
        const pillRect = builder.addRect({
          x: ix,
          y: curY,
          width: itemW,
          height: rh,
          strokeColor: it.pal.border,
          backgroundColor: it.pal.cardBg,
          strokeWidth: 1.2,
          groupIds: [gid],
          customData: { tptParentCardId: cardRect.id, tptSubCard: "key-item" },
        });
        builder.addEllipse({
          x: pillRect.x + itemPadX,
          y: pillRect.y + itemPadY + 3,
          width: 10,
          height: 10,
          strokeColor: it.pal.border,
          backgroundColor: it.hex,
          strokeWidth: 1.2,
          groupIds: [gid],
          customData: { tptParentCardId: cardRect.id, tptRole: "swatch-dot" },
        });
        builder.addText({
          x: pillRect.x + itemPadX + 16,
          y: pillRect.y + itemPadY,
          width: Math.min(it.blk.width, Math.max(40, itemW - itemPadX * 2 - 16)),
          height: it.blk.height,
          text: it.lines.join("\n"),
          fontSize: 12.5,
          lineHeight: 1.28,
          strokeColor: it.pal.bodyText,
          groupIds: [gid],
          customData: {
            tptParentCardId: cardRect.id,
            tptFirstLineBold: true,
          },
        });
      }
      curY += rh + gapY;
    }
    return { rect: cardRect, height: totalH };
  }

  function buildObjectiveBriefCard(builder, profile, x, y, width) {
    if (!profile || typeof profile !== "object") return null;
    const goal = String(profile.objective || "").trim();
    const brief = String(profile.contextBrief || "").trim();
    const lensEntries = Array.isArray(profile.lensEntries) && profile.lensEntries.length
      ? profile.lensEntries
      : (Array.isArray(profile.lenses) ? profile.lenses.map((n) => ({ name: String(n), description: "" })) : []);
    if (!goal && !brief && !lensEntries.length) return null;

    const T = builder.theme;
    const isParchment = T.theme === "parchment";
    const hex = validHex(profile.color, "#FFD400");
    const pal = computeSlotPalette(hex, T.theme);
    const gid = builder.ids.id("grp");
    const padLeft = 28;
    const padRight = 24;
    const innerW = width - padLeft - padRight;
    const titleOffsetLeft = isParchment ? 26 : 0;

    const titleText = `📋 Research Objective Brief — ${String(profile.name || "Research Objective").trim()}`;
    const titleLines = wrapTextToWidth(titleText, innerW - titleOffsetLeft, 18);
    const titleBlk = measureTextBlock(titleLines, 18, 1.25);
    const headerH = 16 + titleBlk.height + 14;

    const sections = [];
    if (goal) {
      const gl = wrapTextToWidth(`Goal: ${goal}`, innerW, 14);
      sections.push({ lines: gl, blk: measureTextBlock(gl, 14, 1.32), fontSize: 14, color: pal.headerText, boldFirst: true });
    }
    if (brief) {
      const bl = wrapTextToWidth(brief.replace(/\r?\n+/g, " "), innerW, 13.5);
      sections.push({ lines: bl, blk: measureTextBlock(bl, 13.5, 1.34), fontSize: 13.5, color: pal.bodyText, boldFirst: false });
    }
    if (lensEntries.length) {
      const lensText = lensEntries
        .map((l) => (l.description ? `• ${l.name}: ${l.description}` : `• ${l.name}`))
        .join("\n");
      const ll = wrapTextToWidth(lensText, innerW, 13, "  ");
      sections.push({ lines: ll, blk: measureTextBlock(ll, 13, 1.32), fontSize: 13, color: pal.mutedText, boldFirst: false });
    }
    const sources = Array.isArray(profile.sources) ? profile.sources.map((s) => s && (s.title || s.path || s.key)).filter(Boolean) : [];
    if (sources.length) {
      const sl = wrapTextToWidth(`Context Sources: ${sources.join(" · ")}`, innerW, 12);
      sections.push({ lines: sl, blk: measureTextBlock(sl, 12, 1.28), fontSize: 12, color: pal.mutedText, boldFirst: false });
    }

    const bodyH = sections.reduce((sum, s, i) => sum + s.blk.height + (i > 0 ? 10 : 0), 0);
    const totalH = headerH + 14 + bodyH + 20;

    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 2,
      groupIds: [gid],
      topCardKind: "objective-brief",
    });

    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: width - 4,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 6,
      height: totalH - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    if (isParchment) {
      builder.addEllipse({
        x: x + padLeft,
        y: y + 17,
        width: 18,
        height: 18,
        strokeColor: "#8c620a",
        backgroundColor: "#f2cd5c",
        strokeWidth: 1.6,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion" },
      });
      builder.addEllipse({
        x: x + padLeft + 5,
        y: y + 22,
        width: 8,
        height: 8,
        strokeColor: "#8c620a",
        backgroundColor: "#9e2a2b",
        strokeWidth: 0.9,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion-core" },
      });
    }

    builder.addText({
      x: x + padLeft + titleOffsetLeft,
      y: y + 16,
      width: Math.min(titleBlk.width, innerW - titleOffsetLeft),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: 18,
      lineHeight: 1.25,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: isParchment
        ? {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
          }
        : {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
            tptSwatchColor: hex,
            tptSwatchRing: pal.headerText,
          },
    });

    let curY = y + headerH + 14;
    for (const sec of sections) {
      builder.addText({
        x: x + padLeft,
        y: curY,
        width: Math.min(sec.blk.width, innerW),
        height: sec.blk.height,
        text: sec.lines.join("\n"),
        fontSize: sec.fontSize,
        lineHeight: 1.32,
        strokeColor: sec.color,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptFirstLineBold: sec.boldFirst },
      });
      curY += sec.blk.height + 10;
    }

    return { rect: cardRect, height: totalH };
  }

  function buildFooterCard(builder, input, x, y, width) {
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 28;
    const padY = 16;
    const innerW = width - padX * 2;

    const citationStr = String(input.citation || "").trim();
    const citeLines = citationStr ? wrapTextToWidth(`📚 ${citationStr}`, innerW, 14) : [];
    const citeBlk = citeLines.length ? measureTextBlock(citeLines, 14, 1.3) : null;

    const st = input.stats || {};
    const metaParts = [];
    if (st.mode === "offline") {
      metaParts.push("Offline Highlights Mode (Zero AI)");
      if (typeof st.verified === "number") metaParts.push(`${st.verified} passages`);
    } else {
      if (typeof st.verified === "number") metaParts.push(`Verified verbatim: ${st.verified}`);
      if (typeof st.skipped === "number") metaParts.push(`Dropped unverified: ${st.skipped}`);
      if (typeof st.pagesScanned === "number" && st.pagesScanned > 0) metaParts.push(`Pages scanned: ${st.pagesScanned}`);
      if (input.modelLabel) metaParts.push(`Model: ${input.modelLabel}`);
    }
    if (input.dateISO) metaParts.push(`Generated: ${input.dateISO}`);
    metaParts.push("Verify print page numbers before citing");

    const metaLines = wrapTextToWidth(metaParts.join("  ·  "), innerW, 13);
    const metaBlk = measureTextBlock(metaLines, 13, 1.3);

    const totalH = padY + (citeBlk ? citeBlk.height + 8 : 0) + metaBlk.height + padY;
    const footerLink = buildZoteroSelectLink(input) || normalizeExcalidrawLink(input.sourceNotePath) || normalizeExcalidrawLink(input.pdfPath);

    const rect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.footerBorder,
      backgroundColor: T.footerBg,
      strokeWidth: 1.5,
      groupIds: [gid],
      link: footerLink,
      topCardKind: "footer",
    });

    let curY = y + padY;
    if (citeBlk) {
      builder.addText({
        x: x + padX,
        y: curY,
        width: Math.min(citeBlk.width, innerW),
        height: citeBlk.height,
        text: citeLines.join("\n"),
        fontSize: 14,
        lineHeight: 1.3,
        strokeColor: T.footerText,
        groupIds: [gid],
        link: footerLink,
        customData: { tptParentCardId: rect.id },
      });
      curY += citeBlk.height + 8;
    }

    builder.addText({
      x: x + padX,
      y: curY,
      width: Math.min(metaBlk.width, innerW),
      height: metaBlk.height,
      text: metaLines.join("\n"),
      fontSize: 13,
      lineHeight: 1.3,
      strokeColor: T.footerMuted,
      groupIds: [gid],
      link: footerLink,
      customData: { tptParentCardId: rect.id },
    });

    return { rect, height: totalH };
  }

  // ── 3 Selectable Topologies: bento | radial | flow ────────────────────────

  function layoutBento(builder, input, groups, slotMap, opts) {
    const W = 1920;
    const G = 32;
    let curY = 0;

    const hero = buildHeroCard(builder, input, 0, curY, W);
    curY += hero.height + G;

    if (input.diagram) {
      const diag = buildDiagramCard(builder, input.diagram, slotMap, 0, curY, W);
      if (diag) curY += diag.height + G;
    }

    if (groups.length === 1) {
      const spec = measureCategoryCardSpec(groups[0], W, builder.theme.theme, opts.maxQuotesPerCard);
      renderCategoryCard(builder, spec, 0, curY);
      curY += spec.height + G;
    } else if (groups.length > 1) {
      const colW = Math.floor((W - G) / 2);
      const colX = [0, colW + G];
      const colY = [curY, curY];
      for (const grp of groups) {
        const spec = measureCategoryCardSpec(grp, colW, builder.theme.theme, opts.maxQuotesPerCard);
        const col = colY[0] <= colY[1] ? 0 : 1;
        renderCategoryCard(builder, spec, colX[col], colY[col]);
        colY[col] += spec.height + G;
      }
      curY = Math.max(colY[0], colY[1]);
    }

    for (const pc of getProjectConnectionsList(input)) {
      const obj = buildProjectConnectionsCard(builder, pc, 0, curY, W);
      if (obj) curY += obj.height + G;
    }

    if (opts.includeObjectiveBrief && Array.isArray(input.objectiveBriefs)) {
      for (const prof of input.objectiveBriefs) {
        const ob = buildObjectiveBriefCard(builder, prof, 0, curY, W);
        if (ob) curY += ob.height + G;
      }
    }

    if (opts.includeTaxonomyKey) {
      const keySlots = Array.isArray(input.taxonomyKeySlots) && input.taxonomyKeySlots.length
        ? input.taxonomyKeySlots
        : groups.map((g) => g.slot).filter(Boolean);
      const tk = buildTaxonomyKeyCard(builder, keySlots, 0, curY, W);
      if (tk) curY += tk.height + G;
    }

    const footer = buildFooterCard(builder, input, 0, curY, W);
    curY += footer.height;
    return { width: W, height: curY };
  }

  function layoutRadial(builder, input, groups, slotMap, opts) {
    const wingW = 760;
    const hubW = 740;
    const hGap = 136;
    const vGap = 28;
    const leftX = 0;
    const centerX = wingW + hGap;
    const rightX = centerX + hubW + hGap;
    const totalW = rightX + wingW;

    // Measure every category card at wingW and partition greedily into height-balanced left/right wings
    const measured = groups.map((g) => measureCategoryCardSpec(g, wingW, builder.theme.theme, opts.maxQuotesPerCard));
    const leftSpecs = [];
    const rightSpecs = [];
    let leftTotalH = 0;
    let rightTotalH = 0;
    for (const spec of measured) {
      if (leftTotalH <= rightTotalH) {
        leftSpecs.push(spec);
        leftTotalH += spec.height + (leftSpecs.length > 1 ? vGap : 0);
      } else {
        rightSpecs.push(spec);
        rightTotalH += spec.height + (rightSpecs.length > 1 ? vGap : 0);
      }
    }

    // Measure central hero (+ optional diagram) by building on a temporary height estimate?
    // Even cleaner: render hero at provisional y=0, or precompute via a scratch builder to know exact hub stack height!
    const probe = createCanvasBuilder(builder.theme.theme, 1);
    const probeHero = buildHeroCard(probe, input, 0, 0, hubW);
    const probeDiag = input.diagram ? buildDiagramCard(probe, input.diagram, slotMap, 0, probeHero.height + 32, hubW) : null;
    const centerStackH = probeHero.height + (probeDiag ? 32 + probeDiag.height : 0);

    const bandH = Math.max(leftTotalH, rightTotalH, centerStackH);
    const leftStartY = Math.floor((bandH - leftTotalH) / 2);
    const rightStartY = Math.floor((bandH - rightTotalH) / 2);
    const centerStartY = Math.floor((bandH - centerStackH) / 2);

    const hero = buildHeroCard(builder, input, centerX, centerStartY, hubW);
    if (input.diagram) {
      buildDiagramCard(builder, input.diagram, slotMap, centerX, centerStartY + hero.height + 32, hubW);
    }

    // Render left wing & connect curved arrows from central hub left edge -> left card right edge
    let ly = leftStartY;
    for (let i = 0; i < leftSpecs.length; i++) {
      const rendered = renderCategoryCard(builder, leftSpecs[i], leftX, ly);
      const frac = leftSpecs.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (leftSpecs.length - 1);
      const sx = hero.rect.x - 6;
      const sy = hero.rect.y + Math.round(hero.rect.height * frac);
      const ex = rendered.rect.x + rendered.rect.width + 6;
      const ey = rendered.rect.y + Math.min(48, Math.round(rendered.rect.height / 2));
      builder.addArrow({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        curveOffsetX: 0,
        curveOffsetY: Math.round((ey - sy) * -0.18),
        strokeColor: rendered.pal.border,
        strokeWidth: 2,
        startRect: hero.rect,
        endRect: rendered.rect,
      });
      ly += leftSpecs[i].height + vGap;
    }

    // Render right wing & connect curved arrows from central hub right edge -> right card left edge
    let ry = rightStartY;
    for (let i = 0; i < rightSpecs.length; i++) {
      const rendered = renderCategoryCard(builder, rightSpecs[i], rightX, ry);
      const frac = rightSpecs.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (rightSpecs.length - 1);
      const sx = hero.rect.x + hero.rect.width + 6;
      const sy = hero.rect.y + Math.round(hero.rect.height * frac);
      const ex = rendered.rect.x - 6;
      const ey = rendered.rect.y + Math.min(48, Math.round(rendered.rect.height / 2));
      builder.addArrow({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        curveOffsetX: 0,
        curveOffsetY: Math.round((ey - sy) * -0.18),
        strokeColor: rendered.pal.border,
        strokeWidth: 2,
        startRect: hero.rect,
        endRect: rendered.rect,
      });
      ry += rightSpecs[i].height + vGap;
    }

    let curY = bandH + 40;
    for (const pc of getProjectConnectionsList(input)) {
      const obj = buildProjectConnectionsCard(builder, pc, 0, curY, totalW);
      if (obj) curY += obj.height + 32;
    }
    if (opts.includeObjectiveBrief && Array.isArray(input.objectiveBriefs)) {
      for (const prof of input.objectiveBriefs) {
        const ob = buildObjectiveBriefCard(builder, prof, 0, curY, totalW);
        if (ob) curY += ob.height + 32;
      }
    }
    if (opts.includeTaxonomyKey) {
      const keySlots = Array.isArray(input.taxonomyKeySlots) && input.taxonomyKeySlots.length
        ? input.taxonomyKeySlots
        : groups.map((g) => g.slot).filter(Boolean);
      const tk = buildTaxonomyKeyCard(builder, keySlots, 0, curY, totalW);
      if (tk) curY += tk.height + 32;
    }
    const footer = buildFooterCard(builder, input, 0, curY, totalW);
    curY += footer.height;
    return { width: totalW, height: curY };
  }

  function layoutFlow(builder, input, groups, slotMap, opts) {
    const numCols = Math.min(4, Math.max(1, groups.length));
    const laneW = numCols === 1 ? 1400 : numCols === 2 ? 780 : numCols === 3 ? 600 : 540;
    const laneGap = 76;
    const vGap = 28;
    const totalW = Math.max(1400, numCols * laneW + (numCols - 1) * laneGap);
    const G = 32;

    let curY = 0;
    const hero = buildHeroCard(builder, input, 0, curY, totalW);
    curY += hero.height + G;

    if (input.diagram) {
      const diag = buildDiagramCard(builder, input.diagram, slotMap, 0, curY, totalW);
      if (diag) curY += diag.height + G;
    }

    // Distribute category groups sequentially across horizontal progression lanes
    const lanes = Array.from({ length: numCols }, () => []);
    for (let i = 0; i < groups.length; i++) {
      const laneIdx = Math.min(numCols - 1, Math.floor((i * numCols) / Math.max(1, groups.length)));
      lanes[laneIdx].push(groups[i]);
    }

    const lanesStartX = Math.floor((totalW - (numCols * laneW + (numCols - 1) * laneGap)) / 2);
    const topLaneCards = [];
    let maxLaneBottom = curY;

    for (let c = 0; c < numCols; c++) {
      const lx = lanesStartX + c * (laneW + laneGap);
      let ly = curY;
      for (let k = 0; k < lanes[c].length; k++) {
        const spec = measureCategoryCardSpec(lanes[c][k], laneW, builder.theme.theme, opts.maxQuotesPerCard);
        const rendered = renderCategoryCard(builder, spec, lx, ly);
        if (k === 0) topLaneCards.push(rendered);
        ly += spec.height + vGap;
      }
      if (ly > maxLaneBottom) maxLaneBottom = ly;
    }

    // Directional horizontal flow arrows between consecutive lanes
    for (let c = 0; c < topLaneCards.length - 1; c++) {
      const fromC = topLaneCards[c];
      const toC = topLaneCards[c + 1];
      const ay = curY + Math.min(48, Math.floor(Math.min(fromC.rect.height, toC.rect.height) / 2));
      builder.addArrow({
        startX: fromC.rect.x + fromC.rect.width + 8,
        startY: ay,
        endX: toC.rect.x - 8,
        endY: ay,
        strokeColor: fromC.pal.border,
        strokeWidth: 2.5,
        startRect: fromC.rect,
        endRect: toC.rect,
      });
    }

    curY = groups.length ? maxLaneBottom + 4 : curY;

    for (const pc of getProjectConnectionsList(input)) {
      const obj = buildProjectConnectionsCard(builder, pc, 0, curY, totalW);
      if (obj) curY += obj.height + G;
    }

    if (opts.includeObjectiveBrief && Array.isArray(input.objectiveBriefs)) {
      for (const prof of input.objectiveBriefs) {
        const ob = buildObjectiveBriefCard(builder, prof, 0, curY, totalW);
        if (ob) curY += ob.height + G;
      }
    }

    if (opts.includeTaxonomyKey) {
      const keySlots = Array.isArray(input.taxonomyKeySlots) && input.taxonomyKeySlots.length
        ? input.taxonomyKeySlots
        : groups.map((g) => g.slot).filter(Boolean);
      const tk = buildTaxonomyKeyCard(builder, keySlots, 0, curY, totalW);
      if (tk) curY += tk.height + G;
    }

    const footer = buildFooterCard(builder, input, 0, curY, totalW);
    curY += footer.height;
    return { width: totalW, height: curY };
  }

  // ── 4th Visual Topology: Seminar / Committee Slide Deck (16:9) ────────────

  const SLIDE_W = 1280;
  const SLIDE_H = 720;

  function pickSlideGroups(groups, regex, fallbackNums, usedNums) {
    const out = [];
    const seen = new Set();
    for (const g of groups) {
      if (!g || !g.slot) continue;
      const num = String(g.slot.num || "");
      const hay = `${g.slot.name || ""} ${g.slot.label || ""} ${g.slot.id || ""}`;
      if (regex && regex.test(hay) && !seen.has(num)) {
        seen.add(num);
        out.push(g);
      }
    }
    if (!out.length && Array.isArray(fallbackNums)) {
      for (const n of fallbackNums) {
        const g = groups.find((it) => it && it.slot && String(it.slot.num) === String(n));
        if (g && !seen.has(String(g.slot.num))) {
          seen.add(String(g.slot.num));
          out.push(g);
        }
      }
    }
    if (!out.length) {
      const next = groups.find((g) => g && g.slot && !usedNums.has(String(g.slot.num)));
      if (next) out.push(next);
    }
    for (const g of out) {
      if (g && g.slot) usedNums.add(String(g.slot.num));
    }
    return out;
  }

  function mergeSlideGroupBucket(groupList, fallbackTitle, fallbackHex) {
    const list = (Array.isArray(groupList) ? groupList : []).filter(Boolean);
    if (!list.length) {
      return {
        title: fallbackTitle,
        subtitle: "",
        hex: fallbackHex || "#64748B",
        count: 0,
        takeaways: [],
        quotes: [],
        slots: [],
      };
    }
    const primary = list[0].slot || {};
    const title =
      list.length === 1
        ? stripLeadingVisualGlyph(primary.name || fallbackTitle) || fallbackTitle
        : list.map((g) => stripLeadingVisualGlyph(g.slot?.name || "")).filter(Boolean).slice(0, 2).join(" & ") || fallbackTitle;
    const subtitle =
      list.length === 1
        ? String(primary.label || "").trim()
        : list.map((g) => String(g.slot?.label || "").trim()).filter(Boolean).slice(0, 2).join(" · ");
    const takeaways = [];
    const quotes = [];
    for (const g of list) {
      const gHex = validHex(g.slot?.hex, fallbackHex || "#64748B");
      const gName = stripLeadingVisualGlyph(g.slot?.name || "");
      for (const tw of Array.isArray(g.takeaways) ? g.takeaways : []) {
        const text = typeof tw === "string" ? tw : String(tw?.text || "").trim();
        if (!text) continue;
        takeaways.push({
          text,
          links: typeof tw === "object" && Array.isArray(tw.links) ? tw.links : [],
          hex: gHex,
          slotName: gName,
        });
      }
      for (const q of Array.isArray(g.quotes) ? g.quotes : []) {
        const text = String(q?.text || "").trim();
        if (!text) continue;
        quotes.push({
          text,
          reason: String(q?.reason || "").trim(),
          pageLabel: String(q?.pageLabel || "").trim(),
          linkUrl: q?.linkUrl || "",
          hex: gHex,
          slotName: gName,
        });
      }
    }
    return {
      title,
      subtitle,
      hex: validHex(primary.hex, fallbackHex || "#64748B"),
      count: quotes.length || takeaways.length,
      takeaways,
      quotes,
      slots: list.map((g) => g.slot).filter(Boolean),
    };
  }

  function buildSlideDeckModel(safeInput, groups) {
    const used = new Set();
    const frameworkGroups = pickSlideGroups(groups, /\b(?:theor|framework|concept|context|background|model)\b/i, ["5"], used);
    const methodsGroups = pickSlideGroups(groups, /\b(?:method|methods|methodology|design|data|sample|protocol|procedure)\b/i, ["6"], used);
    const findingsGroups = pickSlideGroups(groups, /\b(?:finding|findings|result|results|empirical|evidence|outcome)\b/i, ["4"], used);
    const claimsGroups = pickSlideGroups(groups, /\b(?:directive|claim|claims|argument|core|key|thesis)\b/i, ["1"], used);
    const gapsGroups = pickSlideGroups(groups, /\b(?:gap|gaps|future|open|unexplored|further)\b/i, ["7"], used);
    const tensionsGroups = pickSlideGroups(groups, /\b(?:tension|critiq|limit|caveat|imperative|action|implication|counter)\b/i, ["2", "3"], used);

    const remaining = groups.filter((g) => g && g.slot && !used.has(String(g.slot.num)));
    const tensionsAll = tensionsGroups.length ? tensionsGroups : remaining.slice(0, 2);

    const firstFallbackThesis = (() => {
      for (const grp of [...claimsGroups, ...findingsGroups, ...groups]) {
        if (!grp) continue;
        if (grp.takeaways && grp.takeaways.length) {
          const t = grp.takeaways[0];
          const txt = typeof t === "string" ? t : String(t?.text || "").trim();
          if (txt) return txt;
        }
        if (grp.quotes && grp.quotes.length && grp.quotes[0].text) {
          return String(grp.quotes[0].text).trim();
        }
      }
      return "Structured evidence overview synthesized from verified document passages.";
    })();

    const thesisText = String(safeInput.thesis || "").trim() || firstFallbackThesis;
    const objectiveBlocks = getProjectConnectionsList(safeInput);
    const flatObjectives = [];
    for (const blk of objectiveBlocks) {
      const col = validHex(blk.color, "#0D9488");
      const pTitle = String(blk.projectTitle || "Research Objective").trim();
      for (const it of Array.isArray(blk.items) ? blk.items : []) {
        if (!it || !String(it.text || "").trim()) continue;
        flatObjectives.push({
          projectTitle: pTitle,
          color: col,
          lens: String(it.lens || "Lens").trim(),
          text: String(it.text || "").trim(),
          links: Array.isArray(it.links) ? it.links : [],
        });
      }
    }

    return {
      thesisText,
      framework: mergeSlideGroupBucket(frameworkGroups, "Theoretical Framework", "#9933FF"),
      methods: mergeSlideGroupBucket(methodsGroups, "Research Methods", "#E67E22"),
      findings: mergeSlideGroupBucket(findingsGroups, "Empirical Findings", "#5FB236"),
      claims: mergeSlideGroupBucket(claimsGroups, "Core Claims & Directives", "#FFD400"),
      gaps: mergeSlideGroupBucket(gapsGroups, "Knowledge Gaps", "#E56EEE"),
      tensions: mergeSlideGroupBucket(tensionsAll, "Tensions & Implications", "#FF6666"),
      flatObjectives,
      diagram: safeInput.diagram && Array.isArray(safeInput.diagram.nodes) && safeInput.diagram.nodes.length >= 2 ? safeInput.diagram : null,
    };
  }

  function clipLinesToBudget(lines, maxLines) {
    if (!Array.isArray(lines) || lines.length <= maxLines) return lines || [];
    const clipped = lines.slice(0, Math.max(1, maxLines));
    const last = clipped[clipped.length - 1];
    clipped[clipped.length - 1] = last.length > 3 ? last.slice(0, last.length - 1).trimEnd() + "…" : last + "…";
    return clipped;
  }

  function renderSlideShell(builder, { slideNum, totalSlides, kicker, slideTitle, accentHex, safeInput, ox = 0, oy = 0 }) {
    const T = builder.theme;
    const gid = builder.ids.id("sl");
    const accent = validHex(accentHex, T.heroAccent);

    // Slide frame
    const frame = builder.addRect({
      x: ox,
      y: oy,
      width: SLIDE_W,
      height: SLIDE_H,
      strokeColor: T.footerBorder,
      backgroundColor: T.canvasBg,
      strokeWidth: 1.5,
      roundness: null,
      groupIds: [gid],
      topCardKind: "slide",
      customData: { tptSlideIndex: slideNum },
    });

    // Top 6px accent bar (Atelier-aware)
    if (T.theme === "bauhaus") {
      const wA = Math.floor(SLIDE_W * 0.46);
      const wB = Math.floor(SLIDE_W * 0.30);
      builder.addRect({ x: ox, y: oy, width: wA, height: 6, strokeColor: "transparent", backgroundColor: "#d92b2b", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox + wA, y: oy, width: wB, height: 6, strokeColor: "transparent", backgroundColor: "#f2b705", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox + wA + wB, y: oy, width: SLIDE_W - wA - wB, height: 6, strokeColor: "transparent", backgroundColor: "#1b4db8", strokeWidth: 0, roundness: null, groupIds: [gid] });
    } else if (T.theme === "parchment") {
      builder.addRect({ x: ox, y: oy, width: SLIDE_W, height: 4, strokeColor: "transparent", backgroundColor: "#9e2a2b", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox, y: oy + 4, width: SLIDE_W, height: 2, strokeColor: "transparent", backgroundColor: "#c59b27", strokeWidth: 0, roundness: null, groupIds: [gid] });
    } else if (T.theme === "synthwave") {
      builder.addRect({ x: ox, y: oy, width: SLIDE_W, height: 3, strokeColor: "transparent", backgroundColor: "#00f0ff", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox, y: oy + 3, width: SLIDE_W, height: 3, strokeColor: "transparent", backgroundColor: "#ff2a85", strokeWidth: 0, roundness: null, groupIds: [gid] });
    } else {
      builder.addRect({
        x: ox,
        y: oy,
        width: SLIDE_W,
        height: 6,
        strokeColor: "transparent",
        backgroundColor: accent,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
      });
    }

    // Subtle Atelier slide-body drafting/rubric rules behind panels
    if (T.theme === "cyanotype") {
      for (let gx = 120; gx < SLIDE_W - 60; gx += 120) {
        builder.addRect({ x: ox + gx, y: oy + 94, width: 1, height: SLIDE_H - 144, strokeColor: "transparent", backgroundColor: T.gridMinor, strokeWidth: 0, roundness: null, groupIds: [gid] });
        builder.addRect({ x: ox + gx, y: oy + 86, width: 1, height: 6, strokeColor: "transparent", backgroundColor: T.ornamentPrimary, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
      for (let gy = 170; gy < SLIDE_H - 60; gy += 100) {
        builder.addRect({ x: ox + 20, y: oy + gy, width: SLIDE_W - 40, height: 1, strokeColor: "transparent", backgroundColor: T.gridMinor, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
    } else if (T.theme === "parchment") {
      builder.addRect({ x: ox + 10, y: oy + 10, width: SLIDE_W - 20, height: SLIDE_H - 20, strokeColor: "#c59b27", backgroundColor: "transparent", strokeWidth: 1, roundness: null, groupIds: [gid] });
    } else if (T.theme === "synthwave") {
      for (let gx = 160; gx < SLIDE_W - 80; gx += 160) {
        builder.addRect({ x: ox + gx, y: oy + 94, width: 1, height: SLIDE_H - 144, strokeColor: "transparent", backgroundColor: T.gridMinor, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
      for (let gy = 180; gy < SLIDE_H - 60; gy += 110) {
        builder.addRect({ x: ox + 20, y: oy + gy, width: SLIDE_W - 40, height: 1, strokeColor: "transparent", backgroundColor: T.gridMajor, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
    }

    // Header band background
    builder.addRect({
      x: ox + 1,
      y: oy + 6,
      width: SLIDE_W - 2,
      height: 86,
      strokeColor: "transparent",
      backgroundColor: T.heroBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });

    // Kicker + Slide Title
    builder.addText({
      x: ox + 44,
      y: oy + 18,
      width: 960,
      height: 18,
      text: kicker,
      fontSize: 12,
      lineHeight: 1.2,
      strokeColor: accent,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });

    builder.addText({
      x: ox + 44,
      y: oy + 40,
      width: 1020,
      height: 36,
      text: slideTitle,
      fontSize: 26,
      lineHeight: 1.2,
      strokeColor: T.heroTitle,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });

    // Slide counter pill top-right (high-contrast on both Dark and Light themes)
    builder.addBoundPill({
      x: ox + SLIDE_W - 122,
      y: oy + 32,
      width: 78,
      height: 30,
      text: `${slideNum} / ${totalSlides}`,
      fontSize: 13,
      strokeColor: accent,
      backgroundColor: T.badgeBg,
      textColor: T.badgeText,
      strokeWidth: 1.2,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });

    // Header divider line
    builder.addRect({
      x: ox + 44,
      y: oy + 92,
      width: SLIDE_W - 88,
      height: 1.5,
      strokeColor: "transparent",
      backgroundColor: T.footerBorder,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });

    // Footer band
    builder.addRect({
      x: ox + 1,
      y: oy + SLIDE_H - 48,
      width: SLIDE_W - 2,
      height: 47,
      strokeColor: "transparent",
      backgroundColor: T.footerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });
    builder.addRect({
      x: ox + 44,
      y: oy + SLIDE_H - 48,
      width: SLIDE_W - 88,
      height: 1,
      strokeColor: "transparent",
      backgroundColor: T.footerBorder,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });

    const shortTitle = stripLeadingVisualGlyph(safeInput.title || "Untitled Document");
    const clippedTitle = shortTitle.length > 72 ? shortTitle.slice(0, 69).trimEnd() + "…" : shortTitle;
    const leftFooter = [clippedTitle, safeInput.citekey ? `@${String(safeInput.citekey).replace(/^@/, "")}` : ""]
      .filter(Boolean)
      .join("  ·  ");
    builder.addText({
      x: ox + 44,
      y: oy + SLIDE_H - 32,
      width: 820,
      height: 18,
      text: leftFooter,
      fontSize: 12,
      lineHeight: 1.2,
      strokeColor: T.footerMuted,
      groupIds: [gid],
    });

    const st = safeInput.stats || {};
    const rightFooterParts = [];
    if (typeof st.verified === "number" && st.verified > 0) rightFooterParts.push(`${st.verified} verified passages`);
    if (safeInput.dateISO) rightFooterParts.push(safeInput.dateISO);
    rightFooterParts.push(`Slide ${slideNum} of ${totalSlides}`);
    const rightFooter = rightFooterParts.join("  ·  ");
    const rfW = Math.min(360, measureLineWidth(rightFooter, 12) + 12);
    builder.addText({
      x: ox + SLIDE_W - 44 - rfW,
      y: oy + SLIDE_H - 32,
      width: rfW,
      height: 18,
      text: rightFooter,
      fontSize: 12,
      lineHeight: 1.2,
      strokeColor: T.footerMuted,
      groupIds: [gid],
    });

    return { frame, gid };
  }

  function renderSlidePanel(builder, bucket, x, y, width, height, { maxTakeaways = 3, maxQuotes = 3 } = {}) {
    const T = builder.theme;
    const gid = builder.ids.id("pnl");
    const hex = validHex(bucket.hex, "#64748B");
    const pal = computeSlotPalette(hex, T.theme);
    const padL = 22;
    const padR = 18;
    const innerW = width - padL - padR;
    const headerH = bucket.subtitle ? 64 : 48;

    const card = builder.addRect({
      x,
      y,
      width,
      height,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 1.8,
      groupIds: [gid],
      customData: { tptSlidePanel: true },
    });

    // Header band & left stripe
    builder.addRect({
      x: x + 7,
      y: y + 2,
      width: width - 9,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: card.id },
    });
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 5,
      height: height - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: card.id },
    });

    // True-color vector circle swatch + panel title
    builder.addEllipse({
      x: x + padL,
      y: y + 16,
      width: 12,
      height: 12,
      strokeColor: pal.border,
      backgroundColor: hex,
      strokeWidth: 1.4,
      groupIds: [gid],
      customData: { tptParentCardId: card.id, tptRole: "swatch-dot" },
    });
    const countText = String(bucket.count || 0);
    const pillW = Math.max(34, measureLineWidth(countText, 12) + 18);
    const titleStr = bucket.title.length > 46 ? bucket.title.slice(0, 43).trimEnd() + "…" : bucket.title;
    builder.addText({
      x: x + padL + 20,
      y: y + 12,
      width: Math.max(80, innerW - pillW - 28),
      height: 22,
      text: titleStr,
      fontSize: 16.5,
      lineHeight: 1.2,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
    });
    builder.addBoundPill({
      x: x + width - padR - pillW,
      y: y + 11,
      width: pillW,
      height: 24,
      text: countText,
      fontSize: 12,
      strokeColor: pal.border,
      backgroundColor: pal.pillBg,
      textColor: pal.pillText,
      strokeWidth: 1,
      groupIds: [gid],
      customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
    });

    if (bucket.subtitle) {
      const subStr = bucket.subtitle.length > 74 ? bucket.subtitle.slice(0, 71).trimEnd() + "…" : bucket.subtitle;
      builder.addText({
        x: x + padL,
        y: y + 38,
        width: innerW,
        height: 18,
        text: subStr,
        fontSize: 12,
        lineHeight: 1.2,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: card.id },
      });
    }

    let curY = y + headerH + 14;
    const bottomLimit = y + height - 14;

    // Takeaways
    const takeaways = (bucket.takeaways || []).slice(0, maxTakeaways);
    if (takeaways.length && curY + 26 < bottomLimit) {
      for (const tw of takeaways) {
        const pageBit = tw.links && tw.links.length ? ` (${tw.links.map((l) => l.label).slice(0, 2).join(", ")})` : "";
        const rawLines = wrapTextToWidth(`${tw.text}${pageBit}`, innerW, 13.5, { prefix: "• ", hangingIndent: "  " });
        const lines = clipLinesToBudget(rawLines, 3);
        const blk = measureTextBlock(lines, 13.5, 1.3);
        if (curY + blk.height > bottomLimit) break;
        builder.addText({
          x: x + padL,
          y: curY,
          width: innerW,
          height: blk.height,
          text: lines.join("\n"),
          fontSize: 13.5,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: tw.links && tw.links[0] ? tw.links[0].url : null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
        curY += blk.height + 8;
      }
      if (bucket.quotes && bucket.quotes.length) curY += 4;
    }

    // Anchored Quotes strictly within remaining height budget
    const quotes = (bucket.quotes || []).slice(0, maxQuotes);
    if (quotes.length && curY + 44 < bottomLimit) {
      for (const q of quotes) {
        const pfx = q.pageLabel ? ` — p. ${String(q.pageLabel).replace(/^p\.?\s*/i, "")}` : "";
        const maxQChars = width >= 640 ? 220 : 155;
        const trimmedQ = q.text.length > maxQChars ? q.text.slice(0, maxQChars - 1).trimEnd() + "…" : q.text;
        const qLines = clipLinesToBudget(wrapTextToWidth(`“${trimmedQ}”${pfx}`, innerW - 22, 12.5), 4);
        const qBlk = measureTextBlock(qLines, 12.5, 1.3);
        const boxH = qBlk.height + 16;
        if (curY + boxH > bottomLimit) break;

        const qRect = builder.addRect({
          x: x + padL,
          y: curY,
          width: innerW,
          height: boxH,
          strokeColor: pal.quoteBorder,
          backgroundColor: pal.quoteBg,
          strokeWidth: 1,
          link: q.linkUrl || null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptSubCard: "quote" },
        });
        builder.addText({
          x: qRect.x + 11,
          y: qRect.y + 8,
          width: innerW - 22,
          height: qBlk.height,
          text: qLines.join("\n"),
          fontSize: 12.5,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: q.linkUrl || null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptQuoteRectId: qRect.id },
        });
        curY += boxH + 10;
      }
    }

    if (!takeaways.length && !quotes.length) {
      builder.addText({
        x: x + padL,
        y: curY + 8,
        width: innerW,
        height: 22,
        text: "No passages classified into this category for this source.",
        fontSize: 13,
        lineHeight: 1.3,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: card.id },
      });
    }
  }

  function renderSlideContent(builder, slideIndex, model, safeInput, groups, slotMap, ox = 0, oy = 0) {
    const T = builder.theme;
    const totalSlides = 5;
    const contentX = ox + 44;
    const contentY = oy + 112;
    const contentW = SLIDE_W - 88; // 1192

    if (slideIndex === 0) {
      // Slide 1: Title & Thesis
      const { gid } = renderSlideShell(builder, {
        slideNum: 1,
        totalSlides,
        kicker: "SEMINAR / COMMITTEE BRIEFING",
        slideTitle: "Title & Core Thesis",
        accentHex: T.heroAccent,
        safeInput,
        ox,
        oy,
      });

      const titleStr = stripLeadingVisualGlyph(safeInput.title || "Untitled Document");
      const titleLines = clipLinesToBudget(wrapTextToWidth(titleStr, contentW - 20, 30), 3);
      const titleBlk = measureTextBlock(titleLines, 30, 1.22);
      builder.addText({
        x: contentX,
        y: contentY + 4,
        width: contentW,
        height: titleBlk.height,
        text: titleLines.join("\n"),
        fontSize: 30,
        lineHeight: 1.22,
        strokeColor: T.heroTitle,
        groupIds: [gid],
        customData: { tptFontWeight: "bold" },
      });

      let curY = contentY + 4 + titleBlk.height + 10;
      const subStr = [safeInput.citation || safeInput.subtitle || "", safeInput.citekey ? `@${String(safeInput.citekey).replace(/^@/, "")}` : ""]
        .filter(Boolean)
        .join("  ·  ");
      if (subStr) {
        const subLines = clipLinesToBudget(wrapTextToWidth(subStr, contentW, 14.5), 2);
        const subBlk = measureTextBlock(subLines, 14.5, 1.3);
        builder.addText({
          x: contentX,
          y: curY,
          width: contentW,
          height: subBlk.height,
          text: subLines.join("\n"),
          fontSize: 14.5,
          lineHeight: 1.3,
          strokeColor: T.heroSubtitle,
          groupIds: [gid],
        });
        curY += subBlk.height + 18;
      } else {
        curY += 12;
      }

      // Prominent Core Thesis Card
      const thesisCardH = Math.min(200, Math.max(132, 480 - curY + oy));
      const thesisCard = builder.addRect({
        x: contentX,
        y: curY,
        width: contentW,
        height: thesisCardH,
        strokeColor: T.heroAccent,
        backgroundColor: T.thesisBg,
        strokeWidth: 2,
        groupIds: [gid],
      });
      builder.addRect({
        x: contentX + 2,
        y: curY + 2,
        width: 6,
        height: thesisCardH - 4,
        strokeColor: "transparent",
        backgroundColor: T.heroAccent,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: thesisCard.id },
      });
      builder.addText({
        x: contentX + 26,
        y: curY + 18,
        width: 240,
        height: 18,
        text: "CORE THESIS",
        fontSize: 12,
        lineHeight: 1.2,
        strokeColor: T.heroAccent,
        groupIds: [gid],
        customData: { tptParentCardId: thesisCard.id, tptFontWeight: "bold" },
      });
      const maxThesisLines = Math.max(2, Math.floor((thesisCardH - 56) / (18 * 1.34)));
      const thesisLines = clipLinesToBudget(wrapTextToWidth(model.thesisText, contentW - 52, 18), maxThesisLines);
      const thesisBlk = measureTextBlock(thesisLines, 18, 1.34);
      builder.addText({
        x: contentX + 26,
        y: curY + 42,
        width: contentW - 52,
        height: thesisBlk.height,
        text: thesisLines.join("\n"),
        fontSize: 18,
        lineHeight: 1.34,
        strokeColor: T.thesisText,
        groupIds: [gid],
        customData: { tptParentCardId: thesisCard.id },
      });

      // Bottom Taxonomy Coverage & Metrics Strip
      const stripY = Math.max(curY + thesisCardH + 22, oy + 506);
      const stripH = oy + 654 - stripY;
      if (stripH >= 74) {
        builder.addRect({
          x: contentX,
          y: stripY,
          width: contentW,
          height: stripH,
          strokeColor: T.footerBorder,
          backgroundColor: T.footerBg,
          strokeWidth: 1.4,
          groupIds: [gid],
        });
        const st = safeInput.stats || {};
        const totalPassages = typeof st.verified === "number" ? st.verified : groups.reduce((s, g) => s + (g.quotes?.length || 0), 0);
        const metricStr = [
          `${totalPassages} Verified Passages`,
          st.pagesScanned ? `${st.pagesScanned} Pages Scanned` : "",
          `${groups.length} Active Slots`,
          model.flatObjectives.length ? `${model.flatObjectives.length} Grounded Lenses` : "",
          safeInput.readingTier && safeInput.readingTier.shortLabel ? safeInput.readingTier.shortLabel : "",
        ]
          .filter(Boolean)
          .join("   ·   ");
        builder.addText({
          x: contentX + 20,
          y: stripY + 14,
          width: contentW - 40,
          height: 20,
          text: metricStr,
          fontSize: 13.5,
          lineHeight: 1.2,
          strokeColor: T.heroTitle,
          groupIds: [gid],
          customData: { tptFontWeight: "bold" },
        });

        // True-color vector dot pills for populated slots
        let px = contentX + 20;
        let py = stripY + 44;
        const maxRight = contentX + contentW - 20;
        for (const g of groups.slice(0, 9)) {
          const hex = validHex(g.slot?.hex, "#64748B");
          const pal = computeSlotPalette(hex, T.theme);
          const lbl = `${stripLeadingVisualGlyph(g.slot?.name || "Slot " + g.slot?.num)} (${(g.quotes || []).length})`;
          const itemW = Math.min(240, Math.ceil(measureLineWidth(lbl, 12) + 34));
          if (px + itemW > maxRight) {
            px = contentX + 20;
            py += 30;
            if (py + 24 > stripY + stripH - 8) break;
          }
          builder.addRect({
            x: px,
            y: py,
            width: itemW,
            height: 24,
            strokeColor: pal.border,
            backgroundColor: pal.pillBg,
            strokeWidth: 1,
            groupIds: [gid],
          });
          builder.addEllipse({
            x: px + 8,
            y: py + 7,
            width: 10,
            height: 10,
            strokeColor: pal.border,
            backgroundColor: hex,
            strokeWidth: 1.1,
            groupIds: [gid],
            customData: { tptRole: "swatch-dot" },
          });
          builder.addText({
            x: px + 24,
            y: py + 5,
            width: itemW - 30,
            height: 16,
            text: lbl,
            fontSize: 12,
            lineHeight: 1.2,
            strokeColor: pal.pillText,
            groupIds: [gid],
          });
          px += itemW + 10;
        }
      }
      return;
    }

    if (slideIndex === 1) {
      // Slide 2: Framework & Methods (+ Conceptual Flow Mini-Strip)
      const { gid } = renderSlideShell(builder, {
        slideNum: 2,
        totalSlides,
        kicker: "SLIDE 2 · CONCEPTUAL ARCHITECTURE",
        slideTitle: "Framework & Methods",
        accentHex: model.framework.hex || "#9933FF",
        safeInput,
        ox,
        oy,
      });

      const hasDiag = Boolean(model.diagram);
      const colW = Math.floor((contentW - 28) / 2);
      const panelH = hasDiag ? 364 : 536;
      renderSlidePanel(builder, model.framework, contentX, contentY, colW, panelH, { maxTakeaways: hasDiag ? 2 : 3, maxQuotes: hasDiag ? 2 : 3 });
      renderSlidePanel(builder, model.methods, contentX + colW + 28, contentY, colW, panelH, { maxTakeaways: hasDiag ? 2 : 3, maxQuotes: hasDiag ? 2 : 3 });

      if (hasDiag) {
        const diagY = contentY + panelH + 18;
        const diagH = 154;
        const dFrame = builder.addRect({
          x: contentX,
          y: diagY,
          width: contentW,
          height: diagH,
          strokeColor: T.diagramBorder,
          backgroundColor: T.diagramBg,
          strokeWidth: 1.5,
          groupIds: [gid],
        });
        builder.addText({
          x: contentX + 20,
          y: diagY + 12,
          width: contentW - 40,
          height: 20,
          text: `CONCEPTUAL FLOW: ${stripLeadingVisualGlyph(model.diagram.title || "Synthesis")}`,
          fontSize: 12.5,
          lineHeight: 1.2,
          strokeColor: T.diagramTitle,
          groupIds: [gid],
          customData: { tptParentCardId: dFrame.id, tptFontWeight: "bold" },
        });

        const nodes = model.diagram.nodes.slice(0, 5);
        const nGap = 36;
        const availW = contentW - 40;
        const nodeW = Math.min(210, Math.floor((availW - (nodes.length - 1) * nGap) / nodes.length));
        const totalRowW = nodes.length * nodeW + (nodes.length - 1) * nGap;
        let nx = contentX + Math.floor((contentW - totalRowW) / 2);
        const ny = diagY + 46;
        const nodeH = 88;
        const rects = [];

        for (const n of nodes) {
          const sObj = typeof n.slot === "object" && n.slot ? n.slot : slotMap.get(String(n.slot || "")) || null;
          const nHex = validHex(sObj && sObj.hex, T.heroAccent);
          const nPal = computeSlotPalette(nHex, T.theme);
          const nRect = builder.addRect({
            x: nx,
            y: ny,
            width: nodeW,
            height: nodeH,
            strokeColor: nPal.border,
            backgroundColor: nPal.headerBg,
            strokeWidth: 1.6,
            groupIds: [gid],
            customData: { tptParentCardId: dFrame.id },
          });
          builder.addEllipse({
            x: nx + 10,
            y: ny + 12,
            width: 10,
            height: 10,
            strokeColor: nPal.border,
            backgroundColor: nHex,
            strokeWidth: 1.1,
            groupIds: [gid],
            customData: { tptParentCardId: dFrame.id, tptRole: "swatch-dot" },
          });
          const lblLines = clipLinesToBudget(wrapTextToWidth(stripLeadingVisualGlyph(n.label || ""), nodeW - 34, 13), 2);
          builder.addText({
            x: nx + 26,
            y: ny + 10,
            width: nodeW - 34,
            height: 36,
            text: lblLines.join("\n"),
            fontSize: 13,
            lineHeight: 1.22,
            strokeColor: nPal.headerText,
            groupIds: [gid],
            customData: { tptParentCardId: dFrame.id, tptFontWeight: "bold" },
          });
          if (n.sublabel) {
            const subL = clipLinesToBudget(wrapTextToWidth(String(n.sublabel).trim(), nodeW - 20, 11), 2);
            builder.addText({
              x: nx + 10,
              y: ny + 48,
              width: nodeW - 20,
              height: 30,
              text: subL.join("\n"),
              fontSize: 11,
              lineHeight: 1.24,
              strokeColor: nPal.mutedText,
              groupIds: [gid],
              customData: { tptParentCardId: dFrame.id },
            });
          }
          rects.push({ rect: nRect, border: nPal.border });
          nx += nodeW + nGap;
        }
        for (let i = 0; i < rects.length - 1; i++) {
          const a = rects[i].rect;
          const b = rects[i + 1].rect;
          builder.addArrow({
            startX: a.x + a.width + 4,
            startY: a.y + Math.floor(a.height / 2),
            endX: b.x - 4,
            endY: b.y + Math.floor(b.height / 2),
            strokeColor: rects[i].border || T.arrowNeutral,
            strokeWidth: 2,
            startRect: a,
            endRect: b,
            groupIds: [gid],
          });
        }
      }
      return;
    }

    if (slideIndex === 2) {
      // Slide 3: Key Findings
      renderSlideShell(builder, {
        slideNum: 3,
        totalSlides,
        kicker: "SLIDE 3 · EMPIRICAL EVIDENCE & CLAIMS",
        slideTitle: "Key Findings",
        accentHex: model.findings.hex || "#5FB236",
        safeInput,
        ox,
        oy,
      });

      const hasClaims = model.claims.count > 0 && model.claims.title !== model.findings.title;
      if (hasClaims) {
        const leftW = 708;
        const rightW = contentW - leftW - 28;
        renderSlidePanel(builder, model.findings, contentX, contentY, leftW, 536, { maxTakeaways: 3, maxQuotes: 4 });
        renderSlidePanel(builder, model.claims, contentX + leftW + 28, contentY, rightW, 536, { maxTakeaways: 3, maxQuotes: 3 });
      } else {
        renderSlidePanel(builder, model.findings, contentX, contentY, contentW, 536, { maxTakeaways: 4, maxQuotes: 5 });
      }
      return;
    }

    if (slideIndex === 3) {
      // Slide 4: Gaps & Implications
      renderSlideShell(builder, {
        slideNum: 4,
        totalSlides,
        kicker: "SLIDE 4 · CRITICAL EVALUATION",
        slideTitle: "Gaps & Implications",
        accentHex: model.gaps.hex || "#E56EEE",
        safeInput,
        ox,
        oy,
      });
      const colW = Math.floor((contentW - 28) / 2);
      renderSlidePanel(builder, model.gaps, contentX, contentY, colW, 536, { maxTakeaways: 3, maxQuotes: 3 });
      renderSlidePanel(builder, model.tensions, contentX + colW + 28, contentY, colW, 536, { maxTakeaways: 3, maxQuotes: 3 });
      return;
    }

    // Slide 5: Why It Matters
    const firstObjColor = model.flatObjectives[0]?.color || T.objective.border;
    const { gid } = renderSlideShell(builder, {
      slideNum: 5,
      totalSlides,
      kicker: "SLIDE 5 · RESEARCH SIGNIFICANCE & SYNTHESIS",
      slideTitle: "Why It Matters",
      accentHex: firstObjColor,
      safeInput,
      ox,
      oy,
    });

    const footerStripH = 74;
    const gridAvailH = 536 - footerStripH - 16; // 446

    if (model.flatObjectives.length) {
      const items = model.flatObjectives.slice(0, 6);
      const cols = items.length === 1 ? 1 : 2;
      const rowsCount = Math.ceil(items.length / cols);
      const gapX = 24;
      const gapY = 18;
      const cardW = cols === 1 ? contentW : Math.floor((contentW - gapX) / 2);
      const cardH = Math.floor((gridAvailH - (rowsCount - 1) * gapY) / rowsCount);

      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = contentX + col * (cardW + gapX);
        const cy = contentY + row * (cardH + gapY);
        const pal = computeSlotPalette(it.color, T.theme);
        const firstLink = it.links && it.links[0] ? it.links[0].url : null;
        const pageStr = it.links && it.links.length ? ` (${it.links.map((l) => l.label).slice(0, 3).join(", ")})` : "";

        const card = builder.addRect({
          x: cx,
          y: cy,
          width: cardW,
          height: cardH,
          strokeColor: pal.border,
          backgroundColor: pal.cardBg,
          strokeWidth: 1.6,
          link: firstLink,
          groupIds: [gid],
        });
        builder.addRect({
          x: cx + 2,
          y: cy + 2,
          width: 5,
          height: cardH - 4,
          strokeColor: "transparent",
          backgroundColor: pal.border,
          strokeWidth: 0,
          roundness: null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
        builder.addEllipse({
          x: cx + 18,
          y: cy + 16,
          width: 10,
          height: 10,
          strokeColor: pal.border,
          backgroundColor: it.color,
          strokeWidth: 1.1,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptRole: "swatch-dot" },
        });
        const hdr = `${it.lens}  ·  ${it.projectTitle}`;
        const hdrClipped = hdr.length > 56 ? hdr.slice(0, 53).trimEnd() + "…" : hdr;
        builder.addText({
          x: cx + 35,
          y: cy + 12,
          width: cardW - 50,
          height: 20,
          text: hdrClipped,
          fontSize: 13.5,
          lineHeight: 1.2,
          strokeColor: pal.headerText,
          link: firstLink,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
        });

        const maxBodyLines = Math.max(2, Math.floor((cardH - 48) / (13 * 1.3)));
        const bodyLines = clipLinesToBudget(wrapTextToWidth(`${it.text}${pageStr}`, cardW - 36, 13), maxBodyLines);
        const bodyBlk = measureTextBlock(bodyLines, 13, 1.3);
        builder.addText({
          x: cx + 18,
          y: cy + 38,
          width: cardW - 36,
          height: bodyBlk.height,
          text: bodyLines.join("\n"),
          fontSize: 13,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: firstLink,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
      }
    } else {
      // Fallback: Cross-Slot Synthesis cards across top active groups
      const showGroups = groups.slice(0, 6);
      const cols = showGroups.length <= 1 ? 1 : 2;
      const rowsCount = Math.max(1, Math.ceil(showGroups.length / cols));
      const gapX = 24;
      const gapY = 18;
      const cardW = cols === 1 ? contentW : Math.floor((contentW - gapX) / 2);
      const cardH = Math.floor((gridAvailH - (rowsCount - 1) * gapY) / rowsCount);

      for (let idx = 0; idx < showGroups.length; idx++) {
        const g = showGroups[idx];
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = contentX + col * (cardW + gapX);
        const cy = contentY + row * (cardH + gapY);
        const hex = validHex(g.slot?.hex, "#64748B");
        const pal = computeSlotPalette(hex, T.theme);
        const topText =
          (g.takeaways && g.takeaways[0] && (typeof g.takeaways[0] === "string" ? g.takeaways[0] : g.takeaways[0].text)) ||
          (g.quotes && g.quotes[0] && `“${g.quotes[0].text}”`) ||
          "Verified passages captured.";
        const topLink = (g.quotes && g.quotes[0] && g.quotes[0].linkUrl) || null;

        const card = builder.addRect({
          x: cx,
          y: cy,
          width: cardW,
          height: cardH,
          strokeColor: pal.border,
          backgroundColor: pal.cardBg,
          strokeWidth: 1.5,
          link: topLink,
          groupIds: [gid],
        });
        builder.addEllipse({
          x: cx + 16,
          y: cy + 16,
          width: 10,
          height: 10,
          strokeColor: pal.border,
          backgroundColor: hex,
          strokeWidth: 1.1,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptRole: "swatch-dot" },
        });
        builder.addText({
          x: cx + 34,
          y: cy + 12,
          width: cardW - 50,
          height: 20,
          text: `${stripLeadingVisualGlyph(g.slot?.name || "Slot")} (${(g.quotes || []).length})`,
          fontSize: 13.5,
          lineHeight: 1.2,
          strokeColor: pal.headerText,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
        });
        const maxBodyLines = Math.max(2, Math.floor((cardH - 46) / (12.5 * 1.3)));
        const lines = clipLinesToBudget(wrapTextToWidth(topText, cardW - 34, 12.5), maxBodyLines);
        const blk = measureTextBlock(lines, 12.5, 1.3);
        builder.addText({
          x: cx + 16,
          y: cy + 38,
          width: cardW - 34,
          height: blk.height,
          text: lines.join("\n"),
          fontSize: 12.5,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: topLink,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
      }
    }

    // Bottom Source & Provenance Strip
    const srcY = contentY + gridAvailH + 16;
    const srcLink = buildZoteroSelectLink(safeInput) || normalizeExcalidrawLink(safeInput.sourceNotePath) || normalizeExcalidrawLink(safeInput.pdfPath);
    builder.addRect({
      x: contentX,
      y: srcY,
      width: contentW,
      height: footerStripH,
      strokeColor: T.footerBorder,
      backgroundColor: T.footerBg,
      strokeWidth: 1.4,
      link: srcLink,
      groupIds: [gid],
    });
    const citeLine = safeInput.citation || safeInput.subtitle || safeInput.title || "Source Document";
    const clippedCite = citeLine.length > 120 ? citeLine.slice(0, 117).trimEnd() + "…" : citeLine;
    builder.addText({
      x: contentX + 20,
      y: srcY + 14,
      width: contentW - 40,
      height: 20,
      text: `Source: ${clippedCite}`,
      fontSize: 13,
      lineHeight: 1.25,
      strokeColor: T.footerText,
      link: srcLink,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });
    const provLine = [
      safeInput.modelLabel ? `Model: ${safeInput.modelLabel}` : "Taxonomy PDF Triage",
      safeInput.dateISO ? `Generated: ${safeInput.dateISO}` : "",
      "Verify verbatim quotations and print page numbers before citing.",
    ]
      .filter(Boolean)
      .join("  ·  ");
    builder.addText({
      x: contentX + 20,
      y: srcY + 40,
      width: contentW - 40,
      height: 18,
      text: provLine,
      fontSize: 12,
      lineHeight: 1.25,
      strokeColor: T.footerMuted,
      link: srcLink,
      groupIds: [gid],
    });
  }

  function layoutSlides(builder, input, groups, slotMap) {
    const model = buildSlideDeckModel(input, groups);
    const gap = 36;
    for (let i = 0; i < 5; i++) {
      renderSlideContent(builder, i, model, input, groups, slotMap, 0, i * (SLIDE_H + gap));
    }
    return { width: SLIDE_W, height: 5 * SLIDE_H + 4 * gap };
  }

  function formatSlideDotMd(hex) {
    const c = validHex(hex, "#64748B");
    const isWhite = c.toUpperCase() === "#FFFFFF";
    return isWhite
      ? `<span class="tnt-dot-glyph" style="color: ${c};">●</span>`
      : `<span style="color: ${c};">●</span>`;
  }

  function renderSlideDeckMarpMD(input, opts = {}) {
    const safeInput = input && typeof input === "object" ? input : {};
    const themeName = normalizeThemeName(opts.theme);
    const themeObj = getCanvasTheme(themeName);
    const groups = (Array.isArray(safeInput.groups) ? safeInput.groups : []).filter(
      (g) => g && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    const model = buildSlideDeckModel(safeInput, groups);
    const title = stripLeadingVisualGlyph(safeInput.title || "Untitled Document");
    const citekey = safeInput.citekey ? `@${String(safeInput.citekey).replace(/^@/, "")}` : "";
    const dateISO = safeInput.dateISO || new Date().toISOString().slice(0, 10);

    const fmtBucketBullets = (bucket, maxTw = 3, maxQ = 3) => {
      const out = [`### ${formatSlideDotMd(bucket.hex)} ${bucket.title}${bucket.subtitle ? ` — *${bucket.subtitle}*` : ""}`];
      const tws = (bucket.takeaways || []).slice(0, maxTw);
      for (const tw of tws) {
        const pg = tw.links && tw.links.length ? ` (${tw.links.map((l) => l.label).slice(0, 2).join(", ")})` : "";
        out.push(`- ${tw.text}${pg}`);
      }
      const qs = (bucket.quotes || []).slice(0, maxQ);
      for (const q of qs) {
        const pg = q.pageLabel ? ` — p. ${String(q.pageLabel).replace(/^p\.?\s*/i, "")}` : "";
        out.push(`> “${q.text}”${pg}`);
      }
      if (!tws.length && !qs.length) out.push("- *No passages captured for this category.*");
      return out.join("\n");
    };

    const slotPills = groups
      .map((g) => `${formatSlideDotMd(g.slot?.hex)} **${stripLeadingVisualGlyph(g.slot?.name || "Slot")}** (${(g.quotes || []).length})`)
      .join(" · ");

    const slide1 = [
      `# ${title}`,
      safeInput.citation || safeInput.subtitle ? `*${safeInput.citation || safeInput.subtitle}*` : "",
      citekey ? `**Citekey:** \`${citekey}\` · **Generated:** ${dateISO}` : `**Generated:** ${dateISO}`,
      "",
      "## Core Thesis",
      `> ${model.thesisText}`,
      "",
      slotPills ? `**Evidence Map:** ${slotPills}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const diagLines = model.diagram
      ? [
          "",
          `### Conceptual Flow — ${stripLeadingVisualGlyph(model.diagram.title || "Synthesis")}`,
          model.diagram.nodes
            .slice(0, 5)
            .map((n) => `**${stripLeadingVisualGlyph(n.label || "")}**`)
            .join(" → "),
        ].join("\n")
      : "";

    const slide2 = [
      "## Framework & Methods",
      "",
      fmtBucketBullets(model.framework, 2, 2),
      "",
      fmtBucketBullets(model.methods, 2, 2),
      diagLines,
    ]
      .filter(Boolean)
      .join("\n");

    const slide3 = [
      "## Key Findings",
      "",
      fmtBucketBullets(model.findings, 3, 3),
      model.claims.count > 0 && model.claims.title !== model.findings.title ? `\n${fmtBucketBullets(model.claims, 2, 2)}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const slide4 = [
      "## Gaps & Implications",
      "",
      fmtBucketBullets(model.gaps, 3, 2),
      "",
      fmtBucketBullets(model.tensions, 3, 2),
    ].join("\n");

    const objLines = model.flatObjectives.length
      ? model.flatObjectives.slice(0, 6).map((it) => {
          const pg = it.links && it.links.length ? ` (${it.links.map((l) => l.label).slice(0, 3).join(", ")})` : "";
          return `- ${formatSlideDotMd(it.color)} **${it.lens}** (*${it.projectTitle}*): ${it.text}${pg}`;
        })
      : groups.slice(0, 6).map((g) => {
          const lead =
            (g.takeaways && g.takeaways[0] && (typeof g.takeaways[0] === "string" ? g.takeaways[0] : g.takeaways[0].text)) ||
            (g.quotes && g.quotes[0] && `“${g.quotes[0].text}”`) ||
            "Verified passages captured.";
          return `- ${formatSlideDotMd(g.slot?.hex)} **${stripLeadingVisualGlyph(g.slot?.name || "Slot")}**: ${lead}`;
        });

    const slide5 = [
      "## Why It Matters",
      "",
      ...objLines,
      "",
      "---",
      `<sub>${safeInput.citation || title}${safeInput.modelLabel ? ` · ${safeInput.modelLabel}` : ""} · Verify print page numbers before citing.</sub>`,
    ].join("\n");

    const frontmatter = [
      "---",
      "marp: true",
      "paginate: true",
      "size: 16:9",
      "theme: default",
      themeObj.excalidrawTheme === "dark" ? "class: invert" : "",
      `tpt_theme: ${yamlQuote(themeName)}`,
      `title: ${yamlQuote(title)}`,
      citekey ? `citekey: ${yamlQuote(citekey.replace(/^@/, ""))}` : "",
      `generated: ${yamlQuote(dateISO)}`,
      "tpt_slide_deck: true",
      "---",
    ]
      .filter(Boolean)
      .join("\n");

    const markdown = `${frontmatter}\n\n${slide1}\n\n---\n\n${slide2}\n\n---\n\n${slide3}\n\n---\n\n${slide4}\n\n---\n\n${slide5}\n`;
    return {
      markdown,
      slideCount: 5,
      meta: { layout: "slides", theme: themeName, groupCount: groups.length, slideCount: 5 },
    };
  }

  // ── Full Excalidraw .excalidraw.md Assembler ──────────────────────────────

  function yamlQuote(v) {
    return `"${String(v == null ? "" : v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")}"`;
  }

  function prependAtelierBackdrop(builder, bounds, layout) {
    const T = builder.theme;
    if (!T || !T.isAtelier || layout === "slides") return;
    const W = Math.ceil(Number(bounds?.width) || 1200);
    const H = Math.ceil(Number(bounds?.height) || 900);
    const m = 28; // Outer margin frame [-28 .. W+28] x [-28 .. H+28], inside 56px SVG/PDF padding
    const splitIdx = builder.elements.length;
    const gid = builder.ids.id("atl");
    const cd = { tptRole: "atelier-ornament", tptAtelierTheme: T.theme };

    const addLineRect = (x, y, w, h, color) =>
      builder.addRect({
        x,
        y,
        width: w,
        height: h,
        strokeColor: "transparent",
        backgroundColor: color,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });

    if (T.theme === "cyanotype") {
      // Architectural blueprint drafting grid (80px minor, 240px major)
      for (let gx = 0; gx <= W; gx += 80) {
        addLineRect(gx, -m + 8, 1, H + (m - 8) * 2, gx % 240 === 0 ? T.gridMajor : T.gridMinor);
      }
      for (let gy = 0; gy <= H; gy += 80) {
        addLineRect(-m + 8, gy, W + (m - 8) * 2, 1, gy % 240 === 0 ? T.gridMajor : T.gridMinor);
      }
      // Double architectural drafting border
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: T.ornamentPrimary,
        backgroundColor: "transparent",
        strokeWidth: 2,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      builder.addRect({
        x: -m + 8,
        y: -m + 8,
        width: W + (m - 8) * 2,
        height: H + (m - 8) * 2,
        strokeColor: T.ornamentSecondary,
        backgroundColor: "transparent",
        strokeWidth: 1,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Precision architectural ruler tick marks along top, bottom, left, right margins
      for (let tx = 0; tx <= W; tx += 80) {
        const major = tx % 240 === 0;
        const tickLen = major ? 12 : 7;
        const tickW = major ? 2 : 1;
        addLineRect(tx, -m, tickW, tickLen, T.ornamentPrimary);
        addLineRect(tx, H + m - tickLen, tickW, tickLen, T.ornamentPrimary);
      }
      for (let ty = 0; ty <= H; ty += 80) {
        const major = ty % 240 === 0;
        const tickLen = major ? 12 : 7;
        const tickH = major ? 2 : 1;
        addLineRect(-m, ty, tickLen, tickH, T.ornamentPrimary);
        addLineRect(W + m - tickLen, ty, tickLen, tickH, T.ornamentPrimary);
      }
      // 4 Corner registration targets
      for (const [cx, cy] of [
        [-m, -m],
        [W + m, -m],
        [-m, H + m],
        [W + m, H + m],
      ]) {
        builder.addEllipse({
          x: cx - 7,
          y: cy - 7,
          width: 14,
          height: 14,
          strokeColor: T.ornamentPrimary,
          backgroundColor: T.canvasBg,
          strokeWidth: 1.5,
          groupIds: [gid],
          customData: cd,
        });
        addLineRect(cx - 10, cy, 20, 1, T.ornamentPrimary);
        addLineRect(cx, cy - 10, 1, 20, T.ornamentPrimary);
      }
    } else if (T.theme === "parchment") {
      // Rubricated vermilion & burnished gold double folio frame
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: T.ornamentPrimary,
        backgroundColor: "transparent",
        strokeWidth: 2.2,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      builder.addRect({
        x: -m + 8,
        y: -m + 8,
        width: W + (m - 8) * 2,
        height: H + (m - 8) * 2,
        strokeColor: T.ornamentSecondary,
        backgroundColor: "transparent",
        strokeWidth: 1.4,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Illuminated gold-leaf & vermilion corner rosette medallions
      for (const [cx, cy] of [
        [-m + 4, -m + 4],
        [W + m - 4, -m + 4],
        [-m + 4, H + m - 4],
        [W + m - 4, H + m - 4],
      ]) {
        builder.addEllipse({
          x: cx - 8,
          y: cy - 8,
          width: 16,
          height: 16,
          strokeColor: "#8c620a",
          backgroundColor: "#f2cd5c",
          strokeWidth: 1.5,
          groupIds: [gid],
          customData: cd,
        });
        builder.addEllipse({
          x: cx - 3,
          y: cy - 3,
          width: 6,
          height: 6,
          strokeColor: "#8c620a",
          backgroundColor: "#9e2a2b",
          strokeWidth: 0.8,
          groupIds: [gid],
          customData: cd,
        });
      }
    } else if (T.theme === "bauhaus") {
      // Swiss modernist structural grid lines behind cards
      for (let gx = 160; gx < W; gx += 160) {
        addLineRect(gx, -m, 1, H + m * 2, T.gridMinor);
      }
      for (let gy = 160; gy < H; gy += 160) {
        addLineRect(-m, gy, W + m * 2, 1, T.gridMinor);
      }
      // Stark 3px jet-black outer exhibition frame
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: "#111111",
        backgroundColor: "transparent",
        strokeWidth: 3,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Asymmetric primary geometric blocks in outer margin header & footer
      addLineRect(-m + 2, -m + 2, 96, 11, "#d92b2b");
      addLineRect(-m + 98, -m + 2, 68, 11, "#f2b705");
      addLineRect(-m + 166, -m + 2, 52, 11, "#1b4db8");
      builder.addEllipse({
        x: W + m - 22,
        y: -m + 5,
        width: 14,
        height: 14,
        strokeColor: "#111111",
        backgroundColor: "#d92b2b",
        strokeWidth: 1.8,
        groupIds: [gid],
        customData: cd,
      });
      addLineRect(W + m - 180, H + m - 13, 178, 11, "#1b4db8");
      addLineRect(W + m - 244, H + m - 13, 64, 11, "#f2b705");
    } else if (T.theme === "synthwave") {
      // Nocturnal horizon perspective grid behind cards
      for (let gx = 0; gx <= W; gx += 100) {
        addLineRect(gx, -m + 8, 1, H + (m - 8) * 2, gx % 300 === 0 ? T.gridMajor : T.gridMinor);
      }
      for (let gy = 0; gy <= H; gy += 100) {
        addLineRect(-m + 8, gy, W + (m - 8) * 2, 1, gy % 300 === 0 ? T.gridMajor : T.gridMinor);
      }
      // Dual neon-magenta + electric-cyan perimeter hairlines
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: T.ornamentSecondary,
        backgroundColor: "transparent",
        strokeWidth: 2,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      builder.addRect({
        x: -m + 8,
        y: -m + 8,
        width: W + (m - 8) * 2,
        height: H + (m - 8) * 2,
        strokeColor: T.ornamentPrimary,
        backgroundColor: "transparent",
        strokeWidth: 1.4,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Electric-cyan corner laser brackets
      const bLen = 36;
      addLineRect(-m - 2, -m - 2, bLen, 4, T.ornamentPrimary);
      addLineRect(-m - 2, -m - 2, 4, bLen, T.ornamentPrimary);
      addLineRect(W + m - bLen + 2, -m - 2, bLen, 4, T.ornamentPrimary);
      addLineRect(W + m - 2, -m - 2, 4, bLen, T.ornamentPrimary);
      addLineRect(-m - 2, H + m - 2, bLen, 4, T.ornamentSecondary);
      addLineRect(-m - 2, H + m - bLen + 2, 4, bLen, T.ornamentSecondary);
      addLineRect(W + m - bLen + 2, H + m - 2, bLen, 4, T.ornamentSecondary);
      addLineRect(W + m - 2, H + m - bLen + 2, 4, bLen, T.ornamentSecondary);
    }

    const backdropEls = builder.elements.splice(splitIdx);
    if (backdropEls.length) {
      builder.elements.unshift(...backdropEls);
    }
  }

  function buildCanvasLayout(input, opts = {}) {
    const safeInput = input && typeof input === "object" ? input : {};
    const layoutRaw = String(opts.layout || "bento").toLowerCase();
    const layout = layoutRaw === "radial" || layoutRaw === "flow" || layoutRaw === "slides" ? layoutRaw : "bento";
    const themeName = normalizeThemeName(opts.theme);
    const maxQuotesPerCard = opts.maxQuotesPerCard === Infinity ? Infinity : Math.max(1, Number(opts.maxQuotesPerCard) || 12);

    const groups = (Array.isArray(safeInput.groups) ? safeInput.groups : []).filter(
      (g) => g && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    const slotMap = new Map();
    for (const g of groups) {
      if (g.slot && g.slot.num != null) slotMap.set(String(g.slot.num), g.slot);
    }

    const seedBase =
      opts.seedBase != null
        ? Number(opts.seedBase)
        : parseInt(computeContentHash(`${safeInput.title || ""}|${layout}|${themeName}`).slice(0, 8), 16);

    const builder = createCanvasBuilder(themeName, seedBase);
    const layoutOpts = {
      maxQuotesPerCard,
      includeTaxonomyKey: opts.includeTaxonomyKey != null ? Boolean(opts.includeTaxonomyKey) : Boolean(safeInput.includeTaxonomyKey),
      includeObjectiveBrief: opts.includeObjectiveBrief != null ? Boolean(opts.includeObjectiveBrief) : Boolean(safeInput.includeObjectiveBrief),
    };

    let bounds;
    if (layout === "radial") {
      bounds = layoutRadial(builder, safeInput, groups, slotMap, layoutOpts);
    } else if (layout === "flow") {
      bounds = layoutFlow(builder, safeInput, groups, slotMap, layoutOpts);
    } else if (layout === "slides") {
      bounds = layoutSlides(builder, safeInput, groups, slotMap, layoutOpts);
    } else {
      bounds = layoutBento(builder, safeInput, groups, slotMap, layoutOpts);
    }

    if (builder.theme.isAtelier && layout !== "slides") {
      prependAtelierBackdrop(builder, bounds, layout);
    }

    return { builder, bounds, layout, themeName, groups, safeInput };
  }

  function renderVisualBookFile(input, opts = {}) {
    const { builder, bounds, layout, themeName, groups, safeInput } = buildCanvasLayout(input, opts);

    const appState = {
      theme: builder.theme.excalidrawTheme || (builder.theme.theme === "light" ? "light" : "dark"),
      viewBackgroundColor: builder.theme.canvasBg,
      currentItemFontFamily: DEFAULT_FONT_FAMILY,
      gridSize: null,
    };

    const drawingJson = {
      type: "excalidraw",
      version: 2,
      source: EXCALIDRAW_SOURCE,
      elements: builder.elements,
      appState,
      files: {},
    };

    // Build ## Text Elements
    const textEntries = [];
    for (const el of builder.elements) {
      if (el.type === "text" && el.text) {
        textEntries.push(`${el.text} ^${el.id}`);
      }
    }

    // Build ## Element Links
    const linkEntries = [];
    for (const el of builder.elements) {
      if (el.link) {
        linkEntries.push(`${el.id}: ${el.link}`);
      }
    }

    // Build human-readable fallback header bar (clickable even without Excalidraw plugin)
    const fallbackLinks = [];
    if (safeInput.sourceNotePath) {
      const noteNorm = normalizeExcalidrawLink(safeInput.sourceNotePath);
      if (noteNorm) fallbackLinks.push(noteNorm);
    }
    if (safeInput.pdfPath) {
      const pdfNorm = normalizeExcalidrawLink(safeInput.pdfPath);
      if (pdfNorm) fallbackLinks.push(pdfNorm);
    }
    const zSel = buildZoteroSelectLink(safeInput);
    if (zSel) fallbackLinks.push(`[📚 Open in Zotero](${zSel})`);

    const excalidrawBodyParts = [
      "# Excalidraw Data",
      "",
      "## Text Elements",
      textEntries.join("\n\n"),
      "",
    ];
    if (linkEntries.length) {
      excalidrawBodyParts.push("## Element Links", linkEntries.join("\n\n"), "");
    }
    excalidrawBodyParts.push(
      "%%",
      "## Drawing",
      "```json",
      JSON.stringify(drawingJson, null, 2),
      "```",
      "%%"
    );

    const excalidrawBody = excalidrawBodyParts.join("\n");
    const hash = computeContentHash(excalidrawBody);

    const tags = Array.isArray(opts.tags) && opts.tags.length ? opts.tags : ["excalidraw", "visual-summary"];
    const fmLines = [
      "---",
      "excalidraw-plugin: parsed",
      "tags:",
      ...tags.map((t) => `  - ${yamlQuote(String(t).replace(/^#/, ""))}`),
      "tpt_visual_book: true",
      `tpt_layout: ${yamlQuote(layout)}`,
      `tpt_theme: ${yamlQuote(themeName)}`,
      `tpt_generated_hash: ${yamlQuote(hash)}`,
    ];
    if (safeInput.citekey) fmLines.push(`citekey: ${yamlQuote(String(safeInput.citekey).replace(/^@/, ""))}`);
    if (safeInput.zoteroParentKey) fmLines.push(`zotero_key: ${yamlQuote(String(safeInput.zoteroParentKey).toUpperCase())}`);
    if (safeInput.sourceNotePath) fmLines.push(`source_note: ${yamlQuote(safeInput.sourceNotePath)}`);
    if (safeInput.dateISO) fmLines.push(`generated: ${yamlQuote(safeInput.dateISO)}`);
    if (opts.extraFrontmatter && typeof opts.extraFrontmatter === "object") {
      for (const [k, v] of Object.entries(opts.extraFrontmatter)) {
        if (/^[A-Za-z0-9_-]+$/.test(k) && v != null && String(v).trim() !== "") {
          fmLines.push(`${k}: ${yamlQuote(v)}`);
        }
      }
    }
    fmLines.push("---");

    const noticeLine = "==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==";
    const headerParts = [fmLines.join("\n"), noticeLine];
    if (fallbackLinks.length) {
      headerParts.push("", `**Quick Links:** ${fallbackLinks.join("  ·  ")}`);
    }
    headerParts.push("", excalidrawBody, "");

    return {
      markdown: headerParts.join("\n"),
      hash,
      elements: builder.elements,
      appState,
      elementLinks: linkEntries,
      textElements: textEntries,
      bounds,
      topLevelCards: builder.topLevelCards,
      meta: { layout, theme: themeName, groupCount: groups.length },
    };
  }

  // ── Shared Vector Helpers (SVG & Pure-JS PDF 1.4) ─────────────────────────

  const EMOJI_STRIP_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}]+/gu;

  function stripLeadingVisualGlyph(str) {
    return String(str || "")
      .replace(/<span[^>]*>\s*[\u25CF\u25CB\u25AA\u25AB\u2022]?\s*<\/span>/gi, "")
      .replace(/^[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u25CF\u25CB\u25AA\u25AB\u25C8\u2022\uFE0E\uFE0F\u200D\s]+/u, "")
      .trim();
  }

  function escapeXml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function cleanVectorLine(line, { isFirstLine = false, hasSwatch = false } = {}) {
    let s = String(line || "");
    s = s.replace(/<span[^>]*>\s*[\u25CF\u25CB\u25AA\u25AB\u2022]?\s*<\/span>/gi, "");
    s = s.replace(/\uFF03/g, "#");
    s = s.replace(/\u275D\s*/g, ""); // ❝ (quote already starts with “)
    s = s.replace(/\u25B8\s*/g, "\u2022 "); // ▸ -> •
    s = s.replace(/\u21B3\s*/g, "\u203A "); // ↳ -> ›
    s = s.replace(/\u2605\s*/g, "\u2022 "); // ★ -> •
    s = s.replace(/\u2726\s*/g, "\u2022 "); // ✦ -> •
    s = s.replace(/\u25C8\s*/g, ""); // ◈ (rendered via vector swatch dot)
    s = s.replace(/[\u25CF\u25CB\u25AA\u25AB]\s*/g, ""); // ● ○ ▪ ▫ (rendered via vector circle dot)
    s = s.replace(EMOJI_STRIP_RE, "");
    if (isFirstLine && hasSwatch) {
      s = s.replace(/^\s+/, "");
    } else {
      // Preserve intentional hanging indent ("  ") while trimming orphaned space left by leading emoji
      s = s.replace(/^\s{1}(?=\S)/, "");
    }
    return s;
  }

  function resolveExternalUri(rawLink, opts = {}) {
    const s = String(rawLink || "").trim();
    if (!s) return null;
    if (/^(?:https?:|zotero:|obsidian:)/i.test(s)) return s;
    const wiki = /^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/.exec(s);
    if (wiki && opts.obsidianVaultName) {
      const target = wiki[1].split("#")[0].trim();
      if (target) {
        return `obsidian://open?vault=${encodeURIComponent(String(opts.obsidianVaultName))}&file=${encodeURIComponent(target)}`;
      }
    }
    return null;
  }

  function cornerRadiusForRect(el) {
    if (!el || !el.roundness) return 0;
    return Math.min(12, Math.floor(Math.min(el.width, el.height) * 0.24));
  }

  function computeArrowGeometry(el) {
    const pts = Array.isArray(el.points) && el.points.length >= 2 ? el.points : [[0, 0], [1, 0]];
    const p0 = [el.x + pts[0][0], el.y + pts[0][1]];
    const ctrl = pts.length >= 3 ? [el.x + pts[1][0], el.y + pts[1][1]] : null;
    const last = pts[pts.length - 1];
    const p2 = [el.x + last[0], el.y + last[1]];
    const ref = ctrl || p0;
    let dx = p2[0] - ref[0];
    let dy = p2[1] - ref[1];
    let len = Math.hypot(dx, dy);
    if (len < 0.001) {
      dx = p2[0] - p0[0];
      dy = p2[1] - p0[1];
      len = Math.hypot(dx, dy) || 1;
    }
    const ux = dx / len;
    const uy = dy / len;
    const headLen = 10;
    const headHalfW = 4.6;
    const lineEnd = [p2[0] - ux * (headLen * 0.68), p2[1] - uy * (headLen * 0.68)];
    const leftWing = [p2[0] - ux * headLen - uy * headHalfW, p2[1] - uy * headLen + ux * headHalfW];
    const rightWing = [p2[0] - ux * headLen + uy * headHalfW, p2[1] - uy * headLen - ux * headHalfW];
    return { p0, ctrl, p2, lineEnd, leftWing, rightWing };
  }

  function isInnerClippedBand(el) {
    return (
      el &&
      el.type === "rectangle" &&
      el.strokeWidth === 0 &&
      !el.roundness &&
      el.customData &&
      Boolean(el.customData.tptParentCardId)
    );
  }

  // ── Pure-JS Vector SVG Poster Renderer ────────────────────────────────────

  function renderVisualBoardSVG(input, opts = {}) {
    const { builder, bounds, layout, themeName, groups } = buildCanvasLayout(input, opts);
    const T = builder.theme;
    const defaultPad = T.isAtelier && layout !== "slides" ? 56 : 40;
    const pad = Math.max(16, Number(opts.padding) || defaultPad);
    const width = Math.ceil(bounds.width + pad * 2);
    const height = Math.ceil(bounds.height + pad * 2);
    const byId = new Map(builder.elements.map((e) => [e.id, e]));

    const defs = [];
    const clipIdMap = new Map();
    for (const el of builder.elements) {
      if (isInnerClippedBand(el)) {
        const pid = el.customData.tptParentCardId;
        if (!clipIdMap.has(pid)) {
          const parent = byId.get(pid);
          if (parent && parent.type === "rectangle") {
            const cid = `clip_${pid}`;
            const r = Math.max(0, cornerRadiusForRect(parent) - 1);
            defs.push(
              `<clipPath id="${cid}"><rect x="${parent.x + 1}" y="${parent.y + 1}" width="${Math.max(1, parent.width - 2)}" height="${Math.max(1, parent.height - 2)}" rx="${r}" ry="${r}"/></clipPath>`
            );
            clipIdMap.set(pid, cid);
          }
        }
      }
    }

    const fontStack = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
    const bodyParts = [];

    const wrapLink = (uri, inner) =>
      uri ? `<a href="${escapeXml(uri)}" xlink:href="${escapeXml(uri)}" target="_blank">${inner}</a>` : inner;

    for (const el of builder.elements) {
      const uri = resolveExternalUri(el.link, opts);

      if (el.type === "rectangle") {
        const fill = el.backgroundColor && el.backgroundColor !== "transparent" ? el.backgroundColor : "none";
        const stroke =
          el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0 ? el.strokeColor : "none";
        const rx = cornerRadiusForRect(el);
        const clipAttr = isInnerClippedBand(el) && clipIdMap.has(el.customData.tptParentCardId)
          ? ` clip-path="url(#${clipIdMap.get(el.customData.tptParentCardId)})"`
          : "";
        const opAttr = el.opacity != null && el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : "";
        const rectTag = `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}"${rx > 0 ? ` rx="${rx}" ry="${rx}"` : ""} fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}"${stroke !== "none" ? ` stroke-width="${el.strokeWidth}"` : ""}${opAttr}${clipAttr}/>`;
        bodyParts.push(wrapLink(uri, rectTag));
        continue;
      }

      if (el.type === "ellipse") {
        if (el.customData && el.customData.tptExcalidrawOnly) continue;
        const fill = el.backgroundColor && el.backgroundColor !== "transparent" ? el.backgroundColor : "none";
        const stroke =
          el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0 ? el.strokeColor : "none";
        const cx = el.x + el.width / 2;
        const cy = el.y + el.height / 2;
        const rx = el.width / 2;
        const ry = el.height / 2;
        const opAttr = el.opacity != null && el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : "";
        if (Math.abs(rx - ry) < 0.25) {
          bodyParts.push(
            `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rx.toFixed(1)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}"${stroke !== "none" ? ` stroke-width="${el.strokeWidth}"` : ""}${opAttr}/>`
          );
        } else {
          bodyParts.push(
            `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}"${stroke !== "none" ? ` stroke-width="${el.strokeWidth}"` : ""}${opAttr}/>`
          );
        }
        continue;
      }

      if (el.type === "arrow") {
        const g = computeArrowGeometry(el);
        const stroke = el.strokeColor || T.arrowNeutral;
        const sw = el.strokeWidth || 2;
        const opAttr = el.opacity != null && el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : "";
        const d = g.ctrl
          ? `M ${g.p0[0].toFixed(1)} ${g.p0[1].toFixed(1)} Q ${g.ctrl[0].toFixed(1)} ${g.ctrl[1].toFixed(1)} ${g.lineEnd[0].toFixed(1)} ${g.lineEnd[1].toFixed(1)}`
          : `M ${g.p0[0].toFixed(1)} ${g.p0[1].toFixed(1)} L ${g.lineEnd[0].toFixed(1)} ${g.lineEnd[1].toFixed(1)}`;
        const ptsAttr = `${g.p2[0].toFixed(1)},${g.p2[1].toFixed(1)} ${g.leftWing[0].toFixed(1)},${g.leftWing[1].toFixed(1)} ${g.rightWing[0].toFixed(1)},${g.rightWing[1].toFixed(1)}`;
        bodyParts.push(
          `<g${opAttr}><path d="${d}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/><polygon points="${ptsAttr}" fill="${escapeXml(stroke)}"/></g>`
        );
        continue;
      }

      if (el.type === "text") {
        const cd = el.customData || {};
        const rawLines = String(el.text || "").split("\n");
        const fs = Number(el.fontSize) || 16;
        const lh = Number(el.lineHeight) || 1.32;
        const lineStep = fs * lh;
        const container = el.containerId ? byId.get(el.containerId) : null;
        const isCentered = el.textAlign === "center";
        const isBoldAll = cd.tptFontWeight === "bold";
        const isFirstBold = Boolean(cd.tptFirstLineBold);
        const swatchColor = cd.tptSwatchColor ? validHex(cd.tptSwatchColor, "") : "";
        const swatchRing = cd.tptSwatchRing ? validHex(cd.tptSwatchRing, swatchColor) : swatchColor;
        const dotR = fs >= 18 ? 6 : fs >= 14 ? 4.8 : 4;
        const dotAdvance = dotR * 2 + 7;

        const cleanLines = rawLines.map((ln, idx) =>
          cleanVectorLine(ln, { isFirstLine: idx === 0, hasSwatch: Boolean(swatchColor) })
        );

        const groupPieces = [];
        if (cd.tptEdgeLabel) {
          groupPieces.push(
            `<rect x="${el.x - 4}" y="${el.y - 2}" width="${el.width + 8}" height="${el.height + 4}" rx="4" ry="4" fill="${escapeXml(T.edgeLabelBg)}" opacity="0.94"/>`
          );
        }

        const blockH = cleanLines.length * lineStep;
        const startTopY =
          container && el.verticalAlign === "middle"
            ? container.y + (container.height - blockH) / 2
            : el.y;
        const centerX = container ? container.x + container.width / 2 : el.x + el.width / 2;

        for (let idx = 0; idx < cleanLines.length; idx++) {
          const line = cleanLines[idx];
          const baselineY = startTopY + idx * lineStep + fs * 0.86;
          const bold = isBoldAll || (isFirstBold && idx === 0);
          const weightAttr = bold ? ' font-weight="700"' : ' font-weight="400"';
          const drawDot = idx === 0 && Boolean(swatchColor);

          if (isCentered) {
            if (drawDot) {
              const estW = measureLineWidth(line, fs) * (bold ? 0.96 : 0.92);
              const totalW = dotAdvance + estW;
              const startX = centerX - totalW / 2;
              const dotCx = startX + dotR;
              const dotCy = baselineY - fs * 0.32;
              groupPieces.push(
                `<circle cx="${dotCx.toFixed(1)}" cy="${dotCy.toFixed(1)}" r="${dotR}" fill="${escapeXml(swatchColor)}" stroke="${escapeXml(swatchRing)}" stroke-width="1.2"/>`
              );
              groupPieces.push(
                `<text x="${(startX + dotAdvance).toFixed(1)}" y="${baselineY.toFixed(1)}" font-family="${fontStack}" font-size="${fs}"${weightAttr} fill="${escapeXml(el.strokeColor)}" text-anchor="start">${escapeXml(line)}</text>`
              );
            } else {
              groupPieces.push(
                `<text x="${centerX.toFixed(1)}" y="${baselineY.toFixed(1)}" font-family="${fontStack}" font-size="${fs}"${weightAttr} fill="${escapeXml(el.strokeColor)}" text-anchor="middle">${escapeXml(line)}</text>`
              );
            }
          } else {
            let textX = el.x;
            if (drawDot) {
              const dotCx = el.x + dotR + 1;
              const dotCy = baselineY - fs * 0.34;
              groupPieces.push(
                `<circle cx="${dotCx.toFixed(1)}" cy="${dotCy.toFixed(1)}" r="${dotR}" fill="${escapeXml(swatchColor)}" stroke="${escapeXml(swatchRing)}" stroke-width="1.4"/>`
              );
              textX = el.x + dotAdvance + 1;
            }
            groupPieces.push(
              `<text x="${textX.toFixed(1)}" y="${baselineY.toFixed(1)}" font-family="${fontStack}" font-size="${fs}"${weightAttr} fill="${escapeXml(el.strokeColor)}" text-anchor="start" xml:space="preserve">${escapeXml(line)}</text>`
            );
          }
        }

        const inner = groupPieces.length > 1 ? `<g>${groupPieces.join("")}</g>` : (groupPieces[0] || "");
        if (inner) bodyParts.push(wrapLink(uri, inner));
      }
    }

    const svg = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
      defs.length ? `<defs>${defs.join("")}</defs>` : "",
      `<rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(T.canvasBg)}"/>`,
      `<g transform="translate(${pad},${pad})">`,
      bodyParts.join("\n"),
      `</g>`,
      `</svg>`,
    ]
      .filter(Boolean)
      .join("\n");

    return {
      svg,
      width,
      height,
      bounds,
      meta: { layout, theme: themeName, groupCount: groups.length },
    };
  }

  // ── Pure-JS Self-Contained PDF 1.4 Vector Generator (Zero Dependencies) ───

  // Standard Adobe Type1 Helvetica character widths (per 1000 em units, ASCII 32..126)
  const HELV_WIDTHS = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
  ];

  const WINANSI_EXTRA = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
    0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
    0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
    0x017E: 0x9E, 0x0178: 0x9F,
  };

  const SCHOLARLY_TRANSLIT = {
    "\u2192": "->",
    "\u2190": "<-",
    "\u2194": "<->",
    "\u21D2": "=>",
    "\u2265": ">=",
    "\u2264": "<=",
    "\u2260": "!=",
    "\u2248": "~",
    "\u2212": "-",
    "\u2010": "-",
    "\u2011": "-",
    "\u2012": "-",
    "\u2015": "\u2014",
    "\u00A0": " ",
    "\u2009": " ",
    "\u202F": " ",
    "\u200B": "",
    "\u00AD": "",
  };

  function toWinAnsiBytes(text) {
    const bytes = [];
    for (const ch of Array.from(String(text || ""))) {
      const repl = SCHOLARLY_TRANSLIT[ch];
      if (repl !== undefined) {
        for (const rch of Array.from(repl)) {
          const rcp = rch.codePointAt(0);
          if (rcp >= 0x20 && rcp <= 0x7E) bytes.push(rcp);
          else if (WINANSI_EXTRA[rcp] !== undefined) bytes.push(WINANSI_EXTRA[rcp]);
        }
        continue;
      }
      const cp = ch.codePointAt(0);
      if (cp >= 0x20 && cp <= 0x7E) {
        bytes.push(cp);
      } else if (cp >= 0xA0 && cp <= 0xFF) {
        bytes.push(cp);
      } else if (WINANSI_EXTRA[cp] !== undefined) {
        bytes.push(WINANSI_EXTRA[cp]);
      } else {
        // Decompose Latin Extended characters (e.g. č, ł, ō) cleanly to base ASCII
        const norm = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
        for (const nch of Array.from(norm)) {
          const ncp = nch.codePointAt(0);
          if (ncp >= 0x20 && ncp <= 0x7E) bytes.push(ncp);
          else if (ncp >= 0xA0 && ncp <= 0xFF) bytes.push(ncp);
        }
      }
    }
    return bytes;
  }

  function encodePdfLiteralFromBytes(bytes) {
    let out = "(";
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i] & 0xFF;
      if (b === 0x28) out += "\\(";
      else if (b === 0x29) out += "\\)";
      else if (b === 0x5C) out += "\\\\";
      else if (b >= 0x20 && b <= 0x7E) out += String.fromCharCode(b);
      else out += "\\" + b.toString(8).padStart(3, "0");
    }
    return out + ")";
  }

  function encodePdfInfoUtf16Hex(text) {
    const s = String(text || "");
    let hex = "FEFF";
    for (let i = 0; i < s.length; i++) {
      hex += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0");
    }
    return `<${hex}>`;
  }

  function encodePdfUriLiteral(uri) {
    let encoded;
    try {
      encoded = encodeURI(String(uri || "").trim());
    } catch (_) {
      encoded = String(uri || "").trim();
    }
    let out = "(";
    for (let i = 0; i < encoded.length; i++) {
      const c = encoded.charCodeAt(i);
      if (c === 0x28) out += "\\(";
      else if (c === 0x29) out += "\\)";
      else if (c === 0x5C) out += "\\\\";
      else if (c >= 0x20 && c <= 0x7E) out += encoded[i];
      else out += "%" + (c & 0xFF).toString(16).toUpperCase().padStart(2, "0");
    }
    return out + ")";
  }

  function measurePdfHelveticaWidth(bytes, fontSizePt, isBold) {
    let units = 0;
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (b >= 32 && b <= 126) units += HELV_WIDTHS[b - 32];
      else if (b === 0x85 || b === 0x97) units += 1000;
      else if (b === 0x91 || b === 0x92) units += 222;
      else if (b === 0x93 || b === 0x94 || b === 0x9B || b === 0x8B) units += 333;
      else if (b === 0x95) units += 350;
      else if (b === 0xB7) units += 278;
      else units += 556;
    }
    return (units / 1000) * fontSizePt * (isBold ? 1.055 : 1.0);
  }

  function pdfNum(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return Object.is(v, -0) ? "0" : String(v);
  }

  function pdfRgb(hex) {
    const [r, g, b] = hexToRgb(hex);
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
  }

  function pdfRoundedRectPath(x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    if (rad <= 0.1) {
      return `${pdfNum(x)} ${pdfNum(y)} ${pdfNum(w)} ${pdfNum(h)} re`;
    }
    const k = rad * 0.55228475;
    const x0 = x;
    const y0 = y;
    const x1 = x + w;
    const y1 = y + h;
    return [
      `${pdfNum(x0 + rad)} ${pdfNum(y0)} m`,
      `${pdfNum(x1 - rad)} ${pdfNum(y0)} l`,
      `${pdfNum(x1 - rad + k)} ${pdfNum(y0)} ${pdfNum(x1)} ${pdfNum(y0 + rad - k)} ${pdfNum(x1)} ${pdfNum(y0 + rad)} c`,
      `${pdfNum(x1)} ${pdfNum(y1 - rad)} l`,
      `${pdfNum(x1)} ${pdfNum(y1 - rad + k)} ${pdfNum(x1 - rad + k)} ${pdfNum(y1)} ${pdfNum(x1 - rad)} ${pdfNum(y1)} c`,
      `${pdfNum(x0 + rad)} ${pdfNum(y1)} l`,
      `${pdfNum(x0 + rad - k)} ${pdfNum(y1)} ${pdfNum(x0)} ${pdfNum(y1 - rad + k)} ${pdfNum(x0)} ${pdfNum(y1 - rad)} c`,
      `${pdfNum(x0)} ${pdfNum(y0 + rad)} l`,
      `${pdfNum(x0)} ${pdfNum(y0 + rad - k)} ${pdfNum(x0 + rad - k)} ${pdfNum(y0)} ${pdfNum(x0 + rad)} ${pdfNum(y0)} c`,
      "h",
    ].join(" ");
  }

  function pdfCirclePath(cx, cy, r) {
    const k = r * 0.55228475;
    return [
      `${pdfNum(cx + r)} ${pdfNum(cy)} m`,
      `${pdfNum(cx + r)} ${pdfNum(cy + k)} ${pdfNum(cx + k)} ${pdfNum(cy + r)} ${pdfNum(cx)} ${pdfNum(cy + r)} c`,
      `${pdfNum(cx - k)} ${pdfNum(cy + r)} ${pdfNum(cx - r)} ${pdfNum(cy + k)} ${pdfNum(cx - r)} ${pdfNum(cy)} c`,
      `${pdfNum(cx - r)} ${pdfNum(cy - k)} ${pdfNum(cx - k)} ${pdfNum(cy - r)} ${pdfNum(cx)} ${pdfNum(cy - r)} c`,
      `${pdfNum(cx + k)} ${pdfNum(cy - r)} ${pdfNum(cx + r)} ${pdfNum(cy - k)} ${pdfNum(cx + r)} ${pdfNum(cy)} c`,
      "h",
    ].join(" ");
  }

  function renderBuilderToPdfPage(builder, { pageW, pageH, scale, pad = 0, opts = {} }) {
    const T = builder.theme;
    const px = (cx) => (cx + pad) * scale;
    const py = (cy) => pageH - (cy + pad) * scale;
    const ps = (len) => len * scale;

    const byId = new Map(builder.elements.map((e) => [e.id, e]));
    const ops = [];

    // Background fill covering entire page
    ops.push(`${pdfRgb(T.canvasBg)} rg 0 0 ${pdfNum(pageW)} ${pdfNum(pageH)} re f`);

    // Collect clickable link annotations (deduplicated against overlapping identical URIs)
    const linkAnnots = [];
    const registerLink = (uri, rectPdf) => {
      if (!uri) return;
      const [x1, y1, x2, y2] = rectPdf;
      if (x2 <= x1 || y2 <= y1) return;
      const dup = linkAnnots.some(
        (a) =>
          a.uri === uri &&
          Math.min(a.rect[2], x2) > Math.max(a.rect[0], x1) &&
          Math.min(a.rect[3], y2) > Math.max(a.rect[1], y1)
      );
      if (!dup) linkAnnots.push({ uri, rect: [x1, y1, x2, y2] });
    };

    for (const el of builder.elements) {
      const uri = resolveExternalUri(el.link, opts);

      if (el.type === "rectangle") {
        const hasFill = Boolean(el.backgroundColor && el.backgroundColor !== "transparent");
        const hasStroke = Boolean(el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0);
        if (!hasFill && !hasStroke) continue;

        const rx = px(el.x);
        const ry = py(el.y + el.height);
        const rw = ps(el.width);
        const rh = ps(el.height);
        const rad = ps(cornerRadiusForRect(el));

        const clippedParent = isInnerClippedBand(el) ? byId.get(el.customData.tptParentCardId) : null;
        if (clippedParent && clippedParent.type === "rectangle") {
          const cx = px(clippedParent.x + 1);
          const cy = py(clippedParent.y + clippedParent.height - 1);
          const cw = ps(Math.max(1, clippedParent.width - 2));
          const ch = ps(Math.max(1, clippedParent.height - 2));
          const crad = ps(Math.max(0, cornerRadiusForRect(clippedParent) - 1));
          ops.push(`q ${pdfRoundedRectPath(cx, cy, cw, ch, crad)} W n`);
        }

        if (hasFill) ops.push(`${pdfRgb(el.backgroundColor)} rg`);
        if (hasStroke) ops.push(`${pdfRgb(el.strokeColor)} RG ${pdfNum(Math.max(0.5, ps(el.strokeWidth)))} w`);
        const paintOp = hasFill && hasStroke ? "B" : hasFill ? "f" : "S";
        ops.push(`${pdfRoundedRectPath(rx, ry, rw, rh, rad)} ${paintOp}`);

        if (clippedParent && clippedParent.type === "rectangle") {
          ops.push("Q");
        }

        if (uri) registerLink(uri, [rx, ry, rx + rw, ry + rh]);
        continue;
      }

      if (el.type === "ellipse") {
        if (el.customData && el.customData.tptExcalidrawOnly) continue;
        const hasFill = Boolean(el.backgroundColor && el.backgroundColor !== "transparent");
        const hasStroke = Boolean(el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0);
        if (!hasFill && !hasStroke) continue;
        const cx = px(el.x + el.width / 2);
        const cy = py(el.y + el.height / 2);
        const r = ps(Math.min(el.width, el.height) / 2);
        if (hasFill) ops.push(`${pdfRgb(el.backgroundColor)} rg`);
        if (hasStroke) ops.push(`${pdfRgb(el.strokeColor)} RG ${pdfNum(Math.max(0.5, ps(el.strokeWidth)))} w`);
        const paintOp = hasFill && hasStroke ? "B" : hasFill ? "f" : "S";
        ops.push(`${pdfCirclePath(cx, cy, r)} ${paintOp}`);
        continue;
      }

      if (el.type === "arrow") {
        const g = computeArrowGeometry(el);
        const stroke = el.strokeColor || T.arrowNeutral;
        const sw = Math.max(0.75, ps(el.strokeWidth || 2));
        const p0x = px(g.p0[0]);
        const p0y = py(g.p0[1]);
        const e1x = px(g.lineEnd[0]);
        const e1y = py(g.lineEnd[1]);

        ops.push(`q ${pdfRgb(stroke)} RG ${pdfRgb(stroke)} rg ${pdfNum(sw)} w 1 J 1 j`);
        if (g.ctrl) {
          const qx = px(g.ctrl[0]);
          const qy = py(g.ctrl[1]);
          const c1x = p0x + (2 / 3) * (qx - p0x);
          const c1y = p0y + (2 / 3) * (qy - p0y);
          const c2x = e1x + (2 / 3) * (qx - e1x);
          const c2y = e1y + (2 / 3) * (qy - e1y);
          ops.push(`${pdfNum(p0x)} ${pdfNum(p0y)} m ${pdfNum(c1x)} ${pdfNum(c1y)} ${pdfNum(c2x)} ${pdfNum(c2y)} ${pdfNum(e1x)} ${pdfNum(e1y)} c S`);
        } else {
          ops.push(`${pdfNum(p0x)} ${pdfNum(p0y)} m ${pdfNum(e1x)} ${pdfNum(e1y)} l S`);
        }
        ops.push(
          `${pdfNum(px(g.p2[0]))} ${pdfNum(py(g.p2[1]))} m ${pdfNum(px(g.leftWing[0]))} ${pdfNum(py(g.leftWing[1]))} l ${pdfNum(px(g.rightWing[0]))} ${pdfNum(py(g.rightWing[1]))} l h f Q`
        );
        continue;
      }

      if (el.type === "text") {
        const cd = el.customData || {};
        const rawLines = String(el.text || "").split("\n");
        const fsCanvas = Number(el.fontSize) || 16;
        const fsPt = ps(fsCanvas);
        const lh = Number(el.lineHeight) || 1.32;
        const lineStepCanvas = fsCanvas * lh;
        const container = el.containerId ? byId.get(el.containerId) : null;
        const isCentered = el.textAlign === "center";
        const isBoldAll = cd.tptFontWeight === "bold";
        const isFirstBold = Boolean(cd.tptFirstLineBold);
        const swatchColor = cd.tptSwatchColor ? validHex(cd.tptSwatchColor, "") : "";
        const swatchRing = cd.tptSwatchRing ? validHex(cd.tptSwatchRing, swatchColor) : swatchColor;
        const dotRCanvas = fsCanvas >= 18 ? 6 : fsCanvas >= 14 ? 4.8 : 4;
        const dotAdvanceCanvas = dotRCanvas * 2 + 7;

        const cleanLines = rawLines.map((ln, idx) =>
          cleanVectorLine(ln, { isFirstLine: idx === 0, hasSwatch: Boolean(swatchColor) })
        );

        if (cd.tptEdgeLabel) {
          const bx = px(el.x - 4);
          const by = py(el.y + el.height + 2);
          const bw = ps(el.width + 8);
          const bh = ps(el.height + 4);
          ops.push(`${pdfRgb(T.edgeLabelBg)} rg ${pdfRoundedRectPath(bx, by, bw, bh, ps(4))} f`);
        }

        const blockHCanvas = cleanLines.length * lineStepCanvas;
        const startTopY =
          container && el.verticalAlign === "middle"
            ? container.y + (container.height - blockHCanvas) / 2
            : el.y;
        const centerXCanvas = container ? container.x + container.width / 2 : el.x + el.width / 2;
        const parentCard = cd.tptParentCardId ? byId.get(cd.tptParentCardId) : null;
        const availRightCanvas = container
          ? container.x + container.width - 8
          : parentCard
          ? parentCard.x + parentCard.width - 18
          : el.x + el.width + 20;

        for (let idx = 0; idx < cleanLines.length; idx++) {
          const lineStr = cleanLines[idx];
          const bytes = toWinAnsiBytes(lineStr);
          if (!bytes.length && !(idx === 0 && swatchColor)) continue;

          const baselineYCanvas = startTopY + idx * lineStepCanvas + fsCanvas * 0.85;
          const bold = isBoldAll || (isFirstBold && idx === 0);
          const fontTag = bold ? "/F2" : "/F1";
          const drawDot = idx === 0 && Boolean(swatchColor);
          const textWidthPt = measurePdfHelveticaWidth(bytes, fsPt, bold);
          const dotAdvPt = ps(dotAdvanceCanvas);
          const dotRPt = ps(dotRCanvas);

          let textXPt;
          let maxLineWPt;

          if (isCentered) {
            const boxMaxW = container ? ps(container.width - 16) : ps(Math.max(el.width, 40));
            if (drawDot) {
              const totalW = Math.min(boxMaxW, dotAdvPt + textWidthPt);
              const startX = px(centerXCanvas) - totalW / 2;
              const dotCx = startX + dotRPt;
              const dotCy = py(baselineYCanvas - fsCanvas * 0.32);
              ops.push(
                `${pdfRgb(swatchColor)} rg ${pdfRgb(swatchRing)} RG ${pdfNum(Math.max(0.5, ps(1.2)))} w ${pdfCirclePath(dotCx, dotCy, dotRPt)} B`
              );
              textXPt = startX + dotAdvPt;
              maxLineWPt = Math.max(20, boxMaxW - dotAdvPt);
            } else {
              const clampedW = Math.min(boxMaxW, textWidthPt);
              textXPt = px(centerXCanvas) - clampedW / 2;
              maxLineWPt = boxMaxW;
            }
          } else {
            let startCanvasX = el.x;
            if (drawDot) {
              const dotCx = px(el.x + dotRCanvas + 1);
              const dotCy = py(baselineYCanvas - fsCanvas * 0.34);
              ops.push(
                `${pdfRgb(swatchColor)} rg ${pdfRgb(swatchRing)} RG ${pdfNum(Math.max(0.5, ps(1.3)))} w ${pdfCirclePath(dotCx, dotCy, dotRPt)} B`
              );
              startCanvasX = el.x + dotAdvanceCanvas + 1;
            }
            textXPt = px(startCanvasX);
            maxLineWPt = Math.max(24, ps(availRightCanvas - startCanvasX));
          }

          if (bytes.length) {
            const tz = textWidthPt > maxLineWPt && textWidthPt > 0
              ? Math.max(76, Math.floor((maxLineWPt / textWidthPt) * 100))
              : 100;
            const tzCmd = tz < 100 ? `${tz} Tz ` : "";
            const resetTz = tz < 100 ? " 100 Tz" : "";
            ops.push(
              `BT ${fontTag} ${pdfNum(fsPt)} Tf ${pdfRgb(el.strokeColor)} rg ${tzCmd}1 0 0 1 ${pdfNum(textXPt)} ${pdfNum(py(baselineYCanvas))} Tm ${encodePdfLiteralFromBytes(bytes)} Tj${resetTz} ET`
            );
          }
        }

        if (uri) {
          registerLink(uri, [px(el.x), py(el.y + el.height), px(el.x + el.width), py(el.y)]);
        }
      }
    }

    return { contentStream: ops.join("\n") + "\n", linkAnnots, pageW, pageH };
  }

  function assembleMultiPagePdf(pageSpecs, { title = "Taxonomy Visual Book", subject = "Taxonomy PDF Triage" } = {}) {
    const titleLiteral = encodePdfInfoUtf16Hex(cleanVectorLine(title));
    const subjectLiteral = encodePdfInfoUtf16Hex(cleanVectorLine(subject));

    // Reserve Obj 1..5: Catalog, Info, Pages (patched after building kids), Font F1, Font F2
    const objects = [
      "<< /Type /Catalog /Pages 3 0 R >>",
      `<< /Title ${titleLiteral} /Subject ${subjectLiteral} /Creator (Taxonomy PDF Triage) /Producer (TaxonomyVisualBookCore PDF 1.4) >>`,
      "", // placeholder for Obj 3 (/Pages)
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ];

    const pageObjIds = [];
    let totalLinks = 0;

    for (const pg of pageSpecs) {
      const streamObjId = objects.length + 1;
      objects.push(`<< /Length ${pg.contentStream.length} >>\nstream\n${pg.contentStream}endstream`);

      const pageObjId = objects.length + 1;
      pageObjIds.push(pageObjId);
      const annotStartId = pageObjId + 1;
      const annots = Array.isArray(pg.linkAnnots) ? pg.linkAnnots : [];
      totalLinks += annots.length;
      const annotRefs = annots.map((_, i) => `${annotStartId + i} 0 R`).join(" ");

      const pageDictParts = [
        "/Type /Page",
        "/Parent 3 0 R",
        `/MediaBox [0 0 ${pdfNum(pg.pageW)} ${pdfNum(pg.pageH)}]`,
        "/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >>",
        `/Contents ${streamObjId} 0 R`,
      ];
      if (annots.length) pageDictParts.push(`/Annots [${annotRefs}]`);
      objects.push(`<< ${pageDictParts.join(" ")} >>`);

      for (const a of annots) {
        const r = a.rect.map(pdfNum).join(" ");
        objects.push(
          `<< /Type /Annot /Subtype /Link /Rect [${r}] /Border [0 0 0] /A << /S /URI /URI ${encodePdfUriLiteral(a.uri)} >> >>`
        );
      }
    }

    objects[2] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>`;

    const chunks = [];
    let byteOffset = 0;
    const pushStr = (s) => {
      chunks.push(s);
      byteOffset += s.length;
    };

    pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(byteOffset);
      pushStr(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefOffset = byteOffset;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr("0000000000 65535 f \n");
    for (let i = 1; i < offsets.length; i++) {
      pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 2 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    const bytes = new Uint8Array(byteOffset);
    let pos = 0;
    for (const ch of chunks) {
      for (let i = 0; i < ch.length; i++) {
        bytes[pos++] = ch.charCodeAt(i) & 0xFF;
      }
    }

    return { bytes, pageCount: pageObjIds.length, linkCount: totalLinks };
  }

  function renderSlideDeckPDF(input, opts = {}) {
    const safeInput = input && typeof input === "object" ? input : {};
    const themeName = normalizeThemeName(opts.theme);
    const groups = (Array.isArray(safeInput.groups) ? safeInput.groups : []).filter(
      (g) => g && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    const slotMap = new Map();
    for (const g of groups) {
      if (g.slot && g.slot.num != null) slotMap.set(String(g.slot.num), g.slot);
    }
    const model = buildSlideDeckModel(safeInput, groups);
    const scale = 0.75; // 1280x720 -> 960x540 pt exact 16:9 widescreen PDF
    const pageW = Math.round(SLIDE_W * scale * 100) / 100;
    const pageH = Math.round(SLIDE_H * scale * 100) / 100;

    const seedBase =
      opts.seedBase != null
        ? Number(opts.seedBase)
        : parseInt(computeContentHash(`${safeInput.title || ""}|slides|${themeName}`).slice(0, 8), 16);

    const pageSpecs = [];
    for (let i = 0; i < 5; i++) {
      const b = createCanvasBuilder(themeName, seedBase + i * 97);
      renderSlideContent(b, i, model, safeInput, groups, slotMap, 0, 0);
      pageSpecs.push(renderBuilderToPdfPage(b, { pageW, pageH, scale, pad: 0, opts }));
    }

    const pdf = assembleMultiPagePdf(pageSpecs, {
      title: safeInput.title || "Seminar Slide Deck",
      subject: `Seminar Slide Deck (16:9, ${themeName} theme) — Taxonomy PDF Triage`,
    });

    return {
      bytes: pdf.bytes,
      widthPt: pageW,
      heightPt: pageH,
      pageCount: pdf.pageCount,
      bounds: { width: SLIDE_W, height: SLIDE_H },
      linkCount: pdf.linkCount,
      meta: { layout: "slides", theme: themeName, groupCount: groups.length, slideCount: pdf.pageCount },
    };
  }

  function renderVisualBookPDF(input, opts = {}) {
    if (String(opts.layout || "").toLowerCase() === "slides") {
      return renderSlideDeckPDF(input, opts);
    }
    const { builder, bounds, layout, themeName, groups, safeInput } = buildCanvasLayout(input, opts);
    const defaultPad = builder.theme.isAtelier && layout !== "slides" ? 56 : 40;
    const pad = Math.max(16, Number(opts.padding) || defaultPad);
    const canvasW = bounds.width + pad * 2;
    const canvasH = bounds.height + pad * 2;
    // Standard 96->72 DPI (0.75 pt/px) clamped strictly within PDF 1.4's 14400 pt page limit
    const scale = Math.min(0.75, 14000 / Math.max(canvasW, canvasH, 1));
    const pageW = Math.round(canvasW * scale * 100) / 100;
    const pageH = Math.round(canvasH * scale * 100) / 100;

    const pageSpec = renderBuilderToPdfPage(builder, { pageW, pageH, scale, pad, opts });
    const pdf = assembleMultiPagePdf([pageSpec], {
      title: safeInput.title || "Taxonomy Visual Book",
      subject: `${layout} layout (${themeName} theme) — Taxonomy PDF Triage`,
    });

    return {
      bytes: pdf.bytes,
      widthPt: pageW,
      heightPt: pageH,
      pageCount: 1,
      bounds,
      linkCount: pdf.linkCount,
      meta: { layout, theme: themeName, groupCount: groups.length },
    };
  }

  // ── Plan & Offline Highlight Normalizers ──────────────────────────────────

  function buildVisualBookFromPlan({
    plan,
    taxonomy,
    title = "Document",
    subtitle = "",
    citekey = "",
    citation = "",
    sourceNotePath = "",
    pdfPath = "",
    zoteroParentKey = "",
    zoteroLibPath = "library",
    thesis = "",
    modelLabel = "",
    dateISO = "",
    linkFor = null,
    diagram = null,
    projectConnections = null,
    projectConnectionsList = null,
    includeSlots = null,
    activeProfiles = null,
    includeTaxonomyKey = false,
    includeObjectiveBrief = false,
  } = {}) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHighlights = (plan?.highlights || []).filter((h) => !includeSet || includeSet.has(String(h.slot)));
    const byId = new Map(filteredHighlights.map((h) => [h.id, h]));

    const resolveUrl = (h) => {
      if (typeof linkFor === "function") return linkFor(h);
      return h.linkUrl || "";
    };

    const dedupeLinksByLabel = (links) => {
      const out = [];
      const seen = new Set();
      for (const ln of Array.isArray(links) ? links : []) {
        if (!ln || !ln.label) continue;
        const k = String(ln.label).trim().toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(ln);
      }
      return out;
    };

    const groups = [];
    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan?.takeaways || [])
        .filter((t) => String(t.slot) === String(s.num) && (t.highlightIds || []).some((id) => byId.has(id)))
        .map((t) => ({
          text: t.text,
          links: dedupeLinksByLabel(
            (t.highlightIds || [])
              .map((id) => byId.get(id))
              .filter(Boolean)
              .map((h) => ({ label: `p. ${h.pageLabel}`, url: resolveUrl(h) }))
          ),
        }));

      groups.push({
        slot: { num: s.num, hex: s.hex, name: s.name, label: s.label, emoji: s.emoji },
        takeaways: slotTw,
        quotes: slotHl.map((h) => ({
          text: h.text,
          reason: h.reason || "",
          pageLabel: h.pageLabel || "",
          linkUrl: resolveUrl(h),
        })),
      });
    }

    const rawSrcList =
      Array.isArray(projectConnectionsList) && projectConnectionsList.length
        ? projectConnectionsList
        : Array.isArray(plan?.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : projectConnections || plan?.projectConnections
        ? [projectConnections || plan?.projectConnections]
        : [];

    const resolvedConnectionsList = [];
    for (const srcConn of rawSrcList) {
      if (!srcConn || !Array.isArray(srcConn.items) || !srcConn.items.length) continue;
      const items = srcConn.items
        .map((it) => {
          const validIds = (Array.isArray(it.highlightIds) ? it.highlightIds : []).filter((id) => byId.has(id));
          if (!validIds.length && (!Array.isArray(it.links) || !it.links.length)) return null;
          const links = dedupeLinksByLabel(
            validIds.length
              ? validIds.map((id) => {
                  const h = byId.get(id);
                  return { label: `p. ${h.pageLabel}`, url: resolveUrl(h) };
                })
              : it.links
          );
          return {
            lens: it.lens || "Project Lens",
            text: it.text,
            highlightIds: validIds,
            links,
          };
        })
        .filter(Boolean);
      if (items.length) {
        const entry = {
          profileId: srcConn.profileId || "",
          projectTitle: srcConn.projectTitle || "Research Objectives",
          items,
        };
        if (srcConn.color) entry.color = validHex(srcConn.color, "");
        resolvedConnectionsList.push(entry);
      }
    }
    const resolvedConnections = resolvedConnectionsList[0] || null;

    const taxonomyKeySlots = slots.filter((s) => s && s.enabled !== false && (!includeSet || includeSet.has(String(s.num))));
    const objectiveBriefs = Array.isArray(activeProfiles)
      ? activeProfiles.filter((p) => p && p.enabled !== false && !p.archived && (p.objective || p.contextBrief || (p.lensEntries && p.lensEntries.length) || (p.lenses && p.lenses.length)))
      : [];

    return {
      title,
      subtitle,
      citekey,
      citation,
      sourceNotePath,
      pdfPath,
      zoteroParentKey,
      zoteroLibPath,
      thesis,
      modelLabel,
      dateISO: dateISO || new Date().toISOString().slice(0, 10),
      stats: {
        verified: filteredHighlights.length,
        skipped: (plan?.skipped || []).length,
        pagesScanned: plan?.pagesScanned || 0,
        mode: "ai",
      },
      groups,
      diagram: diagram || plan?.diagram || null,
      projectConnections: resolvedConnections,
      projectConnectionsList: resolvedConnectionsList,
      taxonomyKeySlots,
      objectiveBriefs,
      includeTaxonomyKey: Boolean(includeTaxonomyKey),
      includeObjectiveBrief: Boolean(includeObjectiveBrief),
    };
  }

  // Offline / Zero-AI extractor for existing Markdown highlights, spans, ZotFlow callouts & [!tnt-N] callouts
  function parseColorHexLoose(raw) {
    const s = String(raw || "").trim();
    const hex8 = /^#([0-9a-f]{6})[0-9a-f]{2}$/i.exec(s);
    if (hex8) return "#" + hex8[1].toUpperCase();
    const hex6 = /^#?([0-9a-f]{6})$/i.exec(s);
    if (hex6) return "#" + hex6[1].toUpperCase();
    const hex3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
    if (hex3) return ("#" + hex3[1] + hex3[1] + hex3[2] + hex3[2] + hex3[3] + hex3[3]).toUpperCase();
    const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
    if (rgb) return rgbToHex(Number(rgb[1]), Number(rgb[2]), Number(rgb[3])).toUpperCase();
    return "";
  }

  function matchHexToActiveSlot(hex, markClass, slots) {
    const list = Array.isArray(slots) ? slots : [];
    if (markClass) {
      const m = /^hl-([a-z0-9-]+)$/i.exec(markClass.trim());
      if (m) {
        const key = m[1].toLowerCase();
        const byMark = list.find(
          (s) =>
            String(s.mark || "").toLowerCase() === `hl-${key}` ||
            String(s.id || "").toLowerCase() === key ||
            String(s.name || "").toLowerCase().includes(key)
        );
        if (byMark) return byMark;
      }
    }
    const norm = parseColorHexLoose(hex);
    if (!norm) return null;
    const exact = list.find((s) => validHex(s.hex, "") === norm);
    if (exact) return exact;
    const [r1, g1, b1] = hexToRgb(norm);
    let best = null;
    let bestD = Infinity;
    for (const s of list) {
      const [r2, g2, b2] = hexToRgb(s.hex);
      const d = Math.hypot(r1 - r2, g1 - g2, b1 - b2);
      if (d <= 85 && d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function stripTags(s) {
    return String(s || "")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractInlineLinkAndPage(str, fallbackLink = "") {
    const s = String(str || "");
    const md = /\[([^\]]+)\]\(((?:zotero:\/\/|obsidian:\/\/|https?:\/\/)[^)\s]+)\)/i.exec(s);
    if (md) {
      const pm = /(?:p\.?\s*|page[= ])([0-9ivxlcdm]+)/i.exec(md[1] + " " + md[2]);
      return { linkUrl: md[2], pageLabel: pm ? pm[1] : "" };
    }
    const wiki = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(s);
    if (wiki) {
      const pm = /(?:#page=|p\.?\s*)([0-9ivxlcdm]+)/i.exec(wiki[1] + " " + (wiki[2] || ""));
      return { linkUrl: `[[${wiki[1]}]]`, pageLabel: pm ? pm[1] : "" };
    }
    const bare = /((?:zotero:\/\/open-pdf\/|obsidian:\/\/zotflow\?)[^\s)\]<>"']+)/i.exec(s);
    if (bare) {
      const pm = /[?&]page=(\d+)/i.exec(bare[1]);
      return { linkUrl: bare[1], pageLabel: pm ? pm[1] : "" };
    }
    return { linkUrl: fallbackLink || "", pageLabel: "" };
  }

  function extractMarkdownHighlightsForOfflineBook(markdownText, taxonomy, { fallbackLinkUrl = "" } = {}) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const lines = String(markdownText || "").replace(/\r\n?/g, "\n").split("\n");
    const groupsMap = new Map();

    const ensureGroup = (slotObj) => {
      const key = String(slotObj.num || slotObj.hex || slotObj.name);
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          slot: {
            num: String(slotObj.num || "custom"),
            hex: validHex(slotObj.hex, "#64748B"),
            name: slotObj.name || "Highlighted",
            label: slotObj.label || "",
            emoji: slotObj.emoji || "●",
          },
          takeaways: [],
          quotes: [],
          _seen: new Set(),
        });
      }
      return groupsMap.get(key);
    };

    const addQuote = (slotObj, text, reason, pageLabel, linkUrl) => {
      const clean = String(text || "").trim();
      if (!clean || clean.length < 4) return;
      const grp = ensureGroup(slotObj);
      const dedup = clean.toLowerCase().slice(0, 120);
      if (grp._seen.has(dedup)) return;
      grp._seen.add(dedup);
      grp.quotes.push({
        text: clean,
        reason: String(reason || "").trim(),
        pageLabel: String(pageLabel || "").trim(),
        linkUrl: linkUrl || fallbackLinkUrl || "",
      });
    };

    const inlinePatterns = [
      { re: /<span\s+[^>]*style=["'](?:[^"']*;)?\s*background-color:\s*([^"';]+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi },
      { re: /<span\s+[^>]*style=["'](?:[^"']*;)?\s*color:\s*([^"';]+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi },
      { re: /<mark\s+[^>]*class=["']([^"']+)["'][^>]*>([\s\S]*?)<\/mark>/gi, isMark: true },
      { re: /<u\s+[^>]*style=["'](?:[^"']*;)?\s*text-decoration-color:\s*([^"';]+)[^"']*["'][^>]*>([\s\S]*?)<\/u>/gi },
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;

      // 1. Existing [!tnt-1..9] summary callouts
      const tntCallout = /^>\s*\[!tnt-([1-9])\][+-]?\s*(.*)$/i.exec(line);
      if (tntCallout) {
        const slot = slotByNum.get(tntCallout[1]);
        let j = i + 1;
        let inTakeaways = false;
        while (j < lines.length && /^>/.test(lines[j])) {
          const body = lines[j].replace(/^>\s?/, "").trim();
          if (/^\*\*Takeaways\*\*/i.test(body)) {
            inTakeaways = true;
            j++;
            continue;
          }
          if (/^\*\*Verified passages\*\*/i.test(body)) {
            inTakeaways = false;
            j++;
            continue;
          }
          if (slot && /^-\s+/.test(body)) {
            const rawItem = body.replace(/^-\s+/, "").trim();
            const linkInfo = extractInlineLinkAndPage(rawItem, fallbackLinkUrl);
            const stripped = rawItem
              .replace(/\s*—\s*(?:\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|p\.\s*\S+)\s*$/i, "")
              .replace(/\s*\((?:\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|p\.\s*\S+(?:,\s*[^)]+)?)\)\s*$/i, "")
              .replace(/^["“]|["”]$/g, "")
              .trim();
            if (inTakeaways) {
              const grp = ensureGroup(slot);
              if (stripped) {
                grp.takeaways.push({
                  text: stripped,
                  links: linkInfo.linkUrl ? [{ label: linkInfo.pageLabel ? `p. ${linkInfo.pageLabel}` : "Source", url: linkInfo.linkUrl }] : [],
                });
              }
            } else if (stripped && !/^\*\[AI\]/.test(stripped)) {
              let reason = "";
              if (j + 1 < lines.length && /^>\s+-\s+\*(?:\[AI\]|Note:)/.test(lines[j + 1])) {
                reason = lines[j + 1]
                  .replace(/^>\s+-\s+\*(?:\[AI\]|Note:)?\s*/i, "")
                  .replace(/\*$/, "")
                  .trim();
                j++;
              }
              addQuote(slot, stripped, reason, linkInfo.pageLabel, linkInfo.linkUrl);
            }
          }
          j++;
        }
        i = j - 1;
        continue;
      }

      // 2. ZotFlow literature-note callouts (> [!zotflow-highlight-#hex] ...)
      const zfCallout = /^>\s*\[!zotflow-(highlight|underline|note)-(#?[0-9a-f]{6})\]\s*(.*)$/i.exec(line);
      if (zfCallout) {
        const hex = parseColorHexLoose(zfCallout[2]);
        const linkInfo = extractInlineLinkAndPage(zfCallout[3], fallbackLinkUrl);
        const qParts = [];
        const cParts = [];
        let j = i + 1;
        while (j < lines.length && /^>/.test(lines[j])) {
          const body = lines[j].replace(/^>\s?/, "");
          if (/^<!--\s*ZF_ANNO_/.test(body.trim())) {
            j++;
            continue;
          }
          if (/^>\s*/.test(body)) {
            const q = body.replace(/^>\s?/, "").trim();
            if (q) qParts.push(q);
          } else if (body.trim()) {
            cParts.push(body.trim());
          }
          j++;
        }
        const text = stripTags(qParts.join(" ") || cParts.join(" "));
        const reason = qParts.length ? stripTags(cParts.join(" ")) : "";
        const slot = matchHexToActiveSlot(hex, "", slots) || {
          num: "custom",
          hex: hex || "#64748B",
          name: hex || "Highlight",
          label: "Manual Highlight",
          emoji: "🎨",
        };
        addQuote(slot, text, reason, linkInfo.pageLabel, linkInfo.linkUrl);
        i = j - 1;
        continue;
      }

      // 3. Inline Taxonomy Note-Taker spans, marks, and colored underlines
      if (!line.includes("<span") && !line.includes("<mark") && !line.includes("<u ")) continue;
      for (const pat of inlinePatterns) {
        pat.re.lastIndex = 0;
        let m;
        while ((m = pat.re.exec(line)) !== null) {
          const attr = m[1] || "";
          const inner = m[2] || "";
          const text = stripTags(inner);
          if (!text) continue;
          let slot = null;
          let fallbackHex = "";
          if (pat.isMark) {
            const markCls = attr.split(/\s+/).find((c) => c.startsWith("hl-")) || "";
            if (!markCls) continue;
            slot = matchHexToActiveSlot("", markCls, slots);
          } else {
            fallbackHex = parseColorHexLoose(attr);
            if (!fallbackHex) continue;
            slot = matchHexToActiveSlot(fallbackHex, "", slots);
          }
          const trailing = line.slice(m.index + m[0].length, m.index + m[0].length + 260);
          const linkInfo = extractInlineLinkAndPage(inner + " " + trailing, fallbackLinkUrl);
          addQuote(
            slot || {
              num: "custom",
              hex: fallbackHex || "#64748B",
              name: fallbackHex || "Highlight",
              label: "Manual Highlight",
              emoji: "🎨",
            },
            text,
            "",
            linkInfo.pageLabel,
            linkInfo.linkUrl
          );
        }
      }
    }

    // Preserve active taxonomy order, with custom colors at the end
    const order = slots.map((s) => String(s.num));
    return [...groupsMap.values()]
      .map(({ _seen, ...rest }) => rest)
      .sort((a, b) => {
        const ia = order.indexOf(String(a.slot.num));
        const ib = order.indexOf(String(b.slot.num));
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return String(a.slot.name).localeCompare(String(b.slot.name));
      });
  }

  return {
    VISUAL_BOOK_THEMES,
    ATELIER_THEME_IDS,
    normalizeThemeName,
    ensureContrast,
    validHex,
    hexToRgb,
    rgbToHex,
    mixHex,
    relativeLuminance,
    contrastRatio,
    getCanvasTheme,
    computeSlotPalette,
    measureLineWidth,
    wrapText,
    wrapTextToWidth,
    measureTextBlock,
    measureBoxHeight,
    computeContentHash,
    extractGeneratedHash,
    isUntouchedAutoGenerated,
    normalizeExcalidrawLink,
    renderVisualBookFile,
    renderVisualBoardSVG,
    renderVisualBookPDF,
    renderSlideDeckPDF,
    renderSlideDeckMarpMD,
    buildVisualBookFromPlan,
    extractMarkdownHighlightsForOfflineBook,
    matchHexToActiveSlot,
    parseColorHexLoose,
  };
});

  return module.exports;
})();

/* Taxonomy PDF Triage for Obsidian (MIT)
 *
 * Optional AI first pass that proposes taxonomy-colored highlights for PDFs,
 * keeps only quotes verified verbatim against the PDF text layer, builds
 * colored visual summary callout cards, and generates native Excalidraw
 * Visual Books (.excalidraw.md). Pure Web + Obsidian APIs (Desktop & Mobile).
 */
/* global TriageCore, VisualBookCore */
"use strict";

const {
  Plugin,
  Notice,
  Modal,
  PluginSettingTab,
  Setting,
  FuzzySuggestModal,
  TFile,
  TFolder,
  MarkdownView,
  requestUrl,
  loadPdfJs,
  normalizePath,
} = require("obsidian");

const SECRET_IDS = {
  gemini: "taxonomy-pdf-triage-gemini",
  anthropic: "taxonomy-pdf-triage-anthropic",
  openai: "taxonomy-pdf-triage-openai",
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
  saveBatchReportMd: true,
  exportLiteratureMatrix: true,
  hydrateFrontmatter: true,
  enableReadingTiers: true,
  exportAdvisorBriefHtml: false,
  exportDefenseQADeck: false,
  // User-defined Research Objectives / Project Lenses (opt-in, empty by default)
  researchProfiles: [],
  activeResearchProfileId: "",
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
    } = {}
  ) {
    super(app);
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
    this.modalEl?.addClass("tpt-source-picker-modal");

    const head = contentEl.createDiv({ cls: "tpt-picker-head" });
    head.createEl("h3", { text: this.modalTitle });
    if (this.objectiveName) {
      head.createSpan({ cls: "tpt-picker-obj-badge", text: `Objective: ${this.objectiveName}` });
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
        const fb = fWrap.createEl("button", {
          cls: `tpt-picker-filter-pill${tab.id === this.activeFilter ? " is-active" : ""}`,
          text: tab.label,
        });
        if (tab.tip) setObsTip(fb, tab.tip);
        fb.addEventListener("click", () => {
          this.activeFilter = tab.id;
          for (const entry of this.filterBtnEls) {
            entry.el.toggleClass("is-active", entry.id === this.activeFilter);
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
      const items = await this.onSearch(String(q || "").trim(), this.activeFilter);
      if (seq !== this.searchSeq) return;
      this.visibleItems = Array.isArray(items) ? items : [];
      for (const it of this.visibleItems) this.itemById.set(it.id, it);
      this.lastAnchorIdx = -1;
      this.renderList();
    } catch (e) {
      if (seq !== this.searchSeq) return;
      this.setStatus(`Search failed: ${e?.message || e}`, true);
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

class ObjectivesGuideModal extends Modal {
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    const guide = TriageCore.RESEARCH_OBJECTIVES_GUIDE;
    contentEl.createEl("h3", { text: `🎯 ${guide.title}` });
    for (const sec of guide.sections || []) {
      const box = contentEl.createDiv({ cls: "tpt-guide-section" });
      box.createEl("h4", { text: sec.heading });
      box.createDiv({ cls: "tpt-guide-body", text: sec.body });
    }
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    actions.createEl("button", { text: "Close", cls: "mod-cta" }).addEventListener("click", () => this.close());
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
    contentEl.createEl("h3", { text: this.modalTitle });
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
    contentEl.createEl("h3", { text: this.modalTitle });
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
    const a = this.audit || {};
    const healthy = a.ok === true || a.status === "healthy";
    const bodyCov = a.bodyCovered ?? a.coveredBodyPages ?? 0;
    const covPct = Math.round(a.bodyCoveragePct ?? a.coveragePct ?? 0);
    const maxGap = a.maxGap ?? a.longestGapPages ?? 0;
    const topSlot = a.dominantSlot || a.topSlot || "";
    const topSlotPct = a.dominantPct ?? a.topSlotPct;
    contentEl.createEl("h3", { text: `Self-Audit Health — ${this.docTitle}` });
    const lines = [
      `Status: ${a.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks flagged")}`,
      `Verified: ${a.verified || 0} · Skipped: ${a.skipped || 0} · Verbatim Precision: ${a.precisionPct != null ? a.precisionPct + "%" : "n/a"}`,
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
    const pre = contentEl.createEl("pre", { cls: "tpt-err-pre", text });
    pre.setAttribute("tabindex", "0");
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    actions.createEl("button", { text: "Copy Report" }).addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        new Notice("Copied self-audit details to clipboard.");
      } catch (_) {}
    });
    actions.createEl("button", { text: "Close", cls: "mod-cta" }).addEventListener("click", () => this.close());
  }
}

class QuickStartModal extends Modal {
  constructor(app, plugin = null) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "🧠 Taxonomy PDF Triage — 60-Second Quick Start" });
    const sections = [
      [
        "1. Instant Zero-Download Live Playground",
        "Click '🧪 Try 60-Second Live Playground' below to open a temporary CC-BY 4.0 sandbox note pre-loaded with 3 short academic paragraphs so you can test Alt+1..9 coding, ✨ AI Zing, Offline Visual Books, and collector themes right now — zero downloads or API key required for offline visuals.",
      ],
      [
        "2. Two-Pass Verbatim Workflow",
        "Pass 1 reads each PDF chunk-by-chunk and verifies every quote verbatim against the PDF text layer using your active color taxonomy. Pass 2 synthesizes structured colored callouts, color-coded 🎯 Why It Matters blocks for each checked Research Objective, and Excalidraw / Shareable PDF Visual Books.",
      ],
      [
        "3. Visual Book Layouts & Collector Atelier Themes",
        "• Scholarly Bento: Multi-column grid of color-coded cards — great for fast scanning.\n• Concept Hub: Central thesis hub with radial spokes — great for theory & conceptual mapping.\n• Research Flow: Left-to-right pipeline (Context → Methods → Findings → Gaps) — great for empirical studies.\n• Seminar Slide Deck (16:9): Paginated 5-slide committee presentation PDF + Marp / Obsidian Slides .md.\n• Scholar Easter Egg (Epoché!): Press Alt+Shift+E (or rapid-click ✨ 5×) to unlock 4 collector Atelier themes (1890s Cyanotype, Illuminated Parchment, Swiss Bauhaus, Obsidian Synthwave).",
      ],
      [
        "4. Execution Controls (Pacing, 🎯 Re-Synthesize & Focus Chime)",
        "• Pacing: Pause inserted between consecutive PDFs to avoid cloud API rate limits (HTTP 429). Use 0s for local Ollama models, 2s+ for Gemini or Claude.\n• 🎯 Re-Synthesize: Reuse existing verified highlights and rebuild ONLY the Summary Note & Visual Books with updated Objectives or a different Model in seconds.\n• Studio Focus Chime: Click the ✅ COMPLETE badge after a batch (or toggle in Settings) for a gentle WebAudio Rhodes pentatonic chime when background runs finish.",
      ],
      [
        "5. 5 Built-In Discipline Methodology Presets",
        "Click '📚 Browse Discipline Presets…' to load ready-made 9-slot codebooks + 2 pre-primed Research Objectives for Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, or Biomedical synthesis.",
      ],
    ];
    for (const [heading, body] of sections) {
      contentEl.createEl("h4", { text: heading });
      contentEl.createDiv({ cls: "tpt-modal-desc tpt-preline", text: body });
    }
    const linkRow = contentEl.createDiv({ cls: "tpt-modal-desc" });
    const relLink = linkRow.createEl("a", {
      text: "📦 Open CC-BY PDF Starter Pack & Walkthrough Video (Shared Companion Releases)",
      href: "https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest",
    });
    relLink.setAttribute("target", "_blank");
    relLink.setAttribute("rel", "noopener noreferrer");
    const acts = contentEl.createDiv({ cls: "tpt-modal-actions" });
    if (this.plugin) {
      const presetBtn = acts.createEl("button", { text: "📚 Browse Discipline Presets…" });
      presetBtn.addEventListener("click", () => {
        this.close();
        this.plugin.openDisciplinePresetsModal();
      });
      const playBtn = acts.createEl("button", { text: "🧪 Try 60-Second Live Playground" });
      playBtn.addEventListener("click", async () => {
        this.close();
        await this.plugin.launchLivePlayground();
      });
    }
    acts.createEl("button", { cls: "mod-cta", text: "Got It" }).addEventListener("click", () => this.close());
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
    contentEl.createEl("h2", { text: "📚 Curated Discipline Methodology Presets" });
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
        const chip = slotsRow.createSpan({ cls: "tpt-preset-slot-chip" });
        const dot = chip.createSpan({ cls: "tpt-preset-slot-dot" });
        setCssVar(dot, "--tpt-swatch-color", s.hex || "#FFD400");
        chip.createSpan({ text: `${s.num}. ${s.name}` });
        setObsTip(chip, `${s.hex} — ${s.label || s.name}`);
      }

      const objsRow = card.createDiv({ cls: "tpt-preset-objs" });
      for (const obj of pack.objectives || []) {
        const oChip = objsRow.createSpan({ cls: "tpt-preset-obj-chip" });
        const oDot = oChip.createSpan({ cls: "tpt-preset-slot-dot" });
        setCssVar(oDot, "--tpt-swatch-color", obj.color || "#FFD400");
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
      actRow.createEl("button", { text: "Import Full Pack", cls: "mod-cta" }).addEventListener("click", () => applyPack("both"));
      actRow.createEl("button", { text: "Objectives Only" }).addEventListener("click", () => applyPack("objectives"));
      actRow.createEl("button", { text: "Taxonomy Only" }).addEventListener("click", () => applyPack("palette"));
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
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "📂 Import Research Objective, Taxonomy Codebook, or Methodology Pack" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Load any saved Objective .md note, Taxonomy Codebook .md, Full Research Methodology Pack, Batch Triage Report, or raw JSON — from your vault or pasted below.",
    });

    const pickRow = contentEl.createDiv({ cls: "tpt-profile-actions" });
    const pickBtn = pickRow.createEl("button", { text: "📄 Pick Vault .md Note…" });
    const presetGalleryBtn = pickRow.createEl("button", { text: "📚 Browse 5 Discipline Presets…" });
    presetGalleryBtn.addEventListener("click", () => {
      const doneCb = this.onComplete;
      this.close();
      this.plugin.openDisciplinePresetsModal(doneCb);
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = "Paste Research Objective Markdown, Taxonomy Codebook Markdown, Full Methodology Pack, or JSON — or click '📄 Pick Vault .md Note…' above…";

    const statusEl = contentEl.createDiv({ cls: "tpt-modal-desc" });
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });

    const renderButtons = () => {
      actions.empty();
      actions.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());

      let parsed = null;
      const raw = ta.value.trim();
      if (raw) {
        try {
          parsed = TriageCore.parseMethodologyPack(raw);
        } catch (_) {
          parsed = null;
        }
      }
      const hasObj = Boolean(parsed && parsed.objectives && parsed.objectives.length);
      const hasPal = Boolean(parsed && parsed.palette && parsed.palette.slots && parsed.palette.slots.length);

      if (hasObj && hasPal) {
        statusEl.setText(
          `Detected ${parsed.objectives.length} Research Objective(s) AND ${parsed.palette.slots.length} Taxonomy Color Slot(s) (${parsed.kind}).`
        );
        const doImp = async (scope) => {
          try {
            await this.plugin.importMethodologyText(raw, { scope });
            if (this.onComplete) this.onComplete();
            this.close();
          } catch (e) {
            new Notice(`Import failed: ${e.message}`);
          }
        };
        actions.createEl("button", { text: "Taxonomy Only" }).addEventListener("click", () => doImp("palette"));
        actions.createEl("button", { text: "Objectives Only" }).addEventListener("click", () => doImp("objectives"));
        actions.createEl("button", { text: "Import Both (Full Pack)", cls: "mod-cta" }).addEventListener("click", () => doImp("both"));
      } else {
        if (hasObj) statusEl.setText(`Detected ${parsed.objectives.length} Research Objective(s) (${parsed.kind}).`);
        else if (hasPal) statusEl.setText(`Detected ${parsed.palette.slots.length} Taxonomy Color Slot(s) (${parsed.kind}).`);
        else statusEl.setText(raw ? "Unrecognized format — check Markdown block or JSON syntax." : "");

        const impBtn = actions.createEl("button", { text: "Import", cls: "mod-cta" });
        impBtn.disabled = !raw;
        impBtn.addEventListener("click", async () => {
          try {
            await this.plugin.importMethodologyText(ta.value, { scope: this.defaultScope });
            if (this.onComplete) this.onComplete();
            this.close();
          } catch (e) {
            new Notice(`Import failed: ${e.message}`);
          }
        });
      }
    };

    pickBtn.addEventListener("click", () => {
      const files = this.plugin.listMethodologyVaultNotes();
      new VaultNotePickerModal(this.app, files, async (file) => {
        const text = await this.app.vault.cachedRead(file);
        ta.value = text;
        renderButtons();
      }).open();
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
    contentEl.createEl("h3", { text: "Import Palette JSON" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Paste a shared { version: 1, slots: { ... } } Palette JSON exported from Taxonomy Note-Taker or Taxonomy PDF Triage.",
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = '{ "version": 1, "slots": { "1": { "hex": "#FFD400", "name": "Yellow", "label": "..." } } }';
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const applyBtn = actions.createEl("button", { text: "Import Palette", cls: "mod-cta" });
    applyBtn.addEventListener("click", async () => {
      try {
        const obj = JSON.parse(ta.value);
        await this.onImport(obj);
        this.close();
      } catch (e) {
        new Notice(`Import failed: ${e.message}`);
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
    contentEl.createEl("h3", { text: "Import Research Objectives JSON" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: "Paste a { version: 1, objectives: [ ... ] } JSON exported from Taxonomy PDF Triage (Obsidian or Zotero).",
    });
    const ta = contentEl.createEl("textarea", { cls: "tpt-import-textarea" });
    ta.placeholder = '{ "version": 1, "objectives": [{ "id": "p1", "name": "My Project", "objective": "...", "lenses": ["Methods", "Theory"] }] }';
    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const applyBtn = actions.createEl("button", { text: "Import Objectives", cls: "mod-cta" });
    applyBtn.addEventListener("click", async () => {
      try {
        const obj = JSON.parse(ta.value);
        await this.onImport(obj);
        this.close();
      } catch (e) {
        new Notice(`Import failed: ${e.message}`);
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
    contentEl.createEl("h3", { text: "Visual Book Has Local Edits" });
    contentEl.createDiv({
      cls: "tpt-modal-desc",
      text: `"${this.filePath}" already exists and appears to have manual edits (or was not created by Taxonomy PDF Triage). How would you like to proceed?`,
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
    contentEl.createEl("h3", { text: `🎨 Offline Visual Book — ${this.docTitle}` });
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
      const swatch = head.createSpan({ cls: "tpt-swatch" });
      setCssVar(swatch, "--tpt-swatch-color", g.slot.hex);
      head.createSpan({ text: `${g.slot.name} (${g.quotes.length})` });
      if (g.slot.label) card.createDiv({ cls: "tpt-slot-label", text: g.slot.label });
    }

    const fmtPanel = contentEl.createDiv({ cls: "tpt-vb-panel" });
    const exRow = fmtPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const exCheck = exRow.createEl("input", { type: "checkbox" });
    exCheck.checked = this.exportExcalidraw;
    exRow.createSpan({ text: "🎨 Generate Excalidraw Visual Book (.excalidraw.md)" });

    const pdfRow = fmtPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const pdfCheck = pdfRow.createEl("input", { type: "checkbox" });
    pdfCheck.checked = this.exportPdf;
    pdfRow.createSpan({ text: "📄 Also export shareable PDF (.pdf)" });

    const keyRow = fmtPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const keyCheck = keyRow.createEl("input", { type: "checkbox" });
    keyCheck.checked = this.includeTaxonomyKey;
    keyRow.createSpan({ text: "🎨 Include Color Taxonomy Key card" });

    if (!this.hasExcalidraw) {
      fmtPanel.createDiv({
        cls: "tpt-vb-hint",
        text: "Excalidraw plugin not detected — PDF Visual Books open natively in Obsidian's built-in PDF viewer.",
      });
    }

    new Setting(contentEl)
      .setName("Canvas topology")
      .addDropdown((dd) =>
        dd
          .addOption("bento", "Scholarly Bento Dashboard")
          .addOption("radial", "Concept-Flow Hub (Mind-Map)")
          .addOption("flow", "Research Arc Storyboard (Horizontal Lanes)")
          .setValue(this.layout)
          .onChange((v) => {
            this.layout = v;
          })
      );

    new Setting(contentEl)
      .setName("Canvas theme")
      .addDropdown((dd) => {
        for (const [val, lbl] of this.themeOptions) {
          dd.addOption(val, lbl);
        }
        dd.setValue(this.theme).onChange((v) => {
          this.theme = v;
        });
      });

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
    onConfirm,
  }) {
    super(app);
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
    this.selectedProfileIds = new Set(
      this.researchProfiles.filter((p) => p.enabled !== false).map((p) => p.id)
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
    contentEl.createEl("h3", { text: `Taxonomy PDF Triage — ${this.docTitle}` });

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
      aBtn.addEventListener("click", () => new AuditDetailsModal(this.app, this.docTitle, a).open());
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

      const swatch = head.createSpan({ cls: "tpt-swatch" });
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

    new Setting(contentEl)
      .setName("Summary destination")
      .addDropdown((dd) => {
        dd.addOption("active", "Insert into active note");
        dd.addOption("companion", "Create companion note");
        dd.addOption("clipboard", "Copy to clipboard");
        if (!this.hasActiveNote) {
          const opt = dd.selectEl.querySelector('option[value="active"]');
          if (opt) opt.disabled = true;
        }
        dd.setValue(chosenDest);
        dd.onChange((v) => {
          chosenDest = v;
        });
      });

    const objSetting = new Setting(contentEl)
      .setName("Research objectives / project lenses")
      .setDesc("Check one or more objectives to generate color-coded 🎯 Why It Matters blocks (conceptual synthesis anchored to verified highlights).");
    if (this.onManageObjectives) {
      objSetting.addButton((b) =>
        b.setButtonText("⚙️ Manage / Create…").onClick(() => {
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
          });
        })
      );
    }
    if (this.onBrowsePresets) {
      objSetting.addButton((b) =>
        b.setButtonText("📚 Presets…").onClick(() => {
          const prevIds = new Set(this.researchProfiles.map((p) => p.id));
          this.onBrowsePresets((updated) => {
            this.researchProfiles = TriageCore.normalizeResearchProfiles(updated).filter((p) => !p.archived);
            for (const p of this.researchProfiles) {
              if (p.enabled !== false && !prevIds.has(p.id)) this.selectedProfileIds.add(p.id);
            }
            renderPreviewObjectives();
          });
        })
      );
    }
    objSetting.addButton((b) =>
      b.setButtonText("? Guide").onClick(() => {
        new ObjectivesGuideModal(this.app).open();
      })
    );

    const objBox = contentEl.createDiv({ cls: "tpt-obj-check-list" });
    const renderPreviewObjectives = () => {
      objBox.empty();
      if (!this.researchProfiles.length) {
        objBox.createDiv({
          cls: "tpt-modal-desc",
          text: "None configured yet — click “⚙️ Manage / Create…” to define frameworks or working constructs.",
        });
        return;
      }
      for (const p of this.researchProfiles) {
        const row = objBox.createDiv({ cls: "tpt-obj-check-row" });
        const cb = row.createEl("input", { type: "checkbox" });
        cb.checked = this.selectedProfileIds.has(p.id);
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedProfileIds.add(p.id);
          else this.selectedProfileIds.delete(p.id);
        });
        const sw = row.createSpan({ cls: "tpt-swatch" });
        setCssVar(sw, "--tpt-swatch-color", p.color || TriageCore.DEFAULT_OBJECTIVE_COLOR);
        const metaBits = [];
        if (p.lensEntries?.length) metaBits.push(`${p.lensEntries.length} lens${p.lensEntries.length === 1 ? "" : "es"}`);
        if (p.sources?.length) metaBits.push(`${p.sources.length} source${p.sources.length === 1 ? "" : "s"}`);
        if (p.contextBrief) metaBits.push("primed");
        const suffix = metaBits.length ? ` (${metaBits.join(", ")})` : "";
        row.createSpan({ text: `${p.name}${suffix}` });
      }
    };
    renderPreviewObjectives();

    // Excalidraw & Shareable PDF Visual Book controls
    const vbPanel = contentEl.createDiv({ cls: "tpt-vb-panel" });
    const vbRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const vbCheck = vbRow.createEl("input", { type: "checkbox" });
    vbCheck.checked = this.visualBookEnabled;
    vbRow.createSpan({ text: "🎨 Also generate Excalidraw Visual Book (.excalidraw.md)" });

    const pdfRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const pdfCheck = pdfRow.createEl("input", { type: "checkbox" });
    pdfCheck.checked = this.visualBookAlsoExportPdf;
    pdfRow.createSpan({ text: "📄 Also export shareable PDF (.pdf)" });

    const htmlBriefRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const htmlBriefCheck = htmlBriefRow.createEl("input", { type: "checkbox" });
    htmlBriefCheck.checked = this.exportAdvisorBriefHtml;
    htmlBriefRow.createSpan({ text: "🌐 Export Standalone HTML Brief (.html)" });
    setObsTip(htmlBriefRow, "Save a 100% offline OLED dark-mode interactive HTML brief (with slot filters, search, collapsible verbatim quotes, and zoomable SVG Visual Book) to share with advisors or co-authors");

    const qaRow = vbPanel.createDiv({ cls: "tpt-vb-toggle-row" });
    const qaCheck = qaRow.createEl("input", { type: "checkbox" });
    qaCheck.checked = this.exportDefenseQADeck;
    qaRow.createSpan({ text: "🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv)" });
    setObsTip(qaRow, "Generate verbatim-grounded Qualifying Exam / Defense / Viva Q&A cards (Obsidian Spaced Repetition #flashcards/triage .md + Anki .tsv) strictly anchored to surviving Pass 1 highlight IDs and printed page numbers");

    const docChecksRow = vbPanel.createDiv({ cls: "tpt-vb-controls" });
    const visKeyLbl = docChecksRow.createEl("label", { cls: "tpt-vb-control-group" });
    const visKeyCheck = visKeyLbl.createEl("input", { type: "checkbox" });
    visKeyCheck.checked = this.visualBookIncludeTaxonomyKey;
    visKeyLbl.createSpan({ text: "🎨 Color Key in Visuals" });

    const visBriefLbl = docChecksRow.createEl("label", { cls: "tpt-vb-control-group" });
    const visBriefCheck = visBriefLbl.createEl("input", { type: "checkbox" });
    visBriefCheck.checked = this.visualBookIncludeObjectiveBrief;
    visBriefLbl.createSpan({ text: "📋 Objective Brief in Visuals" });

    if (!this.hasExcalidraw) {
      vbPanel.createDiv({
        cls: "tpt-vb-hint",
        text: "Excalidraw plugin not detected — PDF Visual Books open natively in Obsidian's built-in PDF viewer.",
      });
    }

    let vbLayout = this.visualBookLayout;
    let vbTheme = this.visualBookTheme;

    const vbControls = vbPanel.createDiv({ cls: "tpt-vb-controls" });
    const layGrp = vbControls.createDiv({ cls: "tpt-vb-control-group" });
    layGrp.createSpan({ text: "Layout:" });
    const laySel = layGrp.createEl("select", { cls: "dropdown" });
    for (const [val, lbl] of [
      ["bento", "Scholarly Bento"],
      ["radial", "Concept Hub"],
      ["flow", "Research Flow"],
      ["slides", "🎞️ Seminar Slide Deck (16:9)"],
    ]) {
      const opt = laySel.createEl("option", { value: val, text: lbl });
      if (val === vbLayout) opt.selected = true;
    }
    laySel.addEventListener("change", () => {
      vbLayout = laySel.value;
    });

    const thmGrp = vbControls.createDiv({ cls: "tpt-vb-control-group" });
    thmGrp.createSpan({ text: "Theme:" });
    const thmSel = thmGrp.createEl("select", { cls: "dropdown" });
    for (const [val, lbl] of this.themeOptions) {
      const opt = thmSel.createEl("option", { value: val, text: lbl });
      if (val === vbTheme) opt.selected = true;
    }
    thmSel.addEventListener("change", () => {
      vbTheme = thmSel.value;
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
        includeSlots: [...this.selectedSlots],
        generateVisualBook: genEx,
        generatePdf: genPdf,
        exportAdvisorBriefHtml: htmlBriefCheck.checked,
        exportDefenseQADeck: qaCheck.checked,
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
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    const vbOnlyBtn = actions.createEl("button", {
      text: "🎨 Visual Book only",
    });
    vbOnlyBtn.disabled = !hasHighlights;
    vbOnlyBtn.addEventListener("click", async () => {
      vbOnlyBtn.disabled = true;
      await this.onConfirm(payloadFor("visual-book-only", true));
      this.close();
    });

    const summaryOnlyBtn = actions.createEl("button", {
      text: "Build colored summary only (no PDF highlights)",
    });
    summaryOnlyBtn.disabled = !hasHighlights;
    summaryOnlyBtn.addEventListener("click", async () => {
      summaryOnlyBtn.disabled = true;
      await this.onConfirm(payloadFor("summary", false));
      this.close();
    });

    const applyBtn = actions.createEl("button", {
      text: "Apply highlights + build colored summary",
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
    contentEl.createEl("h2", { text: "🎯 Research Objectives / Project Lenses" });
    this.editorWrap = contentEl.createDiv();
    const rerender = () => {
      this.editorWrap.empty();
      this.plugin.renderResearchObjectivesEditor(this.editorWrap, rerender);
    };
    rerender();

    const footer = contentEl.createDiv({ cls: "tpt-batch-footer" });
    footer.createSpan({
      cls: "tpt-modal-desc",
      text: "Changes save automatically and sync immediately to Batch & Preview.",
    });
    const doneBtn = footer.createEl("button", { cls: "mod-cta", text: "Done" });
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

    const head = contentEl.createDiv({ cls: "tpt-batch-head" });
    const titleWrap = head.createDiv({ cls: "tpt-batch-title-wrap" });
    this.headerTitleEl = titleWrap.createEl("h2", {
      text:
        this.opts.title ||
        `🧠 Taxonomy Triage (${targets.length} ${targets.length === 1 ? this.itemNoun : itemPlural})`,
    });
    this.headerDescEl = titleWrap.createDiv({
      cls: "tpt-modal-desc",
      text: allMarkdown
        ? "Sequential 1-by-1 Markdown semantic highlighting with verbatim verification, syntax-safe wrapping, self-audit, and reversible AI spans."
        : "Sequential 1-by-1 processing with verbatim verification, self-audit, retry backoff, scanned-PDF detection, and non-destructive Visual Book saving.",
    });

    // Live Provider & Model Switcher (auto-fetches local Ollama models & hides cloud presets when local)
    this.fetchedModelsByProvider = { gemini: [], anthropic: [], openai: [] };
    const swWrap = head.createDiv({ cls: "tpt-batch-switcher" });
    const sparkleBtn = swWrap.createEl("button", { cls: "tpt-mini-btn tpt-sparkle-btn", text: "✨" });
    setObsTip(sparkleBtn, "AI Triage Studio (Easter egg: rapid-click 5× or press Alt+Shift+E for Epoché!)");
    sparkleBtn.addEventListener("click", () => {
      this.plugin.recordSparkleClick(this.modalEl || this.contentEl, () => {
        if (typeof this.populateThemeSelect === "function") this.populateThemeSelect();
      });
    });
    const quickStartBtn = swWrap.createEl("button", { cls: "tpt-mini-btn tpt-help-btn", text: "? Quick Start" });
    setObsTip(quickStartBtn, "Open a plain-English 60-second walkthrough of the Live Playground, Pass 1 & 2, Visual Layouts, Pacing, and Presets");
    quickStartBtn.addEventListener("click", () => new QuickStartModal(this.app, this.plugin).open());

    this.provSel = swWrap.createEl("select");
    setObsTip(this.provSel, "Switch which AI provider processes this run (Gemini, Claude, or OpenAI-compatible / Local Ollama)");
    for (const [val, txt] of [
      ["gemini", "Gemini"],
      ["anthropic", "Claude"],
      ["openai", "OpenAI / Local"],
    ]) {
      const opt = this.provSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.modelSel = swWrap.createEl("select");
    setObsTip(this.modelSel, "Choose the active AI model (for local Ollama, only models installed on your machine are listed)");
    this.btnFetchModels = swWrap.createEl("button", { cls: "tpt-mini-btn", text: "↻" });
    setObsTip(this.btnFetchModels, "Refresh the live list of available models from your active provider (or installed Ollama models)");

    this.populateBatchModelSelect = async () => {
      const c = this.plugin.getLlmConfig();
      const prov = c.provider || "gemini";
      const isLocal = prov === "openai" && TriageCore.isLocalLLM(c);
      this.provSel.value = prov;
      this.modelSel.empty();
      const seen = new Set();
      const pushOpt = (id, label) => {
        const clean = String(id || "").trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        const o = this.modelSel.createEl("option", { text: label || clean });
        o.value = clean;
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
      this.modelSel.value = seen.has(nextCur) ? nextCur : (this.modelSel.options[0]?.value || "");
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
      if (this.delaySel) this.delaySel.value = TriageCore.isLocalLLM(c) ? "0" : "2000";
      if (this.statusLineEl) this.statusLineEl.setText(`Switched active provider to ${c.provider} · ${c.model}.`);
      if (c.provider === "openai" && TriageCore.isLocalLLM(c)) {
        fetchAndPopulate({ silent: true });
      }
    });
    this.modelSel.addEventListener("change", async () => {
      if (this.running) return;
      const m = this.modelSel.value;
      const prov = this.plugin.settings.provider || "gemini";
      if (prov === "gemini") this.plugin.settings.geminiModel = m;
      else if (prov === "anthropic") this.plugin.settings.anthropicModel = m;
      else this.plugin.settings.openaiModel = m;
      await this.plugin.saveSettings();
      if (this.statusLineEl) this.statusLineEl.setText(`Switched active model to ${prov} · ${m}.`);
    });
    this.btnFetchModels.addEventListener("click", () => fetchAndPopulate({ silent: false }));

    // Overall Progress & Green Completion Panel
    this.progPanelEl = contentEl.createDiv({ cls: "tpt-batch-prog-panel" });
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
        const pill = slotWrap.createEl("button", { cls: "tpt-cat-pill" });
        pill.type = "button";
        setCssVar(pill, "--tpt-pill-border", hex);
        const dot = pill.createSpan({ cls: "tpt-cat-dot" });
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
    this.selectedProfileIds = new Set(
      profiles.filter((p) => p && !p.archived && p.enabled !== false).map((p) => String(p.id || ""))
    );
    this.objCardEl = contentEl.createDiv({ cls: "tpt-batch-config tpt-objectives-card" });
    const objSub = this.objCardEl.createDiv({ cls: "tpt-batch-sub tpt-no-top-border" });
    const objHead = objSub.createDiv({ cls: "tpt-batch-prog-top" });
    const objLbl = objHead.createSpan({ cls: "tpt-profile-sublabel tpt-obj-kicker", text: "🎯 Research Objectives / Project Lenses" });
    setObsTip(objLbl, "Checked Research Objectives generate color-coded 'Why It Matters' synthesis blocks grounded in each paper's verified evidence");
    const objBtns = objHead.createDiv({ cls: "tpt-batch-qbtns" });
    this.btnPresetsObj = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "📚 Browse Discipline Presets…" });
    setObsTip(this.btnPresetsObj, "Browse 5 zero-PII starter Methodology Packs (Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, Biomedical)");
    this.btnPresetsObj.addEventListener("click", () => {
      const prevIds = new Set(TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles).map((p) => p.id));
      this.plugin.openDisciplinePresetsModal((updated) => {
        this.renderObjectivesChips(updated, { autoSelectNew: true, prevIds });
      });
    });
    this.btnManageObj = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "⚙️ Manage / Create / Import Objectives…" });
    setObsTip(this.btnManageObj, "Open the full Research Objectives editor to create, edit, duplicate, archive, export, or import frameworks and Methodology Packs");
    const guideBtn = objBtns.createEl("button", { cls: "tpt-mini-btn", text: "? Guide" });
    setObsTip(guideBtn, "Show a worked example explaining how Pass 1 highlights connect to Pass 2 Research Objective synthesis");
    guideBtn.addEventListener("click", () => new ObjectivesGuideModal(this.app).open());
    this.objWrapEl = objSub.createDiv({ cls: "tpt-batch-chips" });

    this.renderObjectivesChips = (list, { autoSelectNew = false, prevIds = null } = {}) => {
      const norm = TriageCore.normalizeResearchProfiles(list).filter((p) => !p.archived);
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
      if (!norm.length) {
        this.objWrapEl.createSpan({
          cls: "tpt-modal-desc",
          text: "None configured yet — click “⚙️ Manage / Create / Import Objectives…” to add frameworks or working constructs.",
        });
        return;
      }
      for (const p of norm) {
        const chip = this.objWrapEl.createEl("label", { cls: "tpt-batch-chip" });
        const cb = chip.createEl("input", { type: "checkbox" });
        cb.checked = this.selectedProfileIds.has(String(p.id || ""));
        cb.disabled = this.running;
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedProfileIds.add(String(p.id || ""));
          else this.selectedProfileIds.delete(String(p.id || ""));
        });
        const sw = chip.createSpan({ cls: "tpt-swatch" });
        setCssVar(sw, "--tpt-swatch-color", p.color || "#FFD400");
        const meta = [];
        const lCount = Array.isArray(p.lensEntries) ? p.lensEntries.length : (Array.isArray(p.lenses) ? p.lenses.length : 0);
        if (lCount) meta.push(`${lCount}L`);
        if (p.contextBrief) meta.push("primed");
        chip.createSpan({ text: `${p.name || p.id}${meta.length ? ` (${meta.join(", ")})` : ""}` });
      }
    };
    this.renderObjectivesChips(profiles);
    this.btnManageObj.addEventListener("click", () => {
      const prevIds = new Set(TriageCore.normalizeResearchProfiles(this.plugin.settings.researchProfiles).map((p) => p.id));
      this.plugin.openResearchObjectivesModal((updated) => {
        this.renderObjectivesChips(updated, { autoSelectNew: true, prevIds });
      });
    });

    // Lower Control Deck directly above Start / Re-Synthesize (Outputs separated from Execution)
    this.cfgEl = contentEl.createDiv({ cls: "tpt-lower-deck" });

    const outDeck = this.cfgEl.createDiv({ cls: "tpt-deck-section tpt-deck-outputs" });
    this.outDeckLabelEl = outDeck.createDiv({
      cls: "tpt-deck-label",
      text: hasMarkdown ? "Markdown Coding Style & Visual Outputs" : "Outputs & Visual Book Style",
    });

    // Always build Markdown Coding Style deck (shown dynamically whenever >=1 Markdown note is in the queue!)
    this.mdStyleSectionEl = outDeck.createDiv({ cls: "tpt-md-style-deck" });
    this.mdStyleSectionEl.hidden = !hasMarkdown;
    {
      const mdRow = this.mdStyleSectionEl.createDiv({ cls: "tpt-batch-cfg-row tpt-md-style-row" });
      const stLbl = mdRow.createEl("label", { cls: "tpt-batch-field" });
      setObsTip(stLbl, "How AI semantic highlights are styled directly inside Markdown notes");
      stLbl.createSpan({ text: "Style: " });
      this.mdStyleSel = stLbl.createEl("select");
      for (const [val, txt] of [
        ["layered", "✨ Layered (Highlight + Underline)"],
        ["highlight", "🖍️ Highlights"],
        ["text", "🎨 Text Color"],
        ["underline", "🖊️ Underlines"],
      ]) {
        const opt = this.mdStyleSel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.mdStyleSel.value = this.plugin.settings.mdHighlightStyle || "layered";

      const layModeLbl = mdRow.createEl("label", { cls: "tpt-batch-field" });
      setObsTip(layModeLbl, "Same-Color underlines anchor phrases in the matching highlight color; Cross-Code underlines overlapping secondary categories in a contrasting color");
      layModeLbl.createSpan({ text: "Layered: " });
      this.mdLayeredSel = layModeLbl.createEl("select");
      for (const [val, txt] of [
        ["same-color", "Same-Color Emphasis"],
        ["cross-code", "Cross-Category Dual-Code"],
      ]) {
        const opt = this.mdLayeredSel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.mdLayeredSel.value = this.plugin.settings.mdLayeredMode || "same-color";
      const syncMdLayerVis = () => {
        layModeLbl.hidden = this.mdStyleSel.value !== "layered";
      };
      this.mdStyleSel.addEventListener("change", syncMdLayerVis);
      syncMdLayerVis();

      const denLbl = mdRow.createEl("label", { cls: "tpt-batch-field" });
      setObsTip(denLbl, "Controls how much of each paragraph is highlighted (prevents rainbow walls of color)");
      denLbl.createSpan({ text: "Density: " });
      this.mdDensitySel = denLbl.createEl("select");
      for (const [val, txt] of [
        ["sparse", "Sparse (15–25%)"],
        ["balanced", "Balanced (30–45%)"],
        ["thorough", "Thorough (50–65%)"],
      ]) {
        const opt = this.mdDensitySel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.mdDensitySel.value = this.plugin.settings.mdHighlightDensity || "balanced";

      const tipLbl = mdRow.createEl("label", { cls: "tpt-batch-check" });
      setObsTip(tipLbl, "Embed AI category + rationale in each span's hover tooltip (title attribute) with zero visible prose clutter");
      this.mdTipCb = tipLbl.createEl("input", { type: "checkbox" });
      this.mdTipCb.checked = this.plugin.settings.mdIncludeTooltips !== false;
      tipLbl.createSpan({ text: "💬 Hover Rationales" });

      const layerManLbl = mdRow.createEl("label", { cls: "tpt-batch-check" });
      setObsTip(layerManLbl, "Allow AI coding to layer orthogonally (e.g., colored underline over manual highlight, or highlight inside manual text color) without modifying or deleting your existing manual highlights");
      this.mdPermitLayerCb = layerManLbl.createEl("input", { type: "checkbox" });
      this.mdPermitLayerCb.checked = !!this.plugin.settings.mdPermitLayering;
      layerManLbl.createSpan({ text: "🔀 Layer Over Manual" });

      // Live Visual Sample Preview reflecting Style / Layered / Density with active palette colors
      const sampleBox = this.mdStyleSectionEl.createDiv({ cls: "tpt-md-sample-box" });
      const sampleHead = sampleBox.createDiv({ cls: "tpt-md-sample-head" });
      const sampleText = sampleBox.createDiv({ cls: "tpt-md-sample-text" });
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
      const renderSamplePreview = () => {
        const st = this.mdStyleSel.value;
        const lm = this.mdLayeredSel.value;
        const den = this.mdDensitySel.value;
        const modeTag =
          st === "layered"
            ? lm === "cross-code"
              ? `✨ Layered · ⇄ Cross-Code · ${den}`
              : `✨ Layered · == Same-Color · ${den}`
            : `${st === "highlight" ? "🖍️ Highlights" : st === "text" ? "🎨 Text Color" : "🖊️ Underlines"} · ${den}`;
        sampleHead.setText(`LIVE STYLE PREVIEW — ${modeTag.toUpperCase()}`);
        sampleText.empty();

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

        sampleText.appendText("In this study, ");
        if (st === "layered") {
          const wrap = makeSpan(sampleText, "", slotA, "layered-base");
          wrap.appendText("provenance cues ");
          makeSpan(
            wrap,
            lm === "cross-code" ? "shape empirical trust" : "shape authenticity judgments",
            lm === "cross-code" ? slotB : slotA,
            "ul"
          );
          wrap.appendText(" across observers");
        } else {
          makeSpan(sampleText, "provenance cues shape authenticity judgments", slotA, st === "highlight" ? "hl" : st === "text" ? "text" : "ul");
        }

        if (den === "sparse") {
          sampleText.appendText(", while qualitative field studies remain under-explored.");
        } else if (den === "balanced") {
          sampleText.appendText(", while ");
          makeSpan(
            sampleText,
            "qualitative field studies remain scarce",
            slotC,
            st === "highlight" || st === "layered" ? "hl" : st === "text" ? "text" : "ul"
          );
          sampleText.appendText(" across domains.");
        } else {
          sampleText.appendText(" (");
          makeSpan(
            sampleText,
            "N = 240, p < .01",
            slotB,
            st === "text" ? "text" : st === "underline" ? "ul" : "hl"
          );
          sampleText.appendText("), yet ");
          makeSpan(
            sampleText,
            "longitudinal replication remains absent",
            slotC,
            st === "highlight" || st === "layered" ? "hl" : st === "text" ? "text" : "ul"
          );
          sampleText.appendText(".");
        }
      };
      this.mdStyleSel.addEventListener("change", renderSamplePreview);
      this.mdLayeredSel.addEventListener("change", renderSamplePreview);
      this.mdDensitySel.addEventListener("change", renderSamplePreview);
      renderSamplePreview();
    }

    const row2 = outDeck.createDiv({ cls: "tpt-batch-cfg-row" });
    const excLbl = row2.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(excLbl, "Generate an editable Excalidraw Visual Book canvas (.excalidraw.md) in your vault");
    this.excCb = excLbl.createEl("input", { type: "checkbox" });
    this.excCb.checked = hasExcalidraw ? this.plugin.settings.visualBookEnabledInPreview !== false : false;
    excLbl.createSpan({ text: hasExcalidraw ? "🎨 Excalidraw (.excalidraw.md)" : "🎨 Excalidraw (plugin not installed)" });

    const pdfLbl = row2.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(pdfLbl, "Export a crisp, infinitely scalable single-page vector PDF Visual Book (.pdf) that opens natively in Obsidian");
    this.pdfCb = pdfLbl.createEl("input", { type: "checkbox" });
    this.pdfCb.checked = !hasExcalidraw ? true : !!this.plugin.settings.visualBookAlsoExportPdf;
    pdfLbl.createSpan({ text: "📄 Shareable PDF (.pdf)" });

    const layField = row2.createDiv({ cls: "tpt-batch-field tpt-layout-field" });
    const layTxt = layField.createSpan({ text: "Layout:" });
    setObsTip(layTxt, "Hover or click 👁 to visually preview Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck");
    this.layoutSel = layField.createEl("select");
    setObsTip(this.layoutSel, "Choose Visual Book diagram layout: Scholarly Bento (grid), Concept Hub (radial), Research Flow (pipeline), or 16:9 Seminar Slide Deck");
    for (const [val, txt] of [
      ["bento", "Scholarly Bento"],
      ["radial", "Concept Hub"],
      ["flow", "Research Flow"],
      ["slides", "🎞️ Seminar Slide Deck (16:9)"],
    ]) {
      const opt = this.layoutSel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.layoutSel.value = this.plugin.settings.visualBookLayout || "bento";
    const eyeBtn = layField.createEl("button", { cls: "tpt-mini-btn tpt-eye-btn", text: "👁" });
    setObsTip(eyeBtn, "Hover or click to preview Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck layouts");
    const layoutPop = layField.createDiv({ cls: "tpt-layout-popover" });
    layoutPop.hidden = true;
    this.bindLayoutPreviewPopover(layField, layoutPop, eyeBtn);

    const thmLbl = row2.createEl("label", { cls: "tpt-batch-field" });
    setObsTip(thmLbl, "Choose Auto, Dark, Light, or unlocked Atelier Collector themes for Visual Books");
    thmLbl.createSpan({ text: "Theme: " });
    this.themeSel = thmLbl.createEl("select");
    this.populateThemeSelect = () => {
      if (!this.themeSel) return;
      const cur = this.themeSel.value || this.plugin.settings.visualBookTheme || "auto";
      this.themeSel.empty();
      const opts = this.plugin.getVisualBookThemeOptions({ shortAuto: true, currentTheme: cur });
      const valid = new Set(opts.map(([v]) => v));
      for (const [val, txt] of opts) {
        const opt = this.themeSel.createEl("option", { text: txt });
        opt.value = val;
      }
      this.themeSel.value = valid.has(cur) ? cur : "auto";
    };
    this.populateThemeSelect();

    const rowDocs = outDeck.createDiv({ cls: "tpt-batch-cfg-row" });
    const visKeyLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(visKeyLbl, "Embed a compact Color Taxonomy Key legend card inside generated Visual Books");
    this.visKeyCb = visKeyLbl.createEl("input", { type: "checkbox" });
    this.visKeyCb.checked = !!this.plugin.settings.visualBookIncludeTaxonomyKey;
    visKeyLbl.createSpan({ text: "🎨 Color Key in Visuals" });

    const visBriefLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(visBriefLbl, "Embed your Research Objective framework brief card inside generated Visual Books");
    this.visBriefCb = visBriefLbl.createEl("input", { type: "checkbox" });
    this.visBriefCb.checked = !!this.plugin.settings.visualBookIncludeObjectiveBrief;
    visBriefLbl.createSpan({ text: "📋 Objective Brief in Visuals" });

    const repLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(repLbl, "Automatically save a Full Batch Triage Run Report (.md) with model details, Self-Audit table, PRISMA scorecard, and reloadable Methodology Pack");
    this.saveReportCb = repLbl.createEl("input", { type: "checkbox" });
    this.saveReportCb.checked = this.plugin.settings.saveBatchReportMd !== false;
    repLbl.createSpan({ text: "📊 Save Triage Report (.md)" });

    const matLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(matLbl, "Emit Living Literature Matrix (.csv + Obsidian .base database) and vector PRISMA Screening Summary (.svg) in _Triage_Reports/");
    this.exportMatrixCb = matLbl.createEl("input", { type: "checkbox" });
    this.exportMatrixCb.checked = this.plugin.settings.exportLiteratureMatrix !== false;
    matLbl.createSpan({ text: "🗂️ Literature Matrix (.base/.csv) + PRISMA SVG" });

    const fmLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(fmLbl, "Non-destructively upsert tpt_reading_tier, tpt_thesis, tpt_methods, tpt_findings_count, tpt_open_gaps & tpt_lens_alignment into note YAML frontmatter");
    this.hydrateFmCb = fmLbl.createEl("input", { type: "checkbox" });
    this.hydrateFmCb.checked = this.plugin.settings.hydrateFrontmatter !== false;
    fmLbl.createSpan({ text: "🏷️ Hydrate Frontmatter" });

    const htmlBriefLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(htmlBriefLbl, "Save a 100% offline OLED dark-mode interactive Advisor / Committee HTML Brief (.html) with clickable slot filter pills, live search, PRISMA summary, and zoomable embedded SVG Visual Book");
    this.exportHtmlBriefCb = htmlBriefLbl.createEl("input", { type: "checkbox" });
    this.exportHtmlBriefCb.checked = !!this.plugin.settings.exportAdvisorBriefHtml;
    htmlBriefLbl.createSpan({ text: "🌐 Export Standalone HTML Brief (.html)" });

    const qaLbl = rowDocs.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(qaLbl, "Generate verbatim-grounded Qualifying Exam / Defense / Viva Q&A Deck (Obsidian Spaced Repetition .md + Anki .tsv) strictly anchored to surviving Pass 1 highlight IDs and page citations");
    this.exportDefenseQACb = qaLbl.createEl("input", { type: "checkbox" });
    this.exportDefenseQACb.checked = !!this.plugin.settings.exportDefenseQADeck;
    qaLbl.createSpan({ text: "🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv)" });

    const runDeck = this.cfgEl.createDiv({ cls: "tpt-deck-section tpt-deck-run" });
    runDeck.createDiv({ cls: "tpt-deck-label", text: "Run Execution" });
    const row1 = runDeck.createDiv({ cls: "tpt-batch-cfg-row" });

    const modeLbl = row1.createEl("label", { cls: "tpt-batch-field" });
    setObsTip(modeLbl, "Choose whether to run full Pass 1 + Pass 2, fast Pass 2 Re-Synthesize (reusing existing quotes), Summary only, or Visuals only");
    modeLbl.createSpan({ text: "Mode: " });
    this.modeSel = modeLbl.createEl("select");
    this.rebuildModeOptions(this.opts.modeHint || (allMarkdown ? "inline-only" : "summary+visuals"));
    this.modeSel.addEventListener("change", () => {
      const isResynth = this.modeSel.value === "resynthesize-objectives";
      if (this.skipCb && !this.running) this.skipCb.disabled = isResynth;
      this.updateQueueHeader();
    });

    const delayLbl = row1.createEl("label", { cls: "tpt-batch-field" });
    const delayTip = `Pause duration inserted between consecutive ${itemPlural} to avoid cloud API rate limits (HTTP 429). Use 0s for local Ollama, 2s+ for cloud APIs.`;
    setObsTip(delayLbl, delayTip);
    delayLbl.createSpan({ text: "Pacing: " });
    this.delaySel = delayLbl.createEl("select");
    setObsTip(this.delaySel, delayTip);
    for (const [val, txt] of [
      ["0", "0s (Local / Ollama)"],
      ["1000", `1s between ${itemPlural}`],
      ["2000", `2s between ${itemPlural} (Cloud)`],
      ["4000", "4s (Conservative)"],
    ]) {
      const opt = this.delaySel.createEl("option", { text: txt });
      opt.value = val;
    }
    this.delaySel.value = TriageCore.isLocalLLM(cfg) ? "0" : "2000";

    const skipLbl = row1.createEl("label", { cls: "tpt-batch-check" });
    setObsTip(skipLbl, "When checked, full runs skip files that already have AI highlights, triage summaries, or visuals. Uncheck to re-run, or click 🎯 Re-Synthesize.");
    this.skipCb = skipLbl.createEl("input", { type: "checkbox" });
    this.skipCb.checked = true;
    this.skipLblTextEl = skipLbl.createSpan({ text: allMarkdown ? "⏭ Skip already-triaged notes" : hasMarkdown ? "⏭ Skip already-triaged files" : "⏭ Skip already-triaged PDFs" });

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

    this.btnOpenMatrix = leftActs.createEl("button", { text: "🗂️ Open Matrix (.base)" });
    this.btnOpenMatrix.hidden = true;
    this.lastSavedBasePath = "";
    this.btnOpenMatrix.addEventListener("click", async () => {
      if (this.lastSavedBasePath) {
        await this.app.workspace.openLinkText(this.lastSavedBasePath, "", true);
      }
    });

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
      try {
        const res = await this.plugin.runInteractiveClearAllTriage(
          checkedRows.map((r) => r.target.file),
          `${checkedRows.length} selected queue ${this.itemNoun}${checkedRows.length === 1 ? "" : "s"}`
        );
        if (res && !res.cancelled) {
          for (const r of checkedRows) {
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
              : `No untouched AI triage outputs found for ${checkedRows.length} selected ${this.itemNoun}(s).`
          );
          this.updateQueueHeader();
        }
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
    if (t.kind === "markdown") {
      const mdPill = top.createSpan({ cls: "tpt-batch-badge tpt-badge-md", text: "MD" });
      setObsTip(mdPill, "Markdown note");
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
      if (rec.auditInfo) new AuditDetailsModal(this.app, t.file.basename, rec.auditInfo).open();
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
        m.contentEl.createEl("h3", { text: `Batch Error Details — ${info.title}` });
        const pre = m.contentEl.createEl("pre", { cls: "tpt-err-pre", text: report });
        pre.setAttribute("tabindex", "0");
        const acts = m.contentEl.createDiv({ cls: "tpt-modal-actions" });
        acts.createEl("button", { text: "Copy Error Details" }).addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(report);
            new Notice("Copied batch error details to clipboard.");
          } catch (_) {}
        });
        acts.createEl("button", { cls: "mod-cta", text: "Close" }).addEventListener("click", () => m.close());
      };
      m.open();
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
          text: 'Queue is empty. Click "+ Add to Triage…" above to add PDFs, Markdown notes, or folders.',
        });
      }
      this.syncQueueCapabilities();
    });
    this.rows.push(rec);
    return rec;
  }

  rebuildModeOptions(preferredVal) {
    if (!this.modeSel) return;
    const prev = preferredVal || this.modeSel.value;
    this.modeSel.empty();
    const modeOptions = this.hasMarkdown
      ? [
          ["inline-only", "✨ Inline Markdown Highlights Only (Zing Notes)"],
          ["inline+summary", "✨ Inline Highlights + Summary Callout / Visuals"],
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
        ]
      : [
          ["summary+visuals", "Summary Note + Visual Book(s)"],
          ["resynthesize-objectives", "🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Summary Highlights)"],
          ["summary", "Summary Note Only"],
          ["visuals", "Visual Book(s) Only (No Summary Note)"],
        ];
    for (const [val, txt] of modeOptions) {
      const opt = this.modeSel.createEl("option", { text: txt });
      opt.value = val;
    }
    const valid = modeOptions.some(([v]) => v === prev);
    this.modeSel.value = valid ? prev : this.allMarkdown ? "inline-only" : "summary+visuals";
  }

  syncQueueCapabilities({ addedCount = 0 } = {}) {
    const targets = this.rows.map((r) => r.target);
    this.hasMarkdown = targets.some((t) => t.kind === "markdown");
    this.allMarkdown = targets.length > 0 && targets.every((t) => t.kind === "markdown");
    this.itemNoun = this.allMarkdown ? "note" : this.hasMarkdown ? "file" : "PDF";
    const itemPlural = this.allMarkdown ? "notes" : this.hasMarkdown ? "files" : "PDFs";

    if (this.mdStyleSectionEl) this.mdStyleSectionEl.hidden = !this.hasMarkdown;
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
        `🧠 Taxonomy Triage (${targets.length} ${targets.length === 1 ? this.itemNoun : itemPlural})`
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
    const pdfs = this.plugin.collectAllVaultPdfs().sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));
    const mds = this.app.vault
      .getMarkdownFiles()
      .filter((f) => !/\.excalidraw\.md$/i.test(f.path))
      .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));

    const folderCounts = new Map();
    const bumpFolder = (file, kind) => {
      let cur = file.parent;
      while (cur && cur.path && cur.path !== "/") {
        let entry = folderCounts.get(cur.path);
        if (!entry) {
          entry = { folder: cur, pdfs: 0, mds: 0 };
          folderCounts.set(cur.path, entry);
        }
        if (kind === "pdf") entry.pdfs++;
        else entry.mds++;
        cur = cur.parent;
      }
    };
    for (const f of pdfs) bumpFolder(f, "pdf");
    for (const f of mds) bumpFolder(f, "md");
    const folderItems = [...folderCounts.values()]
      .sort((a, b) => a.folder.path.localeCompare(b.folder.path))
      .map(({ folder, pdfs: pN, mds: mN }) => {
        const parts = [];
        if (pN) parts.push(`${pN} PDF${pN === 1 ? "" : "s"}`);
        if (mN) parts.push(`${mN} note${mN === 1 ? "" : "s"}`);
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

    const existingIds = this.rows.map((r) => r.target.file.path);

    new MultiSelectContextSourceModal(this.app, {
      title: "➕ Add PDFs, Notes, or Folders to Triage Queue",
      placeholder: "Search vault PDFs, Markdown notes, or folders by name or path…",
      subtitleText:
        "Filter by All, PDFs, Notes (.md), or Folders. Select multiple items (Click, Ctrl/Cmd+Click, or Shift+Click) and click + Add Selected to queue them without closing.",
      attachedBadgeText: "✓ In Queue",
      attachedCountLabel: "in queue",
      emptyText: "No matching PDFs, Markdown notes, or folders found.",
      hintText: "Drag bottom-right corner of list to expand · Double-click any item to add immediately",
      commitVerb: "Added",
      commitTargetName: "Triage Queue",
      existingIds,
      filterTabs: [
        { id: "all", label: `All (${pdfItems.length + mdItems.length})`, tip: "Show all vault PDFs and Markdown notes" },
        { id: "pdf", label: `📄 PDFs (${pdfItems.length})`, tip: "Show only PDF documents (excludes generated Visual Book PDFs)" },
        { id: "md", label: `📝 Notes (.md) (${mdItems.length})`, tip: "Show only Markdown notes (excludes .excalidraw.md canvases)" },
        { id: "folder", label: `📁 Folders (${folderItems.length})`, tip: "Pick an entire folder to queue all PDFs and Markdown notes inside it" },
      ],
      onSearch: async (q, filterId) => {
        const terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
        let pool;
        if (filterId === "pdf") pool = pdfItems;
        else if (filterId === "md") pool = mdItems;
        else if (filterId === "folder") pool = folderItems;
        else {
          pool = [...pdfItems, ...mdItems].sort(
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
          if (ext !== "pdf" && ext !== "md") return;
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
    }).open();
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
    const isResynth = this.modeSel?.value === "resynthesize-objectives";
    const skipTriaged = !isResynth && !!this.skipCb?.checked;
    const effectiveNormal = skipTriaged ? untriaged : checked.length;

    const noun = this.itemNoun || "PDF";
    const plural = (n) => `${n} ${noun}${n === 1 ? "" : "s"}`;
    const extra = isResynth
      ? " (reusing existing highlights — Pass 2 synthesis only)"
      : skipTriaged && triaged > 0 && untriaged === 0
      ? ` (all ${triaged} already triaged — click 🎯 Re-Synthesize below or uncheck Skip)`
      : skipTriaged && triaged > 0
      ? ` (${untriaged} untriaged · ${triaged} triaged will be skipped)`
      : "";
    this.queueCountEl.setText(`Queue: ${checked.length} of ${this.rows.length} ${noun}(s) selected${extra}`);

    if (!this.running) {
      if (isResynth) {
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
      activeProfileCount: this.selectedProfileIds ? this.selectedProfileIds.size : 0,
    });
    this.preflightEl.setText(est.summaryText);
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

  buildLayoutSchematicSVG(layoutKey) {
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs = {}) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      return n;
    };
    const svg = mk("svg", { viewBox: "0 0 150 84", class: "tpt-layout-svg" });
    if (layoutKey === "bento") {
      svg.appendChild(mk("rect", { x: 6, y: 5, width: 138, height: 13, rx: 3, fill: "#263449", stroke: "#60a5fa", "stroke-width": 1 }));
      svg.appendChild(mk("rect", { x: 12, y: 9, width: 68, height: 4, rx: 2, fill: "#93c5fd" }));
      const cells = [
        [6, 22, 43, 21, "#FFD400"], [53, 22, 43, 21, "#F19837"], [100, 22, 44, 21, "#5FB236"],
        [6, 47, 43, 19, "#2EA8E5"], [53, 47, 43, 19, "#A28AE5"], [100, 47, 44, 19, "#E56EEE"],
      ];
      for (const [x, y, w, h, c] of cells) {
        svg.appendChild(mk("rect", { x, y, width: w, height: h, rx: 3, fill: "#1e2634", stroke: c, "stroke-width": 1.1 }));
        svg.appendChild(mk("circle", { cx: x + 6, cy: y + 6, r: 2.3, fill: c }));
        svg.appendChild(mk("rect", { x: x + 11, y: y + 4.5, width: w - 16, height: 3, rx: 1.5, fill: "#cbd5e1", opacity: 0.7 }));
        svg.appendChild(mk("rect", { x: x + 5, y: y + 11, width: w - 12, height: 2.2, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
      }
      svg.appendChild(mk("rect", { x: 6, y: 70, width: 138, height: 9, rx: 2.5, fill: "#2f2a15", stroke: "#eab308", "stroke-width": 1 }));
    } else if (layoutKey === "radial") {
      const cx = 75;
      const cy = 42;
      const nodes = [
        [24, 15, "#FFD400"], [75, 11, "#F19837"], [126, 15, "#5FB236"],
        [24, 69, "#2EA8E5"], [75, 73, "#A28AE5"], [126, 69, "#E56EEE"],
      ];
      for (const [nx, ny, c] of nodes) {
        svg.appendChild(mk("line", { x1: cx, y1: cy, x2: nx, y2: ny, stroke: c, "stroke-width": 1.2, opacity: 0.65 }));
      }
      for (const [nx, ny, c] of nodes) {
        svg.appendChild(mk("rect", { x: nx - 18, y: ny - 8, width: 36, height: 16, rx: 3.5, fill: "#1e2634", stroke: c, "stroke-width": 1.2 }));
        svg.appendChild(mk("circle", { cx: nx - 12, cy: ny, r: 2.2, fill: c }));
        svg.appendChild(mk("rect", { x: nx - 7, y: ny - 1.5, width: 20, height: 3, rx: 1.2, fill: "#cbd5e1", opacity: 0.75 }));
      }
      svg.appendChild(mk("rect", { x: cx - 22, y: cy - 11, width: 44, height: 22, rx: 6, fill: "#1e3a5f", stroke: "#38bdf8", "stroke-width": 1.6 }));
      svg.appendChild(mk("rect", { x: cx - 14, y: cy - 2, width: 28, height: 4, rx: 2, fill: "#e0f2fe" }));
    } else if (layoutKey === "slides") {
      // 16:9 widescreen slide frame with header accent, 2 panels, true-color dots, and 5-slide strip
      svg.appendChild(mk("rect", { x: 8, y: 5, width: 134, height: 60, rx: 4, fill: "#131b26", stroke: "#38bdf8", "stroke-width": 1.3 }));
      svg.appendChild(mk("rect", { x: 8, y: 5, width: 134, height: 4, rx: 1, fill: "#38bdf8" }));
      svg.appendChild(mk("rect", { x: 14, y: 13, width: 58, height: 4, rx: 1.5, fill: "#e2e8f0" }));
      svg.appendChild(mk("rect", { x: 118, y: 12, width: 18, height: 6, rx: 3, fill: "#1e3a5f", stroke: "#38bdf8", "stroke-width": 0.7 }));
      svg.appendChild(mk("rect", { x: 14, y: 22, width: 58, height: 35, rx: 3, fill: "#1e2634", stroke: "#5FB236", "stroke-width": 1.1 }));
      svg.appendChild(mk("circle", { cx: 20, cy: 28, r: 2.3, fill: "#5FB236" }));
      svg.appendChild(mk("rect", { x: 25, y: 26.5, width: 38, height: 3, rx: 1.2, fill: "#cbd5e1", opacity: 0.8 }));
      svg.appendChild(mk("rect", { x: 18, y: 35, width: 48, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.55 }));
      svg.appendChild(mk("rect", { x: 18, y: 42, width: 42, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
      svg.appendChild(mk("rect", { x: 78, y: 22, width: 58, height: 35, rx: 3, fill: "#1e2634", stroke: "#E56EEE", "stroke-width": 1.1 }));
      svg.appendChild(mk("circle", { cx: 84, cy: 28, r: 2.3, fill: "#E56EEE" }));
      svg.appendChild(mk("rect", { x: 89, y: 26.5, width: 38, height: 3, rx: 1.2, fill: "#cbd5e1", opacity: 0.8 }));
      svg.appendChild(mk("rect", { x: 82, y: 35, width: 48, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.55 }));
      svg.appendChild(mk("rect", { x: 82, y: 42, width: 40, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
      // 5 paginated thumbnail dots underneath
      const dotColors = ["#38bdf8", "#9933FF", "#5FB236", "#E56EEE", "#0D9488"];
      for (let i = 0; i < 5; i++) {
        svg.appendChild(mk("rect", { x: 18 + i * 24, y: 70, width: 18, height: 9, rx: 2, fill: i === 0 ? "#1e3a5f" : "#1e2634", stroke: dotColors[i], "stroke-width": 1 }));
      }
    } else {
      svg.appendChild(mk("rect", { x: 6, y: 5, width: 138, height: 11, rx: 3, fill: "#263449", stroke: "#60a5fa", "stroke-width": 1 }));
      const cols = [[6, "#999999"], [42, "#2EA8E5"], [78, "#5FB236"], [114, "#E56EEE"]];
      for (let i = 0; i < cols.length; i++) {
        const [x, c] = cols[i];
        svg.appendChild(mk("rect", { x, y: 22, width: 30, height: 41, rx: 3, fill: "#1e2634", stroke: c, "stroke-width": 1.2 }));
        svg.appendChild(mk("circle", { cx: x + 6, cy: 28, r: 2.3, fill: c }));
        svg.appendChild(mk("rect", { x: x + 10, y: 26.5, width: 16, height: 3, rx: 1, fill: "#cbd5e1", opacity: 0.75 }));
        svg.appendChild(mk("rect", { x: x + 4, y: 35, width: 22, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.5 }));
        svg.appendChild(mk("rect", { x: x + 4, y: 42, width: 19, height: 2.4, rx: 1, fill: "#94a3b8", opacity: 0.45 }));
        if (i < cols.length - 1) {
          const ax = x + 31;
          svg.appendChild(mk("line", { x1: ax, y1: 42, x2: ax + 9, y2: 42, stroke: "#38bdf8", "stroke-width": 1.4 }));
          svg.appendChild(mk("polygon", { points: `${ax + 10},42 ${ax + 6},39.5 ${ax + 6},44.5`, fill: "#38bdf8" }));
        }
      }
      svg.appendChild(mk("rect", { x: 6, y: 68, width: 138, height: 11, rx: 2.5, fill: "#2f2a15", stroke: "#eab308", "stroke-width": 1 }));
    }
    return svg;
  }

  bindLayoutPreviewPopover(field, pop, eyeBtn) {
    const specs = [
      { key: "bento", name: "Scholarly Bento", desc: "Structured multi-column grid of color-coded cards. Best for fast scanning & balanced summaries." },
      { key: "radial", name: "Concept Hub", desc: "Central thesis node radiating spokes to evidence clusters. Best for theory & conceptual mapping." },
      { key: "flow", name: "Research Flow", desc: "Left-to-right pipeline (Context → Methods → Findings → Gaps). Best for empirical studies." },
      { key: "slides", name: "Seminar Slide Deck", desc: "Paginated 5-slide 16:9 committee PDF + Marp Slides .md (Thesis, Methods, Findings, Gaps, Why It Matters)." },
    ];
    let hideTimer = null;
    const render = () => {
      const cur = this.layoutSel?.value || "bento";
      pop.empty();
      pop.createDiv({ cls: "tpt-layout-pop-title", text: "Visual Book Diagram Layouts (click any style to select)" });
      const grid = pop.createDiv({ cls: "tpt-layout-pop-grid" });
      for (const sp of specs) {
        const card = grid.createDiv({ cls: `tpt-layout-card${sp.key === cur ? " is-selected" : ""}` });
        card.appendChild(this.buildLayoutSchematicSVG(sp.key));
        card.createDiv({ cls: "tpt-layout-card-name", text: (sp.key === cur ? "✓ " : "") + sp.name });
        card.createDiv({ cls: "tpt-layout-card-desc", text: sp.desc });
        card.addEventListener("click", () => {
          if (this.running) return;
          if (this.layoutSel) this.layoutSel.value = sp.key;
          render();
          pop.hidden = true;
        });
      }
    };
    const show = () => {
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      render();
      pop.hidden = false;
    };
    const hideLater = () => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { pop.hidden = true; }, 180);
    };
    field.addEventListener("mouseenter", show);
    field.addEventListener("mouseleave", hideLater);
    pop.addEventListener("mouseenter", show);
    pop.addEventListener("mouseleave", hideLater);
    eyeBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (pop.hidden) show();
      else pop.hidden = true;
    });
    this.layoutSel.addEventListener("change", () => {
      if (!pop.hidden) render();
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
      if (typeof document !== "undefined" && typeof document.createElementNS === "function") {
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 360 44");
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("class", "tpt-milestone-svg");
        const path = document.createElementNS(NS, "path");
        path.setAttribute("d", "M 12 32 L 78 12 L 154 28 L 236 10 L 312 26 L 348 14");
        path.setAttribute("class", "tpt-milestone-path");
        svg.appendChild(path);
        for (const [cx, cy] of [[12, 32], [78, 12], [154, 28], [236, 10], [312, 26], [348, 14]]) {
          const star = document.createElementNS(NS, "circle");
          star.setAttribute("cx", String(cx));
          star.setAttribute("cy", String(cy));
          star.setAttribute("r", "2.4");
          star.setAttribute("class", "tpt-milestone-star");
          svg.appendChild(star);
        }
        this.completeBannerEl.appendChild(svg);
        if (typeof setTimeout === "function") {
          setTimeout(() => {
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

    let cfg;
    try {
      cfg = this.plugin.getLlmConfig();
      this.plugin.ensureLlmReady(cfg);
    } catch (e) {
      new Notice(e.message);
      this.statusLineEl.setText(e.message);
      return;
    }

    const mode = this.modeSel.value || (this.allMarkdown ? "inline-only" : "summary+visuals");
    const isResynth = mode === "resynthesize-objectives";
    const isInlineOnly = mode === "inline-only";
    const isInlineAndSummary = mode === "inline+summary";
    const delayMs = Math.max(0, Number(this.delaySel.value || 0) || 0);
    const skipTriaged = !isResynth && !!this.skipCb.checked;
    let genExc = !isInlineOnly && mode !== "summary" && !!this.excCb.checked;
    let genPdf = !isInlineOnly && mode !== "summary" && !!this.pdfCb.checked;
    if (mode === "visuals" && !genExc && !genPdf) {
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
    const includeSlots = [...this.selectedSlots];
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
    if (this.btnOpenMatrix) this.btnOpenMatrix.hidden = true;
    if (this.btnExportNotebookLM) this.btnExportNotebookLM.hidden = true;
    if (this.btnExportHtmlBrief) this.btnExportHtmlBrief.hidden = true;
    if (this.btnExportDefenseQA) this.btnExportDefenseQA.hidden = true;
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
                await this.plugin.hydrateNoteFrontmatter(mdFile, mRow);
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
            this.setRowState(r, "running", "🔄 Extracting…", "Reading PDF text layer via PDF.js", 10);
            const buf = await this.app.vault.readBinary(pdfFile);
            pages = await this.plugin.extractPagesFromBuffer(buf);
            const textCheck = TriageCore.hasExtractableText(pages);
            if (!textCheck.hasText) {
              this.totals.skipped++;
              this.totals.done++;
              this.setRowState(r, "skipped", "⏭ No Text", "No extractable text layer (scanned/image-only PDF — run OCR first)", 100);
              reportItems.push({ title: pdfFile.basename, status: "skipped", error: "No text layer", pagesScanned: pages.length, verified: 0, skipped: 0 });
              this.updateTotalsUI();
              this.setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
              continue;
            }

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
                { activeProfiles }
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
                TriageCore.callLLM(cfg, prompt, httpObsidian, {
                  isCancelled: () => this.cancelled,
                  onRetry: ({ attempt, maxRetries, delayMs, status }) => {
                    const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
                    this.setRowState(r, "running", `⏳ Retry ${attempt}/${maxRetries}`, `HTTP ${status || "net"} — waiting ${sec}s`, 30);
                  },
                }),
            });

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
            (wantAnyVisual && this.plugin.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0;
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
          if (mode !== "visuals") {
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
              await this.plugin.hydrateNoteFrontmatter(summaryNoteFile, mRow);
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
        pluginVersion: this.plugin.manifest?.version || "1.11.1",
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

      if (saveReportMd && processedCount > 0) {
        try {
          savedReportFile = await this.plugin.saveBatchTriageReportMarkdown(batchReportPayload);
          if (savedReportFile && this.btnOpenReport) {
            this.lastSavedReportPath = savedReportFile.path;
            this.btnOpenReport.hidden = false;
          }
        } catch (e) {
          console.warn("[Taxonomy PDF Triage] Failed saving batch report:", e);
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
          console.warn("[Taxonomy PDF Triage] Failed saving Advisor HTML Brief:", e);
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
          console.warn("[Taxonomy PDF Triage] Failed saving Defense Q&A Deck:", e);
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
          }
        } catch (e) {
          console.warn("[Taxonomy PDF Triage] Failed saving Literature Matrix / PRISMA SVG:", e);
        }
      }

      const noun = this.itemNoun || "PDF";
      const nounPlural = noun === "note" ? "notes" : noun === "file" ? "files" : "PDFs";
      const rptNote = [
        savedReportFile ? `Saved report: ${savedReportFile.path}` : "",
        savedHtmlBriefFile ? `HTML Brief: ${savedHtmlBriefFile.path}` : "",
        savedDefenseQAFiles?.mdFile ? `Q&A Deck: ${savedDefenseQAFiles.mdFile.path}` : "",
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
    const sparkleBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn tpt-sparkle-btn",
      text: "✨",
    });
    setObsTip(
      sparkleBtn,
      this.plugin.isAtelierUnlocked()
        ? "Atelier Collector Themes unlocked! (Click 5× or press Alt+Shift+E to shimmer)"
        : "Researcher Suite Studio (Easter egg: rapid-click 5× or press Alt+Shift+E for Epoché!)"
    );
    sparkleBtn.addEventListener("click", () => {
      this.plugin.recordSparkleClick(strip, () => this.display());
    });

    const syncBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn",
      text: "🔄 Sync Palette Across Suite",
    });
    setObsTip(syncBtn, "Synchronize your 9-slot semantic color palette across Note-Taker, PDF Triage, and Constellation");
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

    const qsBtn = acts.createEl("button", {
      type: "button",
      cls: "tpt-mini-btn tpt-help-btn",
      text: "? Quick Start",
    });
    qsBtn.addEventListener("click", () => {
      new QuickStartModal(this.app, this.plugin).open();
    });
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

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

    new Setting(containerEl)
      .setName("Provider")
      .setDesc("Choose Google Gemini, Anthropic Claude, or an OpenAI-compatible / local Ollama / LM Studio / OpenRouter / Groq endpoint.")
      .addDropdown((dd) =>
        dd
          .addOption("gemini", "Google Gemini API")
          .addOption("anthropic", "Anthropic Claude API")
          .addOption("openai", "OpenAI-compatible / Local Ollama / LM Studio / OpenRouter / Groq")
          .setValue(this.plugin.settings.provider)
          .onChange(async (v) => {
            this.plugin.settings.provider = v;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    if (this.plugin.settings.provider === "gemini") {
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
      new Setting(containerEl)
        .setName("Gemini model preset")
        .setDesc("Pick a recommended Gemini tier or fetch live models enabled on your API key.")
        .addDropdown((dd) => {
          for (const m of TriageCore.GEMINI_MODEL_PRESETS) dd.addOption(m.id, m.label);
          if (!isGemPreset) dd.addOption(curGem, `Custom (${curGem})`);
          dd.setValue(curGem).onChange(async (v) => {
            this.plugin.settings.geminiModel = v;
            await this.plugin.saveSettings();
            this.display();
          });
        })
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No compatible models returned by endpoint.");
              } else {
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
                ).open();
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
      new Setting(containerEl)
        .setName("Claude model preset")
        .addDropdown((dd) => {
          for (const m of TriageCore.ANTHROPIC_MODEL_PRESETS) dd.addOption(m.id, m.label);
          if (!isAnthPreset) dd.addOption(curAnth, `Custom (${curAnth})`);
          dd.setValue(curAnth).onChange(async (v) => {
            this.plugin.settings.anthropicModel = v;
            await this.plugin.saveSettings();
            this.display();
          });
        })
        .addButton((b) =>
          b.setButtonText("↻ Fetch models").onClick(async () => {
            b.setDisabled(true);
            try {
              const list = await this.plugin.fetchLiveModels();
              if (!list.length) {
                new Notice("No models returned by Anthropic API.");
              } else {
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
                ).open();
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

      new Setting(containerEl)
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

      new Setting(containerEl)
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
                ).open();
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
        .setDesc("Sends response_format: { type: \"json_object\" }.")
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
            new Notice("Taxonomy PDF Triage: connection succeeded.");
          } catch (e) {
            new Notice(`Connection test failed: ${e.message}`);
          } finally {
            b.setDisabled(false);
            b.setButtonText("Test connection");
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

    new Setting(containerEl)
      .setName("Palette source")
      .setDesc(
        isInherited
          ? "Currently inheriting live palette from Taxonomy Note-Taker."
          : "Using built-in palette (Taxonomy Note-Taker not detected or overridden)."
      )
      .addDropdown((dd) =>
        dd
          .addOption("auto", "Auto-inherit from Taxonomy Note-Taker")
          .addOption("own", "Use built-in / custom palette below")
          .setValue(this.plugin.settings.paletteSource)
          .onChange(async (v) => {
            this.plugin.settings.paletteSource = v;
            await this.plugin.saveSettings();
            this.display();
          })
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

    new Setting(containerEl)
      .setName("Palette sync & shareable codebook")
      .setDesc("Export a human-readable & reloadable Taxonomy Codebook (.md) or Palette JSON, or import from .md Codebook, Methodology Pack, Triage Report, or JSON.")
      .addButton((b) =>
        b.setButtonText("📄 Export codebook (.md)").onClick(async () => {
          await this.plugin.exportPaletteCodebookMarkdown();
        })
      )
      .addButton((b) =>
        b.setButtonText("Copy palette JSON").onClick(async () => {
          await this.plugin.copyPaletteJson();
        })
      )
      .addButton((b) =>
        b.setButtonText("📚 Discipline Presets…").onClick(() => {
          this.plugin.openDisciplinePresetsModal(() => this.display());
        })
      )
      .addButton((b) =>
        b.setButtonText("📂 Import (.md / Pack / JSON)…").onClick(() => {
          new MethodologyImportModal(this.app, this.plugin, {
            defaultScope: "ask",
            onComplete: () => this.display(),
          }).open();
        })
      )
      .addButton((b) =>
        b.setButtonText("Reset defaults").onClick(async () => {
          this.plugin.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
          this.plugin.settings.enabledSlots = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
          await this.plugin.saveSettings();
          this.display();
          new Notice("Reset built-in taxonomy palette to defaults.");
        })
      );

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

    new Setting(containerEl)
      .setName("Default Markdown highlighting style")
      .setDesc("Layered Study Style pairs soft highlights with bright colored underlines on anchor phrases (matching the Note-Taker visual hierarchy).")
      .addDropdown((dd) => {
        dd.addOption("layered", "✨ Layered Study Style (Highlight + Underline)");
        dd.addOption("highlight", "🖍️ Highlights Only");
        dd.addOption("text", "🎨 Semantic Text Color");
        dd.addOption("underline", "🖊️ Subtle Underlines");
        dd.setValue(this.plugin.settings.mdHighlightStyle || "layered");
        dd.onChange(async (val) => {
          this.plugin.settings.mdHighlightStyle = val;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Default Layered underline mode")
      .setDesc("Same-Color Emphasis underlines key anchor phrases in the matching highlight color. Cross-Category Dual-Coding uses a second category's color when two meanings overlap.")
      .addDropdown((dd) => {
        dd.addOption("same-color", "Same-Color Emphasis (Default)");
        dd.addOption("cross-code", "Cross-Category Dual-Coding");
        dd.setValue(this.plugin.settings.mdLayeredMode || "same-color");
        dd.onChange(async (val) => {
          this.plugin.settings.mdLayeredMode = val;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Default coding density")
      .setDesc("Controls how much prose is highlighted to keep notes scannable without turning paragraphs into walls of color.")
      .addDropdown((dd) => {
        dd.addOption("sparse", "Sparse (~15–25% · high-signal snippets)");
        dd.addOption("balanced", "Balanced (~30–45% · recommended)");
        dd.addOption("thorough", "Thorough (~50–65% · dense qualitative coding)");
        dd.setValue(this.plugin.settings.mdHighlightDensity || "balanced");
        dd.onChange(async (val) => {
          this.plugin.settings.mdHighlightDensity = val;
          await this.plugin.saveSettings();
        });
      });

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

    new Setting(containerEl)
      .setName("Default destination")
      .addDropdown((dd) =>
        dd
          .addOption("ask", "Ask in preview modal")
          .addOption("active", "Insert into active note")
          .addOption("companion", "Create companion summary note")
          .addOption("clipboard", "Copy to clipboard")
          .setValue(this.plugin.settings.destination)
          .onChange(async (v) => {
            this.plugin.settings.destination = v;
            await this.plugin.saveSettings();
          })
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

    new Setting(containerEl)
      .setName("Color Taxonomy Key in summary notes")
      .setDesc("Optionally include a collapsible Color Taxonomy Key legend callout in generated Markdown summaries.")
      .addDropdown((dd) =>
        dd
          .addOption("off", "Off")
          .addOption("top", "Top of summary")
          .addOption("bottom", "Bottom of summary")
          .setValue(this.plugin.settings.noteIncludeTaxonomyKey || "off")
          .onChange(async (v) => {
            this.plugin.settings.noteIncludeTaxonomyKey = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Research Objective Brief in summary notes")
      .setDesc("Optionally embed the active Research Objective(s) and primed brief inside generated summaries for methodological transparency.")
      .addDropdown((dd) =>
        dd
          .addOption("off", "Off")
          .addOption("top", "Top of summary")
          .addOption("bottom", "Bottom of summary")
          .setValue(this.plugin.settings.noteIncludeObjectiveBrief || "off")
          .onChange(async (v) => {
            this.plugin.settings.noteIncludeObjectiveBrief = v;
            await this.plugin.saveSettings();
          })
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

    new Setting(containerEl)
      .setName("Default canvas topology")
      .addDropdown((dd) =>
        dd
          .addOption("bento", "Scholarly Bento Dashboard (2-column masonry)")
          .addOption("radial", "Concept-Flow Hub (central hub + curved arrows)")
          .addOption("flow", "Research Arc Storyboard (horizontal lanes)")
          .addOption("slides", "🎞️ Seminar / Committee Slide Deck (5-slide 16:9 PDF + Marp .md)")
          .setValue(this.plugin.settings.visualBookLayout)
          .onChange(async (v) => {
            this.plugin.settings.visualBookLayout = v;
            await this.plugin.saveSettings();
          })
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
      .setDesc("Non-destructively upserts tpt_reading_tier, tpt_thesis, tpt_methods, tpt_findings_count, tpt_open_gaps, tpt_lens_alignment, and tpt_audit_health into triaged notes.")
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
      .setName("Export Defense / Exam Prep Q&A Deck (.md + Anki .tsv) by default")
      .setDesc("Generates verbatim-grounded Qualifying Exam / Defense / Viva Q&A cards (Obsidian Spaced Repetition #flashcards/triage .md and Anki .tsv) anchored to surviving Pass 1 highlight IDs and printed pages.")
      .addToggle((tg) =>
        tg.setValue(!!this.plugin.settings.exportDefenseQADeck).onChange(async (v) => {
          this.plugin.settings.exportDefenseQADeck = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Canvas theme")
      .setDesc(
        this.plugin.isAtelierUnlocked()
          ? "Includes 4 unlocked Atelier Collector Visual Book themes (Cyanotype, Parchment, Bauhaus, Synthwave)."
          : "Choose Match Obsidian, Dark, or Light (press Alt+Shift+E or rapid-click ✨ 5× to unlock 4 collector Atelier themes)."
      )
      .addDropdown((dd) => {
        for (const [val, lbl] of this.plugin.getVisualBookThemeOptions({
          currentTheme: this.plugin.settings.visualBookTheme,
        })) {
          dd.addOption(val, lbl);
        }
        dd.setValue(this.plugin.settings.visualBookTheme).onChange(async (v) => {
          this.plugin.settings.visualBookTheme = v;
          await this.plugin.saveSettings();
        });
      });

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

    new Setting(containerEl)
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

    // ── Research Objectives / Project Lenses (Opt-In, Multi-Color & Source-Primed) ──
    new Setting(containerEl).setName("Research objectives / project lenses").setHeading();
    this.plugin.renderResearchObjectivesEditor(containerEl, () => this.display());
  }
}

// ── Main Plugin ───────────────────────────────────────────────────────────────

class TaxonomyPdfTriagePlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.addSettingTab(new TaxonomyTriageSettingTab(this.app, this));

    this.addCommand({
      id: "analyze-active-pdf",
      name: "Analyze PDF (AI first pass)",
      callback: () => this.runActiveAnalysis(),
    });

    this.addCommand({
      id: "analyze-and-build-visual-book",
      name: "🎨 Analyze PDF & Generate Excalidraw Visual Book",
      callback: () => this.runActiveAnalysis({ forceVisualBook: true }),
    });

    this.addCommand({
      id: "build-visual-book-offline",
      name: "🎨 Build Excalidraw Visual Book from Existing Highlights (Offline / No AI)",
      callback: () =>
        this.buildOfflineVisualBook().catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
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
      name: "🧠 Batch Analyze Vault PDFs…",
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
      name: "🗑️ Undo / Strip AI Triage Blocks from Active Note",
      checkCallback: (checking) => {
        const active = this.getActiveMarkdownFile(null);
        if (!active) return false;
        if (!checking) {
          this.stripAiBlocksFromNote(active).catch((e) => {
            console.error("[Taxonomy PDF Triage]", e);
            new Notice(`Strip failed: ${e.message}`);
          });
        }
        return true;
      },
    });

    this.addCommand({
      id: "clear-all-triage-vault-pdfs",
      name: "🗑️ Undo / Clear All Triage Assets for Vault PDFs…",
      callback: () => {
        const pdfs = this.collectAllVaultPdfs();
        if (!pdfs.length) {
          new Notice("No PDF files found in this vault.");
          return;
        }
        this.runInteractiveClearAllTriage(pdfs, `all ${pdfs.length} vault PDF(s)`).catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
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
            console.error("[Taxonomy PDF Triage]", e);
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
      name: "📂 Import Research Objective, Taxonomy Codebook, or Methodology Pack…",
      callback: () => {
        new MethodologyImportModal(this.app, this, { defaultScope: "ask" }).open();
      },
    });

    this.addCommand({
      id: "export-methodology-pack",
      name: "📦 Export Full Research Methodology Pack (.md)",
      callback: () =>
        this.exportMethodologyPackMarkdown().catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
          new Notice(`Export failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "manage-research-objectives",
      name: "🎯 Manage Research Objectives / Project Lenses…",
      callback: () => this.openResearchObjectivesModal(),
    });

    this.addCommand({
      id: "browse-discipline-presets",
      name: "📚 Browse Discipline Methodology Presets…",
      callback: () => this.openDisciplinePresetsModal(),
    });

    this.addCommand({
      id: "launch-live-playground",
      name: "🧪 Launch 60-Second Live Playground (Zero-Download Sandbox)",
      callback: () =>
        this.launchLivePlayground().catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
          new Notice(`Playground failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "unlock-atelier-epoche",
      name: "✨ Epoché: Unlock Atelier Collector Visual Book Themes",
      hotkeys: [{ modifiers: ["Alt", "Shift"], key: "E" }],
      callback: () => {
        this.unlockAtelierThemes();
      },
    });

    this.addCommand({
      id: "zing-selected-markdown",
      name: "✨ AI Zing Selected Text (Semantic Highlight)",
      editorCallback: (editor, view) =>
        this.zingActiveSelection({ editor, view }).catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
          new Notice(`AI Zing failed: ${e.message}`);
        }),
    });

    this.addCommand({
      id: "triage-active-markdown-note",
      name: "📝 AI Highlight & Triage Active Markdown Note…",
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
      id: "clear-ai-markdown-highlights",
      name: "🧹 Clear [AI] Markdown Highlights in Active Note",
      callback: () => {
        const md = this.getActiveMarkdownFile();
        if (!md) {
          new Notice("Open a Markdown note first.");
          return;
        }
        this.clearAIMarkdownHighlightsInNote(md).catch((e) => {
          console.error("[Taxonomy PDF Triage]", e);
          new Notice(`Clear failed: ${e.message}`);
        });
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension && file.extension.toLowerCase() === "pdf") {
          menu.addItem((item) => {
            item
              .setTitle("Analyze with Taxonomy PDF Triage")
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
              .setTitle("🗑️ Undo / Clear Triage Assets for This PDF…")
              .setIcon("trash")
              .onClick(() =>
                this.runInteractiveClearAllTriage([file], file.basename).catch((e) => {
                  console.error("[Taxonomy PDF Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (file instanceof TFile && file.extension && file.extension.toLowerCase() === "md" && !/\.excalidraw\.md$/i.test(file.path)) {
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
                  console.error("[Taxonomy PDF Triage]", e);
                  new Notice(`Clear failed: ${e.message}`);
                })
              );
          });
        } else if (file instanceof TFolder) {
          const folderPdfs = this.collectPdfsInFolder(file);
          const folderMds = this.collectMarkdownInFolder(file);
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
                    console.error("[Taxonomy PDF Triage]", e);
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
                  console.error("[Taxonomy PDF Triage]", e);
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
                  console.error("[Taxonomy PDF Triage]", e);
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
            .setTitle("🧠 Analyze PDF with Taxonomy PDF Triage")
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
                console.error("[Taxonomy PDF Triage]", e);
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
                  console.error("[Taxonomy PDF Triage]", e);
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
            .setTitle("🧠 Analyze PDF with Taxonomy PDF Triage")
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

    // Obsidian URI protocol handler for 1-click trigger from Zotero 7 Desktop
    if (typeof this.registerObsidianProtocolHandler === "function") {
      this.registerObsidianProtocolHandler("taxonomy-triage", async (params) => {
        await this.handleProtocolAction(params);
      });
    }

    this.app.workspace.onLayoutReady(() => {
      this.syncBodyCssVars();
    });
  }

  onunload() {
    for (let i = 1; i <= 9; i++) {
      removeCssVar(document.body, `--tpt-slot-${i}-rgb`);
    }
    for (let i = 1; i <= 6; i++) {
      removeCssVar(document.body, `--tpt-obj-${i}-rgb`);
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
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.syncBodyCssVars();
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
    return String(this.settings[fallbackKey] || "");
  }

  async setSecret(secretId, fallbackKey, val) {
    if (this.hasSecretStorage()) {
      await this.app.secretStorage.setSecret(secretId, val);
      this.settings[fallbackKey] = "";
    } else {
      this.settings[fallbackKey] = val;
    }
    await this.saveSettings();
  }

  getZoteroApiKey() {
    if (this.settings.reuseZotFlowKey) {
      const zf = this.app.plugins?.plugins?.zotflow;
      const runtimeKey = zf?.settings?.zoteroapikey;
      if (runtimeKey) return String(runtimeKey);
      const secKey = this.app.secretStorage?.getSecret?.("zoteroapikey");
      if (secKey) return String(secKey);
    }
    return this.getSecret(SECRET_IDS.zotero, "zoteroApiKey");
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

  syncBodyCssVars(activeObjectives = null) {
    const tax = this.resolveActiveTaxonomy();
    for (const s of tax.slots) {
      const [r, g, b] = TriageCore.hexToRgb(s.hex);
      setCssVar(document.body, `--tpt-slot-${s.num}-rgb`, `${r}, ${g}, ${b}`);
    }
    const objList = Array.isArray(activeObjectives) && activeObjectives.length
      ? activeObjectives
      : TriageCore.normalizeResearchProfiles(this.settings.researchProfiles).filter((p) => p.enabled !== false);
    for (let i = 0; i < 6; i++) {
      const prof = objList[i];
      if (prof && prof.color) {
        const [r, g, b] = TriageCore.hexToRgb(prof.color);
        setCssVar(document.body, `--tpt-obj-${i + 1}-rgb`, `${r}, ${g}, ${b}`);
      } else {
        removeCssVar(document.body, `--tpt-obj-${i + 1}-rgb`);
      }
    }
  }

  async copyPaletteJson() {
    const tax = this.resolveActiveTaxonomy();
    const json = JSON.stringify(
      TriageCore.buildPaletteJSON(tax.slots, { researchProfiles: this.settings.researchProfiles }),
      null,
      2
    );
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json);
      new Notice("Copied taxonomy palette JSON to clipboard.");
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
    new Notice("Imported palette JSON into Taxonomy PDF Triage.");
  }

  async copyObjectivesJson() {
    const json = JSON.stringify(TriageCore.buildObjectivesJSON(this.settings.researchProfiles), null, 2);
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json);
      new Notice("Copied Research Objectives JSON to clipboard.");
    }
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

  openResearchObjectivesModal(onDone = null) {
    const modal = new ResearchObjectivesModal(this.app, this, onDone);
    modal.open();
    return modal;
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

  async hydrateNoteFrontmatter(file, matrixRow) {
    if (!(file instanceof TFile) || !matrixRow) return;
    const props = {
      tpt_reading_tier: matrixRow.reading_tier,
      tpt_thesis: matrixRow.thesis,
      tpt_methods: matrixRow.methods,
      tpt_findings_count: Number(matrixRow.findings_count || 0),
      tpt_open_gaps: matrixRow.open_gaps,
      tpt_lens_alignment: matrixRow.lens_alignment,
      tpt_audit_health: matrixRow.audit_health,
    };
    if (matrixRow.citekey) props.citekey = matrixRow.citekey;
    if (matrixRow.year) props.year = matrixRow.year;
    await this.app.vault.process(file, (content) => TriageCore.upsertFrontmatterProperties(content, props));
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
    const md = TriageCore.formatNotebookLMPacketMD(items, taxonomy, { groupBy, scopeName, dateISO });
    return this.writeVaultMarkdownFile(folder, `NotebookLM Packet — ${scopeName} (${dateISO})`, md, { openAfter });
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
    const html = TriageCore.renderAdvisorBriefHTML(data, {
      mode: isBatch ? "batch" : "single",
      taxonomy: effTax,
      activeProfiles,
      provider,
      model,
      dateISO,
      visualBookSvg,
      visualBookCore: VisualBookCore,
      layout: layout || this.settings.visualBookLayout || "bento",
      visualTheme: effTheme,
      includeColorKey: true,
      includeObjectiveBriefs: true,
      linkFor,
    });
    const baseLabel = String(scopeName || (data && (data.scopeName || data.title)) || "Triage").trim();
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
    const llmFn =
      useLlm && cfg
        ? (prompt) => TriageCore.callLLM(cfg, prompt, httpObsidian)
        : null;
    const deck = await TriageCore.generateDefenseQADeck(data, {
      taxonomy: effTax,
      activeProfiles,
      llm: llmFn,
      offlineOnly: !llmFn,
      linkFor,
      pdfPath,
    });
    const baseLabel = String(scopeName || (data && (data.scopeName || data.title)) || "Defense Prep").trim();
    const md = TriageCore.formatDefenseQAMarkdown(deck, effTax, {
      scopeName: baseLabel,
      dateISO,
      pdfPath,
    });
    const tsv = TriageCore.formatDefenseQAAnkiTSV(deck, effTax, { pdfPath });
    const mdFile = await this.writeVaultMarkdownFile(folder, `Defense Q&A — ${baseLabel} (${dateISO})`, md, { openAfter });
    const tsvFile = await this.writeVaultTextFileWithExt(folder, `Defense Q&A Anki — ${baseLabel} (${dateISO})`, ".tsv", tsv, { openAfter: false });
    return { mdFile, tsvFile, deck };
  }

  async importMethodologyText(rawText, { scope = "both" } = {}) {
    const parsed = TriageCore.parseMethodologyPack(rawText);
    const hasPal = Boolean(parsed.palette && parsed.palette.slots && parsed.palette.slots.length);
    const hasObj = Boolean(parsed.objectives && parsed.objectives.length);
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
      this.settings.paletteSource = "own";
      importedSlots = parsed.palette.slots.length;
    }
    await this.saveSettings();
    const parts = [];
    if (importedObjectives) parts.push(`${importedObjectives} research objective(s)`);
    if (importedSlots) parts.push(`${importedSlots} taxonomy slot(s)`);
    new Notice(`Imported ${parts.join(" and ") || "0 items"} (from ${parsed.kind}).`);
    return { kind: parsed.kind, importedObjectives, importedSlots };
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
    const guideBtn = toolbar.createEl("button", { text: "? Guide & Example" });
    setObsTip(guideBtn, "Open a worked example explaining how Research Objectives connect verified highlights to conceptual lenses");
    guideBtn.addEventListener("click", () => {
      new ObjectivesGuideModal(this.app).open();
    });
    const addBtn = toolbar.createEl("button", { cls: "mod-cta", text: "+ Add Objective" });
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
      this.openDisciplinePresetsModal(() => refresh());
    });
    const impBtn = toolbar.createEl("button", { text: "📂 Import (.md / Note / Pack / JSON)…" });
    setObsTip(impBtn, "Import an Objective (.md), Full Methodology Pack, Batch Report, or JSON — selectively import Objectives, Taxonomy, or Both");
    impBtn.addEventListener("click", () => {
      new MethodologyImportModal(this.app, this, {
        defaultScope: "ask",
        onComplete: () => refresh(),
      }).open();
    });
    const expPackBtn = toolbar.createEl("button", { text: "📦 Export Methodology Pack (.md)" });
    setObsTip(expPackBtn, "Save your active Color Taxonomy + all active Research Objectives as one reloadable Markdown file for sharing or archival");
    expPackBtn.addEventListener("click", async () => {
      await this.exportMethodologyPackMarkdown();
    });
    const copyJsonBtn = toolbar.createEl("button", { text: "Copy JSON" });
    setObsTip(copyJsonBtn, "Copy raw Research Objectives JSON to your clipboard for quick transfer to Zotero");
    copyJsonBtn.addEventListener("click", async () => {
      await this.copyObjectivesJson();
    });

    if (archivedCount > 0 || this._showArchivedObjectives) {
      const archLbl = toolbar.createEl("label", { cls: "tpt-archived-toggle" });
      const archCb = archLbl.createEl("input", { type: "checkbox" });
      archCb.checked = this._showArchivedObjectives;
      archCb.addEventListener("change", () => {
        this._showArchivedObjectives = archCb.checked;
        refresh();
      });
      archLbl.createSpan({ text: `Show Archived (${archivedCount})` });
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
      const card = containerEl.createDiv({
        cls: `tpt-profile-card${prof.archived ? " is-archived" : ""}${isExpanded ? " is-expanded" : ""}`,
      });
      const head = card.createDiv({ cls: "tpt-profile-head" });

      const enCb = head.createEl("input", { type: "checkbox" });
      enCb.checked = !prof.archived && prof.enabled !== false;
      enCb.disabled = Boolean(prof.archived);
      setObsTip(enCb, prof.archived ? "Restore before enabling" : "Include this objective during triage & synthesis");
      enCb.addEventListener("change", async () => {
        prof.enabled = enCb.checked;
        await this.saveSettings();
      });

      const colInp = head.createEl("input", { type: "color", cls: "tpt-profile-color-input" });
      colInp.value = TriageCore.validHex(prof.color, TriageCore.DEFAULT_OBJECTIVE_COLOR);
      setObsTip(colInp, "Block accent color in Summary Notes & Visual Books");
      colInp.addEventListener("change", async () => {
        prof.color = colInp.value.toUpperCase();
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
        new MultiSelectContextSourceModal(this.app, {
          title: "🔎 Search & Attach Vault Notes",
          objectiveName: prof.name || "Research Objective",
          placeholder: "Filter vault notes by title or folder path…",
          existingIds,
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
        }).open();
      });

      const addZotBtn = actRow.createEl("button", { text: "+ Attach Zotero Item(s)…" });
      setObsTip(addZotBtn, "Search your running Zotero Desktop library live and multi-select articles or notes without closing");
      addZotBtn.addEventListener("click", () => {
        const existingIds = (prof.sources || []).filter((s) => s.key).map((s) => s.key);
        new MultiSelectContextSourceModal(this.app, {
          title: "🔎 Search & Attach Zotero Items",
          objectiveName: prof.name || "Research Objective",
          placeholder: "Type author, title, year, or keyword to query Zotero live…",
          existingIds,
          initialQuery: "",
          onSearch: async (q) => {
            const hits = await this.searchZoteroLocalItems(q);
            return hits.map((h) => ({
              id: h.key,
              icon: h.itemType === "note" ? "📝" : "📚",
              title: h.label || h.title || h.key,
              subtitle: `${h.itemType === "note" ? "Zotero Note" : "Library Item"} · Key: ${h.key}`,
              raw: h,
            }));
          },
          onAttachItems: async (picked) => {
            for (const item of picked) {
              if (item.raw) await this.attachZoteroLocalItemToProfile(prof, item.raw);
            }
            refresh();
          },
        }).open();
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
          await navigator.clipboard.writeText(md);
          new Notice(`Copied "${prof.name}" Markdown to clipboard.`);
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

  async searchZoteroLocalItems(query = "") {
    const q = String(query || "").trim();
    const url = q
      ? `http://localhost:23119/api/users/0/items/top?limit=40&q=${encodeURIComponent(q.slice(0, 60))}`
      : "http://localhost:23119/api/users/0/items/top?limit=40&sort=dateModified&direction=desc";
    const res = await httpObsidian({ url, method: "GET" });
    if (res.status < 200 || res.status >= 300 || !Array.isArray(res.json)) return [];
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

  async attachZoteroLocalItemToProfile(prof, picked) {
    if (!prof || !picked || !picked.key) return;
    const d = picked.data || {};
    const parts = [];
    if (d.title) parts.push(`Title: ${d.title}`);
    if (d.abstractNote) parts.push(`Abstract: ${d.abstractNote}`);
    if (d.note) parts.push(String(d.note).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    try {
      const chRes = await httpObsidian({
        url: `http://localhost:23119/api/users/0/items/${encodeURIComponent(picked.key)}/children?limit=25`,
        method: "GET",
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
    const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian);
    const res = TriageCore.parseFrameworkPrimerResponse(raw);
    if (res.contextBrief) prof.contextBrief = res.contextBrief;
    if ((!prof.lensEntries || !prof.lensEntries.length) && res.suggestedLenses.length) {
      prof.lensEntries = res.suggestedLenses;
      prof.lenses = res.suggestedLenses.map((l) => l.name);
    }
    await this.saveSettings();
    return res;
  }

  getLlmConfig() {
    const provider = this.settings.provider || "gemini";
    if (provider === "gemini") {
      return {
        provider: "gemini",
        apiKey: this.getSecret(SECRET_IDS.gemini, "geminiApiKey"),
        model: this.settings.geminiModel || TriageCore.DEFAULT_GEMINI_MODEL,
      };
    }
    if (provider === "anthropic") {
      return {
        provider: "anthropic",
        apiKey: this.getSecret(SECRET_IDS.anthropic, "anthropicApiKey"),
        model: this.settings.anthropicModel || TriageCore.DEFAULT_ANTHROPIC_MODEL,
      };
    }
    return {
      provider: "openai",
      baseURL: this.settings.openaiBaseURL || "http://localhost:11434/v1",
      apiKey: this.getSecret(SECRET_IDS.openai, "openaiApiKey"),
      model: this.settings.openaiModel || "qwen2.5:7b",
      jsonMode: !!this.settings.openaiJsonMode,
    };
  }

  ensureLlmReady(cfg) {
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      throw new Error("Set your Gemini API key in Taxonomy PDF Triage settings first.");
    }
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      throw new Error("Set your Anthropic API key in Taxonomy PDF Triage settings first.");
    }
    if (cfg.provider === "openai" && !cfg.baseURL) {
      throw new Error("Set an OpenAI-compatible Base URL in Taxonomy PDF Triage settings first.");
    }
  }

  async fetchLiveModels() {
    const cfg = this.getLlmConfig();
    return TriageCore.listProviderModels(cfg, httpObsidian);
  }

  async testConnection() {
    const cfg = this.getLlmConfig();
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
    await TriageCore.callLLM(cfg, tinyPrompt, httpObsidian);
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

  buildZoteroContextFromKey(key, groupOrLibId = null, sourceNoteFile = null, attachmentOnly = false, title = "") {
    const lib = groupOrLibId != null && String(groupOrLibId).trim() !== ""
      ? String(groupOrLibId).trim()
      : this.getDefaultZoteroLibraryId();
    return {
      mode: "zotero",
      libraryID: lib,
      key: String(key || "").trim().toUpperCase(),
      attachmentOnly: !!attachmentOnly,
      title: String(title || sourceNoteFile?.basename || key || "Zotero PDF"),
      sourceNoteFile: sourceNoteFile || null,
    };
  }

  resolveZoteroContext() {
    const leafView = this.app.workspace.getMostRecentLeaf?.()?.view;
    const vType = leafView?.getViewType?.();

    // 1. ZotFlow PDF Reader tab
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

    // 2. ZotFlow standalone child-note tab (resolve its parent item automatically)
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

    // 3. Active Markdown literature note (ZotFlow OR ZotLit frontmatter & body links)
    const mdFile = this.app.workspace.getActiveFile();
    if (mdFile && mdFile.extension === "md") {
      const cache = this.app.metadataCache.getFileCache(mdFile);
      const fm = cache?.frontmatter;
      const zKey = fm && (fm["zotero-key"] || fm["item-key"] || fm["zotero_key"]);
      if (zKey && /^[A-Z0-9]{8}$/i.test(String(zKey).trim())) {
        const libId = fm["library-id"] !== undefined ? String(fm["library-id"]) : this.getDefaultZoteroLibraryId();
        return this.buildZoteroContextFromKey(
          zKey,
          libId,
          mdFile,
          false,
          String(fm.title || mdFile.basename)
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
    if (vType === "zotflow-zotero-reader-view" || vType === "zotflow-note-editor-view") {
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
    const isZfNote = noteView?.getViewType?.() === "zotflow-note-editor-view";
    const highlightFormat = fmt === "span" || (fmt === "auto" && isZfNote) ? "span" : "mark";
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
      const reusedHl = [];
      let idx = 1;
      for (const grp of offline.groups || []) {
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
    } else {
      const ntStyle = this.getNoteTakerHighlightStyleDefaults();
      const mdRes = await TriageCore.runMarkdownTriage({
        text: rawContent,
        taxonomy,
        llmConfig: cfg,
        http: httpObsidian,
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
    const hasSummary = this.app.vault.getAbstractFileByPath(companionPath) instanceof TFile;
    const { fullPath } = this.resolveVisualBookPath({ title: pdfFile.basename });
    const hasExcalidraw = this.app.vault.getAbstractFileByPath(fullPath) instanceof TFile;
    const pdfVisualPath = fullPath.replace(/\.excalidraw\.md$/i, ".pdf");
    const hasPdfVisual = this.app.vault.getAbstractFileByPath(pdfVisualPath) instanceof TFile;
    return {
      file: pdfFile,
      hasSummary,
      hasExcalidraw,
      hasPdfVisual,
      alreadyTriaged: hasSummary || hasExcalidraw || hasPdfVisual,
    };
  }

  async trashVaultFileSafely(file) {
    if (!(file instanceof TFile)) return;
    if (this.app.fileManager && typeof this.app.fileManager.trashFile === "function") {
      await this.app.fileManager.trashFile(file);
    } else if (this.app.vault && typeof this.app.vault.trash === "function") {
      await this.app.vault.trash(file, true);
    } else if (this.app.vault && typeof this.app.vault.delete === "function") {
      await this.app.vault.delete(file);
    }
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
        seen.add(compFile.path);
        summaries.push(compFile);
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
      modal.open();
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
    const list = (Array.isArray(files) ? files : []).filter((f) => {
      if (!(f instanceof TFile)) return false;
      const ext = String(f.extension || "").toLowerCase();
      if (ext === "pdf") return true;
      if (ext === "md" && !/\.excalidraw\.md$/i.test(f.path)) return true;
      return false;
    });
    if (!list.length) {
      new Notice("No PDF or Markdown files available for batch analysis.");
      return null;
    }
    const targets = [];
    for (const f of list) {
      const ext = String(f.extension || "").toLowerCase();
      if (ext === "md") {
        targets.push(await this.detectMarkdownTriageState(f));
      } else {
        targets.push(Object.assign({ kind: "pdf" }, this.detectPdfTriageState(f)));
      }
    }
    const modal = new BatchTriageModal(this.app, this, Object.assign({ title, targets }, extraOpts || {}));
    modal.open();
    return modal;
  }

  openVaultPdfPicker({ forceVisualBook = false } = {}) {
    const pdfs = this.collectAllVaultPdfs();
    if (!pdfs.length) {
      new Notice("No PDF files found in this vault.");
      return;
    }
    new PdfPickerModal(this.app, pdfs, (file) => {
      this.analyzeVaultPdf(file, null, { forceVisualBook });
    }).open();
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
    progress.open();

    try {
      progress.setStatus("Reading PDF text layer via PDF.js…");
      const buf = await this.app.vault.readBinary(pdfFile);
      const pages = await this.extractPagesFromBuffer(buf);

      const pass1Profiles = this.getActiveResearchProfiles();
      const plan = await TriageCore.runTriage({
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
          TriageCore.callLLM(cfg, prompt, httpObsidian, {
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
      new TriagePreviewModal(this.app, {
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
        visualBookIncludeTaxonomyKey: !!this.settings.visualBookIncludeTaxonomyKey,
        visualBookIncludeObjectiveBrief: !!this.settings.visualBookIncludeObjectiveBrief,
        hasExcalidraw,
        visualBookLayout: this.settings.visualBookLayout,
        visualBookTheme: this.settings.visualBookTheme,
        themeOptions: this.getVisualBookThemeOptions({ currentTheme: this.settings.visualBookTheme }),
        researchProfiles: this.settings.researchProfiles,
        activeResearchProfileId: this.settings.activeResearchProfileId,
        onManageObjectives: (onUpdated) => this.openResearchObjectivesModal(onUpdated),
        onBrowsePresets: (onUpdated) => this.openDisciplinePresetsModal(onUpdated),
        onConfirm: async ({
          action,
          destination,
          includeSlots,
          generateVisualBook,
          generatePdf,
          exportAdvisorBriefHtml,
          exportDefenseQADeck,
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
          this.settings.visualBookLayout = visualBookLayout || this.settings.visualBookLayout;
          this.settings.visualBookTheme = visualBookTheme || this.settings.visualBookTheme;
          this.settings.visualBookIncludeTaxonomyKey = !!visualBookIncludeTaxonomyKey;
          this.settings.visualBookIncludeObjectiveBrief = !!visualBookIncludeObjectiveBrief;
          await this.saveSettings();

          const wantAnyVisual = Boolean(generateVisualBook || generatePdf);
          const activeProfiles = this.getActiveResearchProfiles(profileIds);
          const needSynthesis =
            (wantAnyVisual && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0;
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
            await this.emitVaultSummary({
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
              console.warn("[Taxonomy PDF Triage] Failed saving Advisor HTML Brief:", briefErr);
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
              console.warn("[Taxonomy PDF Triage] Failed saving Defense Q&A Deck:", qaErr);
            }
          }
          await this.recordTriagedPapersAndCheckMilestone(1, { showNotice: true });
          if (this.settings.focusChimeEnabled) {
            this.playStudioFocusChime();
          }
        },
      }).open();
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy PDF Triage]", e);
        new Notice(`Analysis failed: ${e.message}`);
      }
    }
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
    progress.open();

    try {
      progress.setStatus("Checking ZotFlow local PDF cache…");
      const cached = await this.readZotFlowPdfFromIndexedDB(zCtx);
      let attKey = cached?.attKey || (zCtx.attachmentOnly ? zCtx.key : "");
      let docTitle = cached?.title || zCtx.title || attKey;
      let buf = cached?.arrayBuffer || null;
      let libPrefix = "";
      let canPushHighlights = !!(this.settings.zoteroEnabled && zApiKey);

      if (canPushHighlights) {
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
        const defaultLib = this.getDefaultZoteroLibraryId();
        const curLib = String(zCtx.libraryID || cached?.libraryID || defaultLib || "");
        libPrefix = curLib && defaultLib && curLib !== defaultLib ? `groups/${curLib}` : `users/${curLib || "0"}`;
      }

      if (!buf) {
        if (!zApiKey) {
          throw new Error(
            "PDF is not cached in ZotFlow yet. Open the PDF once in ZotFlow (to cache it locally) or enable Zotero integration + API key in Taxonomy PDF Triage settings."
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
              "PDF file is not synced to Zotero Cloud (404) and not in ZotFlow's IndexedDB cache. Run Taxonomy PDF Triage directly inside Zotero 7 (works on all local PDFs), or copy the PDF into your vault."
            );
          }
          throw dlErr;
        }
      }
      if (cancelled) return;

      progress.setStatus("Extracting PDF text layer…");
      const pages = await this.extractPagesFromBuffer(buf);

      const pass1Profiles = this.getActiveResearchProfiles();
      const plan = await TriageCore.runTriage({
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
          TriageCore.callLLM(cfg, prompt, httpObsidian, {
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
      new TriagePreviewModal(this.app, {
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
        visualBookIncludeTaxonomyKey: !!this.settings.visualBookIncludeTaxonomyKey,
        visualBookIncludeObjectiveBrief: !!this.settings.visualBookIncludeObjectiveBrief,
        hasExcalidraw,
        visualBookLayout: this.settings.visualBookLayout,
        visualBookTheme: this.settings.visualBookTheme,
        themeOptions: this.getVisualBookThemeOptions({ currentTheme: this.settings.visualBookTheme }),
        researchProfiles: this.settings.researchProfiles,
        activeResearchProfileId: this.settings.activeResearchProfileId,
        onManageObjectives: (onUpdated) => this.openResearchObjectivesModal(onUpdated),
        onBrowsePresets: (onUpdated) => this.openDisciplinePresetsModal(onUpdated),
        onConfirm: async ({
          action,
          destination,
          includeSlots,
          generateVisualBook,
          generatePdf,
          exportAdvisorBriefHtml,
          exportDefenseQADeck,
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
          this.settings.visualBookLayout = visualBookLayout || this.settings.visualBookLayout;
          this.settings.visualBookTheme = visualBookTheme || this.settings.visualBookTheme;
          this.settings.visualBookIncludeTaxonomyKey = !!visualBookIncludeTaxonomyKey;
          this.settings.visualBookIncludeObjectiveBrief = !!visualBookIncludeObjectiveBrief;
          await this.saveSettings();

          let annKeyMap = new Map();
          let createdCount = 0;
          let dupSkipped = 0;
          if (action === "apply" && canPushHighlights) {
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
          }

          const wantAnyVisual = Boolean(generateVisualBook || generatePdf);
          const activeProfiles = this.getActiveResearchProfiles(profileIds);
          const needSynthesis =
            (wantAnyVisual && this.settings.visualBookGenerateDiagram !== false) || activeProfiles.length > 0;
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
            await this.emitZoteroSummary({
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
              console.warn("[Taxonomy PDF Triage] Failed saving Zotero Advisor HTML Brief:", briefErr);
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
              console.warn("[Taxonomy PDF Triage] Failed saving Zotero Defense Q&A Deck:", qaErr);
            }
          }
          await this.recordTriagedPapersAndCheckMilestone(1, { showNotice: true });
          if (this.settings.focusChimeEnabled) {
            this.playStudioFocusChime();
          }
        },
      }).open();
    } catch (e) {
      progress.close();
      if (!cancelled) {
        console.error("[Taxonomy PDF Triage]", e);
        new Notice(`Zotero analysis failed: ${e.message}`);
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

    this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
    return { annKeyMap, createdCount: Object.keys(created).length, dupSkipped };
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
        this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
        new Notice(`Cleared ${deleted} ${tag} highlight(s).`);
      }
    ).open();
  }

  // ── Summary Writers ───────────────────────────────────────────────────────

  resolveSummaryFolder(fallbackDir = "") {
    const configured = String(this.settings.summaryFolder || "").trim();
    if (configured) return normalizePath(configured);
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
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(block);
        if (!quiet) new Notice("Copied colored taxonomy summary to clipboard.");
      }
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

    await this.writeSummaryToDestination({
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
      if (typeof document !== "undefined" && document.body?.classList?.contains?.("theme-light")) {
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
      citation: "",
      zoteroKey: "",
    };
    const yrFromName = /\b(19|20)\d{2}\b/.exec(cleanFallback);
    if (yrFromName) out.year = yrFromName[0];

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
      });
      const raw = await TriageCore.callLLM(cfg, prompt, httpObsidian, { isCancelled, onRetry });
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
      if (isCancelled && isCancelled()) throw e;
      console.warn("[Taxonomy PDF Triage] Synthesis pass skipped:", e);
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
            new VisualBookConflictModal(this.app, normPath, resolve).open();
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
    this.app.commands?.executeCommandById?.("zotflow:sync-all-libraries");
    return Object.assign({ parentKey }, res);
  }

  async openVisualBookFile(vbFile) {
    if (!(vbFile instanceof TFile)) return;
    if (this.settings.openVisualBookAfterGenerate !== false) {
      try {
        const leaf = this.app.workspace.getLeaf?.("split") || this.app.workspace.getLeaf?.("tab");
        if (leaf && typeof leaf.openFile === "function") {
          await leaf.openFile(vbFile);
        } else {
          await this.app.workspace.openLinkText(vbFile.path, "", true);
        }
      } catch (_) {
        await this.app.workspace.openLinkText(vbFile.path, "", true);
      }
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
        console.warn("[Taxonomy PDF Triage] Marp slides export failed:", e);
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
        console.warn("[Taxonomy PDF Triage] Could not insert Visual Book banner:", e);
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
        console.warn("[Taxonomy PDF Triage] Zotero Visual Book link failed:", e);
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
    const base =
      zCtx.libraryID && zCtx.libraryID !== "1" && zCtx.libraryID !== this.getDefaultZoteroLibraryId()
        ? `http://localhost:23119/api/groups/${encodeURIComponent(zCtx.libraryID)}`
        : "http://localhost:23119/api/users/0";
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

  async buildOfflineVisualBook({ zCtx = null, preferredNote = null } = {}) {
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

    new OfflineVisualBookModal(this.app, {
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
          zoteroLibPath: "library",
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
    }).open();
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
      modal.open();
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
    if (action !== "visual-book") {
      new Notice(`Taxonomy PDF Triage: unsupported URI action "${action || "(none)"}".`);
      return;
    }
    const rawKey = String(p.key || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(rawKey)) {
      new Notice("Taxonomy PDF Triage: valid Zotero item key is required.");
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
    const el =
      targetEl ||
      (typeof document !== "undefined" && typeof document.querySelector === "function"
        ? document.querySelector(".tpt-suite-strip")
        : null);
    if (!el || !el.classList) return;
    el.classList.remove("is-prismatic-shimmer");
    void el.offsetWidth;
    el.classList.add("is-prismatic-shimmer");
    if (typeof setTimeout === "function") {
      setTimeout(() => {
        try {
          el.classList.remove("is-prismatic-shimmer");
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
          : "✨ Epoché! Unlocked 4 Atelier Collector Visual Book Themes across the Researcher Suite!",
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

  openDisciplinePresetsModal(onComplete = null) {
    const modal = new DisciplinePresetGalleryModal(this.app, this, { onComplete });
    modal.open();
    return modal;
  }

  getSuiteHealthStatus() {
    const plugins = this.app?.plugins?.plugins || {};
    const bridgePlugin =
      plugins["zotlit-zotflow-bridge"] ||
      plugins["obsidian-zotlit-zotflow-bridge"] ||
      plugins["zotflow"] ||
      null;
    const ntPlugin = plugins["taxonomy-notetaker"] || null;
    const constPlugin = plugins["taxonomy-constellation"] || null;

    const companions = [
      {
        id: "bridge",
        label: "Bridge",
        active: Boolean(bridgePlugin),
        version: bridgePlugin?.manifest?.version || "",
        tooltip: bridgePlugin
          ? "Zotero ⇄ Obsidian literature bridge active"
          : "Optional: install ZotLit + ZotFlow Bridge for 1-click Zotero 7 PDF & note deep-links",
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
        id: "triage",
        label: "Triage",
        active: true,
        version: this.manifest?.version || "1.10.0",
        tooltip: "Taxonomy PDF Triage active (verbatim PDF & Markdown triage, Visual Books, Literature Matrix)",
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
    ];

    const cfg = this.getLlmConfig();
    let providerSummary = "";
    if (cfg.provider === "anthropic") {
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
        : "# 🧪 60-Second Researcher Suite Playground\n";
    const file = await this.writeVaultMarkdownFile(
      "_Taxonomy_Playground",
      "60-Second Researcher Suite Playground",
      md,
      { openAfter: true }
    );
    new Notice("🧪 Opened 60-Second Live Playground — try Alt+1..9, ✨ Zing, Offline Visual Book, or Alt+Shift+E!");
    return file;
  }
}

module.exports = TaxonomyPdfTriagePlugin;
