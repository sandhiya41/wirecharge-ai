import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  ShieldCheck, Users, Car, Activity, MapPin, Download, Plus, Trash2, Power, BrainCircuit, X,
} from 'lucide-react';
import { apiRequest, getStoredToken } from '../services/api';
import type { ChargingMode } from '../types';

export const AdminDashboard: React.FC<{ onStationsUpdated: () => void }> = ({ onStationsUpdated }) => {
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'overview' | 'users' | 'vehicles' | 'stations' | 'ai' | 'sessions'>('overview');
  const [showAddStation, setShowAddStation] = useState(false);
  const [stationForm, setStationForm] = useState({
    stationCode: '',
    name: '',
    city: 'San Francisco, CA',
    address: '',
    chargingMode: 'static_wireless' as ChargingMode,
    maxPowerKw: 50,
    tariffPerKwh: 0.27,
    totalSlots: 6,
    roadLengthKm: 0,
    supportedCategories: 'Electric Car, Electric Van, Electric Bike',
    supportedStandards: 'SAE J2954, CCS2',
  });

  const loadOverview = async () => {
    try {
      const res = await apiRequest<any>('/api/admin/overview');
      setData(res);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const toggleUserStatus = async (id: string) => {
    await apiRequest(`/api/admin/users/${id}/toggle`, { method: 'PATCH' });
    loadOverview();
  };

  const toggleStationStatus = async (st: any) => {
    const nextStatus = st.status === 'maintenance' ? 'online' : 'maintenance';
    await apiRequest(`/api/stations/${st.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadOverview();
    onStationsUpdated();
  };

  const deleteStation = async (st: any) => {
    if (!window.confirm(`Delete charging station "${st.name}"?`)) return;
    try {
      await apiRequest(`/api/stations/${st.id}`, { method: 'DELETE' });
      loadOverview();
      onStationsUpdated();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const createStation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/stations', {
        method: 'POST',
        body: JSON.stringify({
          ...stationForm,
          maxPowerKw: Number(stationForm.maxPowerKw),
          tariffPerKwh: Number(stationForm.tariffPerKwh),
          totalSlots: Number(stationForm.totalSlots),
          roadLengthKm: Number(stationForm.roadLengthKm),
          supportedCategories: stationForm.supportedCategories.split(',').map((s) => s.trim()).filter(Boolean),
          supportedStandards: stationForm.supportedStandards.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setShowAddStation(false);
      loadOverview();
      onStationsUpdated();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const downloadCsvReport = async () => {
    const token = getStoredToken();
    const res = await fetch('/api/admin/monthly-report?format=csv', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wirecharge-monthly-report-${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return <div className="glass-card rounded-2xl p-8 text-center text-slate-400">Loading Admin Command Center...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            Admin Infrastructure &amp; Fleet Control Center
          </h2>
          <p className="text-sm text-slate-400">
            Manage users, EVs, charging hubs, energy analytics, AI audit logs, and monthly financial reports.
          </p>
        </div>
        <button
          onClick={downloadCsvReport}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Monthly CSV Report
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Analytics & Reports' },
          { id: 'users', label: `Users (${data.users.length})` },
          { id: 'vehicles', label: `All EVs (${data.vehicles.length})` },
          { id: 'stations', label: `Infrastructure (${data.stations.length})` },
          { id: 'sessions', label: `Sessions (${data.sessions.length})` },
          { id: 'ai', label: `AI Reports (${data.aiLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              tab === t.id
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                : 'bg-slate-950/60 text-slate-400 border border-slate-800 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card rounded-2xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Registered Users</div>
              <div className="font-display text-2xl font-bold text-white mt-1">{data.users.length}</div>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5"><Car className="w-3.5 h-3.5" /> Universal EVs</div>
              <div className="font-display text-2xl font-bold text-cyan-300 mt-1">{data.vehicles.length}</div>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Smart Stations</div>
              <div className="font-display text-2xl font-bold text-emerald-300 mt-1">{data.stations.length}</div>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" /> Total Sessions</div>
              <div className="font-display text-2xl font-bold text-amber-300 mt-1">{data.sessions.length}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-semibold text-white mb-4">Energy Consumption by Charging Mode (kWh)</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.energyByMode}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="charging_mode" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#091326', borderColor: '#00d4ff44' }} />
                    <Bar dataKey="total_kwh" fill="#00d4ff" radius={[6, 6, 0, 0]} name="Energy (kWh)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-semibold text-white mb-4">Energy Consumption by EV Category (kWh)</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.energyByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="category" stroke="#64748b" fontSize={10} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#091326', borderColor: '#00ff9d44' }} />
                    <Bar dataKey="total_kwh" fill="#00ff9d" radius={[6, 6, 0, 0]} name="Energy (kWh)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="glass-card rounded-2xl p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 pr-4">Name</th>
                <th className="pb-2.5 pr-4">Email</th>
                <th className="pb-2.5 pr-4">Role</th>
                <th className="pb-2.5 pr-4">City</th>
                <th className="pb-2.5 pr-4">Status</th>
                <th className="pb-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.users.map((u: any) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-4 font-semibold text-white">{u.full_name}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{u.email}</td>
                  <td className="py-2.5 pr-4 font-mono text-cyan-300 uppercase">{u.role}</td>
                  <td className="py-2.5 pr-4 text-slate-400">{u.city}</td>
                  <td className="py-2.5 pr-4">
                    <span className={u.is_active ? 'text-emerald-300' : 'text-rose-400'}>
                      {u.is_active ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <button
                      onClick={() => toggleUserStatus(u.id)}
                      className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300 hover:border-cyan-400 cursor-pointer"
                    >
                      {u.is_active ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'vehicles' && (
        <div className="glass-card rounded-2xl p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 pr-4">Vehicle</th>
                <th className="pb-2.5 pr-4">Owner</th>
                <th className="pb-2.5 pr-4">Category</th>
                <th className="pb-2.5 pr-4">SoC</th>
                <th className="pb-2.5">Compatibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.vehicles.map((v: any) => (
                <tr key={v.id}>
                  <td className="py-2.5 pr-4 font-semibold text-white">{v.vehicle_name} ({v.registration_id})</td>
                  <td className="py-2.5 pr-4 text-slate-300">{v.owner_name}</td>
                  <td className="py-2.5 pr-4 text-cyan-300">{v.category}</td>
                  <td className="py-2.5 pr-4 text-emerald-300">{Number(v.current_battery_pct).toFixed(1)}%</td>
                  <td className="py-2.5 text-slate-200">{v.compatibilityLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'stations' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddStation(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Charging Infrastructure
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.stations.map((st: any) => (
              <div key={st.id} className="glass-card rounded-2xl p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-cyan-300">{st.station_code} • {st.charging_mode.replace('_', ' ')}</div>
                  <div className="font-semibold text-white text-sm mt-0.5">{st.name}</div>
                  <div className="text-xs text-slate-400">
                    {st.city} • {st.max_power_kw} kW • {st.available_slots}/{st.total_slots} slots • Status:{' '}
                    <strong className={st.status === 'online' ? 'text-emerald-300' : 'text-amber-300'}>{st.status}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleStationStatus(st)}
                    title="Toggle Maintenance"
                    className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    <Power className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteStation(st)}
                    title="Delete Station"
                    className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:border-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="glass-card rounded-2xl p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 pr-4">Driver</th>
                <th className="pb-2.5 pr-4">Vehicle</th>
                <th className="pb-2.5 pr-4">Station</th>
                <th className="pb-2.5 pr-4">Mode</th>
                <th className="pb-2.5 pr-4">Energy</th>
                <th className="pb-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.sessions.map((s: any) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 text-white">{s.owner_name}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{s.vehicle_name}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{s.station_name}</td>
                  <td className="py-2.5 pr-4 font-mono text-cyan-300">{s.charging_mode}</td>
                  <td className="py-2.5 pr-4 text-emerald-300">{Number(s.energy_transferred_kwh).toFixed(2)} kWh</td>
                  <td className="py-2.5 text-slate-200">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'ai' && (
        <div className="glass-card rounded-2xl p-5 space-y-3">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-cyan-400" />
            AI/ML Prediction Audit Reports
          </h3>
          {data.aiLogs.length === 0 ? (
            <p className="text-xs text-slate-400">Run predictions in AI Intelligence Studio to populate prediction audit logs.</p>
          ) : (
            data.aiLogs.map((l: any) => (
              <div key={l.id} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs">
                <div className="flex justify-between text-cyan-300 font-mono">
                  <span>{l.prediction_type}</span>
                  <span>{l.user_name || 'System'} • {l.created_at}</span>
                </div>
                <pre className="text-[11px] text-slate-400 mt-1 overflow-x-auto">{l.output_json.slice(0, 260)}...</pre>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add Station Modal */}
      {showAddStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="glass-card rounded-2xl w-full max-w-lg p-6 relative">
            <button onClick={() => setShowAddStation(false)} className="absolute right-4 top-4 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-display text-lg font-bold text-white mb-4">Add Charging Station / Corridor</h3>
            <form onSubmit={createStation} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Code (e.g. PAD-SF-099)"
                  value={stationForm.stationCode}
                  onChange={(e) => setStationForm({ ...stationForm, stationCode: e.target.value })}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
                <select
                  value={stationForm.chargingMode}
                  onChange={(e) => setStationForm({ ...stationForm, chargingMode: e.target.value as ChargingMode })}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="dynamic_wireless">Dynamic Wireless Road</option>
                  <option value="static_wireless">Static Wireless Pad</option>
                  <option value="conventional">Conventional Hub</option>
                </select>
                <input
                  required
                  placeholder="Station Name"
                  value={stationForm.name}
                  onChange={(e) => setStationForm({ ...stationForm, name: e.target.value })}
                  className="col-span-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  required
                  placeholder="City"
                  value={stationForm.city}
                  onChange={(e) => setStationForm({ ...stationForm, city: e.target.value })}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  required
                  placeholder="Address"
                  value={stationForm.address}
                  onChange={(e) => setStationForm({ ...stationForm, address: e.target.value })}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  type="number"
                  placeholder="Max kW"
                  value={stationForm.maxPowerKw}
                  onChange={(e) => setStationForm({ ...stationForm, maxPowerKw: Number(e.target.value) })}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Tariff $/kWh"
                  value={stationForm.tariffPerKwh}
                  onChange={(e) => setStationForm({ ...stationForm, tariffPerKwh: Number(e.target.value) })}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold cursor-pointer">
                Deploy Station
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
