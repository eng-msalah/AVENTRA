import mongoose from 'mongoose';
import { logger } from './utils/logger.js';
import { env } from './config/env.js';

let connecting = null;

/**
 * Connects to MongoDB (idempotent). Uses the MONGODB_URI env var, which for
 * the free MongoDB Atlas tier is an `mongodb+srv://...` connection string.
 */
export async function connectDatabase(uri) {
  const connectionUri = uri || env.db.mongoUri();
  if (!connectionUri) {
    throw new Error(
      'MONGODB_URI is not set. Copy Backend/.env.example to Backend/.env and add your MongoDB connection string.',
    );
  }
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connecting) return connecting;
  connecting = mongoose.connect(connectionUri, {
    serverSelectionTimeoutMS: env.db.serverSelectionTimeoutMs(),
  });
  try {
    await connecting;
  } finally {
    connecting = null;
  }
  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });
  return mongoose.connection;
}

export function isConnected() {
  return mongoose.connection.readyState === 1;
}
