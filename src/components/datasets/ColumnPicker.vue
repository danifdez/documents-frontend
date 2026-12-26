<template>
  <div ref="host" class="relative text-xs" @keydown.esc.stop="close" @focusout="leave">
    <button ref="toggle" type="button" class="btn-secondary" :aria-expanded="open" @click="open = !open">
      Columns · {{ visibleCount }}/{{ fields.length }}
    </button>
    <div
      v-if="open"
      role="group"
      aria-label="Visible columns"
      class="absolute right-0 top-full mt-1 z-30 w-60 rounded-lg bg-surface-elevated shadow-lg border border-border p-2"
    >
      <div class="flex items-center justify-between p-1">
        <span class="font-medium">Visible columns</span>
        <button
          type="button"
          class="text-accent disabled:opacity-50"
          :disabled="visibleCount === fields.length"
          @click="hidden = []"
        >
          Show all
        </button>
      </div>
      <div class="max-h-60 overflow-y-auto">
        <label
          v-for="field in fields"
          :key="field.key"
          class="flex items-center gap-2 p-2 rounded hover:bg-surface-hover"
        >
          <input
            type="checkbox"
            class="accent-accent"
            :checked="!hidden.includes(field.key)"
            :disabled="visibleCount <= 1 && !hidden.includes(field.key)"
            @change="change(field.key)"
          />
          <span class="truncate" :title="field.name">{{ field.name }}</span>
        </label>
      </div>
      <p class="p-1 text-text-muted">Only affects this table. Exports include all columns.</p>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
const props = defineProps<{ fields: { key: string; name: string }[] }>();
const hidden = defineModel<string[]>({ required: true });
const visibleCount = computed(() => props.fields.filter((f) => !hidden.value.includes(f.key)).length);
const open = ref(false);
const host = ref<HTMLElement>();
const toggle = ref<HTMLButtonElement>();
function change(key: string) {
  if (hidden.value.includes(key)) hidden.value = hidden.value.filter((k) => k !== key);
  else if (visibleCount.value > 1) hidden.value = [...hidden.value, key];
}
function leave(event: FocusEvent) {
  if (!host.value?.contains(event.relatedTarget as Node | null)) open.value = false;
}
function close() {
  open.value = false;
  toggle.value?.focus();
}
</script>
