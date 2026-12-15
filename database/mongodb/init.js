// ==============================================================================
// WireCharge AI - MongoDB Collections & Indexes Initialization
// Stores: Detailed Charging Sessions, Live IoT Telemetry, AI Prediction Logs
// ==============================================================================

db = db.getSiblingDB('wirecharge_telemetry');

// 1. Detailed Charging Sessions
db.createCollection('charging_sessions', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['sessionId', 'userId', 'vehicleId', 'stationId', 'mode', 'status', 'startedAt'],
      properties: {
        sessionId: { bsonType: 'string' },
        userId: { bsonType: 'string' },
        vehicleId: { bsonType: 'string' },
        stationId: { bsonType: 'string' },
        mode: { enum: ['dynamic_wireless', 'static_wireless', 'conventional'] },
        status: { enum: ['active', 'completed', 'aborted'] },
        isSimulated: { bsonType: 'bool' },
        startedAt: { bsonType: 'date' }
      }
    }
  }
});

db.charging_sessions.createIndex({ sessionId: 1 }, { unique: true });
db.charging_sessions.createIndex({ userId: 1, startedAt: -1 });
db.charging_sessions.createIndex({ status: 1 });

// 2. Time-Series Vehicle & Pad IoT Telemetry
db.createCollection('iot_telemetry');
db.iot_telemetry.createIndex({ sessionId: 1, timestamp: -1 });
db.iot_telemetry.createIndex({ vehicleId: 1, timestamp: -1 });
db.iot_telemetry.createIndex({ timestamp: 1 }, { expireAfterSeconds: 2592000 }); // 30-day TTL

// 3. AI/ML Prediction Audit & Analytics Logs
db.createCollection('ai_prediction_logs');
db.ai_prediction_logs.createIndex({ userId: 1, createdAt: -1 });
db.ai_prediction_logs.createIndex({ predictionType: 1 });
