<template>
  <section class="shrink-0 text-sm text-text-primary py-1">
    <div role="status" class="flex items-center gap-2 font-semibold">
      <span class="size-4 rounded-full border-2 border-accent border-l-transparent motion-safe:animate-spin" />
      {{ stopping ? 'Waiting for cancellation' : executionProgressLabel(progress) }}
    </div>
    <ol v-if="delegating || children.length" class="mt-3 ml-2 border-l border-border space-y-3 pl-5 text-xs">
      <li class="relative">
        <AppIcon name="check" class="marker text-emerald-600 dark:text-emerald-400" />
        Request submitted
      </li>
      <li v-for="(child, i) in children" :key="child.executionId" class="relative">
        <AppIcon v-if="child.status === 'completed'" name="check" class="marker text-emerald-600 dark:text-emerald-400" />
        <AppIcon v-else-if="['failed','cancelled'].includes(child.status)" name="warning" class="marker text-amber-600 dark:text-amber-400" />
        <span v-else class="marker rounded-full border-2 border-accent border-l-transparent motion-safe:animate-spin" />
        <span class="bg-accent-subtle text-accent-dark rounded px-1.5 py-0.5">Delegated task{{ children.length > 1 ? ' ' + (i + 1) : '' }}</span>
        <span class="ml-2 capitalize">{{ child.status.replaceAll('_', ' ') }}</span>
        <p v-if="child.objective" class="mt-1 break-words text-text-secondary">{{ child.objective }}</p>
      </li>
      <li v-if="!children.length" class="relative">Delegated task</li>
      <li class="relative text-text-secondary">
        <span class="marker rounded-full border-2" :class="delegating ? 'border-border' : 'border-accent'" />
        Prepare response
      </li>
    </ol>
    <div class="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs">
      <span class="flex items-center gap-2 tabular-nums"><AppIcon name="clock" class="size-4" />{{ elapsed }}</span>
      <button type="button" class="btn-secondary text-accent" :disabled="stopping" @click="$emit('stop')">
        <AppIcon name="stop" class="size-3.5" />{{ stopping ? 'Stopping…' : 'Stop' }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { executionProgressLabel, type ExecutionProgress } from '../../services/executions/useExecutionProgress';
import AppIcon from '../ui/AppIcon.vue';

const props = defineProps<{ progress: ExecutionProgress | null; stopping: boolean }>();
defineEmits<{ stop: [] }>();
const children = computed(() => props.progress?.runtime.delegations ?? []);
const delegating = computed(() => props.progress?.runtime.activeSteps.some(s => s.taskType === 'agents.delegate' && s.stepStatus !== 'result_received'));
const now = ref(Date.now());
const started = ref(now.value);
watch(() => props.progress?.runtime.elapsedMs, ms => {
  if (ms === undefined) return;
  now.value = Date.now();
  started.value = now.value - ms;
}, { immediate: true });
const timer = setInterval(() => { now.value = Date.now(); }, 1000);
onUnmounted(() => clearInterval(timer));
const elapsed = computed(() => {
  const seconds = Math.max(0, Math.floor((now.value - started.value) / 1000));
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
});
</script>

<style scoped>
.marker { position: absolute; left: -29px; width: 17px; height: 17px; background: var(--color-surface-elevated); }
</style>
