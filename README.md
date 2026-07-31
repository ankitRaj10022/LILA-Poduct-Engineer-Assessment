# LILA BLACK — Player Journey Visualizer

A telemetry analysis tool for **LILA BLACK** level designers. It turns production match events into an interactive minimap replay: human and bot movement trails, combat markers, heatmaps, live counters, and a scrubbable timeline — all in the browser, with no backend required.

Built for the Laila Product Engineer assessment.

---

## Table of Contents

1. [Overview](#overview)
2. [Quick Start](#quick-start)
3. [Repository Structure](#repository-structure)
4. [Architecture](#architecture)
5. [Data Pipeline](#data-pipeline)
6. [Coordinate System](#coordinate-system)
7. [Application Features](#application-features)
8. [UX Design Decisions](#ux-design-decisions)
9. [Telemetry Insights](#telemetry-insights)
10. [Source Data Reference](#source-data-reference)
11. [Production Scale Path](#production-scale-path)
12. [Deployment](#deployment)

---

## Overview

**LILA BLACK** is an extraction shooter: players enter a match, loot, fight humans and bots, and extract before a one-directional storm consumes the map. Level designers need to understand *where* players go, *when* they die, and *how* bot traffic compares to real player behavior — without writing SQL or configuring BI dashboards.

This project delivers:

| Layer | Role |
|-------|------|
| **`player_data/`** | 5 days of real production Parquet telemetry (~89k events, 1,243 files) |
| **Processing scripts** | Convert raw Parquet → browser-ready JSON with pixel coordinates |
| **`lila-player-journey/`** | React + Leaflet visualizer deployed as a static site |

The visualizer loads a bundled `data.json` fixture (2,260 events across 3 matches) so reviewers can run the app immediately. Scripts are included to regenerate that fixture from real Parquet data or synthetic data.

---

## Quick Start

### Run the visualizer

```bash
cd lila-player-journey
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Regenerate telemetry (optional)

**Synthetic fixture** (no Python required):

```bash
node generate_realistic_data.js
```

**Real Parquet subset** (10 files from Feb 10):

```bash
pip install -r requirements.txt
python process_subset.py
```

**Full production export** (requires [DuckDB](https://duckdb.org/)):

```bash
duckdb -c ".read convert.sql"
```

### Production build

```bash
cd lila-player-journey
npm run build
npm run preview
```

Output lands in `lila-player-journey/dist/` — deploy to Vercel, Netlify, Cloudflare Pages, or any static host.

---

## Repository Structure

```
.
├── README.md                    ← You are here (full project documentation)
├── requirements.txt             ← Python deps for Parquet processing
├── process_subset.py            ← Parquet → JSON (10-file dev subset)
├── convert.sql                  ← DuckDB bulk export for all Parquet files
├── generate_realistic_data.js   ← Synthetic telemetry generator
│
├── player_data/
│   └── player_data/
│       ├── README.md            ← Source dataset schema & game context
│       ├── February_10/ … 14/   ← Daily Parquet folders (~1,243 files)
│       └── minimaps/            ← 1024×1024 map rasters
│
└── lila-player-journey/         ← React visualizer app
    ├── README.md                ← App-specific quick reference
    ├── ARCHITECTURE.md          ← Detailed system design notes
    ├── INSIGHTS.md              ← Data-backed level design observations
    ├── UX_IMPLEMENTATION.md     ← UX rationale and future enhancements
    ├── public/
    │   ├── data.json            ← Bundled telemetry fixture
    │   └── minimaps/            ← Map images served to the browser
    └── src/
        ├── App.tsx              ← Main app: filters, replay, map rendering
        ├── index.css            ← Tailwind + Leaflet styling
        └── main.tsx
```

---

## Architecture

### High-level flow

```mermaid
flowchart LR
    subgraph ingestion [Ingestion]
        PQ[Parquet files<br/>player_data/]
        PY[process_subset.py]
        SQL[convert.sql / DuckDB]
        JS[generate_realistic_data.js]
    end

    subgraph output [Static output]
        JSON[data.json]
    end

    subgraph frontend [Browser]
        FETCH[fetch /data.json]
        REACT[React state & filters]
        LEAF[Leaflet CRS.Simple]
    end

    PQ --> PY --> JSON
    PQ --> SQL --> JSON
    JS --> JSON
    JSON --> FETCH --> REACT --> LEAF
```

### Why a static frontend?

Level designers need a tool that:

- Opens instantly with no credentials or server setup
- Can be shared as a link during design reviews
- Keeps telemetry local (important for production privacy)

A **React + TypeScript + Vite** SPA with a single JSON fetch satisfies all three. **Leaflet** with `CRS.Simple` renders calibrated 1024×1024 minimap overlays with pan/zoom. React owns product state: map/date/match filters, playback, heatmap settings, layer toggles, and live counters.

### Key technical decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Rendering | Leaflet image overlay + vector markers | Fast to ship, precise pan/zoom, sufficient for assessment data size |
| Heatmaps | Layered translucent vector halos | No extra runtime dependency; works with existing Leaflet viewport |
| Data loading | One static JSON fetch | Reliable hosted deployment, zero backend cost |
| Empty states | Keep all maps selectable | Makes missing telemetry visible instead of hiding maps silently |
| Typing | Explicit `TelemetryEvent` types | Catches schema drift at compile time |

### Runtime data flow

1. Browser fetches `public/data.json` once on startup.
2. Each row is normalized into a typed `TelemetryEvent` (clamped pixels, decoded events, bot flag).
3. React derives available maps, dates, matches, timeline extents, visible events, heatmap points, and counters via `useMemo`.
4. Leaflet draws the selected minimap raster, then heatmap halos and event markers at projected coordinates.
5. Timeline scrubbing filters `elapsedData`; position events older than 10 seconds fade out.

### Assumptions

- `x` / `z` are horizontal world axes; `y` is elevation and not rendered on the 2D minimap.
- Compact numeric `user_id` values indicate bots when explicit bot metadata is unavailable.
- Timestamps are epoch milliseconds and sortable within a match for playback.
- The bundled dataset is a fixture; the UI must handle maps with zero loaded events (e.g. Lockdown in the current bundle).

---

## Data Pipeline

Three paths produce the same JSON schema consumed by the visualizer.

### Schema (output)

Each record in `data.json`:

| Field | Type | Description |
|-------|------|-------------|
| `user_id` | string | Player or bot identifier |
| `match_id` | string | Match session ID |
| `map_id` | string | `AmbroseValley`, `GrandRift`, or `Lockdown` |
| `x`, `y`, `z` | number | World coordinates |
| `ts` | string | Event timestamp (epoch ms as string) |
| `event` | string | Event type (see below) |
| `is_bot` | boolean | Derived from `user_id` length |
| `pixel_x`, `pixel_y` | number | Minimap pixel coordinates (0–1024) |

### Event types

| Category | Events |
|----------|--------|
| Movement | `Position` (human), `BotPosition` (bot) |
| Combat | `Kill`, `Killed`, `BotKill`, `BotKilled` |
| Environment | `KilledByStorm` |
| Items | `Loot` |

### Path 1 — Python subset (`process_subset.py`)

Reads 10 Parquet files from `player_data/player_data/February_10/`, decodes byte-encoded event fields, detects bots, converts world coordinates to pixels, and writes JSON.

Best for: quick iteration when Python + PyArrow are available.

### Path 2 — DuckDB bulk export (`convert.sql`)

Single SQL query over all Parquet files with glob `player_data/player_data/*/*.nakama-0`. Handles casting, bot detection, and coordinate math in SQL.

Best for: full production export without loading everything into Python memory.

### Path 3 — Synthetic generator (`generate_realistic_data.js`)

Creates realistic movement journeys with random combat/loot/storm events. Uses precomputed pixel coordinates (no world-space math).

Best for: demos when Parquet files are unavailable or for UI testing.

---

## Coordinate System

Game telemetry uses world `(x, z)` while minimaps are **1024×1024** rasters. Each map has a scale and origin:

| Map | Scale | Origin X | Origin Z |
|-----|-------|----------|----------|
| AmbroseValley | 900 | -370 | -473 |
| GrandRift | 581 | -290 | -290 |
| Lockdown | 1000 | -500 | -500 |

**World → pixel:**

```
u = (x - origin_x) / scale
v = (z - origin_z) / scale
pixel_x = u × 1024
pixel_y = (1 - v) × 1024        ← Y flipped (image origin is top-left)
```

**Pixel → Leaflet** (simple CRS, bottom-left plotting frame):

```
leaflet_lat = 1024 - pixel_y
leaflet_lng = pixel_x
```

**Example** (AmbroseValley, world position x=-301.45, z=-355.55):

```
u = (-301.45 - (-370)) / 900 = 0.0762
v = (-355.55 - (-473)) / 900 = 0.1305
pixel_x = 78,  pixel_y = 890
```

All projected points are clamped to `[0, 1024]` before rendering.

---

## Application Features

### Filtering

- **Map** — Ambrose Valley, Grand Rift, Lockdown (with per-map event counts)
- **Date** — Derived from event timestamps
- **Match** — Scoped to selected map + date

### Layers (toggle on/off)

- Kills and bot kills (green markers)
- Deaths and storm deaths (red / purple markers)
- Loot pickups (amber markers)
- 10-second fading movement trails (sky blue humans, dashed amber bots)
- Bot visibility (separate styling for synthetic agents)

### Heatmaps

Three modes with adjustable radius (12–54 px):

- **Traffic** — position density (cyan humans, amber bots)
- **Kills** — kill event density
- **Deaths** — death + storm death density

### Timeline

- Scrubbable progress bar with match-relative clock
- Autoplay with speeds: 0.5×, 1×, 2×, 5×, 10×
- Full match replays in ~30 seconds at 1× (configurable base rate)

### Live counters

Sidebar: active humans, active bots, kills, deaths.

HUD overlay: storm deaths, loot pickups, visible markers, heatmap points.

### Empty states
E
When a map/date/match combination has no telemetry (e.g. Lockdown in the current bundle), the UI shows a clear overlay instead of a blank map.

---

## UX Design Decisions

The interface targets **level designers**, not data scientists. Key choices:

### Tactical radar aesthetic

Dark glassmorphism with high-contrast neon accents. Minimaps are CSS-filtered (`grayscale`, `contrast`, `brightness`) to resemble a command-center radar, making event markers pop.

### Timeline scrubbing over static heatmaps

Spatial data without time is just a blob. Playback lets designers watch spawns, rotations, fights, and storm deaths unfold. Manual scrubbing jumps to late-game circle positions.

### 10-second fading trails

Plotting every `Position` event clutters the map. Trails show only the last 10 seconds of movement with opacity decay — a "comet trail" that conveys direction and velocity.

### One-click layer toggles

Instantly isolate signals: e.g. turn off bot trails and loot to focus purely on human death clusters.

### Future enhancements

- **Lasso tool** — draw a zone and see metrics for that area only
- **Player follow camera** — lock onto a UUID during playback

See [`lila-player-journey/UX_IMPLEMENTATION.md`](lila-player-journey/UX_IMPLEMENTATION.md) for extended notes.

---

## Telemetry Insights

Observations from the bundled `public/data.json` fixture (2,260 events, `match-1` through `match-3`).

### 1. Early deaths dominate every match

| Match | Deaths before 3 min | Total deaths | Early rate |
|-------|---------------------|--------------|------------|
| match-1 | 32 | 38 | 84.2% |
| match-2 | 39 | 44 | 88.6% |
| match-3 | 36 | 40 | 90.0% |

When scrubbing the timeline, the death layer becomes dense very quickly instead of building gradually.

**Action:** Review spawn spacing, first-rotation cover, and early route convergence. Add alternate first-rotation lanes or cover pockets near common death zones. Track early death rate, average survival time, and first-engagement distance after map changes.

**Why it matters:** Extraction shooters need early tension, not immediate forced attrition. If players feel deleted before making routing decisions, match duration and replay intent suffer.

### 2. Bot traffic overwhelms human path readability

| Signal | Count | Share |
|--------|-------|-------|
| BotPosition | 1,585 | 77.7% of movement |
| Position (human) | 455 | 22.3% of movement |

GrandRift alone: 1,154 bot vs 340 human position points. AmbroseValley: 431 bot vs 115 human.

**Action:** Keep bot trails visually separate. In production, compare bot-only vs human-only traffic heatmaps and retune NavMesh patrol nodes where bots loop through low-value lanes.

**Why it matters:** Bots should create believable pressure, not drown out real player preference in the telemetry view.

### 3. Data coverage is uneven across maps

| Map | Events | Matches |
|-----|--------|---------|
| GrandRift | 1,643 | match-1, match-3 |
| AmbroseValley | 617 | match-2 |
| Lockdown | 0 | — (minimap present, no bundled rows) |

**Action:** Do not draw balance conclusions across all three maps from this subset. Require comparable telemetry slices per map before map-wide design calls. The tool exposes no-data states for this reason.

**Why it matters:** Uneven sampling creates false confidence — a quiet map may simply have no loaded data, not low engagement.

See [`lila-player-journey/INSIGHTS.md`](lila-player-journey/INSIGHTS.md) for the full write-up.

---

## Source Data Reference

The `player_data/` directory contains **5 days of production gameplay** (Feb 10–14, 2026):

| Metric | Value |
|--------|-------|
| Total files | 1,243 |
| Total event rows | ~89,000 |
| Unique players | 339 |
| Unique matches | 796 |
| Maps | AmbroseValley, GrandRift, Lockdown |

Files are **Apache Parquet** (no `.parquet` extension). Filename convention:

```
{user_id}_{match_id}.nakama-0
```

- **Human:** UUID user_id → `Position`, `Kill`, `Killed`, `Loot`, `KilledByStorm`
- **Bot:** numeric user_id → `BotPosition`, `BotKill`, `BotKilled`

Each file = one player (or bot) in one match. Reconstruct a full match by combining all files sharing the same `match_id` and sorting by `ts`.

Full schema, game context, and Python quick-start: [`player_data/player_data/README.md`](player_data/player_data/README.md).

---

## Production Scale Path

The current static JSON approach works for assessment-scale fixtures (~2k–90k rows). For multi-gigabyte production telemetry:

1. **Ingestion** — Web Worker + [DuckDB-Wasm](https://duckdb.org/docs/api/wasm/overview.html)
2. **Storage** — Mount Parquet buffers into DuckDB's virtual file system
3. **Query** — Vectorized SQL for filters (map, date, match, event type)
4. **Transfer** — Return typed arrays to the main thread for Leaflet rendering

This preserves local-data privacy, avoids backend cost, and keeps the UI responsive during scrubbing and filter changes.

See [`lila-player-journey/ARCHITECTURE.md`](lila-player-journey/ARCHITECTURE.md) for extended design notes.

---

## Deployment

No environment variables required.

```bash
cd lila-player-journey
npm run build
```

Deploy the `dist/` folder. Ensure `data.json` and `minimaps/` are included (Vite copies `public/` automatically).

**Tech stack:**

- React 19 + TypeScript + Vite 8
- Tailwind CSS v4
- Leaflet + React Leaflet (`CRS.Simple`)
- Lucide React icons

---

## License & Context

Built as a take-home assessment for Laila. Source telemetry and minimaps are provided as part of the assignment materials.
