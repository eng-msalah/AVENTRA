/** Browser auth uses only the HttpOnly server cookie. This migration removes
 * the former token-bearing entry without inspecting or copying its contents. */
const LEGACY_SESSION_KEY = 'silvertours.session.v1';

export function clearLegacyCredentialStorage(): void {
  try { window.localStorage.removeItem(LEGACY_SESSION_KEY); } catch { /* storage may be unavailable */ }
}
