import { describe, expect, it } from 'vitest';
import {
  hasDuplicateCidr,
  hasOverlapCidr,
  isSameCidr,
  normalizeCountry,
  parseCidr,
} from '../cidrRules';

describe('parseCidr', () => {
  it('accepts and canonicalizes IPv4 networks', () => {
    expect(parseCidr('203.0.113.0/24')).toEqual({
      ok: true,
      family: 4,
      prefix: 24,
      cidr: '203.0.113.0/24',
    });
    expect(parseCidr('0.0.0.0/0')).toEqual({
      ok: true,
      family: 4,
      prefix: 0,
      cidr: '0.0.0.0/0',
    });
    expect(parseCidr('255.255.255.255/32')).toEqual({
      ok: true,
      family: 4,
      prefix: 32,
      cidr: '255.255.255.255/32',
    });
  });

  it('accepts and canonicalizes IPv6 networks', () => {
    expect(parseCidr('2001:db8::/32')).toEqual({
      ok: true,
      family: 6,
      prefix: 32,
      cidr: '2001:db8:0:0:0:0:0:0/32',
    });
    expect(parseCidr('::1/128')).toEqual({
      ok: true,
      family: 6,
      prefix: 128,
      cidr: '0:0:0:0:0:0:0:1/128',
    });
    expect(parseCidr('::ffff:192.0.2.0/120')).toEqual({
      ok: true,
      family: 6,
      prefix: 120,
      cidr: '0:0:0:0:0:ffff:c000:200/120',
    });
  });

  it('rejects malformed addresses and out-of-range prefixes', () => {
    expect(parseCidr('')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('10.0.0.0')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('10.0.0.0/')).toEqual({ ok: false, reason: 'prefix' });
    expect(parseCidr('10.0.0.0/24/8')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('10.0.0.0/33')).toEqual({ ok: false, reason: 'prefix' });
    expect(parseCidr('999.0.0.1/24')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('010.0.0.1/24')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr(' 203.000.113.0/24 ')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('2001:db8::/129')).toEqual({ ok: false, reason: 'prefix' });
    expect(parseCidr('2001:db8:::1/64')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('2001:db8/64')).toEqual({ ok: false, reason: 'format' });
    expect(parseCidr('2001:db8::1%eth0/64')).toEqual({ ok: false, reason: 'format' });
  });

  it('detects duplicate CIDRs across equivalent IPv6 forms', () => {
    const rules = [
      { country: 'EG', cidr: '203.0.113.0/24', label: '' },
      { country: 'US', cidr: '2001:DB8::/32', label: '' },
    ];

    expect(hasDuplicateCidr(rules, '203.0.113.0/24')).toBe(true);
    expect(hasDuplicateCidr(rules, '203.0.113.1/24')).toBe(false);
    expect(hasDuplicateCidr(rules, '2001:db8:0:0:0:0:0:0/32')).toBe(true);
    expect(isSameCidr('2001:DB8::/32', '2001:db8:0:0:0:0:0:0/32')).toBe(true);
  });

  it('detects overlapping ranges without flagging adjacent or other-family ranges', () => {
    const rules = [
      { country: 'EG', cidr: '203.0.113.0/24', label: '' },
      { country: 'US', cidr: '2001:db8::/32', label: '' },
    ];

    expect(hasOverlapCidr(rules, '203.0.113.128/25')).toBe(true);
    expect(hasOverlapCidr(rules, '203.0.113.5/24')).toBe(true);
    expect(hasOverlapCidr(rules, '203.0.114.0/24')).toBe(false);
    expect(hasOverlapCidr(rules, '2001:db8:1::/48')).toBe(true);
    expect(hasOverlapCidr(rules, '2001:db9::/32')).toBe(false);
    expect(hasOverlapCidr(rules, '198.51.100.0/24')).toBe(false);
    expect(hasOverlapCidr(rules, '2001:db8::/32')).toBe(true);
  });
});

describe('normalizeCountry', () => {
  it('accepts two-letter country codes and uppercases them', () => {
    expect(normalizeCountry(' eg ')).toBe('EG');
    expect(normalizeCountry('us')).toBe('US');
  });

  it('rejects incomplete or non-country values', () => {
    expect(normalizeCountry('')).toBeNull();
    expect(normalizeCountry('E')).toBeNull();
    expect(normalizeCountry('EGY')).toBeNull();
    expect(normalizeCountry('E1')).toBeNull();
  });
});
