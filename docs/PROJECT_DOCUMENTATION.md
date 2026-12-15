# WireCharge AI — Comprehensive Technical & Architecture Documentation

## 1. Project Abstract
**WireCharge AI** is an industry-grade universal electric vehicle (EV) charging and intelligent energy management ecosystem designed to unify **Dynamic Wireless Charging** (in-motion inductive road corridors), **Static Wireless Charging** (stationary resonant charging pads), and **Conventional Wired EV Charging** (CCS2/MCS/Type 2 stations) across six EV categories: Electric Cars, Electric Bikes, Electric Scooters, Electric Buses, Electric Vans, and Commercial EVs. The platform integrates a React + TypeScript futuristic frontend, a Node.js/Express + WebSocket API Gateway, Java Spring Boot domain microservices, a Python FastAPI + Scikit-learn AI/ML Energy Intelligence service, C++/Python IoT hardware telemetry simulators, polyglot database schemas (PostgreSQL, MySQL, MongoDB, Redis, plus SQLite local persistence), automated QA suites (Robot Framework, Java Selenium, Pytest, Node test), and multi-cloud DevOps configurations.

---

## 2. Problem Statement
1. **Fragmented Charging Ecosystems:** Two-wheelers, passenger EVs, transit buses, and commercial freight operate across incompatible charging connectors, power ratings, and billing networks.
2. **Hardware Compatibility Hazards:** Not every EV supports dynamic highway inductive coils or static resonant pads. Attempting incompatible wireless charging risks hardware faults or stranded drivers.
3. **Range Anxiety & Peak Grid Strain:** Without predictive battery consumption modeling and 24-hour grid demand forecasting, drivers experience unpredictable state-of-charge (SoC) drops while utilities face evening demand spikes.

---

## 3. Proposed Solution
WireCharge AI introduces a unified platform featuring:
- A **Strict Hardware Compatibility Engine** classifying every EV into one of four verified states (`Dynamic wireless charging compatible`, `Static wireless charging compatible`, `Conventional charging only`, or `Compatibility information unavailable`) and blocking incompatible charging requests with HTTP `422` diagnostics.
- A **Real-Time Multi-Mode Simulation & Telemetry Engine** supporting Dynamic Wireless Road segments, Static Wireless resonant pads, and Conventional SuperHubs with live WebSocket telemetry.
- **Scikit-learn Machine Learning Microservices** trained on documented physics-informed synthetic datasets for trip energy consumption (`RandomForestRegressor`), 24-hour demand forecasting (`GradientBoostingRegressor`), charging cost estimation (`RidgeRegression`), and compatibility-aware station recommendation.

---

## 4. Objectives
- Support all 6 EV categories with full CRUD fleet management and standards tracking.
- Enforce automated EV-to-infrastructure compatibility checks before session activation.
- Provide real-time live dashboards, animated battery indicators, and interactive corridor maps clearly labeled as simulated telemetry unless real hardware is attached.
- Deliver role-based access control (`user` and `admin`) with an Admin Infrastructure & Monthly Reporting Center.
- Demonstrate production-ready microservices, multi-model databases, CI/CD pipelines, and automated testing.

---

## 5. System Architecture

```mermaid
flowchart TB
    User["React + TypeScript Web / Mobile Client"] -->|REST & WebSocket| GW["Node.js API Gateway & Sim Engine (:4000)"]
    Angular["Optional Angular Monitor"] -->|REST| GW
    IoT_CPP["C++17 / Python IoT Hardware Simulator"] -->|POST /api/iot/telemetry| GW

    GW -->|HTTP JSON| AI["Python FastAPI + Scikit-learn ML Service (:8001)"]
    GW -->|Domain Microservices| Java["Java Spring Boot Services (Vehicle & Charging)"]
    GW -.->|Optional| Go["Go Telemetry Aggregator (:8090)"]
    GW -.->|Optional| CSharp["C# Infra Grid Load Service"]

    GW --> PG["PostgreSQL / SQLite (Users, EVs, Stations, Billing)"]
    GW --> Mongo["MongoDB / Telemetry Store (Sessions, IoT, AI Logs)"]
    GW --> Redis["Redis Cache (Live Session State, Locks)"]
```

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Driver((EV Driver))
    Admin((Platform Admin))
    IoT((IoT Hardware Sim))

    Driver --> UC1["Register / Login (JWT)"]
    Driver --> UC2["Register & Manage Multi-Category EVs"]
    Driver --> UC3["Check Station Compatibility"]
    Driver --> UC4["Start / Stop Dynamic, Static & Wired Charging"]
    Driver --> UC5["View Live Dashboard & Billing"]
    Driver --> UC6["Run AI Consumption, Cost & Route Predictions"]

    Admin --> UC7["Manage Users & Suspend Accounts"]
    Admin --> UC8["Deploy / Maintain Charging Stations"]
    Admin --> UC9["View Fleet Energy Analytics & Export CSV Reports"]

    IoT --> UC10["Stream Simulated BMS & Coil Telemetry"]
```

---

## 7. Data Flow Diagram (DFD Level 1)

```mermaid
flowchart LR
    EV["EV Registration Request"] -->|Validate & Store| DB_Rel[("Relational DB (PostgreSQL/SQLite)")]
    StartReq["Start Charging Request"] --> Compat{"Compatibility Engine"}
    Compat -->|Incompatible| Reject["422 Blocked + Alert Notification"]
    Compat -->|Compatible| SimEngine["Charging Simulation Loop"]
    SimEngine -->|2s Telemetry Frames| WS["WebSocket Clients"]
    SimEngine -->|Persist Telemetry| DB_Doc[("Telemetry & Sessions Store")]
    StopReq["Stop Session"] --> Billing["Generate Paid Invoice & Update EV SoC"]
    Billing --> DB_Rel
    AIReq["AI Prediction Request"] --> FastAPI["Scikit-learn Pipelines"] --> AIRes["Predictions + Audit Log"]
```

---

## 8. Database Design

### Relational Schema (PostgreSQL / MySQL / SQLite)
- **`users`**: `id`, `full_name`, `email (UNIQUE)`, `password_hash`, `role (user|admin)`, `phone`, `city`, `is_active`, `created_at`
- **`vehicles`**: `id`, `user_id (FK -> users)`, `vehicle_name`, `manufacturer`, `model`, `category`, `registration_id (UNIQUE)`, `battery_capacity_kwh`, `current_battery_pct`, `max_charging_power_kw`, `wireless_compatibility`, `supported_standards`, `curb_weight_kg`
- **`charging_stations`**: `id`, `station_code (UNIQUE)`, `name`, `city`, `latitude`, `longitude`, `charging_mode`, `max_power_kw`, `tariff_per_kwh`, `total_slots`, `available_slots`, `supported_categories`, `supported_standards`, `road_length_km`, `status`, `efficiency_rating`
- **`billing_transactions`**: `id`, `session_ref (UNIQUE)`, `user_id (FK)`, `vehicle_id (FK)`, `station_id (FK)`, `charging_mode`, `energy_transferred_kwh`, `duration_seconds`, `tariff_per_kwh`, `amount_usd`, `payment_status`
- **`contact_messages`**: `id`, `name`, `email`, `subject`, `message`

### Document & Time-Series Schema (MongoDB)
- `charging_sessions`: session lifecycle, dynamic road segments, resonant pad status, `isSimulated: true`.
- `iot_telemetry`: 30-day TTL time-series BMS & coil telemetry packets.
- `ai_prediction_logs`: audit trail of ML inputs/outputs.

### In-Memory Cache (Redis)
- `session:active:{sessionId}` hash, `station:availability:{stationId}`, `vehicle:telemetry:latest:{vehicleId}`, `user:notifications:{userId}`.

---

## 9. API Documentation (Core Endpoints)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Gateway health & runtime mode |
| `GET` | `/api/platform/stats` | Public | Live simulated ecosystem metrics |
| `POST` | `/api/auth/register` | Public | Register new user (bcrypt + JWT) |
| `POST` | `/api/auth/login` | Public | Authenticate user or admin |
| `GET/PUT` | `/api/auth/me`, `/api/auth/profile` | JWT | Retrieve or update user profile |
| `GET/POST` | `/api/vehicles` | JWT | List or register EVs (6 categories) |
| `PUT/DELETE` | `/api/vehicles/:id` | JWT | Update or delete owned EV |
| `GET` | `/api/vehicles/:id/compatibility` | JWT | Station-by-station compatibility matrix |
| `GET` | `/api/stations` | Public | Filter stations by mode, category, city, search |
| `POST/PUT/DELETE` | `/api/stations` | Admin | Manage charging infrastructure |
| `POST` | `/api/charging/start` | JWT | Validate compatibility & start simulated session |
| `POST` | `/api/charging/stop/:sessionId` | JWT | Stop session, update SoC, issue invoice |
| `GET` | `/api/charging/dashboard-summary` | JWT | KPI totals, mode breakdown, live telemetry |
| `POST` | `/api/ai/predict-consumption` | JWT | RandomForest trip energy prediction |
| `GET` | `/api/ai/forecast-demand` | JWT | GradientBoosting 24h grid load forecast |
| `POST` | `/api/ai/predict-cost` | JWT | Ridge Regression charging cost estimate |
| `POST` | `/api/ai/recommend` | JWT | Compatibility-aware best station & mode |
| `POST` | `/api/iot/telemetry` | Public | Ingest C++/Python IoT simulator frames |
| `GET` | `/api/admin/overview` | Admin | Users, EVs, stations, AI logs, analytics |
| `GET` | `/api/admin/monthly-report?format=csv` | Admin | Download monthly billing CSV/JSON report |

---

## 10. Technology Stack Explanation
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, WebSocket live client.
- **API Gateway & Simulation:** Node.js + Express + `ws` + `node:sqlite` (local persistence) with Docker PostgreSQL/MongoDB/Redis adapters.
- **Core Microservices:** Java 21 + Spring Boot 3.3 (`vehicle-service`, `charging-service`).
- **AI/ML:** Python 3, FastAPI, NumPy, Pandas, Scikit-learn (`RandomForestRegressor`, `GradientBoostingRegressor`, `Ridge`).
- **IoT Simulation:** C++17 (`wirecharge_iot_sim.cpp`) & Python (`iot_simulator.py`).
- **Optional Modules:** C# ASP.NET Core 8 infra service, Go telemetry ingestor, Angular fleet monitor component.

---

## 11. Testing Documentation
- **AI/ML Unit & API Tests (`pytest`):** `services/ai-ml-service/tests/test_ai_service.py`
- **Node Gateway Integration Tests (`node --test`):** `services/api-gateway/tests/gateway.test.js`
- **Python Robot Framework E2E Suite:** `tests/robot/wirecharge_e2e.robot`
- **Java Spring Boot JUnit5 Tests:** `services/java-microservices/vehicle-service/src/test/...`
- **Java Selenium Browser Suite:** `tests/selenium/src/test/java/ai/wirecharge/e2e/WireChargeSeleniumTest.java`

---

## 12. Installation Instructions (Local Development)
1. Copy `.env.example` to `.env` if customizing ports or secrets.
2. **Train & start Python AI/ML Service:**
   ```powershell
   cd services/ai-ml-service
   ..\..\.venv\Scripts\python.exe train_models.py
   ..\..\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8001
   ```
3. **Start Node API Gateway:**
   ```powershell
   cd services/api-gateway
   npm.cmd install
   npm.cmd start
   ```
4. **Start React TypeScript Frontend:**
   ```powershell
   cd frontend
   npm.cmd install
   npm.cmd run dev
   ```
5. Open `http://localhost:5173`. Demo credentials are built into the login modal (**Demo EV Driver**: `alex@wirecharge.ai` / `WireCharge@2026`, **Demo Admin**: `admin@wirecharge.ai` / `Admin@WireCharge2026`).

---

## 13. Deployment Instructions (Docker & Cloud)
- **Docker Compose:** `docker compose up --build -d` launches PostgreSQL, MySQL, MongoDB, Redis, AI/ML Service, API Gateway, and Nginx-served Frontend.
- **AWS:** Deploy `infra/cloud/aws-ecs-taskdef.json` to ECS Fargate with RDS PostgreSQL, Amazon DocumentDB, ElastiCache Redis, and Secrets Manager.
- **Azure:** Deploy `infra/cloud/azure-container-app.yaml` to Azure Container Apps with Azure Database for PostgreSQL and Azure Key Vault.
- **GCP:** Deploy `infra/cloud/gcp-cloudrun.yaml` to Cloud Run with Cloud SQL and Secret Manager.

---

## 14. Future Enhancements
- OCPP 2.0.1 & ISO 15118 Plug & Charge hardware integration for live roadside inductive coils.
- React Native iOS/Android mobile app reusing the existing `/api/*` REST & `/ws` WebSocket contracts.
- Vehicle-to-Grid (V2G) bidirectional energy trading during peak grid demand windows.
