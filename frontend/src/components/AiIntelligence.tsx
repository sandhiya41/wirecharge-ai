import React, { useEffect, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { BrainCircuit, Sparkles, TrendingUp, DollarSign, Compass, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types';

interface AiIntelligenceProps {
  vehicles: Vehicle[];
  onSelectStationAndCharge: (vehicleId: string) => void;
}

export const AiIntelligence: React.FC<AiIntelligenceProps> = ({ vehicles, onSelectStationAndCharge }) => {
  const [metrics, setMetrics] = useState<any | null>(null);
  const [aiOffline, setAiOffline] = useState(false);

  // 1. Consumption Prediction State
  const [consForm, setConsForm] = useState({
    distance_km: 120,
    vehicle_category: 'Electric Car',
    vehicle_weight_kg: 1950,
    avg_speed_kmh: 88,
    driving_condition: 'highway',
    battery_capacity_kwh: 82,
    current_battery_pct: 75,
  });
  const [consResult, setConsResult] = useState<any | null>(null);

  // 2. Demand Forecast State
  const [forecastData, setForecastData] = useState<any | null>(null);
  const [ambientTemp, setAmbientTemp] = useState(21);

  // 3. Cost Prediction State
  const [costForm, setCostForm] = useState({
    energy_kwh: 45,
    tariff_per_kwh: 0.28,
    duration_min: 38,
    charging_mode: 'static_wireless',
  });
  const [costResult, setCostResult] = useState<any | null>(null);

  // 4. Intelligent Recommendation State
  const [recVehicleId, setRecVehicleId] = useState(vehicles[0]?.id || '');
  const [tripKm, setTripKm] = useState(65);
  const [targetSoc, setTargetSoc] = useState(85);
  const [urgency, setUrgency] = useState<'low' | 'normal' | 'urgent'>('normal');
  const [recResult, setRecResult] = useState<any | null>(null);

  const loadDemand = async (temp = ambientTemp) => {
    try {
      const data = await apiRequest<any>(`/api/ai/forecast-demand?hours=24&ambient_temp_c=${temp}`);
      setForecastData(data);
      setAiOffline(false);
    } catch {
      setAiOffline(true);
    }
  };

  useEffect(() => {
    apiRequest<any>('/api/ai/metrics')
      .then((m) => { setMetrics(m); setAiOffline(false); })
      .catch(() => setAiOffline(true));
    loadDemand(21);
  }, []);

  const runConsumption = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = await apiRequest<any>('/api/ai/predict-consumption', {
        method: 'POST',
        body: JSON.stringify(consForm),
      });
      setConsResult(data);
      setAiOffline(false);
    } catch {
      setAiOffline(true);
    }
  };

  const runCost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = await apiRequest<any>('/api/ai/predict-cost', {
        method: 'POST',
        body: JSON.stringify(costForm),
      });
      setCostResult(data);
      setAiOffline(false);
    } catch {
      setAiOffline(true);
    }
  };

  const runRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recVehicleId) return;
    try {
      const data = await apiRequest<any>('/api/ai/recommend', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: recVehicleId,
          tripDistanceKm: Number(tripKm),
          targetBatteryPct: Number(targetSoc),
          urgency,
        }),
      });
      setRecResult(data);
      setAiOffline(false);
    } catch {
      setAiOffline(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-cyan-400" />
            AI/ML Energy Intelligence Studio
          </h2>
          <p className="text-sm text-slate-400">
            Python FastAPI &amp; Scikit-learn regression models trained on documented physics-informed synthetic datasets.
          </p>
        </div>
        <span className="self-start text-[11px] font-mono px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
          Scikit-Learn • Synthetic Training Data
        </span>
      </div>

      {aiOffline && (
        <div className="glass-card rounded-2xl p-4 border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          Python AI/ML microservice (port 8001) is currently unreachable. Start `services/ai-ml-service` to run live Scikit-learn predictions.
        </div>
      )}

      {/* Trained Model Metrics Banner */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { name: 'Battery Consumption Model', m: metrics.models.battery_consumption, unit: 'kWh' },
            { name: '24h Grid Demand Forecast', m: metrics.models.energy_demand_forecast, unit: 'kWh' },
            { name: 'Charging Cost Predictor', m: metrics.models.charging_cost_prediction, unit: 'USD' },
          ].map((item) => (
            <div key={item.name} className="glass-card rounded-2xl p-4">
              <div className="text-xs text-slate-400">{item.name}</div>
              <div className="font-display font-bold text-cyan-300 text-sm mt-0.5">{item.m.algorithm}</div>
              <div className="flex items-center gap-4 mt-2 text-xs text-slate-300">
                <span>R²: <strong className="text-emerald-300">{item.m.r2}</strong></span>
                <span>Samples: <strong>{item.m.samples}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Row 1: Consumption Predictor & Intelligent Recommender */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Battery Consumption Prediction */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            Battery Consumption Prediction (RandomForest)
          </h3>
          <form onSubmit={runConsumption} className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Vehicle Category</label>
              <select
                value={consForm.vehicle_category}
                onChange={(e) => setConsForm({ ...consForm, vehicle_category: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              >
                {['Electric Car', 'Electric Bike', 'Electric Scooter', 'Electric Bus', 'Electric Van', 'Commercial EV'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Driving Condition</label>
              <select
                value={consForm.driving_condition}
                onChange={(e) => setConsForm({ ...consForm, driving_condition: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              >
                {['eco', 'city', 'mixed', 'highway', 'uphill', 'rain_cold'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Distance (km)</label>
              <input
                type="number"
                value={consForm.distance_km}
                onChange={(e) => setConsForm({ ...consForm, distance_km: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Avg Speed (km/h)</label>
              <input
                type="number"
                value={consForm.avg_speed_kmh}
                onChange={(e) => setConsForm({ ...consForm, avg_speed_kmh: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Vehicle Weight (kg)</label>
              <input
                type="number"
                value={consForm.vehicle_weight_kg}
                onChange={(e) => setConsForm({ ...consForm, vehicle_weight_kg: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Battery Capacity (kWh)</label>
              <input
                type="number"
                value={consForm.battery_capacity_kwh}
                onChange={(e) => setConsForm({ ...consForm, battery_capacity_kwh: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              className="col-span-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Predict Trip Consumption
            </button>
          </form>

          {consResult && (
            <div className="rounded-xl bg-slate-950/75 border border-cyan-500/30 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-slate-400">Predicted Energy</div>
                <div className="text-lg font-bold text-cyan-300">{consResult.predicted_energy_kwh} kWh</div>
              </div>
              <div>
                <div className="text-slate-400">Battery Drop</div>
                <div className="text-lg font-bold text-amber-300">-{consResult.battery_drop_pct}%</div>
              </div>
              <div>
                <div className="text-slate-400">Remaining SoC</div>
                <div className="text-lg font-bold text-emerald-300">{consResult.projected_remaining_soc_pct}%</div>
              </div>
              <div>
                <div className="text-slate-400">Efficiency</div>
                <div className="text-lg font-bold text-white">{consResult.efficiency_wh_per_km} Wh/km</div>
              </div>
            </div>
          )}
        </div>

        {/* Intelligent Charging Recommendation */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display font-semibold text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-400" />
            Compatibility-Aware Charging Recommendation
          </h3>
          <form onSubmit={runRecommend} className="grid grid-cols-2 gap-3 text-xs">
            <div className="col-span-2">
              <label className="text-slate-400 block mb-1">Select Registered EV</label>
              <select
                value={recVehicleId}
                onChange={(e) => setRecVehicleId(e.target.value)}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicleName} — {v.compatibilityLabel} ({v.currentBatteryPct.toFixed(0)}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Upcoming Trip (km)</label>
              <input
                type="number"
                value={tripKm}
                onChange={(e) => setTripKm(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Target Battery (%)</label>
              <input
                type="number"
                min="20"
                max="100"
                value={targetSoc}
                onChange={(e) => setTargetSoc(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div className="col-span-2">
              <label className="text-slate-400 block mb-1">Charging Priority</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as any)}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              >
                <option value="low">Cost Saver (Lowest Tariff)</option>
                <option value="normal">Balanced (Speed + Cost + Convenience)</option>
                <option value="urgent">Urgent (Fastest Compatible Output)</option>
              </select>
            </div>
            <button
              type="submit"
              className="col-span-2 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-bold text-xs hover:bg-emerald-500/30 cursor-pointer"
            >
              Get AI Charging Recommendation
            </button>
          </form>

          {recResult && (
            <div className="rounded-xl bg-slate-950/75 border border-emerald-500/30 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Recommended: {recResult.recommended_mode.replace('_', ' ')}
                </span>
                <span className="text-slate-300">{recResult.compatibility_status}</span>
              </div>
              <p className="text-slate-400">{recResult.rationale}</p>
              {recResult.best_station && (
                <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">{recResult.best_station.station_name}</div>
                    <div className="text-slate-400">
                      {recResult.best_station.effective_power_kw} kW • ~{recResult.best_station.estimated_duration_min} min • Est. ${recResult.best_station.estimated_cost_usd}
                    </div>
                  </div>
                  <button
                    onClick={() => onSelectStationAndCharge(recVehicleId)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                  >
                    Charge Now
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Energy Demand Forecasting & Cost Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                24-Hour Grid Energy Demand Forecast (GradientBoosting)
              </h3>
              {forecastData && (
                <p className="text-xs text-slate-400 mt-0.5">
                  Peak: <strong className="text-amber-300">{forecastData.peak_window.label}</strong> ({forecastData.peak_window.predicted_demand_kwh} kWh) • Best Off-Peak: <strong className="text-emerald-300">{forecastData.optimal_offpeak_window.label}</strong>
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Temp °C:</span>
              <input
                type="number"
                value={ambientTemp}
                onChange={(e) => setAmbientTemp(Number(e.target.value))}
                className="w-16 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-white"
              />
              <button
                onClick={() => loadDemand(ambientTemp)}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/35 text-cyan-200 cursor-pointer"
              >
                Forecast
              </button>
            </div>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecastData?.forecast || []}>
                <defs>
                  <linearGradient id="demGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00ff9d" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#00ff9d" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#091326', borderColor: '#00ff9d44', borderRadius: 12 }} />
                <Area type="monotone" dataKey="predicted_demand_kwh" stroke="#00ff9d" fill="url(#demGrad)" name="Predicted Demand (kWh)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Charging Cost Prediction */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display font-semibold text-white flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-amber-300" />
            Charging Cost Prediction (Ridge)
          </h3>
          <form onSubmit={runCost} className="space-y-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Energy Required (kWh)</label>
              <input
                type="number"
                step="0.5"
                value={costForm.energy_kwh}
                onChange={(e) => setCostForm({ ...costForm, energy_kwh: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Electricity Tariff ($/kWh)</label>
              <input
                type="number"
                step="0.01"
                value={costForm.tariff_per_kwh}
                onChange={(e) => setCostForm({ ...costForm, tariff_per_kwh: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Duration (minutes)</label>
              <input
                type="number"
                value={costForm.duration_min}
                onChange={(e) => setCostForm({ ...costForm, duration_min: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Charging Mode</label>
              <select
                value={costForm.charging_mode}
                onChange={(e) => setCostForm({ ...costForm, charging_mode: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              >
                <option value="dynamic_wireless">Dynamic Wireless</option>
                <option value="static_wireless">Static Wireless</option>
                <option value="conventional">Conventional</option>
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold cursor-pointer">
              Estimate Cost
            </button>
          </form>

          {costResult && (
            <div className="rounded-xl bg-slate-950/75 border border-amber-500/30 p-3.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Estimated Total:</span>
                <span className="text-lg font-bold text-amber-300">${costResult.estimated_cost_usd}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Effective Rate:</span>
                <span className="text-white">${costResult.effective_rate_per_kwh}/kWh</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Off-Peak Savings Potential:</span>
                <span className="text-emerald-300">-${costResult.offpeak_potential_savings_usd}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
