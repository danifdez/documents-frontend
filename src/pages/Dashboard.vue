<template>
  <div class="h-full overflow-y-auto bg-surface-elevated">
    <div class="mx-auto max-w-[1740px] px-8 py-8">
      <div>
        <PageHeader title="Home">
          <template v-if="!firstUse" #actions>
            <button v-if="pendingResources.length" class="text-sm text-accent-dark" @click="showPending=!showPending">{{ pendingResources.length }} unassigned {{ pendingResources.length === 1 ? 'resource' : 'resources' }}</button>
            <IconButton icon="sidebar" label="Toggle summary" @click="folded=!folded" />
            <FilterBadge v-if="filterActive" :term="searchTerm" @clear="clearFilter" />
            <Button variant="secondary" @click="showImportModal = true">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Import Resource</span>
            </Button>
            <Button @click="openProjectModal">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd"
                  d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                  clip-rule="evenodd" />
              </svg>
              <span>New Project</span>
            </Button>
          </template>
        </PageHeader>
      </div>

      <!-- Pending resources -->
      <div v-if="showPending && pendingResources.length > 0" class="mb-8">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-sm font-semibold text-amber-600 uppercase tracking-wider flex items-center gap-2">
            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Pending Resources
            <span class="text-xs font-normal text-text-muted">({{ pendingResources.length }} unassigned)</span>
          </h2>
        </div>
        <div class="flex items-center gap-3 mb-2">
          <span>{{ selected.length }} selected</span>
          <select v-model="target" aria-label="Destination project" class="input-field max-w-56">
            <option value="">Select project</option>
            <option v-for="p in projectsList" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
          <Button size="small" :disabled="assigning || !target || !selected.length" @click="assignSelected">Assign</Button>
        </div>
        <div class="bg-surface-elevated rounded-2xl border border-amber-200 dark:border-amber-800/40 overflow-hidden">
          <div class="flex flex-col divide-y divide-border-light">
            <div v-for="resource in pendingResources" :key="resource.id"
              class="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-hover transition-colors duration-150 group">
              <input type="checkbox" v-model="selected" :value="resource.id" :disabled="assigning" :aria-label="'Select '+resource.name" />
              <router-link :to="`/resource/${resource.id}`" class="flex items-center gap-3 min-w-0 flex-1">
                <IconType :mimeType="resource.mimeType" class="shrink-0 scale-75 origin-center" />
                <p class="text-sm text-text-primary truncate">{{ resource.title || resource.name }}</p>
              </router-link>

              <!-- Assign to project -->
              <select :disabled="assigning" :aria-label="`Assign project to ${resource.title || resource.name}`" @click.stop
                @change="handleAssignResource(resource.id, $event.target.value); $event.target.value = ''"
                class="text-xs bg-surface border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-accent cursor-pointer shrink-0 max-w-[10rem]">
                <option value="">Assign to project...</option>
                <option v-for="project in projectsList" :key="project.id" :value="project.id">
                  {{ project.name }}
                </option>
              </select>

              <!-- Delete -->
              <button :disabled="assigning" @click.stop="confirmDeleteResource(resource)"
                class="p-1.5 rounded-lg text-text-muted hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100 shrink-0 cursor-pointer"
                title="Delete resource">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>
        <div class="mt-4 h-px bg-border"></div>
      </div>

      <ConfirmModal :isOpen="showDeleteResourceDialog" title="Delete Resource"
        message="Are you sure you want to delete this resource? This action cannot be undone."
        confirmText="Delete" cancelText="Cancel" confirmVariant="danger"
        @confirm="handleDeleteResource" @cancel="showDeleteResourceDialog = false" />

      <!-- Main layout: Projects left | Notes & Events right -->
      <section v-if="firstUse" class="flex min-h-[65vh] flex-col items-center justify-center gap-4 text-center">
        <svg viewBox="0 0 160 110" width="146" aria-hidden="true" fill="var(--color-surface-elevated)" stroke="currentColor"
          class="text-accent" stroke-width="2.5" stroke-linejoin="round">
          <path fill="var(--color-accent-subtle)" d="M22 86 13 32h47l9 9h70l-7 54Z"/>
          <g transform="rotate(-8 63 48)">
            <rect x="38" y="12" width="57" height="70" rx="6"/>
            <path d="M48 26h20m-20 9h37m-37 9h28"/>
          </g>
          <g transform="rotate(10 107 48)">
            <rect x="85" y="27" width="48" height="45" rx="5"/>
            <circle cx="119" cy="40" r="4" fill="#fcb845" stroke="none"/>
            <path d="M86 63 100 44l9 11 8-5 14 14" stroke="#159765"/>
          </g>
          <path fill="var(--color-accent-subtle)" d="M22 91 15 55h46l8 7h73l-9 33H26Z"/>
        </svg>
        <h2 class="font-semibold text-2xl">Create your first project</h2>
        <p class="text-text-secondary">A project brings your documents, resources and threads together.</p>
        <div class="flex gap-2">
          <Button @click="openProjectModal">New Project</Button>
          <Button variant="secondary" @click="showImportModal = true">Import resources</Button>
        </div>
        <small class="text-text-muted">You can assign imported files to a project later.</small>
      </section>
      <div v-else class="overview-grid" :class="{folded}">

        <!-- Left: Project grid -->
        <div class="min-w-0">
          <ResumeSession />
          <ProjectList ref="projectsComponent" :search-term="searchTerm" />
        </div>

        <!-- Right: Notes & Events sidebar -->
        <ProjectSummary v-if="!folded">
          <template #Notes><RecentNotesPanel :notes="allNotes" :isLoading="isNotesLoading" @create="openNotesPanel" @open="openNoteInPanel" /></template>
          <template #Agenda><UpcomingEventsPanel :events="allEvents" :isLoading="isEventsLoading" @create="showNewEventModal = true" /></template>
        </ProjectSummary>

      </div>

      <ProjectAddModal v-model="showProjectModal" @project:created="onNewProject" />
      <ImportDocumentModal v-model="showImportModal" @documents:imported="handleResourcesImported" />
      <SearchInput :show="showSearch" :value="searchTerm" @search="searchProjects" @close="showSearch = false"
        placeholder="Search projects..." />

      <EventModal v-model="showNewEventModal" :projects="projectsList" @submit="handleEventCreated" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import ResumeSession from '../components/projects/ResumeSession.vue';
import ProjectSummary from '../components/projects/ProjectSummary.vue';
import IconButton from '../components/ui/IconButton.vue';
import ProjectList from '../components/projects/ProjectList.vue';
import RecentNotesPanel from '../components/notes/RecentNotesPanel.vue';
import UpcomingEventsPanel from '../components/calendar/UpcomingEventsPanel.vue';
import ProjectAddModal from '../components/projects/ProjectAddModal.vue';
import ImportDocumentModal from '../components/documents/ImportDocumentModal.vue';
import SearchInput from '../components/search/SearchInput.vue';
import FilterBadge from '../components/search/FilterBadge.vue';
import IconType from '../components/resources/IconType.vue';
import ConfirmModal from '../components/ui/ConfirmModal.vue';
import Button from '../components/ui/Button.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useProjectStore } from '../store/projectStore';
import { useGlobalKeyboard } from '../composables/useGlobalKeyboard';
import { useResourceList } from '../services/resources/useResourceList';
import { useResource } from '../services/resources/useResource';
import { useNotification } from '../composables/useNotification';
import { useNotes } from '../services/notes/useNotes';
import { useCalendarEvents } from '../services/calendar/useCalendarEvents';
import { useProjectList } from '../services/projects/useProjectList';
import EventModal from '../components/calendar/EventModal.vue';

const showPending=ref(false), folded=ref(window.innerWidth<1280);
const selected=ref([]), target=ref(''), assigning=ref(false);
async function assignSelected(){
  const destination=target.value;
  assigning.value=true;
  try { for(const id of [...selected.value]) await handleAssignResource(id,destination); }
  finally { assigning.value=false; }
}
const projectsComponent = ref(null);
const showProjectModal = ref(false);
const showImportModal = ref(false);
const searchTerm = ref('');
const filterActive = computed(() => !!(searchTerm.value && String(searchTerm.value).trim().length > 0));

const clearFilter = () => {
  searchTerm.value = '';
  if (projectsComponent.value?.filterProjects) {
    projectsComponent.value.filterProjects('');
  }
};
const projectStore = useProjectStore();
const { loadPendingResources, assignResourceToProject } = useResourceList();
const { deleteResource } = useResource();
const notification = useNotification();
const pendingResources = ref([]);
const showDeleteResourceDialog = ref(false);
const resourceToDelete = ref(null);

const { notes: allNotes, notesRevision, isLoading: isNotesLoading, loadNotes } = useNotes();
watch(notesRevision, () => { loadNotes().catch(() => {}); });
const { events: allEvents, isLoading: isEventsLoading, loadEventsByRange, createEvent } = useCalendarEvents();
const { projects: projectsList, loadProjects: loadProjectsList } = useProjectList();

const firstUse = ref(false);
const showNewEventModal = ref(false);

const { showAgenda, showSearch, showNotesPanel, noteToOpen } = useGlobalKeyboard();

const openNotesPanel = () => {
  showNotesPanel.value = true;
};

const openNoteInPanel = (noteId) => {
  noteToOpen.value = noteId;
  showNotesPanel.value = true;
};

const openProjectModal = () => {
  showProjectModal.value = true;
};

const onNewProject = () => {
  firstUse.value = false;
  loadProjectsList();
  if (projectsComponent.value?.loadProjects) {
    projectsComponent.value.loadProjects();
  }
};

const searchProjects = (term) => {
  searchTerm.value = term;
  if (projectsComponent.value?.filterProjects) {
    projectsComponent.value.filterProjects(term);
  }
};

watch(showAgenda,open=>{if(!open)void reloadAgenda();});
async function reloadAgenda(){
  try {
    const now = new Date();
    const end = new Date();
    end.setDate(end.getDate() + 30);
    await loadEventsByRange(now.toISOString(), end.toISOString());
  } catch (e) {
    // silently fail
  }
};

async function handleEventCreated(data) {
  try {await createEvent(data); await reloadAgenda();}
  catch {notification.error('Could not create event');}
}

const handleAssignResource = async (resourceId, projectId) => {
  if (!projectId) return;
  try {
    await assignResourceToProject(resourceId, projectId);
    selected.value = selected.value.filter(id => id !== resourceId);
    pendingResources.value = pendingResources.value.filter(r => r.id !== resourceId);
    notification.success('Resource assigned to project');
  } catch (e) {
    console.error('Resource assignment failed:', e);
    notification.error('Failed to assign resource');
  }
};

const confirmDeleteResource = (resource) => {
  resourceToDelete.value = resource;
  showDeleteResourceDialog.value = true;
};

const handleDeleteResource = async () => {
  showDeleteResourceDialog.value = false;
  if (!resourceToDelete.value) return;
  const id = resourceToDelete.value.id;
  try {
    await deleteResource(id);
    selected.value = selected.value.filter(item => item !== id);
    pendingResources.value = pendingResources.value.filter(r => r.id !== id);
    notification.success('Resource deleted');
  } catch (e) {
    console.error('Resource deletion failed:', e);
    notification.error('Failed to delete resource');
  }
  resourceToDelete.value = null;
};

const handleResourcesImported = async () => {
  firstUse.value = false;
  showPending.value=true;
  try {
    pendingResources.value = await loadPendingResources();
  } catch (e) {
    pendingResources.value = [];
  }
};

onMounted(async () => {
  projectStore.clearCurrentProject();
  try {
    pendingResources.value = await loadPendingResources();
  } catch (e) {
    pendingResources.value = [];
  }

  // Load project list for modals
  try {
    await loadProjectsList();
    if (!projectsList.value.length && !pendingResources.value.length) {
      // Keep archived projects reachable via the normal status filter.
      const all = useProjectList();
      await all.loadProjects(true);
      firstUse.value = !all.error.value && !all.projects.value.length;
    }
  } catch (e) {
    // silently fail
  }

  // Load recent notes
  try {
    await loadNotes();
  } catch (e) {
    // silently fail
  }

  await reloadAgenda();
});
</script>
