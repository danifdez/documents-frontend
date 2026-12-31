<template>
  <aside class="files" aria-label="Explorer" @keydown.esc="clearActions" @focusout="leaveExplorer">
    <div class="flex items-center gap-1">
      <IconButton icon="location" label="Show location" @click="locationOpen = !locationOpen" />
      <input
        type="search"
        class="input-field min-w-0"
        v-model="query"
        placeholder="Search"
        aria-label="Filter contents"
      />
      <NewContentMenu
        v-if="project && !datasets"
        :project-id="project.id"
        :thread-id="threadId"
        include-import
        @thread="createThread = true"
        @import="upload = true"
      />
      <IconButton icon="sidebar" label="Collapse explorer" @click="emit('collapse')" />
    </div>
    <div v-if="locationOpen" class="p-3 break-words bg-surface-elevated rounded-md my-2">
      <router-link v-if="project" :to="'/project/' + project.id">{{ project.name }}</router-link>
      <router-link v-if="threadId" :to="'/thread/' + threadId" class="block text-accent-dark">{{
        threadName || 'Open thread'
      }}</router-link>
      <p class="break-all">{{ info?.name }}</p>
    </div>
    <div class="flex gap-4 border-b border-border mb-2">
      <button class="py-3" :class="{ selected: !children }" @click="children = false">
        {{ datasets ? 'Datasets' : 'Contents' }} {{ files.length }}
      </button>
      <button v-if="!datasets" class="py-3" :class="{ selected: children }" @click="children = true">
        {{ threadId ? 'Subthreads' : 'Threads' }} {{ threads.length }}
      </button>
    </div>
    <button v-if="error" class="text-red-600" @click="load">Unable to load some items. Retry</button>
    <div v-if="loading" role="status">Loading…</div>
    <div
      v-if="dragging && canMove && selectedFiles.length"
      class="max-h-60 overflow-y-auto border border-border rounded bg-surface-elevated py-1 text-xs"
    >
      <p class="px-2 py-1 text-text-muted">Move {{ selectedFiles.length }} selected to</p>
      <div
        v-for="destination in destinations"
        :key="destination.id"
        class="py-2 px-3 truncate"
        :class="{ 'bg-accent-subtle text-accent': over === destination.id }"
        @dragover.prevent="over = destination.id"
        @drop="dropOn($event, destination.id)"
      >
        {{ destination.name }}
      </div>
    </div>
    <div v-if="!loading" ref="listing" class="min-h-0 overflow-auto" @scroll.passive="more">
      <div
        v-for="(file, index) in shownFiles"
        :key="file.path"
        class="file"
        :draggable="canMove"
        @dragstart="drag($event, file)"
        @dragend="clearActions"
        @keydown="shortcut($event, file, index)"
        @contextmenu.prevent="menu = file.path"
        :class="{ 'open-file': file.path === path }"
      >
        <input
          v-if="!children && threadId && !datasets"
          type="checkbox"
          v-model="selected"
          :value="file.path"
          :aria-label="'Select ' + file.name"
          :disabled="moving"
        />
        <a
          :href="router.resolve(file.path).href"
          @click.exact.prevent="emit('open', file.path)"
          :aria-current="file.path === path ? 'page' : undefined"
          class="flex gap-2 min-w-0 grow items-center py-1.5"
        >
          <FileIcon
            :icon="file.icon"
            :active="file.path === path"
            :name="file.name"
            :mime="file.mime"
          /><span class="min-w-0 flex-1">
            <ContentName :name="file.name" />
            <small v-if="file.projectName" class="block truncate text-xs text-text-muted" :title="file.projectName">{{ file.projectName }}</small>
            <small v-else-if="details.has(file)" class="block text-xs">{{ details.get(file) }}</small>
          </span>
        </a>
        <div
          v-if="menu === file.path"
          class="absolute z-30 left-2 text-text-primary bg-surface-elevated shadow-lg rounded-md border border-border p-1 grid text-xs"
          :class="index === shownFiles.length - 1 && index > 1 ? 'bottom-7' : 'top-7'"
          @mouseleave="menu = ''"
        >
          <button
            class="px-3 py-2 hover:bg-surface-hover"
            @click="
              menu = '';
              emit('open', file.path);
            "
          >
            Open
          </button>
          <button
            v-if="contentPath.test(file.path) && file.path !== path"
            class="px-3 py-2 hover:bg-surface-hover"
            @click="
              menu = '';
              emit('beside', file.path);
            "
          >
            Open beside · Alt+Enter
          </button>
          <button
            v-if="canMove"
            class="px-3 py-2 hover:bg-surface-hover"
            @click="chooseMove(file)"
          >
            Move to… · Shift+M
          </button>
        </div>
        <IconButton
          v-if="contentPath.test(file.path) && file.path !== path"
          icon="split"
          :label="'Open beside: ' + file.name"
          @click="emit('beside', file.path)"
        />
      </div>
      <button v-if="limit < filtered.length" class="text-xs text-accent p-2" @click="limit += 100">
        Show more
      </button>
      <div v-if="!filtered.length && children && !query && project" class="flex flex-col items-center gap-2 text-center py-9">
        <AppIcon name="folder" class="text-text-muted size-8" />
        <p>{{ threadId ? 'No subthreads yet' : 'No threads yet' }}</p>
        <button class="text-accent-dark text-sm font-medium" @click="createThread = true">
          + {{ threadId ? 'New sub-thread' : 'New thread' }}
        </button>
      </div>
      <p v-else-if="!filtered.length" class="p-3 text-text-muted">
        {{ query ? 'No matches' : 'Nothing here yet' }}
      </p>
    </div>
    <details
      v-if="!datasets && project && features.isEnabled('datasets')"
      class="mt-auto pt-2 border-t border-border text-xs"
      @toggle="toggleDatasetList"
    >
      <summary class="cursor-pointer font-medium text-text-secondary py-2">Project datasets</summary>
      <div class="overflow-auto max-h-40">
        <p v-if="datasetMessage" class="text-text-muted p-2">{{ datasetMessage }}</p>
        <button
          v-for="item in relatedDatasets"
          :key="item.id"
          class="w-full flex gap-2 items-center hover:bg-surface-hover rounded p-2"
          :aria-label="'Open dataset beside: ' + item.name"
          :title="'Open beside · ' + item.name"
          @click="emit('beside', '/datasets/' + item.id)"
        >
          <FileIcon icon="dataset" :name="item.name" />
          <span class="truncate">{{ item.name }}</span>
        </button>
      </div>
    </details>
    <button v-if="canMove && selectedFiles.length" class="btn-primary mt-2" @click="moveOpen = true">
      Move {{ selectedFiles.length }} selected
    </button>
    <template v-if="project">
      <MoveToThreadModal
        v-model="moveOpen"
        :threads="allThreads"
        :current-thread-id="threadId || null"
        :item-name="selectedFiles.length + ' items'"
        @move="move"
      />
      <ThreadCreateModal
        v-model="createThread"
        :project-id="String(project.id)"
        :parent-id="threadId ? String(threadId) : undefined"
        @thread:created="
          children = true;
          load();
        "
      />
      <ImportDocumentModal
        v-model="upload"
        :destination="threadId ? threadName || 'Current thread' : project.name"
        :project-id="String(project.id)"
        :thread-id="threadId ? String(threadId) : undefined"
        @documents:imported="load"
      />
    </template>
  </aside>
</template>
<script setup lang="ts">
import { duplicateDetails } from '../utils/fileDetails';
import { computed, ref, watch, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { contentPath, type PaneInfo } from '../composables/useWorkbench';
import { useProjectStore } from '../store/projectStore';
import { useFeatureStore } from '../store/featureStore';
import { useNotification } from '../composables/useNotification';
import { useDocumentList } from '../services/documents/useDocumentList';
import { useDocumentProjectList } from '../services/documents/useDocumentProjectList';
import { useResourceList } from '../services/resources/useResourceList';
import { useCanvas } from '../services/canvas/useCanvas';
import { useThread } from '../services/threads/useThread';
import { useThreadList } from '../services/threads/useThreadList';
import { useTimelines } from '../services/timelines/useTimelines';
import { useDatasets } from '../services/datasets/useDatasets';
import AppIcon, { type IconName } from '../components/ui/AppIcon.vue';
import FileIcon from '../components/ui/FileIcon.vue';
import IconButton from '../components/ui/IconButton.vue';
import ContentName from '../components/ui/ContentName.vue';
import NewContentMenu from '../components/projects/NewContentMenu.vue';
import { useMoveContent } from '../composables/useMoveContent';
import ImportDocumentModal from '../components/documents/ImportDocumentModal.vue';
import ThreadCreateModal from '../components/threads/ThreadCreateModal.vue';
import MoveToThreadModal from '../components/ui/MoveToThreadModal.vue';
const props = defineProps<{ info?: PaneInfo; path: string; revision?: number }>();
const emit = defineEmits<{
  open: [path: string];
  beside: [path: string];
  collapse: [];
  moved: [path: string, threadId: number | null];
}>();
interface Entry {
  project?: { name?: string } | null;
  fileSize?: number | string | null;
  updatedAt?: string;
  id: number;
  name: string;
  title?: string;
  mimeType?: string;
  parent?: { id: number } | null;
}
interface FileItem {
  projectName?: string;
  fileSize?: number | string | null;
  updatedAt?: string;
  path: string;
  name: string;
  icon: IconName;
  mime?: string;
  id: number;
}
const store = useProjectStore(),
  features = useFeatureStore(),
  router = useRouter(),
  notice = useNotification();
const project = computed(() =>
  store.currentProject?.id === props.info?.projectId ? store.currentProject : null,
);
const threadId = computed(() => props.info?.threadId);
const datasets = computed(() => props.path.startsWith('/datasets/'));
const query = ref(''),
  locationOpen = ref(false),
  children = ref(false),
  upload = ref(false),
  createThread = ref(false);
const files = ref<FileItem[]>([]),
  threads = ref<FileItem[]>([]),
  allThreads = ref<Entry[]>([]);
const threadName = computed(() => allThreads.value.find((t) => t.id === threadId.value)?.name);
const filtered = computed(() =>
  (children.value ? threads.value : files.value).filter((f) =>
    [f.name, f.projectName].some(value => value?.toLowerCase().includes(query.value.trim().toLowerCase())),
  ),
);
const loading = ref(false),
  error = ref(false),
  selected = ref<string[]>([]),
  moving = ref(false),
  moveOpen = ref(false);
const { loadResourcesByProject, loadResourcesByThread } = useResourceList();
const { loadCanvasesByThread, loadCanvasesByProject } = useCanvas();
const { loadChildThreads } = useThread();
const { loadTimelinesByProject } = useTimelines();
const { getAllDatasets } = useDatasets();
const relatedDatasets = ref<Entry[]>([]);
const datasetMessage = ref('');
const listOpen = ref(false);
function toggleDatasetList(event: Event) {
  listOpen.value = (event.target as HTMLDetailsElement).open;
}
watch([listOpen, () => project.value?.id], async ([open, id], _, onCleanup) => {
  let outdated = false;
  onCleanup(() => {
    outdated = true;
  });
  relatedDatasets.value = [];
  if (!open || !id) return;
  datasetMessage.value = 'Loading…';
  try {
    const sets = await getAllDatasets(id);
    if (outdated) return;
    relatedDatasets.value = sets;
    datasetMessage.value = sets.length ? '' : 'No datasets in this project';
  } catch {
    if (!outdated) datasetMessage.value = 'Could not load datasets. Reopen to retry.';
  }
});
const moveContent = useMoveContent();
let generation = 0;
async function load() {
  const request = ++generation;
  const pid = project.value?.id,
    tid = threadId.value;
  loading.value = true;
  error.value = false;
  const items: FileItem[] = [];
  const sub: FileItem[] = [];
  const list = useThreadList();
  function add(data: Entry[], type: string, icon: IconName, target = items) {
    for (const entry of data)
      target.push({
        id: entry.id,
        path: '/' + type + '/' + entry.id,
        icon,
        mime: entry.mimeType,
        projectName: type === 'datasets' ? entry.project?.name || 'Unassigned' : undefined,
        updatedAt: entry.updatedAt,
        fileSize: entry.fileSize,
        name: entry.title || entry.name || 'Untitled',
      });
  }
  try {
    if (datasets.value) add(await getAllDatasets(), 'datasets', 'dataset');
    else if (pid) {
      const id = String(pid);
      await list.loadThreads(id);
      if (request !== generation) return;
      allThreads.value = list.threads.value;
      add(tid ? await loadChildThreads(tid) : allThreads.value, 'thread', 'folder', sub);
      if (tid) {
        const docs = useDocumentList();
        await docs.loadDocuments(String(tid));
        if (docs.error.value) throw docs.error.value;
        add(docs.documents.value, 'document', 'document');
      } else add(await useDocumentProjectList().loadDocumentsByProject(id), 'document', 'document');
      add(tid ? await loadResourcesByThread(tid) : await loadResourcesByProject(id), 'resource', 'resource');
      if (!tid && features.isEnabled('timelines'))
        add(await loadTimelinesByProject(id), 'timeline', 'timeline');
      if (features.isEnabled('canvas'))
        add(tid ? await loadCanvasesByThread(tid) : await loadCanvasesByProject(id), 'canvas', 'canvas');
    }
  } catch {
    if (request === generation) error.value = true;
  } finally {
    if (request === generation) {
      files.value = items;
      threads.value = sub;
      loading.value = false;
    }
  }
}
watch(
  () => props.revision,
  () => {
    void load();
  },
);
watch([() => props.info?.name, () => props.path], ([name, path]) => {
  const file = files.value.find((f) => f.path === path);
  if (file && name) file.name = name;
});
watch(
  [threadId, () => project.value?.id, datasets],
  () => {
    selected.value = [];
    children.value = false;
    query.value = '';
    allThreads.value = [];
    void load();
  },
  { immediate: true },
);
const listing = ref<HTMLElement>(),
  limit = ref(100),
  menu = ref(''),
  dragging = ref(false);
const canMove = computed(
  () => !!threadId.value && !datasets.value && !children.value && !loading.value && !moving.value,
);
const details = computed(() => duplicateDetails(filtered.value));
const shownFiles = computed(() => filtered.value.slice(0, limit.value));
const selectedFiles = computed(() => {
  const paths = new Set(selected.value);
  return shownFiles.value.filter((file) => paths.has(file.path));
});
watch(children, (showSubthreads) => {
  if (!showSubthreads) return;
  selected.value = [];
  moveOpen.value = false;
  clearActions();
});
function clearActions() {
  menu.value = '';
  dragging.value = false;
}
function leaveExplorer(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) menu.value = '';
}
function more() {
  const el = listing.value;
  if (el && limit.value < filtered.value.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 60)
    limit.value += 100;
}
let beforeFilter: { top: number; count: number; path: string; children: boolean } | undefined;
watch(query, (value, previous) => {
  if (!previous && value && listing.value) {
    beforeFilter = { top: listing.value.scrollTop, count: limit.value, path: props.path, children: children.value };
  }
}, { flush: 'sync' });
watch(
  [filtered, () => props.path],
  async () => {
    menu.value = '';
    if (!query.value && beforeFilter) {
      const previous = beforeFilter;
      beforeFilter = undefined;
      if (previous.path === props.path && previous.children === children.value && !loading.value) {
        limit.value = previous.count;
        await nextTick();
        if (listing.value) listing.value.scrollTop = previous.top;
        return;
      }
    }
    const index = filtered.value.findIndex((f) => f.path === props.path);
    limit.value = Math.max(100, index + 20);
    await nextTick();
    if (index < 0) {
      if (listing.value) listing.value.scrollTop = 0;
      return;
    }
    listing.value?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest' });
  },
  { immediate: true },
);
function chooseMove(file: FileItem) {
  if (!canMove.value) return;
  menu.value = '';
  if (!selected.value.includes(file.path)) selected.value = [file.path];
  moveOpen.value = true;
}
function drag(event: DragEvent, file: FileItem) {
  if (!canMove.value || !event.dataTransfer) {
    event.preventDefault();
    return;
  }
  if (!selected.value.includes(file.path)) selected.value = [file.path];
  event.dataTransfer.setData('application/x-documents-items', file.path);
  event.dataTransfer.effectAllowed = 'move';
  over.value = undefined;
  dragging.value = true;
}
const over = ref<number>();
const destinations = computed(() => [
  { id: 0, name: project.value?.name || 'Project root' },
  ...allThreads.value.filter((t) => t.id !== threadId.value),
]);
function dropOn(event: DragEvent, id: number) {
  const path = event.dataTransfer?.getData('application/x-documents-items');
  if (!dragging.value || !canMove.value || !selectedFiles.value.some((file) => file.path === path)) return;
  event.preventDefault();
  clearActions();
  void move(id || null);
}
async function shortcut(e: KeyboardEvent, file: FileItem, index: number) {
  if (!(e.target instanceof HTMLAnchorElement)) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const target = index + (e.key === 'ArrowUp' ? -1 : 1);
    if (target >= limit.value) limit.value += 100;
    await nextTick();
    listing.value?.querySelectorAll('a')[target]?.focus();
  } else if (e.key === 'Enter' && e.altKey && contentPath.test(file.path) && file.path !== props.path) {
    e.preventDefault();
    emit('beside', file.path);
  } else if (e.shiftKey && e.key.toLowerCase() === 'm') {
    e.preventDefault();
    chooseMove(file);
  } else if (e.shiftKey && e.key === 'F10') {
    e.preventDefault();
    menu.value = file.path;
    await nextTick();
    (e.target as HTMLElement).parentElement?.querySelector('button')?.focus();
  }
}
async function move(to: number | null) {
  if (moving.value) return;
  const items = selectedFiles.value;
  if (!canMove.value || !items.length) {
    moveOpen.value = false;
    return;
  }
  moving.value = true;
  const failed: string[] = [];
  const moved: string[] = [];
  const request = generation;
  for (const item of items) {
    if (request !== generation) break;
    try {
      await moveContent(item.icon, item.id, to);
      moved.push(item.path);
    } catch {
      failed.push(item.path);
    }
  }
  moving.value = false;
  moveOpen.value = false;
  for (const path of moved) emit('moved', path, to);
  if (request !== generation) return;
  selected.value = selected.value.filter((path) => !moved.includes(path));
  if (failed.length) notice.error(failed.length === 1 ? '1 item could not be moved' : failed.length + ' items could not be moved');
  await load();
}
</script>
<style scoped>
.files {
  display: flex;
  flex-direction: column;
  flex: none;
  width: clamp(280px, 20vw, 360px);
  padding: 10px;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
}
.selected {
  box-shadow: inset 0 -2px var(--color-accent);
  color: var(--color-accent-dark);
}
.file {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 35px;
  border-radius: 6px;
  padding: 0 6px;
}
.file > input:not(:checked) { position: absolute; left: 8px; }
.file:has(> input:not(:checked)):is(:hover, :focus-within) a > :first-child { visibility: hidden; }
.file:hover {
  background: var(--color-surface-hover);
}
.file .icon-control,
.file input:not(:checked) {
  opacity: 0;
}
.file:hover .icon-control,
.file:hover input,
.file:focus-within .icon-control,
.file:focus-within input {
  opacity: 1;
}
.file.open-file {
  background: var(--primary-action);
  color: white;
}
.file.open-file a,
.file.open-file > button {
  color: white;
}
.file.open-file > button:hover {
  background: #ffffff33;
}
</style>
