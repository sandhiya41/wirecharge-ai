const express = require('express');
const { db, generateId } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';

async function forwardToAI(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(`${AI_SERVICE_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.detail || 'AI service returned an error.');
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

router.get('/metrics', async (req, res) => {
  try {
    const data = await forwardToAI('/api/ai/model-metrics');
    return res.json(data);
  } catch (err) {
    return res.status(503).json({
      error: 'Python AI/ML microservice is offline. Start services/ai-ml-service to enable ML inference.',
      aiServiceUrl: AI_SERVICE_URL,
    });
  }
});

router.post('/predict-consumption', requireAuth, async (req, res) => {
  try {
    const data = await forwardToAI('/api/ai/predict-consumption', {
      method: 'POST',
      body: JSON.stringify(req.body),
    });
    db.prepare(
      'INSERT INTO ai_prediction_logs (id, user_id, prediction_type, input_json, output_json) VALUES (?, ?, ?, ?, ?)'
    ).run(generateId('ai'), req.user.id, 'battery_consumption', JSON.stringify(req.body), JSON.stringify(data));
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 503).json({ error: err.message });
  }
});

router.get('/forecast-demand', requireAuth, async (req, res) => {
  try {
    const hours = req.query.hours || 24;
    const temp = req.query.ambient_temp_c || 21.0;
    const data = await forwardToAI(`/api/ai/forecast-demand?hours=${encodeURIComponent(hours)}&ambient_temp_c=${encodeURIComponent(temp)}`);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 503).json({ error: err.message });
  }
});

router.post('/predict-cost', requireAuth, async (req, res) => {
  try {
    const data = await forwardToAI('/api/ai/predict-cost', {
      method: 'POST',
      body: JSON.stringify(req.body),
    });
    db.prepare(
      'INSERT INTO ai_prediction_logs (id, user_id, prediction_type, input_json, output_json) VALUES (?, ?, ?, ?, ?)'
    ).run(generateId('ai'), req.user.id, 'charging_cost', JSON.stringify(req.body), JSON.stringify(data));
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 503).json({ error: err.message });
  }
});

router.post('/recommend', requireAuth, async (req, res) => {
  try {
    const { vehicleId, tripDistanceKm = 45, targetBatteryPct = 85, urgency = 'normal' } = req.body || {};
    let payload = req.body;

    if (vehicleId) {
      const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId);
      if (!vehicle) return res.status(404).json({ error: 'Vehicle not found.' });
      const stations = db.prepare('SELECT * FROM charging_stations').all().map((s) => ({
        id: s.id,
        name: s.name,
        city: s.city,
        charging_mode: s.charging_mode,
        max_power_kw: Number(s.max_power_kw),
        tariff_per_kwh: Number(s.tariff_per_kwh),
        available_slots: Number(s.available_slots),
        supported_categories: JSON.parse(s.supported_categories || '[]'),
        status: s.status,
      }));

      payload = {
        vehicle_category: vehicle.category,
        battery_capacity_kwh: Number(vehicle.battery_capacity_kwh),
        current_battery_pct: Number(vehicle.current_battery_pct),
        target_battery_pct: Number(targetBatteryPct),
        max_charging_power_kw: Number(vehicle.max_charging_power_kw),
        wireless_compatibility: vehicle.wireless_compatibility,
        trip_distance_km: Number(tripDistanceKm),
        urgency,
        stations,
      };
    }

    const data = await forwardToAI('/api/ai/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    db.prepare(
      'INSERT INTO ai_prediction_logs (id, user_id, prediction_type, input_json, output_json) VALUES (?, ?, ?, ?, ?)'
    ).run(generateId('ai'), req.user.id, 'charging_recommendation', JSON.stringify(payload), JSON.stringify(data));
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 503).json({ error: err.message });
  }
});

module.exports = router;
