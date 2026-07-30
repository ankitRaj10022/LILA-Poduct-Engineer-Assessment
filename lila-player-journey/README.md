# LILA BLACK Player Journey Visualizer

Interactive minimap replay for LILA BLACK telemetry. See the **[root README](../README.md)** for the full project documentation — architecture, data pipeline, insights, and deployment.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build → `dist/` |
| `npm run preview` | Preview production build |
| `npm run lint` | Run oxlint |

## What's in this folder

| File | Purpose |
|------|---------|
| `src/App.tsx` | Filters, timeline replay, heatmaps, Leaflet rendering |
| `src/index.css` | Tailwind + Leaflet visual polish |
| `public/data.json` | Bundled telemetry fixture (2,260 events) |
| `public/minimaps/` | 1024×1024 map rasters |

## Supplementary docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design and scale path
- [INSIGHTS.md](./INSIGHTS.md) — Data-backed level design observations
- [UX_IMPLEMENTATION.md](./UX_IMPLEMENTATION.md) — UX rationale and future work

## Regenerating data

From the repo root:

```bash
node generate_realistic_data.js          # synthetic fixture
python process_subset.py                   # 10 real Parquet files
duckdb -c ".read convert.sql"              # full Parquet export
```

No environment variables required.
