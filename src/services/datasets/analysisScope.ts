import type { DatasetField } from './useDatasets';

type Filter = { field: string; operator: string; value: string | number | boolean };
type Parameters = Record<string, unknown>;

export function scopeOf(params: Parameters) {
    const filters: Filter[] = Array.isArray(params.filters) ? params.filters : [];
    const search = typeof params.search === 'string' ? params.search : '';
    return { ...(filters.length ? { filters } : {}), ...(search ? { search } : {}) };
}

export function scopeLabel(params: Parameters) {
    const { filters, search } = scopeOf(params);
    const parts = (filters ?? []).map(f => [f.field, f.operator, f.value].join(' '));
    if (search) parts.push('Search “' + search + '”');
    return parts.join(' · ') || 'All records';
}

export function missingFields(params: Parameters, schema: DatasetField[]) {
    const keys = ['field', 'field1', 'field2', 'xField', 'yField', 'dateField', 'valueField', 'rowField', 'colField', 'groupField'];
    const names = keys.map(key => params[key]);
    if (Array.isArray(params.fields)) names.push(...params.fields);
    for (const f of scopeOf(params).filters ?? []) names.push(f.field);
    return [...new Set(names.filter((key): key is string => typeof key === 'string' && !!key && !schema.some(f => f.key === key)))];
}
