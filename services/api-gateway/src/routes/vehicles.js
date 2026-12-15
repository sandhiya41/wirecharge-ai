const express = require('express');
const { db, generateId } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const {
  checkVehicleCompatibility,
  checkVehicleStationCompatibility,
  VEHICLE_CATEGORY_PROFILES,
} = require('../services/compatibility');

const router = express.Router();

const VALID_CATEGORIES = Object.keys(VEHICLE_CATEGORY_PROFILES);
const VALID_COMPAT = ['dynamic_and_static', 'static_only', 'conventional_only', 'unknown'];

function formatVehicle(row) {
  const compat = checkVehicleCompatibility(row);
  return {
    id: row.id,
    userId: row.user_id,
    vehicleName: row.vehicle_name,
    manufacturer: row.manufacturer,
    model: row.model,
    category: row.category,
    registrationId: row.registration_id,
    batteryCapacityKwh: Number(row.battery_capacity_kwh),
    currentBatteryPct: Number(row.current_battery_pct),
    maxChargingPowerKw: Number(row.max_charging_power_kw),
    wirelessCompatibility: row.wireless_compatibility,
    compatibilityLabel: compat.compatibilityStatus,
    compatibilityDetails: compat,
    supportedStandards: compat.supportedStandards,
    curbWeightKg: Number(row.curb_weight_kg || 1850),
    createdAt: row.created_at,
  };
}

router.get('/', requireAuth, (req, res) => {
  const { search = '', category = '' } = req.query;
  let sql = req.user.role === 'admin' && req.query.scope === 'all'
    ? 'SELECT * FROM vehicles WHERE 1=1'
    : 'SELECT * FROM vehicles WHERE user_id = ?';
  const params = req.user.role === 'admin' && req.query.scope === 'all' ? [] : [req.user.id];

  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (search) {
    sql += ' AND (vehicle_name LIKE ? OR manufacturer LIKE ? OR model LIKE ? OR registration_id LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q, q);
  }
  sql += ' ORDER BY created_at DESC';

  const rows = db.prepare(sql).all(...params);
  return res.json({ vehicles: rows.map(formatVehicle) });
});

router.post('/', requireAuth, (req, res) => {
  const {
    vehicleName,
    manufacturer,
    model,
    category,
    registrationId,
    batteryCapacityKwh,
    currentBatteryPct,
    maxChargingPowerKw,
    wirelessCompatibility = 'unknown',
    supportedStandards = ['CCS2'],
    curbWeightKg,
  } = req.body || {};

  if (!vehicleName || !manufacturer || !model || !category || !registrationId) {
    return res.status(400).json({ error: 'All vehicle identification fields are required.' });
  }
  if (!VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `Invalid vehicle category. Allowed: ${VALID_CATEGORIES.join(', ')}` });
  }
  if (!VALID_COMPAT.includes(wirelessCompatibility)) {
    return res.status(400).json({ error: `Invalid wireless compatibility value.` });
  }

  const cap = Number(batteryCapacityKwh);
  const pct = Number(currentBatteryPct);
  const maxKw = Number(maxChargingPowerKw);
  if (!(cap > 0) || pct < 0 || pct > 100 || !(maxKw > 0)) {
    return res.status(400).json({ error: 'Invalid battery capacity, percentage (0-100), or charging power.' });
  }

  const existingReg = db.prepare('SELECT id FROM vehicles WHERE registration_id = ?').get(registrationId.trim().toUpperCase());
  if (existingReg) {
    return res.status(409).json({ error: 'Vehicle registration identifier already exists.' });
  }

  const id = generateId('veh');
  const weight = Number(curbWeightKg) || VEHICLE_CATEGORY_PROFILES[category].defaultWeightKg;
  const stds = Array.isArray(supportedStandards)
    ? supportedStandards
    : String(supportedStandards).split(',').map((s) => s.trim()).filter(Boolean);

  db.prepare(`
    INSERT INTO vehicles (
      id, user_id, vehicle_name, manufacturer, model, category, registration_id,
      battery_capacity_kwh, current_battery_pct, max_charging_power_kw,
      wireless_compatibility, supported_standards, curb_weight_kg
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user.id,
    vehicleName.trim(),
    manufacturer.trim(),
    model.trim(),
    category,
    registrationId.trim().toUpperCase(),
    cap,
    pct,
    maxKw,
    wirelessCompatibility,
    JSON.stringify(stds),
    weight
  );

  const created = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  return res.status(201).json({ vehicle: formatVehicle(created) });
});

router.put('/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Vehicle not found.' });
  if (req.user.role !== 'admin' && existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const {
    vehicleName,
    manufacturer,
    model,
    category,
    batteryCapacityKwh,
    currentBatteryPct,
    maxChargingPowerKw,
    wirelessCompatibility,
    supportedStandards,
    curbWeightKg,
  } = req.body || {};

  if (category && !VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'Invalid vehicle category.' });
  }
  if (wirelessCompatibility && !VALID_COMPAT.includes(wirelessCompatibility)) {
    return res.status(400).json({ error: 'Invalid wireless compatibility code.' });
  }

  const stdsJson = supportedStandards
    ? JSON.stringify(
        Array.isArray(supportedStandards)
          ? supportedStandards
          : String(supportedStandards).split(',').map((s) => s.trim()).filter(Boolean)
      )
    : existing.supported_standards;

  db.prepare(`
    UPDATE vehicles
    SET vehicle_name = ?, manufacturer = ?, model = ?, category = ?,
        battery_capacity_kwh = ?, current_battery_pct = ?, max_charging_power_kw = ?,
        wireless_compatibility = ?, supported_standards = ?, curb_weight_kg = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    vehicleName ?? existing.vehicle_name,
    manufacturer ?? existing.manufacturer,
    model ?? existing.model,
    category ?? existing.category,
    batteryCapacityKwh !== undefined ? Number(batteryCapacityKwh) : existing.battery_capacity_kwh,
    currentBatteryPct !== undefined ? Number(currentBatteryPct) : existing.current_battery_pct,
    maxChargingPowerKw !== undefined ? Number(maxChargingPowerKw) : existing.max_charging_power_kw,
    wirelessCompatibility ?? existing.wireless_compatibility,
    stdsJson,
    curbWeightKg !== undefined ? Number(curbWeightKg) : existing.curb_weight_kg,
    existing.id
  );

  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(existing.id);
  return res.json({ vehicle: formatVehicle(updated) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Vehicle not found.' });
  if (req.user.role !== 'admin' && existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const active = db.prepare("SELECT id FROM charging_sessions WHERE vehicle_id = ? AND status = 'active'").get(existing.id);
  if (active) {
    return res.status(409).json({ error: 'Stop the active charging session before deleting this vehicle.' });
  }

  db.prepare('DELETE FROM vehicles WHERE id = ?').run(existing.id);
  return res.json({ deleted: true, id: existing.id });
});

router.get('/:id/compatibility', requireAuth, (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found.' });
  if (req.user.role !== 'admin' && vehicle.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const stations = db.prepare('SELECT * FROM charging_stations ORDER BY name').all();
  const matrix = stations.map((st) => ({
    stationId: st.id,
    stationName: st.name,
    city: st.city,
    chargingMode: st.charging_mode,
    stationStatus: st.status,
    availableSlots: st.available_slots,
    ...checkVehicleStationCompatibility(vehicle, st),
  }));

  return res.json({
    vehicleCompatibility: checkVehicleCompatibility(vehicle),
    stationMatrix: matrix,
  });
});

module.exports = router;
