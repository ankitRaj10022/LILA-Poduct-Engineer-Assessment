import React from 'react';
import { BarChart3 } from 'lucide-react';

interface TopBarProps {
  onOpenDashboard: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenDashboard }) => {
  return (
    <div className="pointer-events-auto absolute right-6 top-6 z-1000 flex items-center rounded-xl border border-white/10 bg-[#09090b]/88 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all">
      <button
        onClick={onOpenDashboard}
        className="group flex items-center gap-2.5 rounded-lg bg-gradient-to-r from-cyan-600/30 to-blue-600/30 px-4 py-2 text-xs font-semibold text-cyan-200 border border-cyan-500/30 transition hover:border-cyan-400 hover:from-cyan-600/40 hover:to-blue-600/40 hover:shadow-[0_0_20px_rgba(6,182,212,0.35)] active:scale-95"
        title="Open Level Design Executive Analytics & Geometry Chokepoint Dashboard"
      >
        <BarChart3 size={16} className="text-cyan-300 transition-transform group-hover:scale-110" />
        <span className="font-['Outfit'] tracking-wide font-bold">Dashboard</span>
      </button>
    </div>
  );
};
