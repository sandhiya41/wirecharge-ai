const express = require('express');
const { db } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { startSession, stopSession, getEnrichedSession } = require('../services/chargingEngine');

const router = express.Router();

router.get('/sessions', requireAuth, (req, res) => {
  const { status = '', mode = '' } = req.query;
  let sql = `
    SELECT cs.*,
           v.vehicle_name, v.manufacturer, v.model, v.category, v.battery_capacity_kwh,
           v.max_charging_power_kw, v.wireless_compatibility, v.registration_id,
           st.name AS station_name, st.city AS station_city, st.tariff_per_kwh,
           st.max_power_kw AS station_max_power_kw, st.road_length_km
    FROM charging_sessions cs
    JOIN vehicles v ON v.id = cs.vehicle_id
    JOIN charging_stations st ON st.id = cs.station_id
    WHERE 1=1
  `;
  const params = [];

  if (!(req.user.role === 'admin' && req.query.scope === 'all')) {
    sql += ' AND cs.user_id = ?';
    params.push(req.user.id);
  }
  if (status) {
    sql += ' AND cs.status = ?';
    params.push(status);
  }
  if (mode) {
    sql += ' AND cs.charging_mode = ?';
    params.push(mode);
  }
  sql += ' ORDER BY cs.started_at DESC LIMIT 100';

  const sessions = db.prepare(sql).all(...params);
  return res.json({ sessions });
});

router.get('/dashboard-summary', requireAuth, (req, res) => {
  const isAll = req.user.role === 'admin' && req.query.scope === 'all';
  const whereClause = isAll ? '' : 'WHERE user_id = ?';
  const params = isAll ? [] : [req.user.id];

  const vehicleCount = db.prepare(`SELECT COUNT(*) AS cnt FROM vehicles ${whereClause}`).get(...params).cnt;
  const activeCount = db.prepare(
    `SELECT COUNT(*) AS cnt FROM charging_sessions ${isAll ? "WHERE status = 'active'" : "WHERE user_id = ? AND status = 'active'"}`
  ).get(...params).cnt;

  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(energy_transferred_kwh), 0) AS totalEnergyKwh,
      COALESCE(SUM(estimated_cost_usd), 0) AS totalExpensesUsd,
      COALESCE(AVG(efficiency_pct), 0) AS avgEfficiencyPct,
      COUNT(*) AS totalSessions
    FROM charging_sessions ${whereClause}
  `).get(...params);

  const byMode = db.prepare(`
    SELECT charging_mode,
           COUNT(*) AS sessions,
           COALESCE(SUM(energy_transferred_kwh), 0) AS energyKwh,
           COALESCE(SUM(estimated_cost_usd), 0) AS costUsd,
           COALESCE(AVG(efficiency_pct), 0) AS avgEfficiencyPct
    FROM charging_sessions ${whereClause}
    GROUP BY charging_mode
  `).all(...params);

  const recentTelemetry = db.prepare(`
    SELECT t.* FROM iot_telemetry t
    ${isAll ? '' : 'JOIN vehicles v ON v.id = t.vehicle_id WHERE v.user_id = ?'}
    ORDER BY t.created_at DESC LIMIT 20
  `).all(...params);

  return res.json({
    isSimulated: true,
    totalVehicles: vehicleCount,
    activeSessions: activeCount,
    totalEnergyTransferredKwh: Number(totals.totalEnergyKwh.toFixed(2)),
    totalExpensesUsd: Number(totals.totalExpensesUsd.toFixed(2)),
    avgEfficiencyPct: Number((totals.avgEfficiencyPct || 91.5).toFixed(1)),
    totalSessions: totals.totalSessions,
    modeBreakdown: byMode,
    recentTelemetry: recentTelemetry.reverse(),
  });
});

router.post('/start', requireAuth, (req, res) => {
  const { vehicleId, stationId } = req.body || {};
  if (!vehicleId || !stationId) {
    return res.status(400).json({ error: 'vehicleId and stationId are required.' });
  }
  try {
    const result = startSession({ userId: req.user.id, vehicleId, stationId });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(err.status || 400).json({
      error: err.message,
      compatibility: err.compatibility || null,
    });
  }
});

router.post('/stop/:sessionId', requireAuth, (req, res) => {
  try {
    const session = stopSession(req.params.sessionId, req.user);
    return res.json({ session });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
});

router.get('/sessions/:sessionId', requireAuth, (req, res) => {
  const session = getEnrichedSession(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found.' });
  if (req.user.role !== 'admin' && session.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  return res.json({ session });
});

module.exports = router;
