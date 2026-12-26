import type { SearchResult } from './useSearch';
import { ref } from 'vue';
import { v4 as uuidv4 } from 'uuid';
import apiClient from '../api';
import { subscribeExecutionPublication } from '../notifications/executionPublication';

export interface LookupResult extends SearchResult {
    source: 'natural' | 'rag';
}

type SemanticSearchResponse = {
    requestId: string;
    results?: {
        text?: string;
        score?: number;
        metadata?: {
            source_type?: string;
            source_id?: string | number;
            [key: string]: unknown;
        };
    }[];
};

// Map RAG source_type (singular) to the collection names used by natural search and routes
const sourceTypeToCollection: Record<string, string> = {
    resource: 'resources',
    doc: 'docs',
    knowledge: 'knowledge',
    note: 'notes',
    canvas: 'canvases',
    entity: 'entities',
    dataset: 'datasets',
    event: 'events',
};

export function useLookup() {
    const results = ref<LookupResult[]>([]);
    const isLoading = ref(false);

    let latest = 0;
    let cancelPrevious: (() => void) | undefined;
    const lookup = async (term: string, projectId?: number): Promise<void> => {
        const current = ++latest;
        cancelPrevious?.();
        isLoading.value = true;
        results.value = [];

        const requestId = uuidv4();

        const naturalSearch = apiClient.post<SearchResult[]>('/search', {
            term,
            projectId,
        }).then(res => (res.data || []).map(r => ({
            ...r,
            source: 'natural' as const,
        }))).catch((): LookupResult[] => []);

        const ragSearch = new Promise<LookupResult[]>((resolve) => {
            const timeout = setTimeout(() => {
                unsubscribe();
                resolve([]);
            }, 15000);

            const onResponse = (data: SemanticSearchResponse) => {
                if (data.requestId !== requestId) return;
                unsubscribe();
                clearTimeout(timeout);
                const ragResults = (data.results || []).map((r, i) => {
                    const rawType = r.metadata?.source_type || 'unknown';
                    const collection = sourceTypeToCollection[rawType] || rawType;
                    const sourceId = r.metadata?.source_id;
                    const text = (r.text || '').trim();
                    // Use first line as name, rest as content preview
                    const firstLine = text.split('\n')[0]?.slice(0, 120) || `${rawType} #${sourceId || i}`;
                    return {
                        id: sourceId || `rag-${i}`,
                        name: firstLine,
                        collection,
                        score: r.score || 0,
                        highlightedContent: text.length > 120 ? text.slice(0, 300) : text,
                        source: 'rag' as const,
                        metadata: r.metadata,
                    };
                });
                resolve(ragResults);
            };
            let unsubscribe: () => void = () => undefined;
            unsubscribe = subscribeExecutionPublication('searchResponse', onResponse);

            cancelPrevious = () => {
                clearTimeout(timeout);
                unsubscribe();
                resolve([]);
            };
            apiClient.post('/model/semantic-search', {
                query: term,
                projectId,
                requestId,
                limit: 10,
            }).catch(() => {
                unsubscribe();
                clearTimeout(timeout);
                resolve([]);
            });
        });

        try {
            const naturalResults = await naturalSearch;
            if (current !== latest) return;
            results.value = naturalResults;
            const ragResults = await ragSearch;
            if (current !== latest) return;

            // Merge and deduplicate
            const merged: LookupResult[] = [];
            const seen = new Set<string>();

            // Add natural results first (higher trust for exact matches)
            for (const r of naturalResults) {
                const key = `${r.collection}-${r.id}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    merged.push(r);
                }
            }

            // Add RAG results that aren't duplicates
            for (const r of ragResults) {
                const key = `${r.collection}-${r.id}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    merged.push(r);
                }
            }

            // Sort by score descending
            merged.sort((a, b) => b.score - a.score);
            results.value = merged;
        } finally {
            if (current === latest) {
                cancelPrevious = undefined;
                isLoading.value = false;
            }
        }
    };

    return { results, isLoading, lookup, cancel: () => { latest++; cancelPrevious?.(); cancelPrevious = undefined; isLoading.value = false; } };
}
