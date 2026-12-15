/**
 * WireCharge AI - Real-Time Charging Simulation & Telemetry Engine
 * =================================================================
 * Simulates Dynamic Wireless (moving over electrified road coils),
 * Static Wireless (resonant pad alignment), and Conventional DC/AC charging.
 * Broadcasts live frames over WebSocket and persists to SQLite/Telemetry store.
 * All simulated hardware telemetry is explicitly flagged `isSimulated: true`.
 */

const { db, liveCache, generateId } = require('../db/database');
const { checkVehicleStationCompatibility } = require('./compatibility');

let wssRef = null;
let tickTimer = null;
let tickCounter = 0;

function attachWebSocketServer(wss) {
  wssRef = wss;
}

function broadcast(eventType, payload) {
  if (!wssRef) return;
  const msg = JSON.stringify({ event: eventType, timestamp: new Date().toISOString(), data: payload });
  for (const client of wssRef.clients) {
    if (client.readyState === 1) {
      client.send(msg);
    }
  }
}

function createNotification(userId, title, message, type = 'info') {
  const id = generateId('notif');
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)'
  ).run(id, userId, title, message, type);

  const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  broadcast('notification', notif);
  return notif;
}

function startSession({ userId, vehicleId, stationId }) {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId);
  if (!vehicle) {
    const err = new Error('Vehicle not found.');
    err.status = 404;
    throw err;
  }
  if (vehicle.user_id !== userId) {
    const user = db.prepare('SELECT role FROM users WHERE id = ?').get(userId);
    if (!user || user.role !== 'admin') {
      const err = new Error('You do not own this vehicle.');
      err.status = 403;
      throw err;
    }
  }

  const station = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(stationId);
  if (!station) {
    const err = new Error('Charging station not found.');
    err.status = 404;
    throw err;
  }
  if (station.status === 'maintenance') {
    const err = new Error(`Station "${station.name}" is currently under maintenance.`);
    err.status = 400;
    throw err;
  }
  if (station.available_slots <= 0) {
    const err = new Error(`Station "${station.name}" has no available slots.`);
    err.status = 409;
    throw err;
  }

  const existingActive = db.prepare(
    "SELECT id FROM charging_sessions WHERE vehicle_id = ? AND status = 'active'"
  ).get(vehicleId);
  if (existingActive) {
    const err = new Error('This vehicle already has an active charging session.');
    err.status = 409;
    throw err;
  }

  // Enforce strict compatibility verification!
  const compat = checkVehicleStationCompatibility(vehicle, station);
  if (!compat.compatible) {
    createNotification(
      vehicle.user_id,
      'Charging Blocked: Incompatible Hardware',
      `${vehicle.vehicle_name} cannot charge at ${station.name}. ${compat.reason}`,
      'alert'
    );
    const err = new Error(compat.reason);
    err.status = 422;
    err.compatibility = compat;
    throw err;
  }

  const sessionId = generateId('sess');
  const mode = station.charging_mode;
  const initialPower = Number((compat.effectiveMaxPowerKw * Number(station.efficiency_rating)).toFixed(2));
  const initialSpeed = mode === 'dynamic_wireless' ? 72.0 : 0.0;
  const roadSeg =
    mode === 'dynamic_wireless'
      ? 'DYN-SEG-01'
      : mode === 'static_wireless'
      ? 'STATIC-PAD-A1'
      : 'CCS2-BAY-01';
  const padStatus =
    mode === 'dynamic_wireless'
      ? 'road_coil_energized'
      : mode === 'static_wireless'
      ? 'pad_coupled_aligned'
      : 'dc_cable_locked';

  db.prepare(`
    INSERT INTO charging_sessions (
      id, user_id, vehicle_id, station_id, charging_mode, status,
      start_battery_pct, current_battery_pct, current_power_kw, vehicle_speed_kmh,
      efficiency_pct, energy_transferred_kwh, estimated_cost_usd, duration_seconds,
      road_segment_id, pad_status, is_simulated
    ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, 1)
  `).run(
    sessionId,
    vehicle.user_id,
    vehicle.id,
    station.id,
    mode,
    vehicle.current_battery_pct,
    vehicle.current_battery_pct,
    initialPower,
    initialSpeed,
    Number((Number(station.efficiency_rating) * 100).toFixed(1)),
    roadSeg,
    padStatus
  );

  // Decrement available slots
  const newAvail = Math.max(0, station.available_slots - 1);
  const newStatus = newAvail === 0 ? 'busy' : station.status;
  db.prepare('UPDATE charging_stations SET available_slots = ?, status = ? WHERE id = ?').run(
    newAvail,
    newStatus,
    station.id
  );

  const session = getEnrichedSession(sessionId);
  liveCache.activeSessions.set(sessionId, session);

  createNotification(
    vehicle.user_id,
    'Simulated Charging Started',
    `${vehicle.vehicle_name} started ${mode.replace('_', ' ')} at ${station.name} (${initialPower} kW, simulated).`,
    'success'
  );

  broadcast('session_started', session);
  return { session, compatibility: compat };
}

function stopSession(sessionId, requesterUser) {
  const session = db.prepare('SELECT * FROM charging_sessions WHERE id = ?').get(sessionId);
  if (!session) {
    const err = new Error('Charging session not found.');
    err.status = 404;
    throw err;
  }
  if (requesterUser && requesterUser.role !== 'admin' && session.user_id !== requesterUser.id) {
    const err = new Error('Access denied for this charging session.');
    err.status = 403;
    throw err;
  }
  if (session.status !== 'active') {
    return getEnrichedSession(sessionId);
  }

  db.prepare(`
    UPDATE charging_sessions
    SET status = 'completed', current_power_kw = 0, vehicle_speed_kmh = 0,
        pad_status = 'session_completed', ended_at = datetime('now')
    WHERE id = ?
  `).run(sessionId);

  // Update vehicle SoC
  db.prepare('UPDATE vehicles SET current_battery_pct = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
    session.current_battery_pct,
    session.vehicle_id
  );

  // Restore station slot
  const station = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(session.station_id);
  if (station) {
    const restoredSlots = Math.min(station.total_slots, station.available_slots + 1);
    const nextStatus = station.status === 'maintenance' ? 'maintenance' : 'online';
    db.prepare('UPDATE charging_stations SET available_slots = ?, status = ? WHERE id = ?').run(
      restoredSlots,
      nextStatus,
      station.id
    );
  }

  // Create billing transaction
  const tariff = station ? Number(station.tariff_per_kwh) : 0.28;
  const amount = Number(Math.max(0.15, Number(session.estimated_cost_usd)).toFixed(2));
  const billId = generateId('bill');
  db.prepare(`
    INSERT INTO billing_transactions (
      id, session_ref, user_id, vehicle_id, station_id, charging_mode,
      energy_transferred_kwh, duration_seconds, tariff_per_kwh, amount_usd, payment_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')
  `).run(
    billId,
    `INV-${sessionId.toUpperCase()}`,
    session.user_id,
    session.vehicle_id,
    session.station_id,
    session.charging_mode,
    Number(session.energy_transferred_kwh),
    Number(session.duration_seconds),
    tariff,
    amount
  );

  liveCache.activeSessions.delete(sessionId);
  const completed = getEnrichedSession(sessionId);

  createNotification(
    session.user_id,
    'Charging Session Completed',
    `Transferred ${Number(session.energy_transferred_kwh).toFixed(2)} kWh ($${amount.toFixed(2)}) — Battery at ${Number(session.current_battery_pct).toFixed(1)}%.`,
    'info'
  );

  broadcast('session_stopped', completed);
  return completed;
}

function getEnrichedSession(sessionId) {
  return db.prepare(`
    SELECT cs.*,
           v.vehicle_name, v.manufacturer, v.model, v.category, v.battery_capacity_kwh,
           v.max_charging_power_kw, v.wireless_compatibility, v.registration_id,
           st.name AS station_name, st.city AS station_city, st.tariff_per_kwh,
           st.max_power_kw AS station_max_power_kw, st.road_length_km
    FROM charging_sessions cs
    JOIN vehicles v ON v.id = cs.vehicle_id
    JOIN charging_stations st ON st.id = cs.station_id
    WHERE cs.id = ?
  `).get(sessionId);
}

function stepSimulationTick() {
  tickCounter += 1;
  const active = db.prepare(`
    SELECT cs.*, v.battery_capacity_kwh, v.max_charging_power_kw,
           st.max_power_kw AS station_max_power_kw, st.tariff_per_kwh, st.efficiency_rating
    FROM charging_sessions cs
    JOIN vehicles v ON v.id = cs.vehicle_id
    JOIN charging_stations st ON st.id = cs.station_id
    WHERE cs.status = 'active'
  `).all();

  if (active.length === 0) return;

  const dtSeconds = 2; // Simulated tick interval
  const acceleratedTimeScale = 12; // 1 real 2s tick simulates 24s of charging for crisp live demo UX

  for (const s of active) {
    const maxAllowedKw = Math.min(Number(s.max_charging_power_kw), Number(s.station_max_power_kw));
    let speedKmh = 0;
    let effPct = Number(s.efficiency_rating) * 100;
    let roadSeg = s.road_segment_id;
    let padStatus = s.pad_status;

    if (s.charging_mode === 'dynamic_wireless') {
      speedKmh = Number((68 + 11 * Math.sin(tickCounter * 0.45)).toFixed(1));
      const segNum = ((tickCounter + s.duration_seconds) % 12) + 1;
      roadSeg = `DYN-SEG-${String(segNum).padStart(2, '0')}`;
      effPct = Number((86 + 3.5 * Math.cos(tickCounter * 0.3)).toFixed(1));
      padStatus = 'road_coil_energized';
    } else if (s.charging_mode === 'static_wireless') {
      speedKmh = 0;
      effPct = Number((91 + 2.2 * Math.sin(tickCounter * 0.25)).toFixed(1));
      roadSeg = 'STATIC-PAD-A1';
      padStatus = 'pad_coupled_aligned';
    } else {
      speedKmh = 0;
      effPct = 95.8;
      roadSeg = 'CCS2-BAY-02';
      padStatus = 'dc_cable_locked';
    }

    let powerKw = maxAllowedKw * (effPct / 100);
    if (s.current_battery_pct > 85) {
      powerKw *= Math.max(0.25, (100 - s.current_battery_pct) / 15);
    }
    powerKw = Number(powerKw.toFixed(2));

    const simHours = (dtSeconds * acceleratedTimeScale) / 3600;
    const energyDelta = Number((powerKw * simHours).toFixed(4));
    const newEnergy = Number((Number(s.energy_transferred_kwh) + energyDelta).toFixed(4));
    const socDelta = (energyDelta / Number(s.battery_capacity_kwh)) * 100;
    const newSoc = Number(Math.min(100, Number(s.current_battery_pct) + socDelta).toFixed(2));
    const newDuration = Number(s.duration_seconds) + dtSeconds * acceleratedTimeScale;
    const newCost = Number((newEnergy * Number(s.tariff_per_kwh)).toFixed(2));

    db.prepare(`
      UPDATE charging_sessions
      SET current_battery_pct = ?, current_power_kw = ?, vehicle_speed_kmh = ?,
          efficiency_pct = ?, energy_transferred_kwh = ?, estimated_cost_usd = ?,
          duration_seconds = ?, road_segment_id = ?, pad_status = ?
      WHERE id = ?
    `).run(
      newSoc,
      powerKw,
      speedKmh,
      effPct,
      newEnergy,
      newCost,
      newDuration,
      roadSeg,
      padStatus,
      s.id
    );

    db.prepare('UPDATE vehicles SET current_battery_pct = ? WHERE id = ?').run(newSoc, s.vehicle_id);

    // Record telemetry packet
    const telemetryPacket = {
      id: generateId('tel'),
      sessionId: s.id,
      vehicleId: s.vehicle_id,
      mode: s.charging_mode,
      speedKmh,
      powerKw,
      efficiencyPct: effPct,
      socPct: newSoc,
      packTempC: Number((29.0 + powerKw * 0.08).toFixed(1)),
      energyDeltaKwh: energyDelta,
      roadSegmentId: roadSeg,
      padStatus,
      isSimulated: true,
      source: 'wirecharge-simulation-engine',
    };

    db.prepare(`
      INSERT INTO iot_telemetry (
        id, session_id, vehicle_id, mode, speed_kmh, power_kw, efficiency_pct,
        soc_pct, pack_temp_c, energy_delta_kwh, road_segment_id, pad_status, is_simulated, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      telemetryPacket.id,
      telemetryPacket.sessionId,
      telemetryPacket.vehicleId,
      telemetryPacket.mode,
      telemetryPacket.speedKmh,
      telemetryPacket.powerKw,
      telemetryPacket.efficiencyPct,
      telemetryPacket.socPct,
      telemetryPacket.packTempC,
      telemetryPacket.energyDeltaKwh,
      telemetryPacket.roadSegmentId,
      telemetryPacket.padStatus,
      telemetryPacket.source
    );

    const enriched = getEnrichedSession(s.id);
    liveCache.activeSessions.set(s.id, enriched);
    liveCache.latestTelemetry.set(s.vehicle_id, telemetryPacket);

    broadcast('telemetry_tick', { session: enriched, telemetry: telemetryPacket });

    // Auto-complete at 100% SoC
    if (newSoc >= 100) {
      stopSession(s.id, null);
    }
  }
}

function ingestExternalTelemetry(packet) {
  const id = generateId('tel');
  const soc = Number(packet.socPct ?? 50);
  const powerKw = Number(packet.powerKw ?? 0);
  const speedKmh = Number(packet.speedKmh ?? 0);
  const effPct = Number(packet.efficiencyPct ?? 90);
  const packTempC = Number(packet.packTempC ?? 30);
  const energyDelta = Number(packet.energyDeltaKwh ?? 0);

  db.prepare(`
    INSERT INTO iot_telemetry (
      id, session_id, vehicle_id, mode, speed_kmh, power_kw, efficiency_pct,
      soc_pct, pack_temp_c, energy_delta_kwh, road_segment_id, pad_status, is_simulated, source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    packet.sessionId || null,
    packet.vehicleId || 'SIM-EV-001',
    packet.mode || 'dynamic_wireless',
    speedKmh,
    powerKw,
    effPct,
    soc,
    packTempC,
    energyDelta,
    packet.roadSegmentId || 'DYN-SEG-01',
    packet.padStatus || 'road_coil_energized',
    packet.source || 'external-iot-simulator'
  );

  const stored = {
    id,
    ...packet,
    isSimulated: true,
    receivedAt: new Date().toISOString(),
  };
  liveCache.latestTelemetry.set(stored.vehicleId, stored);
  broadcast('iot_telemetry', stored);
  return stored;
}

function startEngineLoop() {
  if (tickTimer) return;
  tickTimer = setInterval(stepSimulationTick, 2000);
}

function stopEngineLoop() {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}

module.exports = {
  attachWebSocketServer,
  startEngineLoop,
  stopEngineLoop,
  startSession,
  stopSession,
  getEnrichedSession,
  createNotification,
  ingestExternalTelemetry,
  broadcast,
};
