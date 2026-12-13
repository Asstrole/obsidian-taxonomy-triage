# Changelog

## 1.1.1 — 2026-12-13

- **Updated Default Gemini Model (`gemini-3.5-flash-lite`):** Switched the default Gemini model ID from deprecated `gemini-2.5-flash` (which returns HTTP 404 for new Google AI Studio keys) to `gemini-3.5-flash-lite`, auto-migrated existing default `gemini-2.5-flash` settings on load, and updated API key placeholders to reflect both `AIza...` and `AQ....` Google AI Studio keys.

## 1.1.0 — 2026-12-13

- **First-Class ZotLit & ZotFlow Entrypoints:** Added passive `zotlit:item-menu` and `zotlit:attachments-menu` right-click menu hooks (zero hard dependency on ZotLit), ZotLit frontmatter & body-link PDF detection, and `zotflow-note-editor-view` parent-item detection so you can trigger AI PDF triage from any ZotLit or ZotFlow surface.
- **ZotFlow Local IndexedDB Cache First (No Cloud Download Required):** Reads PDF buffers directly from ZotFlow's `"zotflow-dev"` IndexedDB cache before falling back to Zotero Cloud, enabling instant Summary-Only triage even when PDFs are stored locally or without a Zotero Write API key.
- **Gemini 2.5 Thinking & Ollama Reliability Hardening:** Filters out Gemini `thought` parts, raises Gemini `maxOutputTokens` to `8192`, strips `<think>…</think>` blocks from local reasoning models, provides a compact JSON schema skeleton for 7B/8B Ollama models, and automatically caps local Ollama (`localhost:11434`) chunks to `<= 3` pages / `10,000` chars so stock 4096-token Ollama installs never truncate the system prompt.
- **Layer 1 Visual Box Parity:** Updated shared `formatZoteroSummaryHTML()` to wrap each category in colored `<blockquote>` boxes matching `Taxonomy Note-Taker v1.3.0+`.

## 1.0.0 — 2026-12-13

- Initial standalone release (`isDesktopOnly: false`, Desktop & Mobile).
- Built-in `loadPdfJs()` coordinate extraction with de-hyphenated & multi-column verbatim quote verification.
- Dynamic taxonomy inheritance from `taxonomy-notetaker` with built-in 9-slot fallback and Palette JSON sync.
- Bring Your Own Key (BYOK) support for Google Gemini API and OpenAI-compatible / local Ollama endpoints.
- Preview-first modal, `[!tnt-1]` … `[!tnt-9]` colored summary callout cards, and optional Zotero Web API v3 + ZotFlow highlight sync/clear.
