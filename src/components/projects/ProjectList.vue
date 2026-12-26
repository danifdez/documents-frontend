<template>
  <div>
    <ListToolbar title="Projects" :count="visible.length" v-model="filter" placeholder="Find a project">
      <select
        aria-label="Project status"
        v-model="status"
        @change="reload"
        class="rounded-md border border-border bg-surface-elevated px-2 h-8"
      >
        <option value="active">Active</option>
        <option value="archived">Archived</option>
        <option value="all">All statuses</option>
      </select>
    </ListToolbar>
    <p v-if="isLoading" role="status">Loading projects…</p>
    <button v-else-if="error" class="btn-secondary" @click="reload">Could not load projects. Retry</button>
    <template v-else-if="visible.length">
      <div class="index-row index-heading">
        <button @click="sortName = true">Project {{ sortName ? '↑' : '' }}</button> <span>Description</span
        ><button @click="sortName = false">Modified {{ !sortName ? '↓' : '' }}</button>
      </div>
      <router-link
        class="index-row"
        v-for="project in visible.slice((page - 1) * 15, page * 15)"
        :key="project.id"
        :to="'/project/' + project.id"
      >
        <span class="flex items-center gap-3 font-medium"
          ><AppIcon name="folder" class="text-accent" />
          <span class="truncate" :title="project.name">{{ project.name }}</span>
          <small v-if="project.status === 'archived'">Archived</small>
        </span>
        <span class="text-text-secondary">{{ project.description }}</span>
        <span>{{ formatModified(project.updatedAt) }}</span>
      </router-link>
      <div v-if="visible.length > 15" class="flex gap-4 items-center py-3">
        <span class="mr-auto"
          >{{ (page - 1) * 15 + 1 }}–{{ Math.min(page * 15, visible.length) }} of {{ visible.length }}</span
        >
        <Button size="small" variant="secondary" :disabled="page === 1" @click="page--">Previous</Button>
        <Button size="small" variant="secondary" :disabled="page * 15 >= visible.length" @click="page++"
          >Next</Button
        >
      </div>
    </template>
    <EmptyState
      v-else
      icon="folder"
      :title="
        filter ? 'No results found' : status === 'archived' ? 'No archived projects' : 'No projects yet'
      "
      :description="filter ? 'Try another search' : 'Create a project or import resources to get started'"
    />
  </div>
</template>
<script setup lang="ts">
import { formatModified } from '../../utils/formatModified';
import { computed, onMounted, ref, watch } from 'vue';
import type { Project } from '../../types/Project';
import AppIcon from '../ui/AppIcon.vue';
import Button from '../ui/Button.vue';
import ListToolbar from '../ui/ListToolbar.vue';
import { useProjectList } from '../../services/projects/useProjectList';
import EmptyState from '../ui/EmptyState.vue';

const props = defineProps({
  searchTerm: {
    type: String,
    default: '',
  },
});

const { projects, loadProjects, isLoading, error } = useProjectList();
const status = ref('active');
const filter = ref(props.searchTerm);
const sortName = ref(false);
const page = ref(1);
const visible = computed(() =>
  (projects.value as Project[])
    .filter(
      (p) =>
        (status.value === 'all' || (p.status || 'active') === status.value) &&
        [p.name, p.description].some((v) => v?.toLowerCase().includes(filter.value.toLowerCase().trim())),
    )
    .sort((a, b) =>
      sortName.value ? a.name.localeCompare(b.name) : (b.updatedAt || '').localeCompare(a.updatedAt || ''),
    ),
);
const reload = () => loadProjects(status.value !== 'active');
const filterProjects = (term: string) => {
  filter.value = term;
};
watch(() => props.searchTerm, filterProjects);
watch(visible, () => {
  page.value = 1;
});
onMounted(reload);
defineExpose({ loadProjects: reload, filterProjects });
</script>
