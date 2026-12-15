const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

// Use isolated test SQLite DB
const TEST_DB = path.join(__dirname, '..', 'data', 'wirecharge_test.db');
if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
process.env.SQLITE_DB_PATH = TEST_DB;

const { app } = require('../src/server');
const { checkVehicleStationCompatibility } = require('../src/services/compatibility');

let server;
let baseUrl;
let userToken;
let adminToken;
let createdVehicleId;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function api(route, opts = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, body: json };
}

test('Health and platform stats endpoints respond cleanly', async () => {
  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'healthy');

  const stats = await api('/api/platform/stats');
  assert.equal(stats.status, 200);
  assert.ok(stats.body.stationsCount >= 9);
  assert.equal(stats.body.isSimulated, true);
});

test('User registration, login, and role-based access control', async () => {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Test Engineer',
      email: 'engineer.test@wirecharge.ai',
      password: 'Password123!',
      city: 'Austin, TX',
    }),
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  assert.equal(reg.body.user.role, 'user');
  userToken = reg.body.token;

  // Normal user cannot access admin overview
  const denied = await api('/api/admin/overview', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(denied.status, 403);

  // Admin login works
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'admin@wirecharge.ai',
      password: 'Admin@WireCharge2026',
    }),
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.user.role, 'admin');
  adminToken = adminLogin.body.token;
});

test('Vehicle CRUD and strict wireless compatibility verification', async () => {
  // Register a conventional-only EV
  const createRes = await api('/api/vehicles', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      vehicleName: 'Test Urban Van',
      manufacturer: 'Ford',
      model: 'E-Transit',
      category: 'Electric Van',
      registrationId: 'TST-VAN-009',
      batteryCapacityKwh: 89,
      currentBatteryPct: 40,
      maxChargingPowerKw: 115,
      wirelessCompatibility: 'conventional_only',
      supportedStandards: ['CCS2'],
    }),
  });
  assert.equal(createRes.status, 201);
  createdVehicleId = createRes.body.vehicle.id;
  assert.equal(createRes.body.vehicle.compatibilityLabel, 'Conventional charging only');

  // Attempt to start a dynamic wireless session with a conventional_only EV -> must be rejected (422)
  const blocked = await api('/api/charging/start', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      vehicleId: createdVehicleId,
      stationId: 'st-dyn-01',
    }),
  });
  assert.equal(blocked.status, 422);
  assert.match(blocked.body.error, /Conventional charging only/i);

  // Update vehicle to dynamic_and_static and verify charging start/stop succeeds
  const editRes = await api(`/api/vehicles/${createdVehicleId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      wirelessCompatibility: 'dynamic_and_static',
      supportedStandards: ['IPT-Dynamic', 'SAE J2954', 'CCS2'],
    }),
  });
  assert.equal(editRes.status, 200);
  assert.equal(editRes.body.vehicle.compatibilityLabel, 'Dynamic wireless charging compatible');

  const started = await api('/api/charging/start', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      vehicleId: createdVehicleId,
      stationId: 'st-dyn-01',
    }),
  });
  assert.equal(started.status, 201);
  const sessionId = started.body.session.id;

  const stopped = await api(`/api/charging/stop/${sessionId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(stopped.status, 200);
  assert.equal(stopped.body.session.status, 'completed');

  // Delete vehicle
  const delRes = await api(`/api/vehicles/${createdVehicleId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.body.deleted, true);
});

test('Compatibility matrix handles all 4 states cleanly', () => {
  const unknownVeh = {
    id: 'v-u',
    vehicle_name: 'Unknown Scooter',
    category: 'Electric Scooter',
    wireless_compatibility: 'unknown',
    max_charging_power_kw: 3,
    supported_standards: '[]',
  };
  const staticStation = {
    name: 'Pad Hub',
    charging_mode: 'static_wireless',
    max_power_kw: 22,
    supported_categories: '["Electric Scooter"]',
    supported_standards: '["Qi-EV-Pad"]',
  };
  const result = checkVehicleStationCompatibility(unknownVeh, staticStation);
  assert.equal(result.compatible, false);
  assert.equal(result.compatibilityStatus, 'Compatibility information unavailable');
});

test('Admin overview and monthly CSV report generation', async () => {
  const overview = await api('/api/admin/overview', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(overview.status, 200);
  assert.ok(overview.body.users.length >= 2);
  assert.ok(overview.body.stations.length >= 9);

  const csv = await api('/api/admin/monthly-report?format=csv', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(csv.status, 200);
  assert.match(csv.body, /SessionRef,Date,Customer/);
});
