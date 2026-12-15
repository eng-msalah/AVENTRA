import type { PlatformCidrRule } from './superAdminApi';

export type CidrParseResult =
  | { ok: true; cidr: string; family: 4 | 6; prefix: number }
  | { ok: false; reason: 'format' | 'prefix' };

function ipv4Octets(value: string): number[] | null {
  const parts = value.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    octets.push(octet);
  }
  return octets;
}

function expandEmbeddedIPv4(groups: string[]): string[] | null {
  if (groups.length === 0) return groups;
  const last = groups[groups.length - 1];
  if (!last.includes('.')) return groups;
  const octets = ipv4Octets(last);
  if (!octets) return null;
  const high = ((octets[0] << 8) | octets[1]).toString(16);
  const low = ((octets[2] << 8) | octets[3]).toString(16);
  return [...groups.slice(0, -1), high, low];
}

function ipv6Groups(value: string): string[] | null {
  if (!value || value.includes('%')) return null;
  const halves = value.split('::');
  if (halves.length > 2) return null;
  const compressed = halves.length === 2;
  let left = halves[0] ? halves[0].split(':') : [];
  let right = compressed && halves[1] ? halves[1].split(':') : [];

  if (right.length > 0) {
    if (left.some((group) => group.includes('.'))) return null;
    const expanded = expandEmbeddedIPv4(right);
    if (!expanded) return null;
    right = expanded;
  } else {
    const expanded = expandEmbeddedIPv4(left);
    if (!expanded) return null;
    left = expanded;
  }

  const all = [...left, ...right];
  if (!all.every((group) => /^[0-9a-fA-F]{1,4}$/.test(group))) return null;

  if (compressed) {
    if (all.length >= 8) return null;
    return [...left, ...Array<string>(8 - all.length).fill('0'), ...right];
  }

  return all.length === 8 ? all : null;
}

function canonicalIPv6(groups: string[]): string {
  return groups.map((group) => Number.parseInt(group, 16).toString(16)).join(':');
}

export function parseCidr(value: string): CidrParseResult {
  const raw = value.trim();
  if (!raw) return { ok: false, reason: 'format' };

  const slash = raw.indexOf('/');
  if (slash <= 0 || slash !== raw.lastIndexOf('/')) return { ok: false, reason: 'format' };

  const address = raw.slice(0, slash).trim();
  const prefixText = raw.slice(slash + 1).trim();
  if (!/^\d{1,3}$/.test(prefixText)) return { ok: false, reason: 'prefix' };
  const prefix = Number(prefixText);

  const v4 = ipv4Octets(address);
  if (v4) {
    if (prefix > 32) return { ok: false, reason: 'prefix' };
    return { ok: true, family: 4, prefix, cidr: `${v4.join('.')}/${prefix}` };
  }

  const v6 = ipv6Groups(address);
  if (!v6) return { ok: false, reason: 'format' };
  if (prefix > 128) return { ok: false, reason: 'prefix' };
  return { ok: true, family: 6, prefix, cidr: `${canonicalIPv6(v6)}/${prefix}` };
}

export function normalizeCountry(value: string): string | null {
  const country = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(country) ? country : null;
}

function canonicalCidr(value: string): string {
  const parsed = parseCidr(value);
  return parsed.ok ? parsed.cidr : value.trim().toLowerCase();
}

export function isSameCidr(a: string, b: string): boolean {
  return canonicalCidr(a) === canonicalCidr(b);
}

interface CidrRange {
  family: 4 | 6;
  start: bigint;
  end: bigint;
}

function cidrRange(value: string): CidrRange | null {
  const parsed = parseCidr(value);
  if (!parsed.ok) return null;

  const address = parsed.cidr.slice(0, parsed.cidr.lastIndexOf('/'));
  let ip = 0n;
  if (parsed.family === 4) {
    for (const octet of address.split('.')) {
      ip = (ip << 8n) | BigInt(Number(octet));
    }
  } else {
    for (const group of address.split(':')) {
      ip = (ip << 16n) | BigInt(Number.parseInt(group, 16));
    }
  }

  const totalBits = parsed.family === 4 ? 32 : 128;
  const hostBits = BigInt(totalBits - parsed.prefix);
  const start = (ip >> hostBits) << hostBits;
  const end = start | ((1n << hostBits) - 1n);
  return { family: parsed.family, start, end };
}

export function hasOverlapCidr(rules: PlatformCidrRule[], cidr: string): boolean {
  const target = cidrRange(cidr);
  if (!target) return false;

  return rules.some((rule) => {
    const existing = cidrRange(rule.cidr);
    return (
      existing !== null &&
      existing.family === target.family &&
      existing.start <= target.end &&
      target.start <= existing.end
    );
  });
}

export function hasDuplicateCidr(rules: PlatformCidrRule[], cidr: string): boolean {
  return rules.some((rule) => isSameCidr(rule.cidr, cidr));
}
