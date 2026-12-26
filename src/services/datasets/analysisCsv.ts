import type { StatsResult } from './useDatasets';

const quote = (value: unknown) => '"' + String(value ?? '').replaceAll('"', '""') + '"';

export function analysisCsv(table: NonNullable<StatsResult['tableData']>): string {
    const { labels, values, columns, rows } = table;
    if (labels && values) {
        const lines = labels.map((label, index) => {
            const value = values[index];
            return quote(label) + ',' + (Array.isArray(value) ? quote(value.join(', ')) : value ?? '');
        });
        return ['Label,Value', ...lines, ''].join('\n');
    }
    if (!columns || !rows) return '';
    const header = columns.map(label => /[",\r\n]/.test(label) ? quote(label) : label);
    const lines = rows.map(row => (Array.isArray(row) ? row : [row]).map(quote).join(','));
    return [header.join(','), ...lines, ''].join('\n');
}
