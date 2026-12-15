# WireCharge AI — Redis Caching & Real-Time State Architecture

Redis 7 handles low-latency state, pub/sub event fan-out, and station slot locking:

## Key Namespaces
- `session:active:{sessionId}` (Hash, TTL 24h) — Current battery %, live kW power, speed (km/h), alignment %, energy transferred (kWh), cost ($), and `is_simulated: true`.
- `station:availability:{stationId}` (Hash, TTL 60s) — Cached available slots, active pad status, live grid load kW.
- `vehicle:telemetry:latest:{vehicleId}` (String/JSON, TTL 120s) — Most recent BMS and wireless coil telemetry snapshot.
- `user:notifications:{userId}` (List, capped at 50 items) — Real-time charging completion, compatibility alerts, and tariff notifications.
- `ratelimit:auth:{ip}` (Counter, TTL 900s) — Brute-force protection on login/register endpoints.

## Pub/Sub Channels
- `wirecharge.telemetry.stream` — Published by IoT Hardware Simulator / Charging Engine, consumed by Node.js WebSocket server to push live dashboard charts.
- `wirecharge.alerts` — Station fault and low-battery alerts.
