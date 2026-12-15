import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL as NodeURL } from 'node:url';

import en from '@/shared/i18n/en';
import ar from '@/shared/i18n/ar';
import { loadLanguage, translate } from '@/shared/i18n';

const srcRootUrl = new NodeURL('../../..', import.meta.url);
if (srcRootUrl.protocol !== 'file:') {
  throw new Error(`Expected a file URL for the i18n source root, got ${srcRootUrl.protocol}`);
}
const SRC_ROOT = fileURLToPath(srcRootUrl);
const enKeys = Object.keys(en);
const enKeySet = new Set(enKeys);
const arKeySet = new Set(Object.keys(ar));

const T_CALL = /\bt\(\s*'((?:[^'\\]|\\.)+)'/g;
const TRANSLATE_CALL = /\btranslate\(\s*[^,()]+,\s*'((?:[^'\\]|\\.)+)'/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '__tests__') walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function lineOf(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) if (source[i] === '\n') line++;
  return line;
}

/** Matches a top-level `'some.key':` entry of a namespace module. */
const NAMESPACE_KEY = /^\s*'((?:[^'\\]|\\.)+)':/gm;

/** The namespace modules of one language (`index.ts` is the aggregate). */
function namespaceFiles(lang: 'en' | 'ar'): string[] {
  return readdirSync(join(SRC_ROOT, 'shared', 'i18n', lang))
    .filter((file) => file.endsWith('.ts') && file !== 'index.ts')
    .sort();
}

/** The translation keys declared by one namespace module. */
function namespaceKeys(lang: 'en' | 'ar', file: string): string[] {
  const source = readFileSync(join(SRC_ROOT, 'shared', 'i18n', lang, file), 'utf8');
  return [...source.matchAll(NAMESPACE_KEY)].map((m) => m[1]);
}

describe('i18n dictionaries', () => {
  it('en and ar have identical key sets', () => {
    expect([...arKeySet].sort()).toEqual([...enKeySet].sort());
  });

  it('every namespace module has an ar counterpart with the same keys', () => {
    const enFiles = namespaceFiles('en');
    const arFiles = namespaceFiles('ar');
    expect(arFiles).toEqual(enFiles);

    for (const file of enFiles) {
      const enNs = namespaceKeys('en', file);
      const arNs = namespaceKeys('ar', file);
      expect([...arNs].sort(), `namespace ${file}`).toEqual([...enNs].sort());
    }
  });

  it('the namespace modules cover every key of the assembled dictionaries', () => {
    for (const lang of ['en', 'ar'] as const) {
      const fromNamespaces = namespaceFiles(lang).flatMap((file) => namespaceKeys(lang, file));
      expect(new Set(fromNamespaces).size, `${lang}: duplicate keys across namespaces`).toBe(
        fromNamespaces.length,
      );
      expect([...fromNamespaces].sort(), lang).toEqual(
        [...(lang === 'en' ? enKeySet : arKeySet)].sort(),
      );
    }
  });

  it('covers audit actions resolved dynamically at runtime', () => {
    expect(enKeySet.has('saal.action.state.bulk_delete')).toBe(true);
    expect(arKeySet.has('saal.action.state.bulk_delete')).toBe(true);
  });

  it('has no empty translation values', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value.trim(), `en:${key}`).not.toBe('');
    }
    for (const [key, value] of Object.entries(ar)) {
      expect(value.trim(), `ar:${key}`).not.toBe('');
    }
  });

  it('every literal translation key used in web/src exists in both dictionaries', () => {
    const files = walk(SRC_ROOT).filter(
      (f) => !f.includes(`${join(SRC_ROOT, 'i18n')}`),
    );
    const missing: string[] = [];
    let matched = 0;

    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      for (const re of [T_CALL, TRANSLATE_CALL]) {
        re.lastIndex = 0;
        for (const m of source.matchAll(re)) {
          matched++;
          const key = m[1];
          if (!enKeySet.has(key) || !arKeySet.has(key)) {
            missing.push(`${file.slice(SRC_ROOT.length + 1)}:${lineOf(source, m.index ?? 0)}  "${key}"`);
          }
        }
      }
    }

    expect(missing, `missing keys:\n${missing.join('\n')}`).toEqual([]);
    // Guard: keep the scanner honest — the app has thousands of literal keys.
    expect(matched).toBeGreaterThan(3000);
  });
});

describe('translate()', () => {
  beforeAll(async () => {
    await loadLanguage('en');
    await loadLanguage('ar');
  });

  it('returns the real string for every known key (never the raw key)', () => {
    for (const key of enKeys) {
      expect(translate('en', key), `en:${key}`).toBe(en[key as keyof typeof en]);
    }
    for (const key of Object.keys(ar)) {
      expect(translate('ar', key), `ar:${key}`).toBe(ar[key as keyof typeof ar]);
    }
  });

  it('falls back to the raw key and warns in dev when a key is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(translate('en', 'definitely.missing.key')).toBe('definitely.missing.key');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain('definitely.missing.key');
    } finally {
      warn.mockRestore();
    }
  });
});
