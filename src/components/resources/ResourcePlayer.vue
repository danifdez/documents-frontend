<template>
  <component
    :is="video ? 'video' : 'audio'"
    ref="media"
    class="w-full"
    controls
    preload="metadata"
    :src="src"
    @loadedmetadata="restore"
    @pause="remember"
    @ended="clear"
    @timeupdate="checkpoint"
  />
</template>
<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { workspaceKey } from '../../services/workspaceScope';
import { useAuthStore } from '../../store/authStore';
const props = defineProps<{ resourceId: string | number; src: string; video?: boolean }>();
const emit = defineEmits<{ position: [seconds: number] }>();
let pending: number | undefined;
function seek(time: number) {
  if (!Number.isFinite(time) || time < 0) return;
  const el = media.value;
  if (!el?.readyState) {
    pending = time;
    return;
  }
  el.currentTime = Math.min(time, el.duration || time);
  emit('position', el.currentTime);
}
defineExpose({ seek });
const media = ref<HTMLMediaElement>();
const key = workspaceKey('playback-' + (useAuthStore().user?.id ?? 'local') + '-' + props.resourceId);
let last = 0;
function restore() {
  const el = media.value;
  if (!el) return;
  if (pending !== undefined) {
    const time = pending;
    pending = undefined;
    seek(time);
    return;
  }
  try {
    const position = Number(localStorage.getItem(key));
    if (position > 0 && position < el.duration) seek(position);
  } catch {
    /* Playback is available without storage. */
  }
}
function checkpoint() {
  if (media.value) emit('position', media.value.currentTime);
  if (media.value && Math.abs(last - media.value.currentTime) >= 5) remember();
}
function clear() {
  try {
    localStorage.removeItem(key);
  } catch {
    /* Optional preference. */
  }
}
function remember() {
  const el = media.value;
  if (!el || !el.readyState) return;
  if (el.ended || el.currentTime === 0) return clear();
  last = el.currentTime;
  try {
    localStorage.setItem(key, String(last));
  } catch {
    /* Optional preference. */
  }
}
onBeforeUnmount(remember);
</script>
