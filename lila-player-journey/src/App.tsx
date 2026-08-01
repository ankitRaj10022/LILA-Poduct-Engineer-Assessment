import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CircleMarker, ImageOverlay, MapContainer, Popup, Polyline, Marker, Tooltip } from 'react-leaflet';
import L, { type LatLngBoundsExpression } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Activity,
  Bot,
  Box,
  CalendarDays,
  CloudLightning,
  Crosshair,
  Flame,
  Gauge,
  Hash,
  Layers,
  Map as MapIcon,
  Pause,
  Play,
  Radar,
  Skull,
  User,
  Users,
  Zap,
} from 'lucide-react';

type MapId = 'AmbroseValley' | 'GrandRift' | 'Lockdown';
type EventType =
  | 'Kill'
  | 'BotKill'
  | 'Killed'
  | 'BotKilled'
  | 'KilledByStorm'
  | 'Loot'
  | 'Position'
  | 'BotPosition';
type FilterKey = 'kills' | 'deaths' | 'loot' | 'positions' | 'bots';
type HeatmapMode = 'traffic' | 'kills' | 'deaths';

type TelemetryEvent = {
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
};

type MapConfig = {
  label: string;
  image: string;
  bounds: LatLngBoundsExpression;
};

const MAP_CONFIGS: Record<MapId, MapConfig> = {
  AmbroseValley: {
    label: 'Ambrose Valley',
    image: '/minimaps/AmbroseValley_Minimap.png',
    bounds: [
      [1024, 0],
      [0, 1024],
    ],
  },
  GrandRift: {
    label: 'Grand Rift',
    image: '/minimaps/GrandRift_Minimap.png',
    bounds: [
      [1024, 0],
      [0, 1024],
    ],
  },
  Lockdown: {
    label: 'Lockdown',
    image: '/minimaps/Lockdown_Minimap.jpg',
    bounds: [
      [1024, 0],
      [0, 1024],
    ],
  },
};

const EVENT_COLORS: Record<EventType, string> = {
  Kill: '#10b981',
  BotKill: '#34d399',
  Killed: '#ef4444',
  BotKilled: '#f87171',
  KilledByStorm: '#a855f7',
  Loot: '#f59e0b',
  Position: '#38bdf8',
  BotPosition: '#fbbf24',
};

const PLAYBACK_SPEEDS = [1, 5, 10, 30, 60] as const;
const MAP_IDS = Object.keys(MAP_CONFIGS) as MapId[];

const normalizeEvent = (event: string): EventType => {
  if (event in EVENT_COLORS) return event as EventType;
  return 'Position';
};

const eventTimestamp = (event: TelemetryEvent) => Number.parseFloat(event.ts);

const eventDate = (event: TelemetryEvent) => {
  const timestamp = eventTimestamp(event);
  if (Number.isNaN(timestamp)) return 'Unknown';
  return new Date(timestamp).toISOString().slice(0, 10);
};

const isKillEvent = (event: TelemetryEvent) =>
  event.event === 'Kill' || event.event === 'BotKill';

const isDeathEvent = (event: TelemetryEvent) =>
  event.event === 'Killed' ||
  event.event === 'BotKilled' ||
  event.event === 'KilledByStorm';

const isPositionEvent = (event: TelemetryEvent) => event.event.includes('Position');

const isLootEvent = (event: TelemetryEvent) => event.event === 'Loot';

const TACTICAL_COLORS = {
  player: '#06b6d4',
  bot: '#f59e0b',
  kill: '#10b981',
  death: '#ef4444',
  storm: '#d946ef',
  loot: '#eab308',
};

const getPlayerColor = (_userId: string, isBot: boolean) => {
  return isBot ? TACTICAL_COLORS.bot : TACTICAL_COLORS.player;
};

const createIcon = (IconComponent: React.ElementType, color: string, size: number, customClass = '') => {
  const html = renderToStaticMarkup(
    <div className={`${customClass} flex items-center justify-center`} style={{
      width: `${size}px`,
      height: `${size}px`,
      backgroundColor: 'rgba(9, 9, 11, 0.85)',
      border: `1.5px solid ${color}`,
      borderRadius: '6px',
      color: color,
      boxShadow: `0 0 10px ${color}40`,
      transform: 'rotate(45deg)',
    }}>
      <div style={{ transform: 'rotate(-45deg)', display: 'flex' }}>
        <IconComponent size={size * 0.55} strokeWidth={2.5} />
      </div>
    </div>
  );
  return L.divIcon({
    html,
    className: 'bg-transparent border-none',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
};

let ICONS: Record<string, L.DivIcon> | null = null;

const getIcon = (type: string, isBot: boolean): L.DivIcon => {
  if (!ICONS) {
    ICONS = {
      player: createIcon(User, TACTICAL_COLORS.player, 22),
      bot: createIcon(Bot, TACTICAL_COLORS.bot, 22),
      kill: createIcon(Crosshair, TACTICAL_COLORS.kill, 26),
      death: createIcon(Skull, TACTICAL_COLORS.death, 26),
      storm: createIcon(CloudLightning, TACTICAL_COLORS.storm, 28, 'storm-beacon'),
      loot: createIcon(Box, TACTICAL_COLORS.loot, 20),
    };
  }
  if (type === 'Kill' || type === 'BotKill') return ICONS.kill;
  if (type === 'Killed' || type === 'BotKilled') return ICONS.death;
  if (type === 'KilledByStorm') return ICONS.storm;
  if (type === 'Loot') return ICONS.loot;
  return isBot ? ICONS.bot : ICONS.player;
};

const formatClock = (timestamp: number) => {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '00:00:00';
  return new Date(timestamp).toISOString().slice(11, 19);
};

const formatDuration = (milliseconds: number) => {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return '00:00';
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
};

/**
 * Catmull-Rom Spline Interpolation
 * Level Design Rationale: Raw coordinate telemetry consists of discrete, periodic snapshots that appear as rigid,
 * jagged straight lines when connected linearly. By applying Catmull-Rom cubic spline interpolation, we generate
 * smooth, continuously curving trajectories that accurately mirror authentic human character navigation, turning
 * radiuses, and traversal behavior across complex level geometry.
 *
 * @param points - Array of coordinate pairs [lat, lng] in Leaflet CRS.Simple minimap projection.
 * @param segments - Interpolation sub-step density per waypoint segment (default: 8 for optimal performance/fidelity balance).
 */
function catmullRomSpline(points: [number, number][], segments = 8): [number, number][] {
  if (points.length < 2) return points;
  if (points.length === 2) return points; // Simple linear connection is sufficient for brief two-point vectors

  const result: [number, number][] = [];
  // Duplicate boundary endpoints to establish consistent tangents at trajectory start and termination
  const p = [points[0], ...points, points[points.length - 1]];

  for (let i = 1; i < p.length - 2; i++) {
    const p0 = p[i - 1], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2];
    for (let t = 0; t < segments; t++) {
      const t1 = t / segments, t2 = t1 * t1, t3 = t2 * t1;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t1 + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t1 + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      result.push([x, y]);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

function App() {
  const [data, setData] = useState<TelemetryEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedMap, setSelectedMap] = useState<MapId>('AmbroseValley');
  const [selectedDate, setSelectedDate] = useState('all');
  const [selectedMatch, setSelectedMatch] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<(typeof PLAYBACK_SPEEDS)[number]>(10);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('traffic');
  const [heatRadius, setHeatRadius] = useState(28);
  const [filters, setFilters] = useState<Record<FilterKey, boolean>>({
    kills: true,
    deaths: true,
    loot: true,
    positions: true,
    bots: true,
  });

  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch('/data.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<unknown[]>;
      })
      .then((json) => {
        if (cancelled) return;
        const normalized = json
          .map((row) => row as Partial<TelemetryEvent>)
          .filter((row): row is TelemetryEvent => {
            return Boolean(
              row.user_id &&
                row.match_id &&
                row.map_id &&
                row.ts &&
                Number.isFinite(Number(row.pixel_x)) &&
                Number.isFinite(Number(row.pixel_y)),
            );
          })
          .map((row) => ({
            ...row,
            event: normalizeEvent(row.event),
            pixel_x: Math.max(0, Math.min(1024, Number(row.pixel_x))),
            pixel_y: Math.max(0, Math.min(1024, Number(row.pixel_y))),
            is_bot: Boolean(row.is_bot),
          }));

        setData(normalized);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : 'Unknown load error');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const availableDates = useMemo(() => {
    return Array.from(new Set(data.map(eventDate))).sort();
  }, [data]);

  const mapEventCounts = useMemo(() => {
    return data.reduce<Record<MapId, number>>(
      (counts, event) => {
        counts[event.map_id] += 1;
        return counts;
      },
      { AmbroseValley: 0, GrandRift: 0, Lockdown: 0 },
    );
  }, [data]);

  const scopedData = useMemo(() => {
    return data.filter((event) => {
      if (event.map_id !== selectedMap) return false;
      if (selectedDate !== 'all' && eventDate(event) !== selectedDate) return false;
      return true;
    });
  }, [data, selectedDate, selectedMap]);

  const matchesForScope = useMemo(() => {
    return Array.from(new Set(scopedData.map((event) => event.match_id))).sort();
  }, [scopedData]);

  useEffect(() => {
    if (matchesForScope.length === 0) {
      setSelectedMatch('');
      setIsPlaying(false);
      return;
    }

    if (!matchesForScope.includes(selectedMatch)) {
      setSelectedMatch(matchesForScope[0]);
    }
  }, [matchesForScope, selectedMatch]);

  const matchData = useMemo(() => {
    return scopedData
      .filter((event) => event.match_id === selectedMatch)
      .toSorted((a, b) => eventTimestamp(a) - eventTimestamp(b));
  }, [scopedData, selectedMatch]);

  const timeExtents = useMemo(() => {
    if (matchData.length === 0) return { min: 0, max: 100, duration: 100 };
    const min = eventTimestamp(matchData[0]);
    const max = eventTimestamp(matchData[matchData.length - 1]);
    return { min, max, duration: Math.max(1, max - min) };
  }, [matchData]);

  useEffect(() => {
    setCurrentTime(timeExtents.min);
    setIsPlaying(false);
  }, [selectedMatch, selectedDate, selectedMap, timeExtents.min]);

  useEffect(() => {
    if (!isPlaying) return undefined;

    let lastFrameTime = performance.now();
    const basePlaybackRate = 1; // 1x = actual real-time

    const update = (frameTime: number) => {
      const delta = frameTime - lastFrameTime;
      lastFrameTime = frameTime;

      setCurrentTime((previous) => {
        const next = previous + delta * basePlaybackRate * playbackSpeed;
        if (next >= timeExtents.max) {
          setIsPlaying(false);
          return timeExtents.max;
        }
        return next;
      });

      animationFrameRef.current = requestAnimationFrame(update);
    };

    animationFrameRef.current = requestAnimationFrame(update);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying, playbackSpeed, timeExtents]);

  /**
   * Reference-Preserving Playback Optimization:
   * During high-resolution playback (60fps requestAnimationFrame), currentTime ticks forward by milliseconds per frame.
   * Executing `.filter()` natively generates a brand new array reference on every frame, forcing computationally expensive
   * re-evaluations of Catmull-Rom splines, SVG DOM layers, and engagement heatmaps even when no new events transpired.
   * By identifying the cutoff index in the chronologically sorted matchData and preserving exact reference equality
   * whenever event count remains identical, downstream memoized hooks drop to 0ms CPU load during idle visual frames.
   */
  const lastElapsedRef = useRef<{ matchData: TelemetryEvent[]; count: number; result: TelemetryEvent[] }>({
    matchData: [],
    count: 0,
    result: [],
  });

  const elapsedData = useMemo(() => {
    let count = 0;
    for (let i = 0; i < matchData.length; i++) {
      if (eventTimestamp(matchData[i]) <= currentTime) {
        count++;
      } else {
        break; // Stop immediately once events surpass currentTime as matchData is strictly chronologically ordered
      }
    }

    if (lastElapsedRef.current.matchData === matchData && lastElapsedRef.current.count === count) {
      return lastElapsedRef.current.result;
    }

    const result = matchData.slice(0, count);
    lastElapsedRef.current = { matchData, count, result };
    return result;
  }, [currentTime, matchData]);

  const visibleEvents = useMemo(() => {
    return elapsedData.filter((event) => {
      if (!filters.bots && event.is_bot) return false;
      if (isKillEvent(event) && !filters.kills) return false;
      if (isDeathEvent(event) && !filters.deaths) return false;
      if (isLootEvent(event) && !filters.loot) return false;
      if (isPositionEvent(event)) {
        if (!filters.positions) return false;
        return currentTime - eventTimestamp(event) <= 10000;
      }
      return true;
    });
  }, [currentTime, elapsedData, filters]);

  const heatmapEvents = useMemo(() => {
    return elapsedData.filter((event) => {
      if (!filters.bots && event.is_bot) return false;
      if (heatmapMode === 'traffic') return isPositionEvent(event);
      if (heatmapMode === 'kills') return isKillEvent(event);
      return isDeathEvent(event);
    });
  }, [elapsedData, filters.bots, heatmapMode]);

  /**
   * Spatial Trajectory Mapping & Curve Interpolation
   * Aggregates sequential location coordinates per combatant and routes them through Catmull-Rom smoothing.
   */
  const playerPaths = useMemo(() => {
    if (!filters.positions) return [];

    const paths = new Map<string, { points: [number, number][], isBot: boolean, color: string }>();
    
    for (const event of elapsedData) {
      if (!isPositionEvent(event)) continue;
      if (!filters.bots && event.is_bot) continue;

      const point = toLeafletPoint(event);
      let userPath = paths.get(event.user_id);
      if (!userPath) {
        userPath = { 
          points: [], 
          isBot: event.is_bot, 
          color: getPlayerColor(event.user_id, event.is_bot) 
        };
        paths.set(event.user_id, userPath);
      }
      userPath.points.push(point);
    }
    
    return Array.from(paths.entries()).map(([id, path]) => [
      id,
      { ...path, points: catmullRomSpline(path.points, 8) }
    ] as const);
  }, [elapsedData, filters.bots, filters.positions]);

  /**
   * Spatio-Temporal Gunfight Proximity Heuristics
   * Level Design Use Case: Highlights active engagements and combat sightlines across map geometry.
   * Pairs kill and death events occurring within realistic engagement distance (< 90px grid units) and within a 4s time window.
   */
  const combatLinks = useMemo(() => {
    const recentCombat = elapsedData.filter(e => {
      if (!filters.kills && isKillEvent(e)) return false;
      if (!filters.deaths && isDeathEvent(e)) return false;
      const isCombat = isKillEvent(e) || (isDeathEvent(e) && e.event !== 'KilledByStorm');
      if (!isCombat) return false;
      
      const age = currentTime - eventTimestamp(e);
      return age >= 0 && age < 4000; 
    });

    const links = [];
    for (let i = 0; i < recentCombat.length; i++) {
      for (let j = i + 1; j < recentCombat.length; j++) {
        const e1 = recentCombat[i];
        const e2 = recentCombat[j];
        
        if (e1.user_id === e2.user_id) continue;

        const dx = e1.pixel_x - e2.pixel_x;
        const dy = e1.pixel_y - e2.pixel_y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // Connect combat events that happen within realistic gunfight range (e.g. 90px)
        if (dist < 90) {
          links.push({
            id: `fight-${e1.user_id}-${e2.user_id}-${e1.ts}-${e2.ts}`,
            p1: toLeafletPoint(e1),
            p2: toLeafletPoint(e2),
            age: Math.min(currentTime - eventTimestamp(e1), currentTime - eventTimestamp(e2)),
            e1,
            e2
          });
        }
      }
    }
    return links;
  }, [elapsedData, currentTime, filters.kills, filters.deaths]);

  const liveCounters = useMemo(() => {
    const allUsersInMatch = new Map<string, boolean>();
    for (const event of matchData) {
      allUsersInMatch.set(event.user_id, event.is_bot);
    }

    const deadUsers = new Set<string>();
    for (const event of elapsedData) {
      if (isDeathEvent(event)) {
        deadUsers.add(event.user_id);
      }
    }

    let activeHumans = 0;
    let activeBots = 0;
    
    for (const [userId, isBot] of allUsersInMatch.entries()) {
      if (!deadUsers.has(userId)) {
        if (isBot) activeBots += 1;
        else activeHumans += 1;
      }
    }

    return {
      activeHumans,
      activeBots,
      kills: elapsedData.filter(isKillEvent).length,
      deaths: elapsedData.filter(isDeathEvent).length,
      stormDeaths: elapsedData.filter((event) => event.event === 'KilledByStorm').length,
      loot: elapsedData.filter(isLootEvent).length,
    };
  }, [elapsedData]);

  const progressPercent = Math.min(
    100,
    Math.max(0, ((currentTime - timeExtents.min) / timeExtents.duration) * 100),
  );
  const hasNoData = !loading && !loadError && matchData.length === 0;

  const toggleFilter = (key: FilterKey) => {
    setFilters((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#050505] text-[#e5e5e5] selection:bg-cyan-500/30">
      <aside className="relative z-1000 flex w-80 shrink-0 flex-col border-r border-white/8 bg-[#09090b]/92 shadow-[4px_0_24px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="pointer-events-none absolute left-0 top-0 -z-10 h-32 w-full bg-cyan-500/8 blur-[50px]" />

        <div className="border-b border-white/8 p-6">
          <div className="mb-1 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500 text-black shadow-lg shadow-cyan-500/20">
              <Radar size={19} />
            </div>
            <h1 className="font-['Outfit'] text-xl font-bold tracking-tight text-white">
              LILA <span className="text-cyan-300">BLACK</span>
            </h1>
          </div>
          <p className="ml-12 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/42">
            Level Design &amp; Spatial Telemetry Studio
          </p>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto p-6">
          <PanelTitle icon={<MapIcon size={14} />} label="Map" />
          <div className="grid grid-cols-1 gap-2">
            {MAP_IDS.map((map) => {
              const eventCount = mapEventCounts[map];
              const selected = selectedMap === map;
              return (
                <button
                  key={map}
                  onClick={() => setSelectedMap(map)}
                  className={`flex items-center justify-between rounded-lg border p-3 text-left transition ${
                    selected
                      ? 'border-cyan-400/55 bg-cyan-400/10 text-cyan-100'
                      : 'border-white/7 bg-white/0.04 text-white/62 hover:bg-white/0.08 hover:text-white'
                  }`}
                >
                  <span className="text-sm font-medium">{MAP_CONFIGS[map].label}</span>
                  <span className="text-xs tabular-nums text-white/45">{eventCount}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-3">
            <PanelTitle icon={<CalendarDays size={14} />} label="Date" />
            <select
              className="w-full rounded-lg border border-white/10 bg-white/0.05 p-3 text-sm text-white outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            >
              <option value="all" className="bg-gray-950">
                All dates
              </option>
              {availableDates.map((date) => (
                <option key={date} value={date} className="bg-gray-950">
                  {date}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <PanelTitle icon={<Hash size={14} />} label="Match" />
            <select
              className="w-full rounded-lg border border-white/10 bg-white/0.05 p-3 text-sm text-white outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-45"
              value={selectedMatch}
              onChange={(event) => setSelectedMatch(event.target.value)}
              disabled={matchesForScope.length === 0}
            >
              {matchesForScope.length === 0 ? (
                <option value="" className="bg-gray-950">
                  No matches for selection
                </option>
              ) : (
                matchesForScope.map((match) => (
                  <option key={match} value={match} className="bg-gray-950">
                    {match}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-3">
            <PanelTitle icon={<Layers size={14} />} label="Spatial Layers" />
            <div className="space-y-2">
              <FilterToggle
                label="Kills"
                icon={<Crosshair size={14} className="text-emerald-300" />}
                active={filters.kills}
                onClick={() => toggleFilter('kills')}
              />
              <FilterToggle
                label="Deaths and storm"
                icon={<Skull size={14} className="text-red-300" />}
                active={filters.deaths}
                onClick={() => toggleFilter('deaths')}
              />
              <FilterToggle
                label="Loot drops"
                icon={<Box size={14} className="text-amber-300" />}
                active={filters.loot}
                onClick={() => toggleFilter('loot')}
              />
              <FilterToggle
                label="10s movement trails"
                icon={<Activity size={14} className="text-sky-300" />}
                active={filters.positions}
                onClick={() => toggleFilter('positions')}
              />
              <FilterToggle
                label="Bot entities"
                icon={<Users size={14} className="text-white/70" />}
                active={filters.bots}
                onClick={() => toggleFilter('bots')}
              />
            </div>
          </div>

          <div className="space-y-3">
            <PanelTitle icon={<Flame size={14} />} label="Engagement Heatmap" />
            <div className="grid grid-cols-3 gap-2">
              {(['traffic', 'kills', 'deaths'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setHeatmapMode(mode)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold capitalize transition ${
                    heatmapMode === mode
                      ? 'border-cyan-400/55 bg-cyan-400/10 text-cyan-100'
                      : 'border-white/7 bg-white/0.04 text-white/55 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-white/35">
                Radius {heatRadius}px
              </span>
              <input
                className="w-full accent-cyan-400"
                type="range"
                min="12"
                max="54"
                value={heatRadius}
                onChange={(event) => setHeatRadius(Number(event.target.value))}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-white/8 bg-black/20 p-5">
          <Metric label="Humans" value={liveCounters.activeHumans} />
          <Metric label="Bots" value={liveCounters.activeBots} />
          <Metric label="Kills" value={liveCounters.kills} />
          <Metric label="Deaths" value={liveCounters.deaths} />
        </div>
      </aside>

      <main className="relative flex-1 bg-[#09090b]">
        {loading ? <StatusOverlay title="Loading telemetry" detail="Parsing match events" /> : null}
        {loadError ? <StatusOverlay title="Data load failed" detail={loadError} /> : null}
        {hasNoData ? (
          <StatusOverlay
            title="No telemetry in this slice"
            detail="Choose another date, map, or match to continue analysis."
          />
        ) : null}

        <div className="pointer-events-none absolute left-6 top-6 z-1000 grid grid-cols-4 gap-3">
          <HudMetric label="Storm" value={liveCounters.stormDeaths} tone="text-purple-300" />
          <HudMetric label="Loot" value={liveCounters.loot} tone="text-amber-300" />
          <HudMetric label="Visible" value={visibleEvents.length} tone="text-cyan-200" />
          <HudMetric label="Heat pts" value={heatmapEvents.length} tone="text-orange-200" />
        </div>

        <div className="pointer-events-none absolute right-6 top-6 z-1000 flex flex-col items-end gap-2">
          {combatLinks.slice(0, 5).map(link => {
            const opacity = Math.max(0, 1 - link.age / 4000);
            if (opacity <= 0) return null;
            return (
              <div 
                key={`kf-${link.id}`} 
                className="flex items-center gap-2 rounded bg-[#09090b]/80 px-3 py-1.5 backdrop-blur-md border border-white/10 shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
                style={{ opacity, transform: `translateX(${(1 - opacity) * 10}px)` }}
              >
                <span className={`font-mono text-[11px] font-bold ${link.e1.is_bot ? 'text-amber-400' : 'text-cyan-400'}`}>
                  {link.e1.user_id}
                </span>
                <Crosshair size={13} className="text-red-500 mx-0.5" />
                <span className={`font-mono text-[11px] font-bold ${link.e2.is_bot ? 'text-amber-400' : 'text-cyan-400'}`}>
                  {link.e2.user_id}
                </span>
              </div>
            );
          })}
        </div>

        <MapContainer
          center={[512, 512]}
          zoom={0}
          crs={L.CRS.Simple}
          className="h-full w-full"
          minZoom={-1}
          maxZoom={4}
          zoomControl={false}
        >
          <ImageOverlay
            url={MAP_CONFIGS[selectedMap].image}
            bounds={MAP_CONFIGS[selectedMap].bounds}
            opacity={0.76}
          />

          {playerPaths.map(([userId, path]) => (
            <Polyline
              key={`path-${selectedMatch}-${userId}`}
              positions={path.points}
              pathOptions={{
                color: path.color,
                weight: path.isBot ? 1.5 : 2.5,
                opacity: 0.4,
                dashArray: path.isBot ? '4 6' : undefined,
              }}
              interactive={false}
            />
          ))}

          {combatLinks.map(link => (
            <Polyline
              key={link.id}
              positions={[link.p1, link.p2]}
              pathOptions={{
                color: '#ef4444',
                weight: 2,
                opacity: Math.max(0, 1 - link.age / 4000),
                dashArray: '4 8',
                className: 'tracer-line'
              }}
              interactive={false}
            />
          ))}

          {heatmapEvents.map((event, index) => {
            const point = toLeafletPoint(event);
            const color =
              heatmapMode === 'traffic'
                ? event.is_bot
                  ? '#f59e0b'
                  : '#22d3ee'
                : heatmapMode === 'kills'
                  ? '#22c55e'
                  : '#ef4444';
            return (
              <CircleMarker
                key={`heat-${event.match_id}-${event.user_id}-${event.ts}-${index}`}
                center={point}
                radius={heatRadius}
                interactive={false}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.035,
                  opacity: 0,
                  weight: 0,
                }}
              />
            );
          })}

          {visibleEvents.map((event, index) => {
            const age = currentTime - eventTimestamp(event);
            const point = toLeafletPoint(event);
            const position = isPositionEvent(event);
            const opacity = position ? Math.max(0.12, 1 - age / 10000) : 0.95;
            const icon = getIcon(event.event, event.is_bot);
            const color = icon === ICONS?.bot ? TACTICAL_COLORS.bot : 
                          icon === ICONS?.player ? TACTICAL_COLORS.player :
                          icon === ICONS?.kill ? TACTICAL_COLORS.kill :
                          icon === ICONS?.death ? TACTICAL_COLORS.death :
                          icon === ICONS?.storm ? TACTICAL_COLORS.storm : TACTICAL_COLORS.loot;
                          
            let hoverText = '';
            if (isLootEvent(event)) {
              hoverText = `${event.user_id} looted item`;
            } else if (isKillEvent(event) || isDeathEvent(event)) {
              if (event.event === 'KilledByStorm') {
                hoverText = `${event.user_id} died to Death Storm`;
              } else {
                const fight = combatLinks.find(link => link.e1.user_id === event.user_id || link.e2.user_id === event.user_id);
                if (fight) {
                  const other = fight.e1.user_id === event.user_id ? fight.e2.user_id : fight.e1.user_id;
                  hoverText = `Firefight: ${event.user_id} vs ${other}`;
                } else {
                  hoverText = `${event.user_id} ${isKillEvent(event) ? 'scored a kill' : 'was eliminated'}`;
                }
              }
            } else {
              hoverText = `${event.user_id} moving`;
            }

            return (
              <Marker
                key={`${event.match_id}-${event.user_id}-${event.ts}-${index}`}
                position={point}
                icon={icon}
                opacity={opacity}
              >
                <Tooltip direction="top" offset={[0, -10]} opacity={0.8}>
                  <span className="font-mono text-xs font-bold">{hoverText}</span>
                </Tooltip>
                <Popup>
                  <div className="min-w-44 p-1">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                      <strong className="font-['Outfit'] text-sm tracking-wide">{event.event}</strong>
                      {event.is_bot ? (
                        <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70">
                          BOT
                        </span>
                      ) : null}
                    </div>
                    <div className="space-y-1 text-xs text-white/62">
                      <Row label="Entity" value={event.user_id} />
                      <Row label="Clock" value={formatDuration(eventTimestamp(event) - timeExtents.min)} />
                      <Row label="Grid (X,Y)" value={`${Math.round(event.pixel_x)}, ${Math.round(event.pixel_y)}`} />
                      <Row label="World (X,Z)" value={`${Math.round(event.x)}, ${Math.round(event.z)}`} />
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        <div className="absolute bottom-6 left-1/2 z-1000 w-[min(760px,calc(100vw-380px))] -translate-x-1/2">
          <div className="flex items-center gap-5 rounded-xl border border-white/10 bg-[#0f0f13]/92 p-4 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
            <button
              onClick={() => setIsPlaying((previous) => !previous)}
              disabled={hasNoData || loading}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.18)] transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
            >
              {isPlaying ? <Pause fill="currentColor" size={20} /> : <Play fill="currentColor" size={20} className="ml-0.5" />}
            </button>

            <div className="min-w-0 flex-1">
              <div className="mb-2 flex justify-between px-1 font-mono text-xs text-white/48">
                <span>{formatClock(timeExtents.min)}</span>
                <span className="font-bold text-cyan-300">{formatDuration(currentTime - timeExtents.min)}</span>
                <span>{formatDuration(timeExtents.duration)}</span>
              </div>

              <div
                className="relative h-3 w-full cursor-pointer overflow-hidden rounded-full bg-white/10"
                onPointerDown={(event) => {
                  const target = event.currentTarget;
                  target.setPointerCapture(event.pointerId);
                  
                  const updateTime = (clientX: number) => {
                    const bounds = target.getBoundingClientRect();
                    const percent = Math.min(1, Math.max(0, (clientX - bounds.left) / bounds.width));
                    setCurrentTime(timeExtents.min + percent * timeExtents.duration);
                  };
                  
                  updateTime(event.clientX);
                  
                  const onMove = (e: PointerEvent) => updateTime(e.clientX);
                  const onUp = () => {
                    target.releasePointerCapture(event.pointerId);
                    target.removeEventListener('pointermove', onMove);
                    target.removeEventListener('pointerup', onUp);
                  };
                  
                  target.addEventListener('pointermove', onMove);
                  target.addEventListener('pointerup', onUp);
                }}
              >
                <div
                  className="absolute left-0 top-0 h-full bg-linear-to-r from-cyan-400 via-emerald-400 to-amber-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Gauge size={15} className="text-white/45" />
              {PLAYBACK_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  onClick={() => setPlaybackSpeed(speed)}
                  className={`h-8 rounded-md px-2 text-xs font-semibold transition ${
                    playbackSpeed === speed
                      ? 'bg-cyan-400 text-black'
                      : 'bg-white/0.06 text-white/55 hover:text-white'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function toLeafletPoint(event: TelemetryEvent): [number, number] {
  return [1024 - event.pixel_y, event.pixel_x];
}

function PanelTitle({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-white/42">
      {icon}
      {label}
    </h2>
  );
}

function FilterToggle({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-lg border p-2.5 transition ${
        active
          ? 'border-white/10 bg-white/0.05 text-white'
          : 'border-transparent bg-transparent text-white/40 hover:bg-white/0.05'
      }`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className={`rounded-md p-1.5 ${active ? 'bg-black/50' : 'bg-transparent'}`}>{icon}</span>
        <span className="truncate text-sm">{label}</span>
      </span>
      <span className={`h-4 w-8 rounded-full p-0.5 transition-colors ${active ? 'bg-cyan-400' : 'bg-white/10'}`}>
        <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${active ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/7 bg-white/0.04 p-3">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-white/35">{label}</p>
      <p className="font-['Outfit'] text-2xl font-semibold tabular-nums text-white">{value}</p>
    </div>
  );
}

function HudMetric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-md">
      <p className="text-[10px] font-bold uppercase tracking-widest text-white/36">{label}</p>
      <p className={`font-['Outfit'] text-xl font-semibold tabular-nums ${tone}`}>{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex justify-between gap-4">
      <span className="text-white/38">{label}</span>
      <span className="font-mono text-white/80">{value}</span>
    </p>
  );
}

function StatusOverlay({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="absolute inset-0 z-1200 flex flex-col items-center justify-center bg-[#050505]/82 text-center backdrop-blur-md">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-cyan-400/30 bg-cyan-400/10 text-cyan-200">
        <Zap size={24} />
      </div>
      <h2 className="font-['Outfit'] text-xl font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-white/55">{detail}</p>
    </div>
  );
}

export default App;
