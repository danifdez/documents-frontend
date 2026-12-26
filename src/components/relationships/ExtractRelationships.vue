<template>
  <WorkspaceDialog label="Extract relationships" :busy="busy" :compact="single" @close="close">
    <h2 class="workflow-header px-5 py-4 font-semibold border-b border-border">Extract relationships</h2>
    <div class="workflow-fields p-5">
      <p class="text-sm text-text-secondary mb-3">
        Select sources with at least two confirmed entities. Extraction can replace existing relationships,
        including manual edits.
      </p>
      <div class="overflow-auto divide-y divide-border text-sm">
        <label v-for="resource in resources" :key="resource.id" class="flex items-center py-3 gap-3">
          <input
            v-if="!single"
            v-model="selected"
            type="checkbox"
            :value="resource.id"
            :disabled="busy || accepted.includes(resource.id)"
          />
          <span class="flex-1 truncate" :title="resource.name">{{ resource.name }}</span>
          <small v-if="accepted.includes(resource.id)" class="text-accent">Queued</small>
          <small v-else-if="failed.includes(resource.id)" class="text-red-600">Not queued</small>
          <small v-else class="text-text-muted">{{ counts.get(resource.id) || 0 }} visible links</small>
        </label>
      </div>
      <p v-if="!resources.length" class="text-sm text-text-muted">No sources available.</p>
      <p class="mt-3 text-xs" role="status">
        {{ selected.length }} selected · {{ accepted.length }} queued · {{ failed.length }} not queued
      </p>
      <p v-if="failed.length" class="text-xs mt-2">
        Check the content and confirmed entities before retrying. Queued sources will be skipped.
      </p>
    </div>
    <div class="workflow-footer flex justify-end px-5 py-4 border-t border-border">
      <button class="btn-secondary" :disabled="busy" @click="close">
        {{ accepted.length ? 'Done' : 'Cancel' }}
      </button>
      <button v-if="selected.length || !accepted.length" class="btn-primary" :disabled="busy || !selected.length" @click="queue">
        {{ busy ? 'Queuing…' : failed.length && selected.every(id => failed.includes(id)) ? 'Retry' : 'Extract from selection' }}
      </button>
    </div>
  </WorkspaceDialog>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ProjectResource, Relationship } from '../../services/relationships/useRelationships';
import api from '../../services/api';
import WorkspaceDialog from '../ui/WorkspaceDialog.vue';
const props = defineProps<{ single?: boolean; resources: ProjectResource[]; relationships: Relationship[] }>();
const emit = defineEmits<{ close: [] }>();
const busy = ref(false);
const selected = ref<number[]>(props.single ? props.resources.map(r => r.id) : []),
  accepted = ref<number[]>([]),
  failed = ref<number[]>([]);
const counts = computed(() => {
  const map = new Map<number, number>();
  for (const r of props.relationships)
    if (r.resource_id) map.set(r.resource_id, 1 + (map.get(r.resource_id) || 0));
  return map;
});
function close() {
  if (!busy.value) emit('close');
}
async function queue() {
  if (busy.value) return;
  busy.value = true;
  const ids = [...selected.value];
  failed.value = [];
  try {
    for (const id of ids) {
      if (accepted.value.includes(id)) continue;
      try {
        const { data } = await api.post('/relationships/resource/' + id + '/extract');
        if (!data?.executionId) throw new Error('Missing execution');
        accepted.value.push(id);
        selected.value = selected.value.filter((key) => key !== id);
      } catch {
        failed.value.push(id);
      }
    }
  } finally {
    busy.value = false;
  }
}
</script>
