<template>
  <div class="relative" ref="popoverRef">
    <button
      @click="showPopover = !showPopover"
      :title="collapsed ? statusText : undefined"
      class="icon-control relative"
      :aria-label="statusText"
      :class="{ 'justify-center': collapsed }"
    >
      <AppIcon name="cloud" /><span
        v-if="
          !offlineStore.isOnline ||
          offlineStore.pendingChangeCount ||
          offlineStore.isSyncing ||
          offlineStore.syncError
        "
        class="absolute bottom-1 right-0 flex h-2.5 w-2.5"
      >
        <span
          v-if="offlineStore.isSyncing"
          class="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75"
        ></span>
        <span class="relative inline-flex rounded-full h-2.5 w-2.5" :class="statusColor"></span>
      </span>
      <span v-if="!collapsed" class="sidebar-copy text-xs font-medium">
        {{ statusText }}
      </span>
    </button>

    <div
      v-if="showPopover"
      class="absolute right-0 top-full mt-2 w-80 max-h-[70vh] overflow-auto bg-surface border border-border rounded-lg shadow-lg z-50 p-3"
    >
      <div class="text-xs text-text-secondary mb-2">
        <div class="flex justify-between mb-1">
          <span>Status</span>
          <span class="font-medium" :class="offlineStore.isOnline ? 'text-green-600' : 'text-red-500'">
            {{ offlineStore.isOnline ? 'Online' : 'Offline' }}
          </span>
        </div>
        <div class="flex justify-between">
          <span>Pending changes</span>
          <span class="font-medium">{{ offlineStore.pendingChangeCount }}</span>
        </div>
      </div>
      <p v-if="offlineStore.syncError" role="alert">Sync failed. Check your connection.</p>
      <p v-if="failure && !selected" role="alert" class="text-red-600 text-xs">{{ failure }}</p>
      <details v-for="(issue, index) in offlineStore.issues" :key="index" class="py-2">
        <summary>{{ issue.type }} #{{ issue.id }} · {{ issue.remote ? 'Conflict' : 'Not saved' }}</summary>
        <button v-if="issue.remote" class="btn-primary" @click="openComparison(issue)">Compare versions</button>
        <button v-else class="btn-secondary" :disabled="offlineStore.isSyncing || !offlineStore.isOnline" @click="run(issue,'retry')">Retry this change</button>
        <div class="flex items-center justify-between">
          <p>Local changes</p>
          <button class="btn-secondary" @click="copyLocal(issue.local)">Copy local changes</button>
        </div>
        <pre class="whitespace-pre-wrap break-all text-xs">{{ issue.local }}</pre>
        <template v-if="issue.remote"
          ><p>Server version</p>
          <pre class="whitespace-pre-wrap break-all text-xs">{{ issue.remote }}</pre>
        </template>
      </details>
      <button
        v-if="offlineStore.isOnline && (offlineStore.pendingChangeCount > 0 || offlineStore.syncError)"
        @click="syncNow"
        :disabled="offlineStore.isSyncing"
        class="w-full py-1.5 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent/90 transition-colors cursor-pointer disabled:opacity-50"
      >
        {{ offlineStore.isSyncing ? 'Syncing...' : 'Sync Now' }}
      </button>
    </div>
  </div>
  <Modal :model-value="!!selected" title="Compare versions" wide @update:model-value="closeComparison">
    <template v-if="selected">
      <h3 class="font-semibold">{{ selected.remote?.title || selected.remote?.name || selected.type }} · #{{selected.id}}</h3>
      <div class="grid grid-cols-2 gap-3 mt-4 text-sm">
        <section v-for="side in sides" :key="side.label" class="rounded-lg border border-border p-3 min-w-0">
          <strong>{{side.label}}</strong>
          <p class="text-xs text-text-muted">{{ side.time }}</p>
          <div v-for="line in side.lines" :key="line.field" class="pt-3">
            <small>{{line.field}}</small>
            <p class="whitespace-pre-wrap break-words">{{line.start}}<mark class="bg-yellow-200 text-slate-950">{{line.changed}}</mark>{{line.end}}</p>
          </div>
        </section>
      </div>
      <p v-if="failure" role="alert" class="mt-3 text-red-600">{{failure}}</p>
      <p v-if="confirming" role="alert" class="mt-3">{{ confirming==='local'?'Replace the server note with these local changes?':'Discard this local change and use the server note?' }}</p>
      <p v-else-if="canResolve" class="text-sm mt-4">Keep both saves your changes as a separate note and preserves the server version.</p>
      <p v-else class="text-sm mt-4">Copy local edits before resolving this item in the original editor.</p>
    </template>
    <template #footer>
      <div v-if="selected" class="flex gap-2 flex-wrap">
        <button class="btn-secondary" :disabled="offlineStore.isSyncing" @click="closeComparison">Decide later</button>
        <button v-if="confirming" class="btn-primary" :disabled="!ready" @click="run(selected,confirming)">Confirm replacement</button>
        <template v-else-if="canResolve">
          <button class="btn-secondary" :disabled="!ready" @click="confirming='server'">Use server</button>
          <button class="btn-secondary" :disabled="!ready" @click="confirming='local'">Use local</button>
          <button class="btn-primary" :disabled="!ready" @click="run(selected,'both')">Keep both</button>
        </template>
        <button v-else class="btn-secondary" @click="copyLocal(selected.local)">Copy local changes</button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { useNotification } from '../composables/useNotification';
import AppIcon from './ui/AppIcon.vue';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import Modal from './ui/Modal/Modal.vue';
import type { SyncIssue } from '../store/offlineStore';
import { useOfflineStore } from '../store/offlineStore';

defineProps<{ collapsed: boolean }>();

const offlineStore = useOfflineStore();
const showPopover = ref(false);
const selected = ref<SyncIssue>();
const confirming = ref<'server'|'local'>();
const failure=ref('');
const ready=computed(()=>offlineStore.isOnline&&!offlineStore.isSyncing);
const canResolve=computed(()=>selected.value?.type==='note' && selected.value.method==='PATCH' && !!selected.value.remote?.updatedAt);
function openComparison(issue:SyncIssue){
  selected.value=issue;
  failure.value='';
  confirming.value=undefined;
}
function closeComparison(){
  if(offlineStore.isSyncing)return;
  selected.value=undefined;
  confirming.value=undefined;
  failure.value='';
}
const sides=computed(()=>{
  const item=selected.value;
  if(!item?.remote || !item.local || typeof item.local!=='object')return [];
  const local=item.local as Record<string,unknown>, remote=item.remote;
  const text=(x:unknown)=>typeof x==='string'?x:JSON.stringify(x)??'';
  return ['This device','Server'].map((label,i)=>({
    label,time:new Date(String(i?remote.updatedAt:item.timestamp)).toLocaleString(),
    lines:Object.keys(local).map(field=>{
      const a=text(local[field]), b=text(remote[field]), value=i?b:a;
      let start=0,end=0;
      const len=Math.min(a.length,b.length);
      while(start<len && a[start]===b[start])start++;
      while(end<len-start && a[a.length-end-1]===b[b.length-end-1])end++;
      return {field,start:value.slice(0,start),changed:value.slice(start,value.length-end),end:value.slice(value.length-end)};
    })
  }));
});
async function run(issue:SyncIssue,action:'retry'|'local'|'server'|'both'){
  failure.value='';
  try {
    await offlineStore.handleIssue(issue,action);
    closeComparison();
    if(action!=='retry')notification.success(action==='both'?'Local copy saved':'Conflict resolved');
  }catch{
    confirming.value=undefined;
    if(selected.value)selected.value=offlineStore.issues.find(i=>i.type===issue.type && i.id===issue.id && i.timestamp===issue.timestamp);
    failure.value='Review the latest versions and connection before retrying.';
  }
}
const notification = useNotification();
async function copyLocal(payload: unknown) {
  try {
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    notification.success('Local changes copied');
  } catch {
    notification.error('Could not copy local changes');
  }
}
const popoverRef = ref<HTMLElement | null>(null);

const statusColor = computed(() => {
  if (!offlineStore.isOnline || offlineStore.syncError) return 'bg-red-500';
  if (offlineStore.isSyncing || offlineStore.pendingChangeCount > 0) return 'bg-yellow-500';
  return 'bg-green-500';
});

const statusText = computed(() => {
  if (!offlineStore.isOnline) {
    const pending = offlineStore.pendingChangeCount;
    return pending ? `Offline (${pending})` : 'Offline';
  }
  if (offlineStore.isSyncing) return 'Syncing...';
  if (offlineStore.pendingChangeCount > 0) return `${offlineStore.pendingChangeCount} pending`;
  return offlineStore.syncError ? 'Sync failed' : 'Online';
});

async function syncNow() {
  await offlineStore.syncOnReconnect();
}

function handleClickOutside(e: MouseEvent) {
  if (!selected.value && popoverRef.value && !popoverRef.value.contains(e.target as Node)) {
    showPopover.value = false;
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside));
onUnmounted(() => document.removeEventListener('click', handleClickOutside));
</script>
