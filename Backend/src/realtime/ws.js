import { WebSocketServer } from 'ws';
import { logger } from '../utils/logger.js';
import { verifySessionToken, normalizeAccountRole } from '../modules/auth/services/jwt.js';
import Notification from '../modules/notifications/models/Notification.js';
import Employee from '../modules/employees/models/Employee.js';
import { isObjectIdHex, toObjectId } from '../database/helpers.js';
import { refreshNotificationContacts } from '../modules/notifications/services/notificationSerialize.js';
import { readSessionCookie } from '../utils/sessionCookie.js';
import { isTrustedOrigin } from '../utils/csrf.js';
import { hasActiveSession } from '../modules/auth/services/sessionService.js';
import { trackWebSocketPong } from './wsHeartbeat.js';

/**
 * WebSocket server for real-time notifications.
 *
 * Browsers authenticate with the HttpOnly session cookie. Explicit Bearer
 * handshake headers remain available to non-browser clients. On connect the token is
 * verified, the client is registered by userId, and the server immediately
 * pushes the full notification list + unread count so the client never needs
 * a REST GET to populate the bell.
 *
 * Multi-tenancy: every socket carries the companyId resolved at connect time,
 * and ALL fan-out (admin visibility, unread counts, state_updated pings) is
 * restricted to sockets of the SAME company. Companies never see each other's
 * notifications even when signed in as admins.
 *
 * Role-based visibility (within a company):
 *   - Admin users see ALL notifications of their company (companyId filter).
 *   - Non-admin users see only notifications targeted at their userId.
 *
 * Protocol (server → client):
 *   { type: "init",            payload: { notifications: [...], unreadCount: N } }
 *   { type: "notification",    payload: <Notification> }
 *   { type: "unread_count",    payload: { unreadCount: number } }
 *   { type: "state_updated",   payload: { updatedAt, slices?: string[] } }
 *   { type: "announcement",    payload: <Announcement> }   (tenant mesh broadcasts)
 *   { type: "pong" }
 *
 * Protocol (client → server):
 *   { type: "ping" }  → server replies with { type: "pong" }
 *   { type: "fetch" } → server re-sends init payload
 */

// userId → Set<ws>
const clients = new Map();

let wss = null;

/** Heartbeat interval in ms. Server pings every client every 30 s. */
const HEARTBEAT_INTERVAL = 30_000;
let heartbeatTimer = null;

/**
 * Build the MongoDB filter for fetching notifications.
 * Company admins see everything in their company; non-admins see only their
 * own. Sessions without a company scope (superadmin on tenant socket) get an
 * empty result set (fail closed).
 */
function notifFilter(userId, role, companyId) {
  if (!companyId) return { _id: { $exists: false } };
  return role === 'admin'
    ? { companyId: toObjectId(companyId) }
    : { userId };
}

async function sendInit(ws, userId, role, companyId) {
  try {
    const filter = notifFilter(userId, role, companyId);
    const notifications = await Notification.find(filter)
      .populate('bookingId', 'bookingNumber clientName hotelName hotelBookingNo bookedBy checkIn checkOut rooms guests bookedById companyId totalAmount totalCurrency amountPaid')
      .populate('clientId', 'fullName phone defaultCountryCode')
      .populate('hotelId', 'hotelName city')
      .sort({ checkIn: -1 })
      .limit(50)
      .lean();
    await refreshNotificationContacts(notifications);
    const unreadCount = await Notification.countDocuments({ ...filter, read: false });
    logger.info(`[ws] init → userId=${userId}, role=${role}, company=${companyId || 'none'}, found=${notifications.length}, unread=${unreadCount}`);
    ws.send(JSON.stringify({ type: 'init', payload: { notifications, unreadCount } }));
  } catch (err) {
    logger.error({ err }, '[ws] init send error');
  }
}

export function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const origin = req.headers.origin;
    if (origin && !isTrustedOrigin(origin)) { ws.close(4003, 'Untrusted origin'); return; }
    const cookieToken = readSessionCookie({ headers: req.headers });
    const authorization = req.headers.authorization || '';
    const token = (authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '') || cookieToken;

    const decoded = verifySessionToken(token);
    if (!decoded || typeof decoded.sub !== 'string' || !decoded.sub ||
        typeof decoded.sid !== 'string' || !decoded.sid || decoded.principalType !== 'employee' ||
        !Number.isSafeInteger(decoded.sessionVersion)) {
      logger.warn('[ws] Connection rejected — invalid token');
      ws.close(4001, 'Unauthorized');
      return;
    }

    const employee = await Employee.findById(decoded.sub).select('active companyId sessionVersion role').lean().catch(() => null);
    const companyIdCurrent = employee?.companyId ? String(employee.companyId) : null;
    const active = employee && employee.active !== false && employee.sessionVersion === decoded.sessionVersion &&
      (decoded.companyId || null) === companyIdCurrent && await hasActiveSession({
        sessionId: decoded.sid, employeeId: decoded.sub, principalType: decoded.principalType,
        sessionVersion: decoded.sessionVersion, companyId: companyIdCurrent,
      });
    if (!active) { ws.close(4001, 'Unauthorized'); return; }

    const userId = decoded.sub;
    const role = normalizeAccountRole(employee.role);
    // Tenant room: sockets only ever receive traffic for this company.
    const companyId =
      typeof companyIdCurrent === 'string' && isObjectIdHex(companyIdCurrent)
        ? companyIdCurrent
        : null;

    // Register
    if (!clients.has(userId)) clients.set(userId, new Set());
    clients.get(userId).add(ws);

    logger.info(`[ws] Client connected: userId=${userId}, role=${role}, company=${companyId || 'none'} (total for user: ${clients.get(userId).size}, total users: ${clients.size})`);

    ws._userId = userId;
    ws._role = role;
    ws._companyId = companyId;
    ws._isAlive = true;
    trackWebSocketPong(ws);

    // Push initial state immediately
    await sendInit(ws, userId, role, companyId);

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg.type === 'ping') {
          ws._isAlive = true;
          ws.send(JSON.stringify({ type: 'pong' }));
        } else if (msg.type === 'fetch') {
          await sendInit(ws, userId, role, companyId);
        }
      } catch {
        // ignore malformed
      }
    });

    ws.on('close', () => {
      const set = clients.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) clients.delete(userId);
      }
      logger.info(`[ws] Client disconnected: userId=${userId} (remaining for user: ${set ? set.size : 0}, total users: ${clients.size})`);
    });

    ws.on('error', (err) => {
        logger.error({ err }, `[ws] Socket error for userId=${userId}`);
    });
  });

  // Start heartbeat — terminate connections that don't respond to pings.
  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const ws of wss.clients) {
      if (ws._isAlive === false) {
        logger.info(`[ws] Heartbeat: terminating stale connection userId=${ws._userId}`);
        ws.terminate();
        continue;
      }
      ws._isAlive = false;
      try {
        ws.ping();
      } catch (err) {
        logger.error({ err }, `[ws] Heartbeat ping error userId=${ws._userId}`);
      }
    }
  }, HEARTBEAT_INTERVAL);

  // Clean up heartbeat on server close
  wss.on('close', () => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
  });

  logger.info('[ws] WebSocket server initialized on /ws');
}

/**
 * Closes the WebSocket server for a graceful shutdown (OPS-004). Terminates the
 * live sockets first so `server.close()` can complete, then closes the server
 * (its `close` event clears the heartbeat timer). Safe to call more than once.
 */
export function closeWebSocket() {
  if (!wss) return;
  for (const ws of wss.clients) {
    try {
      ws.terminate();
    } catch {
      /* a dead socket must not block shutdown */
    }
  }
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  wss.close();
  wss = null;
}

/**
 * Push a notification object to all connected tabs of a specific user.
 */
export function notifyUser(userId, notification) {
  const set = clients.get(userId);
  if (!set || set.size === 0) {
    logger.info(`[ws] notifyUser: no connected clients for userId=${userId}`);
    return;
  }

  const message = JSON.stringify({ type: 'notification', payload: notification });
  let sent = 0;
  for (const ws of set) {
    if (ws.readyState === 1) {
      try {
        ws.send(message);
        sent++;
      } catch (err) {
        logger.error({ err }, `[ws] notifyUser send error userId=${userId}`);
      }
    } else {
      logger.info(`[ws] notifyUser: skipped userId=${userId} socket in readyState=${ws.readyState}`);
    }
  }
  logger.info(`[ws] notifyUser: sent to ${sent}/${set.size} socket(s) for userId=${userId}`);
}

/** Sends a raw message to every connected admin socket of one company. */
function broadcastToCompanyAdmins(companyId, message) {
  let sent = 0;
  let total = 0;
  for (const [, set] of clients) {
    for (const ws of set) {
      total++;
      if (
        ws.readyState === 1 &&
        ws._role === 'admin' &&
        companyId &&
        ws._companyId === companyId
      ) {
        try {
          ws.send(message);
          sent++;
        } catch (err) {
          logger.error({ err }, '[ws] broadcastToCompanyAdmins send error');
        }
      }
    }
  }
  logger.info(`[ws] broadcastToCompanyAdmins: sent to ${sent}/${total} total socket(s)`);
}

/** Resolves the companyId for an account (Employee) document. */
async function resolveCompanyId(userId) {
  if (!isObjectIdHex(userId)) return null;
  const user = await Employee.findById(userId).select('companyId').lean().catch(() => null);
  return user?.companyId ? String(user.companyId) : null;
}

/** Number of currently connected socket connections (across all users). */
export function connectedSocketCount() {
  let n = 0;
  for (const set of clients.values()) n += set.size;
  return n;
}

/**
 * Sends a raw message to every connected ADMIN socket of the given companies.
 * Superadmin sessions (companyId null) are intentionally excluded — this is
 * the tenant mesh fan-out used for platform announcements.
 */
export function broadcastToCompanySet(companyIds, message) {
  const ids = new Set((companyIds || []).filter(Boolean).map(String));
  let sent = 0;
  let total = 0;
  for (const [, set] of clients) {
    for (const ws of set) {
      total += 1;
      if (ws.readyState === 1 && ws._role === 'admin' && ids.has(String(ws._companyId))) {
        try {
          ws.send(message);
          sent += 1;
        } catch (err) {
          logger.error({ err }, '[ws] broadcastToCompanySet send error');
        }
      }
    }
  }
  logger.info(`[ws] broadcastToCompanySet: sent to ${sent}/${total} socket(s) across ${ids.size} company(ies)`);
}

/**
 * Push updated unread count to all connected tabs of a specific user.
 */
export function pushUnreadCount(userId, unreadCount) {
  const set = clients.get(userId);
  if (!set || set.size === 0) {
    logger.info(`[ws] pushUnreadCount: no connected clients for userId=${userId}`);
    return;
  }

  const message = JSON.stringify({ type: 'unread_count', payload: { unreadCount } });
  let sent = 0;
  for (const ws of set) {
    if (ws.readyState === 1) {
      try {
        ws.send(message);
        sent++;
      } catch (err) {
        logger.error({ err }, `[ws] pushUnreadCount send error userId=${userId}`);
      }
    }
  }
  logger.info(`[ws] pushUnreadCount: sent to ${sent}/${set.size} socket(s) for userId=${userId}, count=${unreadCount}`);
}

/**
 * Push updated unread count to ALL connected admin sockets of one company.
 * Admin unread count = total unread across that company's notifications.
 */
export async function pushUnreadCountToAdmins(companyId) {
  const cid = companyId && isObjectIdHex(companyId) ? toObjectId(companyId) : null;
  const totalUnread = cid
    ? await Notification.countDocuments({ companyId: cid, read: false })
    : 0;
  const message = JSON.stringify({ type: 'unread_count', payload: { unreadCount: totalUnread } });
  broadcastToCompanyAdmins(companyId, message);
}

/**
 * Builds the `state_updated` ping JSON (ARCH-006). `slices` is optional and
 * additive: when it names the changed collections, delta-aware clients fetch
 * only those via `GET /api/state?slices=...`; clients that predate ARCH-006
 * (and servers that omit the field) simply re-pull the full snapshot.
 */
export function buildStateUpdatedMessage(updatedAt, slices = null) {
  const payload = { updatedAt };
  if (Array.isArray(slices) && slices.length > 0) payload.slices = slices;
  return JSON.stringify({ type: 'state_updated', payload });
}

/**
 * Push a lightweight "data changed" ping to EVERY connected client of ONE
 * company so open tabs can re-pull /api/state and keep lists/counters live.
 * Payload is tiny; clients throttle their re-fetch.
 *
 * `slices` (optional, ARCH-006) lists the collections that changed so
 * delta-aware clients can fetch only those.
 */
export function broadcastStateUpdated(companyId, updatedAt, slices = null) {
  const message = buildStateUpdatedMessage(updatedAt, slices);
  let sent = 0;
  let total = 0;
  for (const [, set] of clients) {
    for (const ws of set) {
      total++;
      if (ws.readyState === 1 && companyId && ws._companyId === companyId) {
        try {
          ws.send(message);
          sent++;
        } catch (err) {
          logger.error({ err }, '[ws] broadcastStateUpdated send error');
        }
      }
    }
  }
  logger.info(`[ws] broadcastStateUpdated: sent to ${sent}/${total} total socket(s)`);
}

/**
 * Create a notification in the DB, push it via WebSocket, and update the
 * unread count — all in one call. Used by the cron job, the afterSave hook,
 * and any other code path that needs to deliver a notification.
 *
 * After creating the notification for the target userId, also broadcasts
 * to all connected admins OF THE SAME COMPANY in real time.
 *
 * Returns the created Notification document.
 */
export async function pushNotification(userId, data) {
  // Use upsert with the unique index (companyId+bookingId+type) so concurrent
  // callers (CRUD afterSave + cron) never create duplicates — exactly one
  // notification per booking per company, regardless of how many admin
  // recipients exist. The tenant is part of the identity key, never inferred
  // from the payload (TENANT-004), so a call scoped to another company can
  // never match (and thus mutate/leak) this company's card. The first wins;
  // subsequent calls receive the existing document.
  const filter = data.recordId
    ? { companyId: data.companyId ?? null, recordType: data.recordType, recordId: data.recordId }
    : data.bookingId
    ? { companyId: data.companyId ?? null, bookingId: data.bookingId, type: data.type }
    : { companyId: data.companyId ?? null, userId, type: data.type, title: data.title };

  const doc = await Notification.findOneAndUpdate(
    filter,
    { $setOnInsert: data },
    // includeResultMetadata is required with the MongoDB v6 driver:
    // without it, lastErrorObject is omitted and `wasNew` would always
    // evaluate to false, silently suppressing every live push.
    // DB-001: runValidators covers the $setOnInsert payload (validated when the
    // insert path is taken), so a malformed notification fails fast.
    { upsert: true, new: true, rawResult: true, includeResultMetadata: true, runValidators: true },
  );

  // Some driver/server combinations return value:null right after an insert
  // (there was no pre-existing doc to return). Re-fetch in that case.
  let value = doc.value;
  if (!value) value = await Notification.findOne(filter);
  if (!value) return null;

  // Re-fetch with populated refs so the WS payload matches the REST API shape.
  value = await Notification.findById(value._id)
    .populate('bookingId', 'bookingNumber clientName hotelName hotelBookingNo bookedBy checkIn checkOut rooms guests bookedById companyId totalAmount totalCurrency amountPaid')
    .populate('clientId', 'fullName phone defaultCountryCode')
    .populate('hotelId', 'hotelName city')
    .lean();
  if (!value) return null;

  // Resolve LIVE employee/agency WhatsApp contacts before delivery so the
  // bell always carries current numbers, not the creation-time snapshot.
  await refreshNotificationContacts([value]);
  const obj = value;
  const wasNew =
    !doc.lastErrorObject?.updatedExisting && !!doc.lastErrorObject?.upserted;

  if (wasNew) {
    logger.info(`[ws] pushNotification: CREATED notif ${obj._id} for userId=${userId}, type=${obj.type}`);

    // Resolve the notification's tenant (payload stamp preferred).
    const companyId =
      (obj.companyId && String(obj.companyId)) || (await resolveCompanyId(String(userId)));

    // Push to the target user
    notifyUser(userId, obj);
    const unreadCount = await Notification.countDocuments({ userId, read: false });
    pushUnreadCount(userId, unreadCount);

    // Also broadcast to this company's connected admins only.
    broadcastToCompanyAdmins(companyId, JSON.stringify({ type: 'notification', payload: obj }));
    await pushUnreadCountToAdmins(companyId);
  } else {
    logger.info(`[ws] pushNotification: duplicate skipped for userId=${userId}, existing notif=${obj._id}`);
  }

  return obj;
}
