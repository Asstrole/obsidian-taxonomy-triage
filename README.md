<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy PDF Triage icon"> Taxonomy PDF Triage for Obsidian</h1>

Optional, **verbatim-grounded AI first-pass PDF highlighter** and **colored visual summary card builder** for Obsidian (**Desktop & Mobile**, `isDesktopOnly: false`). Works standalone on any PDF in your vault — and integrates seamlessly with **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker)**, **[ZotLit](https://github.com/PKM-er/obsidian-zotlit)**, and **[ZotFlow](https://github.com/duanxianpi/obsidian-zotflow)** (zero hard dependencies).

> **Companion Research Suite:**
> - **[Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** — 3-mode floating semantic palette (`Alt+1..9`), `Aa` formatting menu, `🔊` pronunciation, and interactive colored Digest modal.
> - **[Taxonomy PDF Triage for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-triage)** — identical verbatim-grounded AI triage engine (`triage-core.js`) inside Zotero 7 Desktop.
> - **[ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge)** — unified ZotLit + ZotFlow split-pane reader, 2-way PDF-to-note drag/paste, and inline citation popovers.

![Obsidian AI Visual Summary Cards](docs/summary-cards.svg)

---

## Features

| Feature | What it does |
|---|---|
| **100% Pure Obsidian & Web APIs** | Uses Obsidian's built-in `loadPdfJs()` and `requestUrl()` (`isDesktopOnly: false`). Zero Python, zero native binaries, zero `fs` or `child_process`. Works on desktop and mobile. |
| **Dynamic Taxonomy Discovery** | Automatically inherits live custom colors, names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker) when installed, or falls back to the built-in 9-slot scholarly taxonomy with `{ version: 1, slots: { ... } }` Palette JSON import/export. |
| **Hard Verbatim Grounding** | Normalizes ligatures, curly quotes, soft hyphens, and line-wrap hyphens, then verifies every proposed quote word-for-word against the PDF's text layer with multi-column fallback. Unverified or fabricated quotes are dropped automatically. |
| **Vault PDFs + ZotLit + ZotFlow Entrypoints** | Analyze active vault PDFs, linked PDFs from Markdown notes, ZotFlow Reader tabs, ZotFlow standalone child-note tabs, ZotLit Library items (`zotlit:item-menu`), ZotLit attachments (`zotlit:attachments-menu`), or ZotLit/ZotFlow literature notes (`zotero-key` / `item-key`). |
| **Local ZotFlow Cache + Optional Cloud Sync** | Reads PDFs from ZotFlow's IndexedDB cache automatically when available (allowing Summary-Only triage even with Zotero Cloud disabled), or downloads & pushes `#ai-first-pass` annotations via Zotero Web API v3 with 1-click **Clear `[AI]` First-Pass Highlights**. |
| **Preview-First Modal** | Inspect verified quotes grouped by color, inspect dropped quotes, toggle individual taxonomy slots, and pick destination (**Append/Upsert in Active Note**, **Create Companion Summary Note**, or **Copy Markdown**) before anything is written. |
| **Idempotent Visual Summary Cards** | Inserts `[!tnt-1]` … `[!tnt-9]` color-accented callout cards inside `<!-- TNT_AI_SUMMARY_START -->` … `<!-- TNT_AI_SUMMARY_END -->` markers with clickable `[[PDF#page=X]]` or `zotero://open-pdf/...` back-links. Re-running updates only that block and never touches your personal notes. |

![Verbatim-Grounded AI PDF Triage Pipeline](docs/workflow.svg)

---

## Bring Your Own Key (BYOK) & Privacy

- **Explicit User Trigger Only:** PDF text is sent to your configured endpoint **only** when you run an Analyze command or right-click menu action. Nothing runs automatically in the background.
- **Supported Providers:**
  - **Google Gemini API** (e.g., `gemini-3.5-flash-lite`) with structured JSON schema output and automatic Gemini thinking-part filtering.
  - **OpenAI-Compatible / Local Ollama / LM Studio** (`http://localhost:11434/v1`) — 100% local & private with zero API key (also strips `<think>...</think>` blocks for reasoning models like `qwen3` and `deepseek-r1`).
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

## Quick-Start How-To

### 1. Configure Your AI Provider (Local Ollama or Gemini)
Open **Settings → Taxonomy PDF Triage**:
- **Local Private Ollama (No API Key):**
  1. Run `ollama pull qwen2.5:7b` (and ensure Ollama runs with `OLLAMA_ORIGINS=*`).
  2. Set **Provider** → `OpenAI-compatible / Local Ollama / LM Studio`, **Base URL** → `http://localhost:11434/v1`, **Model** → `qwen2.5:7b`.
  3. Click **Test connection**.
- **Google Gemini API:**
  1. Set **Provider** → `Google Gemini API`, paste your Gemini API key (`AIza...` or `AQ....`, stored in `app.secretStorage`), keep `gemini-3.5-flash-lite`, and click **Test connection**.

### 2. Run Triage From Any Entrypoint
- **Vault PDF:** Right-click any `.pdf` in the File Explorer → **🧠 Analyze PDF with Taxonomy PDF Triage**, or open the PDF and run **Analyze active PDF** from the Command Palette.
- **ZotLit Library / Attachments:** Right-click any ZotLit item or attachment → **🧠 Analyze PDF with Taxonomy PDF Triage**.
- **ZotFlow PDF Reader / Child Note / Literature Note:** Run **Taxonomy PDF Triage: Analyze active PDF** — automatically detects the Zotero attachment, checks ZotFlow's local cache first, and optionally pushes `#ai-first-pass` highlights to Zotero Cloud (if enabled in Settings).
- **Local-Only Zotero Storage Note:** If your Zotero PDFs are stored locally on disk and not synced to Zotero Cloud, run **[Taxonomy PDF Triage for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-triage)** directly inside Zotero Desktop (or drop the PDF into your vault).

---

## Sample Output (Rendered Obsidian Callouts)

```markdown
<!-- TNT_AI_SUMMARY_START -->
## 🧠 AI Taxonomy Summary — Urban Commons & Trust
*Verified: 8 · Skipped: 1 · Pages: 14 · Provider: openai (`qwen2.5:7b`) · 2026-12-13*

> [!tnt-4]+ 🟢 Green — Results, Findings, Assertions, Outcomes, Effects (3)
> - **Takeaway:** Routine weekly participation correlates strongly with perceived neighbor trust [[study.pdf#page=1|p. 101]]
> - “Survey responses from 212 gardeners indicate weekly participation raised neighbor trust.” [[study.pdf#page=1|p. 101]]
>   - *[AI]* Primary empirical survey result linking participation cadence to social trust.
<!-- TNT_AI_SUMMARY_END -->
```

---

## License

[MIT](LICENSE)
