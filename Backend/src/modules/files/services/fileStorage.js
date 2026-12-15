import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../../../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_UPLOAD_DIR = path.resolve(__dirname, '..', '..', '..', '..', 'uploads');

export function uploadDir() {
  const dir = env.upload.dir();
  return dir ? path.resolve(process.cwd(), dir) : DEFAULT_UPLOAD_DIR;
}

export function companyDir(companyId) {
  return path.join(uploadDir(), 'c', String(companyId));
}

export function companyUploadDir(req) {
  const companyId = req.auth?.companyId;
  if (!companyId || !/^[a-f\d]{24}$/i.test(String(companyId))) return null;
  return companyDir(companyId);
}

export function newHexId() {
  const seconds = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return seconds + crypto.randomBytes(8).toString('hex');
}

export function sanitizeName(name) {
  const base = String(name || 'hotel-photo.jpg')
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .slice(0, 80);
  return base || 'hotel-photo.jpg';
}

export function uploadPath(companyId, kind, filename) {
  return `/uploads/c/${companyId}/${kind}/${filename}`;
}

export function decodeImageDataUrl(dataUrl, { maxBytes, tooLargeMessage } = {}) {
  const value = typeof dataUrl === 'string' ? dataUrl : '';
  if (!value) {
    throw new Error('Missing dataUrl');
  }
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(value);
  if (!match) {
    throw new Error('Invalid dataUrl (expected a base64 image)');
  }
  const buffer = Buffer.from(match[1], 'base64');
  if (buffer.length === 0) throw new Error('Empty image data');
  if (maxBytes && buffer.length > maxBytes) {
    throw new Error(tooLargeMessage || 'Image too large');
  }
  return { buffer, dataUrl: value };
}

export function writeCompanyFile(req, kind, buffer, ext) {
  const base = companyUploadDir(req);
  if (!base) {
    throw new Error('Company context required');
  }
  const dir = path.join(base, kind);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${Date.now()}-${newHexId().slice(0, 8)}${ext}`;
  fs.writeFileSync(path.join(dir, filename), buffer);
  return {
    id: newHexId(),
    url: uploadPath(req.auth.companyId, kind, filename),
  };
}
