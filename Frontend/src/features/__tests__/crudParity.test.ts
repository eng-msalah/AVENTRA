/**
 * ARCH-002 — permanent slice parity test.
 *
 * Replays the shared scenarios against the CURRENT slice implementations and
 * asserts they reproduce `crudLegacyGolden.json` exactly (post-action states and
 * action type strings). The golden was captured from the pre-migration slices,
 * so this guards the behaviour of every crud slice as it is swapped to the
 * shared factory.
 */
import { describe, it, expect } from 'vitest';
import goldenJson from './crudLegacyGolden.json';
import { crudScenarios, runScenario } from './crudScenarios';
import { crudSlices } from './crudSlices';

const golden = goldenJson as Record<string, { states: unknown[]; actionTypes: string[] }>;

describe('ARCH-002 crud slice parity vs legacy golden', () => {
  for (const scenario of crudScenarios) {
    it(`${scenario.key} matches the legacy golden`, () => {
      const slice = crudSlices[scenario.key];
      expect(slice, `no slice registered for "${scenario.key}"`).toBeTruthy();
      const result = runScenario(slice, scenario);
      expect(result).toEqual(golden[scenario.key]);
    });
  }
});
