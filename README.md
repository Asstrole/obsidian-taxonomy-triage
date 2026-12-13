# Taxonomy PDF Triage for Obsidian

Optional, verbatim-grounded AI first-pass PDF highlighter and colored visual summary card builder for Obsidian (Desktop & Mobile).

## Features

- **100% Pure Obsidian & Web APIs (`isDesktopOnly: false`):** Uses Obsidian's built-in `loadPdfJs()` and `requestUrl()`. Zero Python, zero native binaries, zero Node.js `fs` or `child_process` dependencies.
- **Dynamic Taxonomy Discovery:** Automatically inherits your live custom semantic colors, names, and meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker) when installed, or falls back to the built-in 9-slot scholarly taxonomy with full `{ version: 1, slots: { ... } }` Palette JSON import/export.
- **Hard Verbatim Grounding:** Every proposed quote is normalized (ligatures, curly quotes, soft hyphens, line-wrap hyphens) and verified against the PDF's actual text layer and column reading order. Any quote that cannot be verified verbatim is dropped automatically.
- **Preview-First Workflow:** Inspect verified highlights grouped by color, review dropped/unverified proposals, toggle individual categories, and choose your summary destination before writing anything.
- **Colored Visual Summary Callouts:** Generates `[!tnt-1]` … `[!tnt-9]` colored callout cards inside `<!-- TNT_AI_SUMMARY_START -->` … `<!-- TNT_AI_SUMMARY_END -->` markers with clickable `[[PDF#page=X]]` deep links (or `zotero://open-pdf/...` links in optional Zotero mode).
- **Optional Zotero Cloud / ZotFlow Mode:** When enabled, pushes verified `#ai-first-pass` annotations via the Zotero Web API v3 and triggers ZotFlow sync, with a 1-click **Clear `[AI]` first-pass highlights on this Zotero PDF** command that leaves manual highlights untouched.

## Bring Your Own Key & Privacy Disclosure

- **Explicit User Trigger Only:** PDF text is sent to your configured LLM endpoint **only** when you explicitly run an Analyze command. Nothing runs automatically in the background.
- **Supported Providers:**
  - **Google Gemini API** (e.g., `gemini-2.5-flash`) with structured JSON schema output.
  - **OpenAI-Compatible Endpoints** (OpenAI, OpenRouter, Groq, or **100% local private Ollama / LM Studio** at `http://localhost:11434/v1` so PDF text never leaves your device).
- **Credential Storage:** Uses `app.secretStorage` when available on your version of Obsidian, falling back to local `data.json` only if `secretStorage` is unavailable.
- **Scanned PDFs:** Scanned PDFs without an embedded text layer produce zero verifiable highlights; run OCR first before analyzing.

## Installation

Install via [BRAT](https://github.com/TfTHacker/obsidian42-brat) or copy `main.js`, `manifest.json`, and `styles.css` from the latest release into `<Vault>/.obsidian/plugins/taxonomy-pdf-triage/`.

## License

MIT
