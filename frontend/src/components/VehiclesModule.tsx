import React, { useState } from 'react';
import {
  Plus, Search, Edit3, Trash2, ShieldCheck, CheckCircle2, XCircle, X, Zap,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { AnimatedBatteryIndicator, CompatibilityBadge } from './Illustrations';
import type { Vehicle, VehicleCategory, WirelessCompatibility } from '../types';

interface VehiclesModuleProps {
  vehicles: Vehicle[];
  onRefresh: () => void;
  onStartChargingForVehicle: (vehicleId: string) => void;
}

const CATEGORIES: VehicleCategory[] = [
  'Electric Car',
  'Electric Bike',
  'Electric Scooter',
  'Electric Bus',
  'Electric Van',
  'Commercial EV',
];

const COMPAT_OPTIONS: { value: WirelessCompatibility; label: string }[] = [
  { value: 'dynamic_and_static', label: 'Dynamic + Static Wireless Compatible' },
  { value: 'static_only', label: 'Static Wireless Pad Compatible' },
  { value: 'conventional_only', label: 'Conventional Charging Only' },
  { value: 'unknown', label: 'Compatibility Information Unavailable' },
];

export const VehiclesModule: React.FC<VehiclesModuleProps> = ({
  vehicles,
  onRefresh,
  onStartChargingForVehicle,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [compatReport, setCompatReport] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    vehicleName: '',
    manufacturer: '',
    model: '',
    category: 'Electric Car' as VehicleCategory,
    registrationId: '',
    batteryCapacityKwh: 75,
    currentBatteryPct: 50,
    maxChargingPowerKw: 120,
    wirelessCompatibility: 'dynamic_and_static' as WirelessCompatibility,
    supportedStandards: 'SAE J2954, IPT-Dynamic, CCS2',
    curbWeightKg: 1950,
  });

  const openAdd = () => {
    setEditing(null);
    setError(null);
    setForm({
      vehicleName: '',
      manufacturer: '',
      model: '',
      category: 'Electric Car',
      registrationId: '',
      batteryCapacityKwh: 75,
      currentBatteryPct: 45,
      maxChargingPowerKw: 120,
      wirelessCompatibility: 'dynamic_and_static',
      supportedStandards: 'SAE J2954, IPT-Dynamic, CCS2',
      curbWeightKg: 1950,
    });
    setShowForm(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setError(null);
    setForm({
      vehicleName: v.vehicleName,
      manufacturer: v.manufacturer,
      model: v.model,
      category: v.category,
      registrationId: v.registrationId,
      batteryCapacityKwh: v.batteryCapacityKwh,
      currentBatteryPct: v.currentBatteryPct,
      maxChargingPowerKw: v.maxChargingPowerKw,
      wirelessCompatibility: v.wirelessCompatibility,
      supportedStandards: v.supportedStandards.join(', '),
      curbWeightKg: v.curbWeightKg,
    });
    setShowForm(true);
  };

  const saveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        ...form,
        batteryCapacityKwh: Number(form.batteryCapacityKwh),
        currentBatteryPct: Number(form.currentBatteryPct),
        maxChargingPowerKw: Number(form.maxChargingPowerKw),
        curbWeightKg: Number(form.curbWeightKg),
        supportedStandards: form.supportedStandards.split(',').map((s) => s.trim()).filter(Boolean),
      };

      if (editing) {
        await apiRequest(`/api/vehicles/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/vehicles', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowForm(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const deleteVehicle = async (v: Vehicle) => {
    if (!window.confirm(`Delete vehicle "${v.vehicleName}" (${v.registrationId})?`)) return;
    try {
      await apiRequest(`/api/vehicles/${v.id}`, { method: 'DELETE' });
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const inspectCompatibility = async (v: Vehicle) => {
    try {
      const data = await apiRequest<any>(`/api/vehicles/${v.id}/compatibility`);
      setCompatReport(data);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filtered = vehicles.filter((v) => {
    const matchesCat = !catFilter || v.category === catFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      v.vehicleName.toLowerCase().includes(q) ||
      v.manufacturer.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      v.registrationId.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Universal EV Fleet &amp; Compatibility</h2>
          <p className="text-sm text-slate-400">
            Register any EV category and verify wireless road/pad compatibility before charging.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm hover:opacity-95 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Register New EV
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by vehicle name, manufacturer, model, or registration ID..."
            className="w-full rounded-xl bg-slate-950/80 border border-slate-700 pl-10 pr-4 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl bg-slate-950/80 border border-slate-700 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
        >
          <option value="">All Vehicle Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Vehicle Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((v) => (
          <div key={v.id} className="glass-card glass-card-hover rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-display text-lg font-bold text-white">{v.vehicleName}</h3>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-cyan-500/25">
                    {v.registrationId}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {v.manufacturer} {v.model} • <span className="text-slate-200">{v.category}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => openEdit(v)}
                  title="Edit Vehicle"
                  className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-300 transition cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => deleteVehicle(v)}
                  title="Delete Vehicle"
                  className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:border-rose-400 hover:text-rose-300 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <CompatibilityBadge code={v.wirelessCompatibility} label={v.compatibilityLabel} />

            <AnimatedBatteryIndicator percentage={v.currentBatteryPct} label="Stored Battery Level" />

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                <div className="text-slate-400">Capacity</div>
                <div className="font-semibold text-white mt-0.5">{v.batteryCapacityKwh} kWh</div>
              </div>
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                <div className="text-slate-400">Max Power</div>
                <div className="font-semibold text-cyan-300 mt-0.5">{v.maxChargingPowerKw} kW</div>
              </div>
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                <div className="text-slate-400">Curb Weight</div>
                <div className="font-semibold text-white mt-0.5">{v.curbWeightKg} kg</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {v.supportedStandards.map((std) => (
                <span key={std} className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                  {std}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-800/80">
              <button
                onClick={() => inspectCompatibility(v)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/20 transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Check Station Compatibility
              </button>
              <button
                onClick={() => onStartChargingForVehicle(v.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/30 transition cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                Charge Vehicle
              </button>
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="glass-card rounded-2xl p-10 text-center text-slate-400">
          No vehicles match your filter. Click &ldquo;Register New EV&rdquo; to add an electric vehicle.
        </div>
      )}

      {/* Add / Edit Vehicle Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-card rounded-2xl w-full max-w-xl p-6 relative my-8">
            <button onClick={() => setShowForm(false)} className="absolute right-4 top-4 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-display text-xl font-bold text-white mb-4">
              {editing ? 'Update Electric Vehicle' : 'Register Electric Vehicle'}
            </h3>
            <form onSubmit={saveVehicle} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Vehicle Name</label>
                  <input
                    required
                    value={form.vehicleName}
                    onChange={(e) => setForm({ ...form, vehicleName: e.target.value })}
                    placeholder="e.g. City Commuter EV"
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Registration Identifier</label>
                  <input
                    required
                    disabled={!!editing}
                    value={form.registrationId}
                    onChange={(e) => setForm({ ...form, registrationId: e.target.value })}
                    placeholder="e.g. WC-EV-2099"
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Manufacturer</label>
                  <input
                    required
                    value={form.manufacturer}
                    onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                    placeholder="Tesla / Ather / Proterra"
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Model</label>
                  <input
                    required
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="Model Y / 450X"
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Vehicle Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as VehicleCategory })}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Wireless Compatibility</label>
                  <select
                    value={form.wirelessCompatibility}
                    onChange={(e) => setForm({ ...form, wirelessCompatibility: e.target.value as WirelessCompatibility })}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  >
                    {COMPAT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Battery Capacity (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    required
                    value={form.batteryCapacityKwh}
                    onChange={(e) => setForm({ ...form, batteryCapacityKwh: Number(e.target.value) })}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Current Battery (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={form.currentBatteryPct}
                    onChange={(e) => setForm({ ...form, currentBatteryPct: Number(e.target.value) })}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Max Charging Power (kW)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={form.maxChargingPowerKw}
                    onChange={(e) => setForm({ ...form, maxChargingPowerKw: Number(e.target.value) })}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Curb Weight (kg)</label>
                  <input
                    type="number"
                    min="10"
                    required
                    value={form.curbWeightKg}
                    onChange={(e) => setForm({ ...form, curbWeightKg: Number(e.target.value) })}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Supported Charging Standards (comma-separated)</label>
                <input
                  value={form.supportedStandards}
                  onChange={(e) => setForm({ ...form, supportedStandards: e.target.value })}
                  placeholder="SAE J2954, IPT-Dynamic, CCS2"
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3 py-2 text-xs text-rose-200">{error}</div>
              )}
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold cursor-pointer">
                  {editing ? 'Save Changes' : 'Register EV'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Compatibility Matrix Modal */}
      {compatReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-card rounded-2xl w-full max-w-2xl p-6 relative max-h-[85vh] overflow-y-auto">
            <button onClick={() => setCompatReport(null)} className="absolute right-4 top-4 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-display text-xl font-bold text-white mb-1">
              Hardware Compatibility Report — {compatReport.vehicleCompatibility.vehicleName}
            </h3>
            <p className="text-xs text-slate-400 mb-4">{compatReport.vehicleCompatibility.advisory}</p>

            <div className="mb-4">
              <CompatibilityBadge
                code={compatReport.vehicleCompatibility.wirelessCompatibilityCode}
                label={compatReport.vehicleCompatibility.compatibilityStatus}
              />
            </div>

            <div className="space-y-2.5">
              {compatReport.stationMatrix.map((st: any) => (
                <div
                  key={st.stationId}
                  className={`rounded-xl p-3.5 border flex items-start justify-between gap-3 ${
                    st.compatible
                      ? 'bg-emerald-500/5 border-emerald-500/25'
                      : 'bg-rose-500/5 border-rose-500/25'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      {st.compatible ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span className="font-semibold text-sm text-white">{st.stationName}</span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-300">
                        {st.chargingMode.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{st.reason}</p>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className={st.compatible ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                      {st.compatible ? `${st.effectiveMaxPowerKw} kW` : 'Blocked'}
                    </div>
                    <div className="text-slate-500">{st.availableSlots} slots</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
