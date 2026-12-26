<template>
  <div
    v-if="session && enabled.length"
    class="rounded-lg flex flex-wrap items-center gap-4 bg-accent-subtle border border-border p-5 mb-4 min-h-28"
  >
    <div class="flex items-center -space-x-2 pl-1" aria-hidden="true">
      <div
        v-for="tab in enabled.slice(0, 3)"
        :key="tab.path"
        class="bg-surface-elevated rounded-md border border-border flex items-center justify-center shadow-sm w-12 h-16"
      >
        <FileIcon :icon="icon(tab.path)" :name="names[tab.path] || ''" />
      </div>
    </div>
    <div class="grow min-w-0 flex-1">
      <div class="text-sm text-text-secondary">Continue working</div>
      <div v-if="summary" class="truncate text-base font-semibold" :title="summary">{{ summary }}</div>
      <strong v-else>{{ enabled.length }} open {{ enabled.length === 1 ? 'tab' : 'tabs' }}</strong>
    </div>
    <button v-if="session.paths.length > 1" class="text-xs text-accent-dark" @click="review">
      Review tabs
    </button>
    <Modal v-model="reviewing" title="Resume session">
      <p class="mb-3 text-xs text-text-muted">
        Choose the tabs to reopen. Unavailable files will be skipped.
      </p>
      <div class="max-h-80 overflow-y-auto divide-y divide-border">
        <div v-for="tab in session.paths" :key="tab.path" class="flex items-center gap-2 py-3 text-sm">
          <label class="flex items-center gap-2 flex-1 min-w-0">
            <input
              v-model="chosen"
              type="checkbox"
              :value="tab.path"
              :disabled="checks[tab.path] !== 'Ready'"
            />
            <FileIcon :icon="icon(tab.path)" :name="names[tab.path] || ''" />
            <span class="truncate" :title="names[tab.path]">{{ names[tab.path] || tab.path }}</span>
          </label>
          <small class="text-text-muted">Pane {{ tab.group + 1 }} · {{ checks[tab.path] }}</small>
          <button v-if="checks[tab.path] === 'Unavailable'" class="text-accent" @click="check(tab.path)">
            Retry
          </button>
        </div>
      </div>
      <template #footer>
        <button class="btn-secondary" @click="reviewing = false">Cancel</button>
        <button class="btn-primary" :disabled="!chosen.length" @click="openSelected">
          Open {{ chosen.length }} tabs
        </button>
      </template>
    </Modal>
    <Button size="small" @click="resume">Resume session <AppIcon name="arrow" /></Button>
  </div>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router';
import { computed, ref } from 'vue';
import Modal from '../ui/Modal/Modal.vue';
import api from '../../services/api';
import { canOpenPath, sessionKey, readSession } from '../../composables/useWorkbench';
import { useFeatureStore } from '../../store/featureStore';
import AppIcon from '../ui/AppIcon.vue';
import FileIcon from '../ui/FileIcon.vue';
import type { IconName } from '../ui/AppIcon.vue';
import Button from '../ui/Button.vue';
const props = defineProps<{ projectId?: number }>();
const router = useRouter();
const features = useFeatureStore();
const session = readSession(sessionKey(props.projectId));
const enabled = computed(() => session?.paths.filter((t) => canOpenPath(t.path, features.isEnabled)) ?? []);
const names: Record<string, string> = {};
try {
  Object.assign(names, JSON.parse(sessionStorage.getItem(sessionKey(props.projectId) + '-labels') || '{}'));
} catch {
  /* Counts remain available. */
}
const summary = computed(() =>
  enabled.value
    .map((t) => names[t.path])
    .filter(Boolean)
    .join(' · '),
);
function icon(path: string): IconName {
  const kind = path.split('/')[1];
  if (kind === 'datasets') return 'dataset';
  if (kind === 'document' || kind === 'resource' || kind === 'canvas' || kind === 'timeline') return kind;
  return 'split';
}
const reviewing = ref(false);
const chosen = ref<string[]>([]);
const checks = ref<Record<string, string>>({});
const collection: Record<string, string> = {
  document: 'docs',
  resource: 'resources',
  datasets: 'datasets',
  canvas: 'canvases',
  timeline: 'timelines',
};
function review() {
  reviewing.value = true;
  chosen.value = [];
  checks.value = {};
  for (const tab of session?.paths || []) void check(tab.path);
}
async function check(path: string) {
  const state = checks.value;
  if (!canOpenPath(path, features.isEnabled)) {
    state[path] = 'Disabled';
    return;
  }
  state[path] = 'Checking…';
  const [, kind, id] = path.split('/');
  try {
    const { data } = await api.get('/' + collection[kind] + '/' + id);
    if (checks.value !== state) return;
    if (Number(data?.id) !== Number(id)) throw new Error('Missing file');
    state[path] = 'Ready';
    chosen.value.push(path);
  } catch {
    state[path] = 'Unavailable';
  }
}
function openSelected() {
  if (!session || !chosen.value.length) return;
  const path = chosen.value.includes(session.active) ? session.active : chosen.value[0];
  const include = session.paths
    .filter((t) => chosen.value.includes(t.path))
    .map((t) => t.path)
    .join(',');
  void router.push({ path, query: { resume: String(props.projectId || 'home'), include } });
}
function resume() {
  if (!session || !enabled.value.length) return;
  const path = !canOpenPath(session.active, features.isEnabled) ? enabled.value[0].path : session.active;
  router.push({ path, query: { resume: String(props.projectId || 'home') } });
}
</script>
