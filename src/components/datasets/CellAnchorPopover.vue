<template>
    <Teleport to="body">
        <Transition name="popover">
            <div v-if="isOpen" ref="popoverRef" data-cell-details role="dialog" :aria-label="fieldName + ' extraction source'"
                class="fixed z-50 bg-surface-elevated rounded-xl shadow-2xl border border-border w-80 max-w-[90vw] max-h-[90vh] overflow-y-auto"
                :style="floatingStyle">
                <div class="px-4 py-3 border-b border-border-light flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-[10px] uppercase tracking-wider text-text-muted">{{ fieldName }}</div>
                        <div class="text-sm font-medium text-text-primary break-words">{{ anchor.proposal ? 'Review new value' : displayValue }}</div>
                    </div>
                    <button aria-label="Close cell details" type="button" @click="emit('close')"
                        class="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer">
                        <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div v-if="anchor.proposal" class="px-4 pt-3 space-y-2 text-xs">
                    <div class="flex justify-between gap-2 text-text-secondary">Manual edit <strong class="break-all">{{ displayValue }}</strong></div>
                    <div class="flex justify-between gap-2 text-accent">New extraction <strong class="break-all">{{ anchor.proposal.value ?? 'Empty' }}</strong></div>
                    <p v-if="!anchor.proposal.anchor" class="text-text-muted">No value found. Accepting clears the cell.</p>
                    <div class="flex gap-2">
                        <button type="button" class="btn-primary" @click="emit('review', false)">Keep my edit</button>
                        <button type="button" class="btn-secondary" @click="emit('review', true)">Use new value</button>
                    </div>
                </div>
                <div class="px-4 py-3 space-y-2 max-h-80 overflow-y-auto">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs text-text-muted">Source</span>
                        <span class="text-xs text-text-primary truncate">{{ sourceTitle || (loadingSource ? 'Loading source…' : 'Source unavailable') }}</span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs text-text-muted">Page</span>
                        <span class="text-xs text-text-primary">{{ evidence.page ?? '—' }}</span>
                    </div>
                    <div class="pt-2 border-t border-border-light">
                        <div class="text-[10px] uppercase tracking-wider text-text-muted mb-1">Quote</div>
                        <p class="text-xs text-text-secondary italic leading-snug">"{{ evidence.quote || '(empty)' }}"</p>
                    </div>
                    <div class="pt-2 border-t border-border-light text-[10px] text-text-muted space-y-0.5">
                        <div>Extracted by <span class="text-text-secondary">{{ evidence.model }}</span></div>
                        <div>On {{ formattedDate }}</div>
                        <div v-if="anchor.table">Table {{anchor.table}} · Row {{anchor.row}} · Column {{anchor.column}}</div>
                        <div v-else>Prompt: <span class="font-mono">{{ evidence.promptVersion }}</span></div>
                        <div v-if="anchor.editedByUser" class="text-amber-700 dark:text-amber-300">Manually edited after extraction</div>
                    </div>
                </div>
                <div class="px-4 py-2.5 border-t border-border-light bg-surface flex flex-wrap items-center justify-between gap-2">
                    <button type="button" @click="openSource" :disabled="!sourceTitle"
                        class="px-2.5 py-1 text-xs font-medium border border-border rounded-lg text-text-secondary hover:bg-surface-hover cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                        Open source
                    </button>
                    <button v-if="!anchor.table && evidence.page" type="button" class="btn-secondary" :disabled="!sourceTitle" @click="emit('preview',evidence)">Open beside</button>
                    <button v-if="!anchor.table && !anchor.proposal" type="button" @click="emit('re-extract')"
                        class="px-2.5 py-1 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-dark cursor-pointer">
                        Re-extract this cell
                    </button>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { CellAnchor } from '../../services/datasets/useDatasets';
import { useResourceDirectory } from '../../services/resources/useResourceDirectory';

const { fetchResource } = useResourceDirectory();
const router = useRouter();

const props = defineProps<{
    isOpen: boolean;
    anchor: CellAnchor;
    fieldName: string;
    value: unknown;
    anchorRect: DOMRect | null;
}>();
const emit = defineEmits<{
    (e: 'close'): void;
    (e: 'preview',anchor:CellAnchor):void;
    (e: 're-extract'): void;
    (e: 'review', accept: boolean): void;
}>();

const popoverRef = ref<HTMLElement | null>(null);
const sourceTitle = ref<string>('');
const loadingSource = ref(false);
let request = 0;

const evidence = computed(() => props.anchor.proposal?.anchor ?? props.anchor);
const displayValue = computed(() => {
    if (props.value === null || props.value === undefined) return '—';
    if (typeof props.value === 'object') return JSON.stringify(props.value);
    return String(props.value);
});

const formattedDate = computed(() => {
    if (!evidence.value.extractedAt) return '—';
    try {
        return new Date(evidence.value.extractedAt).toLocaleString();
    } catch {
        return evidence.value.extractedAt;
    }
});

const floatingStyle = computed(() => {
    if (!props.anchorRect) return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    const rect = props.anchorRect;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const width = 320;
    const height = props.anchor.proposal ? 460 : 320;
    let left = rect.left;
    let top = rect.bottom + 6;
    if (left + width > vw - 8) left = Math.max(8, vw - width - 8);
    if (top + height > vh - 8) top = Math.max(8, rect.top - height - 6);
    return { top: `${top}px`, left: `${left}px` };
});

const fetchSourceTitle = async () => {
    const current = ++request;
    sourceTitle.value = '';
    const id = evidence.value.sourceResourceId;
    loadingSource.value = Boolean(id);
    if (!id) return;
    try {
        const resource = await fetchResource(id);
        if (current === request && (resource?.title || resource?.name || resource?.id)) sourceTitle.value = resource.title || resource.name || 'Resource ' + id;
    } catch {
        // A missing file, unavailable service or revoked permission all prevent navigation.
    } finally {
        if (current === request) loadingSource.value = false;
    }
};

const openSource = () => {
    if (!evidence.value.sourceResourceId || !sourceTitle.value) return;
    const { sourceResourceId, page } = evidence.value;
    emit('close');
    void router.push({
        name: 'Resource',
        params: { id: sourceResourceId },
        query: props.anchor.table ? {table:String(props.anchor.table),row:String(props.anchor.row),column:String(props.anchor.column)} : page == null ? {} : { page: String(page) },
    });
};

const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && props.isOpen) emit('close');
};

const onClickOutside = (event: MouseEvent) => {
    if (!props.isOpen) return;
    const target = event.target as Node | null;
    if (popoverRef.value && target && !popoverRef.value.contains(target)) {
        emit('close');
    }
};

watch([() => props.isOpen, () => evidence.value.sourceResourceId], ([open]) => {
    if (open) void fetchSourceTitle();
}, { immediate: true });

onMounted(() => {
    popoverRef.value?.querySelector('button')?.focus({ preventScroll: true });
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
});

onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('mousedown', onClickOutside);
});
</script>

<style scoped>
.popover-enter-active { transition: opacity 0.12s ease; }
.popover-leave-active { transition: opacity 0.08s ease; }
.popover-enter-from, .popover-leave-to { opacity: 0; }
</style>
