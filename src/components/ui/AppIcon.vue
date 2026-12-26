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
const paths = {
  edit: 'M15 5l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15Z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  stop: 'M5 5h14v14H5Z',
  check: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 6-6',
  warning: 'M12 3 2 21h20L12 3ZM12 10v4M12 17v.2',
  home: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
  folder: 'M3 19V5h7l2 3h9v11H3Z M7 12h5',
  book: 'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  graph:
    'M4 12l13-7M4 12l13 7 M7 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  dataset: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  library: 'M4 4v16M8 4v16M12 4v16M16 5l5 14',
  calendar: 'M3 5h18v16H3ZM3 10h18M8 3v4M16 3v4M8 15h1M14 15h1',
  tasks: 'M4 4h16v16H4ZM8 12l3 3 5-6',
  notes: 'M4 4h16v11l-5 5H4ZM15 20v-5h5M8 9h8M8 13h3',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  assistant: 'M11 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9ZM19 2v5M16.5 4.5h5',
  cloud: 'M6 18a4 4 0 0 1-1-8 7 7 0 0 1 14 1 3.5 3.5 0 0 1-1 7H6ZM9 13l2 2 4-5',
  split: 'M3 4h18v16H3ZM12 4v16',
  sidebar: 'M3 4h18v16H3ZM16 4v16',
  plus: 'M12 4v16M4 12h16',
  close: 'M6 6l12 12M6 18 18 6',
  maximize: 'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
  document: 'M5 3h9l5 5v13H5ZM14 3v6h5M8 13h8M8 17h6',
  pdf:'M5 3h9l5 5v13H5ZM14 3v6h5M8 16q5-1 5-6-3 5 3 6',
  image:'M3 4h18v16H3ZM3 16l5-5 5 5 3-3 5 5M16 8a1 1 0 1 0 .1 0',
  audio:'M3 10v4M7 6v12M11 3v18M15 7v10M19 9v6M22 11v2',
  video:'M3 5h12v14H3ZM15 10l6-3v10l-6-3Z',
  web:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-7 9 0 18 7-9 0-18Z',
  resource: 'M20 11l-8 8a6 6 0 0 1-9-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
  canvas: 'M3 4h18v16H3ZM3 16l5-5 5 5 3-3 5 5M15 8h1',
  timeline: 'M2 12h20M6 5v14M12 9v6M18 5v14',
  more: 'M5 12h.2M12 12h.2M19 12h.2',
  location: 'M3 3h7v6H3ZM14 15h7v6h-7ZM6 9v9h8',
  arrow: 'M4 12h16M14 6l6 6-6 6',
} as const;
export type IconName = keyof typeof paths;
</script>
<script setup lang="ts">
defineProps<{ name: IconName }>();
</script>
