import {
  computed,
  inject,
  provide,
  shallowReactive,
  reactive,
  onBeforeUnmount,
  type InjectionKey,
} from 'vue';
import type { DatasetField, DatasetRecord } from '../services/datasets/useDatasets';

type Row = Pick<DatasetRecord, 'id' | 'data'>;
interface Snapshot {
  id: number;
  fields: DatasetField[];
  records: Row[];
  selected: Set<number>;
  name: string;
}
interface Board {
  sources: Map<number, () => Snapshot>;
  keys: Map<number, string>;
  visible: () => number[];
}
const boardKey: InjectionKey<Board> = Symbol('visible tables');

export function provideComparison(visible: () => number[]) {
  provide(boardKey, { sources: shallowReactive(new Map()), keys: reactive(new Map()), visible });
}

function valueKey(value: unknown) {
  if (typeof value === 'string') return value.trim() ? value.trim() : null;
  if ((typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean')
    return String(value);
  return null;
}
export function compareRows(
  rows: Row[],
  key: string,
  others: Row[],
  otherKey: string,
  selected: Set<number>,
) {
  const linked = new Set<number>(),
    matched = new Set<number>(),
    ambiguous = new Set<number>();
  const index = new Map<string, number[]>(),
    counts = new Map<string, number>();
  for (const row of others) {
    const value = valueKey(row.data[otherKey]);
    if (value === null) continue;
    if (!index.has(value)) index.set(value, []);
    index.get(value)!.push(row.id);
  }
  for (const row of rows) {
    const value = valueKey(row.data[key]);
    if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  for (const row of rows) {
    const value = valueKey(row.data[key]);
    if (value === null) continue;
    const ids = index.get(value);
    if (!ids) continue;
    matched.add(row.id);
    if (ids.length > 1 || counts.get(value)! > 1) ambiguous.add(row.id);
    if (ids.some((id) => selected.has(id))) linked.add(row.id);
  }
  return { matched, linked, ambiguous };
}

export function useDatasetComparison(snapshot: () => Snapshot) {
  const board = inject(boardKey, null),
    id = snapshot().id;
  board?.sources.set(id, snapshot);
  onBeforeUnmount(() => {
    board?.sources.delete(id);
    board?.keys.delete(id);
  });
  const peers = computed(
    () =>
      board
        ?.visible()
        .filter((n) => n !== id)
        .flatMap((n) => {
          const peer = board.sources.get(n)?.();
          return peer?.fields.length ? [peer] : [];
        }) ?? [],
  );
  const key = computed({ get: () => board?.keys.get(id) ?? '', set: (v: string) => board?.keys.set(id, v) });
  const comparison = computed(() => {
    const own = snapshot();
    if (!own.fields.some((f) => f.key === key.value)) return;
    const sets = peers.value.flatMap((p) => {
      const k = board?.keys.get(p.id);
      if (!k || !p.fields.some((f) => f.key === k)) return [];
      return [compareRows(own.records, key.value, p.records, k, p.selected)];
    });
    if (!sets.length) return;
    const merge = (field: 'linked' | 'matched' | 'ambiguous') => new Set(sets.flatMap((s) => [...s[field]]));
    return { linked: merge('linked'), matched: merge('matched'), ambiguous: merge('ambiguous') };
  });
  return { peers, key, comparison };
}
