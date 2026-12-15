const express = require('express');
const { db, generateId } = require('../db/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

function formatStation(row) {
  return {
    id: row.id,
    stationCode: row.station_code,
    name: row.name,
    city: row.city,
    address: row.address,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    chargingMode: row.charging_mode,
    maxPowerKw: Number(row.max_power_kw),
    tariffPerKwh: Number(row.tariff_per_kwh),
    totalSlots: Number(row.total_slots),
    availableSlots: Number(row.available_slots),
    supportedCategories: JSON.parse(row.supported_categories || '[]'),
    supportedStandards: JSON.parse(row.supported_standards || '[]'),
    roadLengthKm: Number(row.road_length_km || 0),
    status: row.status,
    efficiencyRating: Number(row.efficiency_rating),
    createdAt: row.created_at,
  };
}

// Public / authenticated station discovery with filters
router.get('/', (req, res) => {
  const { mode = '', category = '', search = '', status = '', city = '' } = req.query;
  let sql = 'SELECT * FROM charging_stations WHERE 1=1';
  const params = [];

  if (mode) {
    sql += ' AND charging_mode = ?';
    params.push(mode);
  }
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (city) {
    sql += ' AND city LIKE ?';
    params.push(`%${city}%`);
  }
  if (search) {
    sql += ' AND (name LIKE ? OR city LIKE ? OR address LIKE ? OR station_code LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q, q);
  }
  sql += ' ORDER BY charging_mode, name';

  let stations = db.prepare(sql).all(...params).map(formatStation);
  if (category) {
    stations = stations.filter((s) => s.supportedCategories.includes(category));
  }

  return res.json({ stations });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const {
    stationCode,
    name,
    city,
    address,
    latitude = 37.7749,
    longitude = -122.4194,
    chargingMode,
    maxPowerKw,
    tariffPerKwh = 0.28,
    totalSlots = 6,
    availableSlots,
    supportedCategories = ['Electric Car'],
    supportedStandards = ['CCS2'],
    roadLengthKm = 0,
    status = 'online',
    efficiencyRating = 0.92,
  } = req.body || {};

  if (!stationCode || !name || !city || !address || !chargingMode || !maxPowerKw) {
    return res.status(400).json({ error: 'Station code, name, city, address, chargingMode, and maxPowerKw are required.' });
  }

  const id = generateId('st');
  const slots = Number(totalSlots);
  const avail = availableSlots !== undefined ? Number(availableSlots) : slots;

  try {
    db.prepare(`
      INSERT INTO charging_stations (
        id, station_code, name, city, address, latitude, longitude, charging_mode,
        max_power_kw, tariff_per_kwh, total_slots, available_slots,
        supported_categories, supported_standards, road_length_km, status, efficiency_rating
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      stationCode.trim().toUpperCase(),
      name.trim(),
      city.trim(),
      address.trim(),
      Number(latitude),
      Number(longitude),
      chargingMode,
      Number(maxPowerKw),
      Number(tariffPerKwh),
      slots,
      avail,
      JSON.stringify(Array.isArray(supportedCategories) ? supportedCategories : [supportedCategories]),
      JSON.stringify(Array.isArray(supportedStandards) ? supportedStandards : [supportedStandards]),
      Number(roadLengthKm || 0),
      status,
      Number(efficiencyRating)
    );
  } catch (err) {
    return res.status(409).json({ error: 'Station code already exists or invalid payload.' });
  }

  const created = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(id);
  return res.status(201).json({ station: formatStation(created) });
});

router.put('/:id', requireAuth, requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Station not found.' });

  const b = req.body || {};
  db.prepare(`
    UPDATE charging_stations
    SET name = ?, city = ?, address = ?, charging_mode = ?, max_power_kw = ?,
        tariff_per_kwh = ?, total_slots = ?, available_slots = ?,
        supported_categories = ?, supported_standards = ?, road_length_km = ?,
        status = ?, efficiency_rating = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.city ?? existing.city,
    b.address ?? existing.address,
    b.chargingMode ?? existing.charging_mode,
    b.maxPowerKw !== undefined ? Number(b.maxPowerKw) : existing.max_power_kw,
    b.tariffPerKwh !== undefined ? Number(b.tariffPerKwh) : existing.tariff_per_kwh,
    b.totalSlots !== undefined ? Number(b.totalSlots) : existing.total_slots,
    b.availableSlots !== undefined ? Number(b.availableSlots) : existing.available_slots,
    b.supportedCategories ? JSON.stringify(b.supportedCategories) : existing.supported_categories,
    b.supportedStandards ? JSON.stringify(b.supportedStandards) : existing.supported_standards,
    b.roadLengthKm !== undefined ? Number(b.roadLengthKm) : existing.road_length_km,
    b.status ?? existing.status,
    b.efficiencyRating !== undefined ? Number(b.efficiencyRating) : existing.efficiency_rating,
    existing.id
  );

  const updated = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(existing.id);
  return res.json({ station: formatStation(updated) });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Station not found.' });

  const active = db.prepare("SELECT id FROM charging_sessions WHERE station_id = ? AND status = 'active'").get(existing.id);
  if (active) {
    return res.status(409).json({ error: 'Cannot delete station while a charging session is active.' });
  }

  db.prepare('DELETE FROM charging_stations WHERE id = ?').run(existing.id);
  return res.json({ deleted: true, id: existing.id });
});

module.exports = router;
