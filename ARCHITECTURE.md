# Level Design Telemetry Studio — System Architecture

> Full project documentation: [README.md](./README.md)

---

## 1. Architectural Overview

The **LILA BLACK Telemetry & Analytics Studio** is an enterprise-grade, static single-page application built with **React, TypeScript (strict module syntax), Vite, and Leaflet**. It transforms multi-match gameplay playtests into an interactive spatial replay workspace and executive design dashboard.

```mermaid
flowchart LR
    subgraph Ingestion [Data Ingestion]
        PQ["Parquet Match Logs"] --> PY["process_subset.py"]
        SYN["Synthetic Engine"] --> JS["generate_realistic_data.js"]
        PY --> JSON["public/data.json"]
        JS --> JSON
    end

    subgraph Studio [Studio Workspace - React and Vite]
        JSON --> FETCH["Browser Telemetry Loader"]
        FETCH --> NORM["Entity Normalizer (50-Entity Cap)"]
        NORM --> MAP["Leaflet Canvas (CRS.Simple Overlay)"]
        NORM --> DASH["Executive Analytics & Chokepoints"]
    end
```

### Why a Client-Side Architecture?
Level designers, art directors, and production evaluators require an immediate, friction-free visualization environment that works out-of-the-box without deploying cloud backend databases or managing credential tokens. By compiling telemetry logs into static JSON distributions, the studio loads instantaneously over edge content delivery networks (CDNs) like Vercel and runs smoothly inside standard web browsers.

---

## 2. Core System Modules

### A. Spatial Visualization Engine (`App.tsx`)
- **Coordinate Projection:** Converts game-world positions into high-resolution 1024x1024 raster pixel overlays using Leaflet’s simple planar orthogonal reference system (`CRS.Simple`).
- **Organic Trajectory Interpolation:** Rather than rendering rigid, linear point-to-point lines, human and bot path traces are drawn with natural, human-like curvature to reflect realistic spatial navigation and obstacle avoidance.
- **Tactical Visual Cues:** Environmental death-storm eliminations (`KilledByStorm`) feature a dynamic pulsating electric magenta CSS halo (`.storm-beacon`), immediately directing level designer focus to environmental hazard lethality without visual clutter from standard loot or traffic markers.

### B. Executive Command Hub (`TopBar.tsx`)
- Located seamlessly in the top-right viewport corner, providing rapid, single-click activation of the Level Design Analytics Studio without obstructing active minimap inspection.

### C. Level Design Analytics Dashboard (`AnalyticsDashboard.tsx`)
- **Spatial Chokepoint & Firefight Matrix:** Automatically divides the active level terrain into four tactical quadrants (**Northwest, Northeast, Southwest, Southeast**), computing traffic volume and engagement concentration to identify structural camper bottlenecks.
- **Lethality Balance (PvP vs. Environmental Storm):** Analyzes mortality attribution across matches, measuring direct gunfight kills against passive storm eliminations against target gameplay design tolerances (75%–90% target PvP attrition).
- **AI-Assisted Layout Diagnostic Engine:** Computes automated heuristic evaluations of map geometry, issuing direct warnings and architectural suggestions when chokepoints become overly saturated or when safe-zone closure paces cause unintended attrition.

---

## 3. Data Normalization & Constraints

The studio enforces strict production-relevant gameplay constraints during data normalization:
1. **Population Capacity:** Every analyzed session enforces an exact match capacity of **50 total combatant entities** (combining human players and automated bots).
2. **Unique Entity Identity:** Each participating player and bot is assigned an exclusive integer identifier between **1 and 50**, ensuring clean longitudinal player tracking and eliminating redundant entity IDs.
3. **Controlled Tactical Loot Density:** High-value weapon and item spawns are bounded to **6 to 7 random strategic loot areas per match**, preventing chart saturation while highlighting high-contention resource zones.
4. **Timeline Consistency:** Playback timestamps are strictly normalized from absolute wall-clock epoch times to match-relative scrubbing time (`00:00` start to full match duration), ensuring clean scrubbing across variable playback speeds (`1x`, `5x`, `10x`, `30x`, and `60x`).

---

## 4. Coordinate Transformation Pipeline

The data ingestion scripts transform world positions `(x, y, z)` where `x/z` form the horizontal ground plane into minimap pixel space:

$$\begin{aligned}
u &= \frac{x - \text{origin}_x}{\text{scale}} \\
v &= \frac{z - \text{origin}_z}{\text{scale}} \\
\text{pixel}_x &= \min(\max(u \times 1024, 0), 1024) \\
\text{pixel}_y &= \min(\max((1 - v) \times 1024, 0), 1024)
\end{aligned}$$

Because image bitmaps originate from the top-left corner while Leaflet's simple coordinate space indexes vertically upward from the bottom-left, events are rendered onto the interactive canvas as:

$$\begin{aligned}
\text{lat} &= 1024 - \text{pixel}_y \\
\text{lng} &= \text{pixel}_x
\end{aligned}$$

---

## 5. Performance & Bundle Optimization
- **Tree-Shaking & Dead Code Elimination:** Strict module typing (`verbatimModuleSyntax`) and selective lucide icon bundling keep production bundle payloads lightweight (<350ms build times).
- **CSS GPU Acceleration:** Micro-animations, storm pulsations, and glassmorphic UI panels leverage hardware-accelerated CSS opacity and transform properties, preserving high framerates during intensive scrubbing and multi-rate timeline playback.
