import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hotelPhotoBodySchema,
  passportPhotoBodySchema,
  mergeRateSheetImagesBodySchema,
  rateSheetPdfBodySchema,
} from './uploadValidators.js';

test('hotel photo validator accepts supported image data URLs', () => {
  assert.equal(hotelPhotoBodySchema.safeParse({ dataUrl: 'data:image/jpeg;base64,aGVsbG8=' }).success, true);
  assert.equal(hotelPhotoBodySchema.safeParse({ dataUrl: 'https://example.com/photo.jpg' }).success, false);
});

test('passport photo validator accepts image data URLs and bounds the filename', () => {
  assert.equal(passportPhotoBodySchema.safeParse({ dataUrl: 'data:image/webp;base64,aGVsbG8=' }).success, true);
  assert.equal(passportPhotoBodySchema.safeParse({ dataUrl: 'https://example.com/photo.jpg' }).success, false);
  assert.equal(passportPhotoBodySchema.safeParse({ dataUrl: 'data:image/jpeg;base64,' }).success, false);
  assert.equal(
    passportPhotoBodySchema.safeParse({ dataUrl: 'data:image/jpeg;base64,aGVsbG8=', filename: 'x'.repeat(256) }).success,
    false,
  );
});

test('rate sheet image validator enforces array limits', () => {
  assert.equal(mergeRateSheetImagesBodySchema.safeParse({ images: [{ dataUrl: 'data:image/png;base64,aGVsbG8=' }] }).success, true);
  assert.equal(mergeRateSheetImagesBodySchema.safeParse({ images: [] }).success, false);
});

test('PDF validator checks a PDF signature', () => {
  const pdf = Buffer.from('%PDF-1.7\nhello').toString('base64');
  assert.equal(rateSheetPdfBodySchema.safeParse({ dataUrl: `data:application/pdf;base64,${pdf}` }).success, true);
  assert.equal(rateSheetPdfBodySchema.safeParse({ dataUrl: 'data:application/pdf;base64,aGVsbG8=' }).success, false);
});
