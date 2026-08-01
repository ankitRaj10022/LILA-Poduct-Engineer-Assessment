import React, { useMemo } from 'react';
import { X, BarChart3, ShieldAlert, Crosshair, CloudLightning, Box, Users, Compass, Award, TrendingUp } from 'lucide-react';
import type { TelemetryEvent } from '../types';

interface AnalyticsDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  matchData: TelemetryEvent[];
  selectedMap: string;
  selectedMatch: string;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  isOpen,
  onClose,
  matchData,
  selectedMap,
  selectedMatch,
}) => {
  if (!isOpen) return null;

  const analytics = useMemo(() => {
    const kills = matchData.filter((e) => e.event === 'Kill' || e.event === 'BotKill');
    const deaths = matchData.filter((e) => e.event === 'Killed' || e.event === 'BotKilled');
    const storms = matchData.filter((e) => e.event === 'KilledByStorm');
    const loots = matchData.filter((e) => e.event === 'Loot');

    const totalEliminations = deaths.length + storms.length || 1;
    const stormLethalityPct = Math.round((storms.length / totalEliminations) * 100);
    const pvpLethalityPct = 100 - stormLethalityPct;

    // Quadrant Analysis (1024x1024 grid)
    let nw = 0,
      ne = 0,
      sw = 0,
      se = 0;
    kills.forEach((k) => {
      const isEast = k.pixel_x > 512;
      const isSouth = k.pixel_y > 512;
      if (!isEast && !isSouth) nw++;
      else if (isEast && !isSouth) ne++;
      else if (!isEast && isSouth) sw++;
      else se++;
    });
    const maxQuad = Math.max(nw, ne, sw, se, 1);

    // Entity ratios
    const humanKills = kills.filter((k) => !k.is_bot).length;
    const botKills = kills.filter((k) => k.is_bot).length;
    const uniqueHumans = new Set(matchData.filter((e) => !e.is_bot).map((e) => e.user_id)).size;
    const uniqueBots = new Set(matchData.filter((e) => e.is_bot).map((e) => e.user_id)).size;

    // Automated geometry suggestions
    const suggestions = [];
    if (stormLethalityPct > 25) {
      suggestions.push({
        title: 'High Environmental Storm Attrition',
        desc: `Storm eliminates ${stormLethalityPct}% of participants. Consider adjusting perimeter shrink timer or adding vehicle traversal routes along level boundaries.`,
        severity: 'text-purple-400 border-purple-500/30 bg-purple-950/20',
      });
    } else {
      suggestions.push({
        title: 'Balanced Perimeter Pacing',
        desc: `Storm attrition sits at a manageable ${stormLethalityPct}%. Players effectively transition between safe zone collapses without structural blockage.`,
        severity: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20',
      });
    }

    if (nw > ne && nw > sw && nw > se) {
      suggestions.push({
        title: 'Chokepoint Overload in North-West Sector',
        desc: `North-West geometry accumulates ${Math.round((nw / (kills.length || 1)) * 100)}% of total firefights. Re-evaluate sightline density and natural cover distribution around NW supply depots.`,
        severity: 'text-amber-400 border-amber-500/30 bg-amber-950/20',
      });
    } else {
      suggestions.push({
        title: 'Distributed Firefight Dispersion',
        desc: 'Combat engagements are cleanly distributed across multiple quadrants, confirming balanced cover geometry and fair sightline angles.',
        severity: 'text-cyan-400 border-cyan-500/30 bg-cyan-950/20',
      });
    }

    suggestions.push({
      title: 'Loot Density & Traversal Engagement',
      desc: `Logged ${loots.length} critical items looted across ${uniqueHumans + uniqueBots} active entities. High item interaction confirms healthy exploratory player pathing.`,
      severity: 'text-blue-400 border-blue-500/30 bg-blue-950/20',
    });

    return {
      totalKills: kills.length,
      stormDeaths: storms.length,
      lootCount: loots.length,
      stormLethalityPct,
      pvpLethalityPct,
      quads: { nw, ne, sw, se, maxQuad },
      humanKills,
      botKills,
      uniqueHumans,
      uniqueBots,
      suggestions,
    };
  }, [matchData]);

  return (
    <div className="fixed inset-0 z-5000 flex items-center justify-center bg-black/85 p-6 backdrop-blur-lg animate-fadeIn overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-2xl border border-white/12 bg-[#0a0a0d] p-8 shadow-[0_0_80px_rgba(0,0,0,1)] text-gray-200">
        <button
          onClick={onClose}
          className="absolute right-6 top-6 rounded-lg p-2 text-gray-400 transition hover:bg-white/10 hover:text-white"
        >
          <X size={22} />
        </button>

        {/* Header */}
        <div className="mb-7 flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-5 pr-10">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-widest font-bold">
              <Award size={16} />
              <span>Level Design & Spatial Telemetry Studio</span>
            </div>
            <h2 className="mt-1 font-['Outfit'] text-2xl font-extrabold text-white tracking-wide flex items-center gap-2.5">
              <BarChart3 className="text-cyan-400" size={28} />
              Executive Analytics Dashboard
            </h2>
          </div>
          <div className="mt-2 sm:mt-0 flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-3.5 py-1.5 font-mono text-xs text-white/80">
            <span className="text-cyan-400 font-bold">{selectedMap}</span>
            <span className="text-white/30">/</span>
            <span className="text-emerald-300 font-semibold">{selectedMatch}</span>
          </div>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="rounded-xl border border-white/8 bg-[#111116] p-4 relative overflow-hidden shadow-md">
            <div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-emerald-500/10 blur-xl pointer-events-none" />
            <div className="flex items-center justify-between text-white/50 text-xs mb-2">
              <span className="font-mono uppercase tracking-wider font-semibold">Total PvP Kills</span>
              <Crosshair className="text-emerald-400" size={18} />
            </div>
            <span className="font-mono text-3xl font-black text-white">{analytics.totalKills}</span>
            <span className="block mt-1 text-[11px] text-emerald-400/80 font-mono">
              {analytics.humanKills} Player / {analytics.botKills} Bot Kills
            </span>
          </div>

          <div className="rounded-xl border border-white/8 bg-[#111116] p-4 relative overflow-hidden shadow-md">
            <div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-purple-500/10 blur-xl pointer-events-none" />
            <div className="flex items-center justify-between text-white/50 text-xs mb-2">
              <span className="font-mono uppercase tracking-wider font-semibold">Storm Attrition</span>
              <CloudLightning className="text-purple-400" size={18} />
            </div>
            <span className="font-mono text-3xl font-black text-white">{analytics.stormDeaths}</span>
            <span className="block mt-1 text-[11px] text-purple-300/80 font-mono">
              {analytics.stormLethalityPct}% of total eliminations
            </span>
          </div>

          <div className="rounded-xl border border-white/8 bg-[#111116] p-4 relative overflow-hidden shadow-md">
            <div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />
            <div className="flex items-center justify-between text-white/50 text-xs mb-2">
              <span className="font-mono uppercase tracking-wider font-semibold">Loot Activity</span>
              <Box className="text-amber-400" size={18} />
            </div>
            <span className="font-mono text-3xl font-black text-white">{analytics.lootCount}</span>
            <span className="block mt-1 text-[11px] text-amber-400/80 font-mono">
              Controlled tactical drop items
            </span>
          </div>

          <div className="rounded-xl border border-white/8 bg-[#111116] p-4 relative overflow-hidden shadow-md">
            <div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-cyan-500/10 blur-xl pointer-events-none" />
            <div className="flex items-center justify-between text-white/50 text-xs mb-2">
              <span className="font-mono uppercase tracking-wider font-semibold">Entities Analyzed</span>
              <Users className="text-cyan-400" size={18} />
            </div>
            <span className="font-mono text-3xl font-black text-white">
              {analytics.uniqueHumans + analytics.uniqueBots}
            </span>
            <span className="block mt-1 text-[11px] text-cyan-300/80 font-mono">
              {analytics.uniqueHumans} Humans / {analytics.uniqueBots} Bots
            </span>
          </div>
        </div>

        {/* Middle Section: Quad Analysis + Lethality Ratio */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Spatial Chokepoints (Quadrant Matrix) */}
          <div className="rounded-xl border border-white/8 bg-[#111116] p-5">
            <h3 className="font-['Outfit'] text-md font-bold text-white flex items-center gap-2 mb-4">
              <Compass className="text-cyan-400" size={18} />
              Spatial Chokepoint & Firefight Density Matrix
            </h3>
            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="rounded-lg border border-white/6 bg-black/40 p-3.5 relative">
                <span className="text-white/50 block text-[11px] mb-1">NORTH-WEST SECTOR</span>
                <span className="text-xl font-bold text-cyan-300">{analytics.quads.nw} Kills</span>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-cyan-400 h-full rounded-full transition-all duration-500" style={{ width: `${(analytics.quads.nw / analytics.quads.maxQuad) * 100}%` }} />
                </div>
              </div>

              <div className="rounded-lg border border-white/6 bg-black/40 p-3.5 relative">
                <span className="text-white/50 block text-[11px] mb-1">NORTH-EAST SECTOR</span>
                <span className="text-xl font-bold text-emerald-300">{analytics.quads.ne} Kills</span>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-emerald-400 h-full rounded-full transition-all duration-500" style={{ width: `${(analytics.quads.ne / analytics.quads.maxQuad) * 100}%` }} />
                </div>
              </div>

              <div className="rounded-lg border border-white/6 bg-black/40 p-3.5 relative">
                <span className="text-white/50 block text-[11px] mb-1">SOUTH-WEST SECTOR</span>
                <span className="text-xl font-bold text-amber-300">{analytics.quads.sw} Kills</span>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-amber-400 h-full rounded-full transition-all duration-500" style={{ width: `${(analytics.quads.sw / analytics.quads.maxQuad) * 100}%` }} />
                </div>
              </div>

              <div className="rounded-lg border border-white/6 bg-black/40 p-3.5 relative">
                <span className="text-white/50 block text-[11px] mb-1">SOUTH-EAST SECTOR</span>
                <span className="text-xl font-bold text-red-300">{analytics.quads.se} Kills</span>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-red-400 h-full rounded-full transition-all duration-500" style={{ width: `${(analytics.quads.se / analytics.quads.maxQuad) * 100}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Environmental Hazard Ratio */}
          <div className="rounded-xl border border-white/8 bg-[#111116] p-5 flex flex-col justify-between">
            <div>
              <h3 className="font-['Outfit'] text-md font-bold text-white flex items-center gap-2 mb-2">
                <TrendingUp className="text-purple-400" size={18} />
                Lethality Balance: PvP vs. Death Storm
              </h3>
              <p className="text-xs text-white/50 mb-5">
                Compares combat gunfights against environmental storm deaths to gauge whether map boundary shrink mechanics are overly punitive.
              </p>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-emerald-400 font-bold">PvP Gunfight Eliminations</span>
                    <span className="text-white font-semibold">{analytics.pvpLethalityPct}%</span>
                  </div>
                  <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-gradient-to-r from-emerald-500 to-cyan-400 h-full rounded-full transition-all duration-500" style={{ width: `${analytics.pvpLethalityPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-purple-400 font-bold">Death-Storm Hazards</span>
                    <span className="text-white font-semibold">{analytics.stormLethalityPct}%</span>
                  </div>
                  <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-gradient-to-r from-purple-600 to-pink-500 h-full rounded-full transition-all duration-500" style={{ width: `${analytics.stormLethalityPct}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-lg border border-white/5 bg-black/30 p-3 flex items-center gap-3 text-xs text-white/70">
              <ShieldAlert size={18} className="text-amber-400 shrink-0" />
              <span>
                <strong>Designer Target:</strong> Ideal PvP lethality stands between 75%–90% to maintain player satisfaction during end-game collapses.
              </span>
            </div>
          </div>
        </div>

        {/* AI-assisted Geometry Recommendations */}
        <div>
          <h3 className="font-['Outfit'] text-md font-bold text-white flex items-center gap-2 mb-3">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
            Automated Level Geometry & Pacing Diagnostics
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {analytics.suggestions.map((rec, idx) => (
              <div key={idx} className={`rounded-xl border p-4 transition-transform hover:-translate-y-1 ${rec.severity}`}>
                <strong className="block font-['Outfit'] text-sm font-bold mb-1.5">{rec.title}</strong>
                <p className="text-xs text-white/80 leading-relaxed font-sans">{rec.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end border-t border-white/10 pt-4">
          <button
            onClick={onClose}
            className="rounded-lg bg-white/10 px-6 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
          >
            Close Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
