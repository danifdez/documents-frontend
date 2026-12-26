const modified = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
export function formatModified(timestamp?: string | null) {
  const value = timestamp ? Date.parse(timestamp) : NaN;
  return Number.isFinite(value) ? modified.format(value) : '—';
}
