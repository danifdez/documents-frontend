<template>
  <Dropdown label="Open beside" menu-class-name="!w-72 max-h-[60vh] overflow-y-auto !z-40">
    <template #trigger="{ open }">
      <button
        class="btn-secondary"
        aria-haspopup="menu"
        :aria-expanded="open"
        @click="load"
        @keydown.down="load"
      >
        Open beside
      </button>
    </template>
    <div class="p-2">
      <input
        v-model="query"
        type="search"
        aria-label="Search datasets to open beside"
        placeholder="Search datasets…"
        class="w-full rounded-md border border-border bg-surface px-2 py-1 text-sm"
      />
    </div>
    <p v-if="isLoading" class="p-3 text-xs">Loading…</p>
    <button v-else-if="failed" class="p-3 text-xs text-accent" @click="load">
      Could not load datasets · Retry
    </button>
    <p v-else-if="!choices.length" class="p-3 text-xs text-text-muted">No other datasets found</p>
    <template v-for="group in groups" :key="group.name">
      <p v-if="group.items.length" class="text-xs px-4 py-1 font-semibold text-text-muted">
        {{ group.name }}
      </p>
      <DropdownItem v-for="item in group.items" :key="item.id" @click="emit('open', item.id)">
        <span class="block truncate" :title="item.name">{{ item.name }}</span>
      </DropdownItem>
    </template>
  </Dropdown>
</template>
<script setup lang="ts">
import { ref, computed } from 'vue';
import Dropdown from '../ui/Dropdown.vue';
import DropdownItem from '../ui/DropdownItem.vue';
import { useDatasets, type Dataset } from '../../services/datasets/useDatasets';
const props = defineProps<{ current: Dataset }>();
const emit = defineEmits<{ open: [number] }>();
const { getAllDatasets, isLoading } = useDatasets();
const items = ref<Dataset[]>([]),
  query = ref(''),
  failed = ref(false);
const choices = computed(() =>
  items.value.filter(
    (d) => d.id !== props.current.id && d.name.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
);
const groups = computed(() => [
  {
    name: props.current.project?.name || 'Workspace',
    items: choices.value.filter((d) => d.project?.id === props.current.project?.id),
  },
  { name: 'Other projects', items: choices.value.filter((d) => d.project?.id !== props.current.project?.id) },
]);
async function load() {
  if (isLoading.value) return;
  query.value = '';
  failed.value = false;
  try {
    items.value = await getAllDatasets();
  } catch {
    failed.value = true;
  }
}
</script>
