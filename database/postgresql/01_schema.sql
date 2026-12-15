-- ==============================================================================
-- WireCharge AI - PostgreSQL Relational Database Schema
-- Stores: Users, Vehicles, Charging Stations, Compatibility Rules, Billing & Payments
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users & Authentication (Role-Based Access Control)
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name       VARCHAR(120) NOT NULL,
    email           VARCHAR(180) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    phone           VARCHAR(30),
    city            VARCHAR(100) DEFAULT 'San Francisco, CA',
    avatar_color    VARCHAR(20) DEFAULT '#00d4ff',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

-- 2. Universal Electric Vehicle Registry
CREATE TABLE IF NOT EXISTS vehicles (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id                 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_name            VARCHAR(120) NOT NULL,
    manufacturer            VARCHAR(80) NOT NULL,
    model                   VARCHAR(80) NOT NULL,
    category                VARCHAR(40) NOT NULL CHECK (
                                category IN (
                                    'Electric Car',
                                    'Electric Bike',
                                    'Electric Scooter',
                                    'Electric Bus',
                                    'Electric Van',
                                    'Commercial EV'
                                )
                            ),
    registration_id         VARCHAR(40) UNIQUE NOT NULL,
    battery_capacity_kwh    NUMERIC(8,2) NOT NULL CHECK (battery_capacity_kwh > 0),
    current_battery_pct     NUMERIC(5,2) NOT NULL CHECK (current_battery_pct >= 0 AND current_battery_pct <= 100),
    max_charging_power_kw   NUMERIC(8,2) NOT NULL CHECK (max_charging_power_kw > 0),
    wireless_compatibility  VARCHAR(40) NOT NULL CHECK (
                                wireless_compatibility IN (
                                    'dynamic_and_static',
                                    'static_only',
                                    'conventional_only',
                                    'unknown'
                                )
                            ),
    supported_standards     TEXT NOT NULL, -- JSON array e.g. ["SAE J2954","IPT-Dynamic","CCS2"]
    curb_weight_kg          NUMERIC(8,2) DEFAULT 1850,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicles_user ON vehicles(user_id);
CREATE INDEX idx_vehicles_category ON vehicles(category);

-- 3. Charging Infrastructure & Stations
CREATE TABLE IF NOT EXISTS charging_stations (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_code            VARCHAR(32) UNIQUE NOT NULL,
    name                    VARCHAR(150) NOT NULL,
    city                    VARCHAR(100) NOT NULL,
    address                 VARCHAR(255) NOT NULL,
    latitude                NUMERIC(9,6) NOT NULL,
    longitude               NUMERIC(9,6) NOT NULL,
    charging_mode           VARCHAR(30) NOT NULL CHECK (
                                charging_mode IN ('dynamic_wireless', 'static_wireless', 'conventional')
                            ),
    max_power_kw            NUMERIC(8,2) NOT NULL,
    tariff_per_kwh          NUMERIC(6,3) NOT NULL DEFAULT 0.280,
    total_slots             INTEGER NOT NULL DEFAULT 4,
    available_slots         INTEGER NOT NULL DEFAULT 4,
    supported_categories    TEXT NOT NULL, -- JSON array of supported vehicle categories
    supported_standards     TEXT NOT NULL, -- JSON array e.g. ["SAE J2954","CCS2"]
    road_length_km          NUMERIC(6,2) DEFAULT 0, -- Non-zero for dynamic charging roads
    status                  VARCHAR(20) NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'busy', 'maintenance')),
    efficiency_rating       NUMERIC(4,3) NOT NULL DEFAULT 0.920,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stations_mode ON charging_stations(charging_mode);
CREATE INDEX idx_stations_status ON charging_stations(status);

-- 4. Charging Sessions Summary & Billing Transactions
CREATE TABLE IF NOT EXISTS billing_transactions (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_ref             VARCHAR(64) UNIQUE NOT NULL,
    user_id                 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id              UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    station_id              UUID NOT NULL REFERENCES charging_stations(id),
    charging_mode           VARCHAR(30) NOT NULL,
    energy_transferred_kwh  NUMERIC(10,4) NOT NULL DEFAULT 0,
    duration_seconds        INTEGER NOT NULL DEFAULT 0,
    tariff_per_kwh          NUMERIC(6,3) NOT NULL,
    amount_usd              NUMERIC(10,2) NOT NULL DEFAULT 0,
    payment_status          VARCHAR(20) NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_billing_user ON billing_transactions(user_id);

-- 5. Contact & Support Inquiries
CREATE TABLE IF NOT EXISTS contact_messages (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        VARCHAR(120) NOT NULL,
    email       VARCHAR(180) NOT NULL,
    subject     VARCHAR(180) NOT NULL,
    message     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
