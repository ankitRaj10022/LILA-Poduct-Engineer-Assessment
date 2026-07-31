# Telemetry Insights

> Full project documentation: [../README.md](../README.md)

These observations come from the bundled `public/data.json` fixture used by the visualizer: 2,260 events across `match-1`, `match-2`, and `match-3`.

## 1. Early deaths dominate every available match

What caught my eye: Most deaths happen before the replay reaches the three-minute mark. In the fixture, `match-1` has 32 of 38 deaths before 180 seconds, `match-2` has 39 of 44, and `match-3` has 36 of 40.

Evidence: That is 84.2%, 88.6%, and 90.0% early-match mortality respectively. When scrubbing the timeline, the death layer becomes dense very quickly instead of building gradually across the match.

Actionable item: Review spawn spacing, first-rotation cover, and early route convergence. Add alternate first-rotation lanes or small cover pockets near the most common death zones, then track early death rate, average survival time, and first-engagement distance after the map change.

Why level designers should care: Extraction shooters need early tension, but not immediate forced attrition. If players feel deleted before making meaningful routing decisions, match duration and replay intent will suffer.

## 2. Bot traffic overwhelms human path readability

What caught my eye: Bot movement is the dominant signal. The fixture contains 1,585 `BotPosition` events versus 455 human `Position` events.

Evidence: Bots account for 77.7% of all movement points. GrandRift alone has 1,154 bot position points and 340 human position points; AmbroseValley has 431 bot position points and 115 human position points.

Actionable item: Keep bot trails visually separate and review bot patrol weighting. In production telemetry, compare bot-only traffic heatmaps against human traffic heatmaps, then retune NavMesh patrol nodes where bots loop through low-value lanes or drown out designer analysis.

Why level designers should care: Bots should create believable pressure and readable combat opportunities. If synthetic agents dominate the telemetry view, designers can mistake bot pathing artifacts for real player preference.

## 3. Current data coverage is uneven across maps

What caught my eye: GrandRift has much more activity than AmbroseValley, and Lockdown has a minimap but no bundled match rows.

Evidence: GrandRift contains 1,643 events across two matches, while AmbroseValley contains 617 events across one match. Lockdown contains 0 events in the current generated fixture.

Actionable item: Do not draw balance conclusions across all three maps from this subset. Before making map-wide design calls, require at least one comparable telemetry slice per map and expose no-data states clearly in the tool.

Why level designers should care: Uneven sampling can create false confidence. A polished tool should make missing coverage visible, otherwise reviewers may assume a quiet map has low engagement when it simply has no loaded telemetry.
