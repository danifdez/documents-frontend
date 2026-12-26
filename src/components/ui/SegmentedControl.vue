<template>
  <div :class="vertical ? 'flex md:flex-col gap-1 overflow-auto' : 'inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1'">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="modelValue === option.value"
      class="text-left whitespace-nowrap min-h-8 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer"
      :class="modelValue === option.value
        ? 'bg-surface-elevated text-text-primary shadow-sm ring-1 ring-border/70'
        : 'text-text-muted hover:bg-surface-hover hover:text-text-secondary'"
      @click="$emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  vertical?: boolean;
  modelValue: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>
