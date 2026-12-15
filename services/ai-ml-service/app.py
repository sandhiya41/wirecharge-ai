"""
WireCharge AI - Python FastAPI AI/ML Energy Intelligence Service
================================================================
Serves trained Scikit-learn models for:
  1. Battery consumption prediction
  2. 24-hour energy demand forecasting
  3. Charging cost prediction
  4. Compatibility-aware intelligent charging recommendations
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Literal, Optional

import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from train_models import MODEL_DIR, train_and_save_all

app = FastAPI(
    title="WireCharge AI - ML Energy Intelligence Service",
    version="1.0.0",
    description="Scikit-learn powered battery consumption, demand forecasting, cost prediction, and charging recommendation microservice.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def ensure_models_loaded():
    required = [
        MODEL_DIR / "consumption_model.joblib",
        MODEL_DIR / "demand_model.joblib",
        MODEL_DIR / "cost_model.joblib",
        MODEL_DIR / "metrics.json",
    ]
    if not all(p.exists() for p in required):
        train_and_save_all()
    return {
        "consumption": joblib.load(MODEL_DIR / "consumption_model.joblib"),
        "demand": joblib.load(MODEL_DIR / "demand_model.joblib"),
        "cost": joblib.load(MODEL_DIR / "cost_model.joblib"),
        "metrics": json.loads((MODEL_DIR / "metrics.json").read_text(encoding="utf-8")),
    }


MODELS = ensure_models_loaded()


class ConsumptionRequest(BaseModel):
    distance_km: float = Field(..., gt=0, le=2000)
    vehicle_category: Literal[
        "Electric Car",
        "Electric Bike",
        "Electric Scooter",
        "Electric Bus",
        "Electric Van",
        "Commercial EV",
    ]
    vehicle_weight_kg: float = Field(..., gt=5, le=35000)
    avg_speed_kmh: float = Field(..., gt=1, le=220)
    driving_condition: Literal["city", "highway", "mixed", "eco", "uphill", "rain_cold"] = "mixed"
    battery_capacity_kwh: float = Field(..., gt=0.2, le=1000)
    current_battery_pct: float = Field(default=75.0, ge=0, le=100)


class CostRequest(BaseModel):
    energy_kwh: float = Field(..., gt=0.1, le=1000)
    tariff_per_kwh: float = Field(..., gt=0.01, le=3.0)
    duration_min: float = Field(..., gt=1, le=1440)
    charging_mode: Literal["dynamic_wireless", "static_wireless", "conventional"] = "static_wireless"


class StationCandidate(BaseModel):
    id: str
    name: str
    city: str
    charging_mode: Literal["dynamic_wireless", "static_wireless", "conventional"]
    max_power_kw: float
    tariff_per_kwh: float
    available_slots: int
    supported_categories: list[str]
    status: str = "online"


class RecommendationRequest(BaseModel):
    vehicle_category: str
    battery_capacity_kwh: float = Field(..., gt=0.2)
    current_battery_pct: float = Field(..., ge=0, le=100)
    target_battery_pct: float = Field(default=85.0, ge=10, le=100)
    max_charging_power_kw: float = Field(..., gt=0.2)
    wireless_compatibility: Literal[
        "dynamic_and_static",
        "static_only",
        "conventional_only",
        "unknown",
    ]
    trip_distance_km: float = Field(default=45.0, ge=1)
    urgency: Literal["low", "normal", "urgent"] = "normal"
    stations: list[StationCandidate] = Field(default_factory=list)


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "wirecharge-ai-ml-service",
        "models_loaded": True,
        "data_provenance": MODELS["metrics"]["data_provenance"],
    }


@app.get("/api/ai/model-metrics")
def get_model_metrics():
    return MODELS["metrics"]


@app.post("/api/ai/predict-consumption")
def predict_consumption(req: ConsumptionRequest):
    df = pd.DataFrame(
        [
            {
                "distance_km": req.distance_km,
                "vehicle_category": req.vehicle_category,
                "vehicle_weight_kg": req.vehicle_weight_kg,
                "avg_speed_kmh": req.avg_speed_kmh,
                "driving_condition": req.driving_condition,
                "battery_capacity_kwh": req.battery_capacity_kwh,
            }
        ]
    )
    predicted_kwh = float(MODELS["consumption"].predict(df)[0])
    predicted_kwh = max(0.05, round(predicted_kwh, 2))
    battery_drop_pct = round((predicted_kwh / req.battery_capacity_kwh) * 100.0, 1)
    projected_soc = round(max(0.0, req.current_battery_pct - battery_drop_pct), 1)
    efficiency_wh_per_km = round((predicted_kwh * 1000.0) / req.distance_km, 1)

    return {
        "predicted_energy_kwh": predicted_kwh,
        "battery_drop_pct": battery_drop_pct,
        "projected_remaining_soc_pct": projected_soc,
        "efficiency_wh_per_km": efficiency_wh_per_km,
        "charging_needed": projected_soc < 22.0,
        "model_info": MODELS["metrics"]["models"]["battery_consumption"],
        "is_simulated_ml": True,
    }


@app.get("/api/ai/forecast-demand")
def forecast_demand(hours: int = 24, ambient_temp_c: float = 21.0, day_offset: int = 0):
    hours = max(6, min(48, hours))
    now = datetime.now() + timedelta(days=day_offset)
    rows = []
    timestamps = []
    for h in range(hours):
        ts = now + timedelta(hours=h)
        dow = ts.weekday()
        rows.append(
            {
                "hour": ts.hour,
                "day_of_week": dow,
                "is_weekend": 1 if dow >= 5 else 0,
                "month": ts.month,
                "ambient_temp_c": ambient_temp_c,
                "fleet_growth_index": 1.32,
            }
        )
        timestamps.append(ts.strftime("%H:%M"))

    df = pd.DataFrame(rows)
    preds = MODELS["demand"].predict(df)

    forecast_points = []
    for idx, val in enumerate(preds):
        demand_kwh = round(max(50.0, float(val)), 1)
        tariff_tier = "peak" if demand_kwh > 580 else ("mid" if demand_kwh > 360 else "off-peak")
        forecast_points.append(
            {
                "label": timestamps[idx],
                "hour": rows[idx]["hour"],
                "predicted_demand_kwh": demand_kwh,
                "tariff_tier": tariff_tier,
                "recommended_grid_reserve_kw": round(demand_kwh * 1.15, 1),
            }
        )

    peak_point = max(forecast_points, key=lambda p: p["predicted_demand_kwh"])
    low_point = min(forecast_points, key=lambda p: p["predicted_demand_kwh"])

    return {
        "horizon_hours": hours,
        "forecast": forecast_points,
        "peak_window": peak_point,
        "optimal_offpeak_window": low_point,
        "model_info": MODELS["metrics"]["models"]["energy_demand_forecast"],
        "is_simulated_ml": True,
    }


@app.post("/api/ai/predict-cost")
def predict_cost(req: CostRequest):
    df = pd.DataFrame(
        [
            {
                "energy_kwh": req.energy_kwh,
                "tariff_per_kwh": req.tariff_per_kwh,
                "duration_min": req.duration_min,
                "charging_mode": req.charging_mode,
            }
        ]
    )
    ml_cost = float(MODELS["cost"].predict(df)[0])
    # Guard against linear extrapolation edge on very small kWh
    baseline_cost = req.energy_kwh * req.tariff_per_kwh
    estimated_cost = round(max(baseline_cost * 0.95, ml_cost), 2)
    offpeak_savings = round(estimated_cost * 0.24, 2)

    return {
        "estimated_cost_usd": estimated_cost,
        "effective_rate_per_kwh": round(estimated_cost / req.energy_kwh, 3),
        "offpeak_potential_savings_usd": offpeak_savings,
        "model_info": MODELS["metrics"]["models"]["charging_cost_prediction"],
        "is_simulated_ml": True,
    }


def _is_mode_compatible(wireless_compat: str, mode: str) -> bool:
    if wireless_compat == "dynamic_and_static":
        return True
    if wireless_compat == "static_only":
        return mode in ("static_wireless", "conventional")
    if wireless_compat == "conventional_only":
        return mode == "conventional"
    return mode == "conventional"  # 'unknown' defaults safely to conventional verification


@app.post("/api/ai/recommend")
def recommend_charging(req: RecommendationRequest):
    energy_needed_kwh = max(
        0.5,
        round(
            req.battery_capacity_kwh * max(0.05, (req.target_battery_pct - req.current_battery_pct) / 100.0),
            2,
        ),
    )

    # Filter compatible stations
    compatible_stations = []
    for st in req.stations:
        if st.status != "online" or st.available_slots <= 0:
            continue
        if req.vehicle_category not in st.supported_categories:
            continue
        if not _is_mode_compatible(req.wireless_compatibility, st.charging_mode):
            continue

        effective_kw = min(req.max_charging_power_kw, st.max_power_kw)
        eff_factor = {"dynamic_wireless": 0.87, "static_wireless": 0.91, "conventional": 0.95}[st.charging_mode]
        duration_min = round((energy_needed_kwh / max(1.0, effective_kw * eff_factor)) * 60.0, 1)

        cost_df = pd.DataFrame(
            [
                {
                    "energy_kwh": energy_needed_kwh,
                    "tariff_per_kwh": st.tariff_per_kwh,
                    "duration_min": duration_min,
                    "charging_mode": st.charging_mode,
                }
            ]
        )
        est_cost = round(max(0.25, float(MODELS["cost"].predict(cost_df)[0])), 2)

        # Intelligent scoring balancing urgency, cost, and wireless convenience
        speed_score = min(100.0, effective_kw * 0.8)
        cost_score = max(0.0, 100.0 - est_cost * 2.5)
        convenience_bonus = 22.0 if st.charging_mode == "dynamic_wireless" else (14.0 if st.charging_mode == "static_wireless" else 6.0)

        if req.urgency == "urgent":
            score = speed_score * 0.6 + convenience_bonus + cost_score * 0.15
        elif req.urgency == "low":
            score = cost_score * 0.55 + speed_score * 0.25 + convenience_bonus
        else:
            score = speed_score * 0.4 + cost_score * 0.35 + convenience_bonus

        compatible_stations.append(
            {
                "station_id": st.id,
                "station_name": st.name,
                "city": st.city,
                "charging_mode": st.charging_mode,
                "effective_power_kw": round(effective_kw, 1),
                "estimated_duration_min": duration_min,
                "estimated_cost_usd": est_cost,
                "available_slots": st.available_slots,
                "score": round(score, 1),
            }
        )

    compatible_stations.sort(key=lambda x: x["score"], reverse=True)

    # Determine recommended mode
    if req.wireless_compatibility == "dynamic_and_static":
        recommended_mode = "dynamic_wireless" if req.trip_distance_km > 60 or req.urgency == "urgent" else "static_wireless"
        compat_label = "Dynamic wireless charging compatible"
    elif req.wireless_compatibility == "static_only":
        recommended_mode = "static_wireless"
        compat_label = "Static wireless charging compatible"
    elif req.wireless_compatibility == "conventional_only":
        recommended_mode = "conventional"
        compat_label = "Conventional charging only"
    else:
        recommended_mode = "conventional"
        compat_label = "Compatibility information unavailable"

    best = compatible_stations[0] if compatible_stations else None
    if best:
        recommended_mode = best["charging_mode"]

    return {
        "compatibility_status": compat_label,
        "recommended_mode": recommended_mode,
        "energy_needed_kwh": energy_needed_kwh,
        "best_station": best,
        "compatible_stations": compatible_stations[:5],
        "rationale": (
            f"Selected {recommended_mode.replace('_', ' ')} based on {compat_label}, "
            f"{energy_needed_kwh} kWh recharge requirement, and '{req.urgency}' priority."
        ),
        "is_simulated_ml": True,
    }
