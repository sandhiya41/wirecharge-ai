require('dotenv').config();
const http = require('node:http');
const express = require('express');
const cors = require('cors');
const { WebSocketServer } = require('ws');

const { db } = require('./db/database');
const { checkVehicleCompatibility } = require('./services/compatibility');
const { attachWebSocketServer, startEngineLoop } = require('./services/chargingEngine');

const authRoutes = require('./routes/auth');
const vehicleRoutes = require('./routes/vehicles');
const stationRoutes = require('./routes/stations');
const chargingRoutes = require('./routes/charging');
const aiRoutes = require('./routes/ai');
const billingRoutes = require('./routes/billing');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const iotRoutes = require('./routes/iot');
const contactRoutes = require('./routes/contact');

const app = express();
const PORT = Number(process.env.PORT || 4000);
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: ALLOWED_ORIGINS.length > 0 ? ALLOWED_ORIGINS : '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Health & Service Discovery
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'wirecharge-api-gateway',
    dbMode: process.env.DB_MODE || 'local',
    isSimulatedMode: true,
    timestamp: new Date().toISOString(),
  });
});

// Public platform telemetry stats for Landing Page
app.get('/api/platform/stats', (req, res) => {
  const stationsCount = db.prepare('SELECT COUNT(*) AS cnt FROM charging_stations').get().cnt;
  const vehiclesCount = db.prepare('SELECT COUNT(*) AS cnt FROM vehicles').get().cnt;
  const sessionsCount = db.prepare('SELECT COUNT(*) AS cnt FROM charging_sessions').get().cnt;
  const totalKwh = db.prepare('SELECT COALESCE(SUM(energy_transferred_kwh), 0) AS kwh FROM charging_sessions').get().kwh;
  const roadKm = db.prepare('SELECT COALESCE(SUM(road_length_km), 0) AS km FROM charging_stations').get().km;

  res.json({
    isSimulated: true,
    stationsCount,
    vehiclesCount,
    sessionsCount,
    totalEnergyKwh: Number(totalKwh.toFixed(1)),
    electrifiedRoadKm: Number(roadKm.toFixed(1)),
  });
});

// Standalone compatibility evaluator endpoint
app.post('/api/compatibility/check', (req, res) => {
  const { category = 'Electric Car', wirelessCompatibility = 'unknown', maxChargingPowerKw = 50, supportedStandards = [] } = req.body || {};
  const result = checkVehicleCompatibility({
    id: 'preview',
    vehicle_name: `${category} Preview`,
    category,
    wireless_compatibility: wirelessCompatibility,
    max_charging_power_kw: maxChargingPowerKw,
    supported_standards: supportedStandards,
  });
  res.json(result);
});

// Microservice Route Mounting
app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/charging', chargingRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/iot', iotRoutes);
app.use('/api/contact', contactRoutes);

app.use((err, req, res, next) => {
  console.error('[API Gateway Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      event: 'connected',
      timestamp: new Date().toISOString(),
      data: { message: 'Connected to WireCharge AI real-time simulated telemetry stream', isSimulated: true },
    })
  );
});

attachWebSocketServer(wss);

if (require.main === module) {
  startEngineLoop();
  server.listen(PORT, () => {
    console.log(`[WireCharge API Gateway] Listening on http://127.0.0.1:${PORT} (WebSocket /ws)`);
  });
}

module.exports = { app, server, wss };
