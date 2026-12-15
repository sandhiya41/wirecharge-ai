-- ==============================================================================
-- WireCharge AI - MySQL 8.x Schema (Commercial Fleet & Billing Mirror)
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS wirecharge_fleet;
USE wirecharge_fleet;

CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    vehicle_name VARCHAR(120) NOT NULL,
    manufacturer VARCHAR(80) NOT NULL,
    model VARCHAR(80) NOT NULL,
    category VARCHAR(40) NOT NULL,
    registration_id VARCHAR(40) NOT NULL UNIQUE,
    battery_capacity_kwh DECIMAL(8,2) NOT NULL,
    current_battery_pct DECIMAL(5,2) NOT NULL,
    max_charging_power_kw DECIMAL(8,2) NOT NULL,
    wireless_compatibility VARCHAR(40) NOT NULL,
    supported_standards JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS billing_transactions (
    id CHAR(36) PRIMARY KEY,
    session_ref VARCHAR(64) NOT NULL UNIQUE,
    user_id CHAR(36) NOT NULL,
    vehicle_id CHAR(36) NOT NULL,
    station_id CHAR(36) NOT NULL,
    charging_mode VARCHAR(30) NOT NULL,
    energy_transferred_kwh DECIMAL(10,4) NOT NULL,
    duration_seconds INT NOT NULL,
    amount_usd DECIMAL(10,2) NOT NULL,
    payment_status ENUM('pending', 'paid', 'refunded') NOT NULL DEFAULT 'paid',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
) ENGINE=InnoDB;
