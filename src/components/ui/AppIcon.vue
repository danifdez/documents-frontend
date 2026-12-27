<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    width="19"
    height="19"
    class="shrink-0"
  >
    <path :d="paths[name]" />
  </svg>
</template>
<script lang="ts">
import { paths, type IconName } from './appIconPaths';

export type { IconName } from './appIconPaths';
</script>
<script setup lang="ts">
defineProps<{ name: IconName }>();
</script>
