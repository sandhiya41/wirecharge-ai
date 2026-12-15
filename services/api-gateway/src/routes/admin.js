const express = require('express');
const { db } = require('../db/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { checkVehicleCompatibility } = require('../services/compatibility');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', (req, res) => {
  const users = db.prepare(
    'SELECT id, full_name, email, role, city, is_active, created_at FROM users ORDER BY created_at DESC'
  ).all();

  const vehicles = db.prepare(`
    SELECT v.*, u.full_name AS owner_name, u.email AS owner_email
    FROM vehicles v
    JOIN users u ON u.id = v.user_id
    ORDER BY v.created_at DESC
  `).all().map((v) => ({
    ...v,
    compatibilityLabel: checkVehicleCompatibility(v).compatibilityStatus,
    supportedStandards: JSON.parse(v.supported_standards || '[]'),
  }));

  const sessions = db.prepare(`
    SELECT cs.*, u.full_name AS owner_name, v.vehicle_name, v.category, st.name AS station_name
    FROM charging_sessions cs
    JOIN users u ON u.id = cs.user_id
    JOIN vehicles v ON v.id = cs.vehicle_id
    JOIN charging_stations st ON st.id = cs.station_id
    ORDER BY cs.started_at DESC
    LIMIT 60
  `).all();

  const stations = db.prepare('SELECT * FROM charging_stations ORDER BY charging_mode, name').all().map((s) => ({
    ...s,
    supportedCategories: JSON.parse(s.supported_categories || '[]'),
    supportedStandards: JSON.parse(s.supported_standards || '[]'),
  }));

  const aiLogs = db.prepare(`
    SELECT l.*, u.full_name AS user_name
    FROM ai_prediction_logs l
    LEFT JOIN users u ON u.id = l.user_id
    ORDER BY l.created_at DESC
    LIMIT 30
  `).all();

  const energyByMode = db.prepare(`
    SELECT charging_mode,
           COUNT(*) AS session_count,
           COALESCE(SUM(energy_transferred_kwh), 0) AS total_kwh,
           COALESCE(SUM(estimated_cost_usd), 0) AS total_revenue_usd,
           COALESCE(AVG(efficiency_pct), 0) AS avg_efficiency_pct
    FROM charging_sessions
    GROUP BY charging_mode
  `).all();

  const energyByCategory = db.prepare(`
    SELECT v.category,
           COUNT(cs.id) AS session_count,
           COALESCE(SUM(cs.energy_transferred_kwh), 0) AS total_kwh
    FROM vehicles v
    LEFT JOIN charging_sessions cs ON cs.vehicle_id = v.id
    GROUP BY v.category
  `).all();

  const contactMessages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 20').all();

  return res.json({
    users,
    vehicles,
    sessions,
    stations,
    aiLogs,
    energyByMode,
    energyByCategory,
    contactMessages,
  });
});

router.patch('/users/:id/toggle', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (user.id === req.user.id) return res.status(400).json({ error: 'Cannot deactivate your own admin account.' });

  const nextActive = user.is_active ? 0 : 1;
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(nextActive, user.id);
  return res.json({ id: user.id, isActive: Boolean(nextActive) });
});

router.get('/monthly-report', (req, res) => {
  const format = req.query.format || 'json';
  const rows = db.prepare(`
    SELECT bt.session_ref, bt.created_at, u.full_name, u.email, v.vehicle_name, v.category,
           st.name AS station_name, bt.charging_mode, bt.energy_transferred_kwh,
           bt.duration_seconds, bt.tariff_per_kwh, bt.amount_usd, bt.payment_status
    FROM billing_transactions bt
    JOIN users u ON u.id = bt.user_id
    JOIN vehicles v ON v.id = bt.vehicle_id
    JOIN charging_stations st ON st.id = bt.station_id
    ORDER BY bt.created_at DESC
  `).all();

  const totals = rows.reduce(
    (acc, r) => {
      acc.totalEnergyKwh += Number(r.energy_transferred_kwh);
      acc.totalRevenueUsd += Number(r.amount_usd);
      return acc;
    },
    { totalEnergyKwh: 0, totalRevenueUsd: 0 }
  );

  if (format === 'csv') {
    const headers = [
      'SessionRef', 'Date', 'Customer', 'Email', 'Vehicle', 'Category',
      'Station', 'Mode', 'Energy_kWh', 'Duration_Sec', 'Tariff_USD', 'Total_USD', 'Status',
    ];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.session_ref, r.created_at, `"${r.full_name}"`, r.email, `"${r.vehicle_name}"`,
          `"${r.category}"`, `"${r.station_name}"`, r.charging_mode, r.energy_transferred_kwh,
          r.duration_seconds, r.tariff_per_kwh, r.amount_usd, r.payment_status,
        ].join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="wirecharge-monthly-report.csv"');
    return res.send(csvLines.join('\n'));
  }

  return res.json({
    generatedAt: new Date().toISOString(),
    period: new Date().toISOString().slice(0, 7),
    isSimulated: true,
    totalTransactions: rows.length,
    totalEnergyKwh: Number(totals.totalEnergyKwh.toFixed(2)),
    totalRevenueUsd: Number(totals.totalRevenueUsd.toFixed(2)),
    rows,
  });
});

module.exports = router;
