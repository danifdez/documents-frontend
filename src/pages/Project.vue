<template>
  <div class="h-full overflow-y-auto bg-surface-elevated">
    <div class="p-0">
      <div v-if="projectStore.loading" class="flex justify-center py-12">
        <div class="animate-spin rounded-full h-6 w-6 border-2 border-accent border-t-transparent"></div>
      </div>

      <div v-else-if="projectStore.error" class="text-center py-12">
        <p class="text-red-500 text-sm">{{ projectStore.error }}</p>
      </div>

      <div v-else-if="projectStore.currentProject" class="project-layout">
        <aside class="project-tree">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold">Threads</h2>
            <IconButton icon="plus" label="Create thread" @click="openCreateThreadModal" />
          </div>
          <ListToolbar v-model="threadSearch" placeholder="Find a thread" />
          <ThreadTree
            :threads="
              threads.filter(
                (t) => norm(t.name).includes(norm(threadSearch)) && norm(t.name).includes(norm(searchTerm)),
              )
            "
          />
        </aside>
        <div class="min-w-0 py-6 px-5">
          <!-- Project header -->
          <PageHeader
            :title="projectStore.currentProject.name"
            :subtitle="projectStore.currentProject.description || undefined"
          >
            <template #title>
              <p v-if="!projectStore.currentProject.description" class="text-sm text-text-muted italic mt-1">
                No description
              </p>
            </template>
            <template #actions>
              <IconButton icon="sidebar" label="Toggle summary" @click="folded = !folded" />
              <OfflineToggle
                v-if="projectStore.currentProject?.id"
                type="project"
                :id="projectStore.currentProject.id"
              />
              <Button variant="secondary" @click="openImportDocumentModal" title="Import documents">
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="1.75"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
                <span>Import</span>
              </Button>

              <NewContentMenu :project-id="project.id" @thread="openCreateThreadModal" />

              <Dropdown :showDots="true">
                <DropdownItem @click="openEditModal">Edit</DropdownItem>
                <DropdownItem v-if="project?.status !== 'archived'" @click="confirmArchive"
                  >Archive</DropdownItem
                >
                <DropdownItem v-else @click="unarchiveProjectHandler">Unarchive</DropdownItem>
                <DropdownItem @click="confirmDelete" className="text-red-500">Delete</DropdownItem>
              </Dropdown>
            </template>
          </PageHeader>

          <div class="overview-grid" :class="{ folded }">
            <div class="min-w-0">
              <ResumeSession :project-id="project.id" />
              <ListToolbar v-model="searchTerm" placeholder="Search this project" clear-label="Clear filter">
                <select
                  aria-label="Content type"
                  v-model="kind"
                  class="bg-surface-elevated rounded-md border border-border h-8 px-2"
                >
                  <option value="">All types</option>
                  <option v-for="type in kinds" :key="type" :value="type">{{ type }}</option>
                </select>
              </ListToolbar>
              <div class="index-row project-row index-heading">
                <button @click="sortName = true">Name {{ sortName ? '↑' : '' }}</button><span>Type</span>
                <span>Thread</span
                ><button @click="sortName = false">Modified {{ !sortName ? '↓' : '' }}</button>
              </div>
              <div
                v-if="
                  isLoading || isDocsLoading || isResourcesLoading || isCanvasesLoading || isTimelinesLoading
                "
                role="status"
                class="p-4"
              >
                Loading…
              </div>
              <div v-else-if="!items.length" class="p-4 text-text-muted">
                {{ searchTerm || kind ? 'No matching items.' : 'Create a document or import a resource.' }}
              </div>
              <div v-for="item in items" :key="item.key" class="index-row project-row">
                <router-link class="flex gap-2 items-center min-w-0" :to="item.to">
                  <AppIcon :name="item.type" class="text-accent" /><ContentName
                    :name="item.name || 'Untitled'"
                  />
                </router-link>
                <span class="capitalize text-text-secondary">{{ item.type }}</span>
                <span>{{ item.thread?.name || threads.find((t) => t.id === item.thread)?.name || '—' }}</span>
                <span v-if="item.updatedAt">{{ formatDate(item.updatedAt) }}</span><span v-else>—</span>
                <IconButton
                  v-if="['canvas', 'document', 'resource'].includes(item.type)"
                  icon="more"
                  label="Move to..."
                  @click="openMoveModal(item)"
                />
              </div>
            </div>
            <ProjectSummary v-if="!folded" :project-id="project.id" :key="project.id">
              <template #Notes
                ><RecentNotesPanel
                  :notes="projectNotes"
                  :isLoading="isNotesLoading"
                  :showProject="false"
                  @create="openNotesPanel"
                  @open="openNoteInPanel"
              /></template>
              <template #Agenda
                ><UpcomingEventsPanel
                  :events="projectEvents"
                  :isLoading="isEventsLoading"
                  :showProject="false"
                  :projectId="route.params.id"
                  @create="showCreateEventModal = true"
              /></template>
            </ProjectSummary>
          </div>
        </div>
      </div>

      <EventModal
        v-if="project"
        v-model="showCreateEventModal"
        :projects="[project]"
        :default-project-id="project.id"
        @submit="handleEventCreated"
      />

      <MoveToThreadModal
        v-model="showMoveModal"
        :itemName="moveItem?.name || ''"
        :currentThreadId="moveItem?.thread?.id || moveItem?.thread || null"
        :threads="threads"
        @move="handleMoveItem"
      />

      <ConfirmModal
        :isOpen="showDeleteDialog"
        title="Delete Project"
        :required-name="project?.name"
        message="Are you sure you want to delete this project? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
        @confirm="deleteProjectHandler"
        @cancel="showDeleteDialog = false"
      />

      <ConfirmModal
        :isOpen="showArchiveDialog"
        title="Archive Project"
        message="Archiving will move resource files to the archive storage and delete all related embeddings. You can unarchive later, but embeddings will need to be re-generated."
        confirmText="Archive"
        cancelText="Cancel"
        @confirm="archiveProjectHandler"
        @cancel="showArchiveDialog = false"
      />

      <ProjectEditModal
        v-model="showEditModal"
        :project-id="route.params.id"
        @project:updated="handleProjectUpdated"
      />

      <ThreadCreateModal
        v-model="showCreateThreadModal"
        :project-id="route.params.id"
        @thread:created="handleThreadCreated"
      />

      <ImportDocumentModal
        v-model="showImportDocumentModal"
        :project-id="route.params.id"
        @documents:imported="handleDocumentsImported"
      />
      <SearchInput
        :show="showSearch"
        :value="searchTerm"
        @search="filterThreadsAndDocuments"
        @close="showSearch = false"
        placeholder="Search threads, documents and resources..."
      />
    </div>
  </div>
</template>

<script setup>
import { useThreadList } from '../services/threads/useThreadList';
import { useDocumentProjectList } from '../services/documents/useDocumentProjectList';
import { useResourceList } from '../services/resources/useResourceList';
import { useResourceType } from '../services/resources/useResourceType';
import { useProject } from '../services/projects/useProject';
import { useNotes } from '../services/notes/useNotes';
import { useCalendarEvents } from '../services/calendar/useCalendarEvents';
import { useTimelines } from '../services/timelines/useTimelines';
import { ref, onMounted, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import OfflineToggle from '../components/OfflineToggle.vue';
import MoveToThreadModal from '../components/ui/MoveToThreadModal.vue';
import { useCanvas } from '../services/canvas/useCanvas';
import NewContentMenu from '../components/projects/NewContentMenu.vue';
import { useMoveContent } from '../composables/useMoveContent';
import { formatModified as formatDate } from '../utils/formatModified';
import Dropdown from '../components/ui/Dropdown.vue';
import DropdownItem from '../components/ui/DropdownItem.vue';
import Button from '../components/ui/Button.vue';
import IconButton from '../components/ui/IconButton.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import ContentName from '../components/ui/ContentName.vue';
import ListToolbar from '../components/ui/ListToolbar.vue';
import ThreadTree from '../components/threads/ThreadTree.vue';
import ResumeSession from '../components/projects/ResumeSession.vue';
import ProjectSummary from '../components/projects/ProjectSummary.vue';
import ProjectEditModal from '../components/projects/ProjectEditModal.vue';
import ThreadCreateModal from '../components/threads/ThreadCreateModal.vue';
import ImportDocumentModal from '../components/documents/ImportDocumentModal.vue';
import ConfirmModal from '../components/ui/ConfirmModal.vue';
import SearchInput from '../components/search/SearchInput.vue';
import RecentNotesPanel from '../components/notes/RecentNotesPanel.vue';
import UpcomingEventsPanel from '../components/calendar/UpcomingEventsPanel.vue';
import EventModal from '../components/calendar/EventModal.vue';
import { useNotification } from '../composables/useNotification';
import { useProjectStore } from '../store/projectStore';
import { useFeatureStore } from '../store/featureStore';
import { useGlobalKeyboard } from '../composables/useGlobalKeyboard';

const { showAgenda, showSearch, showNotesPanel, noteToOpen } = useGlobalKeyboard();

const openNotesPanel = () => {
  showNotesPanel.value = true;
};

const openNoteInPanel = (noteId) => {
  noteToOpen.value = noteId;
  showNotesPanel.value = true;
};
const route = useRoute();
const router = useRouter();
const projectStore = useProjectStore();
const moveContent = useMoveContent();
const featureStore = useFeatureStore();
const showDeleteDialog = ref(false);
const showArchiveDialog = ref(false);
const showEditModal = ref(false);
const showCreateThreadModal = ref(false);
const showImportDocumentModal = ref(false);
const showMoveModal = ref(false);
const moveItem = ref(null);
const showCreateEventModal = ref(false);
const searchTerm = ref('');
const { deleteProject, archiveProject, unarchiveProject } = useProject();
const { isLoading, threads, loadThreads } = useThreadList();
const {
  isLoading: isDocsLoading,
  documents: projectDocuments,
  loadDocumentsByProject,
} = useDocumentProjectList();
const { isLoading: isResourcesLoading, loadResourcesByProject } = useResourceList();
const { canvases: projectCanvases, isLoading: isCanvasesLoading, loadCanvasesByProject } = useCanvas();
const { loadResourceTypes } = useResourceType();
const { notes: projectNotes, notesRevision, isLoading: isNotesLoading, loadNotesByProject } = useNotes();
watch(notesRevision, () => {
  loadNotesByProject(route.params.id).catch(() => {});
});
const {
  events: projectEvents,
  isLoading: isEventsLoading,
  loadEventsByProject,
  createEvent,
} = useCalendarEvents();
const { timelines: projectTimelines, isLoading: isTimelinesLoading, loadTimelinesByProject } = useTimelines();
const projectResources = ref([]);
const notification = useNotification();

const project = computed(() => projectStore.currentProject);

const openMoveModal = (item) => {
  moveItem.value = item;
  showMoveModal.value = true;
};

const handleMoveItem = async (targetThreadId) => {
  if (!moveItem.value) return;
  try {
    const item = moveItem.value;
    await moveContent(item.type, item.id, targetThreadId);
    notification.success(`Moved "${item.name}" successfully`);
    showMoveModal.value = false;
    const id = route.params.id;
    await loadDocumentsByProject(id);
    if (item.type === 'resource') projectResources.value = await loadResourcesByProject(id);
    if (featureStore.isEnabled('canvas')) await loadCanvasesByProject(id);
    await loadThreads(id);
  } catch {
    notification.error('Failed to move item');
  }
};

watch(showAgenda, (open) => {
  if (!open) loadEventsByProject(route.params.id).catch(() => notification.error('Could not refresh agenda'));
});
const handleEventCreated = async (data) => {
  try {
    await createEvent(data);
    await loadEventsByProject(route.params.id);
  } catch (e) {
    console.error('Event creation failed:', e);
    notification.error('Failed to create event');
  }
};

const loadProjectCollections = async (id) => {
  await loadThreads(id);
  await loadDocumentsByProject(id);
  if (featureStore.isEnabled('canvas')) await loadCanvasesByProject(id);
  projectResources.value = await loadResourcesByProject(id);
  await loadNotesByProject(id);
  await loadEventsByProject(id);
  if (featureStore.isEnabled('timelines')) await loadTimelinesByProject(id);
};

onMounted(async () => {
  const id = route.params.id;
  if (!id) {
    router.push('/');
    return;
  }

  await loadResourceTypes();

  if (projectStore.currentProject && projectStore.currentProject.id === id) {
    await loadProjectCollections(id);
    return;
  }

  try {
    await projectStore.loadProject(id);
    if (projectStore.error) {
      notification.error(`Error loading project: ${projectStore.error}`);
      return;
    }

    await loadProjectCollections(id);
  } catch (err) {
    console.error('Project.vue: Unexpected error during project loading:', err);
    notification.error('Failed to load project data');
  }
});

const openEditModal = () => {
  showEditModal.value = true;
};

const handleProjectUpdated = async () => {
  const id = route.params.id;
  await projectStore.loadProject(id);
};

const confirmDelete = () => {
  showDeleteDialog.value = true;
};

const deleteProjectHandler = async () => {
  const id = route.params.id;
  const success = await deleteProject(id);

  if (success) {
    router.push('/');
  } else {
    showDeleteDialog.value = false;
  }
};

const confirmArchive = () => {
  showArchiveDialog.value = true;
};

const archiveProjectHandler = async () => {
  const id = route.params.id;
  const success = await archiveProject(id);
  showArchiveDialog.value = false;
  if (success) {
    notification.success('Project archived');
    router.push('/');
  } else {
    notification.error('Failed to archive project');
  }
};

const unarchiveProjectHandler = async () => {
  const id = route.params.id;
  const success = await unarchiveProject(id);
  if (success) {
    notification.success('Project unarchived');
    await projectStore.loadProject(id);
  } else {
    notification.error('Failed to unarchive project');
  }
};

const openImportDocumentModal = () => {
  showImportDocumentModal.value = true;
};

const handleDocumentsImported = async () => {
  notification.success('Documents imported', {
    message: 'Documents were successfully imported',
    duration: 3000,
  });
  const id = route.params.id;
  await loadDocumentsByProject(id);
  projectResources.value = await loadResourcesByProject(id);
};

const openCreateThreadModal = () => {
  showCreateThreadModal.value = true;
};

const folded = ref(window.innerWidth < 1280),
  kind = ref(''),
  sortName = ref(false),
  threadSearch = ref('');
const kinds = computed(() => [
  'document',
  'resource',
  ...(featureStore.isEnabled('canvas') ? ['canvas'] : []),
  ...(featureStore.isEnabled('timelines') ? ['timeline'] : []),
]);
const items = computed(() => {
  const groups = {
    document: projectDocuments.value,
    resource: projectResources.value,
    canvas: projectCanvases.value,
    timeline: projectTimelines.value,
  };
  const term = norm(searchTerm.value.trim());
  return kinds.value
    .filter((type) => !kind.value || type === kind.value)
    .flatMap((type) =>
      (groups[type] || []).map((item) => ({
        ...item,
        name: item.title || item.name,
        type,
        key: type + item.id,
        to: '/' + type + '/' + item.id,
      })),
    )
    .filter((item) =>
      [item.name, item.description, item.originalName, item.thread?.name].some((value) =>
        norm(value).includes(term),
      ),
    )
    .sort((a, b) =>
      sortName.value
        ? (a.name || '').localeCompare(b.name || '')
        : (b.updatedAt || '').localeCompare(a.updatedAt || ''),
    );
});

const handleThreadCreated = async () => {
  const id = route.params.id;
  loadThreads(id);
};

const norm = (str) =>
  str
    ? str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
    : '';

const filterThreadsAndDocuments = (term) => {
  searchTerm.value = term || '';
};
</script>
<style scoped>
.project-layout {
  display: grid;
  grid-template-columns: clamp(280px, 18vw, 340px) minmax(0, 1fr);
  min-height: calc(100vh - 56px);
}
.project-tree {
  padding: 20px 14px;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  overflow: auto;
  max-height: calc(100vh - 56px);
  position: sticky;
  top: 0;
}
.project-row {
  grid-template-columns: minmax(0, 2fr) minmax(60px, 0.8fr) minmax(55px, 1fr) minmax(65px, 1fr) 34px;
}
@media (max-width: 1260px) {
  .overview-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
