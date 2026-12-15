import React from 'react';
import { CheckCircle2, AlertTriangle, PlugZap, HelpCircle, Zap } from 'lucide-react';
import type { WirelessCompatibility } from '../types';

export const DynamicChargingIllustration: React.FC<{ active?: boolean }> = ({ active = true }) => (
  <div className="relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-[#08152e] to-[#040a18] p-4">
    <div className="flex items-center justify-between mb-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-cyan-300">
        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
        Dynamic Wireless Corridor
      </span>
      <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
        IPT-Dynamic • 72 km/h
      </span>
    </div>

    <svg viewBox="0 0 460 190" className="w-full h-44" role="img" aria-label="Dynamic wireless EV charging illustration">
      <defs>
        <linearGradient id="carBodyDyn" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="55%" stopColor="#00d4ff" />
          <stop offset="100%" stopColor="#00ff9d" />
        </linearGradient>
        <linearGradient id="roadGlow" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00d4ff" stopOpacity="0.1" />
          <stop offset="50%" stopColor="#00ff9d" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#00d4ff" stopOpacity="0.1" />
        </linearGradient>
      </defs>

      {/* Background horizon grid */}
      <line x1="0" y1="145" x2="460" y2="145" stroke="#1e3a5f" strokeWidth="2" />
      <rect x="20" y="146" width="420" height="28" rx="6" fill="#071226" stroke="#1e3a5f" strokeWidth="1" />

      {/* Embedded Road Inductive Coils */}
      {[55, 135, 215, 295, 375].map((x, idx) => (
        <g key={x}>
          <rect
            x={x}
            y="151"
            width="52"
            height="12"
            rx="4"
            fill={idx === 2 || idx === 3 ? '#00ff9d33' : '#00d4ff1a'}
            stroke={idx === 2 || idx === 3 ? '#00ff9d' : '#00d4ff'}
            strokeWidth="1.5"
          />
          {active && (idx === 2 || idx === 3) && (
            <>
              <path
                d={`M ${x + 12} 148 Q ${x + 26} 126 ${x + 40} 148`}
                fill="none"
                stroke="#00ff9d"
                strokeWidth="2"
                className="animate-pulse-flow"
              />
              <path
                d={`M ${x + 4} 148 Q ${x + 26} 114 ${x + 48} 148`}
                fill="none"
                stroke="#00d4ff"
                strokeWidth="1.8"
                className="animate-pulse-flow"
              />
            </>
          )}
        </g>
      ))}

      {/* Motion speed lines */}
      <line x1="25" y1="78" x2="95" y2="78" stroke="#00d4ff" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      <line x1="45" y1="95" x2="105" y2="95" stroke="#00ff9d" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />

      {/* Futuristic EV Sedan */}
      <g transform="translate(145, 52)">
        {/* Car body silhouette */}
        <path
          d="M 22 52 L 48 22 C 62 12 115 10 158 18 L 198 40 L 222 46 C 230 48 234 56 232 64 L 224 72 L 18 72 L 10 62 C 8 56 14 52 22 52 Z"
          fill="#0c203d"
          stroke="url(#carBodyDyn)"
          strokeWidth="2.4"
        />
        {/* Cabin glass */}
        <path
          d="M 56 25 L 146 23 L 182 42 L 46 42 Z"
          fill="#00d4ff22"
          stroke="#38bdf8"
          strokeWidth="1.2"
        />
        {/* Underbody receiver coil */}
        <rect x="74" y="71" width="90" height="6" rx="3" fill="#00ff9d" opacity="0.85" />
        {/* Wheels */}
        <circle cx="54" cy="72" r="16" fill="#040916" stroke="#00d4ff" strokeWidth="3" />
        <circle cx="54" cy="72" r="6" fill="#00ff9d" />
        <circle cx="186" cy="72" r="16" fill="#040916" stroke="#00d4ff" strokeWidth="3" />
        <circle cx="186" cy="72" r="6" fill="#00ff9d" />
        {/* Headlight glow */}
        <ellipse cx="226" cy="54" rx="7" ry="3.5" fill="#00ff9d" />
      </g>

      {/* Road energy ribbon */}
      <rect x="40" y="170" width="380" height="3" rx="1.5" fill="url(#roadGlow)" />
    </svg>
    <p className="text-xs text-slate-400 mt-1">
      Electrified highway segments transfer continuous inductive power while the EV drives at highway velocity.
    </p>
  </div>
);

export const StaticChargingIllustration: React.FC<{ active?: boolean }> = ({ active = true }) => (
  <div className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-b from-[#071b26] to-[#040a18] p-4">
    <div className="flex items-center justify-between mb-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-emerald-300">
        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        Static Resonant Pad
      </span>
      <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 rounded-full">
        SAE J2954 • 92% Align
      </span>
    </div>

    <svg viewBox="0 0 460 190" className="w-full h-44" role="img" aria-label="Static wireless EV charging illustration">
      {/* Ground Parking Bay */}
      <rect x="30" y="150" width="400" height="22" rx="6" fill="#071524" stroke="#1d4052" strokeWidth="1.5" />
      {/* Static Ground Pad */}
      <rect x="165" y="143" width="130" height="14" rx="5" fill="#00ff9d22" stroke="#00ff9d" strokeWidth="2" />
      <ellipse cx="230" cy="144" rx="48" ry="6" fill="#00d4ff44" className={active ? 'animate-coil' : ''} />

      {/* Resonant Magnetic Field Rings */}
      {active && (
        <g>
          <ellipse cx="230" cy="134" rx="42" ry="7" fill="none" stroke="#00ff9d" strokeWidth="1.8" opacity="0.8" />
          <ellipse cx="230" cy="124" rx="34" ry="5.5" fill="none" stroke="#00d4ff" strokeWidth="1.6" opacity="0.7" />
        </g>
      )}

      {/* Parking Pillar / Grid Inverter */}
      <rect x="35" y="64" width="38" height="86" rx="6" fill="#0a1c36" stroke="#00d4ff" strokeWidth="1.6" />
      <rect x="43" y="74" width="22" height="28" rx="3" fill="#00ff9d20" stroke="#00ff9d" strokeWidth="1" />
      <path d="M 73 145 L 165 145" stroke="#00d4ff" strokeWidth="2.2" className="animate-pulse-flow" />

      {/* Parked SUV / Crossover */}
      <g transform="translate(118, 44)">
        <path
          d="M 18 52 L 38 22 C 48 14 135 12 175 20 L 204 44 L 220 50 C 228 53 230 62 228 70 L 218 76 L 14 76 L 8 64 C 8 57 12 53 18 52 Z"
          fill="#0d233d"
          stroke="#00ff9d"
          strokeWidth="2.2"
        />
        <path d="M 46 25 L 164 24 L 190 45 L 36 45 Z" fill="#00ff9d18" stroke="#34d399" strokeWidth="1.2" />
        {/* Under-chassis receiver */}
        <rect x="74" y="75" width="76" height="6" rx="3" fill="#00d4ff" />
        <circle cx="52" cy="76" r="15" fill="#040916" stroke="#00ff9d" strokeWidth="2.8" />
        <circle cx="52" cy="76" r="5.5" fill="#00d4ff" />
        <circle cx="182" cy="76" r="15" fill="#040916" stroke="#00ff9d" strokeWidth="2.8" />
        <circle cx="182" cy="76" r="5.5" fill="#00d4ff" />
      </g>
    </svg>
    <p className="text-xs text-slate-400 mt-1">
      Park over an aligned resonant pad for automated zero-cable charging with real-time alignment &amp; thermal telemetry.
    </p>
  </div>
);

export const AnimatedBatteryIndicator: React.FC<{
  percentage: number;
  isCharging?: boolean;
  powerKw?: number;
  label?: string;
}> = ({ percentage, isCharging = false, powerKw = 0, label }) => {
  const pct = Math.max(0, Math.min(100, percentage));
  const barColor =
    pct >= 70 ? 'from-emerald-400 to-cyan-400' : pct >= 30 ? 'from-cyan-400 to-blue-500' : 'from-amber-400 to-rose-500';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium flex items-center gap-1.5">
          <Zap className={`w-3.5 h-3.5 ${isCharging ? 'text-emerald-400 animate-pulse' : 'text-cyan-400'}`} />
          {label || 'Battery State of Charge'}
        </span>
        <span className="font-mono font-semibold text-white">
          {pct.toFixed(1)}%
          {isCharging && powerKw > 0 ? ` • +${powerKw.toFixed(1)} kW` : ''}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 h-7 rounded-lg border border-cyan-500/35 bg-slate-950/90 p-1 overflow-hidden">
          <div
            className={`h-full rounded bg-gradient-to-r ${barColor} transition-all duration-700 relative overflow-hidden`}
            style={{ width: `${pct}%` }}
          >
            {isCharging && (
              <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-charge-wave" />
            )}
          </div>
        </div>
        <div className="w-1.5 h-3.5 rounded-r bg-cyan-400/50" />
      </div>
    </div>
  );
};

export const CompatibilityBadge: React.FC<{ code: WirelessCompatibility; label?: string }> = ({ code, label }) => {
  const configs: Record<
    WirelessCompatibility,
    { text: string; classes: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    dynamic_and_static: {
      text: label || 'Dynamic wireless charging compatible',
      classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      Icon: CheckCircle2,
    },
    static_only: {
      text: label || 'Static wireless charging compatible',
      classes: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
      Icon: CheckCircle2,
    },
    conventional_only: {
      text: label || 'Conventional charging only',
      classes: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      Icon: PlugZap,
    },
    unknown: {
      text: label || 'Compatibility information unavailable',
      classes: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      Icon: HelpCircle,
    },
  };

  const cfg = configs[code] || configs.unknown;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.classes}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.text}</span>
    </span>
  );
};

export const AlertWarningIcon = AlertTriangle;
