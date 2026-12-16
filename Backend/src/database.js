import mongoose from 'mongoose';
import dns from 'node:dns';
import { logger } from './utils/logger.js';
import { env } from './config/env.js';

let connecting = null;

function isSrvUri(uri) {
  return typeof uri === 'string' && uri.startsWith('mongodb+srv://');
}

function parseDnsServers(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function ensureSrvDns(uri) {
  if (!isSrvUri(uri)) return;
  const configured = parseDnsServers(env.db.dnsServers());
  if (configured.length > 0) {
    dns.setServers(configured);
    return;
  }

  const match = uri.match(/^mongodb\+srv:\/\/(?:[^@]+@)?([^/?#]+)/i);
  const host = match?.[1];
  if (!host) return;
  const srvName = `_mongodb._tcp.${host}`;

  try {
    await dns.promises.resolveSrv(srvName);
  } catch (err) {
    const code = err && err.code;
    if (code !== 'ECONNREFUSED' && code !== 'ETIMEDOUT') return;
    const fallback = ['8.8.8.8', '1.1.1.1'];
    try {
      dns.setServers(fallback);
      await dns.promises.resolveSrv(srvName);
      logger.warn({ host, fallback }, 'System DNS refused MongoDB SRV lookup; using fallback DNS servers');
    } catch {
      // Let mongoose produce the real connection error with our friendly wrapping.
      try {
        dns.setServers(dns.getServers());
      } catch {
        /* ignore */
      }
    }
  }
}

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
  await ensureSrvDns(connectionUri);
  connecting = mongoose.connect(connectionUri, {
    serverSelectionTimeoutMS: env.db.serverSelectionTimeoutMs(),
  });
  try {
    await connecting;
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    const code = err && err.code ? err.code : '';
    if (message.includes('querySrv')) {
      const dnsHint = env.db.dnsServers()
        ? `Configured MONGODB_DNS_SERVERS=${env.db.dnsServers()}. `
        : '';
      throw new Error(
        `MongoDB SRV DNS lookup failed (${code || 'DNS error'}). ` +
          dnsHint +
          'The mongodb+srv:// URI needs SRV DNS resolution. Check internet/DNS, or set MONGODB_DNS_SERVERS=8.8.8.8,1.1.1.1, ' +
          'or use Atlas "Standard connection string" (mongodb://...) in MONGODB_URI.',
        { cause: err },
      );
    }
    if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'ETIMEDOUT') {
      throw new Error(
        `MongoDB connection failed (${code}). Check MONGODB_URI host/network access (Atlas IP allowlist / firewall / DNS).`,
        { cause: err },
      );
    }
    throw err;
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
