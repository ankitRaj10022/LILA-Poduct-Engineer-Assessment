"""
Convert a small Parquet subset into browser-ready JSON for the visualizer.

Reads the first N files from player_data/player_data/February_10/, decodes
byte-encoded event fields, detects bots, projects world coordinates onto
1024×1024 minimap pixels, and writes lila-player-journey/public/data.json.

Usage:
    pip install -r requirements.txt
    python process_subset.py
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import pandas as pd
import pyarrow.parquet as pq

# Map-specific world → UV calibration (see README.md § Coordinate System)
MAP_CONFIGS: dict[str, dict[str, float]] = {
    "AmbroseValley": {"scale": 900, "origin_x": -370, "origin_z": -473},
    "GrandRift": {"scale": 581, "origin_x": -290, "origin_z": -290},
    "Lockdown": {"scale": 1000, "origin_x": -500, "origin_z": -500},
}

MINIMAP_SIZE = 1024
SOURCE_FOLDER = Path("player_data/player_data/February_10")
OUTPUT_PATH = Path("lila-player-journey/public/data.json")
FILE_LIMIT = 10


def decode_event(value: object) -> str:
    if isinstance(value, bytes):
        return value.decode("utf-8")
    return str(value)


def is_bot(user_id: object) -> bool:
    return len(str(user_id)) < 10


def world_to_pixels(x: float, z: float, map_id: str) -> tuple[float, float]:
    config = MAP_CONFIGS.get(map_id)
    if config is None:
        return 0.0, 0.0

    u = (x - config["origin_x"]) / config["scale"]
    v = (z - config["origin_z"]) / config["scale"]
    pixel_x = u * MINIMAP_SIZE
    pixel_y = (1 - v) * MINIMAP_SIZE
    return pixel_x, pixel_y


def clamp_pixel(value: float) -> float:
    return max(0.0, min(MINIMAP_SIZE, value))


def process_file(filepath: Path) -> pd.DataFrame | None:
    try:
        df = pq.read_table(filepath).to_pandas()
        df["event"] = df["event"].apply(decode_event)
        df["is_bot"] = df["user_id"].apply(is_bot)
        return df
    except Exception as exc:
        print(f"Error processing {filepath}: {exc}")
        return None


def process_subset() -> None:
    if not SOURCE_FOLDER.is_dir():
        print(f"Source folder not found: {SOURCE_FOLDER}")
        return

    files = sorted(SOURCE_FOLDER.iterdir())[:FILE_LIMIT]
    frames: list[pd.DataFrame] = []

    for filepath in files:
        if filepath.is_file():
            df = process_file(filepath)
            if df is not None:
                frames.append(df)

    if not frames:
        print("No data processed.")
        return

    combined = pd.concat(frames, ignore_index=True)
    pixels = combined.apply(
        lambda row: world_to_pixels(row["x"], row["z"], row["map_id"]),
        axis=1,
        result_type="expand",
    )
    combined["pixel_x"] = pixels[0].apply(clamp_pixel)
    combined["pixel_y"] = pixels[1].apply(clamp_pixel)
    combined["ts"] = combined["ts"].astype(str)

    records = combined.to_dict(orient="records")
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    with OUTPUT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(records, handle)

    print(f"Exported {len(records)} events to {OUTPUT_PATH}")


if __name__ == "__main__":
    process_subset()
