# Contributing to Taxonomy PDF Triage for Obsidian

Thank you for your interest in contributing to **Taxonomy PDF Triage for Obsidian**!

## Reporting Issues

- Open a GitHub issue with your Obsidian version, OS/platform (Desktop or Mobile), plugin version, active LLM provider (Gemini, Claude, OpenAI-compatible, or local Ollama), and steps to reproduce.
- For UI or highlighting issues, include a short anonymized snippet or screenshot (omit API keys and private document text).

## Local Development

The build uses **pure Node.js built-ins** with zero external npm runtime dependencies (`isDesktopOnly: false`):

```bash
git clone https://github.com/Asstrole/obsidian-taxonomy-triage.git
cd obsidian-taxonomy-triage
npm run build
npm test
```

## Coding & Obsidian Plugin Guidelines

- Keep `isDesktopOnly: false` (no Node `fs`, `child_process`, or platform-specific binaries).
- Use Obsidian APIs (`requestUrl`, `loadPdfJs`, `vault.create`/`modify`/`createBinary`, `workspace.getMostRecentLeaf()`) rather than deprecated `activeLeaf` or raw `innerHTML` on untrusted strings.
- Avoid `!important` and `text-decoration` overrides in `styles.css` so theme compatibility remains clean.
- Keep `src/core/triage-core.js` and `src/core/visual-book-core.js` pure JavaScript (shared byte-for-byte with [Taxonomy PDF Triage for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-triage)).
- Ensure `npm run build` and `npm test` pass with zero errors before opening a pull request.

## Pull Requests

1. Fork the repository and create a focused branch from `main`.
2. Add or update unit tests in `test/` for core logic changes.
3. Submit a pull request describing the motivation, behavior change, and verification steps.
