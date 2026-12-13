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

  const DEFAULT_SLOTS = [
    { num: "1", id: "yellow",  emoji: "🟡", hex: "#FFD400", name: "Yellow",         label: "Noteworthy, Emphasis, Important, Directives",               mark: "hl-yellow" },
    { num: "2", id: "orange",  emoji: "🟠", hex: "#F19837", name: "Orange",         label: "Questions, Ethics, Conflict, Doubt, Ambiguity, Speculation", mark: "hl-orange" },
    { num: "3", id: "red",     emoji: "🔴", hex: "#FF6666", name: "Red",            label: "Reserved, Consequential Emphasis, Imperatives",             mark: "hl-red" },
    { num: "4", id: "green",   emoji: "🟢", hex: "#5FB236", name: "Green",          label: "Results, Findings, Assertions, Outcomes, Effects",          mark: "hl-green" },
    { num: "5", id: "blue",    emoji: "🔵", hex: "#2EA8E5", name: "Blue",           label: "Framework, Theories, Concepts, Variables, Terms",           mark: "hl-blue" },
    { num: "6", id: "violet",  emoji: "🟣", hex: "#9956BE", name: "Deep Violet",    label: "Purpose, Methods, Procedures, Research Questions, Hypotheses", mark: "hl-violet" },
    { num: "7", id: "magenta", emoji: "🌸", hex: "#E56EEE", name: "Bright Magenta", label: "Knowledge Gaps, Further Research",                          mark: "hl-magenta" },
    { num: "8", id: "gray",    emoji: "⚫", hex: "#7E8386", name: "Slate Gray",     label: "Manavelins, Literature Abstracts, Archival Context",        mark: "hl-gray" },
    { num: "9", id: "white",   emoji: "⚪", hex: "#FFFFFF", name: "Pure White",     label: "Crisp White Standout Emphasis",                             mark: "hl-white" },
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

  function nearestEmoji(hex) {
    const norm = validHex(hex, "");
    if (!norm) return "🏷️";
    const [r1, g1, b1] = hexToRgb(norm);
    let best = DEFAULT_SLOTS[0];
    let bestDist = Infinity;
    for (const s of DEFAULT_SLOTS) {
      const [r2, g2, b2] = hexToRgb(s.hex);
      const d = (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best.emoji;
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
        ? String(item.emoji).trim()
        : nearestEmoji(hex);
      slots.push({
        num,
        hex,
        name,
        label,
        emoji,
        enabled: enabledSet ? enabledSet.has(num) : true,
      });
    }
    return { source, slots };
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

  function buildPaletteJSON(slots) {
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
    return { version: 1, slots: map };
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

  function splitColumnLines(page) {
    const items = page && Array.isArray(page.items) ? page.items : [];
    const lines = groupIntoLines(items);
    if (!lines.length) return { left: [], right: [], fullAbove: [], fullBelow: [], hasColumns: false };

    let mid;
    if (Array.isArray(page.view) && page.view.length >= 4 && page.view[2] > page.view[0]) {
      mid = (page.view[0] + page.view[2]) / 2;
    } else {
      const minX = Math.min(...lines.map((l) => l.x1));
      const maxX = Math.max(...lines.map((l) => l.x2));
      mid = (minX + maxX) / 2;
    }

    const left = [];
    const right = [];
    const full = [];
    for (const ln of lines) {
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

    const leftRange = left.length ? [Math.min(...left.map((l) => l.y1)), Math.max(...left.map((l) => l.y2))] : null;
    const rightRange = right.length ? [Math.min(...right.map((l) => l.y1)), Math.max(...right.map((l) => l.y2))] : null;
    const verticalOverlap = leftRange && rightRange && Math.min(leftRange[1], rightRange[1]) > Math.max(leftRange[0], rightRange[0]);
    const hasColumns = left.length >= 2 && right.length >= 2 && !!verticalOverlap;

    return { left, right, fullAbove, fullBelow, hasColumns };
  }

  function columnOrder(page) {
    const { left, right, fullAbove, fullBelow } = splitColumnLines(page);
    const out = [];
    for (const grp of [fullAbove, left, right, fullBelow]) {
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
    if (split.hasColumns) {
      const order = [];
      for (const grp of [split.fullAbove, split.left, split.right, split.fullBelow]) {
        for (const ln of grp) {
          for (const idx of ln.idxs) order.push(idx);
        }
      }
      return textForItems(items, order);
    }
    return textForItems(items, items.map((_, i) => i));
  }

  function effectiveChunkOpts(cfg, opts = {}) {
    const ppc = Math.max(1, Number(opts.pagesPerChunk) || 8);
    const ov = Math.max(0, opts.overlapPages != null ? Number(opts.overlapPages) : Number(opts.overlap ?? 1));
    const maxC = Math.max(500, Number(opts.maxCharsPerChunk != null ? opts.maxCharsPerChunk : opts.maxChars) || 60000);
    const maxPerPage = Math.max(1, Number(opts.maxPerPage) || 2);
    const isLocalOllama =
      cfg &&
      cfg.provider === "openai" &&
      /(?:localhost|127\.0\.0\.1|\[::1\]):11434\b/i.test(String(cfg.baseURL || ""));
    if (!isLocalOllama) {
      return { pagesPerChunk: ppc, overlapPages: ov, maxCharsPerChunk: maxC, maxPerPage };
    }
    const safePpc = Math.min(ppc, 3);
    const safeMaxC = Math.min(maxC, 10000);
    const safeOv = Math.min(ov, Math.max(0, safePpc - 1));
    return { pagesPerChunk: safePpc, overlapPages: safeOv, maxCharsPerChunk: safeMaxC, maxPerPage };
  }

  function chunkPages(pages, { pagesPerChunk = 8, overlap = 1, maxChars = 60000 } = {}) {
    const list = Array.isArray(pages) ? pages : [];
    if (!list.length) return [];
    const ppc = Math.max(1, Math.floor(pagesPerChunk));
    const ov = Math.max(0, Math.min(ppc - 1, Math.floor(overlap)));
    const budget = Math.max(500, Math.floor(maxChars));

    const prepared = list.map((p) => ({
      page: p,
      display: pageDisplayText(p),
    }));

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

  function buildPrompt(chunk, taxonomy, { maxPerPage = 2 } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    if (!activeSlots.length) {
      throw new Error("At least one taxonomy slot must be enabled");
    }

    const slotIds = activeSlots.map((s) => s.num);
    const catLines = activeSlots
      .map((s) => `- Slot "${s.num}" | ${s.name || "Slot " + s.num} | ${s.label || s.name}`)
      .join("\n");

    const system = [
      "You are an academic reading assistant performing an optional first-pass triage on PDF page text.",
      "Classify key passages using ONLY the user's active semantic taxonomy categories listed below:",
      catLines,
      "",
      "Strict rules:",
      "1. Copy quotes character-for-character verbatim from a single page's text below (1 to 3 sentences, 8 to 60 words). Do not use ellipses, do not paraphrase, and do not merge text across pages.",
      `2. Select at most ${Math.max(1, Number(maxPerPage) || 2)} highlights per page across all categories.`,
      `3. Use ONLY these exact slot IDs: ${slotIds.map((id) => `"${id}"`).join(", ")}.`,
      "4. Provide a concise reason (25 words or fewer) explaining why the quote fits that slot.",
      "5. Provide 1 to 3 synthesized takeaways per slot that actually has highlights, listing the exact `highlightIds` supporting each takeaway.",
      "6. Every highlight `id` must be a unique string (e.g. \"h1\", \"h2\").",
      "7. Return strictly valid JSON matching the requested schema.",
    ].join("\n");

    const pages = chunk && Array.isArray(chunk.pages) ? chunk.pages : [];
    const texts = chunk && Array.isArray(chunk.texts) ? chunk.texts : pages.map(pageDisplayText);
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
    const model = encodeURIComponent(String(cfg.model || "gemini-3.5-flash-lite").trim() || "gemini-3.5-flash-lite");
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
        maxOutputTokens: 8192,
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

  async function callLLM(cfg, prompt, http) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String(cfg && cfg.provider ? cfg.provider : "gemini").toLowerCase();
    const req = provider === "openai"
      ? buildOpenAIRequest(cfg, prompt)
      : buildGeminiRequest(cfg, prompt);

    let res;
    try {
      res = await http({
        url: req.url,
        method: req.method,
        headers: req.headers,
        body: req.body,
        responseType: "text",
      });
    } catch (e) {
      throw new Error(redactKey(e && e.message ? e.message : String(e), cfg && cfg.apiKey));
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
      throw new Error(`LLM request failed (${status}): ${redactKey(errMsg, cfg && cfg.apiKey)}`);
    }

    const outText = provider === "openai"
      ? extractOpenAIText(parsedJson)
      : extractGeminiText(parsedJson);
    if (!outText) {
      throw new Error("LLM returned an empty response");
    }
    return outText;
  }

  function parseLLMJson(text) {
    let s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) {
      throw new Error("No JSON object found in LLM response");
    }
    const obj = JSON.parse(s.slice(first, last + 1));
    return {
      highlights: Array.isArray(obj.highlights) ? obj.highlights : [],
      takeaways: Array.isArray(obj.takeaways) ? obj.takeaways : [],
    };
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
    });

    const pageByNum = new Map();
    for (const p of pageList) {
      pageByNum.set((p.pageIndex || 0) + 1, p);
    }

    const highlights = [];
    const skipped = [];
    const verifiedById = new Map();
    const keptRangesByPage = new Map(); // pageIndex -> [{ start, end, order }]
    const takeawaysBySlot = new Map();
    let droppedTakeaways = 0;

    for (let k = 0; k < chunks.length; k++) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      if (typeof onProgress === "function") {
        onProgress({ chunkIndex: k, totalChunks: chunks.length, pagesScanned: pageList.length });
      }
      const chunk = chunks[k];
      const prompt = buildPrompt(chunk, taxonomy, { maxPerPage: opts.maxPerPage });
      const raw = await llm(prompt, chunk);
      const parsed = parseLLMJson(raw);

      const idMap = new Map();
      const chunkPageSet = new Set(chunk.pages);

      for (const h of parsed.highlights) {
        if (!h || typeof h !== "object") continue;
        const slotNum = String(h.slot || "").trim();
        const quote = String(h.quote || "").trim();
        const claimedPageNum = Number(h.page) || 0;
        const rawId = String(h.id || "");
        const prefixedId = `c${k}_${rawId || String(highlights.length + skipped.length + 1)}`;

        if (!activeSlotMap.has(slotNum)) {
          skipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "disabled-or-unknown-slot" });
          continue;
        }
        if (normalizeKey(quote).length < MIN_KEY_LEN) {
          skipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "too-short" });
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
          skipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "not-verbatim" });
          continue;
        }

        const existingRanges = keptRangesByPage.get(matchedPage.pageIndex) || [];
        const isDup = existingRanges.some(
          (r) => r.order === matched.order && rangeOverlapRatio(r.start, r.end, matched.start, matched.end) >= 0.5
        );
        if (isDup) {
          skipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "duplicate" });
          continue;
        }

        const rects = rectsForItems(matchedPage.items, matched.itemIdxs);
        if (!rects.length) {
          skipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "not-verbatim" });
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
        highlights.push(rec);
        verifiedById.set(prefixedId, rec);
        if (rawId) idMap.set(rawId, prefixedId);
      }

      for (const tw of parsed.takeaways) {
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
          const mapped = idMap.get(String(r)) || (verifiedById.has(`c${k}_${r}`) ? `c${k}_${r}` : null);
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

    return {
      pagesScanned: pageList.length,
      chunks: chunks.length,
      highlights,
      skipped,
      takeaways,
      stats: {
        verified: highlights.length,
        skipped: skipped.length,
        bySlot,
        droppedTakeaways,
      },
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

  function formatObsidianSummary(plan, taxonomy, { title = "Document", linkFor = null, provider = "", model = "", dateISO = "", includeSlots = null } = {}) {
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
    metaParts.push("AI first pass: verify before citing");

    const blocks = [
      SUMMARY_START,
      `> [!info] 📊 AI Taxonomy Summary — ${title}\n> ${metaParts.join(" · ")}`,
    ];

    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan.takeaways || []).filter((t) => {
        if (String(t.slot) !== String(s.num)) return false;
        return (t.highlightIds || []).some((id) => byId.has(id));
      });

      const headingLabel = s.label ? `${s.name} — ${s.label}` : s.name;
      const lines = [
        `> [!tnt-${s.num}]+ ${s.emoji} ${headingLabel} (${slotHl.length})`,
      ];

      if (slotTw.length) {
        lines.push("> **Takeaways**");
        for (const tw of slotTw) {
          const links = (tw.highlightIds || [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((h) => mkLink(h));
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

  function formatZoteroSummaryHTML(plan, taxonomy, { title = "Document", linkFor = null, provider = "", model = "", dateISO = "", includeSlots = null } = {}) {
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
    metaParts.push("AI first pass: verify before citing");

    const parts = [
      `<div data-schema-version="9">`,
      `<h1>📊 AI Taxonomy Summary — ${escapeHtml(title)}</h1>`,
      `<p>${escapeHtml(metaParts.join(" · "))}</p>`,
    ];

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
        `<blockquote><h2><span style="background-color: ${escapeHtml(bannerBg)}"><span style="color: ${escapeHtml(normHex)}">${escapeHtml(s.emoji)} ${escapeHtml(headingLabel)} (${slotHl.length})</span></span></h2>`
      );

      if (slotTw.length) {
        parts.push("<ul>");
        for (const tw of slotTw) {
          const refLinks = (tw.highlightIds || [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((h) => {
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

    parts.push("</div>");
    return parts.join("");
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

  return {
    DEFAULT_SLOTS,
    MIN_KEY_LEN,
    validHex,
    hexToRgb,
    nearestEmoji,
    resolveTaxonomy,
    parsePaletteJSON,
    buildPaletteJSON,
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
    effectiveChunkOpts,
    chunkPages,
    buildPrompt,
    buildGeminiRequest,
    extractGeminiText,
    buildOpenAIRequest,
    extractOpenAIText,
    callLLM,
    parseLLMJson,
    runTriage,
    escapeHtml,
    escapeMd,
    sanitizeFileName,
    SUMMARY_START,
    SUMMARY_END,
    formatObsidianSummary,
    upsertSummaryBlock,
    formatZoteroSummaryHTML,
    buildWebAnnotation,
    parseZotLitIndexedKey,
    zoteroGetKeyInfo,
    libPrefixFor,
    zoteroFindPdfAttachment,
    zoteroDownloadFile,
    zoteroCreateItems,
    zoteroListTaggedChildKeys,
    zoteroDeleteItems,
  };
});

  return module.exports;
})();

/* Taxonomy PDF Triage for Obsidian (MIT)
 *
 * Optional AI first pass that proposes taxonomy-colored highlights for PDFs,
 * keeps only quotes verified verbatim against the PDF text layer, and builds
 * colored visual summary callout cards. Pure Web + Obsidian APIs (Desktop & Mobile).
 */
/* global TriageCore */
"use strict";

const {
  Plugin,
  Notice,
  Modal,
  PluginSettingTab,
  Setting,
  FuzzySuggestModal,
  TFile,
  MarkdownView,
  requestUrl,
  loadPdfJs,
  normalizePath,
} = require("obsidian");

const SECRET_IDS = {
  gemini: "taxonomy-pdf-triage-gemini",
  openai: "taxonomy-pdf-triage-openai",
  zotero: "taxonomy-pdf-triage-zotero",
};

const DEFAULT_SETTINGS = {
  provider: "gemini",
  geminiModel: "gemini-3.5-flash-lite",
  openaiBaseURL: "http://localhost:11434/v1",
  openaiModel: "llama3.1",
  openaiJsonMode: true,
  paletteSource: "auto", // "auto" | "own"
  ownSlots: TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s)),
  enabledSlots: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
  pagesPerChunk: 8,
  overlapPages: 1,
  maxCharsPerChunk: 60000,
  maxPerPage: 2,
  destination: "ask", // "ask" | "active" | "companion" | "clipboard"
  summaryFolder: "",
  summaryNameTemplate: "{{basename}} AI Taxonomy Summary",
  zoteroEnabled: false,
  reuseZotFlowKey: false,
  tag: "#ai-first-pass",
  commentPrefix: true,
  // Fallback storage only when app.secretStorage is unavailable
  geminiApiKey: "",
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

class TriagePreviewModal extends Modal {
  constructor(app, { title, plan, taxonomy, isZoteroMode, hasActiveNote, defaultDest, onConfirm }) {
    super(app);
    this.docTitle = title;
    this.plan = plan;
    this.taxonomy = taxonomy;
    this.isZoteroMode = isZoteroMode;
    this.hasActiveNote = hasActiveNote;
    this.defaultDest = defaultDest;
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
      head.createSpan({ text: `${s.emoji} ${s.name} (${slotHl.length})` });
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

    const actions = contentEl.createDiv({ cls: "tpt-modal-actions" });
    const cancelBtn = actions.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    const summaryOnlyBtn = actions.createEl("button", {
      text: "Build colored summary only (no PDF highlights)",
    });
    summaryOnlyBtn.disabled = !this.plan.highlights || !this.plan.highlights.length;
    summaryOnlyBtn.addEventListener("click", async () => {
      summaryOnlyBtn.disabled = true;
      await this.onConfirm({
        action: "summary",
        destination: chosenDest,
        includeSlots: [...this.selectedSlots],
      });
      this.close();
    });

    const applyBtn = actions.createEl("button", {
      text: "Apply highlights + build colored summary",
      cls: "mod-cta",
    });
    if (!this.isZoteroMode) {
      applyBtn.disabled = true;
      applyBtn.title = "PDF highlights require Zotero mode";
    } else if (!this.plan.highlights || !this.plan.highlights.length) {
      applyBtn.disabled = true;
    }
    applyBtn.addEventListener("click", async () => {
      applyBtn.disabled = true;
      await this.onConfirm({
        action: "apply",
        destination: chosenDest,
        includeSlots: [...this.selectedSlots],
      });
      this.close();
    });
  }
}

// ── Settings Tab ──────────────────────────────────────────────────────────────

class TaxonomyTriageSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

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
      .setDesc("Choose Google Gemini or an OpenAI-compatible / local Ollama endpoint.")
      .addDropdown((dd) =>
        dd
          .addOption("gemini", "Google Gemini API")
          .addOption("openai", "OpenAI-compatible / Local Ollama / LM Studio")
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

      new Setting(containerEl)
        .setName("Gemini model ID")
        .addText((t) =>
          t
            .setPlaceholder("gemini-3.5-flash-lite")
            .setValue(this.plugin.settings.geminiModel)
            .onChange(async (v) => {
              this.plugin.settings.geminiModel = v.trim() || "gemini-3.5-flash-lite";
              await this.plugin.saveSettings();
            })
        );
    } else {
      new Setting(containerEl)
        .setName("Base URL")
        .setDesc("Example: http://localhost:11434/v1 (Ollama) or https://api.openai.com/v1")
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
        .setName("API key (optional for local Ollama)")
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
            .setPlaceholder("llama3.1")
            .setValue(this.plugin.settings.openaiModel)
            .onChange(async (v) => {
              this.plugin.settings.openaiModel = v.trim() || "llama3.1";
              await this.plugin.saveSettings();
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
      .setName("Palette JSON sync")
      .setDesc("Compatible with Taxonomy Note-Taker { version: 1, slots: { ... } } JSON.")
      .addButton((b) =>
        b.setButtonText("Copy palette JSON").onClick(async () => {
          await this.plugin.copyPaletteJson();
        })
      )
      .addButton((b) =>
        b.setButtonText("Import palette JSON…").onClick(() => {
          new PaletteImportModal(this.app, async (obj) => {
            await this.plugin.importPaletteJson(obj);
            this.display();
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

    // ── Summary Output ─────────────────────────────────────────────────────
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
      id: "analyze-vault-pdf",
      name: "Analyze a vault PDF…",
      callback: () => this.openVaultPdfPicker(),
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
      name: "Import taxonomy palette JSON…",
      callback: () => {
        new PaletteImportModal(this.app, (obj) => this.importPaletteJson(obj)).open();
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension && file.extension.toLowerCase() === "pdf") {
          menu.addItem((item) => {
            item
              .setTitle("Analyze with Taxonomy PDF Triage")
              .setIcon("highlighter")
              .onClick(() => this.analyzeVaultPdf(file));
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
        menu.addItem((item) => {
          item
            .setTitle("🧠 Analyze PDF with Taxonomy PDF Triage")
            .setIcon("highlighter")
            .onClick(() => {
              if (first.openPath) {
                const vf = this.app.vault.getAbstractFileByPath(first.openPath);
                if (vf instanceof TFile && vf.extension?.toLowerCase() === "pdf") {
                  this.analyzeVaultPdf(vf);
                  return;
                }
              }
              const parsed = TriageCore.parseZotLitIndexedKey(first.indexedKey);
              if (parsed) {
                const zCtx = this.buildZoteroContextFromKey(parsed.key, parsed.groupID, null, true, first.label || parsed.key);
                this.analyzeZoteroPdf(zCtx);
              }
            });
        });
      })
    );

    this.app.workspace.onLayoutReady(() => {
      this.syncBodyCssVars();
    });
  }

  onunload() {
    for (let i = 1; i <= 9; i++) {
      removeCssVar(document.body, `--tpt-slot-${i}-rgb`);
    }
  }

  async loadSettings() {
    const saved = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
    if (this.settings.geminiModel === "gemini-2.5-flash") {
      this.settings.geminiModel = "gemini-3.5-flash-lite";
    }
    if (!Array.isArray(this.settings.ownSlots) || !this.settings.ownSlots.length) {
      this.settings.ownSlots = TriageCore.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
    }
    if (!Array.isArray(this.settings.enabledSlots)) {
      this.settings.enabledSlots = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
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

  setSlotEnabled(num, isEnabled) {
    const set = new Set((this.settings.enabledSlots || []).map(String));
    if (isEnabled) set.add(String(num));
    else set.delete(String(num));
    this.settings.enabledSlots = [...set];
  }

  syncBodyCssVars() {
    const tax = this.resolveActiveTaxonomy();
    for (const s of tax.slots) {
      const [r, g, b] = TriageCore.hexToRgb(s.hex);
      setCssVar(document.body, `--tpt-slot-${s.num}-rgb`, `${r}, ${g}, ${b}`);
    }
  }

  async copyPaletteJson() {
    const tax = this.resolveActiveTaxonomy();
    const json = JSON.stringify(TriageCore.buildPaletteJSON(tax.slots), null, 2);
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
    await this.saveSettings();
    new Notice("Imported palette JSON into Taxonomy PDF Triage.");
  }

  getLlmConfig() {
    const provider = this.settings.provider || "gemini";
    if (provider === "gemini") {
      return {
        provider: "gemini",
        apiKey: this.getSecret(SECRET_IDS.gemini, "geminiApiKey"),
        model: this.settings.geminiModel || "gemini-3.5-flash-lite",
      };
    }
    return {
      provider: "openai",
      baseURL: this.settings.openaiBaseURL || "http://localhost:11434/v1",
      apiKey: this.getSecret(SECRET_IDS.openai, "openaiApiKey"),
      model: this.settings.openaiModel || "llama3.1",
      jsonMode: !!this.settings.openaiJsonMode,
    };
  }

  ensureLlmReady(cfg) {
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      throw new Error("Set your Gemini API key in Taxonomy PDF Triage settings first.");
    }
    if (cfg.provider === "openai" && !cfg.baseURL) {
      throw new Error("Set an OpenAI-compatible Base URL in Taxonomy PDF Triage settings first.");
    }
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

  async runActiveAnalysis() {
    const activeView = this.app.workspace.getMostRecentLeaf?.()?.view;
    const activeFile = activeView?.file || this.app.workspace.getActiveFile();

    if (activeFile instanceof TFile && activeFile.extension.toLowerCase() === "pdf") {
      return this.analyzeVaultPdf(activeFile);
    }

    const vType = activeView?.getViewType?.();
    if (vType === "zotflow-zotero-reader-view" || vType === "zotflow-note-editor-view") {
      const zCtx = this.resolveZoteroContext();
      if (zCtx) return this.analyzeZoteroPdf(zCtx);
    }

    if (activeFile instanceof TFile && activeFile.extension === "md") {
      const linkedPdf = this.findLinkedPdfInMarkdown(activeFile);
      if (linkedPdf) {
        return this.analyzeVaultPdf(linkedPdf, activeFile);
      }
      const zCtx = this.resolveZoteroContext();
      if (zCtx) return this.analyzeZoteroPdf(zCtx);
    }

    return this.openVaultPdfPicker();
  }

  openVaultPdfPicker() {
    const pdfs = this.app.vault.getFiles().filter((f) => f.extension && f.extension.toLowerCase() === "pdf");
    if (!pdfs.length) {
      new Notice("No PDF files found in this vault.");
      return;
    }
    new PdfPickerModal(this.app, pdfs, (file) => {
      this.analyzeVaultPdf(file);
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

  async analyzeVaultPdf(pdfFile, preferredNote = null) {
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

      const plan = await TriageCore.runTriage({
        pages,
        taxonomy,
        opts: TriageCore.effectiveChunkOpts(cfg, {
          pagesPerChunk: this.settings.pagesPerChunk,
          overlapPages: this.settings.overlapPages,
          maxCharsPerChunk: this.settings.maxCharsPerChunk,
          maxPerPage: this.settings.maxPerPage,
        }),
        isCancelled: () => cancelled,
        onProgress: ({ chunkIndex, totalChunks }) => {
          progress.setStatus(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
        },
        llm: (prompt) => TriageCore.callLLM(cfg, prompt, httpObsidian),
      });

      progress.close();
      if (cancelled) return;

      const activeNote = this.getActiveMarkdownFile(preferredNote);
      new TriagePreviewModal(this.app, {
        title: pdfFile.basename,
        plan,
        taxonomy,
        isZoteroMode: false,
        hasActiveNote: !!activeNote,
        defaultDest: this.settings.destination,
        onConfirm: async ({ destination, includeSlots }) => {
          await this.emitVaultSummary({
            pdfFile,
            activeNote,
            plan,
            taxonomy,
            cfg,
            destination,
            includeSlots,
          });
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

  async analyzeZoteroPdf(zCtx) {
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

      const plan = await TriageCore.runTriage({
        pages,
        taxonomy,
        opts: TriageCore.effectiveChunkOpts(cfg, {
          pagesPerChunk: this.settings.pagesPerChunk,
          overlapPages: this.settings.overlapPages,
          maxCharsPerChunk: this.settings.maxCharsPerChunk,
          maxPerPage: this.settings.maxPerPage,
        }),
        isCancelled: () => cancelled,
        onProgress: ({ chunkIndex, totalChunks }) => {
          progress.setStatus(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
        },
        llm: (prompt) => TriageCore.callLLM(cfg, prompt, httpObsidian),
      });

      progress.close();
      if (cancelled) return;

      const activeNote = this.getActiveMarkdownFile(zCtx.sourceNoteFile);
      new TriagePreviewModal(this.app, {
        title: docTitle,
        plan,
        taxonomy,
        isZoteroMode: canPushHighlights,
        hasActiveNote: !!activeNote,
        defaultDest: this.settings.destination,
        onConfirm: async ({ action, destination, includeSlots }) => {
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
          });
          if (action === "apply" && canPushHighlights) {
            new Notice(`Applied ${createdCount} AI highlight(s) to Zotero (${dupSkipped} already present).`);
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

  async writeSummaryToDestination({ destination, activeNote, companionPath, sourceLink, cfg, buildBlock }) {
    this.syncBodyCssVars();

    if (destination === "clipboard") {
      const block = buildBlock("");
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(block);
        new Notice("Copied colored taxonomy summary to clipboard.");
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
      new Notice(`Saved colored taxonomy summary in ${activeNote.basename}.`);
      return;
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
      await this.app.workspace.openLinkText(normPath, "", false);
      new Notice(`Updated companion summary note: ${existing.basename}`);
      return;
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
    await this.app.workspace.openLinkText(created.path, "", false);
    new Notice(`Created companion summary note: ${created.basename}`);
  }

  async emitVaultSummary({ pdfFile, activeNote, plan, taxonomy, cfg, destination, includeSlots }) {
    const folder = this.resolveSummaryFolder(pdfFile.parent?.path || "");
    const baseName = TriageCore.sanitizeFileName(
      (this.settings.summaryNameTemplate || "{{basename}} AI Taxonomy Summary").replace(/\{\{basename\}\}/g, pdfFile.basename)
    );
    const companionPath = folder ? `${folder}/${baseName}.md` : `${baseName}.md`;

    await this.writeSummaryToDestination({
      destination,
      activeNote,
      companionPath,
      sourceLink: `[[${pdfFile.path}]]`,
      cfg,
      buildBlock: (notePath) =>
        TriageCore.formatObsidianSummary(plan, taxonomy, {
          title: pdfFile.basename,
          provider: cfg.provider,
          model: cfg.model,
          includeSlots,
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

  async emitZoteroSummary({ zCtx, attKey, libPrefix, docTitle, activeNote, plan, taxonomy, cfg, destination, includeSlots, annKeyMap, withAnnLinks }) {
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
}

module.exports = TaxonomyPdfTriagePlugin;
