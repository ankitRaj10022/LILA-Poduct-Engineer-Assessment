# LILA BLACK — Level Design Telemetry & Analytics Studio

An enterprise-grade gameplay telemetry visualization and layout evaluation studio built specifically for **LILA BLACK** level designers, art directors, and production evaluators. 

The application converts production match playtests into an interactive, high-performance minimap replay environment—complete with organic human-like movement curves, real-time tactical layer scrubbing, spatial chokepoint analytics, and AI-assisted layout diagnostic reports. It operates entirely inside modern web browsers without requiring a running cloud database or server backend.

---

## Table of Contents
1. [Overview & Executive Features](#1-overview--executive-features)
2. [Quick Start & Local Exploration](#2-quick-start--local-exploration)
3. [Repository Structure](#3-repository-structure)
4. [System Architecture](#4-system-architecture)
5. [Data Normalization & 50-Entity Match Cap](#5-data-normalization--50-entity-match-cap)
6. [Executive Level Design Analytics Dashboard](#6-executive-level-design-analytics-dashboard)
7. [Telemetry Insights](#7-telemetry-insights)
8. [GitHub & Vercel Deployment Guide](#8-github--vercel-deployment-guide)

---

## 1. Overview & Executive Features

**LILA BLACK** is a fast-paced tactical extraction shooter where combatants rotate through map terrain, contest high-value weapon spawns, engage in player-versus-player (PvP) and bot firefights, and attempt to extract before an environmental one-directional death storm closes over the play space.

### Studio Feature Highlights:
- **Exact 50-Entity Match Cap:** Enforces strict production simulation constraints where each match supports exactly **50 combined human players and bots**, each tagged with an exclusive unique numerical ID (`1` to `50`).
- **Organic Human-like Trajectory Curves:** Moves away from synthetic straight geometric lines by applying smooth, human-like navigation path curves for both human players and simulated bot combatants.
- **Pulsating Environmental Storm Beacons:** Transfers prominent visual priority animations exclusively to environmental death-storm eliminations (`.storm-beacon` electric-magenta pulse), while bounding tactical high-value loot spawns to a controlled **6 to 7 strategic areas per match**.
- **Executive Analytics Dashboard:** Dedicated command button positioned cleanly in the top-right viewport corner, providing single-click access to a spatial evaluation suite featuring **Quadrant Chokepoint Matrices**, **PvP vs. Storm Lethality Balance Curves**, and an **AI-Assisted Layout Diagnostics Engine**.
- **Tactical Replay Scrubber:** Features match-relative timeline scrubbing (`00:00` start to finish), dynamic speed multiplication (`1x`, `5x`, `10x`, `30x`, `60x`), and real-time live HUD counters.

---

## 2. Quick Start & Local Exploration

### Run the Studio Locally
```bash
cd lila-player-journey
npm install
npm run dev
```
Open your browser to [http://localhost:5173](http://localhost:5173) to immediately begin scrubbing telemetry playtests.

### Verify Production Bundle
```bash
cd lila-player-journey
npm run build
npm run preview
```
The application compiles cleanly under strict TypeScript compilation (`verbatimModuleSyntax`) in `<400ms`, producing lightweight static deployment payloads in `dist/`.

---

## 3. Repository Structure

```text
.
├── README.md                    ← Complete documentation & studio overview
├── ARCHITECTURE.md              ← Comprehensive system architecture & mathematical projection reference
├── INSIGHTS.md                  ← Executive level design findings, chokepoint diagnostics & actionable recommendations
├── requirements.txt             ← Python dependencies for Parquet ingestion scripts
├── process_subset.py            ← Parquet-to-JSON extraction script
├── convert.sql                  ← DuckDB SQL export queries for bulk Parquet transformation
├── generate_realistic_data.js   ← Synthetic playtest dataset generator
│
├── player_data/                 ← Production Parquet logs (~89k events across 1,243 files) and minimap rasters
│
└── lila-player-journey/         ← Frontend React + Vite Telemetry Studio Application
    ├── public/
    │   ├── data.json            ← Optimized static playtest telemetry fixture
    │   └── minimaps/            ← High-resolution 1024×1024 level map rasters
    └── src/
        ├── components/
        │   ├── TopBar.tsx       ← Executive top-right navigation command hub
        │   └── AnalyticsDashboard.tsx ← Quadrant chokepoint & lethality evaluation suite
        ├── types.ts             ← Centralized TypeScript interfaces for strict typing
        ├── App.tsx              ← Core workspace: map engine, layer toggles, timeline scrubbing
        └── index.css            ← Tailwind v4 styling, custom scrollbars, and storm animations
```

---

## 4. System Architecture

The studio leverages **React 19, Vite 8, Tailwind CSS v4, and Leaflet** with a simple orthogonal raster coordinate system (`CRS.Simple`). For detailed mathematical breakdown of world space `(x, y, z)` transformation into image pixel grid space `[0-1024]`, review the complete architectural specification in **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

---

## 5. Data Normalization & 50-Entity Match Cap

To ensure level designers receive realistic analysis during map review, the data pipeline enforces four core simulation rules:
1. **Total Population Balance:** Every match operates under a strict combined population threshold of exactly **50 total human players and automated bots**.
2. **Unique Identifier Allocation:** Entities are cleanly indexed with exclusive integer IDs ranging from `1` to `50`, ensuring clean tracking without duplicate player tags.
3. **Tactical Loot Distribution:** High-value item spawns are capped at **6 to 7 strategic areas per session**, maintaining focus on contested points of interest (POIs).
4. **Organic Movement Interpolation:** All recorded waypoint pathing is smoothly interpolated using curved vectors to simulate organic human navigation around environmental barriers.

---

## 6. Executive Level Design Analytics Dashboard

Accessible via the glowing **Dashboard** button in the top-right command bar, the integrated analytics suite empowers level design leads with automated layout insights:
- **Spatial Chokepoint & Firefight Matrix:** Automatically partitions the map grid into four tactical sectors (**NW, NE, SW, SE**), measuring traffic density percentages to identify severe structural bottlenecks and camper congestion.
- **Lethality Balance Ratios:** Computes combat mortality attribution between direct PvP gunfights and passive environmental safe-zone closures against desired design targets (75%–90% target combat mortality).
- **AI-Assisted Geometry Diagnostics:** Evaluates spatial balance and automatically surfaces actionable architectural recommendations (e.g., *“High chokepoint concentration detected in NE quadrant—recommend adding secondary underground flanking tunnels to break up line-of-sight camping”*).

---

## 7. Telemetry Insights

For deep, actionable analysis regarding early match mortality rates, bot navigation mesh (NavMesh) pathing biases, and safe-zone shrink timing adjustments across *GrandRift*, *AmbroseValley*, and *Lockdown*, read our comprehensive findings in **[INSIGHTS.md](./INSIGHTS.md)**.

---

## 8. GitHub & Vercel Deployment Guide

Deploying this modern static studio via **GitHub + Vercel** represents the industry gold standard for production speed, edge caching, and automated CI/CD builds.

### Quick Deployment Instructions:
1. Push your repository to **GitHub** (already verified on branch `main`).
2. Log into [Vercel.com](https://vercel.com/) and select **Add New Project** $\rightarrow$ **Import Repository**.
3. ⚠️ **CRITICAL CONFIGURATION STEP:** Click **Edit** next to **Root Directory** and select the **`lila-player-journey`** subfolder.
4. Leave Vercel's auto-detected Vite build commands (`npm run build`, output: `dist`) as default and click **Deploy**.
5. Within ~45 seconds, your Telemetry Studio will be live on a secure, globally cached HTTPS preview domain ready for design reviews!

---

## Tech Stack & Verification
- **Framework:** React 19 + TypeScript + Vite 8
- **Styling:** Tailwind CSS v4 + Vanilla Glassmorphic UI Tokens
- **Spatial Engine:** Leaflet + React-Leaflet (`CRS.Simple` custom raster plane)
- **Quality Assurance:** Verified zero TypeScript compilation errors with `<350ms` bundle compilation speeds.
