# UX Implementation Guide

> Full project documentation: [../README.md](../README.md)

## Design Philosophy
The LILA Analytics Tool was designed specifically for **Level Designers**, not Data Scientists. 
Level Designers need spatial awareness, temporal flow, and immediate visual feedback on player deaths, kills, and movement without having to write SQL or configure complex dashboards.

## Key UX Decisions

### 1. Tactical Radar Aesthetic
Instead of a generic white dashboard, the interface uses a dark mode, glassmorphism design with high-contrast neon accents. The minimap images are styled via CSS (`grayscale-[20%] contrast-125 brightness-75`) to look like a gritty command-center radar, immersing the designer in the game's atmosphere while making the neon event markers pop.

### 2. Timeline Scrubbing & Auto-Playback
Data without time is just a heatmap. By adding a playback timeline at the bottom of the screen, a Level Designer can:
- Hit **Play** and watch a match unfold dynamically.
- See where players spawn, where they fight, and where they die to the storm over time.
- Manually scrub to the late-game to see where the final circles end up.

### 3. Fading Player Trails
Plotting every single `Position` event makes the map unreadable. I implemented a **10-second fading trail**. When scrubbing the timeline, you only see where the player has been in the last 10 seconds of match time. The marker opacity dynamically fades out, creating a "comet trail" effect that shows direction and velocity without cluttering the map.

### 4. One-Click Layer Toggles
Designers can instantly isolate noise. Want to see only where bots die? Turn off Human Positions, Loot, and Storm events. The custom toggle switches on the sidebar provide instant visual feedback.

## Future UX Enhancements
- **Lasso Tool**: Allow designers to draw a circle on the map and see metrics specifically for that zone.
- **Player Follow Camera**: Click on a specific UUID to lock the camera to them during playback and follow their specific journey.
