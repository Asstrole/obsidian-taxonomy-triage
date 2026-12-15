<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy PDF Triage icon"> Taxonomy PDF Triage for Obsidian</h1>

Optional, **verbatim-grounded AI first-pass PDF highlighter**, **colored visual summary card builder**, and **zero-overlap Excalidraw & Shareable PDF Visual Book generator** for Obsidian (**Desktop & Mobile**, `isDesktopOnly: false`). Works standalone on any PDF or highlighted note in your vault — with or without Excalidraw installed, including a **100% Offline / Zero-AI Visual Book mode** — and integrates seamlessly with **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker)**, **[ZotLit](https://github.com/PKM-er/obsidian-zotlit)**, **[ZotFlow](https://github.com/duanxianpi/obsidian-zotflow)**, and **[Excalidraw](https://github.com/zsviczian/obsidian-excalidraw-plugin)** (zero hard dependencies).

> **Companion Research Suite:**
> - **[Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** — 3-mode floating semantic palette (`Alt+1..9`), `Aa` formatting menu, `🔊` pronunciation, and interactive colored Digest modal.
> - **[Taxonomy PDF Triage for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-triage)** — identical verbatim-grounded AI triage engine (`triage-core.js`) inside Zotero 7 Desktop.
> - **[ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge)** — unified ZotLit + ZotFlow split-pane reader, 2-way PDF-to-note drag/paste, Visual Book launcher, and inline citation popovers.

![60-Second Walkthrough Preview](docs/walkthrough-preview.gif)

> **Watch & Try It Out in 2 Minutes:**
> - **🎬 [Download Full 1080p Walkthrough Video (`walkthrough-demo.mp4`)](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest/download/walkthrough-demo.mp4)** — 50-second end-to-end visual tour of Research Objectives, Layout Previews, Batch Self-Audit, and Vector Visual Books.
> - **🎁 [Download Free CC-BY 4.0 Try-It-Out Starter Pack (`Taxonomy-Triage-Starter-Pack.zip`)](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest/download/Taxonomy-Triage-Starter-Pack.zip)** — 3 short open-access peer-reviewed PDFs + a ready-to-import dual-objective Methodology Pack so you can test every feature immediately.

![Excalidraw Visual Book Preview](docs/visual-book-preview.svg)

---

## Features

| Feature | What it does |
|---|---|
| **Verbatim AI Semantic Highlighting for Markdown ("Zing!" + Batch `.md` Triage)** | Brings your exact 9-color taxonomy to **Markdown notes, transcripts, Web Clippings, and reading notes**! Right-click 1 `.md` note, `2+` selected `.md` files (or mixed `.pdf` + `.md`), or a folder to run inline AI highlighting in the Unified Triage Workspace — or install **[Taxonomy Note-Taker `1.6.0+`](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** for a 1-click **below-selection `✨ Zing` bar** on any paragraph! Supports **4 styling recipes** (**✨ Layered Highlight + Anchor Underline** in **Same-Color** or **⇄ Cross-Code**, **🖍️ Highlights**, **🎨 Text Color**, **🖊️ Underlines**), **`Sparse` / `Balanced` / `Thorough`** density, opt-in **`🔀 Layer Over Manual`** (orthogonal AI layering on existing manual highlights without altering them), hover rationales (`title="[AI] …"`), syntax immunity (never splits frontmatter, code, math, links, or manual highlights), and lossless **`data-tnt-ai="1"`** undo/clear. |
| **Native Excalidraw & Shareable PDF Visual Books (`.excalidraw.md` & `.pdf`)** | Generates clean, uncompressed, zero-overlap Excalidraw canvases **and/or** self-contained pure-JS vector **Shareable PDF Visual Books (`.pdf`)** with clickable links, infinite zoom, and zero page-split breaks — works natively in Obsidian's built-in PDF viewer even when Excalidraw is not installed. Uses 100% dynamic contrast-safe colors from your live taxonomy (Dark, Light, or Match Obsidian). |
| **3 Selectable Visual Book Topologies** | Switch anytime between **Scholarly Bento Dashboard** (balanced 2-column masonry), **Concept-Flow Hub** (central thesis hub with curved arrows to left/right wings), and **Research Arc Storyboard** (horizontal reading-progression lanes) across both Excalidraw and PDF outputs. |
| **100% Offline / Zero-AI Visual Books & Digest Handoff** | Run **🎨 Build Visual Book from Existing Highlights (Offline / No AI)** — or click **🎨 Export as Visual Book** inside **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker) `1.4.0+`**'s Digest Modal — to turn existing coded passages or Zotero/ZotFlow PDF annotations into Excalidraw and/or PDF Visual Books with zero LLM calls. |
| **Source-Primed, Self-Documenting Research Objectives & Methodology Packs** | Optional single-pass synthesis generates a **Core Thesis** ribbon, a 3–5 pill **Conceptual Synthesis** flow diagram, and color-coded **🎯 Why It Matters** panels mapped to reusable Research Objectives (with `⤢ Expand / ⤡ Compact`, `📋 Duplicate`, `📦 Archive / ♻️ Restore`). Save any objective as a reloadable `.md` note (`_Research_Objectives`), export a full **Research Methodology Pack (`.md`)** (Taxonomy + Objectives), or import any `.md` / Pack / Triage Report / JSON with selective scope (**Import Both**, **Objectives Only**, **Taxonomy Only**). |
| **Unified Frosted-Glass Batch Workspace, Layout Preview, Re-Synthesize & Self-Audit** | Right-click any folder or multi-select `2+` PDFs → **🧠 Batch Analyze…** to open a stay-open frosted-glass workspace featuring a **live Provider / Model Switcher** (with auto-fetched local Ollama models), a **`? Quick Start`** guide, a hover/click **3-Card SVG Layout Preview Popover** (`Scholarly Bento`, `Concept Hub`, `Research Flow`), an emerald **`✔ COMPLETE`** completion banner, a promoted gold **`🎯 Re-Synthesize`** button (reuses existing companion summary highlights to test new objectives in seconds), clickable per-row **Self-Audit Health Badges** (`✅ Healthy` / `⚠️ N checks`), 1-shot **Thin-Chunk Auto-Heal**, opt-in **Color Key** & **Objective Brief** cards, and auto-saved **Full Batch Triage Reports** (`_Triage_Reports`). |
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

## 🎁 Try-It-Out Starter Pack (2-Minute CC-BY 4.0 Sandbox)

Want to test your provider setup (Gemini, Claude, OpenAI, or local Ollama) and preview Excalidraw + Shareable PDF Visual Books in under 2 minutes? Download the copyright-safe **[`Taxonomy-Triage-Starter-Pack.zip`](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest/download/Taxonomy-Triage-Starter-Pack.zip)** (3.3 MB):

- **3 Open-Access CC-BY 4.0 Peer-Reviewed PDFs** (*Human-AI Trust & Decision-Making*): `01_Framework_Li_et_al_2024_Trustworthy_AI.pdf` (*Frontiers in Psychology*), `02_Target_Kozak_Fel_2024_Trust_AI.pdf` (*Scientific Reports*), and `03_Target_Lacroux_2022_AI_Recruiting_Trust.pdf` (*Frontiers in Psychology*).
- **`methodology/Starter_Methodology_Pack.md`** — 1-click importable 9-color palette + **2 pre-primed, color-coded Research Objectives** (Gold *Trustworthy AI Triad* + Sky Blue *Decision Reliance, Bias & Governance*), plus standalone objective `.md` files and `START_HERE.md`.

**3-Step Quick Test:**
1. Copy the `pdfs/` folder into a temporary folder inside your Obsidian vault (e.g., `Triage Starter Pack/`).
2. Right-click that folder in File Explorer → **🧠 Batch Analyze PDFs in Folder…** → click **`⚙️ Manage / Create / Import Objectives…`** → **`📂 Import (.md / Note / Pack / JSON)…`** → pick `Starter_Methodology_Pack.md`.
3. Hover the **👁 Layout Preview** icon to pick `Scholarly Bento`, `Concept Hub`, or `Research Flow`, toggle Excalidraw and/or `.pdf` Visual Book output, and click **▶ Start Batch**!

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

### 3. Batch Triage Multiple PDFs, Folders, or Your Whole Vault
Process multiple PDFs sequentially in a stay-open **Batch Triage Queue** modal without tab pileup:
1. **Trigger from anywhere:**
   - **Folder:** Right-click any folder containing PDFs in File Explorer → **🧠 Batch Analyze PDFs in Folder (N)…**
   - **Multi-Select:** Select `2+` PDFs in File Explorer, right-click → **🧠 Batch Analyze N Selected PDFs…**
   - **Vault-Wide:** Command Palette → **Taxonomy PDF Triage: 🧠 Batch Analyze Vault PDFs…** (automatically excludes generated Visual Book `.pdf` files inside `visualBookFolder`).
2. **Configure Your Batch:**
   - **Live Provider / Model Switcher:** Switch between **Gemini**, **Claude**, or **OpenAI / Local Ollama** (plus `↻` Fetch Models) right in the Batch modal header; Pacing auto-updates (`0s` local vs. `2s` cloud).
   - Review the queue checklist (**`Triaged`** badges mark PDFs with an existing summary note or Visual Book; **⏭ Skip already-triaged PDFs** is checked **ON by default**).
   - Pick **Mode** (`Summary Note + Visual Book(s)`, **`🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Summary Highlights)`**, `Summary Note Only`, or `Visual Book(s) Only`), **Excalidraw & PDF outputs**, **Layout**, **Theme**, **🎨 Color Key in Visuals**, **📋 Objective Brief in Visuals**, **📊 Save Full Triage Report (.md)**, **Active Taxonomy Categories**, and **🎯 Research Objectives** (or click **`⚙️ Manage / Create / Import Objectives…`** right inside the Batch modal!).
3. **Monitor, Self-Audit & Control Live:**
   - Track overall & per-PDF progress bars, elapsed timer, clickable per-row **Self-Audit Health Badges** (`✅ Healthy` / `⚠️ N checks`), and live totals with **⏸ Pause / ▶ Resume**, **⏹ Stop**, **↻ Retry Failed**, and **📄 Open Triage Report**.
   - **Built-In Safeguards & 1-Click Undo / Reset:** Scanned 0-text PDFs skip cleanly (`⏭ No Text`), transient HTTP `429` / `503` / `529` errors retry automatically with backoff, and if a hand-edited Excalidraw file already exists mid-batch, a safe versioned copy (`Name (2).excalidraw.md`) is saved automatically. Need to undo a mistaken triage run? Click **🗑️ Clear Triage (Selected)** right inside the Batch Queue — or right-click any PDF, folder, or multi-selection → **🗑️ Undo / Clear All Triage Assets…** — to move generated summaries, PDF Visual Books, and untouched auto-generated Excalidraw canvases to **Obsidian Trash** while automatically preserving every hand-edited Excalidraw canvas, source PDF, and manual note (or run **🗑️ Undo / Strip AI Triage Blocks from Active Note** from the Command Palette).

### 4. Define Source-Primed, Multi-Color Research Objectives / Project Lenses
> **Pass 1 (Verbatim) vs. Pass 2 (Conceptual Synthesis):** Pass 1 keeps *only* verbatim PDF quotes so page citations are never fabricated. Pass 2 bridges those verified quotes to your frameworks and novel working constructs inside color-coded **`🎯 Why It Matters`** callouts (`[!tnt-objective]`, `[!tnt-objective-2]`, …) and Visual Book cards. **Your framework terms do NOT need to appear verbatim in the target PDF.**

1. Open **Settings → Taxonomy PDF Triage → Research objectives / project lenses** *or* click **`⚙️ Manage / Create Objectives…`** right inside the **Batch Queue** or **Preview** modal (click **`? Guide & Example`** anytime for a built-in walkthrough).
2. Click **`+ Add objective`**, pick a **custom block color** (default `#FFD400`), enter your overarching goal/framework, and define structured lenses (`Lens Name: clear definition…`, one per line — including novel working constructs):
   ```text
   Institutional Boundaries: Clear membership rules, leases, and governance rights
   Relational Trust: Day-to-day interpersonal reciprocity built through routine contact
   Civic-Digital Stewardship: Hybrid construct describing how online coordination supports physical shared care
   ```
3. Attach **Vault Notes** (`+ Attach Vault Note(s)…`, `🔎 Auto-Find Notes`) and/or **Zotero Library Items** (`+ Attach Zotero Item(s)…` via Zotero Local API) using the expandable **Live Search & Multi-Select Source Picker** (`Ctrl/Cmd+Click`, `Shift+Click`, stay-open **`+ Add Selected`**), then click **`✨ Distill Sources into Framework Brief`** to build an editable ~250–350 word primer stored on the profile.
4. Check one or more objectives in Settings, Preview, or Batch Queue (and optionally enable **Color Taxonomy Key** and **Research Objective Brief** in Settings → Summary Output / Visual Books).
5. **Save, Archive, Share & Reload (`1.6.0`):** Use **`⤢ Expand`**, **`📋 Duplicate`**, **`📦 Archive` / `♻️ Restore`**, **`📄 Save Objective (.md)`**, **`📦 Export Methodology Pack (.md)`**, and **`📂 Import (.md / Note / Pack / JSON)…`** (auto-prioritizing schema vault notes) to preserve, share, and reload objectives and full methodology packs cleanly across Obsidian and Zotero 7.

### 5. ZotLit, ZotFlow & `obsidian://taxonomy-triage` Cross-App Workflow
- **ZotLit Right-Click Menus (Zero Hard Dependency):** When ZotLit is installed, right-clicking any item in ZotLit's library view (`zotlit:item-menu`) or attachments menu (`zotlit:attachments-menu`) automatically shows **🧠 Analyze PDF with Taxonomy PDF Triage**, **🎨 Generate Excalidraw Visual Book**, and **🎨 Build Offline Visual Book (From Zotero Highlights)**.
- **ZotFlow Local Cache First:** Reads PDFs directly from ZotFlow's local IndexedDB cache (`zotflow-dev`) before falling back to Zotero Cloud — enabling fast analysis even without cloud PDF sync.
- **1-Click Trigger From Zotero 7 (`obsidian://taxonomy-triage`):**
  ```text
  obsidian://taxonomy-triage?action=visual-book&key=ABCD1234&libraryID=1&mode=ai
  obsidian://taxonomy-triage?action=visual-book&key=ABCD1234&mode=offline&openExisting=1
  ```

---

## Bring Your Own Key (BYOK), Network & Privacy Disclosure

- **Zero Telemetry & Explicit User Trigger Only:** This plugin collects zero analytics or telemetry and makes zero automatic background network requests. Offline Visual Book mode (`Build Visual Book from Existing Highlights`) works 100% offline with zero external requests.
- **Disclosed Optional Network Endpoints (User-Configured & User-Triggered Only):**

| Endpoint | When Used | Data Sent | Optional / Local Alternative |
|---|---|---|---|
| `generativelanguage.googleapis.com` | Only when you select **Google Gemini API** and run Analyze, Zing, Distill, or `↻ Fetch models` | Extracted PDF/note text chunks & your taxonomy/objective prompts + your API key | Use local Ollama (`localhost:11434`) or Offline mode |
| `api.anthropic.com` | Only when you select **Anthropic Claude API** and run Analyze, Zing, Distill, or `↻ Fetch models` | Extracted PDF/note text chunks & your taxonomy/objective prompts + your API key | Use local Ollama (`localhost:11434`) or Offline mode |
| User-configured OpenAI-compatible URL (e.g., `http://localhost:11434/v1`, `api.openai.com`, `openrouter.ai`, `api.groq.com`) | Only when you select **OpenAI-compatible / Local Ollama** and run Analyze, Zing, Distill, or `↻ Fetch models` | Extracted PDF/note text chunks & prompts (+ optional API key for cloud endpoints) | Default local Ollama/LM Studio stays 100% on-device |
| `http://127.0.0.1:23119` (Zotero Desktop Local HTTP API) | Only when reading local Zotero PDFs/annotations/items for Zotero-linked notes or Objective Context Sources | Local loopback read requests only (never leaves your computer) | Disabled automatically when Zotero is not running |
| `https://api.zotero.org` | Only if you explicitly enable Zotero Cloud write-back / PDF fallback and supply a Zotero Web API key | Optional `linked_url` attachment creation/update (`🎨 Visual Book`) or item/PDF read | Leave Zotero API key blank to disable completely |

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
