<template>
  <span :title="name" :aria-label="name" class="flex min-w-0 items-center">
    <span class="truncate">{{ name.slice(0, -tail.length || undefined) }}</span><span
      class="shrink-0 whitespace-pre"
      >{{ tail }}</span
    >
  </span>
</template>
<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ name: string }>();
const tail = computed(() => (props.name.length > 16 ? props.name.slice(-8) : ''));
</script>
