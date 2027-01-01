<div align="center">

<img src="docs/aporia-atelier-pill.svg" width="308" alt="Aporia Atelier">
<br>
<img src="docs/aporia-atelier-orb.svg" width="140" alt="Aporia Atelier Emblem (Beta)">
<br>
<img src="docs/release-date-badge.svg" height="26" alt="Public Beta · Zotero 7–11 &amp; Obsidian">

<h1>Taxonomy Triage</h1>

<img src="docs/layer-badge.svg" height="26" alt="L2 · TRIAGE">

<p><strong>Layer 2 · AI Triage &amp; Command Center Suite Plugin for Aporia Atelier</strong><br>
<sub>Obsidian (Desktop &amp; Mobile) · <code>v1.33.12</code> · Local-First · Verbatim-Grounded · Companion: <a href="https://github.com/Asstrole/zotero-taxonomy-triage">Zotero 7–11 Edition</a></sub></p>

<p><sub><a href="https://github.com/Asstrole/obsidian-taxonomy-zotero-sync">L0 · Zotero Desk</a> · <a href="https://github.com/Asstrole/zotero-library-sentinel">L0 · Sentinel</a> · <a href="https://github.com/Asstrole/obsidian-taxonomy-notetaker">L1 · Note-Taker</a> · <a href="https://github.com/Asstrole/obsidian-qualitative-studio">L1.5 · Qualitative</a> · <strong>L2 · Triage</strong> · <a href="https://github.com/Asstrole/obsidian-taxonomy-constellation">L3 · Constellation</a> · <a href="https://github.com/Asstrole/obsidian-evidence-loom">L3.5 · Loom</a> · <a href="https://github.com/Asstrole/obsidian-citation-provenance">L4 · Provenance</a> · <a href="https://github.com/Asstrole/obsidian-atelier-organon">L5 · Organon</a> · <a href="https://github.com/Asstrole/obsidian-vault-fleet-sync">Fleet Sync</a> · <a href="https://github.com/Asstrole/aporia-atelier-mcp">MCP</a></sub></p>

<p><sub><strong>Jump to:</strong> <a href="#whats-new-in-v13312">What's New</a> · <a href="#installation">Install</a> · <a href="#1-zero-download-60-second-onboarding--discipline-presets">60s Demo &amp; Quick Start</a> · <a href="#features">Features</a> · <a href="#bring-your-own-key-byok-network--privacy-disclosure">Privacy &amp; Security</a> · <a href="TESTING.md">Testing &amp; Status</a> · <a href="#citing-in-academic-work-apa-7th--bibtex">Cite (APA 7)</a> · <a href="CHANGELOG.md">Changelog</a></sub></p>

</div>

<!-- AA_BETA_CALLOUTS_START -->
<table>
  <tr>
    <td width="86" align="center" valign="middle"><img src="docs/bento-beta-alert.svg" width="72" alt="Beta Alert"></td>
    <td valign="middle"><strong>ALERT:</strong> This software is in <strong>Public Beta</strong>. Core workflows are feature-complete and heavily tested, though rough edges may remain: back up your vault and Zotero library first, and press <code>F4</code> (<strong>Organon Suite Doctor</strong>) or use the built-in reporting tools to file PII-scrubbed feedback effortlessly.</td>
  </tr>
  <tr>
    <td width="86" align="center" valign="middle"><img src="docs/bento-suite-install.svg" width="72" alt="Suite Quick Install"></td>
    <td valign="middle"><strong>NOTE:</strong> Bootstrap <strong>Vault Fleet Sync</strong> or <strong>Taxonomy Triage</strong> via <strong>BRAT</strong> (or a GitHub Release <code>.xpi</code> / <code>.zip</code>), then copy companion BRAT slugs in 1 click (or download Zotero <code>.xpi</code> releases) from <strong>Vault Fleet Sync</strong> or <strong>Taxonomy Triage&#39;s Command Center (Cockpit Tab)</strong>. Suggestions and feedback are encouraged for future updates.</td>
  </tr>
</table>
<!-- AA_BETA_CALLOUTS_END -->

Optional, **verbatim-grounded AI first-pass PDF & Markdown highlighter**, **colored visual summary card builder**, **5-pack Curated Discipline Methodology gallery**, and **zero-overlap Excalidraw, SVG & Shareable PDF Visual Book + 16:9 Seminar Slide Deck generator** for Obsidian (**Desktop & Mobile**, `isDesktopOnly: false`). Works standalone on any PDF or highlighted note in your vault, with or without Excalidraw installed, including a **100% Offline / Zero-AI Visual Book mode** and an **in-app 60-Second Zero-Download Live Playground (`🧪`)**, and integrates seamlessly with **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker)**, **[Taxonomy Constellation](https://github.com/Asstrole/obsidian-taxonomy-constellation)**, **[Citation Provenance Auditor](https://github.com/Asstrole/obsidian-citation-provenance)**, **[Vault Fleet Sync](https://github.com/Asstrole/obsidian-vault-fleet-sync)**, **[ZotLit](https://github.com/PKM-er/obsidian-zotlit)**, **[ZotFlow](https://github.com/duanxianpi/obsidian-zotflow)**, and **[Excalidraw](https://github.com/zsviczian/obsidian-excalidraw-plugin)** (zero hard dependencies).

> **Aporia Atelier Suite (Local-First Modular Architecture):**
> - **L0 · [Zotero Desk](https://github.com/Asstrole/obsidian-taxonomy-zotero-sync) (`v1.18.15`) & [Library Sentinel](https://github.com/Asstrole/zotero-library-sentinel) (`v1.3.14`):** Full 3-pane Zotero library browser, Personal & Group sync, Living Frontier OpenAlex snowballing & Multi-Reference Bibliography Chaser, native in-tab PDF Reader with exact-coordinate deep links, WYSIWYG Zotero Note editing, Visual Import Template Studio, and 7-Channel Hygiene.
> - **L1 · [Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker) (`v1.16.12`) & [for Zotero 7–11](https://github.com/Asstrole/zotero-taxonomy-notetaker) (`v1.16.11`):** 3-mode floating palette + Vertical Edge Rail (`Alt+1..9`, `Alt+0` clear formatting), hierarchical `#subcode` chips, Preview-First Batch Recolor, WCAG 2.1 4-Tab Auditor, and interactive `L0–L5` Pipeline Stage Pills.
> - **L1.5 · [Qualitative Studio for Obsidian](https://github.com/Asstrole/obsidian-qualitative-studio) (`v1.3.12`) & [for Zotero 7–11](https://github.com/Asstrole/zotero-qualitative-studio) (`v1.0.7`):** Local-first CAQDAS workbench with hierarchical `#subcode` codebook tree, playable 24s audio waveform demo, draggable Bento co-occurrence/saturation analytics, IRB Shield, and pure-JS REFI-QDA `.qdpx` round-tripping.
> - **L2 · [Taxonomy Triage for Zotero 7–11](https://github.com/Asstrole/zotero-taxonomy-triage) (`v1.32.12`):** Native Zotero `Aporia Atelier` item-tree column, byte-identical multi-modality verbatim AI & `$0.00` offline triage (PDF, Vision/OCRmyPDF, EPUB, HTML, WebVTT/SRT/Whisper JSON, Cross-Lingual `[Gloss]`), 350k Full-Text NotebookLM compiler, FSRS-4.5 + SQLite 3 Anki `.apkg`, Visual Books, and **8-Tab Aporia Atelier Command Center + 6-Bay Package & Share Console**.
> - **L3 · [Taxonomy Constellation for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-constellation) (`v1.12.13`) & [for Zotero 7–11](https://github.com/Asstrole/zotero-taxonomy-constellation) (`v1.6.12`):** 5-Lens Interactive Synthesis Matrix (`.base` & native Zotero window with 2-way `#tier/#prisma/#stance` tag parity), Louvain clusters, Swanson A-B-C structural-hole bridges, Nested Tag Tree, 7-Metric Reviewer #2, Cross-PDF Gold `manual-link` edges, Citation Snowballing, Toulmin Stances, Dialectical Pairs, and 5-Zone Panoramic Murals.
> - **L3.5 · [Evidence Loom for Obsidian](https://github.com/Asstrole/obsidian-evidence-loom) (`v1.4.12`) & [for Zotero 7–11](https://github.com/Asstrole/zotero-evidence-loom) (`v1.0.7`):** Zero-CLI pure-JS manuscript outliner, `$0.00` Demo Workspace, pre-drafting epistemic meters (`N_eff`), Layer 4 Pre-Submission Gate, R&R Rebuttal Studio, and native OOXML `.docx`/`.tex`/`.qmd`/`.typ`/`.bib`/`.md` compiler.
> - **L4 · [Citation Provenance for Obsidian](https://github.com/Asstrole/obsidian-citation-provenance) (`v1.7.12`) & [for Zotero 7–11](https://github.com/Asstrole/zotero-citation-provenance) (`v1.1.12`):** Ambient CM6 Gutter Loupe, APA 7 §8.6 secondary citation exclusion, printed journal page offset inference, `.docx`/`.odt` Zotero `CSL_CITATION` auditing, and Retraction Watch / CrossRef / OpenAlex checks.
> - **L5 · [Atelier Organon](https://github.com/Asstrole/obsidian-atelier-organon) (`v1.0.12` / [Zotero](https://github.com/Asstrole/zotero-atelier-organon) `v1.1.11`), [Vault Fleet Sync](https://github.com/Asstrole/obsidian-vault-fleet-sync) (`v2.0.12`), & [Aporia Atelier MCP](https://github.com/Asstrole/aporia-atelier-mcp) (`v1.2.0` · 33 tools · 6 resources · 6 prompts).**

![Aporia Atelier Command Center — Full 18-Repo Cockpit, 9-Tab Workbench, Study Chronicle, 350k NotebookLM & FSRS Anki](docs/command-center-v133-preview.svg)

![Multi-Modality Ingestion, 350k Full-Text NotebookLM & FSRS-4.5 Anki .apkg Pipeline](docs/full-modality-fsrs-pipeline.svg)

![Aporia Atelier Full-Suite Architecture & Unified Suite Health Strip](docs/suite-architecture-onboarding.svg)

> **Try It Out Immediately (Zero Download):**
> - **🧪 In-App 60-Second Live Playground (Zero Download):** Click **`🧪 Try 60-Second Live Playground`** in **Settings → Taxonomy Triage** (or **`? Quick Start`**) to open a pre-loaded CC-BY 4.0 sandbox note inside your vault and test `Alt+1..9`, `✨ Zing`, Summary Cards, and **100% Offline Visual Books** in under a minute.

![Excalidraw Visual Book Preview](docs/visual-book-preview.svg)

![Unlockable Atelier Collector Visual Book Themes](docs/atelier-themes-gallery.svg)

---

### What's New in v1.33.12

- **Airy Sky-Cyan `COMMAND CENTER` Masthead & Pinned Global Study & Utility Deck Below Tabs:** Streamlined `.tpt-cc-header` to a clean single-tier Sky-Cyan **`COMMAND CENTER`** workspace masthead and docked a fixed Command-Center-Blue Global Study & Utility Deck (`.tpt-cc-study-deck`) directly beneath the illuminated domain tabs — surfacing `[● ACTIVE | <Study> · 3/8 (N stale)]` (with semantic Chronicle stale-orange / fresh-emerald micro-telemetry), `[🔗 Syncing exact studyId]`, suite KPI counts, `[+ New Objective]`, `[📸 Save Current as Pack]`, `[↩ Time-Machine…]`, sole yellow utility `[🔧 Handyman]`, and `[● 📦 Package & Share]`, alongside a Sky-Cyan `ACTIVE RESEARCH STUDY` edit bar and deduplicated `Chronicle` header card.
- **Single-Line Sky-Cyan `RESEARCH RADAR` Sidebar Accordion & Optically Centered `21px` `▶ Triage` CTA:** Switched docked `RESEARCH RADAR` to Sky-Cyan (`#38bdf8` / `#0369a1`) matching `TARGET` with `2.5px` left rails, moved `[N OBJ]` onto the `Study Chronicle` card, separated metadata pills onto a dedicated non-overlapping row beneath an optically centered `21px` geometric-SVG `▶ Triage` button, and added content-aware sidebar height auto-fit plus VS-Code-style native top-tab click-to-fold.

### What's New in v1.33.11

- **Global `📦 Package & Share (N)` Latched Console CTA (`8` Single-Row Domain Tabs) & `6-Bay Avionics Package Builder`:** Promoted `Package & Share` into a latched top-right emerald console CTA alongside `8` single-row Command Center domain tabs, added the **`6-Bay Avionics Package Builder`** (`/01_Codebook/` through `/06_Study_Chronicle/` with semicircular Flight Payload SVG gauge, itemized `00_Contents.md` HTML preview, and pre-synthesis IRB scrubbing of Executive Poster `.pdf` streams), and rolled out Suite-Wide Dual-Open **`[Open ... | ⧉]`** pop-out clusters across Triage Reports, Matrix, Research Radar, Command Center Assets & Study Chronicle.
- **`100%` Wayland Zero-`<select>` Avionics Selectors, Atomic `.tmp`/`.bak` Atelier Cart Persistence & `17`-Way `[?]` Visual Studio Guides (`api._rev = 5`):** Replaced all native HTML `<select>` controls across Triage, Command Center, and Settings with Dark/Light Avionics custom selectors (featuring Modal `Escape`-key popover isolation and wrapped modal footers), added crash-safe `.tmp`/`.bak` cross-session `[🛒]` Atelier Cart persistence + Zero-Comment Study Chronicle `👁️ Visual Peek`, synced the `41`-module in-suite Organon Component Picker, and expanded the canonical `[?]` Visual Studio Guide catalog (including the new 4-tab `Synthesis Matrix` guide and upgraded `Living Frontier` / `Library Sentinel` / `Zotero Desk` guides).

### What's New in v1.33.0

- **`📜 Study Chronicle` (9th Command Center Tab), `$0.00` Deterministic Offline 9-Slot Triage & 6-Folder Colleague Share Kits (`/06_Study_Chronicle/`):** Track active vs. inspected studies across `L0 → L5` with surgical Markdown sync (`00_Study_Chronicle_Overall.md` + `Stage_Slices/L0.md`–`L5.md`), select **`⚡ $0.00 Deterministic Offline`** directly in **`AI ENGINE → Provider`** (or Settings) to run zero-API, zero-network 9-slot heuristic triage across PDFs, Markdown notes, EPUBs, HTML snapshots, and `.vtt`/`.srt` transcripts, block mismatched binary/schema imports with destination-routed **Wrong-File Import Guards**, and press **`F4`** anywhere to open the **Organon Suite Doctor + Privacy Capture Cart**.
- **2-Track Studio Bar, Compact Idle Readiness Strip & Draggable-Resizable Objectives (`BatchTriageModal` & `TriagePreviewModal`):** Unified **`WORKSPACE`** (`📦 Study Pack…`, `🎛️ Command Center`, `✨ Themes`) and **`AI ENGINE`** (`Provider` incl. `⚡ $0.00 Deterministic Offline`, `Model`, `↻`) edge-track bar, compact single-line idle Readiness + Pre-Flight strip, draggable-resizable **`🎯 Research Objectives`** card with session height memory, **`1-CLICK PRESET:`** (`⚡ Minimal`, `📚 Standard`, `🎨 Visual + Brief`, `🔬 Full & CAQDAS`) with live active-state synchronization and cost tooltips, 2-column Bento deliverables, sticky action footer, and multi-window popout-safe child modals + **5-Tab Visual SVG Studio Guide**.
- **Research Radar V2 + 8-Lamp `Study Chronicle` Annunciator & `Apps ▾` Floating Companion Popover:** Unified `56×34` Bento header + micro `L2 TRIAGE` stage pill, Row-2 **`[📌] [↻] [Apps ▾]`** accessible floating `L0 → L5` companion popover, recessed **8-Lamp `Study Chronicle` hardware annunciator**, `TARGET` strip, 2-column command deck, **`APORIA ATELIER COMMAND`** workspace header, purple `?` guide button, and a Zotero-Desk-style 3-mode Paper Browser icon right inside the paper selector bar.
- **Adaptive Cloud Chunking (`7 pp / 28k`) & Semantic Slot Overlap Hint:** Long multi-section articles automatically chunk at `7 pages / 28,000 chars` with per-slot overlap hints so all 9 semantic color categories receive balanced verbatim discovery without dropping lower-frequency slots.
- **Research Objective Authoring Studio & Curated Zero-PII Discipline Presets:** Author custom 3-level Research Objectives from scratch, distill them from 1–8 papers, or import complete zero-PII starter packs (9 tailored color slots + 2 pre-primed 3-lens objectives) across Experimental Psychology, Qualitative Phenomenology, Legal/Policy, CS/AI/HCI, and Biomedical Evidence Synthesis.
- **Verbatim Quote vs. `[Gloss]` Separation & Visual Book Excalidraw Compatibility:** Shared `triage-core.js` and `visual-book-core.js` keep `[Gloss]` annotations distinct from verbatim quotes and emit native `.excalidraw.md` compressed visual canvases when Excalidraw is installed.

![Curated Discipline Methodology Presets & Research Objective Authoring Studio](docs/research-objective-presets.png)

<p align="center"><img src="docs/research-radar-v2.png" width="330" alt="Live Research Radar V2 with 3-Mode Paper Browser & Ego-Constellation"></p>

## 🎛️ Visual Tour: Aporia Atelier Command Center & Live Research Radar V2 (`v1.33.0`)

The **Aporia Atelier Command Center** (ordered along a 9-tab research workflow: `Cockpit · Team & IRR` → `Palettes` → `Objectives` → `Study Packs` → `Assets` → `NotebookLM` → `Share & Diff` → `Analytics & Posters` → `📜 Study Chronicle` as the 9th/last tab, with draggable Left/Right and Top/Bottom splitters, `F4` **Organon Suite Doctor**, and a full **18-Repo Suite Cockpit** spanning all 9 Obsidian plugins, all 8 Zotero companions including **Library Sentinel**, **Qualitative Studio**, and **Evidence Loom**, and **Aporia Atelier MCP**) and **Live Right-Sidebar Research Radar V2** ship built-in directly inside **Taxonomy Triage** (open via the left ribbon **sliders** / **radar** icons, the clickable bottom-right **`🎛️ Study:`** status bar pill, `Ctrl+P`, or right-clicking any folder/note):

### 1. Authoring Studio 2.0 & Live Right-Sidebar `📡 Research Radar V2`
- **Authoring Studio 2.0 (4 Grounded Modes):** **`🧪 Distill`** a full Objective from 1–8 Vault/Zotero sources, shape wording with the interactive **`🧩 Fill-in-the-Blank Scaffold`** (clickable `[CHIP ↻]` cycling, **`📌 Pin/Lock`**, **`✎` inline edit** & **`🎲 Re-roll Unlocked`**), audit gaps with **`🩺 Diagnostic Critique`** (`+ Apply`), or generate contrarian leads with **`⚡ Neoteric Spark`** (`🧬 Fork`).
- **Live Right-Sidebar `📡 Research Radar V2` (`ItemView`, `isDesktopOnly: false`):** Tracks your active Markdown note, triaged PDF, or Excalidraw Visual Book in `<15 ms` with a unified `56×34` teal-cyan Bento header + micro `L2 TRIAGE` stage pill, Row-2 **`[📌] [↻] [Apps ▾]`** floating `L0 → L5` companion popover, recessed **8-Lamp `Study Chronicle` hardware annunciator**, `TARGET` strip, 2-column command deck, **Quick Paper Switcher**, unified highlight detection (`[!tnt-1..9]`, Zotero Desk bullets, manual Note-Taker marks, and inline `data-tnt-ai="1"` marks), **Pre-Triage Objective Screening**, **`SUM · VB · NLM · CON` Coverage strip**, collapsible **Thesis / Methods / Gaps** peek, **clickable proportional 9-color ribbon + Quote Evidence Drawer**, and interactive **Mini Ego-Constellation SVG**.

### 2. Detached `Research Assets` Workbench, `Share & Diff` Studio & `Snapshot Time-Machine`
- **Research Assets + Live Share Kit Cart:** Full-viewport study-grouped asset browser with compact `Yr.` & `MM-DD-YY` columns, **`✓ Select Latest Only`** deduplication, output chips (`Visual Book`, `Summary`, `HTML Brief`, `NotebookLM Packet`), and a collapsible Side-by-Side / Top-Bottom **Share Kit Cart** drawer with zero-leak Privacy Pre-Flight checks.
- **Dual-Pane `Share & Diff` Studio, 6-Folder Colleague Share Kits (`/06_Study_Chronicle/`) & `Snapshot Time-Machine`:** Transfer-list Package Builder with One-Click Recipes (*Advisor Update*, *Co-Coder IRR Onboarding*, *Peer-Review Methods Supplement*), 6-folder `.zip` organization including `/06_Study_Chronicle/` (`00_Study_Chronicle_Overall.md` + `Stage_Slices/`), wrong-file import guards, Co-Author Diff & Merge, Methods Boilerplate, and 10-checkpoint workspace rollback snapshots.

### 3. Immutable Run History (`tpt-run-v1`), `Analytics & Posters` (8 Pure-Vector Charts) & Team IRR (`κ`)
- **Immutable Run Ledger:** Every triage run records `<!-- TPT_RUN_LEDGER_V1 {...} -->` so you can diff `v1` vs `v3`, escalate between **`⚡ Bulk`** and **`🧠 Frontier`** models, or run **Surgical Pass-2 Re-Synthesis** without re-extracting PDFs.
- **8 Pure-Vector Charts & Team IRR:** OLED Dark & Print-Light SVG/PDF charts (9-Color Balance, PRISMA Funnel, Objective Heatmap, Velocity, Temporal Drift, Author `N_eff` Donut, IRR `κ` Confusion Matrix, and 16:9 Executive Poster), plus multi-coder Cohen's/Fleiss' `κ` from `#coder-*` notes, `tpt-irr-bundle-v1` JSON, or REFI-QDA `.qdpx`.

### 4. `📓 NotebookLM Studio` (Highlights + 350k Full-Text), Offline FSRS Anki `.apkg` & `🔧 Handyman's Workbench`
- **NotebookLM 350k & Offline FSRS `.apkg`:** Compile delta-synced **`🖍️ Highlights Only`** OR **`📖 Full-Text (350k Chunked)`** `[p. X | @citekey]` packets with 8 grounded prompt templates, or export pure-JS SQLite 3 Anki `.apkg` decks (`Aporia Atelier::Defense Prep` with FSRS-4.5 metadata) validated against real `PRAGMA integrity_check === "ok"`.
- **Suite Cockpit & `🔧 Handyman's Workbench`:** Live 18-repo suite inventory (all 9 Obsidian plugins + all 8 Zotero companions incl. **Zotero Library Sentinel**, **Qualitative Studio**, and **Evidence Loom** + **Aporia Atelier MCP** via `/aporia-atelier/suite`), dry-run diagnostics, URI/frontmatter repairs, and 1-click palette broadcasts.

---

<details>
<summary><strong>📜 Detailed Release Highlights Archive (<code>v1.10.0</code> → <code>v1.33.0</code> — click to expand full technical notes)</strong></summary>

## What's New in `v1.28.0` – `v1.32.0` (Zotero Desk Layer 0, Multimodal Ingestion, 350k NotebookLM & FSRS `.apkg`)

- **Multimodal Triage (`v1.31.0`):** Ingest PDF, OCR/Vision scans, EPUB 3 monographs, HTML snapshots, WebVTT (`.vtt`), SRT (`.srt`), and OpenAI Whisper `.json` transcripts alongside Cross-Lingual `[Gloss]` separation.
- **350k Full-Text NotebookLM & Pure-JS SQLite FSRS `.apkg` (`v1.32.0`):** Added chunked 350,000-word full-text NotebookLM delta bundles and zero-dependency pure-JS SQLite 3 Anki `.apkg` export with FSRS-4.5 scheduling metadata.
- **Zotero Desk Layer 0 & 2,000-Item Loopback Scale (`v1.28.0`–`v1.30.0`):** Native Personal & Group Zotero Desk integration and lifted 250-item corpus caps across Command Center & Constellation.

## What's New in `v1.27.0` (Research Radar V2: Bento Header Logo, Unified Highlight Extraction & Interactive Evidence Drawer)

- **📡 Bespoke Radar Bento Logo & Header Controls:** Added a teal-cyan `76×46` pure-vector Radar Bento logo (matching Handyman's Workbench and Snapshot Time-Machine), Pin/Unpin (`📌`), active study subtitle, and a **Quick Paper Switcher** dropdown.
- **🔎 Unified Real-World Annotation Detection (`extractRadarDocumentSignals`):** Detects `[!tnt-1..9]` AI callouts, ZotFlow `[!zotflow-highlight|underline|note-#hex]` callouts, manual Note-Taker `<mark class="hl-...">` / inline spans, and `data-tnt-ai="1"` inline-only marks (preserving Slot 9 white AI marks while ignoring Zotero dark-mode neutral gray `#7E8386` and un-tagged copy-paste wrappers), plus Excalidraw `.excalidraw.md` parent paper resolution and reactive vault/Suite Registry subscriptions.
- **🧭 Interactive Ribbon, Coverage & 8-Node Ego-Constellation:** Added **Pre-Triage Objective Screening**, author/year byline + click-to-copy `[@citekey]`, Audit Health & Objective Drift badges, clickable `SUM · VB · NLM · CON` Coverage pills, collapsible **Thesis / Methods / Gaps** drawer, proportional clickable 9-color ribbon + **Quote Evidence Drawer** (`📋 Copy` citation & `↗ Jump`), deduplicated neighbor identities with directional Gap ↔ Finding quote pairing, Edge-Kind filter pills + `Show All (N)` (up to 8 nodes with clean halo clearance) + `‹ 1/N ›` / `←`/`→` stepping + Pivot + `📋 Copy Pair`, and frontmatter-first `zotero://` URI resolution.

---

## What's New in `v1.25.0` (Handyman's Workbench V2: Top-Bar Amber Launcher, Bento Modal & Dry-Run Diffs)

- **🔧 Elevated `Handyman's Workbench V2` (Amber Top-Bar Pill + Dedicated Split-Pane Modal):**
  - Promoted Handyman from the bottom of Cockpit into a persistent warm-amber **`🔧 Handyman`** top-bar launcher pill (splitting real **Repairs** from reclaimable **Cleanup** so old duplicates never drown out real warnings) plus a compact Cockpit Health Strip and Command Palette command (`🔧 Open Handyman's Workbench`).
  - Added a custom **Handyman Bento Header Banner** (pegboard wrench, glowing emerald spirit level & rotating workshop mottos), an emerald **Dry-Run Safety Guarantee**, a grouped left category rail (`Needs Repair` vs `Housekeeping & Info`), and a scrollable checkable inspector with **live Before → After Dry-Run Diffs**, in-modal **Archive / Trash / Repair** actions, and 1-click **Copy Diagnostic Report (`.md`)**.
- **🛡️ Safety & Accuracy Fixes + Single-Row Tab Bar:**
  - Fixed a false-positive `zotero://` Group URI check that previously treated mixed Personal + Group citation notes as single-group notes; only frontmatter-scoped group notes now trigger group URI rewrites.
  - Distinguished **🛡️ Protected Hand-Edited Visual Books** from outdated objective versions, surfaced **🎯 Drifted / Missing Objective `.md` Notes**, removed the silent 180-note scan cap and 12-item truncation, fixed blank duplicate labels & stale `"Tab 6"` copy, and shortened tabs (`Assets`, `NotebookLM`) so all 8 tabs fit cleanly on one horizontal row.

---

## What's New in `v1.23.0` – `v1.24.4` (Command Center V2.6: Modular Tab Workflow, Live Share Kit Cart, Snapshot Time-Machine & Resizable Splitters)

- **🗂️ Detached Full-Viewport `Research Assets` & Collapsible Live Share Kit Cart (`v1.23.0`–`v1.24.0`):**
  - Separated `Research Assets` from `Analytics & Posters` into a modular multi-tab progression (`Cockpit · Team & IRR` → `Palettes` → `Objectives` → `Study Packs` → `Research Assets` → `NotebookLM Studio` → `Share & Diff` → `Analytics & Posters`, expanded to a 9-tab console with `📜 Study Chronicle`).
  - Added a locked bulk-selection bar, compact `Yr.` and `MM-DD-YY` columns, **`✓ Select Latest Only`** deduplication, color-coded `.excalidraw` / `.svg` / `.pdf` / `.html` / `.md` output badges, and a collapsible **Live Share Kit Cart** drawer with one-click Recipes.
- **🎁 Dual-Pane `Share & Diff` Studio & Draggable Vertical + Horizontal Splitters (`v1.23.0`, `v1.24.4`):**
  - Rebuilt Share Kit assembly into an `Available Library` ⇄ `In This Share Kit` transfer studio with live `.zip` contents tree preview, privacy pre-flight verification, and draggable split dividers in **both** Side-by-Side (`col-resize`) and stacked Top/Bottom (`row-resize`, double-click to reset) modes across `Share & Diff`, `Research Assets`, and `Objectives`.
- **🕰️ `Snapshot Time-Machine & Rollback Inspector` (`v1.24.0`–`v1.24.1`):**
  - Replaced blind one-click snapshot restore with a full visual before/after diff inspector (`↩ Time-Machine… (N)`), explicit Safety Guarantee banner, manual checkpoint creation/deletion, and automatic pre-restore safety backups.
- **🛰️ Suite Cockpit Enhancements (`v1.24.2`–`v1.24.3`):**
  - Added **[Vault Fleet Sync](https://github.com/Asstrole/obsidian-vault-fleet-sync)** companion telemetry & quick-launch row to Cockpit, positioned the full Aporia Atelier plugin matrix cleanly above Team & IRR, and fixed flex-container table clipping on shorter viewports.

---

## What's New in `v1.18.1` (Live Right-Sidebar `📡 Research Radar`, Status Bar Switcher & Direct Context Instantiation)

- **📡 Live Right-Sidebar `Research Radar` (`ItemView`, `isDesktopOnly: false`):**
  - Open in the right sidebar via Command Palette (`📡 Open Research Radar (Right Sidebar)`), left ribbon (`radar`), or Command Center header (`📡 Radar`). Tracks your active Markdown note or triaged PDF in `<15 ms` (debounced `180 ms`, read-only metadata cache + LRU cache + live Dark/Light `css-change` sync):
    - Displays a calm untriaged card (`▶ Triage This Paper` + `🎛️ Open Command Center`) or the full triaged intelligence panel: **9-color coding ribbon**, PRISMA tier pill, clickable immutable **Run Version badge (`vN · Date`)**, verified quote count, and clickable **Objective Alignment chips**.
    - **Interactive Mini Ego-Constellation SVG (Dark OLED `#05070A` & Light `#F8FAFC`):** Pulls live Swanson Bridges, dashed Dialectical Clashes, Gap → Finding pairs, and Method Twins from `Taxonomy Constellation 1.3.0+` via `window.__researcherSuiteRegistry.getEgoNeighbors` (with a graceful standalone corpus-similarity fallback!). Click any neighbor node to reveal its verbatim **Dual-Quote micro-card** + **`↗ Open Neighbor`**.
    - **1-Click Suite Action Strip:** `🔄 Re-Synth` · `🎨 Visual Book` · `🛡️ Audit` · `🌌 Expand` · `🎛️ Cockpit`.
- **🎛️ Convention-Minded Instantiation Everywhere:**
  - **Clickable Status Bar Study Switcher Pill:** `🎛️ Study: <Pack> · <N> Obj · <Drift>` (click for quick Study Pack switcher menu, Command Center, or Research Radar; degrades cleanly on Mobile).
  - **Folder & File Right-Click Context Menus:** Folders gain **`▶ Triage Folder in Command Center`** & **`📓 Compile Folder NotebookLM Packet`** (preserving nested parent-folder scope in NotebookLM Studio); triaged Markdown notes gain **`🔄 Surgical Pass-2 Re-Synthesize`** & **`📡 Inspect in Research Radar`**.
  - **Direct Targeted Batch Launch from Command Center Tab 1 (`🎯 Objectives`):** Click **`▶ Queue Targeted Batch`** on any Objective row to launch Batch Triage pre-armed strictly with that Objective and its linked folder!

## What's New in `v1.17.0` (8-Chart Pure-Vector Analytics Gallery, Tab 7 NotebookLM Studio & Handyman's Workbench)

- **📊 Tab 6 (`🗂️ Assets & Stats`) — Modular 8-Chart Pure-Vector SVG Analytics Gallery + 1-Click Executive One-Pager:**
  - Interactive pill selector across 8 zero-CDN pure-vector charts in OLED Dark (`#05070a`) and Light/Print mode: **1. 9-Color Coding Balance**, **2. PRISMA Screening Funnel**, **3. Objective × Lens Heatmap**, **4. Velocity Sparkline (`daily`/`weekly`)**, **5. Publication Year × Taxonomy Drift Stacked Ribbon**, **6. Author / Research Group Concentration Donut (`N_eff` echo-chamber detector)**, **7. Inter-Rater Reliability (`κ`) Confusion Matrix**, and **8. `16:9` Executive Research One-Pager Poster**.
  - Export any chart in 1 click as **`.svg`**, pure-JS vector **`.pdf`** (PDF 1.4, works on Desktop & Mobile), or offline **`#05070a` OLED Progress Brief (`.html`)**, automatically indexed in Tab 6 Assets.
- **📓 Tab 7 (`📓 NotebookLM Studio & Grounded Prompt Workbench`):**
  - Compile `[p. X | @citekey]` page-anchored Markdown packets across Vault Notes, Folders, Study Runs, or Constellation Clusters, backed by a **Delta Sync Ledger** (`⚡ Delta Packet (N new)` vs. `📚 Full Packet`) requiring explicit **`✓ Mark Synced After Upload`** confirmation.
  - **8 Context-Aware Grounded Prompt Templates** (*Audio Debate Steering*, *Qualifying Exam / Viva Examiner*, *Lens-Aligned Synthesis Matrix*, *Contradiction Audit*, *Gap-to-Contribution*, *Mind-Map Seed*, *Track B Epoché* [deliberately withholding user Objectives], and *Provenance-Ready Synthesis Contract*) populated from live Objectives, Slot 2/7 quotes, Author `N_eff`, and Constellation Clashes/Bridges.
  - **Verified Return Loop:** Paste NotebookLM responses to resolve `@citekey` tokens into clickable `[[@citekey]] (p. X)` wiki-links (`source_tool: "notebooklm"`), flag unanchored direct quotes, save to Tab 6 Assets (`📚 NotebookLM`), and launch **`🛡️ Verify in Citation Provenance Auditor`** in 1 click.
- **🔧 Tab 5 (`🛰️ Cockpit · 👥 Team & IRR`) — `Handyman's Workbench`:**
  - Collapsible diagnostic pegboard with toggleable workshop mottos (*"Measure twice, cite once."*), **`🩺 Run Suite Diagnostic Sweep`**, and 1-click safe repairs (**`🔧 Backfill Legacy YAML Frontmatter`**, **`🔧 Repair Zotero URIs`**, **`🔧 Broadcast Canonical Palette`**, and click-to-open stale hash inspection).

---

## What's New in `v1.16.0` (Team Coding & Pure-JS Inter-Rater Reliability `κ` Workbench)

- **👥 Multi-Coder Identity (`coderId`) & Exact Cohen's / Fleiss' `κ` IRR Engine:** Stamp REFI-QDA exports and coding bundles with `#coder-<id>`, scan Vault `#coder-*` notes or import teammate `.json`/`.qdpx`/`.qde` bundles, inspect overall and per-slot `κ` + Dark/Light Confusion Matrix SVG, resolve conflicts in the **Disagreement Adjudication Queue (`✅ Lock Consensus`)**, and copy publication-ready **APA 7 IRR paragraphs**.

---

## What's New in `v1.15.0` (Command Center V2 Foundation: Run Provenance Ledger, Authoring Studio 2.0 & Dual-Tier Escalation)

- **🕰️ Immutable Run Provenance Ledger (`tpt-run-v1`), Side-by-Side Diff & 1-Click Surgical Pass-2 Re-Synthesis:**
  - Every single-paper and batch triage run appends a compact `<!-- TPT_RUN_LEDGER_V1 {...} -->` history record (model, tier, palette hash, objective versions, slot counts, reading tier, thesis, lens hits, audit health) cleanly to the note and plugin index.
  - Open **`🕰️ Run History & Diff`** from any Tab 6 Asset row/study run (or Command Palette **`🕰️ Run History, Diff & Surgical Pass-2 Re-Synthesize (Active Note)…`**) to compare any two versions side-by-side (`diffTriageRuns`), trigger **1-click Surgical Pass-2 Re-Synthesis** reusing existing verified Pass-1 highlights with zero PDF re-extraction (showing estimated `%` token savings), or **`↩ Restore Snapshot`** immutably without deleting newer runs.
- **🧬 Research Objective Authoring Studio 2.0 (4 Grounded Modes inside Tab 1):**
  - **`🧪 Distill Full Objective`:** Synthesize 1–8 attached Vault notes / Zotero items into structured Title, Research Question, Lenses (with slot hints), Boundary Criteria & Framework Brief.
  - **`🧩 Fill-in-the-Blank Scaffold`:** Interactive clickable `[CHIP ↻]` cycling options, **📌 Pin/Lock** on every chip, **double-click inline custom phrase editing**, **`🎲 Re-roll Unlocked Blanks`** keeping pinned wording verbatim, and **`💾 Lock into Objective`**.
  - **`🩺 Diagnostic Critique`:** Audits your draft against attached sources, sibling armed Objectives, and corpus saturation with 1-click **`+ Apply to Objective`** patches that auto-bump minor version (`v1.0 → v1.1`).
  - **`⚡ Neoteric Spark`:** Generates 3–5 grounded contrarian/novel research avenues with verbatim citations and **`🧬 Fork as Experimental Objective`** saving directly into `_Research_Objectives/`.
- **🧠 Dual-Tier Model Escalation (`bulkModel` vs. `frontierModel`):**
  - Keep a fast, inexpensive model for bulk Pass-1 PDF scanning while optionally configuring a **🧠 Frontier Reasoning Model** in Settings (inheriting same-provider credentials when blank and falling back cleanly to Standard if unconfigured) with live **`⚡ Standard` | `🧠 Frontier`** toggle pills and pre-flight token estimates across Critique, Neoteric Spark, and Surgical Pass-2 Re-Synthesis.

---

## What's New in `v1.14.0` (Command Center Tab 6: Research Assets Hub & Pure-Vector Triage Analytics)

- **🗂️ Tab 6: `Assets & Stats` inside the Aporia Atelier Command Center (`🗂️ Open Research Assets & Triage Analytics`):**
  - **📊 Collapsible Corpus Triage Statistics & Pure-Vector Visuals Dashboard:** Zero-LLM, zero-CDN pure-JS telemetry displaying 5 live KPI cards (*Papers Triaged*, *Verified Passages*, *Self-Audit Health*, *Objective Saturation*, *Research Assets & Storage*) plus 4 crisp pure-vector SVG charts (OLED Dark `#05070a` & Light theme toggle):
    1. **9-Color Taxonomy Coding Balance Chart** (surfaces coding blind spots across active slots)
    2. **PRISMA Reading-Tier Distribution Bar** (`Tier 1 Full` · `Tier 2 Selective` · `Tier 3 Reference`)
    3. **Objective × Lens Saturation Heatmap** (`Saturated` / `Growing` / `Gap`)
    4. **Triage Velocity Sparkline** (daily / weekly coding momentum)
    Export in 1 click as standalone **`.svg`** or offline OLED **`#05070a` Advisor Progress Report (`.html`)**.
  - **📁 Unified Asset Management Matrix (9 Suite Categories & Study Run Bundles):** MetadataCache-backed vault scanner (zero slow disk reads, `isDesktopOnly: false`) indexing **Triage Reports, Visual Books, Advisor HTML Briefs, Literature Matrices/PRISMA SVGs, NotebookLM Packets, Defense Q&A Decks, REFI-QDA `.qdpx`/`.qdc`/Excerpts, Constellation Murals, and Citation Provenance Certificates**, plus custom folders advertised via `window.__researcherSuiteRegistry`.
  - **Grouping, Duplicate Cleanup & Bulk Delivery:** Switch between **📁 Group by Study Run** (with clickable category pill chips to open sibling outputs immediately) and **📄 Flat List**; spot older iterations with subtype-aware **`● Superseded`** pills + 1-click **`🧹 Select Older Duplicates`**; package checked binary + text outputs into a privacy-scrubbed **Advisor / Colleague Delivery `.zip`** (pure-JS CRC-32 with `00_DELIVERY_MANIFEST.md`); safely **🗄️ Archive** to `<folder>/_Archive/` via `fileManager.renameFile` (preserving wiki-links); or safely **🗑️ Move to Trash** after reviewing the exact file confirmation list.

---

## What's New in `v1.13.0` (Aporia Atelier Command Center, Study Switcher & Colleague Share Kit)

- **🎛️ Aporia Atelier Command Center (Full-Tab Workspace Console):**
  - Open from the Ribbon (`sliders-horizontal`), Command Palette (`🎛️ Open Aporia Atelier Command Center`), Settings, Batch Workspace, Preview, or Constellation (`1.2.0+`).
  - **🎯 Research Objectives Matrix & Inline Authoring Studio:** Toggle per-objective activation across **Batch Queue**, **Single Preview**, and **Constellation (Track A vs. Epoché)** in 1 click, monitor deterministic live **Evidence Saturation** (`papers · quotes · X/Y lenses`) across triaged vault notes, detect unsaved `.md` drift, and author/version/fork objectives with structured lenses and **`👁️ Preview LLM Rubric`** without nested popups.
  - **📦 Methodology Packs & Lossless Study Switcher:** Save your active workspace as a reusable Study Pack (`tpt-study-pack-v1`), switch studies directly inside the Command Center or the **`📦 Study Pack…`** dropdown in `BatchTriageModal`, and roll back anytime via **10 rolling Auto-Snapshots** (`↩ Restore Snapshot`).
  - **🎨 Taxonomy Palettes & Cross-Suite Broadcast:** Compare saved 9-color palettes against Note-Taker, Taxonomy Triage, Constellation, and registered plugins (`window.__researcherSuiteRegistry`), with amber drift dots and 1-click **`Broadcast →`**.
  - **📤 Colleague Share Kit (`.zip`), Co-Author Diff & Methods Boilerplate:** Export a privacy-scrubbed 6-folder **Colleague Share Kit `.zip`** (`00_START_HERE.md`, `Methodology_Pack.md`, `Codebook_CAQDAS.qdc`, offline OLED `#05070a`/Light/Print `Methodology_Handout.html`, `Palette_Only.json`, plus `/06_Study_Chronicle/` & `Stage_Slices/`) with live **`🛡️ Privacy Pre-Flight`** scrubbing, inspect side-by-side diffs from colleague `.zip`/`.qdpx`/`.qdc`/`.md`/`.json` packs to cherry-pick merge with auto-snapshot protection, and copy publication-ready **Methods-Section Transparency Boilerplate**.
  - **🛰️ Suite Cockpit & Launchpad:** Monitor all installed suite layers plus live **`Zotero Desktop (http://localhost:23119)`** connectivity in one view.

---

## Highlights From `v1.12.0` (Bidirectional REFI-QDA `.qdpx` / `.qdc` & Qualitative Coded-Excerpt `.csv` Bridge)

- **🔬 Bidirectional REFI-QDA 1.0 Project Export (`.qdpx`) & Codebook Export (`.qdc`):**
  - Export triaged PDFs and Markdown notes directly into standards-compliant **REFI-QDA 1.0 (`.qdpx`)** archives (`xmlns="urn:QDA-XML:project:1.0"`) for institutional CAQDAS platforms (**NVivo, ATLAS.ti, MAXQDA, and Taguette**) — packaged via an audited, zero-dependency **pure-JS CRC-32 ZIP writer/reader** right inside `triage-core.js` (`isDesktopOnly: false`, works identically on Desktop & Mobile!).
  - **Codebook & Lenses (`<CodeBook><Codes>`):** Maps every active Taxonomy Slot (`1..9`) plus optional Research Objective lenses into standard `<Code guid="..." name="..." isCodable="true" color="#HEX">` nodes with `<Description>` populated from each slot's semantic rubric.
  - **Exact Verbatim Offsets & PDF Coordinates (`<Sources>` & `<Notes>`):** Emits `<TextSource>` + exact `<PlainTextSelection startPosition="..." endPosition="...">` for Markdown notes, AND emits `<PDFSource>` + `<PDFSelection page="..." firstX="..." firstY="..." secondX="..." secondY="...">` (from verified PDF.js `rects`) alongside a companion `<TextSource>` verbatim transcript for PDFs so even tools without PDF-rect support import 100% of coded passages cleanly, with `[AI]` / manual rationales linked via `<NoteRef>`.
- **📊 Qualitative Coded-Excerpt Table Exporter (`.csv` / `.tsv`):**
  - Exports a strict RFC-4180 flat table (`Source_Title, Citekey, Year, Page, Slot_Num, Slot_Name, Slot_Hex, Code_Origin, Verbatim_Excerpt, Rationale_or_Memo, Provenance_URI`) ready for R, SPSS, Excel, or reflexive thematic analysis.
- **📂 Import Colleague `.qdc` / `.qdpx` Codebooks Into Taxonomy Palette:**
  - Inside **`📂 Import Shared Taxonomy (.md / Pack / JSON / .qdc / .qdpx)…`**, load any colleague's NVivo, ATLAS.ti, MAXQDA, or Taguette `.qdc` or `.qdpx` archive (supporting both STORE and DEFLATE ZIP compression in pure JS!) with a **live true-color circular dot slot confirmation preview** and optional 1-click sync to **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** (`tnt-palette-v1`).

---

## Highlights From `v1.11.0` (Standalone Interactive Advisor HTML Briefs & Grounded Defense / Viva Prep Q&A Decks)

- **🌐 Standalone Interactive Advisor / Committee HTML Brief (`.html` — Single-Paper & Batch):**
  - Generate a **100% offline, single-file interactive briefing document** with zero external CDNs or plugins required — email or hand off directly to advisors, committee members, or co-authors to double-click in any browser.
  - Defaults to an **eye-safe OLED near-black canvas (`#05070a` page, `#0b0e14` surface, `#10141c` card, `#c2c7d0` soft prose, zero white flash)** with a 1-click **`☀️ Light / 🌙 Dark`** theme switcher and a crisp light-paper **`@media print`** PDF stylesheet.
  - Includes clickable true-color taxonomy slot filter pills with live counts, instant keyword search, collapsible/expandable verbatim quote drawers (with printed page badges, `[AI]` rationales, and gracefully optional `zotero://open-pdf/...` deep links), a zoomable/pannable embedded pure-vector **SVG Visual Book**, and (in batch mode) an **Executive Screening Summary Table** with 9-color distribution sparkbars, Self-Audit badges, and an embedded **PRISMA Flow SVG**.
  - Check **`🌐 Export Standalone HTML Brief (.html)`** inside **Single-Paper Preview** or the **Batch Triage Workspace** (or click **`🌐 Advisor Brief (.html)`** in the post-batch footer).
- **🎓 Verbatim-Grounded Defense / Qualifying Exam / Viva Prep Q&A Deck (`.md` + Anki `.tsv`):**
  - Builds targeted scholarly critique and recall flashcards across **4 doctoral defense archetypes**: *Operationalization & Construct* (`Slot 5`), *Methodological Scrutiny* (`Slot 6` + `Slot 2`), *Empirical Finding & Evidence* (`Slot 4`), and *Knowledge Gap & Committee Defense* (`Slot 7` + `🎯 Why It Matters`).
  - **Strict Provenance Grounding Guard:** Every card must cite a surviving verified Pass 1 `highlightId` and printed page label — ungrounded or fabricated cards are dropped automatically, backed by a **100% offline deterministic fallback** requiring zero LLM calls.
  - **Dual Export:** Saves both **Obsidian Spaced Repetition Markdown (`.md`)** (`#flashcards/triage`, multi-line `?` critique cards + `::` rapid-recall cues with clickable `zotero://` / `[[PDF#page=X]]` back-links) and **Anki-importable 5-column `.tsv`** (`#separator:tab`, `#html:true`, `#tags column:4`, true-color circular dot badges, tab/newline safe).

---

## Highlights From `v1.10.0` (Atelier Collector Themes, 5 Discipline Presets & Live Playground)

- **🎨 4 Unlockable "Atelier" Collector Visual Book Themes:** Press **`Alt+Shift+E`** (*Epoché!*) or rapid-click any **`✨`** sparkle button 5 times to trigger a 1.5s prismatic shimmer and permanently unlock 4 WCAG contrast-verified collector themes across Excalidraw (`.excalidraw.md`), pure-vector `.svg`, pure-JS PDF 1.4 (`.pdf`), and 16:9 Seminar Slide Decks (toggleable anytime in Settings):
  1. **📐 1890s Blueprint Cyanotype:** Prussian-blue drafting paper (`#0A2948`), architectural grid hairlines, registration tick marks, and crisp chalk-white ink.
  2. **📜 Illuminated Manuscript Parchment:** Warm archival vellum (`#F3E7CE`), deep sepia typography, rubricated double margins, and gold-leaf objective medallions.
  3. **🟥 Swiss Bauhaus Grid:** High-contrast modernist zero-radius grid rules (`#111111`), geometric red/cobalt/yellow primary accents, and bold typographic hierarchy.
  4. **🌃 Obsidian Synthwave:** Midnight indigo slate (`#0B0719`) with crisp cyan (`#00F0FF`) and magenta (`#FF2A85`) neon hairlines.
- **📚 5 Built-In Curated Discipline Methodology Packs (`📚 Browse Discipline Presets…`):** Never start from a blank screen. Click **`📚 Presets…`** inside Settings, `? Quick Start`, the Batch Workspace, Preview Modal, Objectives Editor, or Import Modal to preview and selectively import (**Full Pack**, **Objectives Only**, or **Taxonomy Only**) 5 zero-PII starter packs (each with 9 tailored color slots + 2 pre-primed Research Objectives):
  1. *🧠 Experimental & Cognitive Psychology*
  2. *🌿 Qualitative Phenomenology & Reflexive Thematic Analysis*
  3. *⚖️ Legal, Governance & Policy Analysis*
  4. *💻 Computer Science, AI & Human-Computer Interaction (HCI)*
  5. *🩺 Biomedical & Clinical Evidence Synthesis*
- **✦ Milestone Constellation Shimmer & Pure-WebAudio Studio Focus Chime:**
  - Completing your **10th, 50th, 100th, 250th, or 500th** triaged paper traces a 2-second golden constellation shimmer across the emerald `✅ COMPLETE` banner accompanied by a quiet rotating philosophy-of-science aphorism (dismissible and toggleable in Settings).
  - Optional **Pure-WebAudio Studio Focus Chime** synthesizes a warm 2-note Rhodes pentatonic chord (`C5+G5 -> E5+A5`, zero audio files, muted by default; click the `✅ COMPLETE 🔔/🔕` badge or `▶ Preview Chime` in Settings to toggle).
- **🧪 60-Second Live Playground & Unified Suite Health Strip:** Passive companion detector across Settings (`🟢/⚪ Bridge · Note-Taker · Triage · Constellation`) with shared BYOK/Ollama status and 1-click **`🔄 Sync Palette Across Suite`**.

</details>

---

## Features

| Feature | What it does |
|---|---|
| **Verbatim AI Semantic Highlighting for Markdown ("Zing!" + Batch `.md` Triage)** | Brings your exact 9-color taxonomy to **Markdown notes, transcripts, Web Clippings, and reading notes**. Right-click 1 `.md` note, `2+` selected `.md` files (or mixed `.pdf` + `.md`), or a folder to run inline AI highlighting in the Unified Triage Workspace, or install **[Taxonomy Note-Taker `1.10.0+`](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** for a 1-click **below-selection `✨ Zing` bar** on any paragraph. Supports **4 styling recipes** (**✨ Layered Highlight + Anchor Underline** in **Same-Color** or **⇄ Cross-Code**, **🖍️ Highlights**, **🎨 Text Color**, **🖊️ Underlines**), **`Sparse` / `Balanced` / `Thorough`** density, opt-in **`🔀 Layer Over Manual`**, hover rationales (`title="[AI] …"`), syntax immunity (never splits frontmatter, code, math, links, or manual highlights), and lossless **`data-tnt-ai="1"`** undo/clear. |
| **Native Excalidraw & Shareable PDF Visual Books (`.excalidraw.md`, `.svg` & `.pdf`)** | Generates clean, uncompressed, zero-overlap Excalidraw canvases **and/or** self-contained pure-JS vector **Shareable PDF Visual Books (`.pdf`)** with clickable links, infinite zoom, and zero page-split breaks, opening natively in Obsidian's built-in PDF viewer even when Excalidraw is not installed. Supports Dark, Light, Match Obsidian, and 4 unlockable **Atelier Collector Themes**. |
| **4 Selectable Visual Book Topologies (Including 16:9 Seminar Slide Decks)** | Switch anytime between **Scholarly Bento Dashboard** (balanced 2-column masonry), **Concept-Flow Hub** (central thesis hub with curved arrows), **Research Arc Storyboard** (horizontal progression lanes), and **`🎞️ Seminar / Committee Slide Deck`** (paginated 5-slide 16:9 pure-JS vector PDF: *Title & Thesis*, *Framework & Methods*, *Key Findings*, *Gaps & Implications*, *Why It Matters* + Marp / Obsidian Slides `.md` export), previewable in a **4-Card Hover Layout Popover**. |
| **Living Literature Matrix (`.base` + `.csv`/`.tsv`), PRISMA Tiers & NotebookLM Packet** | Batch runs automatically compute Objective-grounded **Auto-Reading-Tiers** (`🔥 Tier 1 Full Read`, `⚡ Tier 2 Skim`, `💤 Tier 3 Parked` with rationale), emit a **Living Literature Matrix** (`.csv` + native Obsidian Bases `.base` database + optional non-destructive YAML frontmatter hydration), generate a crisp **vector PRISMA Screening Summary Card (`.svg`)**, and offer 1-click **NotebookLM Synthesis Anchor Packet (`.md`)** exports stripping UI callout chrome while strictly preserving `[p. X | @citekey]` verbatim anchors. |
| **Standalone Interactive Advisor HTML Brief (`.html`)** | 100% offline single-file HTML briefing for advisors & committees (single-paper & full batch, zero extra LLM calls). OLED near-black `#05070a` default + `☀️ Light / 🌙 Dark` toggle, light `@media print` stylesheet, clickable true-color slot filter pills + instant search, collapsible verbatim quote drawers with optional `zotero://` links, zoomable embedded SVG Visual Book, and batch PRISMA + 9-color sparkbar executive table. |
| **Defense / Qualifying Exam / Viva Prep Q&A Deck (`.md` + Anki `.tsv` + Native FSRS `.apkg`)** | Generates verbatim-grounded critique & recall cards across 4 scholarly archetypes (*Operationalization*, *Methodological Scrutiny*, *Empirical Finding*, *Gap & Committee Defense*) with a strict grounding guard dropping any card missing a surviving `highlightId` + printed page number, plus a 100% offline deterministic fallback. Exports **Obsidian Spaced Repetition `.md`**, **Anki `.tsv`**, and **zero-CLI SQLite 3 Anki `.apkg` packages** with FSRS-4.5 scheduling metadata. |
| **Bidirectional REFI-QDA (`.qdpx` / `.qdc`) & Coded Excerpts (`.csv`) Bridge** | Pure-JS zero-dependency REFI-QDA 1.0 archive writer & reader (`isDesktopOnly: false`, STORE + RFC-1951 DEFLATE) exporting active Taxonomy Codebooks, Research Objective lenses, exact Markdown `<PlainTextSelection>` offsets, PDF.js `<PDFSelection>` coordinates + companion transcripts, and `<NoteRef>` rationales for **NVivo, ATLAS.ti, MAXQDA, and Taguette**, plus flat RFC-4180 Coded Excerpts (`.csv`) for R/SPSS/Excel and `.qdc`/`.qdpx` colleague codebook import with live slot preview. |
| **100% Offline / Zero-AI Visual Books & Digest Handoff** | Run **🎨 Build Visual Book from Existing Highlights (Offline / No AI)**, or click **🎨 Export as Visual Book** inside **[Taxonomy Note-Taker](https://github.com/Asstrole/obsidian-taxonomy-notetaker)**'s Digest Modal, to turn existing coded passages or Zotero/ZotFlow PDF annotations into Excalidraw and/or PDF Visual Books with zero LLM calls. |
| **Source-Primed Research Objectives, 5 Discipline Presets & Methodology Packs** | Optional single-pass synthesis generates a **Core Thesis** ribbon, a 3–5 pill **Conceptual Synthesis** flow diagram, and color-coded **🎯 Why It Matters** panels mapped to reusable Research Objectives (`⤢ Expand / ⤡ Compact`, `📋 Duplicate`, `📦 Archive / ♻️ Restore`). Browse **`📚 5 Curated Discipline Presets`**, save any objective as a reloadable `.md` note (`_Research_Objectives`), export a full **Research Methodology Pack (`.md`)**, or import any `.md` / Pack / Triage Report / JSON with selective scope. |
| **Unified Frosted-Glass Batch Workspace, Pre-Flight Estimator, Sparkbars & Crash-Safe Resume** | Right-click any folder or multi-select `2+` PDFs/notes → **🧠 Batch Analyze…** to open a stay-open workspace featuring a **live Provider / Model Switcher**, live **Palette Sync/Drift Status Badge**, **Pre-Flight Token/Time/Cost Estimator**, **crash-safe per-item checkpointing & 1-click Resume**, **per-row 9-color stacked distribution sparkbars**, **4-Card SVG Layout Preview Popover**, clickable **Self-Audit Health** & **PRISMA Tier** pills, **Milestone Constellation Shimmer**, **WebAudio Rhodes Focus Chime**, and auto-saved **Full Batch Triage Reports** (`_Triage_Reports`, directly harvestable into **Taxonomy Constellation**). |
| **Automatic Idempotent Zotero Linking & Manual-Edit Safety Guard** | Attaches (or updates via `PATCH`) a clickable **`🎨 Visual Book (Excalidraw)`** `linked_url` (`obsidian://open?...`) child attachment on the parent Zotero item. Stores a deterministic `tpt_generated_hash` in Excalidraw frontmatter so untouched generated canvases update cleanly in place while hand-edited canvases are never overwritten. |
| **Hard Verbatim Grounding & 100% Pure Obsidian Web APIs** | Uses Obsidian's built-in `loadPdfJs()` and `requestUrl()` (`isDesktopOnly: false`, zero Python, zero native binaries). Strips top/bottom running headers & page numbers from two-column PDFs, normalizes ligatures/hyphens, skips pure References tail pages, and verifies every proposed quote word-for-word against the PDF's text layer. |

![Obsidian AI Visual Summary Cards](docs/summary-cards.svg)

![Verbatim-Grounded Multi-Modality Taxonomy Triage Pipeline](docs/workflow.svg)

---

## Quick Walkthroughs

### 1. Zero-Download 60-Second Onboarding + Discipline Presets
1. Open **Settings → Taxonomy Triage** (or run Command Palette → **`Taxonomy Triage: ? Open Quick-Start Guide`**).
2. Click **`📚 Browse Discipline Presets…`** to import a ready-made 9-color palette + 2 pre-primed Research Objectives for Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, or Biomedical synthesis.
3. Click **`🧪 Try 60-Second Live Playground`** to open the pre-coded sandbox note and run **`🎨 Build Excalidraw Visual Book from Existing Highlights (Offline / No AI)`** right away without configuring an API key.
4. Press **`Alt+Shift+E`** to unlock the 4 Atelier collector themes and render your Visual Book in *1890s Blueprint Cyanotype* or *Illuminated Manuscript Parchment*!

### 2. Batch Triage Multiple PDFs / Notes → Literature Matrix & Constellation Handoff
1. Right-click any folder containing PDFs or Markdown notes → **🧠 Batch Analyze…**.
2. Pick your provider in the header (**`⚡ $0.00 Deterministic Offline`**, **Local Ollama**, **Gemini**, **Claude**, or **OpenAI-compatible**), select your active **🎯 Research Objectives**, choose a **Layout** (`Scholarly Bento`, `Concept Hub`, `Research Flow`, or `🎞️ Seminar Slide Deck (16:9)`) and **Theme** (Dark, Light, or any unlocked Atelier theme), and keep **🗂️ Literature Matrix (.base/.csv) + PRISMA SVG** checked.
3. Click **▶ Start Batch**. On completion, click **🗂️ Open Matrix (.base)** to filter your Tier 1 Full Read Queue, **📚 NotebookLM Packet (.md)** to export verbatim `[p. X | @citekey]` anchors, or open **[Taxonomy Constellation](https://github.com/Asstrole/obsidian-taxonomy-constellation)** and select **`📂 Scope → From Batch Triage Report`** to map cross-paper contradictions, open knowledge gaps, and Swanson A-B-C bridges in 1 click!

### 3. Share an Offline Advisor HTML Brief or Build a Defense Prep Q&A Deck
1. Inside either **Single-Paper Preview** or the **Batch Triage Workspace**, check **`🌐 Export Standalone HTML Brief (.html)`** and/or **`🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv / .apkg)`** (or click **`🌐 Advisor Brief (.html)`** / **`🎓 Defense Q&A (.md / .tsv / .apkg)`** in the post-batch footer).
2. Send the saved `_Triage_Reports/Advisor Brief — … .html` file straight to an advisor or committee member — it opens offline in any browser in OLED dark mode (`#05070a`) with instant search, clickable slot filters, zoomable SVG Visual Books, and clean light-paper printing.
3. Study `_Triage_Reports/Defense Q&A — … .md` directly with Obsidian's Spaced Repetition plugin (`#flashcards/triage`), double-click the pure-JS SQLite 3 **`Defense Q&A — … .apkg`** package to load FSRS-4.5 cards straight into Anki, or import `_Triage_Reports/Defense Q&A Anki — … .tsv` via `File → Import`.

### 4. Pass 1 (Verbatim) vs. Pass 2 (`🎯 Why It Matters` Conceptual Synthesis)
- **Pass 1 (Highlights)** keeps *only* word-for-word PDF or Markdown quotes so page citations can never be fabricated.
- **Pass 2 (`🎯 Why It Matters`)** bridges those verified Pass 1 passages to your overarching framework, analytical lenses, and novel working constructs inside color-coded `[!tnt-objective]` callouts and Visual Book cards. Your framework terms do **not** need to appear verbatim in the target PDF.

---

## Interoperating with NVivo, ATLAS.ti & MAXQDA (REFI-QDA `.qdpx`)

Taxonomy Triage implements the open **REFI-QDA 1.0** exchange standard (`urn:QDA-XML:project:1.0` and `urn:QDA-XML:codebook:1.0`) in pure JavaScript with zero external binaries or Node modules (`isDesktopOnly: false`), enabling bidirectional collaboration with institutional qualitative coding teams.

### Exporting Triaged Papers & Notes to CAQDAS (`.qdpx` + `.csv`)
1. **From Batch Triage Workspace or Single-Paper Preview:** Check **`🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)`** before running, click **`🔬 Export .qdpx / .csv`** directly inside **Single-Paper Preview**, or click **`🔬 REFI-QDA (.qdpx / .csv)`** in the post-batch footer.
2. Files save automatically to your configured reports folder (`_Triage_Reports/`):
   - **`REFI-QDA — <Scope> (<Date>).qdpx`:** Complete REFI-QDA 1.0 archive containing `project.qde` and UTF-8 `sources/*.txt` files.
   - **`Coded Excerpts — <Scope> (<Date>).csv`:** Clean 11-column RFC-4180 CSV (`Source_Title`, `Citekey`, `Year`, `Page`, `Slot_Num`, `Slot_Name`, `Slot_Hex`, `Code_Origin`, `Verbatim_Excerpt`, `Rationale_or_Memo`, `Provenance_URI`) ready for R (`readr::read_csv`), Python (`pandas.read_csv`), SPSS, or Excel.
3. **Importing into Institutional Software:**
   - **NVivo 12/14/15:** *File → Open Project* (or *Import → Project*) → choose **REFI-QDA Project (`.qdpx`)** → select the saved `.qdpx`. Your 9 color-coded Taxonomy slots, Research Objective sub-codes, coded passages, and `[AI]` rationale memos appear automatically.
   - **ATLAS.ti 9/22/24:** *File → New → Import Project Bundle* → choose **QDPX (REFI-QDA Project)**.
   - **MAXQDA 2020/2022/24:** *Home → Open Project → REFI-QDA Project (`.qdpx`)* (or *Codes → Import Code System (`.qdc`)* for codebook-only exchange).
   - **Taguette:** Import the `.qdpx` archive directly — every PDF includes a verbatim companion `<TextSource>` transcript with exact character offsets so 100% of coded passages import cleanly even without PDF coordinate rendering.

### Importing a Colleague's CAQDAS Codebook (`.qdc` / `.qdpx` → Taxonomy Palette)
1. Ask your research team to export their codebook as **REFI-QDA Codebook (`.qdc`)** or **REFI-QDA Project (`.qdpx`)** from NVivo, ATLAS.ti, MAXQDA, or Taguette.
2. In Obsidian, open **Settings → Taxonomy Triage → `📂 Import Shared Taxonomy (.md / .qdc / .qdpx)…`** (or run the Command Palette import command).
3. Click **`🔬 Load .qdc / .qdpx / .json File…`** (or paste raw `.qdc` XML directly). Review the **live true-color circular dot slot preview** showing how top-level `<Code color="#HEX" name="...">` items map into Taxonomy Slots `1..9`, keep **`🔗 Also sync imported taxonomy slots to Taxonomy Note-Taker`** checked if you use Note-Taker, and click **Confirm & Import**.
4. To share your own Taxonomy Palette back as a standalone codebook without source documents, click **`🔬 Export REFI-QDA (.qdc)`** in Settings or run **`Taxonomy Triage: 🔬 Export REFI-QDA Codebook (.qdc)`**.

---

## Bring Your Own Key (BYOK), Network & Privacy Disclosure

- **Zero Telemetry & Explicit User Trigger Only:** Collects zero analytics or telemetry and makes zero automatic background network requests. Offline Visual Book mode, Discipline Presets, and the 60-Second Live Playground work 100% offline.

| Endpoint | When Used | Data Sent | Optional / Local Alternative |
|---|---|---|---|
| `generativelanguage.googleapis.com` | Only when you select **Google Gemini API** and run Analyze, Zing, Distill, or `↻ Fetch models` | Extracted PDF/note text chunks & your taxonomy/objective prompts + your API key | Use local Ollama (`localhost:11434`) or Offline mode |
| `api.anthropic.com` | Only when you select **Anthropic Claude API** and run Analyze, Zing, Distill, or `↻ Fetch models` | Extracted PDF/note text chunks & your taxonomy/objective prompts + your API key | Use local Ollama (`localhost:11434`) or Offline mode |
| User-configured OpenAI-compatible URL (e.g., `http://localhost:11434/v1`, `api.openai.com`, `openrouter.ai`, `api.groq.com`) | Only when you select **OpenAI-compatible / Local Ollama** and run Analyze, Zing, Distill, or `↻ Fetch models` | Extracted PDF/note text chunks & prompts (+ optional API key for cloud endpoints) | Default local Ollama/LM Studio stays 100% on-device |
| `http://127.0.0.1:23119` (Zotero Desktop Local HTTP API) | Only when reading local Zotero PDFs/annotations/items for Zotero-linked notes or Objective Context Sources | Local loopback read requests only (never leaves your computer) | Disabled automatically when Zotero is not running |
| `https://api.zotero.org` | Only if you explicitly enable Zotero Cloud write-back / PDF fallback and supply a Zotero Web API key | Optional `linked_url` attachment creation/update (`🎨 Visual Book`) or item/PDF read | Leave Zotero API key blank to disable completely |

- **Credential Storage:** Uses Obsidian's `app.secretStorage` when available (and shares seamlessly with **Taxonomy Constellation** so you never enter keys twice).

---

## Installation

### Option A: Install via BRAT (1-Click Auto-Updates)
1. Install **[BRAT](https://obsidian.md/plugins?id=obsidian42-brat)** from Community Plugins.
2. Open **Settings → BRAT → Add Beta plugin** and enter:
   ```text
   Asstrole/obsidian-taxonomy-triage
   ```
3. Enable **Taxonomy Triage** under **Settings → Community plugins**.

### Option B: Manual Release Install
1. Download `main.js`, `manifest.json`, and `styles.css` from the [Latest Release](https://github.com/Asstrole/obsidian-taxonomy-triage/releases/latest).
2. Place them into `<YourVault>/.obsidian/plugins/taxonomy-pdf-triage/` and enable the plugin in Obsidian.

---

## Quick-Start Provider Setup

Open **Settings → Taxonomy Triage**:
- **`⚡ $0.00 Deterministic Offline` (No API Key / Zero Network):** Set **Provider** → `⚡ $0.00 Deterministic Offline` (directly in the Triage Workspace `AI ENGINE` track or Settings) for instant 100% local 9-slot × multi-objective heuristic triage across PDFs, Markdown, EPUBs, HTML snapshots, and `.vtt`/`.srt` transcripts.
- **Local Private Ollama (No API Key):** Run `ollama pull qwen2.5:7b` (with `OLLAMA_ORIGINS=*`), set **Provider** → `OpenAI-compatible / Local Ollama / LM Studio`, **Base URL** → `http://localhost:11434/v1`, **Model** → `qwen2.5:7b`, and click **Test connection**.
- **Google Gemini API:** Set **Provider** → `Google Gemini API`, paste your Gemini API key (stored in `app.secretStorage`), pick `gemini-3.8-flash` (or click **↻ Fetch models**), and click **Test connection**.
- **Anthropic Claude API:** Set **Provider** → `Anthropic Claude API`, paste your Anthropic API key (`sk-ant-...`), pick `claude-sonnet-5-5` (or click **↻ Fetch models**), and click **Test connection**.

## Citing in Academic Work (APA 7th & BibTeX)

Machine-readable citation metadata is available in [`CITATION.cff`](CITATION.cff) (used by GitHub's *Cite this repository* sidebar), and offline test scope plus Public Beta limitations are documented in [`TESTING.md`](TESTING.md).

**APA 7th Edition (§10.10 Computer Software):**
> Aporia Atelier. (2026). *Taxonomy Triage for Obsidian* (Version 1.33.12) [Computer software]. https://github.com/Asstrole/obsidian-taxonomy-triage

**BibTeX:**
```bibtex
@software{aporia_atelier_obsidian_taxonomy_triage_2026,
  author  = {{Aporia Atelier}},
  title   = {Taxonomy Triage for Obsidian},
  version = {1.33.12},
  year    = {2026},
  url     = {https://github.com/Asstrole/obsidian-taxonomy-triage},
  license = {MIT}
}
```

**Sample Methods-Section Transparency Note (adapt as needed):**
> Literature organization and quote-to-source verification were conducted locally using *Taxonomy Triage for Obsidian* (Aporia Atelier, 2026). Direct quotations and page locators were verified deterministically against local source documents prior to manuscript compilation. *(If optional LLM features were used, specify the model/provider and note that model outputs were checked against deterministic text-layer matching and researcher review; if offline mode was used, note that zero external LLM or cloud requests were executed.)*

## License

[MIT](LICENSE)
