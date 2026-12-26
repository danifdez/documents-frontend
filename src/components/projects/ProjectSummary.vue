<template>
  <aside class="summary" aria-label="Summary">
    <button v-if="!editing" class="block ml-auto text-xs text-text-secondary hover:text-accent" @click="customize">Customize summary</button>
    <div v-else class="text-sm" @keydown.esc="editing = false">
      <h2 class="text-lg font-semibold">Customize summary</h2>
      <p class="text-text-muted text-xs mb-3">{{ projectId ? 'Project' : 'Home' }} · Visibility and order</p>
      <div v-for="(part, i) in draftOrder" :key="part" class="flex items-center gap-2 py-3 border-b border-border">
        <button :disabled="!i" @click="move(i, -1)" :aria-label="'Move ' + part + ' up'" class="disabled:opacity-30">↑</button>
        <button :disabled="i === draftOrder.length-1" @click="move(i, 1)" :aria-label="'Move ' + part + ' down'" class="disabled:opacity-30">↓</button>
        <span>{{ part }}</span>
        <button role="switch" :aria-label="part" :aria-checked="!draftHidden.includes(part)"
          class="ml-auto w-9 rounded-full p-0.5" :class="draftHidden.includes(part) ? 'bg-text-muted' : 'bg-accent'"
          @click="toggle(part)">
          <span class="block size-4 rounded-full bg-white" :class="{ 'ml-auto': !draftHidden.includes(part) }" />
        </button>
      </div>
      <div class="flex gap-2 justify-end mt-4">
        <button class="btn-secondary" @click="editing=false">Cancel</button>
        <button class="btn-primary" @click="save">Save</button>
      </div>
    </div>
    <template v-for="part in editing ? [] : order" :key="part">
      <section v-if="!hidden.includes(part)">
        <slot v-if="part !== 'Tasks'" :name="part" />
        <template v-else>
          <div class="flex justify-between items-center">
            <h2 class="text-base font-semibold">Tasks</h2>
            <IconButton icon="plus" label="Open tasks" @click="showTaskPanel = true" />
          </div>
          <button v-if="failed" class="text-red-600" @click="reload">Tasks unavailable. Retry</button>
          <p v-else-if="!pending.length" class="text-text-muted py-3">No pending tasks</p>
          <label v-for="task in pending.slice(0, 5)" :key="task.id" class="flex items-center gap-3 py-2">
            <input type="checkbox" :checked="false" :disabled="busy" @change="complete(task.id, $event)" />
            <span class="truncate">{{ task.title }}</span>
          </label>
        </template>
      </section>
    </template>
  </aside>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useUserTasks } from '../../services/user-tasks/useUserTasks';
import { useTaskPanel } from '../../composables/useTaskPanel';
import { useAuthStore } from '../../store/authStore';
import { workspaceKey } from '../../services/workspaceScope';
import IconButton from '../ui/IconButton.vue';
const props = defineProps<{ projectId?: string | number }>();
const { showTaskPanel } = useTaskPanel();
const { tasks, loadTasks, loadTasksByProject, updateTask } = useUserTasks();
const pending = computed(() => tasks.value.filter((t) => t.status === 'pending'));
const busy = ref(false),
  failed = ref(false);
async function reload() {
  failed.value = false;
  try {
    await (props.projectId ? loadTasksByProject(props.projectId) : loadTasks());
  } catch {
    failed.value = true;
  }
}
watch(
  [showTaskPanel, () => props.projectId],
  () => {
    if (!showTaskPanel.value) void reload();
  },
  { immediate: true },
);
async function complete(id: number, e: Event) {
  const box = e.target as HTMLInputElement;
  busy.value = true;
  try {
    await updateTask(id, { status: 'completed' });
    await reload();
  } catch {
    box.checked = false;
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
const key = workspaceKey(
  'summary-' + (useAuthStore().user?.id ?? 'local') + '-' + (props.projectId || 'home'),
);
const order = ref(['Agenda', 'Tasks', 'Notes']);
const hidden = ref<string[]>([]);
try {
  const prefs = JSON.parse(localStorage.getItem(key) || 'null');
  if (
    prefs &&
    Array.isArray(prefs.order) &&
    prefs.order.length === 3 &&
    order.value.every((p) => prefs.order.includes(p))
  ) {
    order.value = prefs.order;
    hidden.value = Array.isArray(prefs.hidden) ? prefs.hidden : [];
  }
} catch {
  /* Discard malformed layout preferences. */
}
const editing = ref(false);
const draftOrder = ref<string[]>([]);
const draftHidden = ref<string[]>([]);
function customize() {
  draftOrder.value = [...order.value];
  draftHidden.value = [...hidden.value];
  editing.value = true;
}
function toggle(part: string) {
  const index = draftHidden.value.indexOf(part);
  if (index < 0) draftHidden.value.push(part);
  else draftHidden.value.splice(index, 1);
}
function move(i: number, by: number) {
  const [part] = draftOrder.value.splice(i, 1);
  draftOrder.value.splice(i + by, 0, part);
}
function save() {
  order.value = draftOrder.value;
  hidden.value = draftHidden.value;
  editing.value = false;
}
watch(
  [order, hidden],
  () => localStorage.setItem(key, JSON.stringify({ order: order.value, hidden: hidden.value })),
  { deep: true },
);
</script>
