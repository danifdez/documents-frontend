<template>
  <div v-if="tables.length" class="relative">
    <button class="btn-secondary whitespace-nowrap" :aria-expanded="open" @click="open = !open">
      Tables · {{ tables.length }}
    </button>
    <div
      v-if="open"
      class="absolute z-30 right-0 mt-1 p-3 w-80 max-h-80 overflow-auto text-xs border border-border rounded-lg shadow-lg bg-surface-elevated"
      @keydown.esc="open = false"
    >
      <strong>Import tables into a new dataset</strong>
      <p class="mt-1 mb-2 text-text-muted">
        Combine tables with identical headers. The original stays unchanged.
      </p>
      <label
        v-for="t in tables"
        :key="t.index"
        class="flex items-start gap-2 p-2 rounded hover:bg-surface-hover"
      >
        <input
          v-model="selected"
          type="checkbox"
          class="mt-1"
          :disabled="!t.valid || incompatible(t.headers)"
          :value="t.index"
        />
        <span class="min-w-0">
          <span class="block">Table {{ t.index }} · {{ t.rows.length }} rows</span>
          <span class="block truncate text-text-muted">{{
            !t.valid ? 'Requires a simple header and unmerged rows' : t.headers.join(' · ')
          }}</span>
        </span>
      </label>
      <div class="mt-2 flex gap-2 justify-end items-center">
        <button @click="open = false">Cancel</button>
        <button
          class="btn-primary"
          :disabled="!picked.length"
          @click="
            open = false;
            review = true;
          "
        >
          Review {{ data.rows.length }} rows
        </button>
      </div>
    </div>
    <TableToDatasetModal
      v-model="review"
      :table-data="data"
      :source="{ resourceId, tables: picked.map((t) => t.index) }"
      :project-id="projectId"
      :suggested-name="name"
    />
  </div>
</template>
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import TableToDatasetModal from '../editor/TableToDatasetModal.vue';
const props = defineProps<{ resourceId: number; projectId?: number; name: string; html: string }>();
const open = ref(false),
  review = ref(false),
  selected = ref<number[]>([]);
watch(
  () => [props.html, props.resourceId],
  () => {
    selected.value = [];
    review.value = false;
    open.value = false;
  },
);
const tables = computed(() => {
  const template = document.createElement('template');
  template.innerHTML = props.html;
  return Array.from(template.content.querySelectorAll('table')).map((table, i) => {
    const cells = Array.from(table.rows).map((row) => Array.from(row.cells));
    const [headers = [], ...rows] = cells.map((row) =>
      row.map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    const valid =
      !table.querySelector('table') &&
      !table.parentElement?.closest('table') &&
      rows.length > 0 &&
      headers.length > 0 &&
      headers.every(Boolean) &&
      new Set(headers).size === headers.length &&
      cells.every((r) => r.length === headers.length && r.every((c) => c.rowSpan === 1 && c.colSpan === 1));
    return { index: i + 1, valid, headers, rows };
  });
});
const picked = computed(() => tables.value.filter((t) => selected.value.includes(t.index)));
const incompatible = (headers: string[]) =>
  !!picked.value.length && JSON.stringify(headers) !== JSON.stringify(picked.value[0].headers);
const data = computed(() => ({
  headers: picked.value[0]?.headers || [],
  rows: picked.value.flatMap((t) => t.rows),
  tablePos: { from: 0, to: 0 },
}));
</script>
