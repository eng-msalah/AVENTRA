/**
 * Maps backend auth error codes to i18n keys so the login screen shows a
 * friendly message for each failure (the Express backend returns codes like
 * "INVALID_CREDENTIALS" from POST /api/auth/login).
 */
export function authErrorKey(code: string): string {
  switch (code) {
    case 'INVALID_INPUT':
    case 'auth/invalid-email':
      return 'auth.invalidEmail';
    case 'USER_NOT_FOUND':
    case 'auth/user-not-found':
      return 'auth.userNotFound';
    case 'INVALID_CREDENTIALS':
    case 'AUTHENTICATION_ERROR':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'auth.invalidCredentials';
    case 'NETWORK_ERROR':
    case 'auth/network-request-failed':
      return 'auth.networkError';
    default:
      return 'auth.genericError';
  }
}
