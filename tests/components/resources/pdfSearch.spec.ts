import { describe, it, expect, vi } from 'vitest';
import { findPdfPage } from '@/components/resources/pdfSearch';

describe('PDF search', () => {
  it.each([
    [3, 1, 1],
    [1, -1, 3],
  ] as const)('wraps from page %i going %i', async (from, step, expected) => {
    const read = vi.fn(async () => 'The Summer Survey');
    expect(await findPdfPage(from, 3, step, '  summer ', read, () => false)).toBe(expected);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('only reads other pages and never loops indefinitely', async () => {
    const read = vi.fn(async () => 'empty');
    expect(await findPdfPage(2, 3, 1, 'park', read, () => false)).toBeUndefined();
    expect(read.mock.calls).toEqual([[3], [1]]);
  });
  it('ignores a stale result if the user has switched query', async () => {
    let cancelled = false;
    const read = vi.fn(async () => {
      cancelled = true;
      return 'park';
    });
    expect(await findPdfPage(2, 3, 1, 'park', read, () => cancelled)).toBeUndefined();
    expect(read).toHaveBeenCalledTimes(1);
  });
});
