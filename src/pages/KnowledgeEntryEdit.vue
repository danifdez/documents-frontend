<template>
    <div class="h-full flex min-w-0 overflow-hidden">
        <aside v-if="indexOpen" class="w-72 max-lg:fixed max-lg:inset-y-0 max-lg:z-30 border-r border-border bg-surface flex flex-col text-sm shrink-0" aria-label="Knowledge index">
            <div class="flex items-center gap-2 p-3 border-b border-border">
                <input v-model="indexQuery" type="search" aria-label="Filter knowledge entries" placeholder="Search entries and tags"
                    class="min-w-0 flex-1 text-xs bg-surface-elevated rounded border border-border p-2"/>
                <button class="icon-control" @click="indexOpen=false" aria-label="Hide knowledge index">×</button>
            </div>
            <div class="overflow-y-auto p-2">
                <router-link v-for="item in indexResults" :key="item.id" :to="'/knowledge-base/'+item.id"
                  class="block truncate rounded px-3 py-2" :title="item.title"
                  :class="String(item.id)===entryId?'bg-accent text-white':'hover:bg-surface-hover'">
                    {{String(item.id)===entryId ? entryTitle : item.title}}
                </router-link>
                <p v-if="!indexResults.length" class="p-3 text-xs text-text-muted">{{ indexFailed ? 'Index unavailable' : 'No matching entries' }}</p>
            </div>
        </aside>
        <div class="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="shrink-0 px-6 py-4 border-b border-border bg-surface-elevated">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                    <button v-if="!indexOpen" class="btn-secondary" @click="indexOpen=true">Index</button>
                    <button aria-label="Back to knowledge base" @click="router.push('/knowledge-base')"
                        class="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer">
                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                    <input aria-label="Entry title" v-model="entryTitle" type="text" placeholder="Entry title"
                        class="flex-1 bg-transparent text-lg font-semibold text-text-primary placeholder:text-text-muted focus:outline-none tracking-tight"
                        @blur="saveTitle" @keydown.enter="saveTitle" />
                </div>

                <div class="flex items-center gap-2 ml-4 shrink-0">
                    <span v-if="saving" class="text-xs text-text-muted">Saving...</span>
                    <span v-else-if="lastSaved" class="text-xs text-text-muted">Saved</span>

                    <button @click="showDeleteDialog = true"
                        class="p-1.5 rounded-md text-text-muted hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Delete entry">
                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </button>
                </div>
            </div>

            <div v-if="failed" role="alert" class="mt-2 flex items-center gap-3 text-xs bg-surface-hover rounded px-3 py-2">
                <span>{{ conflict ? 'The server version changed. Review the draft before replacing edited fields.' : 'Changes not saved.' }} {{ backedUp ? 'A draft is stored on this device.' : 'Keep this tab open to retain your edits.' }}</span>
                <button class="btn-secondary ml-auto" @click="retry">{{ conflict ? 'Apply draft' : 'Retry' }}</button>
                <button class="text-text-secondary" @click="discard">Discard changes</button>
            </div>
            <!-- Summary and tags row -->
            <div class="mt-3 flex flex-col gap-2">
                <input aria-label="Entry summary" v-model="entrySummary" type="text" placeholder="Short summary (optional)"
                    class="w-full bg-transparent text-sm text-text-secondary placeholder:text-text-muted focus:outline-none"
                    @blur="saveSummary" @keydown.enter="saveSummary" />

                <!-- Definition toggle + Entity link -->
                <div class="flex items-center gap-4 mb-1">
                    <span class="inline-flex items-center gap-2 cursor-pointer select-none">
                        <button role="switch" :aria-checked="entryIsDefinition" aria-label="Definition" @click="toggleDefinition" type="button"
                            class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 cursor-pointer"
                            :class="entryIsDefinition ? 'bg-accent' : 'bg-gray-300'">
                            <span class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-200 shadow-sm"
                                :class="entryIsDefinition ? 'translate-x-[18px]' : 'translate-x-[3px]'" />
                        </button>
                        <span class="text-xs text-text-secondary">Definition</span>
                    </span>

                    <!-- Linked entity -->
                    <div class="flex items-center gap-1.5">
                        <template v-if="linkedEntity">
                            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                </svg>
                                {{ linkedEntity.name }}
                                <span class="text-[10px] opacity-60">{{ linkedEntity.entityType?.name }}</span>
                                <button aria-label="Unlink entity" title="Unlink entity" @click="unlinkEntity" class="hover:text-red-500 transition-colors cursor-pointer leading-none">&times;</button>
                            </span>
                        </template>
                        <template v-else>
                            <div class="relative">
                                <button @click="showEntityMenu = !showEntityMenu"
                                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs text-text-muted hover:text-accent border border-dashed border-border hover:border-accent transition-colors cursor-pointer">
                                    <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                    </svg>
                                    Link entity
                                </button>

                                <!-- Entity search dropdown -->
                                <div v-if="showEntityMenu"
                                    class="absolute left-0 top-full mt-1 z-50 bg-surface-elevated border border-border rounded-lg shadow-xl w-72 overflow-hidden">
                                    <div class="p-2 border-b border-border">
                                        <input aria-label="Search entities" v-model="entitySearchQuery" ref="entitySearchRef" type="text" placeholder="Search entities..."
                                            class="w-full px-2 py-1.5 text-xs bg-surface border border-border rounded focus:outline-none focus:border-accent"
                                            @input="debouncedSearchEntities" />
                                    </div>
                                    <div class="max-h-48 overflow-y-auto">
                                        <div v-if="entitySearchLoading" class="flex justify-center py-3">
                                            <div class="animate-spin rounded-full h-4 w-4 border-2 border-accent border-t-transparent"></div>
                                        </div>
                                        <template v-else>
                                            <button type="button" v-for="ent in entitySearchResults" :key="ent.id" @click="linkEntity(ent)"
                                                class="block w-full text-left px-3 py-2 text-xs cursor-pointer hover:bg-surface-hover transition-colors">
                                                <span class="font-medium text-text-primary">{{ ent.name }}</span>
                                                <span class="ml-1.5 text-[10px] text-text-muted">{{ ent.entityType?.name }}</span>
                                            </button>
                                            <div v-if="!entitySearchLoading && entitySearchResults.length === 0 && entitySearchQuery.length > 0"
                                                class="px-3 py-3 text-center text-xs text-text-muted">
                                                No results
                                            </div>
                                        </template>
                                    </div>
                                    <!-- Create new entity -->
                                    <div class="border-t border-border p-2">
                                        <div v-if="!showCreateEntityForm">
                                            <button @click="showCreateEntityForm = true"
                                                class="w-full text-left px-2 py-1.5 text-xs text-accent hover:bg-accent-subtle rounded transition-colors cursor-pointer">
                                                + Create new entity
                                            </button>
                                        </div>
                                        <div v-else class="space-y-2">
                                            <select aria-label="New entity type" v-model="newEntityTypeId"
                                                class="w-full px-2 py-1.5 text-xs bg-surface border border-border rounded focus:outline-none focus:border-accent">
                                                <option :value="0" disabled>Entity type...</option>
                                                <option v-for="et in entityTypes" :key="et.id" :value="et.id">{{ et.name }}</option>
                                            </select>
                                            <div class="flex gap-1.5">
                                                <button @click="createAndLinkEntity" :disabled="!newEntityTypeId || creatingEntity"
                                                    class="flex-1 px-2 py-1 text-xs font-medium text-white bg-accent rounded hover:bg-accent/90 disabled:opacity-40 cursor-pointer transition-colors">
                                                    Create
                                                </button>
                                                <button @click="showCreateEntityForm = false"
                                                    class="px-2 py-1 text-xs text-text-muted hover:text-text-primary cursor-pointer transition-colors">
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </template>
                    </div>
                </div>

                <!-- Tags -->
                <div class="flex flex-wrap items-center gap-1.5">
                    <span v-for="(tag, i) in entryTags" :key="tag"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-accent-subtle text-accent-dark">
                        {{ tag }}
                        <button @click="removeTag(i)"
                            class="hover:text-red-500 transition-colors cursor-pointer leading-none">&times;</button>
                    </span>
                    <input aria-label="New tag" v-if="addingTag" v-model="newTagInput" ref="tagInputRef" type="text"
                        placeholder="New tag" @keydown.enter="commitTag" @keydown.escape="cancelTag"
                        @blur="commitTag"
                        class="px-2 py-0.5 rounded-full text-xs bg-surface border border-border focus:outline-none focus:border-accent w-32" />
                    <button v-else @click="startAddTag"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs text-text-muted hover:text-accent border border-dashed border-border hover:border-accent transition-colors cursor-pointer">
                        <svg aria-hidden="true" class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd"
                                d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                                clip-rule="evenodd" />
                        </svg>
                        Tag
                    </button>
                </div>
            </div>
        </div>

        <!-- Editor -->
        <div class="flex-1 overflow-hidden">
            <KnowledgeEditor v-if="loaded" v-model="entryContent" />
        </div>

        <!-- Delete confirm dialog -->
        </div>
        <ConfirmModal :isOpen="showDeleteDialog" title="Delete entry"
            message="Delete this entry permanently? This cannot be undone."
            confirmText="Delete" cancelText="Cancel" confirmVariant="danger" @confirm="handleDelete"
            @cancel="showDeleteDialog = false" />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import { sessionKey } from '../composables/useWorkbench';
import { useKnowledgeBase } from '../services/knowledge/useKnowledgeBase';
import { useEntities, type Entity } from '../services/entities/useEntities';
import { useEntityTypes, type EntityType } from '../services/entity-types/useEntityTypes';
import KnowledgeEditor from '../components/knowledge/KnowledgeEditor.vue';
import ConfirmModal from '../components/ui/ConfirmModal.vue';

const route = useRoute();
const router = useRouter();
const { loadEntry, updateEntry, deleteEntry, entries, loadEntries } = useKnowledgeBase();
const indexQuery = ref('');
const indexOpen = ref(window.innerWidth >= 1024);
const indexFailed = ref(false);
const indexResults = computed(() => {
    const term = indexQuery.value.trim().toLocaleLowerCase();
    return entries.value.filter(item => !term || [item.title,...(item.tags || [])].some(value=>value?.toLocaleLowerCase().includes(term)));
});
const { searchEntities, createEntity } = useEntities();
const { fetchEntityTypes } = useEntityTypes();

const entryTitle = ref('');
const entryContent = ref<string | null>(null);
const entrySummary = ref('');
const entryTags = ref<string[]>([]);
const entryIsDefinition = ref(false);
const linkedEntity = ref<{ id: number; name: string; entityType?: { id: number; name: string } } | null>(null);
const showEntityMenu = ref(false);
const entitySearchQuery = ref('');
const entitySearchRef = ref<HTMLInputElement | null>(null);
const entitySearchResults = ref<Entity[]>([]);
const entitySearchLoading = ref(false);
const entityTypes = ref<EntityType[]>([]);
const showCreateEntityForm = ref(false);
const newEntityTypeId = ref(0);
let entitySearchTimeout: ReturnType<typeof setTimeout> | null = null;
const loaded = ref(false);
const saving = ref(false);
const lastSaved = ref(false);
const showDeleteDialog = ref(false);
const addingTag = ref(false);
const newTagInput = ref('');
const tagInputRef = ref<HTMLInputElement | null>(null);
let saveTimeout: ReturnType<typeof setTimeout> | null = null;

onMounted(async () => {
    const id = route.params.id;
    try {
        const data = await loadEntry(id as string);
        if (data) {
            entryTitle.value = data.title || '';
            entryContent.value = data.content;
            entrySummary.value = data.summary || '';
            entryTags.value = data.tags || [];
            entryIsDefinition.value = data.isDefinition ?? false;
            linkedEntity.value = data.entity ?? null;
            version = data.updatedAt;
            restoreDraft();
        }
        fetchEntityTypes().then(types => { entityTypes.value = types; }).catch(() => {});
        void loadEntries().catch(()=>{indexFailed.value=true});
        await nextTick();
        loaded.value = true;
    } catch {
        router.push('/knowledge-base');
    }
});

const failed = ref(false);
let pending: Record<string, unknown> = {};
let active: Promise<void> | undefined;
const entryId = String(route.params.id);
let removed = false;
const creatingEntity = ref(false);
const backedUp = ref(false);
const conflict = ref(false);
const draftKey = sessionKey() + '-kb-draft-' + entryId;
let version = '';

function rememberDraft() {
    backedUp.value = false;
    try {
        const fields = { ...pending };
        if (saveTimeout) fields.content = entryContent.value;
        const entity = 'entityId' in fields ? linkedEntity.value : undefined;
        localStorage.setItem(draftKey, JSON.stringify({ fields, entity, version }));
        backedUp.value = true;
    } catch { /* Storage may be unavailable or full. */ }
}

function restoreDraft() {
    try {
        const raw = localStorage.getItem(draftKey);
        if (!raw) return;
        const { fields, entity, version: original } = JSON.parse(raw);
        if (!fields || typeof fields !== 'object') return;
        if (typeof fields.title === 'string') entryTitle.value = fields.title;
        if (typeof fields.summary === 'string') entrySummary.value = fields.summary;
        if (typeof fields.content === 'string' || fields.content === null) entryContent.value = fields.content;
        if (Array.isArray(fields.tags)) entryTags.value = fields.tags;
        if (typeof fields.isDefinition === 'boolean') entryIsDefinition.value = fields.isDefinition;
        if ('entityId' in fields) linkedEntity.value = entity ?? null;
        pending = fields;
        conflict.value = original !== version;
        version = original;
        failed.value = backedUp.value = true;
    } catch { /* An unreadable draft must not prevent opening the server copy. */ }
}

function clearDraft() {
    try { localStorage.removeItem(draftKey); } catch { /* Storage unavailable */ }
    backedUp.value = conflict.value = false;
}

function drain(): Promise<void> {
    if (active) return active;
    if (removed || failed.value || !Object.keys(pending).length) return Promise.resolve();
    saving.value = true;
    active = (async () => {
        while (Object.keys(pending).length && !removed) {
            const batch = pending;
            pending = {};
            try {
                const saved = await updateEntry(entryId, batch);
                version = saved?.updatedAt ?? version;
            } catch {
                pending = { ...batch, ...pending };
                failed.value = true;
                rememberDraft();
                break;
            }
        }
        lastSaved.value = !failed.value && !saveTimeout;
        if (lastSaved.value && backedUp.value) clearDraft();
        saving.value = false;
        active = undefined;
    })();
    return active;
}
function saveField(fields: Record<string, unknown>) {
    lastSaved.value = false;
    Object.assign(pending, fields);
    if (failed.value) rememberDraft();
    return drain();
}
function retry() {
    failed.value = false;
    return drain();
}
function discard() {
    clearDraft();
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = null;
    pending = {};
    failed.value = false;
    void router.push('/knowledge-base');
}
async function flush() {
    if (removed) return true;
    if (saveTimeout) {
        clearTimeout(saveTimeout);
        saveTimeout = null;
        pending.content = entryContent.value;
    }
    await drain();
    return !failed.value && !Object.keys(pending).length;
}
onBeforeRouteLeave(flush);
onBeforeRouteUpdate(flush);
onBeforeUnmount(() => {
    if (saveTimeout) clearTimeout(saveTimeout);
    if (entitySearchTimeout) clearTimeout(entitySearchTimeout);
});

const saveTitle = () => saveField({ title: entryTitle.value });
const saveSummary = () => saveField({ summary: entrySummary.value });

const toggleDefinition = () => {
    entryIsDefinition.value = !entryIsDefinition.value;
    saveField({ isDefinition: entryIsDefinition.value });
};

const debouncedSearchEntities = () => {
    if (entitySearchTimeout) clearTimeout(entitySearchTimeout);
    entitySearchTimeout = setTimeout(async () => {
        const q = entitySearchQuery.value.trim();
        if (q.length < 2) { entitySearchResults.value = []; return; }
        entitySearchLoading.value = true;
        try {
            entitySearchResults.value = await searchEntities(q);
        } finally {
            entitySearchLoading.value = false;
        }
    }, 300);
};

const linkEntity = async (ent: Entity) => {
    linkedEntity.value = { id: ent.id, name: ent.name, entityType: ent.entityType };
    showEntityMenu.value = false;
    entitySearchQuery.value = '';
    entitySearchResults.value = [];
    await saveField({ entityId: ent.id });
};

const unlinkEntity = async () => {
    linkedEntity.value = null;
    await saveField({ entityId: null });
};

const createAndLinkEntity = async () => {
    if (!newEntityTypeId.value || creatingEntity.value) return;
    creatingEntity.value = true;
    try {
        const created = await createEntity({
            name: entryTitle.value || 'Unnamed',
            entityTypeId: newEntityTypeId.value,
            description: entrySummary.value || undefined,
        });
        linkedEntity.value = { id: created.id, name: created.name, entityType: created.entityType };
        showEntityMenu.value = false;
        showCreateEntityForm.value = false;
        newEntityTypeId.value = 0;
        await saveField({ entityId: created.id });
    } catch (err) {
        console.error('Error creating entity:', err);
    } finally {
        creatingEntity.value = false;
    }
};

watch(entryContent, (val) => {
    if (!loaded.value) return;
    if (saveTimeout) clearTimeout(saveTimeout);
    lastSaved.value = false;
    saveTimeout = setTimeout(() => {
        saveTimeout = null;
        void saveField({ content: val });
    }, 800);
    if (failed.value) rememberDraft();
});

watch(entryTags, (val) => {
    if (!loaded.value) return;
    saveField({ tags: [...val] });
}, { deep: true });

const startAddTag = async () => {
    addingTag.value = true;
    await nextTick();
    tagInputRef.value?.focus();
};

const commitTag = () => {
    const tag = newTagInput.value.trim();
    if (tag && !entryTags.value.includes(tag)) {
        entryTags.value.push(tag);
    }
    newTagInput.value = '';
    addingTag.value = false;
};

const cancelTag = () => {
    newTagInput.value = '';
    addingTag.value = false;
};

const removeTag = (index: number) => {
    entryTags.value.splice(index, 1);
};

const handleDelete = async () => {
    const id = route.params.id;
    showDeleteDialog.value = false;
    if (!id) return;
    try {
        await active;
        await deleteEntry(id as string);
        removed = true;
        clearDraft();
        router.push('/knowledge-base');
    } catch (err) {
        console.error('Error deleting entry:', err);
    }
};
</script>
