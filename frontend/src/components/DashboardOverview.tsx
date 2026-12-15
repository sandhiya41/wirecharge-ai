import React from 'react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { Car, Activity, Zap, DollarSign, Gauge, History } from 'lucide-react';
import { AnimatedBatteryIndicator, CompatibilityBadge } from './Illustrations';
import type { ChargingSession, Vehicle } from '../types';

interface DashboardOverviewProps {
  summary: any;
  vehicles: Vehicle[];
  sessions: ChargingSession[];
  onGoToCharging: (vehicleId?: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  summary,
  vehicles,
  sessions,
  onGoToCharging,
}) => {
  const modeBreakdown = (summary?.modeBreakdown || []).map((m: any) => ({
    mode:
      m.charging_mode === 'dynamic_wireless'
        ? 'Dynamic'
        : m.charging_mode === 'static_wireless'
        ? 'Static'
        : 'Conventional',
    energyKwh: Number((m.energyKwh || 0).toFixed(2)),
    sessions: m.sessions || 0,
    efficiency: Number((m.avgEfficiencyPct || 0).toFixed(1)),
  }));

  const telemetrySeries = (summary?.recentTelemetry || []).map((t: any, idx: number) => ({
    tick: `#${idx + 1}`,
    powerKw: Number(t.power_kw || t.powerKw || 0),
    socPct: Number(t.soc_pct || t.socPct || 0),
  }));

  const dynStats = (summary?.modeBreakdown || []).find((m: any) => m.charging_mode === 'dynamic_wireless') || {};
  const statStats = (summary?.modeBreakdown || []).find((m: any) => m.charging_mode === 'static_wireless') || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Live Charging &amp; Energy Dashboard</h2>
          <p className="text-sm text-slate-400">
            Real-time fleet battery telemetry, energy distribution, and session analytics.
          </p>
        </div>
        <span className="self-start text-[11px] font-mono uppercase px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
          Simulated Telemetry Data
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Registered EVs', value: summary?.totalVehicles ?? vehicles.length, icon: Car, color: 'text-cyan-300' },
          { label: 'Active Sessions', value: summary?.activeSessions ?? 0, icon: Activity, color: 'text-emerald-400' },
          { label: 'Energy Transferred', value: `${summary?.totalEnergyTransferredKwh ?? 0} kWh`, icon: Zap, color: 'text-sky-300' },
          { label: 'Charging Expenses', value: `$${summary?.totalExpensesUsd ?? 0}`, icon: DollarSign, color: 'text-amber-300' },
          { label: 'Avg Efficiency', value: `${summary?.avgEfficiencyPct ?? 91.5}%`, icon: Gauge, color: 'text-emerald-300' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-card glass-card-hover rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <div className={`font-display text-2xl font-bold mt-2 ${kpi.color}`}>{kpi.value}</div>
            </div>
          );
        })}
      </div>

      {/* Dynamic vs Static Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-4 border border-cyan-500/25 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-mono text-cyan-300 uppercase">Dynamic Wireless Statistics (Simulated)</div>
            <div className="text-xl font-bold text-white mt-1">
              {Number(dynStats.energyKwh || 0).toFixed(2)} kWh • {dynStats.sessions || 0} sessions
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Avg Inductive Efficiency: {Number(dynStats.avgEfficiencyPct || 88.0).toFixed(1)}%
            </div>
          </div>
          <button
            onClick={() => onGoToCharging()}
            className="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 cursor-pointer shrink-0"
          >
            Simulate Drive Charge
          </button>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-mono text-emerald-300 uppercase">Static Wireless Statistics (Simulated)</div>
            <div className="text-xl font-bold text-white mt-1">
              {Number(statStats.energyKwh || 0).toFixed(2)} kWh • {statStats.sessions || 0} sessions
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Avg Pad Coupling Efficiency: {Number(statStats.avgEfficiencyPct || 91.8).toFixed(1)}%
            </div>
          </div>
          <button
            onClick={() => onGoToCharging()}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/25 cursor-pointer shrink-0"
          >
            Simulate Pad Charge
          </button>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-white mb-4">Live Power Telemetry Stream (kW, Simulated)</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetrySeries.length ? telemetrySeries : [{ tick: '#1', powerKw: 48, socPct: 52 }]}>
                <defs>
                  <linearGradient id="powerGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#00d4ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="tick" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#091326', borderColor: '#00d4ff44', borderRadius: 12 }} />
                <Area type="monotone" dataKey="powerKw" stroke="#00d4ff" fillOpacity={1} fill="url(#powerGrad)" name="Power (kW)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-white mb-4">Energy Delivered by Charging Mode (kWh)</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeBreakdown.length ? modeBreakdown : [{ mode: 'Dynamic', energyKwh: 33 }]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="mode" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#091326', borderColor: '#00ff9d44', borderRadius: 12 }} />
                <Bar dataKey="energyKwh" fill="#00ff9d" radius={[8, 8, 0, 0]} name="Energy (kWh)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Fleet Battery Status Cards */}
      <div>
        <h3 className="font-display text-lg font-bold text-white mb-3">Fleet Battery &amp; Compatibility Status</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => {
            const active = sessions.find((s) => s.vehicle_id === v.id && s.status === 'active');
            return (
              <div key={v.id} className="glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white text-sm">{v.vehicleName}</div>
                    <div className="text-xs text-slate-400">{v.category} • {v.registrationId}</div>
                  </div>
                  <button
                    onClick={() => onGoToCharging(v.id)}
                    className="text-xs px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
                  >
                    Charge
                  </button>
                </div>
                <AnimatedBatteryIndicator
                  percentage={v.currentBatteryPct}
                  isCharging={!!active}
                  powerKw={active ? Number(active.current_power_kw) : 0}
                />
                <CompatibilityBadge code={v.wirelessCompatibility} label={v.compatibilityLabel} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Charging History Table */}
      <div className="glass-card rounded-2xl p-5">
        <h3 className="font-display font-semibold text-white flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-cyan-300" />
          Charging Session History (Simulated)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 pr-4">Vehicle</th>
                <th className="pb-2.5 pr-4">Station</th>
                <th className="pb-2.5 pr-4">Mode</th>
                <th className="pb-2.5 pr-4">Energy</th>
                <th className="pb-2.5 pr-4">Battery</th>
                <th className="pb-2.5 pr-4">Cost</th>
                <th className="pb-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sessions.slice(0, 12).map((s) => (
                <tr key={s.id} className="hover:bg-slate-900/40">
                  <td className="py-2.5 pr-4 font-medium text-white">{s.vehicle_name}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{s.station_name}</td>
                  <td className="py-2.5 pr-4 font-mono text-cyan-300">{s.charging_mode.replace('_', ' ')}</td>
                  <td className="py-2.5 pr-4 text-emerald-300">{Number(s.energy_transferred_kwh).toFixed(2)} kWh</td>
                  <td className="py-2.5 pr-4 text-slate-300">
                    {Number(s.start_battery_pct).toFixed(0)}% → {Number(s.current_battery_pct).toFixed(1)}%
                  </td>
                  <td className="py-2.5 pr-4 text-white">${Number(s.estimated_cost_usd).toFixed(2)}</td>
                  <td className="py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        s.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
