import { describe, expect, it, vi } from 'vitest';
import { useAutoSave } from '@/composables/useAutoSave';

describe('Autosave queue', () => {
  it('waits for edits made during an in-flight write, without overlapping saves', async () => {
    const gate = Promise.withResolvers<void>();
    const save = vi.fn().mockReturnValueOnce(gate.promise).mockResolvedValue(undefined);
    const queue = useAutoSave(save);
    queue.trigger();
    const leaving = queue.flush();
    await Promise.resolve();
    queue.trigger();
    expect(queue.flush()).toBe(leaving);
    expect(save).toHaveBeenCalledTimes(1);
    gate.resolve();
    expect(await leaving).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
  });
  it('keeps rejected writes available for retry', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const queue = useAutoSave(save);
    queue.trigger();
    expect(await queue.flush()).toBe(false);
    expect(await queue.flush()).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
});
