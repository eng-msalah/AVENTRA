import { API_URL, CLOUD_TIMEOUT_MS } from '@/shared/config';
import { apiFetch } from '@/shared/api/client';
import { resizeHotelPhoto, type HotelPhotoUploadResult } from '@/shared/utils/media/hotelPhotos';

/**
 * Client passport / ID photo upload.
 *
 * Identical pipeline to hotel photos: the browser downscales the picked image
 * to ~1600px (JPEG ~0.85) and the backend (`server/routes/uploads.js`) writes
 * it to disk, returning a public URL persisted on the Booking document.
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

/**
 * Uploads a client passport / ID photo. The URL returned is stored directly
 * on the Booking's `passportPhoto` field.
 */
export async function uploadPassportPhoto(file: File): Promise<HotelPhotoUploadResult> {
  try {
    const resized = await resizeHotelPhoto(file);
    const dataUrl = await readFileAsDataUrl(resized);
    const res = await fetchWithTimeout(`${API_URL}/uploads/passport-photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({
        dataUrl,
        filename: file.name || 'passport-photo.jpg',
      }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const json = (await res.json()) as HotelPhotoUploadResult & { authRequired?: boolean };
    if (json.authRequired) {
      return { ok: false, error: 'Session expired' };
    }
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Upload failed',
    };
  }
}
