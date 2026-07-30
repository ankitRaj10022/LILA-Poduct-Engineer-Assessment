-- Bulk export: all Parquet telemetry → lila-player-journey/public/data.json
-- Requires DuckDB. Run from repo root:
--   duckdb -c ".read convert.sql"
--
-- Decodes events, detects bots (LENGTH(user_id) < 10), and projects world
-- coordinates to 1024×1024 minimap pixels per map calibration table.

COPY (
  SELECT 
    user_id,
    match_id,
    map_id,
    x, y, z, ts,
    CAST(event AS VARCHAR) AS event,
    LENGTH(user_id) < 10 AS is_bot,
    CASE 
      WHEN map_id = 'AmbroseValley' THEN ((x - (-370)) / 900) * 1024
      WHEN map_id = 'GrandRift' THEN ((x - (-290)) / 581) * 1024
      WHEN map_id = 'Lockdown' THEN ((x - (-500)) / 1000) * 1024
      ELSE 0
    END AS pixel_x,
    CASE 
      WHEN map_id = 'AmbroseValley' THEN (1 - ((z - (-473)) / 900)) * 1024
      WHEN map_id = 'GrandRift' THEN (1 - ((z - (-290)) / 581)) * 1024
      WHEN map_id = 'Lockdown' THEN (1 - ((z - (-500)) / 1000)) * 1024
      ELSE 0
    END AS pixel_y,
    strptime('1970-01-01', '%Y-%m-%d') + INTERVAL (ts) MILLISECOND AS timestamp_str
  FROM read_parquet('player_data/player_data/*/*.nakama-0')
) TO 'lila-player-journey/public/data.json' (FORMAT JSON, ARRAY true);
