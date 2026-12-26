<template>
  <AppIcon :name="kind" :class="active ? 'text-white' : color" />
</template>
<script setup lang="ts">
import { computed } from 'vue';
import AppIcon, { type IconName } from './AppIcon.vue';
const props = defineProps<{ icon: IconName; name: string; mime?: string; active?: boolean }>();
const kind = computed<IconName>(() => {
  if (props.icon !== 'resource') return props.icon;
  const mime = props.mime?.split('/')[0];
  if (mime === 'audio' || mime === 'video' || mime === 'image') return mime;
  const file = props.name.toLowerCase();
  if (props.mime === 'application/pdf' || file.endsWith('.pdf')) return 'pdf';
  if (/\.(png|jpe?g|webp|svg|gif|bmp)$/.test(file)) return 'image';
  if (/\.(mp3|wav|m4a|ogg|flac)$/.test(file)) return 'audio';
  if (/\.(mp4|mov|webm|mkv)$/.test(file)) return 'video';
  if (/\.(html?|mhtml)$/.test(file)) return 'web';
  return 'resource';
});
const color = computed(() => {
  switch (kind.value) {
    case 'image':
    case 'dataset':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'pdf':
      return 'text-red-600 dark:text-red-400';
    case 'audio':
    case 'video':
      return 'text-violet-600 dark:text-violet-400';
    case 'timeline':
      return 'text-amber-600 dark:text-amber-400';
    default:
      return 'text-accent';
  }
});
</script>
