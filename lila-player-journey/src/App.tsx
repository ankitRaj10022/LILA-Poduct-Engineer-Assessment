import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CircleMarker, ImageOverlay, MapContainer, Popup } from 'react-leaflet';
import L, { type LatLngBoundsExpression } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Activity,
  Box,
  CalendarDays,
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

const PLAYBACK_SPEEDS = [0.5, 1, 2, 5, 10] as const;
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

function App() {
  const [data, setData] = useState<TelemetryEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedMap, setSelectedMap] = useState<MapId>('AmbroseValley');
  const [selectedDate, setSelectedDate] = useState('all');
  const [selectedMatch, setSelectedMatch] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<(typeof PLAYBACK_SPEEDS)[number]>(2);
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
    const basePlaybackRate = timeExtents.duration / 30000;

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

  const elapsedData = useMemo(() => {
    return matchData.filter((event) => eventTimestamp(event) <= currentTime);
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

  const liveCounters = useMemo(() => {
    const latestByUser = new Map<string, TelemetryEvent>();
    for (const event of elapsedData) latestByUser.set(event.user_id, event);

    let activeHumans = 0;
    let activeBots = 0;
    for (const event of latestByUser.values()) {
      if (isDeathEvent(event)) continue;
      if (event.is_bot) activeBots += 1;
      else activeHumans += 1;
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
              LILA <span className="text-cyan-300">BLACK OPS</span>
            </h1>
          </div>
          <p className="ml-12 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/42">
            Player Journey Visualizer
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
            <PanelTitle icon={<Layers size={14} />} label="Layers" />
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
                label="Loot"
                icon={<Box size={14} className="text-amber-300" />}
                active={filters.loot}
                onClick={() => toggleFilter('loot')}
              />
              <FilterToggle
                label="10s trails"
                icon={<Activity size={14} className="text-sky-300" />}
                active={filters.positions}
                onClick={() => toggleFilter('positions')}
              />
              <FilterToggle
                label="Bots"
                icon={<Users size={14} className="text-white/70" />}
                active={filters.bots}
                onClick={() => toggleFilter('bots')}
              />
            </div>
          </div>

          <div className="space-y-3">
            <PanelTitle icon={<Flame size={14} />} label="Heatmap" />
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
            const color = EVENT_COLORS[event.event];
            const position = isPositionEvent(event);
            const opacity = position ? Math.max(0.12, 1 - age / 10000) : 0.95;
            const radius = position ? (event.is_bot ? 2 : 2.5) : isLootEvent(event) ? 5 : 6;

            return (
              <CircleMarker
                key={`${event.match_id}-${event.user_id}-${event.ts}-${index}`}
                center={point}
                radius={radius}
                pathOptions={{
                  color,
                  dashArray: event.is_bot && position ? '4 5' : undefined,
                  fillColor: color,
                  fillOpacity: position ? opacity * 0.65 : 0.9,
                  opacity,
                  weight: position ? 1 : event.event === 'KilledByStorm' ? 3 : 2,
                }}
              >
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
                      <Row label="User" value={`${event.user_id.slice(0, 12)}...`} />
                      <Row label="Clock" value={formatDuration(eventTimestamp(event) - timeExtents.min)} />
                      <Row label="World" value={`${Math.round(event.x)}, ${Math.round(event.z)}`} />
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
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
                onClick={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  const percent = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
                  setCurrentTime(timeExtents.min + percent * timeExtents.duration);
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
