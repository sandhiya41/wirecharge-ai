from fastapi.testclient import TestClient
from app import app

client = TestClient(app)


def test_health_and_metrics():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["models_loaded"] is True

    m = client.get("/api/ai/model-metrics")
    assert m.status_code == 200
    assert m.json()["models"]["battery_consumption"]["r2"] > 0.85


def test_consumption_prediction():
    res = client.post(
        "/api/ai/predict-consumption",
        json={
            "distance_km": 120,
            "vehicle_category": "Electric Car",
            "vehicle_weight_kg": 1950,
            "avg_speed_kmh": 90,
            "driving_condition": "highway",
            "battery_capacity_kwh": 82,
            "current_battery_pct": 78,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["predicted_energy_kwh"] > 10
    assert 0 <= body["projected_remaining_soc_pct"] <= 100


def test_demand_forecast():
    res = client.get("/api/ai/forecast-demand?hours=24")
    assert res.status_code == 200
    body = res.json()
    assert len(body["forecast"]) == 24


def test_cost_prediction_and_recommendation():
    cost = client.post(
        "/api/ai/predict-cost",
        json={
            "energy_kwh": 45,
            "tariff_per_kwh": 0.28,
            "duration_min": 35,
            "charging_mode": "static_wireless",
        },
    )
    assert cost.status_code == 200
    assert cost.json()["estimated_cost_usd"] > 5

    rec = client.post(
        "/api/ai/recommend",
        json={
            "vehicle_category": "Electric Car",
            "battery_capacity_kwh": 75,
            "current_battery_pct": 25,
            "target_battery_pct": 80,
            "max_charging_power_kw": 150,
            "wireless_compatibility": "conventional_only",
            "trip_distance_km": 50,
            "urgency": "normal",
            "stations": [
                {
                    "id": "st-dyn",
                    "name": "Dynamic Lane 1",
                    "city": "San Francisco",
                    "charging_mode": "dynamic_wireless",
                    "max_power_kw": 100,
                    "tariff_per_kwh": 0.32,
                    "available_slots": 4,
                    "supported_categories": ["Electric Car"],
                    "status": "online",
                },
                {
                    "id": "st-conv",
                    "name": "SuperHub CCS2",
                    "city": "San Francisco",
                    "charging_mode": "conventional",
                    "max_power_kw": 180,
                    "tariff_per_kwh": 0.24,
                    "available_slots": 3,
                    "supported_categories": ["Electric Car"],
                    "status": "online",
                },
            ],
        },
    )
    assert rec.status_code == 200
    rec_body = rec.json()
    assert rec_body["compatibility_status"] == "Conventional charging only"
    assert rec_body["best_station"]["station_id"] == "st-conv"
