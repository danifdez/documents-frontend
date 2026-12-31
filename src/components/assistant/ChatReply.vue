<template>
  <div v-if="content" class="[overflow-wrap:anywhere]" :class="warning ? 'result flex gap-2' : ''">
    <AppIcon v-if="warning" name="check" class="text-emerald-600 dark:text-emerald-400" />
    <div class="min-w-0">
      <strong v-if="warning" class="text-sm">Partial response</strong>
      <p v-if="unavailable.length" class="text-xs text-text-muted">
        This result reflects the earlier sources. A retry will not update it.
      </p>
      <MarkdownContent :text="content" />
    </div>
  </div>
  <div v-if="warning" role="status" class="result mt-2 flex gap-2">
    <AppIcon name="warning" class="text-amber-600 dark:text-amber-400" />
    <div class="min-w-0 flex-1 text-sm">
      <strong>{{ unavailable.length ? 'Source unavailable' : 'Could not complete the response' }}</strong>
      <p class="mt-1 break-words">{{ warning }}</p>
      <ReplyActions v-if="retry" :conversation="conversation" :reply="content" :retry="retry"
        :missing="unavailable" />
    </div>
  </div>
  <ReplyActions v-else-if="latest" :conversation="conversation" :reply="content" />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { AssistantMessageEvent } from '../../types/Assistant';
import AppIcon from '../ui/AppIcon.vue';
import MarkdownContent from './MarkdownContent.vue';
import ReplyActions from './ReplyActions.vue';

const props = defineProps<{
  content: string;
  error: string | null;
  event: AssistantMessageEvent | null;
  conversation: string;
  latest: boolean;
  retry?: string;
}>();
const unavailable = computed(() => {
  const names = props.event?.filenames;
  return props.event?.kind === 'source_unavailable' && Array.isArray(names)
    ? names.filter((name): name is string => typeof name === 'string' && !!name)
    : [];
});
const warning = computed(() => props.error || (unavailable.value.length
  ? 'Could not open ' + unavailable.value.join(', ') + '.'
  : ''));
</script>

<style scoped>
.result { border: 1px solid var(--color-border); border-radius: 9px; padding: 12px; }
</style>
