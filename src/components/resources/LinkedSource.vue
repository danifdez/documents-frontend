<template>
  <aside
    class="linked-source border-l border-border flex flex-col bg-surface-elevated min-h-0"
    aria-label="Source preview"
    @keydown.esc="emit('close')"
  >
    <div class="flex items-center px-3 py-1 border-b border-border gap-2 text-xs">
      <strong class="truncate flex-1">{{ resource?.name || 'Source' }}</strong>
      <router-link :to="{path: '/resource/' + id, query: page ? { page: String(page) } : {}}" class="text-accent">Open resource</router-link>
      <button ref="closeButton" class="icon-control" aria-label="Close preview" @click="emit('close')">
        ×
      </button>
    </div>
    <div v-if="failed" class="p-4 text-sm" role="alert">
      Could not load this source.
      <button class="btn-secondary" @click="load">Retry</button>
    </div>
    <ResourceMediaPreview
      v-else-if="resource"
      :key="id"
      class="min-h-0 flex-1 overflow-auto"
      :resource-id="id"
      :page="page"
      :quote="quote"
      :original-name="resource.originalName || resource.name"
      :base-url="api.defaults.baseURL || ''"
      :is-html="false"
      :is-pdf="mime === 'application/pdf'"
      :is-audio="mime.startsWith('audio/')"
      :is-video="mime.startsWith('video/')"
      :is-image="mime.startsWith('image/')"
    />
    <p v-else role="status" class="p-4 text-sm text-text-muted">Loading source…</p>
  </aside>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Resource } from '../../services/resources/useResource';
import api from '../../services/api';
import ResourceMediaPreview from './ResourceMediaPreview.vue';
const props = defineProps<{ id: number; page?: number; quote?: string }>();
const emit = defineEmits<{ close: [] }>();
const resource = ref<Resource>();
const mime = computed(() => resource.value?.mimeType?.toLowerCase().split(';')[0] || '');
const failed = ref(false);
const closeButton = ref<HTMLButtonElement>();
const previous = document.activeElement as HTMLElement | null;
let request: AbortController | undefined;
async function load() {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  resource.value = undefined;
  failed.value = false;
  try {
    const { data } = await api.get<Resource>('/resources/' + props.id, { signal: controller.signal });
    if (!controller.signal.aborted) resource.value = data;
  } catch {
    if (!controller.signal.aborted) failed.value = true;
  }
}
watch(() => props.id, load, { immediate: true });
onMounted(() => closeButton.value?.focus());
onBeforeUnmount(() => {
  request?.abort();
  previous?.focus();
});
</script>
<style scoped>
.linked-source {
  width: min(42%, 56rem);
  flex-shrink: 0;
}
@media (max-width: 1150px) {
  .linked-source {
    position: fixed;
    inset: 3.5rem 0 0 auto;
    z-index: 35;
    width: min(42rem, 100vw);
    box-shadow: 0 12px 40px #0003;
  }
}
</style>
