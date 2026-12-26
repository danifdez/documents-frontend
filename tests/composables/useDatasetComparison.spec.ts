import { it, expect } from 'vitest';
import { compareRows } from '../../src/composables/useDatasetComparison';
it('matches only visible non-empty keys and never selects a row for deletion', () => {
  const rows = ['A', 0, '', false, ' A ', null, {}].map((k, id) => ({ id, data: { k } }));
  const peers = ['A', '0', 'false', '', 0, null].map((name, id) => ({ id, data: { name } }));
  const selection = new Set([0, 5]);
  const { matched, linked, ambiguous } = compareRows(rows, 'k', peers, 'name', selection);
  expect([...matched]).toEqual([0, 1, 3, 4]);
  expect([...linked]).toEqual([0, 4]);
  expect([...ambiguous]).toEqual([0, 1, 4]);
  expect([...selection]).toEqual([0, 5]);
});
