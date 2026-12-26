<template>
  <div class="list-tools" :class="{ '!my-0': compact }">
    <component :is="heading || 'h2'" v-if="title" class="min-w-0 truncate text-xl font-semibold"
      >{{ title }} <small class="text-text-muted text-sm font-normal">{{ count }}</small></component
    >
    <div
      class="inline-flex min-w-0 items-center gap-2 ml-auto rounded-md border border-border bg-surface-elevated px-2"
    >
      <AppIcon name="search" class="text-text-muted" />
      <input
        type="search"
        :placeholder="placeholder"
        :aria-label="placeholder"
        v-model="query"
        class="bg-transparent min-w-0 h-8 w-full"
      />
      <button
        v-if="query"
        type="button"
        class="icon-control"
        :aria-label="clearLabel || 'Clear search'"
        @click="query = ''"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <slot />
  </div>
</template>
<script setup lang="ts">
import AppIcon from './AppIcon.vue';
defineProps<{
  clearLabel?: string;
  compact?: boolean;
  heading?: 'h1' | 'h2';
  title?: string;
  count?: number;
  placeholder: string;
}>();
const query = defineModel<string>({ default: '' });
</script>
