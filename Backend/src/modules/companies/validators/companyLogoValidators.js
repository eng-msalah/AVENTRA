import { z } from 'zod';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const logoDataUrlSchema = z.string().min(1, 'Missing dataUrl').refine((value) => {
  const match = /^data:image\/([a-zA-Z0-9.+-]+);base64,(.+)$/.exec(value);
  if (!match) return false;
  const data = match[2];
  if (!data) return false;
  const bytes = Buffer.from(data, 'base64');
  return bytes.length > 0 && bytes.length <= MAX_LOGO_BYTES;
}, 'Invalid logo dataUrl or logo exceeds 2 MB');

export const companyLogoBodySchema = z.object({
  dataUrl: logoDataUrlSchema,
});
