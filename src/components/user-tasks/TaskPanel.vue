<template>
    <Teleport to="body">
        <!-- Backdrop -->
        <Transition name="fade">
            <button type="button" v-if="modelValue" class="text-left fixed inset-x-0 bottom-0 top-[56px] z-40 bg-transparent" @click="close"
                aria-label="Dismiss overlay"
                @keydown.esc.stop="close"></button>
        </Transition>

        <!-- Panel -->
        <Transition name="slide-up">
            <div v-if="modelValue"
                class="fixed tool-surface z-50 flex flex-col bg-surface-elevated rounded-2xl border border-border shadow-2xl overflow-hidden">

                <!-- Header -->
                <div class="flex items-center justify-between px-4 py-3 border-b border-border">
                    <div class="flex items-center gap-3">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-accent" fill="none"
                            aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
                            <path stroke-linecap="round" stroke-linejoin="round"
                                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        <h2 class="text-base font-semibold text-text-primary tracking-tight">Tasks</h2>
                        <span v-if="pendingCount > 0"
                            class="text-xs font-medium text-accent bg-accent/10 rounded-full px-2.5 py-0.5 leading-none">
                            {{ pendingCount }}
                        </span>
                    </div>
                    <button aria-label="Close tasks" @click="close"
                        class="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer">
                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div class="mx-4 mt-2 text-sm">
                    <select v-if="project" aria-label="Task scope" class="workspace-filter w-full" v-model="scope" :disabled="clearing">
                        <option :value="project.id">{{ project.name }}</option>
                        <option :value="null">Entire workspace</option>
                    </select>
                    <span v-else class="text-text-muted">Entire workspace</span>
                    <p v-if="clearError" role="alert" class="text-red-600 mt-2">{{ clearError }}</p>
                </div>
                <!-- Task list -->
                <div class="flex-1 overflow-y-auto px-4 py-4">
                    <!-- Pending tasks -->
                    <div v-for="(task, index) in pendingTasks" :key="task.id" class="rounded-xl">
                        <div
                            class="group flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-surface-hover transition-colors">
                            <button aria-label="Mark task as complete" @click="toggleTask(task)"
                                class="shrink-0 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-200 cursor-pointer border-border-light hover:border-accent">
                            </button>
                            <input aria-label="Task title" :ref="el => setInputRef(el, index)" :value="task.title" type="text"
                                class="flex-1 min-w-0 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted"
                                @focus="expandedTask = task.id" @blur="saveTitle(task, $event)"
                                @keydown.enter="handleEnter($event)"
                                @keydown.backspace="handleBackspace(task, index, $event)"
                                @keydown.up.prevent="focusInput(index - 1)"
                                @keydown.down.prevent="focusInput(index + 1)" @keydown.esc="close" />
                            <button type="button" v-if="task.reminderAt"
                                class="shrink-0 text-[13px] cursor-pointer"
                                :aria-label="`Reminder: ${formatLocal(task.reminderAt)}`"
                                :title="`Reminder · ${formatLocal(task.reminderAt)}`"
                                @click.stop="expandedTask = task.id">🔔</button>
                            <button aria-label="Delete task" @click="removeTask(task)"
                                class="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none"
                                    viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <!-- Description + reminder (expanded) -->
                        <div v-if="expandedTask === task.id" class="pl-[52px] pr-4 pb-3 space-y-2">
                            <textarea aria-label="Task note" :value="task.description || ''" rows="2" placeholder="Add a note..."
                                class="w-full bg-surface rounded-2xl border border-border text-sm text-text-secondary outline-none px-4 py-2.5 resize-none placeholder:text-text-muted focus:ring-1 focus:ring-accent/20 focus:border-accent transition-all"
                                @blur="saveDescription(task, $event)" @keydown.esc="close"></textarea>
                            <div class="flex flex-wrap items-center gap-2">
                                <label :for="`${formId}-task-reminder-${task.id}`" class="text-[11px] text-text-muted">Remind me at</label>
                                <input :id="`${formId}-task-reminder-${task.id}`" :value="toLocalInput(task.reminderAt)" type="datetime-local"
                                    class="bg-surface rounded-md border border-border text-xs px-2 py-1"
                                    @change="saveReminder(task, $event)" />
                                <button v-if="task.reminderAt" type="button"
                                    class="text-[11px] text-text-muted hover:text-text-primary"
                                    @click="clearReminder(task)">clear</button>
                                <span v-if="reminderError === task.id" class="text-[11px] text-red-500">
                                    Reminder must be in the future.
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- New task input -->
                    <div class="flex items-center gap-4 px-4 py-3 rounded-xl">
                        <div
                            class="shrink-0 w-5 h-5 rounded-md border-2 border-dashed border-border-light">
                        </div>
                        <input aria-label="New task title" ref="newTaskInput" v-model="newTitle" type="text" placeholder="Add a task..."
                            class="flex-1 min-w-0 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted"
                            @keydown.enter="addTask" @keydown.up.prevent="focusInput(pendingTasks.length - 1)"
                            @keydown.esc="close" @focus="expandedTask = null" />
                    </div>
                    <!-- Optional reminder for the new task -->
                    <div class="flex items-center gap-2 pl-[52px] pr-4 pb-2">
                        <label :for="`${formId}-new-reminder-at`" class="text-[11px] text-text-muted">Remind me at</label>
                        <input :id="`${formId}-new-reminder-at`" v-model="newReminderAt" type="datetime-local"
                            class="bg-surface rounded-md border border-border text-xs px-2 py-1" />
                        <button v-if="newReminderAt" type="button"
                            class="text-[11px] text-text-muted hover:text-text-primary"
                            @click="newReminderAt = ''">clear</button>
                        <span v-if="newReminderError" class="text-[11px] text-red-500">
                            Reminder must be in the future.
                        </span>
                    </div>

                    <!-- Completed section -->
                    <div v-if="completedTasks.length > 0" class="mt-4 pt-4 border-t border-border">
                        <div class="flex items-center justify-between">
                            <button @click="showCompleted = !showCompleted"
                                class="flex items-center gap-2.5 px-4 py-2 text-sm text-text-muted hover:text-text-secondary transition-colors cursor-pointer">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 transition-transform duration-200"
                                    :class="{ 'rotate-90': showCompleted }" viewBox="0 0 20 20" fill="currentColor">
                                    <path fill-rule="evenodd"
                                        d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                                        clip-rule="evenodd" />
                                </svg>
                                Completed ({{ completedTasks.length }})
                            </button>
                            <button @click="requestClear" :disabled="clearing"
                                class="px-3 py-1 text-[11px] font-medium text-red-500 hover:bg-red-500/10 rounded-md transition-colors cursor-pointer">
                                Clear completed
                            </button>
                        </div>
                        <template v-if="showCompleted">
                            <div v-for="task in completedTasks" :key="task.id"
                                class="group flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-surface-hover transition-colors">
                                <button aria-label="Mark task as incomplete" @click="toggleTask(task)"
                                    class="shrink-0 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-200 cursor-pointer border-emerald-500 bg-emerald-500 text-white">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" viewBox="0 0 20 20"
                                        fill="currentColor">
                                        <path fill-rule="evenodd"
                                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                            clip-rule="evenodd" />
                                    </svg>
                                </button>
                                <span class="flex-1 text-[15px] text-text-muted line-through truncate">{{ task.title
                                    }}</span>
                                <button aria-label="Delete task" @click="removeTask(task)"
                                    class="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none"
                                        viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                        <path stroke-linecap="round" stroke-linejoin="round"
                                            d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </template>
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
    <ConfirmModal :is-open="!!confirmation" title="Clear completed tasks?"
        :message="'Delete ' + (confirmation?.ids.length ?? 0) + (confirmation?.ids.length === 1 ? ' completed task from ' : ' completed tasks from ') + scopeName + '? This cannot be undone.'"
        confirm-text="Delete completed" confirm-variant="danger" @cancel="confirmation = null" @confirm="clearCompleted" />
</template>

<script setup lang="ts">
import ConfirmModal from '../ui/ConfirmModal.vue';
import { useId, ref, computed, watch, nextTick, type ComponentPublicInstance } from 'vue';
import { useUserTasks } from '../../services/user-tasks/useUserTasks';
import type { UserTask } from '../../types/UserTask';

const formId = useId();

const props = defineProps<{ modelValue: boolean; project?: { id: number; name: string } | null }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

const { tasks: allTasks, loadTasks, removeCompleted, createTask, updateTask, deleteTask } = useUserTasks();

const newTitle = ref('');
const newReminderAt = ref('');
const newReminderError = ref(false);
const reminderError = ref<number | null>(null);
const newTaskInput = ref<HTMLInputElement | null>(null);
const inputRefs = ref<(HTMLInputElement | null)[]>([]);
const showCompleted = ref(false);
const expandedTask = ref<number | null>(null);

function formatLocal(iso: string | null | undefined): string {
    if (!iso) return '';
    try {
        return new Date(iso).toLocaleString();
    } catch {
        return iso;
    }
}

function toLocalInput(iso: string | null | undefined): string {
    // `datetime-local` expects "YYYY-MM-DDTHH:MM" in local time.
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const offsetMs = d.getTimezoneOffset() * 60_000;
    return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

const scope = ref<number | null>(null);
const scopeName = computed(() => scope.value === null ? 'the entire workspace' : props.project?.name);
const confirmation = ref<{ ids: number[]; scope: number | null } | null>(null);
const clearing = ref(false);
const clearError = ref('');
watch([() => props.project?.id, () => props.modelValue], () => {
    scope.value = props.project?.id ?? null;
    confirmation.value = null;
    clearError.value = '';
}, { immediate: true, flush: 'sync' });
watch(scope, () => { confirmation.value = null; clearError.value = ''; }, { flush: 'sync' });
const scopedTasks = computed(() => allTasks.value.filter(t => scope.value === null || t.project?.id === scope.value));
const pendingTasks = computed(() => scopedTasks.value.filter(t => t.status !== 'completed'));
const completedTasks = computed(() => scopedTasks.value.filter(t => t.status === 'completed'));
const pendingCount = computed(() => pendingTasks.value.length);

const close = () => emit('update:modelValue', false);

watch(() => props.modelValue, async (open) => {
    if (open) {
        await loadTasks();
        await nextTick();
        newTaskInput.value?.focus();
    } else {
        expandedTask.value = null;
    }
});

const setInputRef = (el: Element | ComponentPublicInstance | null, index: number) => {
    inputRefs.value[index] = el instanceof HTMLInputElement ? el : null;
};

const focusInput = (index: number) => {
    if (index < 0 || index >= pendingTasks.value.length) {
        newTaskInput.value?.focus();
        return;
    }
    inputRefs.value[index]?.focus();
};

const addTask = async () => {
    const title = newTitle.value.trim();
    if (!title) return;
    let reminderAt: string | undefined;
    if (newReminderAt.value) {
        // datetime-local emits naive local time; the browser interprets it as
        // local and toISOString() converts to UTC.
        const parsed = new Date(newReminderAt.value);
        if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
            newReminderError.value = true;
            return;
        }
        reminderAt = parsed.toISOString();
    }
    newReminderError.value = false;
    newTitle.value = '';
    newReminderAt.value = '';
    const payload: { title: string; reminderAt?: string; projectId?: number } = { title };
    if (scope.value !== null) payload.projectId = scope.value;
    if (reminderAt) payload.reminderAt = reminderAt;
    await createTask(payload);
    await loadTasks();
    await nextTick();
    newTaskInput.value?.focus();
};

const saveReminder = async (task: UserTask, event: Event) => {
    const raw = (event.target as HTMLInputElement).value;
    if (!raw) {
        await clearReminder(task);
        return;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        reminderError.value = task.id;
        return;
    }
    reminderError.value = null;
    await updateTask(task.id, { reminderAt: parsed.toISOString() });
    await loadTasks();
};

const clearReminder = async (task: UserTask) => {
    reminderError.value = null;
    await updateTask(task.id, { reminderAt: null });
    await loadTasks();
};

const saveTitle = async (task: UserTask, event: Event) => {
    const value = (event.target as HTMLInputElement).value.trim();
    if (!value) {
        await deleteTask(task.id);
        await loadTasks();
        return;
    }
    if (value !== task.title) {
        await updateTask(task.id, { title: value });
        await loadTasks();
    }
};

const saveDescription = async (task: UserTask, event: Event) => {
    const value = (event.target as HTMLTextAreaElement).value.trim();
    const current = task.description || '';
    if (value !== current) {
        await updateTask(task.id, { description: value || null });
        await loadTasks();
    }
};

const toggleTask = async (task: UserTask) => {
    const status = task.status === 'completed' ? 'pending' : 'completed';
    await updateTask(task.id, { status });
    await loadTasks();
};

const handleEnter = async (event: Event) => {
    (event.target as HTMLInputElement).blur();
    await nextTick();
    newTaskInput.value?.focus();
};

const handleBackspace = async (task: UserTask, index: number, event: KeyboardEvent) => {
    const input = event.target as HTMLInputElement;
    if (input.value === '') {
        event.preventDefault();
        await deleteTask(task.id);
        await loadTasks();
        await nextTick();
        focusInput(index - 1);
    }
};

const removeTask = async (task: UserTask) => {
    await deleteTask(task.id);
    await loadTasks();
};

function requestClear() {
    if (clearing.value || !completedTasks.value.length) return;
    confirmation.value = { ids: completedTasks.value.map(t => t.id), scope: scope.value };
}
async function clearCompleted() {
    const snapshot = confirmation.value;
    if (!snapshot || snapshot.scope !== scope.value || clearing.value) return;
    confirmation.value = null;
    clearing.value = true;
    clearError.value = '';
    let remaining = snapshot.ids.length;
    try {
        for (const id of snapshot.ids) {
            if (!props.modelValue || scope.value !== snapshot.scope) break;
            try {
                if (await removeCompleted(id, snapshot.scope)) remaining--;
            } catch { /* Leave failed rows available for a reviewed retry. */ }
        }
        await loadTasks();
        if (remaining) clearError.value = remaining + (remaining === 1 ? ' task was' : ' tasks were') + ' skipped or could not be deleted. Review the list.';
    } catch {
        clearError.value = 'Could not refresh tasks. Reopen this panel to check the result.';
    } finally {
        clearing.value = false;
    }
}
</script>

<style scoped>
.slide-up-enter-active,
.slide-up-leave-active {
    transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.25s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
    transform: translateY(1rem);
    opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
    transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
    opacity: 0;
}
</style>
