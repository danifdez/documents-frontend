export interface PassageLink { sourcePage: number; quote: string }
export const blockSelector = 'p,li,h1,h2,h3,h4,h5,h6,blockquote';
export const normalizePassage = (s: string) => s.trim().replace(/\s+/g, ' ');

function blocks(html: string) {
    const template = document.createElement('template');
    template.innerHTML = html;
    return Array.from(template.content.querySelectorAll(blockSelector))
        .filter(el => !el.querySelector(blockSelector))
        .map(el => ({
            tag: el.tagName,
            text: normalizePassage(el.textContent || ''),
            page: Number(el.closest('[data-page]')?.getAttribute('data-page')),
        }));
}

function frequencies(rows: ReturnType<typeof blocks>) {
    const counts = new Map<string, number>();
    for (const { text } of rows) counts.set(text, (counts.get(text) ?? 0) + 1);
    return counts;
}

// Never infer a PDF page from paragraph order or a paraphrased key point.
export function passageLinks(original: string, translation = '') {
    const source = blocks(original);
    const target = blocks(translation);
    const counts = frequencies(source);
    const translatedCounts = frequencies(target);
    const links = new Map<string, PassageLink>();
    const aligned = source.length === target.length && source.every((row, i) =>
        row.tag === target[i].tag && row.page === target[i].page);
    const conflicts = new Set<string>();
    function add(text: string, link: PassageLink) {
        const previous = links.get(text);
        if (previous && previous.quote !== link.quote) conflicts.add(text);
        links.set(text, link);
    }
    source.forEach(({ page, text }, i) => {
        if (!text || !Number.isSafeInteger(page) || page <= 0 || counts.get(text) !== 1) return;
        const link = { sourcePage: page, quote: text };
        add(text, link);
        if (aligned && target[i].text && translatedCounts.get(target[i].text) === 1) add(target[i].text, link);
    });
    for (const key of conflicts) links.delete(key);
    return links;
}
