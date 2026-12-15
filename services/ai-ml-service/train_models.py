"""
WireCharge AI - Synthetic Dataset Generator & Scikit-learn Model Trainer
========================================================================
Generates clearly labeled synthetic EV energy datasets grounded in vehicle
aerodynamic/rolling-resistance physics and urban grid load profiles, trains
three Scikit-learn regression models, evaluates accuracy metrics, and exports
the serialized model artifacts for the FastAPI inference service.
"""

from __future__ import annotations

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
MODEL_DIR = BASE_DIR / "models"
DATA_DIR.mkdir(parents=True, exist_ok=True)
MODEL_DIR.mkdir(parents=True, exist_ok=True)

VEHICLE_CATEGORIES = [
    "Electric Car",
    "Electric Bike",
    "Electric Scooter",
    "Electric Bus",
    "Electric Van",
    "Commercial EV",
]

DRIVING_CONDITIONS = ["city", "highway", "mixed", "eco", "uphill", "rain_cold"]

# Base kWh/km efficiency factor by category (realistic reference baseline)
CATEGORY_BASE_KWH_PER_KM = {
    "Electric Scooter": 0.025,
    "Electric Bike": 0.032,
    "Electric Car": 0.165,
    "Electric Van": 0.290,
    "Electric Bus": 1.150,
    "Commercial EV": 0.920,
}

CONDITION_MULTIPLIER = {
    "eco": 0.86,
    "city": 0.98,
    "mixed": 1.05,
    "highway": 1.22,
    "uphill": 1.38,
    "rain_cold": 1.28,
}


def generate_consumption_dataset(n_samples: int = 3500, seed: int = 42) -> pd.DataFrame:
    """Create documented synthetic dataset for EV battery consumption prediction."""
    rng = np.random.default_rng(seed)
    rows = []

    for _ in range(n_samples):
        cat = rng.choice(VEHICLE_CATEGORIES, p=[0.38, 0.12, 0.12, 0.10, 0.16, 0.12])
        cond = rng.choice(DRIVING_CONDITIONS)

        if cat == "Electric Scooter":
            weight = rng.uniform(16, 38)
            cap = rng.uniform(0.6, 2.5)
            speed = rng.uniform(15, 45)
            dist = rng.uniform(2, 40)
        elif cat == "Electric Bike":
            weight = rng.uniform(22, 190)
            cap = rng.uniform(0.8, 6.5)
            speed = rng.uniform(20, 75)
            dist = rng.uniform(5, 90)
        elif cat == "Electric Car":
            weight = rng.uniform(1450, 2450)
            cap = rng.uniform(42, 105)
            speed = rng.uniform(25, 135)
            dist = rng.uniform(10, 420)
        elif cat == "Electric Van":
            weight = rng.uniform(2300, 3600)
            cap = rng.uniform(65, 130)
            speed = rng.uniform(25, 110)
            dist = rng.uniform(15, 300)
        elif cat == "Electric Bus":
            weight = rng.uniform(11000, 18500)
            cap = rng.uniform(250, 520)
            speed = rng.uniform(18, 85)
            dist = rng.uniform(20, 280)
        else:  # Commercial EV
            weight = rng.uniform(5500, 16000)
            cap = rng.uniform(150, 450)
            speed = rng.uniform(25, 95)
            dist = rng.uniform(20, 350)

        base_rate = CATEGORY_BASE_KWH_PER_KM[cat]
        cond_mult = CONDITION_MULTIPLIER[cond]
        # Aerodynamic drag rises nonlinearly with speed above 60 km/h
        speed_factor = 0.85 + 0.0022 * speed + 0.000032 * max(0.0, speed - 55.0) ** 2
        weight_factor = 1.0 + 0.08 * ((weight - 1500.0) / 5000.0)
        weight_factor = max(0.75, weight_factor)

        kwh_consumed = dist * base_rate * cond_mult * speed_factor * weight_factor
        kwh_consumed *= rng.normal(1.0, 0.045)  # Realistic sensor/traffic variance
        kwh_consumed = max(0.05, round(float(kwh_consumed), 3))

        rows.append(
            {
                "distance_km": round(float(dist), 2),
                "vehicle_category": cat,
                "vehicle_weight_kg": round(float(weight), 1),
                "avg_speed_kmh": round(float(speed), 1),
                "driving_condition": cond,
                "battery_capacity_kwh": round(float(cap), 2),
                "energy_consumed_kwh": kwh_consumed,
                "is_synthetic": True,
            }
        )

    df = pd.DataFrame(rows)
    df.to_csv(DATA_DIR / "ev_consumption_synthetic.csv", index=False)
    return df


def generate_demand_dataset(n_days: int = 180, seed: int = 42) -> pd.DataFrame:
    """Create documented synthetic hourly station energy demand time-series."""
    rng = np.random.default_rng(seed)
    rows = []

    for day in range(n_days):
        day_of_week = day % 7  # 0=Mon .. 6=Sun
        is_weekend = 1 if day_of_week >= 5 else 0
        month = (day // 30) % 12 + 1
        ambient_temp_c = 18.0 + 10.0 * np.sin(2 * np.pi * day / 365.0) + rng.normal(0, 2.5)
        active_evs_index = 1.0 + 0.0018 * day  # Fleet growth trend

        for hour in range(24):
            # Morning commute peak (8-10) & evening peak (17-21)
            morning_peak = 320.0 * np.exp(-0.5 * ((hour - 9.0) / 2.1) ** 2)
            evening_peak = 520.0 * np.exp(-0.5 * ((hour - 18.5) / 2.6) ** 2)
            midday_commercial = 210.0 * np.exp(-0.5 * ((hour - 13.5) / 2.5) ** 2)
            base_load = 140.0

            weekend_adj = 0.84 if is_weekend else 1.04
            temp_adj = 1.0 + 0.008 * abs(ambient_temp_c - 20.0)
            demand_kwh = (
                (base_load + morning_peak + evening_peak + midday_commercial)
                * weekend_adj
                * temp_adj
                * active_evs_index
                + rng.normal(0, 28.0)
            )
            demand_kwh = max(60.0, round(float(demand_kwh), 2))

            rows.append(
                {
                    "hour": hour,
                    "day_of_week": day_of_week,
                    "is_weekend": is_weekend,
                    "month": month,
                    "ambient_temp_c": round(float(ambient_temp_c), 1),
                    "fleet_growth_index": round(float(active_evs_index), 4),
                    "demand_kwh": demand_kwh,
                    "is_synthetic": True,
                }
            )

    df = pd.DataFrame(rows)
    df.to_csv(DATA_DIR / "energy_demand_synthetic.csv", index=False)
    return df


def generate_cost_dataset(n_samples: int = 2500, seed: int = 42) -> pd.DataFrame:
    """Create documented synthetic charging cost dataset including dynamic/static efficiency losses."""
    rng = np.random.default_rng(seed)
    modes = ["dynamic_wireless", "static_wireless", "conventional"]
    mode_loss = {"dynamic_wireless": 1.13, "static_wireless": 1.08, "conventional": 1.03}
    rows = []

    for _ in range(n_samples):
        energy_kwh = rng.uniform(2.0, 180.0)
        tariff = rng.uniform(0.14, 0.52)
        duration_min = rng.uniform(8.0, 240.0)
        mode = rng.choice(modes)
        grid_demand_fee = 0.015 * duration_min if tariff > 0.35 else 0.005 * duration_min

        total_cost = energy_kwh * tariff * mode_loss[mode] + grid_demand_fee
        total_cost *= rng.normal(1.0, 0.02)
        rows.append(
            {
                "energy_kwh": round(float(energy_kwh), 2),
                "tariff_per_kwh": round(float(tariff), 3),
                "duration_min": round(float(duration_min), 1),
                "charging_mode": mode,
                "estimated_cost_usd": round(max(0.25, float(total_cost)), 2),
                "is_synthetic": True,
            }
        )

    df = pd.DataFrame(rows)
    df.to_csv(DATA_DIR / "charging_cost_synthetic.csv", index=False)
    return df


def train_and_save_all() -> dict:
    """Train all three Scikit-learn pipelines and save metrics."""
    print("[Train] Generating synthetic datasets...")
    df_cons = generate_consumption_dataset()
    df_dem = generate_demand_dataset()
    df_cost = generate_cost_dataset()

    # 1. Battery Consumption Model (RandomForestRegressor)
    X_c = df_cons[
        [
            "distance_km",
            "vehicle_category",
            "vehicle_weight_kg",
            "avg_speed_kmh",
            "driving_condition",
            "battery_capacity_kwh",
        ]
    ]
    y_c = df_cons["energy_consumed_kwh"]
    Xc_train, Xc_test, yc_train, yc_test = train_test_split(X_c, y_c, test_size=0.2, random_state=42)

    cons_pre = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore"), ["vehicle_category", "driving_condition"]),
            ("num", StandardScaler(), ["distance_km", "vehicle_weight_kg", "avg_speed_kmh", "battery_capacity_kwh"]),
        ]
    )
    cons_pipe = Pipeline(
        steps=[
            ("preprocessor", cons_pre),
            ("regressor", RandomForestRegressor(n_estimators=140, max_depth=16, random_state=42, n_jobs=-1)),
        ]
    )
    cons_pipe.fit(Xc_train, yc_train)
    yc_pred = cons_pipe.predict(Xc_test)
    cons_metrics = {
        "algorithm": "RandomForestRegressor",
        "dataset": "data/ev_consumption_synthetic.csv",
        "samples": len(df_cons),
        "r2": round(float(r2_score(yc_test, yc_pred)), 4),
        "mae_kwh": round(float(mean_absolute_error(yc_test, yc_pred)), 3),
        "rmse_kwh": round(float(root_mean_squared_error(yc_test, yc_pred)), 3),
    }
    joblib.dump(cons_pipe, MODEL_DIR / "consumption_model.joblib")

    # 2. Energy Demand Forecasting Model (GradientBoostingRegressor)
    X_d = df_dem[["hour", "day_of_week", "is_weekend", "month", "ambient_temp_c", "fleet_growth_index"]]
    y_d = df_dem["demand_kwh"]
    Xd_train, Xd_test, yd_train, yd_test = train_test_split(X_d, y_d, test_size=0.2, random_state=42)

    dem_pipe = Pipeline(
        steps=[
            ("scaler", StandardScaler()),
            ("regressor", GradientBoostingRegressor(n_estimators=160, learning_rate=0.07, max_depth=4, random_state=42)),
        ]
    )
    dem_pipe.fit(Xd_train, yd_train)
    yd_pred = dem_pipe.predict(Xd_test)
    dem_metrics = {
        "algorithm": "GradientBoostingRegressor",
        "dataset": "data/energy_demand_synthetic.csv",
        "samples": len(df_dem),
        "r2": round(float(r2_score(yd_test, yd_pred)), 4),
        "mae_kwh": round(float(mean_absolute_error(yd_test, yd_pred)), 2),
        "rmse_kwh": round(float(root_mean_squared_error(yd_test, yd_pred)), 2),
    }
    joblib.dump(dem_pipe, MODEL_DIR / "demand_model.joblib")

    # 3. Charging Cost Prediction Model (Ridge Regression with Interaction Preprocessing)
    X_cost = df_cost[["energy_kwh", "tariff_per_kwh", "duration_min", "charging_mode"]]
    y_cost = df_cost["estimated_cost_usd"]
    Xcost_train, Xcost_test, ycost_train, ycost_test = train_test_split(X_cost, y_cost, test_size=0.2, random_state=42)

    cost_pre = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore"), ["charging_mode"]),
            ("num", StandardScaler(), ["energy_kwh", "tariff_per_kwh", "duration_min"]),
        ]
    )
    cost_pipe = Pipeline(
        steps=[
            ("preprocessor", cost_pre),
            ("regressor", Ridge(alpha=1.0)),
        ]
    )
    cost_pipe.fit(Xcost_train, ycost_train)
    ycost_pred = cost_pipe.predict(Xcost_test)
    cost_metrics = {
        "algorithm": "RidgeRegression",
        "dataset": "data/charging_cost_synthetic.csv",
        "samples": len(df_cost),
        "r2": round(float(r2_score(ycost_test, ycost_pred)), 4),
        "mae_usd": round(float(mean_absolute_error(ycost_test, ycost_pred)), 3),
        "rmse_usd": round(float(root_mean_squared_error(ycost_test, ycost_pred)), 3),
    }
    joblib.dump(cost_pipe, MODEL_DIR / "cost_model.joblib")

    metrics_bundle = {
        "data_provenance": "Documented physics-informed synthetic datasets (clearly labeled synthetic; not live field meter readings)",
        "models": {
            "battery_consumption": cons_metrics,
            "energy_demand_forecast": dem_metrics,
            "charging_cost_prediction": cost_metrics,
        },
    }
    (MODEL_DIR / "metrics.json").write_text(json.dumps(metrics_bundle, indent=2), encoding="utf-8")
    print("[Train] Models saved successfully:", json.dumps(metrics_bundle, indent=2))
    return metrics_bundle


if __name__ == "__main__":
    train_and_save_all()
