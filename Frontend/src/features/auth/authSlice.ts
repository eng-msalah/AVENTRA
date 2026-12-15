import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from '@/shared/types';
import { currentUserRequest, loginRequest, logoutRequest, setCsrfToken, toAuthUser } from '@/shared/api/client';
import { clearLegacyCredentialStorage } from '@/shared/utils/auth/authStorage';
import { clearCloudState } from '@/shared/store/cloudSync';
import { applySessionCompany } from '@/features/settings/settingsSlice';

/**
 * Auth slice stores non-secret user metadata in memory; the server cookie is authoritative.
 */

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  /** 'checking' while the server validates the cookie session at boot. */
  status: AuthStatus;
  user: AuthUser | null;
  /** Why the last session ended (shown as a notice on the login screen). */
  sessionEndReason: 'logout' | 'expired' | null;
}

const initialState: AuthState = {
  status: 'checking',
  user: null,
  sessionEndReason: null,
};

/** Restores the server-authoritative session from the HttpOnly cookie. */
export const initSession = createAsyncThunk(
  'auth/initSession',
  async (_, { dispatch }) => {
    clearLegacyCredentialStorage();
    const result = await currentUserRequest();
    if (result.ok && result.user) {
      const user = toAuthUser(result.user, result.company ?? null);
      dispatch(authLoggedIn(user)); syncSessionCompany(dispatch, user.company);
    } else dispatch(authLogoutLocal({ reason: null }));
  },
);

/** Seeds the local agency brand from the session company (iff present). */
function syncSessionCompany(
  dispatch: (action: unknown) => void,
  company: { name?: string; logoText?: string; logoUrl?: string } | null | undefined,
): void {
  if (!company) return;
  dispatch(
    applySessionCompany({
      name: company.name,
      logoText: company.logoText,
      logoUrl: company.logoUrl,
    }),
  );
}

/** Signs in; the HttpOnly cookie is set by the server. */
export const login = createAsyncThunk(
  'auth/login',
  async (payload: { email: string; password: string }, { dispatch }) => {
    const res = await loginRequest(payload.email, payload.password);
    if (!res.ok || !res.user) {
      throw { code: res.code || 'GENERIC' };
    }
    const user = toAuthUser(res.user, res.company ?? null);
    dispatch(authLoggedIn(user));
    syncSessionCompany(dispatch, res.company ?? null);
  },
);

export const logout = createAsyncThunk('auth/logout', async (_, { dispatch }) => {
  await logoutRequest();
  clearCloudState();
  setCsrfToken('');
  dispatch(authLogoutLocal({ reason: 'logout' }));
});

/** Session rejected on the server side (401 on a protected request). */
export const authSessionExpired = createAsyncThunk(
  'auth/sessionExpired',
  async (_, { dispatch }) => {
    clearCloudState();
    setCsrfToken('');
    dispatch(authLogoutLocal({ reason: 'expired' }));
  },
);

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    authLoggedIn(state, action: PayloadAction<AuthUser>) {
      state.status = 'authenticated';
      state.user = action.payload;
      state.sessionEndReason = null;
    },
    authUpdateCompanyLogo(state, action: PayloadAction<string>) {
      if (state.user?.company) {
        state.user.company.logoUrl = action.payload;
      }
    },
    /** Merge edited profile fields (name/email/...) back into the session user. */
    authUpdateUser(state, action: PayloadAction<Partial<AuthUser>>) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    authLogoutLocal(
      state,
      action: PayloadAction<{ reason?: 'logout' | 'expired' | null } | undefined>,
    ) {
      state.status = 'unauthenticated';
      state.user = null;
      state.sessionEndReason = action.payload?.reason ?? null;
    },
  },
});

export const { authLoggedIn, authUpdateCompanyLogo, authUpdateUser, authLogoutLocal } = authSlice.actions;

export default authSlice.reducer;
