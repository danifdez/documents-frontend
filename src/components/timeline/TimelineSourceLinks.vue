<template>
  <div v-if="event.resourceId || event.docId" class="flex flex-wrap gap-3 text-xs text-accent">
    <button v-if="event.resourceId" type="button" @click="visit('/resource/' + event.resourceId)">Open resource</button>
    <button v-if="event.docId" type="button" @click="visit('/document/' + event.docId)">Open document</button>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { usePane } from '../../composables/useWorkbench';
import type { TimelineEvent } from '../../types/timeline';

defineProps<{ event: TimelineEvent }>();
const pane = usePane();
const router = useRouter();
function visit(path: string) {
  if (pane) return pane.beside(path);
  return router.push(path);
}
</script>
