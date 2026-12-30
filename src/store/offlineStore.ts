import { forEachSequential } from '../utils/forEachSequential';
import type { OfflineEntity, OfflinePendingChange } from '../types/offline';
import { defineStore } from 'pinia';
import { ref } from 'vue';
import apiClient from '../services/api';
import { getActiveWorkspaceId } from '../services/workspaceScope';
import { setServerReachable } from '../services/offline/offlineInterceptor';
import {
  putOfflineItem,
  putOfflineFile,
  deleteOfflineItem,
  deleteOfflineFile,
  getAllOfflineItemsByWorkspace,
  getAllPendingChanges,
  addPendingChange as dbAddPendingChange,
  acknowledgeChanges,
  countPendingChanges,
  getOfflineItem,
  getManifest,
  updateManifest,
} from '../services/offline/offlineDb';

export interface SyncIssue {
  type: string;
  id: number;
  local: unknown;
  remote?: OfflineEntity;
  timestamp: string;
  method: string;
}
function issueFor(change: OfflinePendingChange): SyncIssue {
  return {type:change.entityType,id:change.entityId,local:change.payload,remote:change.syncIssue?.remote,
      timestamp:change.timestamp,method:change.method};
}
function matches(change:OfflinePendingChange,issue:SyncIssue){
  return change.entityType===issue.type && change.entityId===issue.id && change.timestamp===issue.timestamp &&
    change.method===issue.method && JSON.stringify(change.payload)===JSON.stringify(issue.local);
}
interface OfflineBundle {
  project?: OfflineEntity;
  resources?: OfflineEntity[];
  docs?: OfflineEntity[];
  threads?: OfflineEntity[];
  comments?: OfflineEntity[];
  marks?: OfflineEntity[];
  readingPoints?: OfflineEntity[];
  notes?: OfflineEntity[];
  files?: { resourceId: number; base64: string; mimeType: string }[];
  excludedFiles?: { name: string }[];
}

const bundleEntityTypes = {
  resources: 'resource',
  docs: 'doc',
  threads: 'thread',
  comments: 'comment',
  marks: 'mark',
  readingPoints: 'reading-point',
  notes: 'note',
} as const;

const manifestTypes = new Set(['resource', 'doc', 'thread', 'note']);

function bundleItems(bundle: OfflineBundle) {
  const fields = Object.keys(bundleEntityTypes) as (keyof typeof bundleEntityTypes)[];
  return fields.flatMap(field => (bundle[field] ?? []).map(item => ({
    type: bundleEntityTypes[field],
    item,
  })));
}

async function checkOfflineEnabled() {
  // Offline support is always enabled. Retain the store's existing method.
}

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'text/html': '.html',
  'text/plain': '.txt',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'audio/mpeg': '.mp3',
  'video/mp4': '.mp4',
};

function extFromMime(mime: string): string {
  return MIME_TO_EXT[mime] || '.bin';
}

export const useOfflineStore = defineStore('offline', () => {
  // Offline is always-on locally: mutations are always queued and synced
  // when the backend comes back, regardless of any server-side flag.
  const offlineEnabled = ref(true);
  const backendReachable = ref(true);
  const isOnline = ref(true);
  const isSyncing = ref(false);
  const pendingChangeCount = ref(0);
  const issues = ref<SyncIssue[]>([]);
  const syncError = ref(false);
  const offlineItemKeys = ref<Set<string>>(new Set());
  const lastSyncTimestamp = ref<string | null>(null);
  const initialized = ref(false);
  let syncInterval: ReturnType<typeof setInterval> | null = null;
  let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
  let recoveryAttempt = 0;
  let offlineStateRequest = 0;
  let loadedWorkspaceId: string | null = null;

  function setBackendReachable(value: boolean) {
    setServerReachable(value);
    const wasReachable = backendReachable.value;
    backendReachable.value = value;
    isOnline.value = value;

    if (value && !wasReachable) {
      stopRecoveryPoll();
      if (pendingChangeCount.value > 0 || offlineItemKeys.value.size > 0) {
        void syncOnReconnect();
      }
    } else if (!value && wasReachable) {
      startRecoveryPoll();
    }
  }

  async function probeBackend(): Promise<boolean> {
    const baseUrl = apiClient.defaults.baseURL || '';
    try {
      const res = await fetch(`${baseUrl}/auth/status`, {
        method: 'GET',
        signal: AbortSignal.timeout(2000),
      });
      const ok = res.ok;
      setBackendReachable(ok);
      return ok;
    } catch {
      setBackendReachable(false);
      return false;
    }
  }

  function nextRecoveryDelay(): number {
    const schedule = [10_000, 15_000, 20_000, 30_000];
    return schedule[Math.min(recoveryAttempt, schedule.length - 1)];
  }

  function startRecoveryPoll() {
    if (recoveryTimer) return;
    recoveryAttempt = 0;
    const tick = async () => {
      recoveryTimer = null;
      if (backendReachable.value) return;
      await probeBackend();
      if (!backendReachable.value) {
        recoveryAttempt++;
        recoveryTimer = setTimeout(tick, nextRecoveryDelay());
      }
    };
    recoveryTimer = setTimeout(tick, nextRecoveryDelay());
  }

  function stopRecoveryPoll() {
    if (recoveryTimer) {
      clearTimeout(recoveryTimer);
      recoveryTimer = null;
    }
    recoveryAttempt = 0;
  }

  function clearOfflineState() {
    offlineStateRequest++;
    loadedWorkspaceId = null;
    offlineItemKeys.value = new Set();
    lastSyncTimestamp.value = null;
    pendingChangeCount.value = 0;
    syncError.value=false;
    issues.value=[];
  }

  async function loadOfflineState() {
    const wsId = getActiveWorkspaceId();
    if (loadedWorkspaceId !== wsId) clearOfflineState();
    const request = ++offlineStateRequest;
    const [manifest, count] = await Promise.all([getManifest(wsId), countPendingChanges(wsId)]);
    const pending=count?await getAllPendingChanges(wsId):[];
    if (request !== offlineStateRequest || wsId !== getActiveWorkspaceId()) return;
    issues.value=pending.filter(c=>c.syncIssue).map(issueFor);
    offlineItemKeys.value = new Set(manifest.keys);
    lastSyncTimestamp.value = manifest.lastSync;
    pendingChangeCount.value = count;
    loadedWorkspaceId = wsId;
    initialized.value = true;
  }

  function isItemOffline(type: string, id: number): boolean {
    return offlineItemKeys.value.has(`${type}:${id}`);
  }

  async function pendingKeys(wsId: string){
    return new Set((await getAllPendingChanges(wsId)).map(c=>c.entityType+':'+c.entityId));
  }

  function countBundleItems(items?: unknown[]): number {
    return (items || []).length;
  }

  function savedCountsFor(bundle: OfflineBundle) {
    return {
      projects: bundle.project ? 1 : 0,
      resources: countBundleItems(bundle.resources),
      docs: countBundleItems(bundle.docs),
      threads: countBundleItems(bundle.threads),
      comments: countBundleItems(bundle.comments),
      marks: countBundleItems(bundle.marks),
      readingPoints: countBundleItems(bundle.readingPoints),
      notes: countBundleItems(bundle.notes),
      files: countBundleItems(bundle.files),
    };
  }

  async function makeAvailableOffline(type: 'resource' | 'thread' | 'project', id: number) {
    const wsId = getActiveWorkspaceId();
    const keys = offlineItemKeys.value;
    const { data: bundle } = await apiClient.get<OfflineBundle>(`/offline/bundle/${type}/${id}`);
    const now = new Date().toISOString();

    const pending = await pendingKeys(wsId);
    // Refresh only entries without local work in progress.
    if (bundle.project && !pending.has('project:'+bundle.project.id)) {
      await putOfflineItem(wsId, 'project', bundle.project.id, bundle.project, now, type, id);
      keys.add(`project:${bundle.project.id}`);
    }

    await forEachSequential(bundleItems(bundle), async ({ type: entityType, item }) => {
      if (pending.has(entityType+':'+item.id)) return;
      await putOfflineItem(wsId, entityType, item.id, item, now, type, id);
      if (manifestTypes.has(entityType)) keys.add(`${entityType}:${item.id}`);
    });

    // Store files — pass base64 directly to filesystem
    await Promise.all(
      (bundle.files || []).map(f => {
        const ext = extFromMime(f.mimeType || 'application/octet-stream');
        return putOfflineFile(wsId, f.resourceId, f.base64, f.mimeType, ext);
      }),
    );

    // Mark the parent item itself
    keys.add(`${type}:${id}`);

    // Persist manifest to disk
    if (keys === offlineItemKeys.value) lastSyncTimestamp.value = now;
    await updateManifest(wsId, [...keys], now);

    return { excludedFiles: bundle.excludedFiles || [], savedCounts: savedCountsFor(bundle) };
  }

  async function removeOffline(type: string, id: number) {
    const wsId = getActiveWorkspaceId();
    const keys = offlineItemKeys.value;
    const lastSync = lastSyncTimestamp.value;

    // Find and remove all child items that were saved with this parent
    const allItems = await getAllOfflineItemsByWorkspace(wsId);
    const children = allItems.filter(item => item.parentType === type && item.parentId === id);
    const pending=await pendingKeys(wsId);
    if(pending.has(type+':'+id) || children.some(child=>pending.has(child.entityType+':'+child.entityId))){
      throw new Error('Sync pending edits before removing this offline copy.');
    }
    await forEachSequential(children, async (item) => {
      await deleteOfflineItem(wsId, item.entityType, item.entityId);
      keys.delete(`${item.entityType}:${item.entityId}`);
      if (item.entityType === 'resource') await deleteOfflineFile(wsId, item.entityId);
    });

    // Remove the parent key itself
    keys.delete(`${type}:${id}`);
    await deleteOfflineItem(wsId, type, id);

    // Persist manifest
    await updateManifest(wsId, [...keys], lastSync);
  }

  async function addPendingChange(
    entityType: string, entityId: number,
    method: 'PATCH' | 'POST' | 'DELETE', payload: Record<string, unknown>,
  ) {
    const wsId = getActiveWorkspaceId();
    await dbAddPendingChange(wsId, entityType, entityId, method, payload);
    if (wsId === getActiveWorkspaceId()) pendingChangeCount.value++;

    // Also update local cache optimistically
    if (method === 'PATCH') {
      const existing = await getOfflineItem(wsId, entityType, entityId);
      if (existing) {
        existing.data = { ...existing.data, ...payload };
        await putOfflineItem(wsId, entityType, entityId, existing.data, existing.syncedAt, existing.parentType, existing.parentId);
      }
    }
  }

  async function pushPendingChanges(wsId:string,only?:SyncIssue):Promise<void> {
    const queue=await getAllPendingChanges(wsId);
    // A postponed conflict must not be submitted with another retry.
    const pending=only ? queue.filter(c=>matches(c,only)).slice(0,1) : queue.filter(c=>!c.syncIssue?.remote);
    if(only && (!pending.length || pending[0].syncIssue?.remote))throw new Error('Pending change has changed');
    if (!pending.length || wsId !== getActiveWorkspaceId()) return;

    const changes = pending.map(change => ({
      entityType: change.entityType,
      entityId: change.entityId,
      method: change.method,
      payload: change.payload,
      updatedAt: change.timestamp,
    }));
    const { data } = await apiClient.post<{
      results?: { status: string; entityType: string; entityId: number; serverData?: OfflineEntity }[];
    }>('/offline/sync', { changes });
    // The backend returns results in request order. POST can assign a new id.
    const rejected = queue.filter(c=>c.syncIssue && !pending.includes(c)).map(issueFor);
    const snapshots:typeof pending=[];
    const accepted=pending.filter((change,i)=>{
      const result=data.results?.[i];
      if(result?.status==='applied' && result.entityType===change.entityType &&
        (change.method==='POST' || result.entityId===change.entityId))return true;
      const remote=result?.entityType===change.entityType && result.entityId===change.entityId
        ? result.serverData??change.syncIssue?.remote:change.syncIssue?.remote;
      snapshots.push({...change,syncIssue:{remote}});
      rejected.push({...issueFor(change),remote});
      return false;
    });
    const remaining = await acknowledgeChanges(wsId,accepted,snapshots);
    if(wsId===getActiveWorkspaceId()){
      issues.value=rejected;
      pendingChangeCount.value=remaining;
    }
  }

  async function handleIssue(issue: SyncIssue, action: 'retry'|'local'|'server'|'both') {
    const wsId = getActiveWorkspaceId();
    if (!isOnline.value || isSyncing.value || loadedWorkspaceId !== wsId) throw new Error('Sync unavailable');
    isSyncing.value=true;
    try {
      if (action==='retry') {
        await pushPendingChanges(wsId,issue);
        return;
      }
      const queue=await getAllPendingChanges(wsId);
      const pending=queue.find(c=>matches(c,issue));
      const version=pending?.syncIssue?.remote?.updatedAt;
      if (!pending || pending.method!=='PATCH' || pending.entityType!=='note' || !version ||
          version!==issue.remote?.updatedAt || wsId!==getActiveWorkspaceId()) throw new Error('Review the latest changes');
      const {data}=await apiClient.post<{status:string;serverData:OfflineEntity;copy?:OfflineEntity}>(
        '/offline/notes/'+pending.entityId+'/resolve',
        {expectedUpdatedAt:version,choice:action,changes:pending.payload});
      if(data.serverData?.id!==pending.entityId)throw new Error('Invalid response');
      if(data.status==='conflict'){
        await acknowledgeChanges(wsId,[],[{...pending,syncIssue:{remote:data.serverData}}]);
        if(wsId===getActiveWorkspaceId())await loadOfflineState();
        throw new Error('The server version changed. Compare the updated versions before deciding.');
      }
      if(data.status!=='applied'||(action==='both'&&!data.copy?.id))throw new Error('Resolution was not confirmed');
      await acknowledgeChanges(wsId,[pending],[]);
      if(wsId===getActiveWorkspaceId())await loadOfflineState();
      if(!(await pendingKeys(wsId)).has('note:'+pending.entityId)){
        const cached=await getOfflineItem(wsId,'note',pending.entityId);
        if(cached)await putOfflineItem(wsId,'note',pending.entityId,data.serverData,new Date().toISOString(),cached.parentType,cached.parentId);
      }
    } finally {isSyncing.value=false;}
  }

  async function pullServerChanges(wsId: string): Promise<void> {
    const since = lastSyncTimestamp.value;
    if (!since) return;
    const projects = [...offlineItemKeys.value].filter(key => key.startsWith('project:'));
    await forEachSequential(projects, async (key) => {
      if (wsId !== getActiveWorkspaceId()) return;
      const projectId = Number.parseInt(key.split(':')[1], 10);
      const { data } = await apiClient.get<OfflineBundle>('/offline/changes', { params: { since, projectId } });
      const now = new Date().toISOString();
      const unsent = await pendingKeys(wsId);
      await forEachSequential(bundleItems(data).filter(({type,item})=>!unsent.has(type+':'+item.id)),
        ({ type, item }) => putOfflineItem(wsId, type, item.id, item, now));
    });
  }

  async function syncOnReconnect() {
    const wsId = getActiveWorkspaceId();
    if (isSyncing.value || (initialized.value && loadedWorkspaceId !== wsId)) return;
    isSyncing.value = true;
    syncError.value=false;
    const request = offlineStateRequest;

    try {
      await pushPendingChanges(wsId);
      if (request !== offlineStateRequest) return;
      await pullServerChanges(wsId);
      if (request !== offlineStateRequest) return;
      lastSyncTimestamp.value = new Date().toISOString();
      await updateManifest(wsId, [...offlineItemKeys.value], lastSyncTimestamp.value);
    } catch (e) {
      if(wsId===getActiveWorkspaceId())syncError.value=true;
      console.error('Sync failed:', e);
    } finally {
      isSyncing.value = false;
    }
  }

  function startBackgroundSync(intervalMs = 5 * 60 * 1000) {
    if (syncInterval) return;
    syncInterval = setInterval(async () => {
      if (isOnline.value && offlineEnabled.value && offlineItemKeys.value.size > 0) {
        await syncOnReconnect();
      }
    }, intervalMs);
  }

  function stopBackgroundSync() {
    if (syncInterval) {
      clearInterval(syncInterval);
      syncInterval = null;
    }
  }

  return {
    offlineEnabled,
    backendReachable,
    isOnline,
    isSyncing,
    pendingChangeCount,
    syncError,
    issues,
    handleIssue,
    lastSyncTimestamp,
    offlineItemKeys,
    initialized,
    checkOfflineEnabled,
    setBackendReachable,
    probeBackend,
    startRecoveryPoll,
    stopRecoveryPoll,
    loadOfflineState,
    clearOfflineState,
    isItemOffline,
    makeAvailableOffline,
    removeOffline,
    addPendingChange,
    syncOnReconnect,
    startBackgroundSync,
    stopBackgroundSync,
  };
});
