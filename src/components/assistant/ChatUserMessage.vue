<template>
  <div class="min-w-0 text-sm leading-relaxed break-words">
    <div v-if="message.text" class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ message.text }}</div>
    <details v-for="(source, i) in message.sources" :key="i" class="mt-1.5 border border-border bg-surface-elevated rounded-md px-2 py-1.5 text-xs">
      <summary class="cursor-pointer font-medium break-words">Source · {{ source.name }}</summary>
      <router-link v-if="source.path" class="inline-block text-accent mt-1" :to="source.path">Open source</router-link>
      <div class="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap leading-relaxed select-text"
        tabindex="0" :aria-label="source.name">{{ source.content }}</div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { readChatMessage } from '../../composables/useChatSources';

const props = defineProps<{ content: string }>();
const message = computed(() => readChatMessage(props.content));
</script>
