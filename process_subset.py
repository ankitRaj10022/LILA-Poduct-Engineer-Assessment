import pyarrow.parquet as pq
import pandas as pd
import os
import json

def process_file(filepath):
    try:
        table = pq.read_table(filepath)
        df = table.to_pandas()
        
        # Decode event column
        df['event'] = df['event'].apply(lambda x: x.decode('utf-8') if isinstance(x, bytes) else x)
        
        # Add is_bot column (UUID is human, numeric is bot)
        df['is_bot'] = df['user_id'].apply(lambda x: len(str(x)) < 10)
        
        return df
    except Exception as e:
        print(f"Error processing {filepath}: {e}")
        return None

def process_subset():
    folder = "player_data/player_data/February_10"
    files = os.listdir(folder)[:10] # Process just 10 files for test UI
    
    frames = []
    for f in files:
        df = process_file(os.path.join(folder, f))
        if df is not None:
            frames.append(df)
            
    if not frames:
        print("No data processed")
        return
        
    combined_df = pd.concat(frames, ignore_index=True)
    
    # Calculate pixel_x and pixel_y
    map_configs = {
        'AmbroseValley': {'scale': 900, 'origin_x': -370, 'origin_z': -473},
        'GrandRift': {'scale': 581, 'origin_x': -290, 'origin_z': -290},
        'Lockdown': {'scale': 1000, 'origin_x': -500, 'origin_z': -500}
    }
    
    def calc_pixels(row):
        map_id = row['map_id']
        if map_id not in map_configs:
            return pd.Series({'pixel_x': 0, 'pixel_y': 0})
        
        config = map_configs[map_id]
        # u = (x - origin_x) / scale
        u = (row['x'] - config['origin_x']) / config['scale']
        # v = (z - origin_z) / scale
        v = (row['z'] - config['origin_z']) / config['scale']
        
        pixel_x = u * 1024
        pixel_y = (1 - v) * 1024
        
        return pd.Series({'pixel_x': pixel_x, 'pixel_y': pixel_y})
        
    combined_df[['pixel_x', 'pixel_y']] = combined_df.apply(calc_pixels, axis=1)
    
    # Convert timestamps to string to avoid JSON issues
    combined_df['ts'] = combined_df['ts'].astype(str)
    
    # Keep it small for the test UI
    records = combined_df.to_dict(orient='records')
    
    output_path = "lila-player-journey/public/data.json"
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    with open(output_path, 'w') as f:
        json.dump(records, f)
        
    print(f"Exported {len(records)} events to {output_path}")

if __name__ == "__main__":
    process_subset()
