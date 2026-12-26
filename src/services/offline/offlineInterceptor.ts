import type { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getOfflineItem, getAllOfflineItemsByWorkspace } from './offlineDb';
import { getUrlCache, setUrlCache } from './urlCache';
import { getActiveWorkspaceId, workspaceKey } from '../workspaceScope';

// ── Server reachability state ──
// Tracks whether the backend is reachable. Once a request fails,
// all subsequent GETs go straight to cache without hitting the network.
let serverReachable = true;

export function isServerReachable(): boolean {
  return serverReachable;
}

export function setServerReachable(value: boolean) {
  const changed = serverReachable !== value;
  serverReachable = value;
  if (!changed) return;
  // Mirror into the Pinia store so the UI reacts. Dynamic import keeps
  // this free of a static cycle; try/catch survives the very first
  // request fired before Pinia is installed (module var is the fallback).
  import('../../store/offlineStore')
    .then(({ useOfflineStore }) => {
      try {
        useOfflineStore().setBackendReachable(value);
      } catch { /* Pinia not ready yet — module var still reflects state */ }
    })
    .catch(() => { /* ignore */ });
}

// ── URL pattern matching ──

const urlPatterns: Array<{ regex: RegExp; type: string; subfield?: string }> = [
  { regex: /^\/resources\/(\d+)\/content$/, type: 'resource', subfield: 'content' },
  { regex: /^\/resources\/(\d+)\/translated-content$/, type: 'resource', subfield: 'translatedContent' },
  { regex: /^\/resources\/(\d+)$/, type: 'resource' },
  { regex: /^\/docs\/(\d+)$/, type: 'doc' },
  { regex: /^\/threads\/(\d+)$/, type: 'thread' },
  { regex: /^\/notes\/(\d+)$/, type: 'note' },
  { regex: /^\/projects\/(\d+)$/, type: 'project' },
];

const listPatterns: Array<{ regex: RegExp; type: string; filterByParent?: { type: string; paramIndex: number } }> = [
  { regex: /^\/projects\/?$/, type: 'project' },
  { regex: /^\/threads\/(?:by-)?project\/(\d+)\/?$/, type: 'thread', filterByParent: { type: 'project', paramIndex: 1 } },
  { regex: /^\/resources\/project\/(\d+)\/?$/, type: 'resource', filterByParent: { type: 'project', paramIndex: 1 } },
  { regex: /^\/docs\/project\/(\d+)\/?$/, type: 'doc', filterByParent: { type: 'project', paramIndex: 1 } },
  { regex: /^\/comments\/doc\/(\d+)\/?$/, type: 'comment' },
  { regex: /^\/comments\/resource\/(\d+)\/?$/, type: 'comment' },
  { regex: /^\/marks\/doc\/(\d+)\/?$/, type: 'mark' },
  { regex: /^\/marks\/resource\/(\d+)\/?$/, type: 'mark' },
  { regex: /^\/reading-points\/doc\/(\d+)\/?$/, type: 'reading-point' },
  { regex: /^\/reading-points\/resource\/(\d+)\/?$/, type: 'reading-point' },
  { regex: /^\/notes\/?$/, type: 'note' },
  { regex: /^\/notes\/project\/(\d+)\/?$/, type: 'note' },
  { regex: /^\/canvases\/project\/(\d+)\/?$/, type: '__empty__' },
  { regex: /^\/canvases\/thread\/(\d+)\/?$/, type: '__empty__' },
  { regex: /^\/calendar-events/, type: '__empty__' },
  { regex: /^\/timelines\/project\/(\d+)\/?$/, type: '__empty__' },
  { regex: /^\/resource-types\/?$/, type: '__empty__' },
  { regex: /^\/resources\/pending\/?$/, type: '__empty__' },
  { regex: /^\/auth\/status\/?$/, type: '__auth_status__' },
];

function matchUrl(url: string): { type: string; id: number; subfield?: string } | null {
  for (const pattern of urlPatterns) {
    const match = pattern.regex.exec(url);
    if (match) {
      return { type: pattern.type, id: Number.parseInt(match[1], 10), subfield: pattern.subfield };
    }
  }
  return null;
}

function matchListUrl(url: string): { type: string; parentId?: number } | null {
  for (const pattern of listPatterns) {
    const match = pattern.regex.exec(url);
    if (match) {
      const parentId = pattern.filterByParent ? Number.parseInt(match[pattern.filterByParent.paramIndex], 10) : undefined;
      return { type: pattern.type, parentId };
    }
  }
  return null;
}

// ── Cache resolution ──

async function resolveFromCache(url: string): Promise<unknown> {
  const wsId = getActiveWorkspaceId();

  // List endpoints
  const listMatch = matchListUrl(url);
  if (listMatch) {
    if (listMatch.type === '__empty__') return [];
    if (listMatch.type === '__auth_status__') {
      const cachedAuth = localStorage.getItem(workspaceKey('authRequired'));
      return { authEnabled: cachedAuth === 'true', offlineEnabled: true };
    }

    const allItems = await getAllOfflineItemsByWorkspace(wsId);
    let items = allItems.filter((item) => item.entityType === listMatch.type);

    if (listMatch.parentId) {
      items = items.filter((item) =>
        item.parentId === listMatch.parentId
        || item.data?.project?.id === listMatch.parentId
      );
    }

    if (items.length > 0) {
      return items.map((item) => item.data);
    }
    // Fall through to URL cache below — covers items not pre-bundled.
  }

  // Single-item endpoints
  const matched = matchUrl(url);
  if (matched) {
    const item = await getOfflineItem(wsId, matched.type, matched.id);
    if (item) {
      return matched.subfield
        ? { [matched.subfield]: item.data[matched.subfield] }
        : item.data;
    }
    // Fall through to URL cache below.
  }

  // URL-keyed cache: covers any GET we've previously seen successfully,
  // even if it doesn't fit the structured patterns above.
  return getUrlCache(wsId, 'get', url);
}

function offlineResponse(data: unknown, config: InternalAxiosRequestConfig, statusText: string) {
  return { data, status: 200, statusText, headers: {}, config };
}

async function queueOfflineMutation(
  config: OfflineRequestConfig,
  matched: { type: string; id: number },
) {
  const { useOfflineStore } = await import('../../store/offlineStore');
  if (config.workspaceId && config.workspaceId !== getActiveWorkspaceId()) {
    throw new Error('The workspace changed before the offline request could be saved');
  }
  const offlineStore = useOfflineStore();
  const method = config.method!.toUpperCase() as 'PATCH' | 'POST' | 'DELETE';
  const payload = typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data || {};
  await offlineStore.addPendingChange(matched.type, matched.id, method, payload);
  return offlineResponse({ ...payload, id: matched.id }, config, 'OK (queued offline)');
}

// ── Interceptors ──

const OFFLINE_ABORT = '__offline_abort__';
type OfflineRequestConfig = InternalAxiosRequestConfig & {
  [OFFLINE_ABORT]?: unknown;
  workspaceId?: string;
};

function offlineAbortFallback(config: OfflineRequestConfig, url: string, error: AxiosError) {
  if (config.method === 'get') return offlineResponse(config[OFFLINE_ABORT], config, 'OK (offline)');
  const matched = matchUrl(url);
  if (matched) return queueOfflineMutation(config, matched);
  throw error;
}

function offlineMutationFallback(config: OfflineRequestConfig, url: string, error: AxiosError) {
  if (!config.method || !['patch', 'put', 'post', 'delete'].includes(config.method)) throw error;
  const matched = matchUrl(url);
  if (matched) return queueOfflineMutation(config, matched);
  return offlineResponse({}, config, 'Service Unavailable (offline)');
}

// A provider request can enqueue a job or return a preview. Neither can be
// reconstructed from cached entities, and a retry must reach the server.
function requiresServer(config: OfflineRequestConfig): boolean {
  return config.responseType === 'blob' || config.responseType === 'arraybuffer' ||
    /^\/data-sources(?:[/?]|$)/.test(config.url ?? '');
}

async function recoverOfflineResponse(error: AxiosError) {
  const config: OfflineRequestConfig | undefined = error.config;
  if (!config) throw error;

  const activeWorkspace = getActiveWorkspaceId();
  if (config.workspaceId && config.workspaceId !== activeWorkspace) throw error;
  const url = config.url ?? '';

  if (OFFLINE_ABORT in config) return offlineAbortFallback(config, url, error);

  if (error.response || error.code === 'ERR_CANCELED') throw error;
  setServerReachable(false);

  if (requiresServer(config)) throw error;
  if (config.method === 'get') {
    const cached = await resolveFromCache(url);
    return offlineResponse(cached !== undefined ? cached : [], config, 'OK (offline fallback)');
  }

  return offlineMutationFallback(config, url, error);
}

export function registerOfflineInterceptors(apiClient: AxiosInstance) {

  // Request interceptor: if server is unreachable, resolve from cache immediately
  apiClient.interceptors.request.use(
    async (config: OfflineRequestConfig) => {
      config.workspaceId = getActiveWorkspaceId();
      if (serverReachable || requiresServer(config)) return config;

      if (config.method !== 'get') {
        // Mark for offline queueing in response interceptor
        config[OFFLINE_ABORT] = true;
        const controller = new AbortController();
        controller.abort();
        config.signal = controller.signal;
        return config;
      }

      // Resolve GET from cache — never hit the network
      const url = config.url || '';
      const cached = await resolveFromCache(url);

      if (cached !== undefined) {
        config[OFFLINE_ABORT] = cached;
      } else {
        // No cache — return empty array for lists, empty object for unknown
        config[OFFLINE_ABORT] = [];
      }

      // Abort the real request
      const controller = new AbortController();
      controller.abort();
      config.signal = controller.signal;
      return config;
    },
  );

  type OfflineWorkspace = ReturnType<typeof getActiveWorkspaceId> | NonNullable<OfflineRequestConfig['workspaceId']>;

  const isBinaryResponse = (
    response: { config: OfflineRequestConfig },
  ): boolean =>
    response.config.responseType === 'blob' || response.config.responseType === 'arraybuffer';

  const cacheGetResponse = (
    response: { data: unknown; status: number; config: OfflineRequestConfig },
    originatingWorkspace: OfflineWorkspace,
  ): void => {
    if (response.config.method === 'get' && response.status >= 200 && response.status < 300) {
      const url = response.config.url || '';
      const skipCache = response.config.headers?.['x-offline-skip-cache'] === '1';
      const isBinary = isBinaryResponse(response);
      if (url && !isBinary && !skipCache && !url.startsWith('/auth/refresh')) {
        try {
          setUrlCache(originatingWorkspace, 'get', url, response.data);
        } catch { /* ignore caching failures */ }
      }
    }
  };

  // Response interceptor
  apiClient.interceptors.response.use(
    (response) => {
      const config: OfflineRequestConfig = response.config;
      const activeWorkspace = getActiveWorkspaceId();
      const originatingWorkspace = config.workspaceId ?? activeWorkspace;
      if (originatingWorkspace === activeWorkspace) {
        setServerReachable(true);
        if (config.baseURL) localStorage.setItem('_lastApiBaseUrl', config.baseURL);
      }
      cacheGetResponse(response, originatingWorkspace);
      return response;
    },
    recoverOfflineResponse,
  );
}
