import { describe, it, expect, vi, afterEach } from 'vitest';
import { COUNTRY_CODES, normalizePhoneForWhatsApp } from '@/shared/utils/messaging/whatsapp';

// ── Helpers ──────────────────────────────────────────────────────────

const EG = '+20';   // Egypt
const SA = '+966';  // Saudi Arabia
const UAE = '+971'; // UAE
const UK = '+44';   // United Kingdom
const US = '+1';    // US / Canada
const FR = '+33';   // France

afterEach(() => {
  vi.restoreAllMocks();
});

describe('COUNTRY_CODES', () => {
  it('has a unique stable id for every dialing option', () => {
    expect(new Set(COUNTRY_CODES.map((c) => c.id)).size).toBe(COUNTRY_CODES.length);
    expect(COUNTRY_CODES.every((c) => /^[A-Z]{2}$/.test(c.id))).toBe(true);
  });
});

// ── Null / empty inputs ──────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – null / empty', () => {
  it('returns null for null', () => {
    expect(normalizePhoneForWhatsApp(null, EG)).toBeNull();
  });

  it('returns null for undefined', () => {
    expect(normalizePhoneForWhatsApp(undefined, EG)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(normalizePhoneForWhatsApp('', EG)).toBeNull();
  });

  it('returns null for whitespace-only', () => {
    expect(normalizePhoneForWhatsApp('   ', EG)).toBeNull();
  });

  it('returns null for non-digit garbage', () => {
    expect(normalizePhoneForWhatsApp('abc!@#', EG)).toBeNull();
  });
});

// ── Egypt (+20) — all formats must produce "201001234567" ────────────

describe('normalizePhoneForWhatsApp – Egypt (+20)', () => {
  const expected = '201001234567';

  it.each([
    ['201001234567',            'already has country code (12 digits)'],
    ['+201001234567',           'with leading +'],
    ['+20 100 123 4567',        '+ with spaces'],
    ['+20-100-123-4567',        '+ with dashes'],
    ['+20 (100) 123-4567',      '+ with parentheses and dash'],
    ['00201001234567',          'with 00 prefix'],
    ['00 20 100 123 4567',      '00 prefix with spaces'],
    ['01001234567',             'local format with leading 0 (11 digits)'],
    ['010-012-34567',           'local format with dashes'],
    ['1001234567',              'local without leading 0 (10 digits)'],
    ['100-123-4567',            'local without 0, with dashes'],
    ['020-100-1234567',         'redundant 0 before country code with dashes'],
    ['0201001234567',           'redundant 0 before country code (no separator)'],
  ])('"%s" → "%s" → %s', (input) => {
    expect(normalizePhoneForWhatsApp(input, EG)).toBe(expected);
  });
});

// ── Saudi Arabia (+966) ──────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – Saudi Arabia (+966)', () => {
  const expected = '966512345678';

  it.each([
    ['966512345678',           'already has code (12 digits)'],
    ['+966512345678',          'with +'],
    ['+966 512 345 678',       '+ with spaces'],
    ['0512345678',             'local with leading 0 (10 digits)'],
    ['0512-345-678',           'local with leading 0 and dashes'],
    ['512345678',              'local without leading 0 (9 digits)'],
    ['512-345-678',            'local without 0, with dashes'],
  ])('"%s" → %s', (input) => {
    expect(normalizePhoneForWhatsApp(input, SA)).toBe(expected);
  });
});

// ── UAE (+971) ───────────────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – UAE (+971)', () => {
  const expected = '971501234567';

  it.each([
    ['971501234567',           'already has code (12 digits)'],
    ['+971501234567',          'with +'],
    ['+971 50 123 4567',       '+ with spaces'],
    ['0501234567',             'local with leading 0 (10 digits)'],
    ['501234567',              'local without leading 0 (9 digits)'],
  ])('"%s" → %s', (input) => {
    expect(normalizePhoneForWhatsApp(input, UAE)).toBe(expected);
  });
});

// ── UK (+44) ─────────────────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – UK (+44)', () => {
  const expected = '447911123456';

  it.each([
    ['447911123456',           'already has code (12 digits)'],
    ['+447911123456',          'with +'],
    ['07911123456',            'local with leading 0 (11 digits)'],
    ['7911123456',             'local without leading 0 (10 digits)'],
  ])('"%s" → %s', (input) => {
    expect(normalizePhoneForWhatsApp(input, UK)).toBe(expected);
  });
});

// ── US / Canada (+1) ─────────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – US / Canada (+1)', () => {
  const expected = '12025551234';

  it.each([
    ['12025551234',            'already has code (11 digits)'],
    ['+12025551234',           'with +'],
    ['(202) 555-1234',         'US local format with parens'],
    ['202-555-1234',           'US local format with dashes'],
    ['2025551234',             'US local 10 digits'],
  ])('"%s" → %s', (input) => {
    expect(normalizePhoneForWhatsApp(input, US)).toBe(expected);
  });
});

// ── France (+33) ─────────────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – France (+33)', () => {
  const expected = '33612345678';

  it.each([
    ['33612345678',            'already has code (11 digits)'],
    ['+33 6 12 34 56 78',     '+ with spaces'],
    ['0612345678',             'local with leading 0 (10 digits)'],
    ['06-12-34-56-78',         'local with leading 0 and dashes'],
    ['612345678',              'local without leading 0 (9 digits)'],
  ])('"%s" → %s', (input) => {
    expect(normalizePhoneForWhatsApp(input, FR)).toBe(expected);
  });
});

// ── Unknown country code ─────────────────────────────────────────────

describe('normalizePhoneForWhatsApp – unknown country code falls back', () => {
  it('prepends the code when format is unrecognised (warns)', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // "99912345678901" is 14 digits — unrecognised for code "999" (default localLen 10 → total 13)
    expect(normalizePhoneForWhatsApp('99912345678901', '+999')).toBe('99999912345678901');
    expect(spy).toHaveBeenCalled();
  });

  it('treats 10-digit input as a valid local number for an unknown code', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // 10 digits matches default localLen → no warning, just prepends code
    expect(normalizePhoneForWhatsApp('1234567890', '+999')).toBe('9991234567890');
    expect(spy).not.toHaveBeenCalled();
  });

  it('returns null when defaultCountryCode is empty', () => {
    expect(normalizePhoneForWhatsApp('201001234567', '')).toBeNull();
  });

  it('returns null when defaultCountryCode is null', () => {
    expect(normalizePhoneForWhatsApp('201001234567', null)).toBeNull();
  });

  it('returns null when defaultCountryCode is undefined', () => {
    expect(normalizePhoneForWhatsApp('201001234567', undefined)).toBeNull();
  });
});

// ── Edge: country code present but wrong length ──────────────────────

describe('normalizePhoneForWhatsApp – country code present but wrong length', () => {
  it('prepends code when starts with code but length is wrong', () => {
    // "20100123456" is 11 digits — starts with "20" but not 12 total
    // Should fall through to the "leading zero" or "local length" check
    // "20100123456" → starts with "20", 11 digits ≠ 12 total
    // → doesn't start with "0"
    // → digits.length=11 ≠ localLen=10
    // → falls through to warning + code+digits
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = normalizePhoneForWhatsApp('20100123456', '+20');
    expect(result).toBe('2020100123456');
    expect(spy).toHaveBeenCalled();
  });
});

// ── Missing country code returns null (no global fallback) ─────────────

describe('normalizePhoneForWhatsApp – no country code → disabled', () => {
  it('returns null for any phone when code is empty', () => {
    expect(normalizePhoneForWhatsApp('+20 100 123 4567', '')).toBeNull();
  });

  it('returns null when code is missing entirely', () => {
    expect(normalizePhoneForWhatsApp('01001234567', undefined)).toBeNull();
  });
});

// ── Multi-country: per-record country code ────────────────────────────

describe('normalizePhoneForWhatsApp – multi-country per-record codes', () => {
  it('Saudi phone with +966 code', () => {
    expect(normalizePhoneForWhatsApp('0512345678', '+966')).toBe('966512345678');
  });

  it('UK phone with +44 code', () => {
    expect(normalizePhoneForWhatsApp('07911123456', '+44')).toBe('447911123456');
  });

  it('US phone with +1 code', () => {
    expect(normalizePhoneForWhatsApp('(202) 555-1234', '+1')).toBe('12025551234');
  });

  it('UAE phone with +971 code', () => {
    expect(normalizePhoneForWhatsApp('0501234567', '+971')).toBe('971501234567');
  });

  it('France phone with +33 code', () => {
    expect(normalizePhoneForWhatsApp('0612345678', '+33')).toBe('33612345678');
  });

  it('Germany phone with +49 code', () => {
    expect(normalizePhoneForWhatsApp('01711234567', '+49')).toBe('491711234567');
  });

  it('Italy phone with +39 code', () => {
    expect(normalizePhoneForWhatsApp('3201234567', '+39')).toBe('393201234567');
  });

  it('Qatar phone with +974 code', () => {
    expect(normalizePhoneForWhatsApp('55123456', '+974')).toBe('97455123456');
  });
});

// ── No hardcoded +20 in normalization path ────────────────────────────

describe('normalizePhoneForWhatsApp – no hardcoded +20 fallback', () => {
  it('does NOT add +20 when code is empty', () => {
    const result = normalizePhoneForWhatsApp('01001234567', '');
    expect(result).toBeNull();
  });

  it('does NOT add +20 when code is null', () => {
    const result = normalizePhoneForWhatsApp('01001234567', null);
    expect(result).toBeNull();
  });

  it('uses the provided code, not a default', () => {
    // Even though the phone looks Egyptian, if we pass +966 it should use +966
    const result = normalizePhoneForWhatsApp('0512345678', '+966');
    expect(result).toBe('966512345678');
    expect(result).not.toContain('20');
  });
});
