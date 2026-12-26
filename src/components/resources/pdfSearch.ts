/** Scan one page at a time without retaining text from the rest of the document. */
export async function findPdfPage(
  page: number,
  count: number,
  direction: 1 | -1,
  query: string,
  read: (number: number) => Promise<string>,
  cancelled: () => boolean,
) {
  const needle = query.trim().toLowerCase();
  if (!needle) return;
  for (let step = 1; step < count && !cancelled(); step++) {
    const number = 1 + ((page - 1 + direction * step + count) % count);
    const text = (await read(number)).toLowerCase();
    if (cancelled()) return;
    if (text.includes(needle)) return number;
  }
}
