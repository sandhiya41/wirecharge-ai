# WireCharge AI — Universal Wireless EV Charging & Intelligent Energy Management Platform

- **Live Website:** https://wirecharge-web.onrender.com
- **Live API Gateway:** https://wirecharge-api.onrender.com/health
- **Live AI/ML Service:** https://wirecharge-ai-ml.onrender.com/health

> **Powering the Future of Electric Mobility**
> One intelligent platform for wireless EV charging, energy prediction and universal electric vehicle management.

---

## Highlights
- **3 Charging Modes:** Dynamic Wireless Road Corridors, Static Wireless Resonant Pads, and Conventional DC/AC SuperHubs.
- **6 Universal EV Categories:** Electric Cars, Electric Bikes, Electric Scooters, Electric Buses, Electric Vans, and Commercial EVs.
- **Strict Hardware Compatibility Guard:** Classifies vehicles into *Dynamic wireless charging compatible*, *Static wireless charging compatible*, *Conventional charging only*, or *Compatibility information unavailable* and enforces compatibility checks before session start.
- **AI/ML Energy Intelligence (Python + Scikit-learn):** RandomForest trip battery consumption prediction, GradientBoosting 24h energy demand forecasting, Ridge charging cost prediction, and compatibility-aware station recommendation trained on documented synthetic datasets.
- **Real-Time Telemetry Simulation:** Live WebSocket charging studio + C++17 & Python IoT simulators (all simulated data clearly labeled).
- **Enterprise Polyglot Stack:** React + TypeScript + Tailwind UI, Node.js/Express API Gateway, Java Spring Boot microservices, PostgreSQL/MySQL/MongoDB/Redis/SQLite schemas, optional C#/Go/Angular modules, Docker Compose, GitHub Actions CI/CD, AWS/Azure/GCP manifests, Robot Framework & Java Selenium tests.

## Quick Local Start (PowerShell)
Run the automated helper script from `wirecharge-ai/`:
```powershell
.\start-local.ps1
```
Or inspect full architecture, diagrams, API specs, and cloud guides in [docs/PROJECT_DOCUMENTATION.md](./docs/PROJECT_DOCUMENTATION.md).
