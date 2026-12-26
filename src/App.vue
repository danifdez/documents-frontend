<template>
  <!-- Floating quick assistant: a second window loading the same renderer.
       It renders only the routed page, without the app shell or the main
       window's notification bindings. -->
  <div v-if="isQuickAssistantRoute" class="flex h-screen flex-col overflow-hidden bg-surface">
    <router-view class="flex-1 min-h-0 overflow-hidden" />
  </div>

  <div v-else-if="!workspaceStore.initialized" />

  <!-- First launch: choose local or remote -->
  <div v-else-if="!workspaceStore.hasWorkspaces" class="fixed inset-0 flex items-center justify-center bg-surface">
    <!-- Standalone setup wizard -->
    <StandaloneSetup v-if="showStandaloneSetup"
      @done="onStandaloneDone"
      @use-server="showStandaloneSetup = false; showRemoteForm = true"
      @back="showStandaloneSetup = false" />

    <div v-else-if="!showRemoteForm" class="flex flex-col items-center gap-6 max-w-md px-6">
      <div class="flex items-center gap-3">
        <img src="./assets/app-icon.svg" alt="" class="w-8 h-8" />
        <h1 class="text-xl font-semibold text-text-primary">Documents</h1>
      </div>
      <p class="text-sm text-text-muted text-center">Choose how you want to use the application</p>

      <div class="flex flex-col gap-3 w-full">
        <button @click="showStandaloneSetup = true"
          class="w-full p-4 rounded-lg border border-border bg-surface-elevated hover:bg-surface-hover transition-colors cursor-pointer text-left">
          <div class="font-medium text-text-primary mb-1">Standalone</div>
          <div class="text-xs text-text-muted">Run everything locally on this machine. We'll check your hardware and let you pick what to install.</div>
        </button>

        <button @click="showRemoteForm = true"
          class="w-full p-4 rounded-lg border border-border bg-surface-elevated hover:bg-surface-hover transition-colors cursor-pointer text-left">
          <div class="font-medium text-text-primary mb-1">Connect to server</div>
          <div class="text-xs text-text-muted">Connect to an existing Documents server on your network.</div>
        </button>
      </div>
    </div>

    <!-- Remote workspace form -->
    <WorkspaceModal v-else
      @save="handleFirstRemoteWorkspace"
      @close="showRemoteForm = false"
      :closable="true" />
  </div>

  <div v-else-if="workspaceStore.changingSession" role="status" class="grid h-screen place-items-center bg-surface">Switching workspace…</div>
  <div v-else-if="isLoginRoute">
    <router-view />
  </div>
  <div v-else class="flex h-screen flex-col overflow-hidden bg-surface">
    <OfflineBanner />
    <MainLayout class="min-h-0 flex-1">
      <div class="workspace-content flex-1 flex flex-col min-h-0 overflow-hidden">
        <Workbench v-if="contentPath.test(route.path)" :key="workspaceStore.activeWorkspaceId || undefined" />
        <router-view v-else :key="route.path" class="flex-1 min-h-0 overflow-hidden" />
      </div>
      <GlobalSearchModal :show="showGlobalSearch" @close="showGlobalSearch = false" />
      <SelectionLookup />
      <TaskPanel v-model="showTaskPanel" :project="projectStore.currentProject" />
      <FavoritesPanel v-model="showFavoritesPanel" />
      <AssistantModal v-model="showAssistant" />
    </MainLayout>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import { provideCitationTargets } from './composables/useCitationTargets';
import Workbench from './layout/Workbench.vue';
import { contentPath } from './composables/useWorkbench';
import MainLayout from './layout/MainLayout.vue';
import GlobalSearchModal from './components/GlobalSearchModal.vue';
import SelectionLookup from './components/knowledge/SelectionLookup.vue';
import { useProjectStore } from './store/projectStore';
import TaskPanel from './components/user-tasks/TaskPanel.vue';
import FavoritesPanel from './components/favorites/FavoritesPanel.vue';
import WorkspaceModal from './components/WorkspaceModal.vue';
import StandaloneSetup from './components/StandaloneSetup.vue';
import OfflineBanner from './components/OfflineBanner.vue';
import AssistantModal from './components/assistant/AssistantModal.vue';
import { useGlobalKeyboard } from './composables/useGlobalKeyboard';
import { useTaskPanel } from './composables/useTaskPanel';
import { useFavoritesPanel } from './composables/useFavoritesPanel';
import { connectSocket } from './services/notifications/notification';
import { subscribeExecutionPublication } from './services/notifications/executionPublication';
import { bindCalendarAlarms } from './services/calendar/useCalendarAlarms';
import { bindTaskReminders } from './services/user-tasks/useTaskReminders';
import { useRouter, useRoute } from 'vue-router';
import { useNotification } from './composables/useNotification';
import { useTheme } from './composables/useTheme';
import { useWorkspaceStore } from './store/workspaceStore';
import { useOfflineStore } from './store/offlineStore';

provideCitationTargets();
const notification = useNotification();
const router = useRouter();
const route = useRoute();
const projectStore = useProjectStore();
const { showGlobalSearch, showAssistant } = useGlobalKeyboard();
const { showTaskPanel } = useTaskPanel();
const { showFavoritesPanel } = useFavoritesPanel();
const { initTheme } = useTheme();
const workspaceStore = useWorkspaceStore();
const offlineStore = useOfflineStore();

const isLoginRoute = computed(() => route.name === 'Login');
const isQuickAssistantRoute = computed(() => route.name === 'QuickAssistant');
const showRemoteForm = ref(false);
const showStandaloneSetup = ref(false);
let stopNotificationPublication: (() => void) | null = null;

function onStandaloneDone() {
  showStandaloneSetup.value = false;
  setupSocket();
}

async function handleFirstRemoteWorkspace(data: { name: string; url: string }) {
  const ws = await workspaceStore.addWorkspace(data.name, data.url);
  await workspaceStore.switchWorkspace(ws.id);
  showRemoteForm.value = false;
  setupSocket();
}

function setupSocket() {
  connectSocket();
  stopNotificationPublication?.();
  stopNotificationPublication = subscribeExecutionPublication('notification', (data: { resourceId?: string | number; message?: string }) => {
    if (data.resourceId) {
      notification.info(data.message || 'Resource extracted', {
        link: {
          text: 'View resource',
          url: `/resource/${data.resourceId}`,
          onClick: () => {
            router.push(`/resource/${data.resourceId}`);
          }
        }
      });
    }
  });
  bindCalendarAlarms();
  bindTaskReminders();
}

onMounted(async () => {
  initTheme();

  // The floating quick assistant only needs the workspace and a live socket.
  // Binding calendar/task notifications or starting background sync here too
  // would duplicate OS notifications and offline work.
  if (isQuickAssistantRoute.value) {
    await workspaceStore.loadWorkspaces();
    if (workspaceStore.hasWorkspaces) connectSocket();
    return;
  }

  window.calendarAlarms?.onNavigateToEvent?.((eventId: number) => {
    router.push({ path: '/calendar', query: { eventId: String(eventId) } });
  });
  window.calendarAlarms?.onNavigateMissedPanel?.(() => {
    router.push({ path: '/calendar/missed' });
  });

  window.taskReminders?.onNavigateToTask?.(() => {
    showTaskPanel.value = true;
  });
  window.taskReminders?.onNavigateMissedTasksPanel?.(() => {
    showTaskPanel.value = true;
  });

  // Initialize workspace before anything else
  await workspaceStore.loadWorkspaces();

  if (workspaceStore.hasWorkspaces) {
    // Probe the backend so the first paint already reflects reachability
    await offlineStore.probeBackend();
    await offlineStore.loadOfflineState();
    offlineStore.startBackgroundSync();

    setupSocket();
  }
});
</script>

<style>
:root {
  --assistant-panel-width: min(100vw, clamp(390px, calc(var(--assistant-share, 30) * 1vw), 48vw));
  --assistant-bottom-height: clamp(240px,calc(var(--assistant-share, 30) * 1vh),54vh);
}
body:has(.assistant-modal-overlay.docked:not(.bottom-dock):not(.minimized)) .workspace-content {
  margin-right:var(--assistant-panel-width);
}
body:has(.assistant-modal-overlay.docked.bottom-dock) .workspace-content {
  margin-bottom:var(--assistant-bottom-height);
}
body .assistant-modal-overlay.docked.bottom-dock {
  inset:auto 0 0;
  width:100%;
  height:var(--assistant-bottom-height);
  border-top:1px solid var(--color-border);
}
body:has(.assistant-modal-overlay.docked.minimized) .workspace-content {margin:0 0 50px;}
body .assistant-modal-overlay.docked.minimized {inset:auto 0 0;width:100%;height:50px;}
@media (max-width: 860px) {
  body:has(.assistant-modal-overlay.docked:not(.minimized)) .workspace-content {margin:0 0 var(--assistant-bottom-height) !important;}
  body .assistant-modal-overlay.docked:not(.minimized) {inset:auto 0 0;width:100%;height:var(--assistant-bottom-height);}
}
.docked .composer-bar { max-height:calc(100% - 48px); overflow:auto; }
.bottom-dock .included-sources { display:flex; flex-wrap:wrap; gap:16px; }
.bottom-dock .included-sources > div {max-width:100%;}
</style>
