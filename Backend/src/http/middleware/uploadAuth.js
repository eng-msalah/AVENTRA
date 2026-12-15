import { requireAuth } from './auth.js';
import { sendError } from '../responses.js';

/**
 * Authenticated, tenant-scoped serving for `/uploads` (SEC-001).
 *
 * The static mount used to expose every file on disk to anyone who could reach
 * the port — no session, no tenant check. This gate runs before the file is
 * resolved and enforces:
 *
 *   1. a valid session (401 without one), accepted from either
 *      an explicit non-browser Bearer credential or the HttpOnly cookie,
 *      because `<img>`/`<a>` requests cannot set headers;
 *   2. a company scope (403 for superadmin sessions, which own no tenant);
 *   3. ownership: `/uploads/c/<companyId>/...` is only served to that same
 *      companyId (403 otherwise — no cross-tenant reads);
 *   4. an explicit allowlist of servable directories under the tenant root.
 *
 * Authorization is decided before `express.static` ever looks at the disk, so
 * path traversal and directory listings stay blocked by `send` as before.
 */

/** `/c/<24-hex companyId>/<kind>/<file>` relative to the /uploads mount. */
const COMPANY_FILE_RE = /^\/c\/([a-f\d]{24})\/([^/]+)(?:\/|$)/i;

/** Directories under `uploads/c/<companyId>/` that may ever be served. */
export const SERVABLE_KINDS = ['hotel-photos', 'hotel-rate-sheets', 'passport-photos', 'logo'];
const SERVABLE_KIND_SET = new Set(SERVABLE_KINDS);

function deny(res, status, code, error) {
  return sendError(res, status, error, { code });
}

export function requireUploadAccess() {
  // Non-legacy auth: failures answer 401 + `{ ok:false, authRequired:true }`,
  // which is exactly the anonymous shape AC1 asks for.
  const authenticate = requireAuth();

  return function uploadAccess(req, res, next) {
    authenticate(req, res, (err) => {
        if (err) return next(err);

        // Two independently configured caches (cookie vs header) may satisfy
        // this URL, so no shared cache may reuse one caller's answer.
        res.vary('Cookie');

        const companyId = req.auth?.companyId || null;
        const match = COMPANY_FILE_RE.exec(req.path);

        // Fail closed: a session without a tenant scope can never read tenant
        // files, whether or not the path names one.
        if (!companyId) {
          return deny(res, 403, 'COMPANY_SCOPE_REQUIRED', 'Company context required');
        }

        // Legacy flat files written before the per-company scheme carry no
        // tenant metadata; they remain reachable to a signed-in user but never
        // anonymously (that is what made the mount public in the first place).
        if (!match) return next();

        const [, owner, kind] = match;
        if (owner.toLowerCase() !== companyId.toLowerCase()) {
          return deny(res, 403, 'TENANT_MISMATCH', 'Not found');
        }
        if (!SERVABLE_KIND_SET.has(kind)) {
          return deny(res, 404, 'NOT_FOUND', 'Not found');
        }
        return next();
    });
  };
}
