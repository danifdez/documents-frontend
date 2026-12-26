<template>
    <div class="bg-surface-elevated border-b border-border overflow-hidden">
        <!-- Table -->
        <div class="overflow-x-auto">
            <table class="w-full text-sm table-fixed">
                <thead>
                    <tr class="border-b border-border bg-surface">
                        <th class="px-2 py-2.5 text-center w-10">
                            <input aria-label="Select all records" type="checkbox" :checked="allSelected" @change="toggleSelectAll"
                                class="rounded border-border text-accent focus:ring-accent/20 cursor-pointer" />
                        </th>
                        <th v-if="showStatusColumn" class="px-2 py-2.5 text-center text-[11px] font-semibold text-text-muted uppercase tracking-wider w-20">
                            Status
                        </th>
                        <th class="px-4 py-2.5 text-left text-[11px] font-semibold text-text-muted uppercase tracking-wider w-16">
                            ID
                        </th>
                        <th v-for="field in schema" :key="field.key"
                            class="px-4 py-2.5 text-left text-[11px] font-semibold text-text-muted uppercase tracking-wider cursor-pointer hover:text-text-secondary transition-colors overflow-hidden truncate"
                            @click="$emit('sort', field.key)"
                            tabindex="0"
                            @keydown.enter.self.prevent="$emit('sort', field.key)"
                            @keydown.space.self.prevent="$emit('sort', field.key)">
                            {{ field.name }}
                            <svg aria-hidden="true" v-if="field.linkedDatasetId" class="inline h-3 w-3 text-accent ml-0.5" fill="none"
                                viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round"
                                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                            </svg>
                            <span v-if="sortField === field.key" class="ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                        </th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-border-light">
                    <tr v-if="records.length === 0">
                        <td :colspan="schema.length + (showStatusColumn ? 4 : 3)" class="px-4 py-8 text-center text-text-muted text-sm">
                            No records yet
                        </td>
                    </tr>
                    <tr v-for="record in records" :key="record.id"
                        class="hover:bg-surface-hover transition-colors group"
                        :class="{ 'bg-accent-subtle/30': selectedIds.has(record.id), 'bg-accent-subtle':comparison?.linked.has(record.id) }"
                        :style="comparison?.linked.has(record.id)?{boxShadow:'inset 3px 0 var(--color-accent)'}:undefined">
                        <td class="px-2 py-2.5 text-center">
                            <input :aria-label="`Select record ${record.id}`" type="checkbox" :checked="selectedIds.has(record.id)"
                                @change="toggleSelect(record.id)"
                                class="rounded border-border text-accent focus:ring-accent/20 cursor-pointer" />
                        </td>
                        <td v-if="showStatusColumn" class="px-2 py-2.5 text-center">
                            <span v-if="record.extractionStatus === 'extracted'"
                                class="inline-block h-4 w-4 text-green-600" title="Extracted">
                                <svg role="img" aria-label="Extracted" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                            </span>
                            <span v-else-if="record.extractionStatus === 'in_progress'"
                                class="inline-block animate-spin rounded-full h-3.5 w-3.5 border-2 border-accent border-t-transparent"
                                title="Extracting..."></span>
                            <span v-else-if="record.extractionStatus === 'failed'"
                                class="inline-block h-4 w-4 text-red-600 cursor-help"
                                :title="record.extractionError || 'Extraction failed'">
                                <svg role="img" :aria-label="record.extractionError || 'Extraction failed'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                                </svg>
                            </span>
                            <span v-else class="text-text-muted text-xs" title="Pending extraction">—</span>
                        </td>
                        <td class="px-4 py-2.5 text-text-muted text-xs">
                            <div class="flex items-center justify-between gap-1 group/idcell">
                                <span>{{ record.id }}</span>
                                <span v-if="comparison" class="ml-1 text-xs" :class="comparison.linked.has(record.id)?'text-accent':'text-text-muted'"
                                    :title="comparison.ambiguous.has(record.id)?'Non-unique key':comparison.matched.has(record.id)?'Matching key':'No match on visible pages'">
                                    {{comparison.ambiguous.has(record.id)?'≈':comparison.matched.has(record.id)?'✓':'–'}}
                                </span>
                                <button v-if="showStatusColumn && record.sourceResourceId != null"
                                    type="button" @click.stop="onReExtractRow(record.id)"
                                    class="p-0.5 rounded opacity-0 group-hover/idcell:opacity-100 text-text-muted hover:text-accent hover:bg-accent-subtle transition-opacity cursor-pointer"
                                    title="Re-extract this row">
                                    <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                </button>
                            </div>
                        </td>
                        <td v-for="field in schema" :key="field.key"
                            class="px-4 py-2.5 text-text-primary overflow-hidden"
                            @dblclick="startEdit(record, field, $event)">
                            <!-- Inline editing -->
                            <template v-if="isEditing(record.id, field.key)">
                                <!-- Boolean edit -->
                                <select :aria-label="`Edit ${field.name} for record ${record.id}`" v-if="field.type === 'boolean'"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLSelectElement).value === 'true')"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent">
                                    <option :value="true">Yes</option>
                                    <option :value="false">No</option>
                                </select>
                                <!-- Select edit -->
                                <select :aria-label="`Edit ${field.name} for record ${record.id}`" v-else-if="field.type === 'select'"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLSelectElement).value)"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent">
                                    <option v-for="opt in field.options" :key="opt" :value="opt">{{ opt }}</option>
                                </select>
                                <!-- Number edit -->
                                <input :aria-label="`Edit ${field.name} for record ${record.id}`" v-else-if="field.type === 'number'" type="number"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLInputElement).value)"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent" />
                                <!-- Date edit -->
                                <input :aria-label="`Edit ${field.name} for record ${record.id}`" v-else-if="field.type === 'date'" type="date"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLInputElement).value)"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent" />
                                <!-- Datetime edit -->
                                <input :aria-label="`Edit ${field.name} for record ${record.id}`" v-else-if="field.type === 'datetime'" type="datetime-local"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLInputElement).value)"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent" />
                                <!-- Time edit -->
                                <input :aria-label="`Edit ${field.name} for record ${record.id}`" v-else-if="field.type === 'time'" type="time"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLInputElement).value)"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent" />
                                <!-- Text edit -->
                                <input :aria-label="`Edit ${field.name} for record ${record.id}`" v-else type="text"
                                    :value="getEditValue(record.id, field.key)"
                                    @input="setEditValue(record.id, field.key, ($event.target as HTMLInputElement).value)"
                                    @blur="blurEdit(record.id, field.key)"
                                    class="w-full bg-transparent outline outline-1 outline-accent/50 rounded-sm px-0 py-0 text-sm focus:outline-accent" />
                            </template>
                            <!-- Read-only display -->
                            <template v-else>
                                <div class="flex items-center justify-between gap-1.5 group/cell">
                                    <div class="min-w-0 flex-1">
                                        <!-- Boolean -->
                                        <span v-if="field.type === 'boolean'">
                                            <span v-if="record.data[field.key] === true"
                                                class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-green-100 text-green-700">Yes</span>
                                            <span v-else-if="record.data[field.key] === false"
                                                class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-surface text-text-muted">No</span>
                                            <span v-else-if="isExtractedNull(record, field)"
                                                class="text-text-muted italic text-xs">not found</span>
                                            <span v-else class="text-text-muted">—</span>
                                        </span>
                                        <!-- Linked field -->
                                        <span v-else-if="field.linkedDatasetId && record.data[field.key] != null">
                                            <button v-if="getLinkedDisplay(field, record)"
                                                @click.stop="openLinkedPopup(field, record)"
                                                class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent/10 text-accent text-xs font-medium hover:bg-accent/20 transition-colors cursor-pointer">
                                                {{ getLinkedDisplay(field, record) }}
                                                <svg aria-hidden="true" class="h-3 w-3 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                            </button>
                                            <span v-else-if="linkedDataLoading"
                                                class="text-[10px] text-text-muted italic">loading...</span>
                                            <span v-else class="text-text-secondary">
                                                {{ record.data[field.key] }}
                                                <span class="ml-1 text-xs text-text-muted">{{ linkStatus(field, record.data[field.key]) }}</span>
                                            </span>
                                        </span>
                                        <!-- Null with extraction context = "not found" -->
                                        <span v-else-if="isExtractedNull(record, field)"
                                            class="text-text-muted italic text-xs">
                                            not found
                                        </span>
                                        <!-- Normal field -->
                                        <span v-else>{{ record.data[field.key] ?? '—' }}</span>
                                    </div>
                                    <!-- Anchor + edited badges -->
                                    <div class="flex items-center gap-1 shrink-0" v-if="record.cellMetadata?.[field.key]">
                                        <button v-if="record.cellMetadata[field.key].proposal" type="button" @click.stop="openAnchor(record, field, $event)"
                                            class="px-1 text-[11px] text-accent bg-accent-subtle rounded">Review</button>
                                        <span v-else-if="record.cellMetadata[field.key].editedByUser"
                                            class="px-1 py-0 rounded text-[9px] font-medium bg-amber-100 text-amber-700"
                                            :title="`Manually edited on ${record.cellMetadata[field.key].extractedAt}`">
                                            edited
                                        </span>
                                        <button type="button" @click.stop="openAnchor(record, field, $event)"
                                            class="p-0.5 rounded text-text-muted opacity-15 group-hover/cell:opacity-100 hover:text-accent hover:bg-accent-subtle transition-opacity cursor-pointer"
                                            title="Show extraction source">
                                            <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                                <path stroke-linecap="round" stroke-linejoin="round"
                                                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </template>
                        </td>
                    </tr>
                </tbody>
                <tfoot v-if="records.length > 0">
                    <tr class="border-t border-border bg-surface/50">
                        <td class="px-2 py-2"></td>
                        <td v-if="showStatusColumn" class="px-2 py-2"></td>
                        <td class="px-4 py-2 text-[10px] text-text-muted font-medium">
                            {{ records.length }} rows
                        </td>
                        <td v-for="field in schema" :key="field.key" class="px-4 py-2 text-[10px] text-text-muted">
                            <template v-if="field.type === 'number'">
                                <span class="font-medium">Sum:</span> {{ formatSummary(columnSum(field.key)) }}
                                <span class="ml-1.5 font-medium">Avg:</span> {{ formatSummary(columnAvg(field.key)) }}
                            </template>
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>

        <!-- Pagination -->
        <div class="px-4 py-2.5 border-t border-border bg-surface flex items-center justify-between">
            <span class="text-xs text-text-muted">
                Showing {{ records.length }} of {{ total }} records
            </span>
            <div class="flex items-center gap-2">
                <button @click="$emit('page', page - 1)" :disabled="page <= 1"
                    class="px-2.5 py-1 text-xs rounded border border-border text-text-secondary hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
                    Prev
                </button>
                <span class="text-xs text-text-muted">Page {{ page }}</span>
                <button @click="$emit('page', page + 1)" :disabled="!records.length || page * limit >= total"
                    class="px-2.5 py-1 text-xs rounded border border-border text-text-secondary hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
                    Next
                </button>
            </div>
        </div>

        <!-- Cell anchor popover -->
        <CellAnchorPopover v-if="anchorPopover.show && anchorPopover.anchor"
            :is-open="anchorPopover.show"
            :anchor="anchorPopover.anchor"
            :field-name="anchorPopover.fieldName"
            :value="anchorPopover.value"
            :anchor-rect="anchorPopover.rect"
            @preview="emit('preview',$event);closeAnchor()"
            @close="closeAnchor"
            @review="reviewProposal"
            @re-extract="emitReExtract" />

        <!-- Linked record popup -->
        <Teleport to="body">
            <Transition name="modal">
                <div v-if="popup.show"
                    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
                    @click.self="popup.show = false"
                    @keydown.esc.stop="popup.show = false">
                    <div class="bg-surface-elevated rounded-xl shadow-2xl border border-border max-w-lg w-full mx-4 overflow-hidden">
                        <div class="px-5 py-3.5 border-b border-border-light flex items-center justify-between">
                            <div class="flex items-center gap-2 min-w-0">
                                <svg aria-hidden="true" class="h-4 w-4 text-accent shrink-0" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round"
                                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                </svg>
                                <h3 class="text-sm font-semibold text-text-primary truncate">
                                    {{ popup.datasetName }} — Record #{{ popup.recordId }}
                                </h3>
                            </div>
                            <button aria-label="Close cell details" @click="popup.show = false"
                                class="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer transition-colors">
                                <svg aria-hidden="true" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div class="max-h-[60vh] overflow-y-auto">
                            <table class="w-full text-sm">
                                <tbody class="divide-y divide-border-light">
                                    <tr v-for="(value, key) in popup.data" :key="key" class="hover:bg-surface-hover/50">
                                        <th scope="row" class="px-5 py-2.5 text-left text-xs font-medium text-text-muted uppercase tracking-wider whitespace-nowrap w-1/3">
                                            {{ getFieldName(key as string) }}
                                        </th>
                                        <td class="px-5 py-2.5 text-text-primary break-words">
                                            {{ value ?? '—' }}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="px-5 py-3 border-t border-border-light bg-surface flex justify-end">
                            <button @click="popup.show = false"
                                class="px-3 py-1.5 text-xs font-medium text-text-secondary border border-border rounded-lg hover:bg-surface-hover transition-colors cursor-pointer">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed, nextTick } from 'vue';
import { useDatasets, type DatasetLinkValues, type DatasetField, type DatasetRecord, type CellAnchor } from '../../services/datasets/useDatasets';
import { useDatasetLinks } from '../../services/datasets/useDatasetLinks';
import CellAnchorPopover from './CellAnchorPopover.vue';

const { getDataset } = useDatasets();
const { resolveDatasetLinks } = useDatasetLinks();

const props = defineProps<{
    comparison?: {matched:Set<number>;linked:Set<number>;ambiguous:Set<number>};
    saveRow?: (id:number,data:Record<string,unknown>)=>Promise<boolean>;
    schema: DatasetField[];
    records: DatasetRecord[];
    total: number;
    page: number;
    limit: number;
    sortField?: string;
    sortOrder?: string;
    showStatusColumn?: boolean;
}>();

const emit = defineEmits<{
    page: [page: number];
    sort: [field: string];
    bulkDelete: [ids: number[]];
    inlineUpdate: [recordId: number, data: Record<string, unknown>];
    reviewCell: [recordId: number, fieldKey: string, proposalId: string, accept: boolean];
    reExtractCell: [recordId: number, fieldKey: string];
    reExtractRow: [recordId: number];
    preview: [anchor:CellAnchor];
}>();

const onReExtractRow = (recordId: number) => emit('reExtractRow', recordId);

// Anchor popover state
const anchorPopover = reactive<{
    show: boolean;
    anchor: CellAnchor | null;
    fieldName: string;
    value: unknown;
    rect: DOMRect | null;
    recordId: number;
    fieldKey: string;
}>({ show: false, anchor: null, fieldName: '', value: null, rect: null, recordId: 0, fieldKey: '' });

const isExtractedNull = (record: DatasetRecord, field: DatasetField): boolean => {
    const v = record.data?.[field.key];
    if (v !== null && v !== undefined) return false;
    return record.sourceResourceId != null && record.extractionStatus === 'extracted';
};

let anchorTrigger: HTMLElement | null = null;
const openAnchor = (record: DatasetRecord, field: DatasetField, event: MouseEvent) => {
    const anchor = record.cellMetadata?.[field.key];
    if (!anchor) return;
    const trigger = (event.currentTarget as HTMLElement) || (event.target as HTMLElement);
    anchorTrigger = trigger;
    const rect = trigger?.getBoundingClientRect() ?? null;
    anchorPopover.show = true;
    anchorPopover.anchor = anchor;
    anchorPopover.fieldName = field.name;
    anchorPopover.value = record.data?.[field.key];
    anchorPopover.rect = rect;
    anchorPopover.recordId = record.id;
    anchorPopover.fieldKey = field.key;
};

const closeAnchor = () => {
    if (document.activeElement?.closest('[data-cell-details]')) {
        anchorTrigger?.focus({ preventScroll: true });
    }
    anchorTrigger = null;
    anchorPopover.show = false;
    anchorPopover.anchor = null;
};

const reviewProposal = (accept: boolean) => {
    const proposal = anchorPopover.anchor?.proposal;
    if (proposal && anchorPopover.recordId && anchorPopover.fieldKey) {
        emit('reviewCell', anchorPopover.recordId, anchorPopover.fieldKey, proposal.id, accept);
    }
    closeAnchor();
};

const emitReExtract = () => {
    if (anchorPopover.recordId && anchorPopover.fieldKey) {
        emit('reExtractCell', anchorPopover.recordId, anchorPopover.fieldKey);
    }
    closeAnchor();
};

// Inline editing
const originals = new Map<number,Record<string,unknown>>();
const applying=ref(false);
const editingCells = ref<Map<string, unknown>>(new Map()); // key: "recordId:fieldKey" -> edited value

const cellKey = (recordId: number, fieldKey: string) => `${recordId}:${fieldKey}`;

const isEditing = (recordId: number, fieldKey: string) => editingCells.value.has(cellKey(recordId, fieldKey));

const hasChanges = computed(() => editingCells.value.size > 0);

const startEdit = async (record: DatasetRecord, field: DatasetField, event: MouseEvent) => {
    if (field.linkedDatasetId) return;
    const key = cellKey(record.id, field.key);
    if (!originals.has(record.id)) originals.set(record.id,{...record.data});
    if (!editingCells.value.has(key)) {
        editingCells.value.set(key, record.data[field.key] ?? '');
    }
    await nextTick();
    const td = (event.target as HTMLElement).closest('td');
    const input = td?.querySelector('input, select') as HTMLElement | null;
    input?.focus();
};

const getEditValue = (recordId: number, fieldKey: string) => {
    return editingCells.value.get(cellKey(recordId, fieldKey));
};

const setEditValue = (recordId: number, fieldKey: string, value: unknown) => {
    editingCells.value.set(cellKey(recordId, fieldKey), value);
};

const blurEdit = (recordId: number, fieldKey: string) => {
    const record = props.records.find(r => r.id === recordId);
    const original = record?.data[fieldKey] ?? '';
    const current = editingCells.value.get(cellKey(recordId, fieldKey));
    if (String(current) === String(original)) {
        editingCells.value.delete(cellKey(recordId, fieldKey));
    }
};

const cancelEdits = () => {
    if(applying.value)return;
    originals.clear();
    editingCells.value.clear();
};

async function applyEdits(){
    if(applying.value)return;
    applying.value=true;
    const edits=new Map(editingCells.value);
    try {
        const ids=new Set([...edits.keys()].map(k=>Number(k.split(':')[0])));
        for(const id of ids){
            const row=props.records.find(record=>record.id===id);
            const data={...(row?.data || originals.get(id))};
            const patch=[...edits].filter(([key])=>key.startsWith(id+':'));
            for(const [key,value] of patch)data[key.slice(key.indexOf(':')+1)]=value;
            if(props.saveRow){
                if(!await props.saveRow(id,data))continue;
            }else emit('inlineUpdate',id,data);
            for(const [key,value] of patch){
                if(Object.is(editingCells.value.get(key),value))editingCells.value.delete(key);
            }
            if([...editingCells.value.keys()].some(k=>k.startsWith(id+':')))originals.set(id,data);
            else originals.delete(id);
        }
    } finally {applying.value=false;}
}

const selectedIds = ref<Set<number>>(new Set());

const allSelected = computed(() =>
    props.records.length > 0 && props.records.every(r => selectedIds.value.has(r.id))
);

const toggleSelectAll = () => {
    if (allSelected.value) {
        selectedIds.value.clear();
    } else {
        for (const r of props.records) selectedIds.value.add(r.id);
    }
};

const toggleSelect = (id: number) => {
    if (selectedIds.value.has(id)) {
        selectedIds.value.delete(id);
    } else {
        selectedIds.value.add(id);
    }
};

// Clear selection when records change
watch(() => props.records, () => { selectedIds.value.clear(); });

// Column summaries
const columnSum = (key: string): number => {
    let sum = 0;
    for (const r of props.records) {
        const v = Number(r.data[key]);
        if (!Number.isNaN(v)) sum += v;
    }
    return sum;
};

const columnAvg = (key: string): number => {
    let sum = 0;
    let count = 0;
    for (const r of props.records) {
        const v = Number(r.data[key]);
        if (!Number.isNaN(v)) { sum += v; count++; }
    }
    return count > 0 ? sum / count : 0;
};

const formatSummary = (val: number): string => {
    if (Number.isInteger(val)) return val.toLocaleString();
    return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

defineExpose({ selectedIds, hasChanges, editingCells, cancelEdits, applyEdits });

// Linked data resolution
const linkedData = ref<Record<string, DatasetLinkValues>>({});
const lookupResult = (field: DatasetField, value: unknown) => {
    const matches = linkedData.value[getGroupKey(field)];
    const key = String(value);
    return matches && Object.prototype.hasOwnProperty.call(matches, key) ? matches[key] : undefined;
};
const linkStatus = (field: DatasetField, value: unknown) => {
    if (value === '') return '—';
    if (!linkedData.value[getGroupKey(field)]) return 'Lookup unavailable';
    return lookupResult(field, value) === null ? 'Multiple matches' : 'No match';
};
const linkedDataLoading = ref(false);

const linkedFields = () => props.schema.filter(f => f.linkedDatasetId != null && f.linkedDatasetId !== 0);

const getGroupKey = (field: DatasetField): string => {
    const dsId = Number(field.linkedDatasetId);
    const lookupField = field.linkedLookupField || '_pk';
    return `${dsId}:${lookupField}`;
};

const getLinkedDisplay = (field: DatasetField, record: DatasetRecord): string | null => {
    if (!field.linkedDatasetId) return null;
    const val = record.data[field.key];
    if (val == null || val === '') return null;
    const data = lookupResult(field, val);
    if (!data) return null;
    if (field.linkedDisplayField && data[field.linkedDisplayField] != null && data[field.linkedDisplayField] !== '') {
        return String(data[field.linkedDisplayField]);
    }
    const firstVal = Object.values(data).find(v => typeof v === 'string' && v.length > 0);
    return String(firstVal ?? val);
};

function groupLinkValues(fields: DatasetField[], records: DatasetRecord[]) {
    // Group values by linked dataset + lookup field
    const byDataset = new Map<string, { dsId: number; lookupField?: string; values: Set<string> }>();
    for (const field of fields) {
        const dsId = Number(field.linkedDatasetId);
        if (!dsId) continue;
        const lookupField = field.linkedLookupField || undefined;
        const groupKey = `${dsId}:${lookupField || '_pk'}`;
        if (!byDataset.has(groupKey)) byDataset.set(groupKey, { dsId, lookupField, values: new Set() });
        for (const record of records) {
            const val = record.data[field.key];
            if (val != null && val !== '') byDataset.get(groupKey)!.values.add(String(val));
        }
    }

    return byDataset;
}

let resolveVersion = 0;
const resolveAllLinks = async () => {
    const fields = linkedFields();
    const version = ++resolveVersion;
    linkedData.value = {};
    linkedDataLoading.value = false;
    if (fields.length === 0 || props.records.length === 0) return;

    linkedDataLoading.value = true;

    const byDataset = groupLinkValues(fields, props.records);

    // Fetch linked records for each dataset
    const newLinkedData: Record<string, DatasetLinkValues> = {};
    await Promise.all([...byDataset].map(async ([groupKey, { dsId, lookupField, values }]) => {
        if (values.size === 0) return;
        try {
            // Merge into cache keyed by groupKey so different lookup fields don't collide
            newLinkedData[groupKey] = await resolveDatasetLinks(dsId, [...values], lookupField);
        } catch (err) {
            console.warn(`Failed to resolve links for dataset ${dsId}:`, err);
        }
    }));
    if (version !== resolveVersion) return; // discard stale results
    linkedData.value = newLinkedData;
    linkedDataLoading.value = false;
};

// Resolve links when records change
watch([() => props.records, () => props.schema], () => {
    resolveAllLinks();
}, { immediate: true });

// Linked record popup
const popup = reactive<{
    show: boolean;
    datasetName: string;
    recordId: string | number;
    data: Record<string, unknown>;
    schema: DatasetField[];
}>({
    show: false,
    datasetName: '',
    recordId: 0,
    data: {},
    schema: [],
});

// Cache dataset schemas for popup field names
const linkedSchemas = ref<Record<number, DatasetField[]>>({});

const openLinkedPopup = async (field: DatasetField, record: DatasetRecord) => {
    const dsId = Number(field.linkedDatasetId);
    if (!dsId) return;
    const val = record.data[field.key];
    if (val == null || val === '') return;

    const data = lookupResult(field, val);
    if (!data) return;

    // Fetch schema if not cached
    if (!linkedSchemas.value[dsId]) {
        try {
            const dataset = await getDataset(dsId);
            linkedSchemas.value[dsId] = dataset.schema;
            popup.datasetName = dataset.name;
        } catch {
            popup.datasetName = `Dataset #${dsId}`;
        }
    } else {
        popup.datasetName = `Dataset #${dsId}`;
    }

    popup.schema = linkedSchemas.value[dsId] || [];
    popup.recordId = typeof val === 'number' ? val : String(val);
    popup.data = data;
    popup.show = true;
};

const getFieldName = (key: string): string => {
    const field = popup.schema.find(f => f.key === key);
    return field?.name || key;
};
</script>

<style scoped>
.modal-enter-active { transition: opacity 0.15s ease; }
.modal-leave-active { transition: opacity 0.1s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
</style>
