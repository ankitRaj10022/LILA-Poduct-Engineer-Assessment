# Architecture

> Full project documentation: [../README.md](../README.md)

## What I Built

This is a static React + TypeScript + Vite application for replaying LILA BLACK telemetry on calibrated minimap images. I chose a static frontend because level designers need a shareable tool that opens quickly, works without credentials, and does not require a running backend during review. Leaflet provides pan/zoom and image-coordinate rendering through `CRS.Simple`; React owns the product state for map/date/match filters, playback, heatmap settings, and layer toggles.

## Data Flow

1. Raw telemetry is processed into `public/data.json`.
2. On app startup, the browser fetches that JSON once and normalizes each record into a typed `TelemetryEvent`.
3. React derives available maps, dates, matches, timeline extents, visible events, heatmap points, and live counters from the loaded records.
4. Leaflet renders the selected minimap as an image overlay, then draws heatmap halos and event markers at projected coordinates.

The included processing scripts document the production path from Parquet-like data: decode byte event fields, detect bots, normalize timestamps, transform world coordinates into minimap pixels, and clamp out-of-bounds telemetry before it reaches the UI.

## Coordinate Mapping

The source data uses game-world `x/z` positions while the minimap is a 1024x1024 raster. The pipeline computes normalized map coordinates with map-specific origin and scale values:

```text
u = (x - origin_x) / scale
v = (z - origin_z) / scale
pixel_x = u * 1024
pixel_y = (1 - v) * 1024
```

`pixel_y` is inverted because image space starts at the top-left. Leaflet's simple CRS uses a bottom-left-style plotting frame for this overlay, so the app plots each event as:

```text
leaflet_lat = 1024 - pixel_y
leaflet_lng = pixel_x
```

This keeps the visual marker position aligned with the minimap texture.

## Product Decisions

| Decision | Chosen Approach | Why |
|---|---|---|
| Rendering | Leaflet image overlay plus vector markers | Fast to ship, precise pan/zoom, and enough for the assessment data size |
| Heatmaps | Layered translucent vector halos | No extra runtime dependency and works with the existing Leaflet viewport |
| Data loading | One static JSON fetch | Reliable hosted deployment and low setup friction for reviewers |
| Empty states | Keep maps selectable and explain missing telemetry | Reveals dataset coverage without silently hiding available maps |
| Typing | Explicit telemetry, map, filter, and event types | Prevents broken builds and catches schema drift early |

## Scale Path

For multi-gigabyte production telemetry, I would move ingestion into a Web Worker backed by DuckDB-Wasm. Parquet buffers would be mounted into DuckDB's virtual file system, queried with vectorized SQL, and transferred back to the main thread as typed arrays. That preserves local-data privacy, avoids backend cost, and keeps the UI responsive while designers scrub or change filters.

## Assumptions

- `x/z` are the horizontal world axes; `y` is vertical elevation and not rendered.
- Compact numeric user IDs are bots when explicit bot metadata is unavailable.
- Event timestamps are epoch milliseconds and can be converted to match-relative time for playback.
- The bundled dataset is a fixture; the UI handles maps with no telemetry because real subsets may not cover every map.
