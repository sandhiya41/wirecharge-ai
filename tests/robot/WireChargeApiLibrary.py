import random
import string
import requests


class WireChargeApiLibrary:
    ROBOT_LIBRARY_SCOPE = "SUITE"

    def __init__(self, base_url="http://127.0.0.1:4000"):
        self.base_url = base_url.rstrip("/")
        self.token = None
        self.admin_token = None
        self.created_vehicle_id = None
        self.active_session_id = None

    def register_unique_user(self, full_name="Robot QA Driver"):
        suffix = "".join(random.choices(string.ascii_lowercase + string.digits, k=6))
        email = f"robot.{suffix}@wirecharge.ai"
        res = requests.post(
            f"{self.base_url}/api/auth/register",
            json={
                "fullName": full_name,
                "email": email,
                "password": "RobotPass2026!",
                "city": "San Francisco, CA",
            },
            timeout=5,
        )
        assert res.status_code == 201, f"Register failed: {res.text}"
        self.token = res.json()["token"]
        return email

    def login_admin(self):
        res = requests.post(
            f"{self.base_url}/api/auth/login",
            json={"email": "admin@wirecharge.ai", "password": "Admin@WireCharge2026"},
            timeout=5,
        )
        assert res.status_code == 200, f"Admin login failed: {res.text}"
        self.admin_token = res.json()["token"]

    def register_ev(self, compatibility="conventional_only"):
        suffix = "".join(random.choices(string.digits, k=5))
        res = requests.post(
            f"{self.base_url}/api/vehicles",
            headers={"Authorization": f"Bearer {self.token}"},
            json={
                "vehicleName": f"Robot EV {suffix}",
                "manufacturer": "Rivian",
                "model": "R1S",
                "category": "Electric Car",
                "registrationId": f"RBT-{suffix}",
                "batteryCapacityKwh": 105,
                "currentBatteryPct": 35,
                "maxChargingPowerKw": 150,
                "wirelessCompatibility": compatibility,
                "supportedStandards": ["CCS2", "SAE J2954", "IPT-Dynamic"],
            },
            timeout=5,
        )
        assert res.status_code == 201, f"Vehicle registration failed: {res.text}"
        self.created_vehicle_id = res.json()["vehicle"]["id"]
        return res.json()["vehicle"]["compatibilityLabel"]

    def verify_incompatible_dynamic_blocked(self):
        res = requests.post(
            f"{self.base_url}/api/charging/start",
            headers={"Authorization": f"Bearer {self.token}"},
            json={"vehicleId": self.created_vehicle_id, "stationId": "st-dyn-01"},
            timeout=5,
        )
        assert res.status_code == 422, f"Expected 422 incompatibility block, got {res.status_code}: {res.text}"

    def upgrade_ev_to_dynamic_and_charge(self):
        upd = requests.put(
            f"{self.base_url}/api/vehicles/{self.created_vehicle_id}",
            headers={"Authorization": f"Bearer {self.token}"},
            json={"wirelessCompatibility": "dynamic_and_static"},
            timeout=5,
        )
        assert upd.status_code == 200

        start = requests.post(
            f"{self.base_url}/api/charging/start",
            headers={"Authorization": f"Bearer {self.token}"},
            json={"vehicleId": self.created_vehicle_id, "stationId": "st-dyn-01"},
            timeout=5,
        )
        assert start.status_code == 201, f"Start session failed: {start.text}"
        self.active_session_id = start.json()["session"]["id"]

        stop = requests.post(
            f"{self.base_url}/api/charging/stop/{self.active_session_id}",
            headers={"Authorization": f"Bearer {self.token}"},
            timeout=5,
        )
        assert stop.status_code == 200
        assert stop.json()["session"]["status"] == "completed"

    def verify_ai_prediction(self):
        res = requests.post(
            f"{self.base_url}/api/ai/predict-consumption",
            headers={"Authorization": f"Bearer {self.token}"},
            json={
                "distance_km": 95,
                "vehicle_category": "Electric Car",
                "vehicle_weight_kg": 2100,
                "avg_speed_kmh": 85,
                "driving_condition": "highway",
                "battery_capacity_kwh": 105,
                "current_battery_pct": 65,
            },
            timeout=5,
        )
        assert res.status_code == 200, f"AI prediction failed: {res.text}"
        assert res.json()["predicted_energy_kwh"] > 5

    def verify_admin_overview(self):
        res = requests.get(
            f"{self.base_url}/api/admin/overview",
            headers={"Authorization": f"Bearer {self.admin_token}"},
            timeout=5,
        )
        assert res.status_code == 200
        assert len(res.json()["stations"]) >= 9
