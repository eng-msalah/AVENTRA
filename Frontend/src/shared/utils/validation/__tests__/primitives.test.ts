// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  EMAIL_RE,
  PHONE_RE,
  autoClientId,
  emailError,
  phoneError,
  toNumber,
} from '@/shared/utils/validation';

describe('validation primitives', () => {
  describe('toNumber', () => {
    it('returns null for blank input', () => {
      expect(toNumber('')).toBeNull();
      expect(toNumber('   ')).toBeNull();
    });

    it('parses numeric text', () => {
      expect(toNumber('0')).toBe(0);
      expect(toNumber(' 5 ')).toBe(5);
      expect(toNumber('-5')).toBe(-5);
      expect(toNumber('2.5')).toBe(2.5);
      expect(toNumber('1e9')).toBe(1e9);
    });

    it('returns NaN for non-numeric or non-finite text', () => {
      expect(Number.isNaN(toNumber('abc') as number)).toBe(true);
      expect(Number.isNaN(toNumber('Infinity') as number)).toBe(true);
      expect(Number.isNaN(toNumber('-Infinity') as number)).toBe(true);
    });
  });

  describe('phoneError', () => {
    it('allows blank', () => {
      expect(phoneError('')).toBeUndefined();
      expect(phoneError('   ')).toBeUndefined();
    });

    it('accepts plausible phone numbers', () => {
      expect(phoneError('+201001234567')).toBeUndefined();
      expect(phoneError('01001234567')).toBeUndefined();
      expect(phoneError('+20 (100) 123-45.67')).toBeUndefined();
    });

    it('rejects malformed phone numbers', () => {
      expect(phoneError('123')).toBe('validation.phoneFormat');
      expect(phoneError('abc')).toBe('validation.phoneFormat');
      expect(phoneError('0100 1234 5678 9012 345')).toBe('validation.phoneFormat');
    });
  });

  describe('emailError', () => {
    it('allows blank', () => {
      expect(emailError('')).toBeUndefined();
      expect(emailError('   ')).toBeUndefined();
    });

    it('accepts plausible emails', () => {
      expect(emailError('a@b.c')).toBeUndefined();
      expect(emailError('Ada@Example.COM')).toBeUndefined();
      expect(emailError('a.b+c@d-domain.com')).toBeUndefined();
    });

    it('rejects malformed emails', () => {
      expect(emailError('a@b')).toBe('validation.emailFormat');
      expect(emailError('a b@c.d')).toBe('validation.emailFormat');
      expect(emailError('@b.c')).toBe('validation.emailFormat');
      expect(emailError('a@.c')).toBe('validation.emailFormat');
    });
  });

  describe('autoClientId', () => {
    it('returns undefined when the name is blank', () => {
      expect(autoClientId({ clientName: '' })).toBeUndefined();
      expect(autoClientId({ clientName: '   ' })).toBeUndefined();
    });

    it('derives a stable Mongo-ObjectId-style id from the name', () => {
      const id = autoClientId({ clientName: 'Ada Lovelace' });
      expect(id).toMatch(/^[0-9a-f]{24}$/);
      expect(autoClientId({ clientName: 'Ada Lovelace' })).toBe(id);
      expect(autoClientId({ clientName: '  Ada Lovelace  ' })).toBe(id);
      expect(autoClientId({ clientName: 'Bob' })).not.toBe(id);
    });
  });

  it('re-exports the shared email/phone patterns', () => {
    expect(PHONE_RE).toBeInstanceOf(RegExp);
    expect(EMAIL_RE).toBeInstanceOf(RegExp);
  });
});
