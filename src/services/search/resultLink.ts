import type { SearchResult } from './useSearch';

export function getResultLink(result: Pick<SearchResult,'id'|'collection'>) {
    switch (result.collection) {
        case 'projects':
            return `/project/${result.id}`;
        case 'docs':
            return `/document/${result.id}`;
        case 'resources':
            return `/resource/${result.id}`;
        case 'canvases':
            return `/canvas/${result.id}`;
        case 'timelines':
            return `/timeline/${result.id}`;
        case 'notes':
            return `/notes/${result.id}`;
        case 'events':
            return `/calendar?eventId=${result.id}`;
        case 'knowledge':
            return `/knowledge-base/${result.id}`;
        case 'entities':
            return `/relationships?entityId=${result.id}`;
        case 'datasets':
            return `/datasets/${result.id}`;
        default:
            return '#';
    }
}

const endpoints: Record<string, string> = {
    projects: 'projects', docs: 'docs', resources: 'resources', canvases: 'canvases',
    timelines: 'timelines', notes: 'notes', events: 'calendar-events', knowledge: 'knowledge-entries',
    entities: 'entities', datasets: 'datasets',
};

export function resultEndpoint(result: Pick<SearchResult, 'id' | 'collection'>) {
    const endpoint = endpoints[result.collection];
    return typeof endpoint === 'string' && /^\d+$/.test(String(result.id)) ? '/' + endpoint + '/' + result.id : null;
}
