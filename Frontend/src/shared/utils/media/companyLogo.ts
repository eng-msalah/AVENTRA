import { API_URL, CLOUD_TIMEOUT_MS } from '@/shared/config';
import { apiFetch } from '@/shared/api/client';

/**
 * Company logo upload / removal.
 *
 * Uses the same base64 dataUrl transport as hotel photos. The backend
 * (server/routes/company.js) writes the file to disk and persists the URL
 * on the Company document.
 */

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = CLOUD_TIMEOUT_MS,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  return apiFetch(url, { ...options, signal: ctrl.signal }).finally(() =>
    clearTimeout(timer),
  );
}

export interface LogoResult {
  ok: boolean;
  logoUrl?: string;
  error?: string;
}

/** Uploads a company logo image. Returns the public URL on success. */
export async function uploadCompanyLogo(file: File): Promise<LogoResult> {
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const res = await fetchWithTimeout(`${API_URL}/company/logo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({
        dataUrl,
        filename: file.name || 'logo.png',
      }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const json = (await res.json()) as LogoResult & { authRequired?: boolean };
    if (json.authRequired) return { ok: false, error: 'Session expired' };
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Upload failed',
    };
  }
}

/** Removes the current company's logo image. */
export async function removeCompanyLogo(): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/company/logo`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const json = (await res.json()) as { ok: boolean; error?: string; authRequired?: boolean };
    if (json.authRequired) return { ok: false, error: 'Session expired' };
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Remove failed',
    };
  }
}
