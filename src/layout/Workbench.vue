<template>
  <div class="workbench" :class="{ narrow }" ref="host">
    <ContentExplorer
      v-if="!collapsed && !narrow"
      :revision="revision"
      @moved="moved"
      :info="current?.info"
      :path="route.path"
      @collapse="collapsed = true"
      @beside="beside"
      @open="navigate"
    />
    <div class="workspace-grid" :style="layout">
      <Teleport v-if="!tabRows.length && current" :to="closeTarget || 'body'" :disabled="!closeTarget">
        <IconButton icon="close" :label="'Close ' + (current.info.name || 'tab')" @click="close(current)" />
      </Teleport>
      <div
        v-for="group in tabRows"
        :key="group"
        :style="position(group)"
        class="tab-row"
        :class="{ focused: current?.group === group }"
      >
        <IconButton
          v-if="(collapsed || narrow) && group === shown[0]"
          icon="folder"
          label="Show explorer"
          @click="narrow ? (drawer = !drawer) : (collapsed = false)"
        />
        <div class="tab-scroll">
          <div
            v-for="tab in tabs.filter((t) => compact || t.group === group)"
            :key="tab.path"
            class="work-tab"
            :class="{ active: isVisible(tab) }"
          >
            <button
              type="button"
              class="flex items-center gap-2 min-w-0 grow h-full"
              @click="navigate(tab.url)"
              :aria-pressed="isVisible(tab)"
            >
              <FileIcon :icon="tabIcon(tab.path)" :name="tab.info.name" />
              <ContentName :name="tab.info.name || 'Loading…'" />
            </button>
            <IconButton icon="close" :label="'Close ' + (tab.info.name || 'tab')" @click="close(tab)" />
          </div>
        </div>
        <IconButton
          v-if="tabs.length > 1"
          icon="split"
          label="Move active tab to another pane"
          @click="move(group)"
        />
        <IconButton
          v-if="groups.length > 1"
          icon="maximize"
          :label="zoom ? 'Restore panels' : 'Maximize panel'"
          @click="maximize(group)"
        />
      </div>
      <ContentPane
        v-for="tab in tabs"
        :key="tab.path"
        v-show="isVisible(tab)"
        :url="tab.url"
        :active="tab.path === route.path"
        :style="position(tab.group, true)"
        @close-target="element => setCloseTarget(tab, element)"
        @removed="removed(tab)"
        @describe="describe(tab, $event)"
        @guard="tab.guard = $event"
        @beside="beside"
        @focus="focus(tab)"
      />
      <button
        v-if="shown.length > 1"
        aria-label="Resize panels"
        class="divider"
        @pointerdown="resize"
        @keydown.left.prevent="adjust(width - 3)"
        @keydown.right.prevent="adjust(width + 3)"
      />
    </div>
    <ContentExplorer
      v-if="narrow && drawer"
      class="floating"
      :revision="revision"
      @moved="moved"
      :info="current?.info"
      :path="route.path"
      @collapse="drawer = false"
      @beside="beside"
      @open="navigate"
    />
  </div>
</template>
<script setup lang="ts">
import { provideComparison } from '../composables/useDatasetComparison';
import { usePendingWrites } from '../composables/usePendingWrites';
import { computed, ref, shallowReactive, onMounted, onUnmounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  canOpenPath,
  contentPath,
  readSession,
  sessionKey,
  type PaneInfo,
} from '../composables/useWorkbench';
import { useFeatureStore } from '../store/featureStore';
import { useProjectStore } from '../store/projectStore';
import { useNotification } from '../composables/useNotification';
import FileIcon from '../components/ui/FileIcon.vue';
import IconButton from '../components/ui/IconButton.vue';
import ContentName from '../components/ui/ContentName.vue';
import ContentPane from './ContentPane.vue';
import ContentExplorer from './ContentExplorer.vue';

interface Tab {
  path: string;
  url: string;
  group: number;
  info: PaneInfo;
  guard?: () => Promise<boolean>;
}
const router = useRouter(),
  route = useRoute(),
  features = useFeatureStore(),
  project = useProjectStore();
const notice = useNotification();
const host = ref<HTMLElement>();
const revision = ref(0);
const movedThreads = new Map<string, number | null>();
function moved(path: string, to: number | null) {
  const tab = tabs.value.find((item) => item.path === path);
  if (tab) {
    movedThreads.set(path, to);
    tab.info.threadId = to ?? undefined;
  }
}
function describe(tab: Tab, info: PaneInfo) {
  if (movedThreads.has(tab.path)) info.threadId = movedThreads.get(tab.path) ?? undefined;
  tab.info = info;
}
function removed(tab: Tab) {
  tab.guard = undefined;
  revision.value++;
  void close(tab);
}

const tabs = ref<Tab[]>([]);
const active = ref<Record<number, string>>({});
const collapsed = ref(false),
  drawer = ref(false),
  zoom = ref(false);
const width = ref(50),
  available = ref(window.innerWidth);
const current = computed(() => tabs.value.find((t) => t.path === route.path));
const groups = computed(() => [...new Set(tabs.value.map((t) => t.group))].sort());
const narrow = computed(() => available.value < (groups.value.length > 1 ? 1260 : 880));
const compact = computed(() => available.value < 960);
const shown = computed(() => (zoom.value || compact.value ? [current.value?.group ?? 0] : groups.value));
const minPercent = computed(() =>
  Math.min(50, 48000 / Math.max(1, available.value - (narrow.value || collapsed.value ? 0 : 280) - 5)),
);
const split = computed(() => Math.min(100 - minPercent.value, Math.max(minPercent.value, width.value)));
const closeTargets = shallowReactive(new Map<string, HTMLElement>());
const closeTarget = computed(() => current.value && closeTargets.get(current.value.path));
function setCloseTarget(tab: Tab, element: HTMLElement | null) {
  if (element) closeTargets.set(tab.path, element);
  else closeTargets.delete(tab.path);
}
// The explorer already identifies a single active document. Keep tabs
// visible for parallel work, and whenever they provide access to the drawer.
const tabRows = computed(() =>
  tabs.value.length === 1 && route.path.startsWith('/document/') && !collapsed.value && !narrow.value
    ? [] : shown.value,
);
const layout = computed(() => ({
  gridTemplateColumns:
    shown.value.length > 1
      ? 'minmax(0,' + split.value + 'fr) 5px minmax(0,' + (100 - split.value) + 'fr)'
      : 'minmax(0,1fr)',
  gridTemplateRows: shown.value.length > 2 ? '40px minmax(0,1fr) 40px minmax(0,1fr)' : tabRows.value.length ? '40px minmax(0,1fr)' : '0 minmax(0,1fr)',
}));
function tabIcon(path: string) {
  const type = path.split('/')[1];
  if (type === 'canvas' || type === 'timeline' || type === 'resource') return type;
  return type === 'datasets' ? 'dataset' : 'document';
}
function position(group: number, body = false) {
  const i = shown.value.indexOf(group);
  return {
    gridColumn: i <= 0 ? '1' : '3',
    gridRow: body ? (i === 2 ? '4' : i === 0 ? '2/-1' : '2') : i === 2 ? '3' : '1',
  };
}
function adjust(next: number) {
  width.value = Number.isFinite(next)
    ? Math.min(100 - minPercent.value, Math.max(minPercent.value, next))
    : 50;
}
function resize(e: PointerEvent) {
  const element = e.currentTarget as HTMLElement;
  const bounds = element.parentElement!.getBoundingClientRect();
  element.setPointerCapture(e.pointerId);
  element.onpointermove = (event) => adjust(((event.clientX - bounds.left) / bounds.width) * 100);
  element.onlostpointercapture = () => {
    element.onpointermove = null;
  };
}
function isVisible(t: Tab) {
  return shown.value.includes(t.group) && active.value[t.group] === t.path;
}
provideComparison(() =>
  tabs.value
    .filter((t) => isVisible(t) && t.path.startsWith('/datasets/'))
    .map((t) => Number(t.path.split('/')[2])),
);
function add(path: string, group: number) {
  const tab = { path, group, url: path, info: { name: '' } };
  tabs.value.push(tab);
  active.value[group] = path;
}
const requested = route.query.resume;
if (requested) {
  const previous = readSession(sessionKey(Number(requested) || undefined));
  if (previous && previous.paths.some((t) => t.path === route.path)) {
    if (Number.isFinite(previous.width)) adjust(previous.width);
    collapsed.value = previous.collapsed === true;
    zoom.value = previous.zoom === true;
    const include=typeof route.query.include==='string'?new Set(route.query.include.split(',')):null;
    for (const t of previous.paths) {
      if(include && !include.has(t.path))continue;
      if (!canOpenPath(t.path, features.isEnabled)) continue;
      if (!tabs.value.some((tab) => tab.path === t.path)) {
        add(t.path, t.group);
        if (t.path.startsWith('/datasets/'))
          tabs.value[tabs.value.length - 1].url = t.path + '?resume=' + encodeURIComponent(String(requested));
      }
    }
    if (Array.isArray(previous.visible)) {
      for (const tab of tabs.value) {
        if (previous.visible.includes(tab.path)) active.value[tab.group] = tab.path;
      }
    }
  }
}
let target = 0;
watch(
  () => route.fullPath,
  () => {
    if (!contentPath.test(route.path)) return;
    if (!current.value) add(route.path, target);
    const tab = current.value!;
    tab.url = route.fullPath;
    target = tab.group;
    active.value[tab.group] = tab.path;
  },
  { immediate: true, flush: 'sync' },
);
function navigate(path: string) {
  drawer.value = false;
  void router.push(path);
}
function focus(tab: Tab) {
  if (route.path !== tab.path) void router.replace(tab.url);
}
function beside(path: string) {
  const existing = tabs.value.find((t) => t.path === path);
  if (existing && existing.group === current.value?.group && existing !== current.value) {
    existing.group = groups.value.find((g) => g !== existing.group) ?? (existing.group === 0 ? 1 : 0);
  }
  const group = current.value?.group ?? 0;
  target = groups.value.find((g) => g !== group) ?? (group === 0 ? 1 : 0);
  zoom.value = false;
  navigate(path);
}
function move(group: number) {
  const tab = tabs.value.find((t) => t.path === active.value[group]);
  if (!tab) return;
  const other = tabs.value.find((t) => t !== tab && t.group === group);
  const free = [0, 1, 2].find((i) => !groups.value.includes(i));
  tab.group = other && free !== undefined ? free : (groups.value.find((i) => i !== group) ?? group);
  if (other) active.value[group] = other.path;
  active.value[tab.group] = tab.path;
  target = tab.group;
  zoom.value = false;
  focus(tab);
}
function maximize(group: number) {
  const tab = tabs.value.find((t) => t.path === active.value[group]);
  if (tab) focus(tab);
  zoom.value = !zoom.value;
}
async function close(tab: Tab) {
  if (tab.guard && !(await tab.guard())) {
    focus(tab);
    notice.error('Finish editing this tab before closing');
    return;
  }
  movedThreads.delete(tab.path);
  for (const key of new Set([sessionKey(), sessionKey(tab.info.projectId)])) {
    const session = readSession(key);
    if (!session) continue;
    session.paths = session.paths.filter((item) => item.path !== tab.path);
    try {
      if (!session.paths.length) localStorage.removeItem(key);
      else {
        if (session.active === tab.path) session.active = session.paths[0].path;
        localStorage.setItem(key, JSON.stringify(session));
      }
    } catch {
      /* Optional session storage. */
    }
  }
  const rest = tabs.value.filter((t) => t.path !== tab.path);
  const next = rest.find((t) => t.group === tab.group) ?? rest[0];
  if (!next) {
    const id = tab.info.projectId;
    if (tab.info.threadId) await router.push('/thread/' + tab.info.threadId);
    else await router.push(id ? '/project/' + id : '/');
    return;
  }
  if (tab === current.value && (await router.replace(next.url))) return;
  if (active.value[tab.group] === tab.path && tab.group === next.group) active.value[next.group] = next.path;
  tabs.value = rest;
  if (!rest.some((t) => t.group === target)) target = next.group;
}
async function canLeave() {
  for (const t of tabs.value) {
    if (t.guard && !(await t.guard())) {
      if (t !== current.value) focus(t);
      notice.error('Finish editing ' + (t.info.name || 'this tab') + ' before leaving');
      return false;
    }
  }
  return true;
}
usePendingWrites(canLeave);
const stopGuard = router.beforeEach((to) => contentPath.test(to.path) || canLeave());
watch([() => current.value?.info.projectId, () => Boolean(current.value?.info.name)], ([id, ready]) => {
  if (id && id !== project.currentProject?.id) void project.loadProject(String(id));
  if (!id && ready) project.clearCurrentProject();
});
watch(
  [tabs, width, active, collapsed, zoom, () => route.path],
  () => {
    if (!current.value) return;
    const save = (id?: number) => {
      const paths = tabs.value
        .filter((t) => !id || id === t.info.projectId)
        .map(({ path, group }) => ({ path, group }));
      try {
        localStorage.setItem(
          sessionKey(id),
          JSON.stringify({
            paths,
            width: width.value,
            active: route.path,
            collapsed: collapsed.value,
            zoom: zoom.value,
            visible: paths.filter((t) => active.value[t.group] === t.path).map((t) => t.path),
          }),
        );
        const names = Object.fromEntries(
          tabs.value
            .filter((t) => t.info.name && (!id || t.info.projectId === id))
            .map((t) => [t.path, t.info.name]),
        );
        sessionStorage.setItem(sessionKey(id) + '-labels', JSON.stringify(names));
      } catch {
        /* Storage may be disabled. Editing must remain available. */
      }
    };
    save();
    if (current.value.info.projectId) save(current.value.info.projectId);
  },
  { deep: true, immediate: true },
);
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!host.value || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([e]) => {
    available.value = e.contentRect.width;
  });
  observer.observe(host.value);
});
onUnmounted(() => {
  stopGuard();
  observer?.disconnect();
});
</script>
<style scoped>
.workbench {
  display: flex;
  position: relative;
  min-height: 0;
  flex: 1;
  background: var(--color-surface-elevated);
}
.workspace-grid {
  display: grid;
  min-width: 0;
  flex: 1;
  min-height: 0;
}
.tab-row,
.work-tab,
.tab-scroll {
  display: flex;
  align-items: center;
  min-width: 0;
}
.tab-row {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}
.tab-scroll {
  flex: 1;
  height: 100%;
  overflow: auto;
}
.work-tab {
  height: 100%;
  padding-left: 10px;
  max-width: 230px;
  min-width: 116px;
  border-right: 1px solid var(--color-border);
  border-top: 2px solid transparent;
  color: var(--color-text-secondary);
}
.work-tab.active {
  background: var(--color-surface-elevated);
  color: var(--color-text-primary);
}
.focused .active {
  border-top-color: var(--color-accent-dark);
}
.divider {
  grid-column: 2;
  grid-row: 1/-1;
  background: var(--color-border);
  cursor: col-resize;
  touch-action: none;
}
.divider:hover,
.divider:focus-visible {
  background: var(--color-accent);
}
.floating {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 20;
  box-shadow: 4px 0 30px #0002;
}
</style>
