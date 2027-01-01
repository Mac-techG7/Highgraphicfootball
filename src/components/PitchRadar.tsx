import React from 'react';
import { HudSnapshot } from '../sim/contracts';

interface PitchRadarProps {
  hud: HudSnapshot;
}

export const PitchRadar: React.FC<PitchRadarProps> = ({ hud }) => {
  return (
    <div className="pointer-events-none relative h-20 w-36 overflow-hidden rounded border border-white/20 bg-zinc-950/75">
      {/* Pitch lines */}
      <svg viewBox="-1.08 -1.08 2.16 2.16" className="h-full w-full">
        <rect x="-1" y="-1" width="2" height="2" fill="rgba(16,185,129,0.16)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.03" />
        <line x1="0" y1="-1" x2="0" y2="1" stroke="rgba(255,255,255,0.4)" strokeWidth="0.025" />
        <circle cx="0" cy="0" r="0.22" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.022" />
        <rect x="-1" y="-0.55" width="0.32" height="1.1" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.02" />
        <rect x="0.68" y="-0.55" width="0.32" height="1.1" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.02" />

        {hud.radarPlayers.map((p, idx) => (
          <circle
            key={idx}
            cx={p.z}
            cy={p.x}
            r={p.selected ? 0.085 : 0.058}
            fill={p.team === 0 ? hud.homeTeam.kit.primary : hud.awayTeam.kit.primary}
            stroke={p.selected ? '#10b981' : '#ffffff'}
            strokeWidth={p.selected ? 0.04 : 0.015}
          />
        ))}
        <circle cx={hud.radarBall.z} cy={hud.radarBall.x} r="0.065" fill="#facc15" stroke="#09090b" strokeWidth="0.02" />
      </svg>
    </div>
  );
};
