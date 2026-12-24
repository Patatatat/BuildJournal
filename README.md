# BuildJournal

**Build, document, and track your projects — 100% local-first, zero-cost, and open source.**

BuildJournal is a developer-focused project journaling application that combines a **development diary**, **lightweight project tracker**, and **searchable technical knowledge base** into a single browser-based workspace. All data lives directly inside your browser's IndexedDB — no accounts, no servers, no subscriptions, and no paid AI APIs.

**Live App:** [https://patatatat.github.io/BuildJournal/](https://patatatat.github.io/BuildJournal/)

---

## Screenshots

### Dashboard (Dark Mode)
![BuildJournal Dashboard — Dark Mode](docs/screenshots/dashboard-dark.png)

### Split-Pane Markdown Journal Editor
![BuildJournal Markdown Journal Editor](docs/screenshots/journal-editor.png)

### Visual Timeline & History
![BuildJournal Project Timeline](docs/screenshots/timeline.png)

### Knowledge Base & Code Search (Light Mode)
![BuildJournal Knowledge Base — Light Mode](docs/screenshots/knowledge-base-light.png)

### Mobile Responsive Layout
<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="BuildJournal Mobile Responsive Dashboard" width="320" />
</p>

---

## Features

- **Project Management**
  - Create, edit, and delete projects with description, category, status (`Planning`, `In Progress`, `On Hold`, `Completed`, `Archived`), accent color, GitHub repository link, and goals.
  - Automatic progress calculation from completed tasks/milestones (with optional manual override).
  - Dedicated project detail workspace with Overview, Journal Entries, Timeline, Milestones & Tasks, and Decisions & Snippets tabs.
- **Development Journal (Markdown-First)**
  - Supports 8 entry types: `Progress Update`, `Bug Report`, `Bug Fix`, `Technical Decision`, `Research`, `Learning`, `Feature Implementation`, and `General Notes`.
  - Split / Write / Preview Markdown editor with formatting toolbar, one-click ADR/Bug/Feature templates, live word count, and reading time estimate.
  - Dedicated code snippets manager with syntax highlighting (`highlight.js`) and one-click copy.
  - Drag-and-drop image & file attachments (up to 5 MB each, stored locally in IndexedDB) with lightbox preview and downloads.
  - Bidirectional linking between journal entries and project tasks.
- **Visual Timeline & History**
  - Chronological project evolution grouped by month across milestones, features, bug fixes, bug reports, technical decisions, and completed tasks.
  - Filter by project and toggle individual event categories.
- **Lightweight Tasks & Milestones**
  - Quick-add task bar, priorities (`Low`, `Medium`, `High`, `Urgent`), deadlines with overdue/today indicators, and milestone grouping.
  - Connect tasks directly to journal entries for traceability.
- **Global Search & Knowledge Base**
  - Instant `Ctrl+K` / `Cmd+K` Command Palette from anywhere in the app.
  - Full Knowledge Base search across project names, entries, structured & inline code snippets, tags, technical decisions (ADRs), and tasks with multi-facet filters (scope, project, entry type, date range, tags).
- **Modular Local-Only AI Assistant (Optional & $0)**
  - Works seamlessly without any AI configured — and never fakes AI output when offline.
  - Supports **Ollama** (`http://localhost:11434`), **Local OpenAI-compatible servers** (LM Studio, llama.cpp, LocalAI at `http://localhost:1234/v1`), and **Browser Built-in AI** (`LanguageModel` / on-device Prompt API).
  - 7 grounded developer actions: Summarize entries, Identify recurring problems, Organize rough notes into docs, Suggest next steps, Weekly development summary, Identify progress patterns, and Explain technical decisions.
  - Save generated insights to history or directly as a new journal entry.
- **Data Ownership (Export, Backup & Import)**
  - Single journal entry export to Markdown (`.md`) with YAML frontmatter.
  - Project-specific Markdown dossier (`.md`) and JSON (`.json`) exports.
  - Full database backup (`.json`) and validated import with **Merge** or **Replace All** preview.
- **Polished UI/UX**
  - Dark, Light, and System themes with zero-flash initialization.
  - 16-week development activity heatmap and entry-type breakdown on the Dashboard.
  - Responsive layout with collapsible desktop sidebar and mobile slide-over drawer.

---

## Architecture

BuildJournal runs entirely in the browser with **zero backend infrastructure** and **$0 hosting cost**:

```mermaid
flowchart LR
  UI["React 19 + Tailwind CSS v4<br/>(HashRouter SPA)"] --> Hooks["dexie-react-hooks<br/>Live Queries"]
  Hooks --> Repo["Repository & Zod Validation"]
  Repo --> IDB[("Browser IndexedDB<br/>(BuildJournalDB)")]
  UI --> LS[("localStorage<br/>Theme & AI Config")]
  UI --> Search["Client-side Search Engine<br/>(entries, snippets, ADRs, tasks)"]
  UI --> Export["Export / Import<br/>(Markdown & JSON)"]
  UI -. "Optional (user-run locally)" .-> AI["Local AI Adapters<br/>Ollama | LM Studio | Browser AI"]
```

### Data Model (IndexedDB via Dexie.js)
- `projects`: Project metadata, goals, status, accent color, repository URL, progress override.
- `entries`: Markdown journal entries, entry type, category, multi-entry indexed tags, embedded code snippets, linked task IDs.
- `attachments`: Images & files stored as Data URLs linked to `entryId` and `projectId`.
- `milestones`: Project milestones with status, target date, and completion timestamp.
- `tasks`: Tasks with priority, status, deadline, milestone reference, and linked entry IDs.
- `aiInsights`: Saved local AI outputs with provider and model attribution.

---

## Technology Stack & Open-Source Dependencies

All runtime and development dependencies are free, open-source, and permissively licensed:

| Package | Purpose | License |
| --- | --- | --- |
| `react` / `react-dom` | UI library (React 19) | MIT |
| `react-router-dom` | Client-side `HashRouter` routing | MIT |
| `dexie` / `dexie-react-hooks` | IndexedDB wrapper & reactive queries | Apache-2.0 |
| `tailwindcss` / `@tailwindcss/vite` / `@tailwindcss/typography` | Utility-first styling & theming | MIT |
| `lucide-react` | Icon set | ISC |
| `react-markdown` / `remark-gfm` | GitHub-flavored Markdown rendering | MIT |
| `rehype-highlight` / `highlight.js` | Syntax highlighting (16 registered languages) | MIT / BSD-3-Clause |
| `rehype-sanitize` | XSS protection on rendered Markdown | MIT |
| `zod` | Input & backup JSON schema validation | MIT |
| `@fontsource-variable/inter` / `@fontsource-variable/jetbrains-mono` | Self-hosted variable fonts (no external CDN requests) | OFL-1.1 |
| `vite` / `typescript` | Build tool & static typing | MIT / Apache-2.0 |
| `vitest` / `@testing-library/react` / `fake-indexeddb` | Automated unit & integration tests | MIT / Apache-2.0 |

---

## Local Development

### Prerequisites
- Node.js 20+ (Node.js 22 LTS recommended)
- npm

### Setup & Commands

```bash
git clone https://github.com/Patatatat/BuildJournal.git
cd BuildJournal
npm install

# Start development server
npm run dev

# Type-check, test, and build
npm run typecheck
npm test
npm run build

# Preview production build locally
npm run preview
```

No `.env` file or API keys are required. See [.env.example](.env.example) for optional build-time defaults.

---

## Optional Local AI Setup

AI features are completely optional and **never** use paid cloud APIs.

### Option 1: Ollama (Recommended)
1. Install [Ollama](https://ollama.com/) and pull a model:
   ```bash
   ollama pull llama3.2
   ```
2. Start Ollama allowing requests from the hosted GitHub Pages origin (and local dev):
   ```bash
   # macOS / Linux
   OLLAMA_ORIGINS="https://patatatat.github.io,http://localhost:5173" ollama serve

   # Windows (PowerShell)
   $env:OLLAMA_ORIGINS="https://patatatat.github.io,http://localhost:5173"; ollama serve
   ```
3. Open **AI Assistant → Configure Local AI**, click **Test Connection**, and select your model.

### Option 2: LM Studio / llama.cpp / LocalAI
Start your local OpenAI-compatible server (default `http://localhost:1234/v1`) with CORS enabled, then select **LM Studio / llama.cpp** in the AI Assistant setup panel.

### Option 3: Browser Built-in AI
On supported Chrome/Edge builds with the on-device Prompt API (`LanguageModel`) enabled, BuildJournal detects and runs inference directly inside the browser.

---

## Deployment (GitHub Pages — $0)

Deployment is automated via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. Push to `main`.
2. GitHub Actions runs `npx tsc --noEmit`, `npm test`, and builds with `VITE_BASE_PATH=/BuildJournal/`.
3. The built `dist/` artifact is deployed automatically to GitHub Pages.
4. `HashRouter` + `public/404.html` ensure nested routes reload cleanly under the `/BuildJournal/` repository subpath.

---

## Security & Privacy

- **Local-first storage:** No user journal entries, attachments, or metadata ever leave your browser.
- **Zero telemetry:** No analytics scripts, external fonts CDNs, or error-reporting beacons.
- **XSS mitigation:** All Markdown is sanitized with `rehype-sanitize` before rendering; scripts and inline event handlers are stripped.
- **URL validation:** Repository and Markdown links are restricted strictly to `http:` and `https:` protocols (`mailto:` allowed for prose links).
- **Attachment validation:** Enforces a 5 MB per-file size limit and explicit MIME/extension allowlist.
- **Backup validation:** Imported JSON files are validated against strict Zod schemas before touching IndexedDB.
- **Zero secrets:** No `.env` files, API keys, tokens, or credentials exist anywhere in the repository.

---

## Known Limitations

- Because storage is browser-local (IndexedDB), clearing browser site data removes your journal unless you export a backup first. Data does not automatically sync across devices — use JSON Export/Import to move between browsers or machines.
- Local AI inference depends on your own computer's hardware and requires CORS to be enabled on local model runners when accessed from `https://patatatat.github.io`.
- Per-file attachment size is capped at 5 MB to keep browser storage quotas healthy.

---

## License

MIT — see [LICENSE](LICENSE).
