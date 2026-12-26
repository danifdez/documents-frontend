<template>
  <button
    type="button"
    class="icon-control"
    :class="{ 'is-active': active }"
    :title="reason || label"
    :aria-label="label"
    :aria-description="reason"
    :aria-disabled="reason ? 'true' : undefined"
    @click="!reason && emit('click', $event)"
  >
    <AppIcon :name="icon" />
  </button>
</template>
<script setup lang="ts">
import AppIcon, { type IconName } from './AppIcon.vue';
defineProps<{ icon: IconName; label: string; active?: boolean; reason?: string }>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();
</script>
