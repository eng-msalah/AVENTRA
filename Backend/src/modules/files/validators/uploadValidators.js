import { z } from 'zod';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_PDF_BYTES = 8 * 1024 * 1024;

function decodedBase64(data) {
  if (!data) return null;
  return Buffer.from(data, 'base64');
}

export const hotelPhotoBodySchema = z.object({
  dataUrl: z.string().refine((value) => {
    const match = /^data:image\/(?:jpeg|png);base64,(.+)$/.exec(value);
    return Boolean(match && decodedBase64(match[1])?.length > 0 && decodedBase64(match[1]).length <= MAX_IMAGE_BYTES);
  }, 'Invalid dataUrl (expected a base64 image)'),
  filename: z.string().trim().max(255).optional(),
}).passthrough();

export const passportPhotoBodySchema = z.object({
  dataUrl: z.string().refine((value) => {
    const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(value);
    const buffer = match ? decodedBase64(match[1]) : null;
    return Boolean(buffer && buffer.length > 0 && buffer.length <= MAX_IMAGE_BYTES);
  }, 'Invalid dataUrl (expected a base64 image)'),
  filename: z.string().trim().max(255).optional(),
}).passthrough();

const rateSheetImageSchema = z.object({
  dataUrl: z.string().refine((value) => {
    const match = /^data:image\/(?:jpeg|png);base64,(.+)$/.exec(value);
    return Boolean(match && decodedBase64(match[1])?.length > 0 && decodedBase64(match[1]).length <= MAX_IMAGE_BYTES);
  }, 'Invalid dataUrl (expected a base64 image)'),
  width: z.coerce.number().positive().finite().optional(),
  height: z.coerce.number().positive().finite().optional(),
}).passthrough();

export const mergeRateSheetImagesBodySchema = z.object({
  images: z.array(rateSheetImageSchema).min(1, 'No images provided').max(20, 'Too many images (max 20)'),
});

export const rateSheetPdfBodySchema = z.object({
  dataUrl: z.string().refine((value) => {
    const match = /^data:application\/pdf;base64,(.+)$/.exec(value);
    if (!match) return false;
    const buffer = decodedBase64(match[1]);
    return Boolean(buffer?.length && buffer.length <= MAX_PDF_BYTES && buffer.subarray(0, 4).toString('ascii') === '%PDF');
  }, 'Invalid dataUrl (expected a base64 PDF)'),
});
