import React, { useState } from 'react';
import { Play, Square, AlertTriangle, Radio, Gauge, DollarSign, Clock, Zap } from 'lucide-react';
import { apiRequest } from '../services/api';
import {
  AnimatedBatteryIndicator,
  CompatibilityBadge,
  DynamicChargingIllustration,
  StaticChargingIllustration,
} from './Illustrations';
import type { ChargingMode, ChargingSession, ChargingStation, Vehicle } from '../types';

interface ChargingStudioProps {
  vehicles: Vehicle[];
  stations: ChargingStation[];
  sessions: ChargingSession[];
  preselectedVehicleId?: string | null;
  onRefresh: () => void;
}

export const ChargingStudio: React.FC<ChargingStudioProps> = ({
  vehicles,
  stations,
  sessions,
  preselectedVehicleId,
  onRefresh,
}) => {
  const [selectedMode, setSelectedMode] = useState<ChargingMode>('dynamic_wireless');
  const [vehicleId, setVehicleId] = useState<string>(preselectedVehicleId || vehicles[0]?.id || '');
  const [stationId, setStationId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) || vehicles[0];
  const modeStations = stations.filter((s) => s.chargingMode === selectedMode);
  const activeStation = modeStations.find((s) => s.id === stationId) || modeStations[0];

  const activeSessions = sessions.filter((s) => s.status === 'active');

  const handleStart = async () => {
    if (!selectedVehicle || !activeStation) return;
    setError(null);
    setBusy(true);
    try {
      await apiRequest('/api/charging/start', {
        method: 'POST',
        body: JSON.stringify({ vehicleId: selectedVehicle.id, stationId: activeStation.id }),
      });
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Unable to start charging session.');
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async (sessionId: string) => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/charging/stop/${sessionId}`, { method: 'POST' });
      onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Intelligent Charging Control Studio</h2>
          <p className="text-sm text-slate-400">
            Simulate Dynamic Wireless Road, Static Wireless Pad, and Conventional EV charging with strict hardware guardrails.
          </p>
        </div>
        <span className="self-start text-[11px] font-mono uppercase px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
          Simulated Hardware Telemetry
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            id: 'dynamic_wireless' as ChargingMode,
            title: 'Dynamic Wireless Charging',
            sub: 'Charge while driving over electrified road coils',
          },
          {
            id: 'static_wireless' as ChargingMode,
            title: 'Static Wireless Charging',
            sub: 'Parked resonant pad inductive charging',
          },
          {
            id: 'conventional' as ChargingMode,
            title: 'Conventional EV Charging',
            sub: 'Wired CCS2 / MCS / Type 2 fast hubs',
          },
        ].map((m) => (
          <button
            key={m.id}
            onClick={() => { setSelectedMode(m.id); setStationId(''); setError(null); }}
            className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
              selectedMode === m.id
                ? 'glass-card border-cyan-400 shadow-lg shadow-cyan-500/15'
                : 'bg-slate-950/50 border-slate-800 hover:border-slate-600'
            }`}
          >
            <div className="font-display font-semibold text-white text-sm">{m.title}</div>
            <div className="text-xs text-slate-400 mt-1">{m.sub}</div>
          </button>
        ))}
      </div>

      {/* Launch Session Configurator + Visual */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display font-semibold text-lg text-white">Configure &amp; Start Session</h3>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Select Registered EV</label>
            <select
              value={selectedVehicle?.id || ''}
              onChange={(e) => { setVehicleId(e.target.value); setError(null); }}
              className="w-full rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vehicleName} ({v.category}) — {v.currentBatteryPct.toFixed(0)}% SoC
                </option>
              ))}
            </select>
          </div>

          {selectedVehicle && (
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-slate-400">Compatibility Check:</span>
                <CompatibilityBadge
                  code={selectedVehicle.wirelessCompatibility}
                  label={selectedVehicle.compatibilityLabel}
                />
              </div>
              <p className="text-xs text-slate-400">{selectedVehicle.compatibilityDetails?.advisory}</p>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              Select {selectedMode.replace('_', ' ')} Infrastructure
            </label>
            <select
              value={activeStation?.id || ''}
              onChange={(e) => { setStationId(e.target.value); setError(null); }}
              className="w-full rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
            >
              {modeStations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.city}) — {st.maxPowerKw} kW | {st.availableSlots}/{st.totalSlots} slots | ${st.tariffPerKwh}/kWh
                </option>
              ))}
            </select>
          </div>

          {activeStation && (
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-2.5">
                <div className="text-slate-400">Available Slots</div>
                <div className="font-bold text-emerald-300 mt-0.5">
                  {activeStation.availableSlots} / {activeStation.totalSlots}
                </div>
              </div>
              <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-2.5">
                <div className="text-slate-400">Station Output</div>
                <div className="font-bold text-cyan-300 mt-0.5">{activeStation.maxPowerKw} kW</div>
              </div>
              <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-2.5">
                <div className="text-slate-400">Tariff</div>
                <div className="font-bold text-white mt-0.5">${activeStation.tariffPerKwh}/kWh</div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleStart}
            disabled={busy || !selectedVehicle || !activeStation}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm hover:opacity-95 transition cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            Start Simulated {selectedMode.replace('_', ' ')} Session
          </button>
        </div>

        <div>
          {selectedMode === 'dynamic_wireless' ? (
            <DynamicChargingIllustration active={activeSessions.some((s) => s.charging_mode === 'dynamic_wireless')} />
          ) : selectedMode === 'static_wireless' ? (
            <StaticChargingIllustration active={activeSessions.some((s) => s.charging_mode === 'static_wireless')} />
          ) : (
            <div className="glass-card rounded-2xl p-6 h-full flex flex-col justify-between">
              <div>
                <span className="text-xs font-mono uppercase text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-full">
                  Conventional Wired DC/AC Hub
                </span>
                <h4 className="font-display text-xl font-bold text-white mt-4">Universal Wired Fast Charging</h4>
                <p className="text-sm text-slate-400 mt-2">
                  High-efficiency CCS2, MCS, and Type 2 wired charging supports all EV categories, including conventional-only fleets and vehicles with unverified wireless hardware.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-6 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="text-slate-400">Transfer Efficiency</div>
                  <div className="text-lg font-bold text-emerald-300">95.8%</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="text-slate-400">Connector Standards</div>
                  <div className="text-lg font-bold text-cyan-300">CCS2 / MCS</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Active Sessions */}
      <div className="space-y-4">
        <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
          Active Charging Sessions ({activeSessions.length})
        </h3>

        {activeSessions.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No active charging sessions right now. Select a compatible EV &amp; station above and click Start to watch live WebSocket telemetry.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {activeSessions.map((s) => {
              const remainingKwh = Math.max(
                0,
                (Number(s.battery_capacity_kwh) * (100 - Number(s.current_battery_pct))) / 100
              );
              const estMin = s.current_power_kw > 0 ? Math.round((remainingKwh / s.current_power_kw) * 60) : 0;

              return (
                <div key={s.id} className="glass-card rounded-2xl p-5 border border-emerald-500/35 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                        <h4 className="font-display font-bold text-white">{s.vehicle_name}</h4>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                          {s.charging_mode.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {s.station_name} • {s.road_segment_id} ({s.pad_status})
                      </p>
                    </div>
                    <button
                      onClick={() => handleStop(s.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold hover:bg-rose-500/30 transition cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Stop &amp; Bill
                    </button>
                  </div>

                  <AnimatedBatteryIndicator
                    percentage={Number(s.current_battery_pct)}
                    isCharging
                    powerKw={Number(s.current_power_kw)}
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-slate-400 flex items-center gap-1"><Zap className="w-3 h-3" /> Power</div>
                      <div className="font-bold text-cyan-300 mt-0.5">{Number(s.current_power_kw).toFixed(1)} kW</div>
                    </div>
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-slate-400 flex items-center gap-1"><Gauge className="w-3 h-3" /> Speed</div>
                      <div className="font-bold text-white mt-0.5">{Number(s.vehicle_speed_kmh).toFixed(1)} km/h</div>
                    </div>
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Transferred</div>
                      <div className="font-bold text-emerald-300 mt-0.5">{Number(s.energy_transferred_kwh).toFixed(2)} kWh</div>
                    </div>
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-slate-400 flex items-center gap-1"><DollarSign className="w-3 h-3" /> Est. Cost</div>
                      <div className="font-bold text-white mt-0.5">${Number(s.estimated_cost_usd).toFixed(2)}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Efficiency: <strong className="text-emerald-300">{Number(s.efficiency_pct).toFixed(1)}%</strong></span>
                    <span>Est. Full Charge: <strong className="text-cyan-300">~{estMin} min</strong> (Simulated)</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
