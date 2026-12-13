<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy PDF Triage icon"> Taxonomy PDF Triage for Obsidian</h1>

Optional, **verbatim-grounded AI first-pass PDF highlighter**, **colored visual summary card builder**, and **zero-overlap Excalidraw & Shareable PDF Visual Book generator** for Obsidian (**Desktop & Mobile**, `isDesktopOnly: false`). Works standalone on any PDF or highlighted note in your vault — with or without Excalidraw installed, including a **100% Offline / Zero-AI Visual Book mode** — and integrates seamlessly with **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker)**, **[ZotLit](https://github.com/PKM-er/obsidian-zotlit)**, **[ZotFlow](https://github.com/duanxianpi/obsidian-zotflow)**, and **[Excalidraw](https://github.com/zsviczian/obsidian-excalidraw-plugin)** (zero hard dependencies).

> **Companion Research Suite:**
> - **[Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** — 3-mode floating semantic palette (`Alt+1..9`), `Aa` formatting menu, `🔊` pronunciation, and interactive colored Digest modal.
> - **[Taxonomy PDF Triage for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-triage)** — identical verbatim-grounded AI triage engine (`triage-core.js`) inside Zotero 7 Desktop.
> - **[ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge)** — unified ZotLit + ZotFlow split-pane reader, 2-way PDF-to-note drag/paste, Visual Book launcher, and inline citation popovers.

![Excalidraw Visual Book Preview](docs/visual-book-preview.svg)

---

## Features

| Feature | What it does |
|---|---|
| **Native Excalidraw & Shareable PDF Visual Books (`.excalidraw.md` & `.pdf`)** | Generates clean, uncompressed, zero-overlap Excalidraw canvases **and/or** self-contained pure-JS vector **Shareable PDF Visual Books (`.pdf`)** with clickable links, infinite zoom, and zero page-split breaks — works natively in Obsidian's built-in PDF viewer even when Excalidraw is not installed. Uses 100% dynamic contrast-safe colors from your live taxonomy (Dark, Light, or Match Obsidian). |
| **3 Selectable Visual Book Topologies** | Switch anytime between **Scholarly Bento Dashboard** (balanced 2-column masonry), **Concept-Flow Hub** (central thesis hub with curved arrows to left/right wings), and **Research Arc Storyboard** (horizontal reading-progression lanes) across both Excalidraw and PDF outputs. |
| **100% Offline / Zero-AI Visual Books & Digest Handoff** | Run **🎨 Build Visual Book from Existing Highlights (Offline / No AI)** — or click **🎨 Export as Visual Book** inside **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker) `1.4.0+`**'s Digest Modal — to turn existing coded passages or Zotero/ZotFlow PDF annotations into Excalidraw and/or PDF Visual Books with zero LLM calls. |
| **Conceptual Synthesis & Source-Primed, Multi-Color Research Objectives** | Optional single-pass synthesis over verified highlights generates a **Core Thesis** ribbon, a 3–5 pill **Conceptual Synthesis** flow diagram, and one or more color-coded **🎯 Why It Matters** panels mapped to your user-defined Research Objectives. Attach **Vault Notes** or **Zotero Library Items** as Context Sources, click **✨ Distill Sources into Framework Brief** to prime frameworks and novel working constructs, assign a distinct color per objective, and enable multiple objectives simultaneously — every connection is anchored to surviving verified `highlightIds` (your framework terms do not need to appear verbatim in the target PDF). |
| **Automatic Idempotent Zotero Linking** | When Zotero integration is enabled, automatically attaches (or updates via `PATCH`) a clickable **`🎨 Visual Book (Excalidraw)`** `linked_url` (`obsidian://open?...`) child attachment on the parent Zotero item and triggers ZotFlow sync — zero duplicates across Zotero Desktop, Zotero Web, ZotLit, and ZotFlow. |
| **Manual-Edit Safety Guard** | Stores a deterministic `tpt_generated_hash` in frontmatter: untouched generated Visual Books update cleanly in place, while hand-edited canvases prompt before writing (**Overwrite Existing**, **Save as Versioned Copy `(2)`**, or **Cancel**). |
| **100% Pure Obsidian & Web APIs** | Uses Obsidian's built-in `loadPdfJs()` and `requestUrl()` (`isDesktopOnly: false`). Zero Python, zero native binaries, zero `fs` or `child_process`. Works on desktop and mobile. |
| **Dynamic Taxonomy Discovery & Palette Sync** | Automatically inherits live custom colors, names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker) when installed, or uses the editable built-in 9-slot palette with `{ version: 1, slots, objectives }` JSON export/import. |
| **Stay-Open Batch Queue (Folder, Multi-Select & Vault)** | Right-click any folder containing PDFs, multi-select `2+` PDFs in File Explorer, or run **🧠 Batch Analyze Vault PDFs…** to open a stay-open sequential queue with **Skip already-triaged PDFs** (ON by default), live overall & per-PDF progress bars, scanned-PDF skipping, automatic HTTP `429`/`503` backoff retry, non-destructive Visual Book saving, and **Pause / Resume / Stop / Retry Failed** controls. |
| **Hard Verbatim Grounding & High-Recall Chunking** | Strips top/bottom running headers & page numbers from two-column PDFs, normalizes ligatures, curly quotes, soft hyphens, and line-wrap hyphens, skips pure References/Bibliography tail pages automatically, and verifies every proposed quote word-for-word against the PDF's text layer. Unverified or fabricated quotes are dropped automatically. |
| **Idempotent Visual Summary Cards & Visual Output Links** | Inserts `[!tnt-1]` … `[!tnt-9]` and `[!tnt-objective]` color-accented callout cards inside `<!-- TNT_AI_SUMMARY_START -->` … `<!-- TNT_AI_SUMMARY_END -->` markers with clickable `[[PDF#page=X]]` or `zotero://open-pdf/...` back-links, plus an automatic **`**Visual Outputs:**`** link bar inside the summary header callout and source-note banner pointing directly to your generated `.excalidraw.md` and/or `.pdf` Visual Books. |

![Obsidian AI Visual Summary Cards](docs/summary-cards.svg)

![Verbatim-Grounded AI PDF Triage Pipeline](docs/workflow.svg)

---

## Excalidraw Visual Books — How-To

### 1. Generate From Any PDF (AI First Pass + Visual Book)
1. Trigger from any entrypoint:
   - Command Palette: **Taxonomy PDF Triage: 🎨 Analyze PDF & Generate Excalidraw Visual Book** (or **🧠 Batch Analyze Vault PDFs…** for batch processing)
   - File Explorer: right-click any `.pdf` → **🎨 Generate Excalidraw Visual Book**, right-click a folder → **🧠 Batch Analyze PDFs in Folder…**, or multi-select `2+` PDFs → **🧠 Batch Analyze N Selected PDFs…**
   - ZotLit Library or Attachments menu: right-click any item → **🎨 Generate Excalidraw Visual Book**
   - ZotFlow PDF Reader, standalone child note, or Literature Note (`zotero-key` / `item-key`)
2. Inspect verified highlights in the Preview Modal, choose a **Research Objectives / Project Lens** (optional), select your **Layout** (`Scholarly Bento`, `Concept Hub`, or `Research Flow`) and **Theme** (`Match Obsidian`, `Dark`, or `Light`), and optionally check **📄 Also export shareable PDF (.pdf)** (generate Excalidraw only, PDF only, or both together).
3. Click **🎨 Visual Book only**, **Build colored summary only**, or **Apply highlights + build colored summary**.
4. The generated `.excalidraw.md` (or `.pdf`, opening natively in Obsidian's built-in PDF viewer even without Excalidraw) opens in a split tab, clickable links to every generated visual output are embedded inside the Triage Summary callout and source-note banner, and (when Zotero integration is enabled) a clickable `🎨 Visual Book (Excalidraw)` link is automatically attached to the parent Zotero item.

### 2. Build a Visual Book Offline (Zero AI / Existing Manual Highlights)
- Open any highlighted Literature Note (with `<mark class="hl-...">`, colored `<span>`/`<u>`, ZotFlow callouts, or `[!tnt-1..9]` callouts), ZotFlow PDF Reader tab, or right-click a ZotLit item → **🎨 Build Offline Visual Book (From Zotero Highlights)**.
- Or run **Taxonomy PDF Triage: 🎨 Build Excalidraw Visual Book from Existing Highlights (Offline / No AI)** from the Command Palette.
- Or click **🎨 Export as Visual Book** right inside **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker) `1.4.0+`**'s Taxonomy Digest Modal to hand filtered note or PDF passages straight into the Offline Visual Book builder (supporting Excalidraw, Shareable PDF, all 3 layouts, and automatic Zotero linking).
- Reads existing highlights from the active note, ZotFlow's IndexedDB cache, or Zotero 7's Local HTTP API (`localhost:23119`) and renders a full Excalidraw and/or PDF Visual Book with zero LLM calls.

### 3. Define Source-Primed, Multi-Color Research Objectives / Project Lenses
1. Open **Settings → Taxonomy PDF Triage → Research objectives / project lenses** (click **? Guide & Example** anytime for a walkthrough of Verbatim Pass 1 vs. Conceptual Pass 2).
2. Click **+ Add objective**, pick a custom **block color** (default warm yellow `#FFD400`), enter your profile name, overarching goal/framework, and structured analytical lenses (`Lens Name: clear definition…`, one per line — including novel working constructs).
3. Attach **Vault Notes** (`+ Attach Vault Note…`, `🔎 Auto-Find Notes`) and/or **Zotero Library Items** (`+ Attach Zotero Item…`) as Context Sources, then click **✨ Distill Sources into Framework Brief** to build a crisp, editable primer stored on the profile.
4. Check one or more objectives in Settings or inside the Preview Modal. Pass 1 uses them as a soft reading-priority cue; Pass 2 maps grounded conceptual connections into a dedicated color-coded `🎯 Why It Matters` callout (`[!tnt-objective]`, `[!tnt-objective-2]`, …) and color-coded Excalidraw / PDF Visual Book card per objective.
5. Use **Copy objectives JSON** / **Import objectives JSON…** to sync profiles across vaults and Zotero 7.

### 4. Deep-Link Trigger via `obsidian://taxonomy-triage`
Trigger Visual Book creation (or open an existing Visual Book) directly from Zotero 7 or scripts:

```text
obsidian://taxonomy-triage?action=visual-book&key=ABCD1234&libraryID=1&mode=ai
obsidian://taxonomy-triage?action=visual-book&key=ABCD1234&mode=offline&openExisting=1
```

---

## Bring Your Own Key (BYOK) & Privacy

- **Explicit User Trigger Only:** PDF text is sent to your configured endpoint **only** when you run an Analyze command or right-click menu action. Nothing runs automatically in the background. Offline Visual Book mode never makes any LLM request.
- **Supported Providers (+ Live `↻ Fetch models`):**
  - **Google Gemini API** (default `gemini-3.8-flash`, with Gemini 4 Hydrogen / Neon / Carbon & `gemini-3.5-flash-lite` presets) with structured JSON schema output and automatic Gemini thinking-part filtering.
  - **Anthropic Claude API** (`claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`) via pure HTTPS Messages API (`x-api-key` stored in `app.secretStorage`).
  - **OpenAI-Compatible / Local Ollama / LM Studio / OpenRouter / Groq** — 1-click endpoint presets; run 100% local & private via Ollama (`http://localhost:11434/v1`) or LM Studio with zero API key (strips `<think>...</think>` blocks and caps local Ollama chunks to `<= 3` pages / `10,000` chars).
- **Credential Storage:** Uses Obsidian's `app.secretStorage` when available, falling back to `data.json` only on older Obsidian builds without `secretStorage`.
- **Scanned PDFs:** PDFs without an embedded text layer yield zero verifiable highlights; run OCR before analyzing.

---

## Installation

### Option A — Install via BRAT (1-Click Auto-Updates)
1. Install **[BRAT](https://obsidian.md/plugins?id=obsidian42-brat)** from Community Plugins.
2. Open **Settings → BRAT → Add Beta plugin** and enter:
   ```text
   Asstrole/obsidian-taxonomy-triage
   ```
3. Enable **Taxonomy PDF Triage** under **Settings → Community plugins**.

### Option B — Manual Release Install
1. Download `main.js`, `manifest.json`, and `styles.css` from the [Latest Release](https://github.com/Asstrole/obsidian-taxonomy-triage/releases/latest).
2. Place them into `<YourVault>/.obsidian/plugins/taxonomy-pdf-triage/` and enable the plugin in Obsidian.

---

## Quick-Start Provider Setup

Open **Settings → Taxonomy PDF Triage**:
- **Local Private Ollama (No API Key):**
  1. Run `ollama pull qwen2.5:7b` (and ensure Ollama runs with `OLLAMA_ORIGINS=*`).
  2. Set **Provider** → `OpenAI-compatible / Local Ollama / LM Studio`, **Base URL** → `http://localhost:11434/v1`, **Model** → `qwen2.5:7b`.
  3. Click **Test connection**.
- **Google Gemini API:**
  1. Set **Provider** → `Google Gemini API`, paste your Gemini API key (`AIza...` or `AQ....`, stored in `app.secretStorage`), pick `gemini-3.8-flash` (or click **↻ Fetch models**), and click **Test connection**.
- **Anthropic Claude API:**
  1. Set **Provider** → `Anthropic Claude API`, paste your Anthropic API key (`sk-ant-...`), pick `claude-sonnet-5-5` (or click **↻ Fetch models**), and click **Test connection**.

---

## License

[MIT](LICENSE)
