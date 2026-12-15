const express = require('express');
const { db } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const isAll = req.user.role === 'admin' && req.query.scope === 'all';
  const sql = `
    SELECT bt.*, v.vehicle_name, v.registration_id, st.name AS station_name, st.city AS station_city
    FROM billing_transactions bt
    JOIN vehicles v ON v.id = bt.vehicle_id
    JOIN charging_stations st ON st.id = bt.station_id
    ${isAll ? '' : 'WHERE bt.user_id = ?'}
    ORDER BY bt.created_at DESC
    LIMIT 100
  `;
  const transactions = isAll ? db.prepare(sql).all() : db.prepare(sql).all(req.user.id);
  const totalSpent = transactions.reduce((acc, t) => acc + Number(t.amount_usd || 0), 0);
  const totalEnergy = transactions.reduce((acc, t) => acc + Number(t.energy_transferred_kwh || 0), 0);

  return res.json({
    transactions,
    summary: {
      totalSpentUsd: Number(totalSpent.toFixed(2)),
      totalEnergyKwh: Number(totalEnergy.toFixed(2)),
      invoiceCount: transactions.length,
    },
  });
});

module.exports = router;
