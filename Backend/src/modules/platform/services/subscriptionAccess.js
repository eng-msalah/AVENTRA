import Subscription from '../../subscriptions/models/Subscription.js';

/**
 * Gatekeeper for tenant access based on their paid subscription.
 *
 * The Super Admin merges "companies" and "subscriptions" into a single
 * Agencies surface, and agencies WITHOUT an active subscription are treated
 * as inactive — they must not be able to sign in or use API routes, just like
 * a deactivated company. An agency is considered subscribed when it has a
 * subscription record that is not suspended or cancelled AND has not expired.
 *
 * Superadmins (companyId null) are never subject to this check — it is only
 * applied when the caller already resolved a tenant (see AuthService.loginUser
 * and middleware/auth.js requireAuth).
 */

/**
 * Returns true when the given tenant currently holds an active subscription.
 *
 * @param {string | null} companyId
 * @param {number} [now] epoch-ms used for the expiry comparison (default now)
 * @returns {Promise<boolean>}
 */
export async function hasActiveSubscription(companyId, now = Date.now()) {
  if (!companyId) return false;

  const sub = await Subscription.findOne({ companyId })
    .select('state expiresAt')
    .lean()
    .catch(() => null);
  if (!sub) return false;
  if (sub.state === 'cancelled' || sub.state === 'suspended') return false;
  if (!sub.expiresAt) return false;

  return new Date(sub.expiresAt).getTime() >= now;
}