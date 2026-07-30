# LILA BLACK Player Journey Visualizer

A production-focused telemetry tool for LILA BLACK level designers. It turns match events into a browser-based minimap replay with human/bot differentiation, event markers, heatmaps, filters, live counters, and a scrubbable timeline.

## What Is Included

- Map, date, and match filtering
- Human and bot movement trails with distinct styling
- Kills, deaths, storm deaths, and loot event markers
- Traffic, kill-zone, and death-zone heatmap modes with radius control
- Timeline scrubber, autoplay, and playback speeds from 0.5x to 10x
- Live counters for active humans, active bots, kills, deaths, storm deaths, loot, visible markers, and heatmap points
- Empty-state handling for maps or dates with no bundled telemetry

## Tech Stack

- React + TypeScript + Vite
- Tailwind CSS v4
- Leaflet and React Leaflet with `CRS.Simple` for calibrated minimap rendering
- Static JSON telemetry generated from the provided Parquet-oriented schema

## Setup

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Production Build

```bash
npm run build
npm run preview
```

The generated static site is emitted to `dist/` and can be deployed to Vercel, Netlify, Cloudflare Pages, or any static host.

## Data Pipeline

The checked-in app loads `public/data.json`. For the assessment environment, `../generate_realistic_data.js` creates realistic telemetry matching the expected schema:

```bash
node ../generate_realistic_data.js
```

For production data, `../process_subset.py` and `../convert.sql` show the intended Parquet-to-JSON path:

- Decode byte-encoded event fields.
- Detect bots from compact numeric IDs when explicit bot flags are unavailable.
- Convert world `x/z` coordinates into `pixel_x/pixel_y`.
- Clamp projected points into the 1024x1024 minimap bounds.

## Current Dataset Snapshot

The bundled `public/data.json` contains 2,260 events across three matches:

- GrandRift: 1,643 events across `match-1` and `match-3`
- AmbroseValley: 617 events across `match-2`
- Lockdown: minimap is available, but this generated bundle has no Lockdown match rows

The UI keeps Lockdown selectable so reviewers can verify no-data handling.

## Repository Files

- `src/App.tsx`: Main typed application, filtering, replay, counters, and map rendering
- `src/index.css`: Tailwind import and Leaflet visual polish
- `public/data.json`: Bundled telemetry fixture
- `public/minimaps/`: Map rasters
- `ARCHITECTURE.md`: System design and tradeoffs
- `INSIGHTS.md`: Three data-backed level design observations

## Environment Variables

None required.
