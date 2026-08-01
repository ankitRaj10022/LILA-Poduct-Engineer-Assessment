# LILA BLACK — Level Design Telemetry & Analytics Studio

Interactive gameplay telemetry replay and spatial layout evaluation studio for **LILA BLACK**. 

See the **[Root Repository README](../README.md)** for exhaustive project documentation—including our 50-entity match population rules, organic human-like movement curves, executive analytics architecture, level design insights, and Vercel edge deployment guide.

---

## Quick Start

```bash
npm install
npm run dev
```

Open your browser to [http://localhost:5173](http://localhost:5173).

---

## Available NPM Scripts

| Command | Description |
|---|---|
| `npm run dev` | Launch interactive development server |
| `npm run build` | Perform strict TypeScript check & generate static bundle in `dist/` |
| `npm run preview` | Locally preview production `dist/` bundle |
| `npm run lint` | Execute static code linting via oxlint |

---

## Core Application Structure

| File / Folder | Purpose & Functionality |
|---|---|
| `src/App.tsx` | Main studio workspace: interactive Leaflet canvas, layer toggles, timeline scrubber, and state management |
| `src/components/TopBar.tsx` | Sleek top-right glassmorphic navigation hub hosting the executive dashboard toggle |
| `src/components/AnalyticsDashboard.tsx` | Level Design Analytics Engine featuring quadrant chokepoints, lethality ratios, and AI layout diagnostics |
| `src/types.ts` | Centralized strict TypeScript interfaces (`TelemetryEvent`, `MapId`, etc.) |
| `src/index.css` | Tailwind v4 styling, custom dark mode scrollbars, and pulsating `.storm-beacon` animations |
| `public/data.json` | Static gameplay playtest telemetry logs (strictly normalized to 50 unique players & bots per match) |
| `public/minimaps/` | High-resolution 1024×1024 level map textures (*AmbroseValley*, *GrandRift*, *Lockdown*) |

---

## Comprehensive Project Documentation

- **[Root Repository README](../README.md)** — Core features, studio overview, and step-by-step Vercel deployment guide
- **[System Architecture](../ARCHITECTURE.md)** — Architectural design, coordinate transformation equations, and production performance considerations
- **[Executive Telemetry Insights](../INSIGHTS.md)** — Data-driven analysis of spatial chokepoints, bot NavMesh pathing, and environmental storm lethality tolerances
- **[UX Implementation Notes](./UX_IMPLEMENTATION.md)** — UI glassmorphic token design decisions and Level Designer persona focus

---

## Data Pipeline Quick Reference

To reprocess raw Parquet playtest datasets or generate synthetic test fixtures from the **repository root**:

```bash
node generate_realistic_data.js         # Run JavaScript synthetic fixture generator
python process_subset.py                  # Ingest & normalize 10 production Parquet files
duckdb -c ".read convert.sql"             # Execute full SQL production Parquet dataset conversion
```
