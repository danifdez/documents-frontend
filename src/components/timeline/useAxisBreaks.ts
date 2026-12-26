import { computed, ref, watch, type ComputedRef } from 'vue';
import type { TimelineEvent } from '../../types/timeline';

export function useAxisBreaks(
  events: ComputedRef<TimelineEvent[]>,
  range: ComputedRef<{ rangeMs: number }>,
  enabled: () => boolean,
  toMs: (date: string) => number,
) {
  const expanded = ref(false);
  watch([range, enabled], () => { expanded.value = false; });
  const gaps = computed(() => {
    const { rangeMs } = range.value;
    if (!enabled() || expanded.value || rangeMs <= 0) return [];
    const result: { startMs: number; endMs: number; gapMs: number }[] = [];
    // Only collapse periods between events that are visible in this epoch.
    for (let i = 1; i < events.value.length; i++) {
      const startMs = toMs(events.value[i - 1].date);
      const endMs = toMs(events.value[i].date);
      const gapMs = endMs - startMs;
      if (gapMs > rangeMs * 0.4) result.push({ startMs, endMs, gapMs });
    }
    return result;
  });
  const compressedRangeMs = computed(() =>
    gaps.value.reduce((duration, gap) => duration - gap.gapMs * 0.9, range.value.rangeMs),
  );
  return { gaps, compressedRangeMs, expanded };
}
