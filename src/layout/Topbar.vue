<template>
  <header class="app-topbar">
    <div class="topbar-workspace"><WorkspaceSelector :collapsed="false" /></div>
    <nav aria-label="Main navigation">
      <template v-for="item in visibleSections" :key="item.path">
        <IconButton
          v-if="item.path === '/project' && !projectId"
          label="Explorer"
          icon="folder"
          reason="Open a project to browse its contents"
        />
        <router-link
          v-else
          :to="item.path === '/project' ? '/project/' + projectId : item.path"
          class="icon-control"
          :class="{ 'is-active': sectionFor(route.path) === item.path }"
          :title="item.name"
          :aria-label="item.name"
          :aria-current="sectionFor(route.path) === item.path ? 'page' : undefined"
        >
          <AppIcon :name="item.icon" />
        </router-link>
      </template>
    </nav>
    <div class="tools">
      <IconButton
        icon="search"
        label="Global search"
        :active="showGlobalSearch"
        @click="showGlobalSearch = !showGlobalSearch"
      />
      <IconButton
        icon="star"
        label="Favorites"
        :reason="!projectId ? 'Open a project to see its favorites' : undefined"
        :active="showFavoritesPanel"
        @click="toggleFavoritesPanel"
      />
      <SyncIndicator :collapsed="true" />
      <a
        :href="router.resolve(calendarRoute).href"
        class="icon-control"
        :class="{ 'is-active': showAgenda || route.path.includes('/calendar') }"
        @click.exact.prevent="showAgenda = !showAgenda"
        aria-haspopup="dialog"
        aria-label="Calendar"
        title="Agenda"
        ><AppIcon name="calendar"
      /></a>
      <IconButton icon="tasks" label="Tasks" :active="showTaskPanel" @click="toggleTaskPanel" />
      <IconButton
        icon="notes"
        label="Notes"
        :active="showNotesPanel"
        @click="showNotesPanel = !showNotesPanel"
      />
      <IconButton
        icon="assistant"
        label="Assistant"
        :active="showAssistant"
        @click="showAssistant = !showAssistant"
      />
      <router-link
        to="/settings"
        class="topbar-icon-action"
        active-class="topbar-icon-action--active"
        title="Settings"
      >
        <svg
          aria-hidden="true"
          class="h-[18px] w-[18px]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="1.8"
        >
          <circle cx="12" cy="12" r="3" />
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M19.4 15a1.7 1.7 0 00.34 1.88l.06.06-2.86 2.86-.06-.06A1.7 1.7 0 0015 19.4a1.7 1.7 0 00-1 .6 1.7 1.7 0 00-.4 1.1V21h-3.2v-.1A1.7 1.7 0 0010 19.8a1.7 1.7 0 00-1-.6 1.7 1.7 0 00-1.88.34l-.06.06-2.86-2.86.06-.06A1.7 1.7 0 004.6 15a1.7 1.7 0 00-.6-1 1.7 1.7 0 00-1.1-.4H3v-3.2h.1A1.7 1.7 0 004.2 10a1.7 1.7 0 00.6-1 1.7 1.7 0 00-.34-1.88l-.06-.06L7.26 4.2l.06.06A1.7 1.7 0 009.2 4.6a1.7 1.7 0 001-.6 1.7 1.7 0 00.4-1.1V3h3.2v.1a1.7 1.7 0 00.4 1.1 1.7 1.7 0 001 .6 1.7 1.7 0 001.88-.34l.06-.06L20 7.26l-.06.06A1.7 1.7 0 0019.6 9c.1.4.3.75.6 1 .3.26.7.4 1.1.4h.1v3.2h-.1c-.4 0-.8.14-1.1.4-.3.25-.5.6-.6 1z"
          />
        </svg>
      </router-link>

      <div v-if="authRequired && currentUser" ref="profileMenuRef" class="relative ml-0.5">
        <button
          class="rounded-full p-0.5 ring-offset-2 ring-offset-surface-elevated hover:ring-2 hover:ring-accent/30"
          :aria-expanded="profileOpen"
          aria-haspopup="menu"
          @click="toggleProfile"
        >
          <Avatar
            :user-id="currentUser.id"
            :avatar-path="currentUser.avatarPath"
            :display-name="currentUser.displayName"
            :username="currentUser.username"
            size="sm"
          />
        </button>
        <div v-if="profileOpen" class="topbar-menu right-0 w-52" role="menu">
          <div class="border-b border-border-light px-3 py-2.5">
            <p class="truncate text-xs font-medium text-text-primary">
              {{ currentUser.displayName || currentUser.username }}
            </p>
            <p class="truncate text-[10px] text-text-muted">{{ currentUser.username }}</p>
          </div>
          <router-link to="/profile" class="topbar-menu-simple" @click="profileOpen = false"
            >Profile</router-link
          >
          <router-link
            v-if="isAdmin"
            to="/admin/users"
            class="topbar-menu-simple"
            @click="profileOpen = false"
            >User management</router-link
          >
          <button class="topbar-menu-simple w-full text-left text-red-500" @click="handleLogout">
            Sign out
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppIcon from '../components/ui/AppIcon.vue';
import IconButton from '../components/ui/IconButton.vue';
import { sections, sectionFor } from '../config/navigation';
import WorkspaceSelector from '../components/WorkspaceSelector.vue';
import SyncIndicator from '../components/SyncIndicator.vue';
import Avatar from '../components/ui/Avatar.vue';
import { useGlobalKeyboard } from '../composables/useGlobalKeyboard';
import { useTaskPanel } from '../composables/useTaskPanel';
import { useFavoritesPanel } from '../composables/useFavoritesPanel';
import { finishPendingWrites } from '../composables/usePendingWrites';
import { useProjectStore } from '../store/projectStore';
import { useFeatureStore } from '../store/featureStore';
import { useAuthStore } from '../store/authStore';

const route = useRoute();
const router = useRouter();
const projectStore = useProjectStore();
const featureStore = useFeatureStore();
const authStore = useAuthStore();
const { showAssistant, showNotesPanel, showGlobalSearch, showAgenda } = useGlobalKeyboard();
const { toggleTaskPanel, showTaskPanel } = useTaskPanel();
const { toggleFavoritesPanel, showFavoritesPanel } = useFavoritesPanel();

const profileOpen = ref(false);
const profileMenuRef = ref<HTMLElement | null>(null);

const calendarRoute = computed(() =>
  projectStore.currentProject?.id ? `/project/${projectStore.currentProject.id}/calendar` : '/calendar',
);
const authRequired = computed(() => authStore.authRequired);
const isAdmin = computed(() => authStore.isAdmin);
const currentUser = computed(() => authStore.user);

const projectId = computed(() => projectStore.currentProject?.id);
const visibleSections = computed(() =>
  sections.filter((item) => !item.feature || featureStore.isEnabled(item.feature)),
);

function toggleProfile() {
  profileOpen.value = !profileOpen.value;
}

async function handleLogout() {
  if (!(await finishPendingWrites())) return;
  projectStore.clearCurrentProject();
  profileOpen.value = false;
  authStore.logout();
  router.push('/login');
}

function handleClickOutside(event: MouseEvent) {
  const target = event.target as Node;
  if (profileMenuRef.value && !profileMenuRef.value.contains(target)) profileOpen.value = false;
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  profileOpen.value = false;
}

watch(
  () => route.fullPath,
  () => {
    profileOpen.value = false;
  },
);

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('keydown', handleKeydown);
});
</script>
