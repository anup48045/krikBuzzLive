const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/krikbuzz_live',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  simulatorIntervalMs: Math.max(10000, Number(process.env.SIMULATOR_INTERVAL_MS || 10000)),
  simulatorOverPauseMs: Math.max(30000, Number(process.env.SIMULATOR_OVER_PAUSE_MS || 30000)),
  adminEmail: process.env.ADMIN_EMAIL || 'admin@krikbuzz.local',
  adminPassword: process.env.ADMIN_PASSWORD || 'AdminPassword123!',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
};

module.exports = env;
