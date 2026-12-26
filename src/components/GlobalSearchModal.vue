<template>
    <Teleport to="body">
        <Transition name="search-overlay">
            <div v-if="show" class="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm"
                @mousedown.self="close">
                <Transition name="search-panel" appear>
                    <div v-if="show" class="mt-[5vh] w-full max-w-3xl px-4 max-h-[90vh] flex flex-col">
                        <div
                            class="bg-surface-elevated rounded-xl shadow-2xl shadow-black/10 border border-border overflow-hidden flex flex-col max-h-[85vh]">
                            <!-- Search input -->
                            <div class="flex items-center px-6 gap-3 shrink-0">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-text-muted shrink-0"
                                    fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
                                    <path stroke-linecap="round" stroke-linejoin="round"
                                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input aria-label="Search documents and resources" v-model="term" ref="inputRef"
                                    class="flex-1 py-4 text-base bg-transparent border-0 outline-none text-text-primary placeholder:text-text-muted"
                                    type="text" :placeholder="searchPlaceholder" />
                                <div v-if="loading"
                                    class="animate-spin rounded-full h-4 w-4 border-2 border-accent border-t-transparent">
                                </div>
                                <span v-if="term && !loading && visibleCount > 0"
                                    class="text-xs text-text-muted shrink-0">
                                    {{ visibleCount }} result{{ visibleCount !== 1 ? 's' : '' }}
                                </span>
                            </div>

                            <!-- Results -->
                            <div v-if="term" ref="resultsPanel" class="border-t border-border-light overflow-y-auto flex-1 min-h-0">
                                <p v-if="inaccessible" class="p-3 text-sm text-red-600" role="alert">This result is no longer available or access was denied.</p>
                                <div v-if="!loading && visibleCount === 0" class="px-6 py-16 text-center">
                                    <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"
                                        class="h-10 w-10 mx-auto text-text-muted/40 mb-3" fill="none"
                                        viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.25">
                                        <path stroke-linecap="round" stroke-linejoin="round"
                                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                    <p v-if="lookupFailed" role="alert" class="text-sm">Search unavailable for "<strong>{{ term }}</strong>". <button class="text-accent" @click="performSearch">Retry</button></p>
                                    <p v-else class="text-sm text-text-muted">No results found for "<strong>{{ term
                                            }}</strong>"</p>
                                </div>

                                <!-- Grouped results -->
                                <div v-else>
                                    <div v-for="group in groupedResults" :key="group.collection" class="py-2">
                                        <div
                                            class="px-6 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted sticky top-0 bg-surface-elevated/95 backdrop-blur-sm z-10">
                                            {{ collectionLabel(group.collection) }}
                                            <span class="text-text-muted/60 ml-1">{{ group.items.length }}</span>
                                        </div>
                                        <router-link custom v-slot="{href,navigate}" v-for="(result, i) in group.items" :key="`${result.collection}-${result.id}-${i}`"
                                            :to="getResultLink(result)">
                                            <a :href="href" @click="openResult($event,result,navigate)"
                                            class="flex items-start gap-3 px-6 py-3 hover:bg-surface-hover transition-colors group"
                                            >
                                            <!-- Icon -->
                                            <div
                                                class="shrink-0 mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center"
                                                :class="collectionIconBg(result.collection)">
                                                <span class="text-xs" v-html="collectionIcon(result.collection)"></span>
                                            </div>
                                            <!-- Content -->
                                            <div class="flex-1 min-w-0">
                                                <div class="flex items-baseline gap-2">
                                                    <span v-if="result.highlightedName"
                                                        class="font-medium text-sm text-text-primary truncate"
                                                        v-html="result.highlightedName"></span>
                                                    <span v-else-if="result.highlightedTitle"
                                                        class="font-medium text-sm text-text-primary truncate"
                                                        v-html="result.highlightedTitle"></span>
                                                </div>
                                                <span v-if="!scoped && result.projectId" class="block text-xs text-text-muted">Project {{ result.projectId }}</span>
                                                <p v-if="result.highlightedContent"
                                                    class="mt-0.5 text-xs text-text-secondary line-clamp-2 leading-relaxed"
                                                    v-html="result.highlightedContent"></p>
                                            </div>
                                            <!-- Arrow -->
                                            <svg xmlns="http://www.w3.org/2000/svg"
                                                class="h-4 w-4 shrink-0 mt-1 text-text-muted/0 group-hover:text-text-muted transition-colors"
                                                fill="none" viewBox="0 0 24 24" stroke="currentColor"
                                                stroke-width="1.75" aria-hidden="true">
                                                <path stroke-linecap="round" stroke-linejoin="round"
                                                    d="M9 5l7 7-7 7" />
                                            </svg>
                                        </a></router-link>
                                    </div>
                                </div>
                            </div>

                            <!-- Footer -->
                            <div
                                class="border-t border-border-light px-6 py-2.5 flex items-center justify-between gap-3 shrink-0">
                                <div v-if="projectStore.currentProject" role="group" aria-label="Search scope" class="flex text-xs items-center gap-2 min-w-0">
                                    <button class="truncate px-2 py-1 rounded" :class="!workspace && 'bg-accent-subtle text-accent'" :aria-pressed="!workspace" @click="workspace=false">{{ projectStore.currentProject.name }}</button>
                                    <button class="px-2 py-1 rounded" :class="workspace && 'bg-accent-subtle text-accent'" :aria-pressed="workspace" @click="workspace=true">Workspace</button>
                                </div>
                                <span v-else class="text-xs text-text-muted">Global search</span>
                                <span class="text-xs text-text-muted">
                                    <kbd
                                        class="px-1.5 py-0.5 bg-surface rounded text-[11px] font-medium border border-border">Esc</kbd>
                                    to close
                                </span>
                            </div>
                        </div>
                    </div>
                </Transition>
            </div>
        </Transition>
    </Teleport>
</template>

<script setup lang="ts">
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useRouter } from 'vue-router';
import { eventToOpen, useGlobalKeyboard } from '../composables/useGlobalKeyboard';
import { ref, watch, computed, onBeforeUnmount, nextTick } from 'vue';
import { useSearch, type SearchResult } from '../services/search/useSearch';
import { useProjectStore } from '../store/projectStore';
import { useFeatureStore } from '../store/featureStore';

const featureStore = useFeatureStore();
const { search } = useSearch();

const props = defineProps({
    show: {
        type: Boolean,
        default: false
    }
});

const emit = defineEmits(['close']);
const projectStore = useProjectStore();
const auth = useAuthStore();
const router = useRouter();
const workspace = ref(false);
const scoped = computed(() => workspace.value ? null : projectStore.currentProject);
const lookupFailed = ref(false);
const inaccessible = ref(false);

const term = ref('');
const results = ref<SearchResult[]>([]);
const loading = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);

const searchPlaceholder = computed(() => {
    if (scoped.value) {
        return `Search in ${scoped.value.name}...`;
    }
    const targets = ['notes', 'events'];
    if (featureStore.isEnabled('knowledge_base')) targets.push('knowledge base');
    if (featureStore.isEnabled('relationships')) targets.push('relationships');
    if (featureStore.isEnabled('datasets')) targets.push('datasets');
    return `Search ${targets.join(', ')}...`;
});

// Search result collections that are gated behind a feature flag.
const collectionFeature: Record<string, string> = {
    timelines: 'timelines',
    canvases: 'canvas',
    knowledge: 'knowledge_base',
    entities: 'relationships',
    datasets: 'datasets',
};

const collectionLabels: Record<string, string> = {
    projects: 'Projects',
    timelines: 'Timelines',
    docs: 'Documents',
    resources: 'Resources',
    canvases: 'Canvases',
    notes: 'Notes',
    events: 'Events',
    knowledge: 'Knowledge Base',
    entities: 'Relationships',
    datasets: 'Datasets',
};

function collectionLabel(collection: string): string {
    return collectionLabels[collection] || collection;
}

const collectionIcons: Record<string, string> = {
    docs: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>`,
    resources: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>`,
    canvases: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"/></svg>`,
    notes: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>`,
    events: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`,
    knowledge: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>`,
    entities: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/></svg>`,
    datasets: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"/></svg>`,
};

const collectionIconBgs: Record<string, string> = {
    docs: 'bg-blue-500/10 text-blue-500',
    resources: 'bg-emerald-500/10 text-emerald-500',
    canvases: 'bg-violet-500/10 text-violet-500',
    notes: 'bg-amber-500/10 text-amber-500',
    events: 'bg-rose-500/10 text-rose-500',
    knowledge: 'bg-cyan-500/10 text-cyan-500',
    entities: 'bg-orange-500/10 text-orange-500',
    datasets: 'bg-indigo-500/10 text-indigo-500',
};

function collectionIcon(collection: string): string {
    return collectionIcons[collection] || '';
}

function collectionIconBg(collection: string): string {
    return collectionIconBgs[collection] || 'bg-surface text-text-muted';
}

const groupedResults = computed(() => {
    const groups: Record<string, { collection: string; items: SearchResult[] }> = {};
    for (const result of results.value) {
        const feature = collectionFeature[result.collection];
        if (feature && !featureStore.isEnabled(feature)) continue;
        if (!groups[result.collection]) {
            groups[result.collection] = { collection: result.collection, items: [] };
        }
        groups[result.collection].items.push(result);
    }
    return Object.values(groups);
});

const visibleCount = computed(() => groupedResults.value.reduce((sum, group) => sum + group.items.length, 0));
const {showNotesPanel,noteToOpen,showAgenda}=useGlobalKeyboard();
const resultsPanel=ref<HTMLElement>();
let scroll=0,request=0,returning=false;
async function openResult(e:MouseEvent,result:SearchResult,navigate:(e:MouseEvent)=>unknown) {
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const endpoint = resultEndpoint(result);
    if (!endpoint) { e.preventDefault(); return; }
    if (auth.authRequired) {
        e.preventDefault();
        const generation = ++request;
        try {
            const response = await api.get(endpoint);
            if (Number(response.data?.id) !== Number(result.id)) throw new Error('Result unavailable');
        } catch {
            if (generation === request) inaccessible.value = true;
            return;
        }
        if (generation !== request || !props.show) return;
    }
    inaccessible.value = false;
    returning=true;
    scroll=resultsPanel.value?.scrollTop||0;
    if(result.collection==='notes'){
        e.preventDefault();noteToOpen.value=Number(result.id);showNotesPanel.value=true;
    }else if(result.collection==='events'){
        e.preventDefault();eventToOpen.value=Number(result.id);showAgenda.value=true;
    }else if (auth.authRequired) void router.push(getResultLink(result));
    else navigate(e);
    close();
}
async function performSearch() {
    const current=++request;
    if (!term.value) return;
    lookupFailed.value = false;
    inaccessible.value = false;
    loading.value = true;
    try {
        const data=await search(term.value, scoped.value?.id);
        if(current===request)results.value=data;
    } catch (e) {
        if(current===request){ results.value=[]; lookupFailed.value=true; }
    } finally {
        if(current===request)loading.value=false;
    }
}

import { getResultLink, resultEndpoint } from '../services/search/resultLink';

function close() {
    emit('close');
}

let debounceTimeout: ReturnType<typeof setTimeout> | null = null;
const DEBOUNCE_DELAY = 300;

onBeforeUnmount(()=>{request++;if(debounceTimeout)clearTimeout(debounceTimeout);});
watch(workspace, () => {
    if (debounceTimeout) clearTimeout(debounceTimeout);
    results.value = [];
    void performSearch();
});
watch(()=>projectStore.currentProject?.id,()=>{
    if (returning && workspace.value) return;
    workspace.value=false;
    returning=false;
    term.value='';
    results.value=[];
});
watch(term, () => {
    request++;
    loading.value=false;
    results.value=[];
    if (debounceTimeout) clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(() => {
        performSearch();
    }, DEBOUNCE_DELAY);
});

watch(
    () => props.show,
    (val) => {
        if (val) {
            if(returning){
                returning=false;
                void nextTick(()=>{if(resultsPanel.value)resultsPanel.value.scrollTop=scroll;});
            }
            setTimeout(() => {
                inputRef.value?.focus();
            }, 0);
        } else if(!returning) {
            workspace.value = false;
            term.value = '';
            results.value = [];
        }
    }
);
</script>

<style scoped>
.search-overlay-enter-active,
.search-overlay-leave-active {
    transition: opacity 0.2s ease;
}

.search-overlay-enter-from,
.search-overlay-leave-to {
    opacity: 0;
}

.search-panel-enter-active {
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.search-panel-leave-active {
    transition: all 0.15s ease-in;
}

.search-panel-enter-from {
    opacity: 0;
    transform: translateY(-12px) scale(0.97);
}

.search-panel-leave-to {
    opacity: 0;
    transform: translateY(-8px) scale(0.98);
}
</style>
