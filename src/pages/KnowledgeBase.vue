<template>
  <div class="h-full flex flex-col overflow-hidden">
    <div class="px-6 py-5 shrink-0">
      <ListToolbar
        v-model="searchQuery"
        title="Knowledge Base"
        heading="h1"
        :count="visibleEntries.length"
        placeholder="Search entries and tags"
        compact
      >
        <select v-model="filter" class="workspace-filter" aria-label="Entry type">
          <option value="all">All entries</option>
          <option value="definition">Definitions</option>
          <option value="note">Notes</option>
        </select>
        <SegmentedControl v-model="view" :options="views" />
        <button @click="createNewEntry" class="btn-primary">New entry</button>
      </ListToolbar>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto px-6 pb-6">
      <LoadingSpinner v-if="isLoading" size="lg" fullHeight />

      <EmptyState
        v-else-if="entries.length === 0"
        icon="default"
        title="No entries yet"
        description="Create an entry to start your knowledge base"
      />

      <p v-else-if="!visibleEntries.length" class="text-text-muted">No matching entries</p>
      <div
        v-else
        :class="
          view === 'grid'
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3'
            : 'divide-y divide-border'
        "
      >
        <div
          v-for="entry in visibleEntries"
          :key="entry.id"
          class="relative group cursor-pointer hover:bg-surface-hover"
          :class="
            view === 'grid'
              ? 'bg-surface-elevated border border-border rounded-lg p-4'
              : 'grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_minmax(0,2fr)_145px] gap-3 py-3 px-2 items-center'
          "
        >
          <div class="flex items-start justify-between gap-2 mb-2">
            <h3
              class="text-sm font-medium text-text-primary leading-snug line-clamp-2 group-hover:text-accent transition-colors"
            >
              <button
                type="button"
                class="text-left break-all after:absolute after:inset-0 after:content-['']"
                @click="router.push(`/knowledge-base/${entry.id}`)"
              >
                {{ entry.title }}
              </button>
            </h3>
            <span
              v-if="entry.isDefinition"
              class="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-violet-100 text-violet-700"
              title="Definition"
              >Def</span
            >
          </div>
          <p v-if="entry.summary || view === 'list'" class="text-xs text-text-muted line-clamp-3 mb-3">
            {{ entry.summary }}
          </p>
          <div v-if="entry.tags?.length || view === 'list'" class="flex flex-wrap gap-1">
            <Badge v-for="tag in entry.tags?.slice(0, 4)" :key="tag" variant="accent">{{ tag }}</Badge>
          </div>
          <div class="flex items-center justify-between gap-2 text-[11px] text-text-muted">
            <span>{{ formatDate(entry.updatedAt) }}</span>
            <button type="button" class="relative text-accent hover:underline"
              :aria-label="'Preview ' + entry.title" @click="showPreview(entry)">Preview</button>
          </div>
        </div>
      </div>
    </div>
    <WorkspaceDialog v-if="preview" compact label="Entry preview" @close="preview = null">
      <div class="workflow-header flex items-start gap-3 p-5">
        <h2 class="flex-1 break-words min-w-0 font-semibold">{{ preview.title }}</h2>
        <button class="btn-secondary" @click="preview = null">Close</button>
      </div>
      <div class="workflow-fields overflow-auto p-5 space-y-4 break-words text-sm">
        <p v-if="preview.summary">{{ preview.summary }}</p>
        <p v-if="previewLoading">Loading…</p>
        <p v-else class="whitespace-pre-line">{{ previewText }}</p>
      </div>
      <div class="workflow-footer p-5">
        <button class="btn-primary" @click="router.push('/knowledge-base/' + preview.id)">Open entry</button>
      </div>
    </WorkspaceDialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import WorkspaceDialog from '../components/ui/WorkspaceDialog.vue';
import { useKnowledgeBase, type KnowledgeEntry } from '../services/knowledge/useKnowledgeBase';
import { usePageFilter } from '../composables/usePageFilter';
import { formatModified as formatDate } from '../utils/formatModified';
import ListToolbar from '../components/ui/ListToolbar.vue';
import SegmentedControl from '../components/ui/SegmentedControl.vue';
import LoadingSpinner from '../components/ui/LoadingSpinner.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import Badge from '../components/ui/Badge.vue';

const router = useRouter();
const { entries, isLoading, loadEntries, createEntry } = useKnowledgeBase();
const { searchQuery, filteredItems } = usePageFilter(entries, ['title', 'summary', 'tags']);
// Keep preview loading independent so that the list and its scroll position stay mounted.
const { loadEntry } = useKnowledgeBase();
const preview = ref<KnowledgeEntry | null>(null);
const previewLoading = ref(false);
const previewText = ref('');
async function showPreview(item: KnowledgeEntry) {
  preview.value = item;
  previewLoading.value = true;
  try {
    const data = await loadEntry(item.id);
    if (preview.value?.id !== item.id) return;
    const template = document.createElement('template');
    template.innerHTML = data.content || '';
    previewText.value = Array.from(template.content.childNodes, node => node.textContent).join('\n').trim() || 'No content yet';
  } catch {
    if (preview.value?.id === item.id) previewText.value = 'Unable to load this entry.';
  } finally {
    if (preview.value?.id === item.id) previewLoading.value = false;
  }
}
const view = ref('list');
const filter = ref('all');
const views = [
  { label: 'List', value: 'list' },
  { label: 'Cards', value: 'grid' },
];
const visibleEntries = computed(() =>
  filteredItems.value.filter(
    (item) => filter.value === 'all' || Boolean(item.isDefinition) === (filter.value === 'definition'),
  ),
);

const createNewEntry = async () => {
  try {
    const entry = await createEntry({ title: 'New entry' });
    router.push(`/knowledge-base/${entry.id}`);
  } catch (err) {
    console.error('Error creating entry:', err);
  }
};

onMounted(() => {
  loadEntries();
});
</script>
