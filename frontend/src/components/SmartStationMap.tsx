import React, { useState } from 'react';
import { MapPin, Search, CheckCircle2, XCircle, Zap, Navigation } from 'lucide-react';
import type { ChargingMode, ChargingStation, Vehicle, VehicleCategory } from '../types';

interface SmartStationMapProps {
  stations: ChargingStation[];
  vehicles: Vehicle[];
  onStartCharging: (vehicleId: string) => void;
}

export const SmartStationMap: React.FC<SmartStationMapProps> = ({
  stations,
  vehicles,
  onStartCharging,
}) => {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<ChargingMode | ''>('');
  const [catFilter, setCatFilter] = useState<VehicleCategory | ''>('');
  const [selectedStation, setSelectedStation] = useState<ChargingStation | null>(stations[0] || null);
  const [checkVehicleId, setCheckVehicleId] = useState<string>(vehicles[0]?.id || '');

  const checkVehicle = vehicles.find((v) => v.id === checkVehicleId);

  const filtered = stations.filter((s) => {
    if (modeFilter && s.chargingMode !== modeFilter) return false;
    if (catFilter && !s.supportedCategories.includes(catFilter)) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.stationCode.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Normalize Bay Area lat/lng onto SVG coordinates (0..640 x 0..360)
  const projectPoint = (lat: number, lng: number) => {
    const x = ((lng - -122.52) / (-121.82 - -122.52)) * 560 + 40;
    const y = ((37.92 - lat) / (37.92 - 37.30)) * 300 + 30;
    return { x: Math.max(30, Math.min(610, x)), y: Math.max(25, Math.min(335, y)) };
  };

  const isCompatibleWithSelectedVehicle = (st: ChargingStation) => {
    if (!checkVehicle) return true;
    if (!st.supportedCategories.includes(checkVehicle.category)) return false;
    if (st.chargingMode === 'dynamic_wireless') return checkVehicle.wirelessCompatibility === 'dynamic_and_static';
    if (st.chargingMode === 'static_wireless') {
      return checkVehicle.wirelessCompatibility === 'dynamic_and_static' || checkVehicle.wirelessCompatibility === 'static_only';
    }
    return true;
  };

  const modeColor = (mode: ChargingMode) =>
    mode === 'dynamic_wireless' ? '#00d4ff' : mode === 'static_wireless' ? '#00ff9d' : '#fbbf24';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <MapPin className="w-6 h-6 text-cyan-400" />
          Smart Charging Infrastructure &amp; Corridor Map
        </h2>
        <p className="text-sm text-slate-400">
          Explore Dynamic Wireless Roads, Static Wireless Pads, and Conventional SuperHubs with real-time compatibility filtering.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search city, highway, or station..."
            className="w-full rounded-xl bg-slate-950/80 border border-slate-700 pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value as any)}
          className="rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-xs text-white"
        >
          <option value="">All Charging Modes</option>
          <option value="dynamic_wireless">Dynamic Wireless Roads</option>
          <option value="static_wireless">Static Wireless Pads</option>
          <option value="conventional">Conventional Hubs</option>
        </select>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as any)}
          className="rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-xs text-white"
        >
          <option value="">All Vehicle Categories</option>
          {['Electric Car', 'Electric Bike', 'Electric Scooter', 'Electric Bus', 'Electric Van', 'Commercial EV'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={checkVehicleId}
          onChange={(e) => setCheckVehicleId(e.target.value)}
          className="rounded-xl bg-slate-950/80 border border-cyan-500/40 px-3 py-2 text-xs text-cyan-200"
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>Check compat: {v.vehicleName}</option>
          ))}
        </select>
      </div>

      {/* Interactive Geospatial Radar Map + Selected Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
            <span className="font-semibold text-white flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
              Interactive Infrastructure Grid (Bay Area Simulation Corridor)
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1 text-cyan-300"><span className="h-2.5 w-2.5 rounded-full bg-[#00d4ff]" /> Dynamic Road</span>
              <span className="flex items-center gap-1 text-emerald-300"><span className="h-2.5 w-2.5 rounded-full bg-[#00ff9d]" /> Static Pad</span>
              <span className="flex items-center gap-1 text-amber-300"><span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" /> Conventional</span>
            </div>
          </div>

          <svg viewBox="0 0 640 360" className="w-full h-80 rounded-xl bg-[#040a17] border border-slate-800">
            {/* Grid Lines */}
            {[90, 180, 270].map((y) => (
              <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#0f2342" strokeWidth="1" />
            ))}
            {[160, 320, 480].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="360" stroke="#0f2342" strokeWidth="1" />
            ))}

            {/* Dynamic highway corridor polyline */}
            <path
              d="M 118 96 Q 210 175 290 250 T 415 310"
              fill="none"
              stroke="#00d4ff33"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 118 96 Q 210 175 290 250 T 415 310"
              fill="none"
              stroke="#00d4ff"
              strokeWidth="2"
              className="animate-pulse-flow"
            />

            {filtered.map((st) => {
              const { x, y } = projectPoint(st.latitude, st.longitude);
              const color = modeColor(st.chargingMode);
              const isSelected = selectedStation?.id === st.id;
              const compat = isCompatibleWithSelectedVehicle(st);

              return (
                <g
                  key={st.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedStation(st)}
                >
                  {isSelected && (
                    <circle cx={x} cy={y} r="18" fill="none" stroke={color} strokeWidth="2" opacity="0.7" />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={st.chargingMode === 'dynamic_wireless' ? 9 : 7}
                    fill={compat ? color : '#475569'}
                    stroke="#040916"
                    strokeWidth="2"
                  />
                  <text x={x + 11} y={y + 4} fill="#cbd5e1" fontSize="10" fontWeight={isSelected ? '700' : '400'}>
                    {st.stationCode}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Station Detail */}
        <div className="glass-card rounded-2xl p-5 flex flex-col justify-between">
          {selectedStation ? (
            <div className="space-y-4">
              <div>
                <span
                  className="text-[11px] font-mono uppercase px-2.5 py-0.5 rounded-full border"
                  style={{
                    color: modeColor(selectedStation.chargingMode),
                    borderColor: `${modeColor(selectedStation.chargingMode)}55`,
                  }}
                >
                  {selectedStation.chargingMode.replace('_', ' ')}
                </span>
                <h3 className="font-display text-lg font-bold text-white mt-2">{selectedStation.name}</h3>
                <p className="text-xs text-slate-400">{selectedStation.address}, {selectedStation.city}</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400">Max Power</div>
                  <div className="font-bold text-cyan-300">{selectedStation.maxPowerKw} kW</div>
                </div>
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400">Availability</div>
                  <div className="font-bold text-emerald-300">
                    {selectedStation.availableSlots} / {selectedStation.totalSlots} slots
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400">Tariff</div>
                  <div className="font-bold text-white">${selectedStation.tariffPerKwh}/kWh</div>
                </div>
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400">Status</div>
                  <div className="font-bold uppercase text-white">{selectedStation.status}</div>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-1.5">Supported Categories</div>
                <div className="flex flex-wrap gap-1">
                  {selectedStation.supportedCategories.map((c) => (
                    <span key={c} className="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {checkVehicle && (
                <div
                  className={`rounded-xl p-3 border text-xs flex items-center gap-2 ${
                    isCompatibleWithSelectedVehicle(selectedStation)
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  }`}
                >
                  {isCompatibleWithSelectedVehicle(selectedStation) ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Compatible with {checkVehicle.vehicleName}</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Incompatible with {checkVehicle.vehicleName} ({checkVehicle.compatibilityLabel})</span>
                    </>
                  )}
                </div>
              )}

              <button
                onClick={() => checkVehicle && onStartCharging(checkVehicle.id)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                Open in Charging Studio
              </button>
            </div>
          ) : (
            <div className="text-sm text-slate-400">Select a station pin on the map to inspect specifications.</div>
          )}
        </div>
      </div>

      {/* Directory List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((st) => {
          const compat = isCompatibleWithSelectedVehicle(st);
          return (
            <div
              key={st.id}
              onClick={() => setSelectedStation(st)}
              className={`glass-card rounded-2xl p-4 cursor-pointer border transition ${
                selectedStation?.id === st.id ? 'border-cyan-400' : 'border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-cyan-300">{st.stationCode}</span>
                <span className={`text-[11px] font-semibold ${compat ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {compat ? 'Compatible' : 'Incompatible'}
                </span>
              </div>
              <div className="font-semibold text-white text-sm mt-1">{st.name}</div>
              <div className="text-xs text-slate-400">{st.city} • {st.maxPowerKw} kW • {st.availableSlots}/{st.totalSlots} slots</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
