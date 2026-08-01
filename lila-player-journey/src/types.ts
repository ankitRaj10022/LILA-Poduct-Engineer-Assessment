export type MapId = 'AmbroseValley' | 'GrandRift' | 'Lockdown';

export type EventType =
  | 'Kill'
  | 'BotKill'
  | 'Killed'
  | 'BotKilled'
  | 'KilledByStorm'
  | 'Loot'
  | 'Position'
  | 'BotPosition';

export type FilterKey = 'kills' | 'deaths' | 'loot' | 'positions' | 'bots';
export type HeatmapMode = 'traffic' | 'kills' | 'deaths';

export interface TelemetryEvent {
  user_id: string;
  match_id: string;
  map_id: MapId;
  x: number;
  y: number;
  z: number;
  ts: string;
  event: EventType;
  is_bot: boolean;
  pixel_x: number;
  pixel_y: number;
}
