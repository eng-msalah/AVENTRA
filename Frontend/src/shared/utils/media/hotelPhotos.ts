import { API_URL, CLOUD_TIMEOUT_MS, resolveUploadUrl } from '@/shared/config';
import { apiFetch } from '@/shared/api/client';

/**
 * Hotel photo pipeline.
 *
 * 1. The browser downscales the picked image to ~1600px (JPEG ~0.85) so the
 *    uploaded file stays small.
 * 2. The backend (`server/routes/photos.js`) writes the image to disk and
 *    returns a public URL that is persisted on the Hotel document.
 */

const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.85;

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

/** Downscales an image file to at most MAX_EDGE on its longest side (JPEG). */
export async function resizeHotelPhoto(file: File): Promise<Blob> {
  const dataUrl = await readFileAsDataUrl(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Invalid image'));
    img.src = dataUrl;
  });

  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new Error('Encoding failed');
  return blob;
}

export interface HotelPhotoUploadResult {
  ok: boolean;
  url?: string;
  id?: string;
  error?: string;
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
 * Uploads a hotel photo to the backend. The browser sends a base64 data URL
 * (already resized/compressed); the backend writes the file and returns its
 * public URL.
 */
export async function uploadHotelPhoto(file: File): Promise<HotelPhotoUploadResult> {
  try {
    const resized = await resizeHotelPhoto(file);
    const dataUrl = await readFileAsDataUrl(resized);
    const res = await fetchWithTimeout(`${API_URL}/hotels/photos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({
        dataUrl,
        filename: file.name || 'hotel-photo.jpg',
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

const MAX_RATE_SHEET_BYTES = 8 * 1024 * 1024;
const MAX_RATE_SHEET_IMAGES = 8;
const RATE_SHEET_MAX_EDGE = 2000;
const RATE_SHEET_JPEG_QUALITY = 0.85;

export interface PreparedRateSheetImage {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Prepares a picked image for the rate sheet PDF merger: it is flattened on a
 * white background, capped at ~2000px on its longest side and re-encoded as a
 * JPEG so scanning/phone photos stay small while remaining legible. The
 * natural pixel dimensions are returned so the backend can pick the right page
 * orientation (landscape vs portrait) per image.
 */
export async function prepareRateSheetImage(
  file: File,
): Promise<PreparedRateSheetImage> {
  const dataUrl = await readFileAsDataUrl(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Invalid image'));
    img.src = dataUrl;
  });

  const scale = Math.min(1, RATE_SHEET_MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', RATE_SHEET_JPEG_QUALITY),
  );
  if (!blob) throw new Error('Encoding failed');
  return { blob, width, height };
}

/**
 * Uploads several rate sheet images to the backend where they are merged into
 * a single PDF (one image per page, landscape/portrait auto-detected). The
 * returned URL points at that merged PDF and is stored on the Hotel document.
 * Error values are stable codes ('NO_IMAGES' | 'TOO_MANY_IMAGES' | 'TOO_LARGE'
 * | 'Session expired' | ...).
 */
export async function uploadRateSheetImages(
  files: File[],
): Promise<HotelPhotoUploadResult> {
  try {
    if (files.length === 0) return { ok: false, error: 'NO_IMAGES' };
    if (files.length > MAX_RATE_SHEET_IMAGES) {
      return { ok: false, error: 'TOO_MANY_IMAGES' };
    }

    const images: { dataUrl: string; width: number; height: number }[] = [];
    for (const file of files) {
      if (file.size > MAX_RATE_SHEET_BYTES) return { ok: false, error: 'TOO_LARGE' };
      const prepared = await prepareRateSheetImage(file);
      images.push({
        dataUrl: await readFileAsDataUrl(prepared.blob),
        width: prepared.width,
        height: prepared.height,
      });
    }

    const res = await fetchWithTimeout(`${API_URL}/hotels/rate-sheets/merge-images`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({ images }),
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

/**
 * Triggers a browser download of an uploaded rate sheet. The file is fetched
 * (with the session token when present) into a blob so the `download` attribute
 * works even when the file lives on a different origin than the web app.
 */
export async function downloadRateSheet(
  url: string,
  filename: string,
): Promise<boolean> {
  try {
    const absUrl = resolveUploadUrl(url);
    const res = await fetchWithTimeout(absUrl, {
    });
    if (!res.ok) return false;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = /\.pdf$/i.test(filename) ? filename : `${filename}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Uploads a hotel rate sheet PDF to the backend. Unlike photos there is no
 * client-side processing; the picked file is validated (PDF, <= 8 MB) and
 * sent as a base64 data URL. Error values are stable codes the caller maps
 * to translated messages ('NOT_PDF' | 'TOO_LARGE' | 'Session expired' | ...).
 */
export async function uploadHotelRateSheet(
  file: File,
): Promise<HotelPhotoUploadResult> {
  try {
    const isPdf =
      file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) return { ok: false, error: 'NOT_PDF' };
    if (file.size > MAX_RATE_SHEET_BYTES) return { ok: false, error: 'TOO_LARGE' };

    const dataUrl = await readFileAsDataUrl(file);
    const res = await fetchWithTimeout(`${API_URL}/hotels/rate-sheets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({
        dataUrl,
        filename: file.name || 'rate-sheet.pdf',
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
