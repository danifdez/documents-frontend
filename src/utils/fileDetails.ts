import { formatModified } from './formatModified';

type Named = { name?: string; title?: string | null; id?: number; fileSize?: number | string | null; updatedAt?: string };
export function duplicateDetails(entries: Named[]) {
  const keys = new Map<string, Named[]>();
  for (const entry of entries) {
    const name = (entry.title || entry.name || '').trim().toLowerCase();
    if (!keys.has(name)) keys.set(name, []);
    keys.get(name)!.push(entry);
  }
  const details = new Map<Named, string>();
  for (const group of keys.values()) {
    if (group.length < 2) continue;
    const seen = new Set<string>();
    const labels = group.map(item => {
      const bytes = Number(item.fileSize);
      const size = item.fileSize != null && Number.isFinite(bytes)
        ? bytes >= 1024 ? (bytes / 1024).toFixed(1) + ' KB' : bytes + ' B' : '';
      const label = [size, item.updatedAt && formatModified(item.updatedAt)].filter(Boolean).join(' · ');
      seen.add(label);
      return label;
    });
    group.forEach((entry, i) => {
      const suffix = !labels[i] || seen.size < group.length ? '#' + entry.id : '';
      details.set(entry, [labels[i], suffix].filter(Boolean).join(' · '));
    });
  }
  return details;
}
