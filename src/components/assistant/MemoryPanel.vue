<template>
    <Transition name="memory-panel">
        <aside v-if="show" class="memory-panel">
            <header class="flex items-center gap-2 px-4 py-3 border-b border-border shrink-0">
                <div class="flex-1 min-w-0">
                    <h3 class="text-sm font-semibold text-text-primary">Assistant memory</h3>
                    <p class="text-[11px] text-text-muted truncate">
                        {{ entries.length }} {{ entries.length === 1 ? 'memory' : 'memories' }} ·
                        selected when relevant
                    </p>
                </div>
                <button @click="$emit('update:show', false)"
                    class="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                    title="Close (Esc)">
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor" stroke-width="1.75">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </header>

            <div class="flex-1 min-h-0 overflow-y-auto px-4 py-3 flex flex-col gap-3">
                <p class="text-[11px] text-text-muted italic">
                    Only consented, relevant entries are selected for each turn.
                </p>

                <input v-if="entries.length || search" v-model="search" type="search" aria-label="Filter memories"
                    placeholder="Filter memories" class="workspace-filter w-full" />
                <p v-if="search && !visible.length" class="text-xs text-text-muted">No matching memories</p>
                <button v-if="!editing && assistantId" class="btn-secondary self-start" :disabled="memoryStore.loading" @click="editing = true">Add memory</button>
                <form v-if="editing" class="rounded-lg border border-border bg-surface-elevated p-3 grid gap-2 text-xs" @submit.prevent="remember">
                    <strong>{{ editId ? 'Edit memory' : 'Remember for future chats?' }}</strong>
                    <label>Type
                        <select v-model="kind" class="block w-full p-1.5 bg-surface border border-border rounded">
                            <option v-for="(label, value) in MEMORY_TYPE_LABEL" :key="value" :value="value">{{ label }}</option>
                        </select>
                    </label>
                    <label>Name
                        <input v-model.trim="name" required maxlength="120" class="block w-full p-1.5 bg-surface border border-border rounded" />
                    </label>
                    <label>Details
                        <textarea v-model="body" required maxlength="16000" rows="3" class="block w-full p-1.5 bg-surface border border-border rounded" />
                    </label>
                    <p class="text-text-secondary">Only this assistant can use it in future chats. You can forget it at any time.</p>
                    <p v-if="failure" role="alert">{{ failure }}</p>
                    <div class="flex flex-wrap gap-2 justify-end">
                        <button class="btn-secondary" type="button" :disabled="saving" @click="reset">Cancel</button>
                        <button class="btn-primary" :disabled="saving || !name || !body.trim()">{{ editId ? 'Save changes' : 'Remember' }}</button>
                    </div>
                </form>

                <div v-if="memoryStore.loading && entries.length === 0" class="flex justify-center py-6">
                    <LoadingSpinner size="sm" />
                </div>

                <p v-else-if="memoryStore.error" role="alert" class="text-xs text-text-secondary">{{ memoryStore.error }}</p>
                <div v-else-if="!editing && entries.length === 0"
                    class="text-xs text-text-muted italic text-center py-6 px-4">
                    No consented memories yet.
                </div>

                <div v-for="entry in visible" :key="entry.id"
                    class="rounded-lg border border-border bg-surface-elevated p-3 group">
                    <div class="flex items-start gap-2">
                        <span class="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded shrink-0"
                            :class="badgeClass(entry.type)">
                            {{ MEMORY_TYPE_LABEL[entry.type] }}
                        </span>
                        <div class="flex-1 min-w-0">
                            <div class="text-xs font-mono text-text-primary truncate">{{ entry.name }}</div>
                        </div>
                        <button v-if="!editing" class="text-xs text-accent" @click="edit(entry)">Edit</button>
                        <button :disabled="saving || editing" @click="handleRemove(entry.id, entry.name)" title="Forget"
                            class="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity text-[11px] text-text-muted hover:text-red-500 cursor-pointer">
                            Forget
                        </button>
                    </div>
                    <div class="mt-1.5 text-xs text-text-secondary whitespace-pre-wrap break-words">{{ entry.body }}</div>
                    <div class="mt-2 text-[10px] text-text-muted">
                        {{ entry.sourceKind === 'manual' ? 'Added by you' : 'Confirmed by you' }} · consent granted
                    </div>
                </div>
            </div>

            <footer v-if="entries.length > 0 && !search && !editing" class="border-t border-border px-4 py-2 shrink-0 flex justify-end">
                <button @click="handleClear"
                    class="text-[11px] text-text-muted hover:text-red-600 transition-colors cursor-pointer">
                    Clear all memory
                </button>
            </footer>
        </aside>
    </Transition>
</template>

<script setup lang="ts">
import { getErrorMessage, getResponseError } from '../../utils/errorDetails';
import { computed, ref, watch } from 'vue';
import LoadingSpinner from '../ui/LoadingSpinner.vue';
import { useAssistantMemoryStore } from '../../store/assistantMemoryStore';
import { MEMORY_TYPE_LABEL, type MemoryEntryType, type MemoryEntry } from '../../types/AssistantMemory';

const props = defineProps<{
    show: boolean;
    assistantId: number | null;
}>();

defineEmits<{
    (e: 'update:show', v: boolean): void;
}>();

const memoryStore = useAssistantMemoryStore();

const kind = ref<MemoryEntryType>('preference');
const name = ref('');
const body = ref('');
const editing = ref(false);
const saving = ref(false);
const failure = ref('');
const search = ref('');
const editId = ref<string | null>(null);
function edit(entry: MemoryEntry) {
    editId.value = entry.id;
    name.value = entry.name;
    kind.value = entry.type;
    body.value = entry.body;
    editing.value = true;
}
function reset() {
    editId.value = null;
    editing.value = false;
    name.value = body.value = failure.value = '';
    kind.value = 'preference';
}
async function remember() {
    const id = props.assistantId;
    if (!id || saving.value || !name.value || !body.value.trim()) return;
    saving.value = true;
    failure.value = '';
    try {
        const payload = { type: kind.value, name: name.value, body: body.value.trim() };
        if (editId.value) await memoryStore.update(id, editId.value, payload);
        else await memoryStore.add(id, payload);
        if (props.assistantId === id) reset();
    } catch (error) {
        if (props.assistantId === id) failure.value = getResponseError(error) || 'Could not save this memory.';
    } finally {
        saving.value = false;
    }
}

const entries = computed(() =>
    props.assistantId != null ? memoryStore.entriesFor(props.assistantId) : [],
);

const visible = computed(() => {
    const query = search.value.trim().toLocaleLowerCase();
    return entries.value.filter(entry => [entry.name, entry.body, entry.type,
        entry.sourceKind === 'manual' ? 'Added by you' : 'Confirmed by you',
    ].some(value => value.toLocaleLowerCase().includes(query)));
});

watch(
    () => [props.show, props.assistantId] as const,
    async ([show, id]) => {
        search.value = '';
        reset();
        if (show && id != null) {
            await memoryStore.load(id);
        }
    },
    { immediate: true },
);

async function handleRemove(id: string, name: string) {
    if (!props.assistantId) return;
    if (!confirm(`Forget "${name}"?\nThe assistant will lose this information.`)) return;
    try {
        await memoryStore.remove(props.assistantId, id);
    } catch (e: unknown) {
        alert(getResponseError(e) || getErrorMessage(e) || 'Error forgetting memory');
    }
}

async function handleClear() {
    if (!props.assistantId) return;
    if (!confirm('Clear all memory?\nThis action cannot be undone.')) return;
    try {
        await memoryStore.clear(props.assistantId);
    } catch (e: unknown) {
        alert(getResponseError(e) || getErrorMessage(e) || 'Error clearing memory');
    }
}

function badgeClass(type: MemoryEntryType): string {
    switch (type) {
        case 'fact':
            return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
        case 'episode':
            return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        case 'preference':
            return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
        default:
            return 'bg-surface text-text-muted border border-border';
    }
}
</script>

<style scoped>
.memory-panel {
    width: 22rem;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background-color: var(--color-surface);
    border-left: 1px solid var(--color-border);
}

.memory-panel-enter-active,
.memory-panel-leave-active {
    transition: transform 0.2s ease, opacity 0.2s ease;
}

.memory-panel-enter-from,
.memory-panel-leave-to {
    transform: translateX(20px);
    opacity: 0;
}
</style>
