const express = require('express');
const { db, generateId } = require('../db/database');
const { ingestExternalTelemetry } = require('../services/chargingEngine');
const { liveCache } = require('../db/database');

const router = express.Router();

// IoT Hardware Telemetry Ingestion (C++ / Python Simulator -> API Gateway)
router.post('/telemetry', (req, res) => {
  const payload = req.body || {};
  if (!payload.vehicleId) {
    return res.status(400).json({ error: 'vehicleId is required in IoT telemetry frame.' });
  }
  const stored = ingestExternalTelemetry(payload);
  return res.status(202).json({ accepted: true, telemetry: stored });
});

router.get('/latest', (req, res) => {
  const recent = db.prepare('SELECT * FROM iot_telemetry ORDER BY created_at DESC LIMIT 25').all();
  return res.json({
    isSimulated: true,
    cachedVehicles: Array.from(liveCache.latestTelemetry.values()),
    recentFrames: recent,
  });
});

module.exports = router;
