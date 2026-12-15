"""
WireCharge AI - Python IoT Hardware Simulation Bridge
=====================================================
Mirrors the C++ hardware simulator state machine and streams live simulated
telemetry packets to the backend API Gateway (/api/iot/telemetry) when real
charging hardware is not connected.
"""

from __future__ import annotations

import argparse
import math
import time
import requests


def simulate_step(tick: int, vehicle_id: str, mode: str, soc: float, capacity_kwh: float, max_kw: float) -> tuple[dict, float]:
    if mode == "dynamic_wireless":
        speed = round(68.0 + 12.0 * math.sin(tick * 0.35), 1)
        seg = (tick // 5) % 12 + 1
        eff = round(85.0 + 4.0 * math.cos(tick * 0.25), 1)
        power = min(max_kw, 65.0) * (eff / 100.0)
        road_segment = f"DYN-SEG-{seg:02d}"
        pad_status = "road_coil_energized"
    elif mode == "static_wireless":
        speed = 0.0
        eff = round(90.0 + 2.5 * math.sin(tick * 0.2), 1)
        power = min(max_kw, 22.0) * (eff / 100.0)
        road_segment = "STATIC-PAD-A1"
        pad_status = "pad_coupled_aligned"
    else:
        speed = 0.0
        eff = 95.5
        power = min(max_kw, 120.0) * (eff / 100.0)
        road_segment = "CCS2-BAY-04"
        pad_status = "dc_cable_locked"

    if soc > 85.0:
        power *= max(0.25, (100.0 - soc) / 15.0)

    power = round(power, 2)
    energy_delta = round(power * (2.0 / 3600.0), 4)
    new_soc = round(min(100.0, soc + (energy_delta / capacity_kwh) * 100.0), 2)

    payload = {
        "vehicleId": vehicle_id,
        "mode": mode,
        "speedKmh": speed,
        "powerKw": power,
        "efficiencyPct": eff,
        "socPct": new_soc,
        "packTempC": round(28.5 + power * 0.09, 1),
        "energyDeltaKwh": energy_delta,
        "roadSegmentId": road_segment,
        "padStatus": pad_status,
        "isSimulated": True,
        "source": "python-iot-hardware-simulator",
    }
    return payload, new_soc


def run_stream(gateway_url: str, vehicle_id: str, mode: str, steps: int, interval_s: float):
    soc = 46.0
    for tick in range(1, steps + 1):
        payload, soc = simulate_step(tick, vehicle_id, mode, soc, 75.0, 90.0)
        try:
            res = requests.post(gateway_url, json=payload, timeout=3)
            print(f"[IoT Tick {tick}] HTTP {res.status_code} -> {payload['roadSegmentId']} | {payload['powerKw']} kW | SoC {payload['socPct']}%")
        except Exception as exc:
            print(f"[IoT Tick {tick}] Gateway unreachable ({exc}) | Frame: {payload}")
        if tick < steps:
            time.sleep(interval_s)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="WireCharge AI IoT Telemetry Simulator")
    parser.add_argument("--url", default="http://127.0.0.1:4000/api/iot/telemetry")
    parser.add_argument("--vehicle-id", default="veh-demo-1")
    parser.add_argument("--mode", default="dynamic_wireless", choices=["dynamic_wireless", "static_wireless", "conventional"])
    parser.add_argument("--steps", type=int, default=15)
    parser.add_argument("--interval", type=float, default=1.5)
    args = parser.parse_args()
    run_stream(args.url, args.vehicle_id, args.mode, args.steps, args.interval)
