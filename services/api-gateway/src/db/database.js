/**
 * WireCharge AI - Unified Database Persistence & Telemetry Store
 * ==============================================================
 * Implements persistent SQLite storage (via Node 26 built-in node:sqlite)
 * mirroring the PostgreSQL relational schema + MongoDB session/telemetry
 * collections + Redis real-time state cache for zero-dependency local runs,
 * while supporting PostgreSQL/MongoDB/Redis connection configs when DB_MODE=docker.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.SQLITE_DB_PATH || path.join(DATA_DIR, 'wirecharge.db');
const db = new DatabaseSync(DB_PATH);

// In-memory Redis-like real-time state cache (session:active:*, vehicle:telemetry:latest:*)
const liveCache = {
  activeSessions: new Map(),
  latestTelemetry: new Map(),
};

function initSchema() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      phone TEXT DEFAULT '',
      city TEXT DEFAULT 'San Francisco, CA',
      avatar_color TEXT DEFAULT '#00d4ff',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      vehicle_name TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      model TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN (
        'Electric Car', 'Electric Bike', 'Electric Scooter',
        'Electric Bus', 'Electric Van', 'Commercial EV'
      )),
      registration_id TEXT UNIQUE NOT NULL,
      battery_capacity_kwh REAL NOT NULL,
      current_battery_pct REAL NOT NULL,
      max_charging_power_kw REAL NOT NULL,
      wireless_compatibility TEXT NOT NULL CHECK (wireless_compatibility IN (
        'dynamic_and_static', 'static_only', 'conventional_only', 'unknown'
      )),
      supported_standards TEXT NOT NULL,
      curb_weight_kg REAL NOT NULL DEFAULT 1850,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS charging_stations (
      id TEXT PRIMARY KEY,
      station_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      charging_mode TEXT NOT NULL CHECK (charging_mode IN ('dynamic_wireless', 'static_wireless', 'conventional')),
      max_power_kw REAL NOT NULL,
      tariff_per_kwh REAL NOT NULL DEFAULT 0.28,
      total_slots INTEGER NOT NULL DEFAULT 4,
      available_slots INTEGER NOT NULL DEFAULT 4,
      supported_categories TEXT NOT NULL,
      supported_standards TEXT NOT NULL,
      road_length_km REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'busy', 'maintenance')),
      efficiency_rating REAL NOT NULL DEFAULT 0.92,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS charging_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      station_id TEXT NOT NULL REFERENCES charging_stations(id),
      charging_mode TEXT NOT NULL CHECK (charging_mode IN ('dynamic_wireless', 'static_wireless', 'conventional')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'aborted')),
      start_battery_pct REAL NOT NULL,
      current_battery_pct REAL NOT NULL,
      current_power_kw REAL NOT NULL DEFAULT 0,
      vehicle_speed_kmh REAL NOT NULL DEFAULT 0,
      efficiency_pct REAL NOT NULL DEFAULT 92,
      energy_transferred_kwh REAL NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      road_segment_id TEXT DEFAULT '',
      pad_status TEXT DEFAULT 'standby',
      is_simulated INTEGER NOT NULL DEFAULT 1,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT
    );

    CREATE TABLE IF NOT EXISTS billing_transactions (
      id TEXT PRIMARY KEY,
      session_ref TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      station_id TEXT NOT NULL REFERENCES charging_stations(id),
      charging_mode TEXT NOT NULL,
      energy_transferred_kwh REAL NOT NULL DEFAULT 0,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      tariff_per_kwh REAL NOT NULL,
      amount_usd REAL NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS iot_telemetry (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      vehicle_id TEXT NOT NULL,
      mode TEXT NOT NULL,
      speed_kmh REAL NOT NULL DEFAULT 0,
      power_kw REAL NOT NULL DEFAULT 0,
      efficiency_pct REAL NOT NULL DEFAULT 90,
      soc_pct REAL NOT NULL,
      pack_temp_c REAL NOT NULL DEFAULT 30,
      energy_delta_kwh REAL NOT NULL DEFAULT 0,
      road_segment_id TEXT DEFAULT '',
      pad_status TEXT DEFAULT '',
      is_simulated INTEGER NOT NULL DEFAULT 1,
      source TEXT DEFAULT 'simulator',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'alert')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_prediction_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      prediction_type TEXT NOT NULL,
      input_json TEXT NOT NULL,
      output_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedDatabase() {
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (existingUsers.cnt > 0) return;

  const user1Id = 'usr-demo-001';
  const adminId = 'usr-admin-001';
  const userHash = bcrypt.hashSync('WireCharge@2026', 10);
  const adminHash = bcrypt.hashSync('Admin@WireCharge2026', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (id, full_name, email, password_hash, role, phone, city, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run(user1Id, 'Alex Mercer', 'alex@wirecharge.ai', userHash, 'user', '+1-415-555-0142', 'San Francisco, CA', '#00d4ff');
  insertUser.run(adminId, 'Dr. Elena Vance', 'admin@wirecharge.ai', adminHash, 'admin', '+1-415-555-0199', 'Palo Alto, CA', '#00ff9d');

  // Seed all 6 EV categories & all 4 compatibility classifications
  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (
      id, user_id, vehicle_name, manufacturer, model, category, registration_id,
      battery_capacity_kwh, current_battery_pct, max_charging_power_kw,
      wireless_compatibility, supported_standards, curb_weight_kg
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedVehicles = [
    [
      'veh-car-001', user1Id, 'Lucid Horizon GT', 'Lucid Motors', 'Air Touring Wireless',
      'Electric Car', 'WC-EV-8841', 92.0, 48.0, 150.0, 'dynamic_and_static',
      JSON.stringify(['SAE J2954', 'IPT-Dynamic', 'CCS2']), 2120,
    ],
    [
      'veh-bike-002', user1Id, 'Zero Pulse FX', 'Zero Motorcycles', 'SR/S Inductive',
      'Electric Bike', 'WC-BK-2044', 17.3, 62.0, 11.0, 'static_only',
      JSON.stringify(['SAE J2954-Light', 'Type 2']), 229,
    ],
    [
      'veh-scoot-003', user1Id, 'Ather Volt S1', 'Ather Energy', '450 Apex',
      'Electric Scooter', 'WC-SC-9912', 3.7, 34.0, 3.3, 'static_only',
      JSON.stringify(['Qi-EV-Pad', 'Type 2 Light']), 112,
    ],
    [
      'veh-bus-004', adminId, 'MetroGrid Transit E-Bus', 'Proterra', 'ZX5 Max Wireless',
      'Electric Bus', 'WC-BS-5001', 450.0, 56.0, 250.0, 'dynamic_and_static',
      JSON.stringify(['IPT-Dynamic-HD', 'SAE J2954/2', 'CCS2']), 14800,
    ],
    [
      'veh-van-005', user1Id, 'Rivian Fleet Cargo', 'Rivian', 'EDV-700',
      'Electric Van', 'WC-VN-7731', 100.0, 29.0, 110.0, 'conventional_only',
      JSON.stringify(['CCS2', 'J1772']), 3100,
    ],
    [
      'veh-comm-006', adminId, 'VoltHaul Semi X', 'Tesla / Freightliner', 'eCascadia',
      'Commercial EV', 'WC-CM-3309', 420.0, 41.0, 350.0, 'unknown',
      JSON.stringify(['MCS', 'CCS2']), 11900,
    ],
  ];
  for (const v of seedVehicles) insertVehicle.run(...v);

  // Seed 9 Smart Charging Stations (Dynamic Roads, Static Pads, Conventional Hubs)
  const insertStation = db.prepare(`
    INSERT INTO charging_stations (
      id, station_code, name, city, address, latitude, longitude, charging_mode,
      max_power_kw, tariff_per_kwh, total_slots, available_slots,
      supported_categories, supported_standards, road_length_km, status, efficiency_rating
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedStations = [
    [
      'st-dyn-01', 'DYN-SF-101', 'Bayshore Inductive Express Lane', 'San Francisco, CA',
      'US-101 Dynamic Corridor Mile 14–22', 37.7525, -122.3921, 'dynamic_wireless',
      120.0, 0.31, 16, 12,
      JSON.stringify(['Electric Car', 'Electric Van', 'Electric Bus', 'Commercial EV']),
      JSON.stringify(['IPT-Dynamic', 'IPT-Dynamic-HD', 'SAE J2954']), 8.4, 'online', 0.88,
    ],
    [
      'st-dyn-02', 'DYN-PA-280', 'Silicon Valley I-280 Coilway', 'Palo Alto, CA',
      'I-280 Southbound Inductive Segment B', 37.4192, -122.1783, 'dynamic_wireless',
      150.0, 0.33, 20, 17,
      JSON.stringify(['Electric Car', 'Electric Van', 'Electric Bus', 'Commercial EV']),
      JSON.stringify(['IPT-Dynamic', 'IPT-Dynamic-HD']), 12.6, 'online', 0.89,
    ],
    [
      'st-dyn-03', 'DYN-OAK-880', 'East Bay Transit Electrified Busway', 'Oakland, CA',
      'I-880 Dedicated EV Transit Lane', 37.7985, -122.2752, 'dynamic_wireless',
      250.0, 0.29, 10, 8,
      JSON.stringify(['Electric Bus', 'Commercial EV', 'Electric Van']),
      JSON.stringify(['IPT-Dynamic-HD', 'SAE J2954/2']), 6.2, 'online', 0.87,
    ],
    [
      'st-stat-01', 'PAD-SF-001', 'Embarcadero Resonant Pad Plaza', 'San Francisco, CA',
      '100 Embarcadero Center, Bay A', 37.7946, -122.3999, 'static_wireless',
      22.0, 0.26, 8, 6,
      JSON.stringify(['Electric Car', 'Electric Bike', 'Electric Scooter', 'Electric Van']),
      JSON.stringify(['SAE J2954', 'SAE J2954-Light', 'Qi-EV-Pad']), 0, 'online', 0.92,
    ],
    [
      'st-stat-02', 'PAD-SJ-004', 'San Jose Tech Campus Pad Hub', 'San Jose, CA',
      '450 Innovation Pkwy, Level P1', 37.3382, -121.8863, 'static_wireless',
      50.0, 0.24, 12, 9,
      JSON.stringify(['Electric Car', 'Electric Bike', 'Electric Scooter', 'Electric Van', 'Commercial EV']),
      JSON.stringify(['SAE J2954', 'SAE J2954/2', 'Qi-EV-Pad']), 0, 'online', 0.93,
    ],
    [
      'st-stat-03', 'PAD-BERK-02', 'Berkeley Micro-Mobility Inductive Dock', 'Berkeley, CA',
      '2150 Shattuck Ave, Dock C', 37.8702, -122.2681, 'static_wireless',
      11.0, 0.21, 14, 11,
      JSON.stringify(['Electric Bike', 'Electric Scooter', 'Electric Car']),
      JSON.stringify(['SAE J2954-Light', 'Qi-EV-Pad', 'SAE J2954']), 0, 'online', 0.91,
    ],
    [
      'st-conv-01', 'CONV-SF-500', 'SoMa UltraFast CCS2 SuperHub', 'San Francisco, CA',
      '550 Howard St, San Francisco', 37.7875, -122.3965, 'conventional',
      350.0, 0.25, 10, 7,
      JSON.stringify(['Electric Car', 'Electric Van', 'Electric Bus', 'Commercial EV', 'Electric Bike']),
      JSON.stringify(['CCS2', 'MCS', 'Type 2', 'J1772']), 0, 'online', 0.96,
    ],
    [
      'st-conv-02', 'CONV-MV-120', 'Mountain View Fleet & Cargo Depot', 'Mountain View, CA',
      '1200 Charleston Rd, Bay 1-8', 37.4161, -122.0785, 'conventional',
      240.0, 0.22, 8, 5,
      JSON.stringify(['Electric Car', 'Electric Van', 'Electric Bus', 'Commercial EV']),
      JSON.stringify(['CCS2', 'J1772', 'MCS']), 0, 'online', 0.95,
    ],
    [
      'st-conv-03', 'CONV-DALY-09', 'Daly City Grid Charger West', 'Daly City, CA',
      '88 Serramonte Blvd', 37.6712, -122.4701, 'conventional',
      150.0, 0.23, 6, 0,
      JSON.stringify(['Electric Car', 'Electric Van', 'Electric Bike', 'Electric Scooter']),
      JSON.stringify(['CCS2', 'Type 2', 'Type 2 Light']), 0, 'busy', 0.95,
    ],
  ];
  for (const s of seedStations) insertStation.run(...s);

  // Seed historical completed simulated charging sessions & billing records
  const insertSession = db.prepare(`
    INSERT INTO charging_sessions (
      id, user_id, vehicle_id, station_id, charging_mode, status,
      start_battery_pct, current_battery_pct, current_power_kw, vehicle_speed_kmh,
      efficiency_pct, energy_transferred_kwh, estimated_cost_usd, duration_seconds,
      road_segment_id, pad_status, is_simulated, started_at, ended_at
    ) VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now', ?), datetime('now', ?))
  `);

  const insertBilling = db.prepare(`
    INSERT INTO billing_transactions (
      id, session_ref, user_id, vehicle_id, station_id, charging_mode,
      energy_transferred_kwh, duration_seconds, tariff_per_kwh, amount_usd, payment_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', datetime('now', ?))
  `);

  const history = [
    ['sess-hist-01', user1Id, 'veh-car-001', 'st-dyn-01', 'dynamic_wireless', 31, 67, 68.4, 74.0, 88.2, 33.12, 10.27, 1740, 'DYN-SEG-09', 'road_coil_completed', '-3 days', '-3 days', 0.31],
    ['sess-hist-02', user1Id, 'veh-bike-002', 'st-stat-01', 'static_wireless', 24, 88, 9.8, 0.0, 92.4, 11.07, 2.88, 4060, 'STATIC-PAD-04', 'pad_session_complete', '-2 days', '-2 days', 0.26],
    ['sess-hist-03', user1Id, 'veh-van-005', 'st-conv-01', 'conventional', 18, 79, 104.5, 0.0, 96.0, 61.0, 15.25, 2100, 'CCS2-BAY-02', 'cable_released', '-1 days', '-1 days', 0.25],
    ['sess-hist-04', adminId, 'veh-bus-004', 'st-dyn-03', 'dynamic_wireless', 38, 72, 188.0, 56.0, 87.5, 153.0, 44.37, 2930, 'DYN-SEG-04', 'road_coil_completed', '-12 hours', '-11 hours', 0.29],
    ['sess-hist-05', user1Id, 'veh-scoot-003', 'st-stat-03', 'static_wireless', 15, 92, 2.9, 0.0, 91.2, 2.85, 0.60, 3540, 'DOCK-PAD-07', 'pad_session_complete', '-5 hours', '-4 hours', 0.21],
  ];

  for (const h of history) {
    insertSession.run(h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], h[8], h[9], h[10], h[11], h[12], h[13], h[14], h[15], h[16]);
    insertBilling.run(`bill-${h[0]}`, `INV-${h[0].toUpperCase()}`, h[1], h[2], h[3], h[4], h[10], h[12], h[17], h[11], h[16]);
  }

  // Seed initial notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)
  `);
  insertNotif.run(
    'notif-001', user1Id, 'Dynamic Highway Ready',
    'Lucid Horizon GT passed inductive coil handshake for Bayshore Express Lane (Simulated).', 'success'
  );
  insertNotif.run(
    'notif-002', user1Id, 'Compatibility Advisory',
    'Rivian Fleet Cargo is flagged Conventional Charging Only — wireless pads automatically locked.', 'warning'
  );
  insertNotif.run(
    'notif-003', adminId, 'Fleet Telemetry Online',
    '9 charging hubs and 6 multi-category EVs active in WireCharge simulation grid.', 'info'
  );
}

function generateId(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

initSchema();
seedDatabase();

module.exports = {
  db,
  liveCache,
  generateId,
  DB_PATH,
};
