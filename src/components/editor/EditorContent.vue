<template>
    <div class="editor-container">
        <EditorToolbar :editor="editor" :is-saving="isSaving" :saved-successfully="savedSuccessfully"
            :show-comments="showComments" :show-toc="showToc" :context="context" @add-comment="handleAddCommentRequest"
            @add-mark="handleAddMark" @remove-mark="handleRemoveMark"
            @add-reference="showInsertReferenceModal = true" @add-dataset-view="showDatasetViewModal = true"
            @add-dataset-chart="showDatasetChartModal = true" @add-canvas-view="showCanvasViewModal = true"
            @add-timeline-view="showTimelineViewModal = true"
            @convert-table-to-dataset="handleConvertTableToDataset"
            @add-reading-point="handleAddReadingPoint"
            @add-section-point="handleAddSectionPoint"
            @marker-applied="emit('marker-applied')">
            <template #actions><slot name="actions" /></template>
        </EditorToolbar>
        <div class="editor-scroll-wrapper">
            <div class="flex-1 py-5 px-6 overflow-auto bg-surface-elevated min-h-[300px] outline-none font-sans leading-relaxed editor-content"
                ref="editorScrollRef"
                spellcheck="false" autocorrect="off" autocomplete="off" data-gramm="false" data-enable-grammarly="false"
                data-lt-tmp-id="false" data-lt-active="false" data-lt-autocomplete="off" data-lt-spellcheck="false">
                <div v-if="$slots.title" class="mx-auto max-w-[1020px] pr-8"><slot name="title" /></div>
                <div class="editor-with-gutter mx-auto max-w-[1020px]" ref="editorWithGutterRef">
                    <div class="editor-main">
                        <template v-if="editor">
                            <editor-content :style="cssVars" :editor="editor" />
                        </template>
                    </div>
                    <div v-if="context !== 'summary'" class="marker-gutter">
                        <button type="button" v-for="m in markerPositions" :key="m.id"
                            class="block text-left marker-gutter-icon"
                            :class="`marker-gutter-icon-${m.type}`"
                            :style="{ top: m.top + 'px' }"
                            :title="m.label + ': ' + m.text"
                            @click="handleMarkerGutterClick(m.id)">
                            {{ m.icon }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
        <CommentModal :is-visible="showCommentModal" :selected-text="selectedCommentText" :is-loading="isCommentLoading"
            @save="saveComment" @cancel="cancelComment" />
        <ReadingPointsLayer v-if="showReadingPoints" ref="readingPointsLayerRef"
            :controller="readingPointsController" :target="editorScrollRef" :enabled="showReadingPoints" />
        <InsertReferenceModal
            v-model="showInsertReferenceModal"
            :entries="bibliographyEntries"
            :citation-style="(props.citationFormat as CitationStyle)"
            :existing-ref-ids="citedBibIds"
            :context="context"
            :project-id="projectId"
            @select="handleReferenceInsert"
        />
        <DatasetViewConfigModal v-model="showDatasetViewModal" @insert="handleDatasetViewInsert" />
        <DatasetChartConfigModal v-model="showDatasetChartModal" @insert="handleDatasetChartInsert" />
        <CanvasViewConfigModal v-model="showCanvasViewModal" @insert="handleCanvasViewInsert" />
        <TimelineViewConfigModal v-model="showTimelineViewModal" @insert="handleTimelineViewInsert" />
        <TableToDatasetModal v-model="showTableToDatasetModal" :table-data="parsedTableData"
            :project-id="projectId" @created="handleTableDatasetCreated" />
    </div>
</template>

<script setup lang="ts">
import type { Editor as CoreEditor } from '@tiptap/core';
import type { DatasetField } from '../../services/datasets/useDatasets';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { ReadingPoint } from '../../services/readingPoints/useReadingPoints';
import { sessionKey, usePane } from '../../composables/useWorkbench';
import { shallowRef, ref, onMounted, onBeforeUnmount, watch, computed, nextTick, type PropType } from 'vue';
import { registerReferenceEditor } from '../knowledge/selectionReference';
import { Editor, EditorContent } from '@tiptap/vue-3';
import { Decoration, DecorationSet } from 'prosemirror-view'
import { Plugin } from 'prosemirror-state';
import StarterKit from '@tiptap/starter-kit';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Color from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import CommentExtension from './extensions/CommentExtension';
import MarkExtension, { MARK_CONFIG, type MarkType } from './extensions/MarkExtension';
import { MathExtension } from './extensions/MathExtension';
import { VideoExtension } from './extensions/VideoExtension';
import EditorToolbar from './EditorToolbar.vue';
import CommentModal from '../comments/CommentModal.vue';
import ReadingPointsLayer from '../readingPoints/ReadingPointsLayer.vue';
import { useReadingPointsController } from '../readingPoints/useReadingPointsController';
import { useRoute } from 'vue-router';
import { useMarkUpdate } from '../../services/marks/useMarkUpdate';
import { useMarkDelete } from '../../services/marks/useMarkDelete';
import { useEditorAnnotations } from './composables/useEditorAnnotations';
import InsertReferenceModal from '../../components/references/InsertReferenceModal.vue';
import Image from '@tiptap/extension-image';
import { ReferenceNode, type RefType } from './extensions/ReferenceExtension';
import { DatasetViewExtension } from './extensions/DatasetViewExtension';
import { DatasetChartExtension } from './extensions/DatasetChartExtension';
import { CanvasViewExtension } from './extensions/CanvasViewExtension';
import { TimelineViewExtension } from './extensions/TimelineViewExtension';
import DatasetViewConfigModal from './DatasetViewConfigModal.vue';
import DatasetChartConfigModal from './DatasetChartConfigModal.vue';
import CanvasViewConfigModal from './CanvasViewConfigModal.vue';
import TimelineViewConfigModal from '../../components/canvas/TimelinePickerModal.vue';
import TableToDatasetModal from './TableToDatasetModal.vue';
import { parseTableFromEditor, type ParsedTable } from './utils/parseTableFromEditor';
import { normalizeTableWidths } from './utils/normalizeTableWidths';
import { useBibliography } from '../../services/bibliography/useBibliography';
import type { CitationStyle } from '../../services/citations/citationFormatter';
import { findEvidenceFragments } from '../../utils/evidenceFocus';
import 'katex/dist/katex.min.css';

const props = defineProps({
    content: {
        type: String,
        default: ''
    },
    isSaving: {
        type: Boolean,
        default: false
    },
    savedSuccessfully: {
        type: Boolean,
        default: false
    },
    showToc: {
        type: Boolean,
        default: false
    },
    resumeId: String,
    context: {
        type: String,
        default: 'document' // 'document' or 'resource'
    },
    projectId: {
        type: Number,
        default: null,
    },
    citationFormat: {
        type: String,
        default: 'apa',
    },
    readingPointsController: {
        type: Object as PropType<ReturnType<typeof useReadingPointsController>>,
        default: null,
    },
});

const emit = defineEmits([
    'content-change',
    'toggle-comments',
    'highlight-comment',
    'highlight-mark',
    'comment-created',
    'marker-applied',
]);

const editor = shallowRef<Editor | null>(null);
const isMounted = ref(false);
const route = useRoute();
const { updateMark } = useMarkUpdate();
const { deleteMark } = useMarkDelete();
const {
    showComments,
    showCommentModal,
    selectedCommentText,
    isCommentLoading,
    toggleComments,
    handleAddCommentRequest,
    saveComment,
    cancelComment,
    markContentMap,
    applyMark,
    loadDocumentMarks,
} = useEditorAnnotations(editor, emit, props);
const readingPointsLayerRef = ref<InstanceType<typeof ReadingPointsLayer> | null>(null);
const readingPointsController = props.readingPointsController
    ?? useReadingPointsController(
        () => String(route.params.id || ''),
        props.context === 'resource' ? 'resource' : 'doc',
    );
const showReadingPoints = props.context !== 'summary' && props.context !== 'knowledge';

const handleAddReadingPoint = () => readingPointsLayerRef.value?.saveReadingAt(-1, -1);
const handleAddSectionPoint = () => readingPointsLayerRef.value?.saveSectionAt(-1, -1);
const pane=usePane();
const onReadingPointKeydown = (event: KeyboardEvent) => {
    if(pane && !pane.active())return;
    if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return;
    const key = event.key.toLowerCase();
    if (key === 'm') {
        event.preventDefault();
        handleAddReadingPoint();
    } else if (key === 'k') {
        event.preventDefault();
        handleAddSectionPoint();
    }
};
const matches = ref([]);
const showInsertReferenceModal = ref(false);
const showDatasetViewModal = ref(false);
const showDatasetChartModal = ref(false);
const showCanvasViewModal = ref(false);
const showTimelineViewModal = ref(false);
const showTableToDatasetModal = ref(false);
watch(showTableToDatasetModal, async (open) => {
    if (open) return;
    await nextTick();
    const current = editor.value;
    if (current && !current.isDestroyed && current.view.dom.getClientRects().length) {
        current.commands.focus(null, { scrollIntoView: false });
    }
});
const parsedTableData = ref<ParsedTable | null>(null);
const { entries: bibliographyEntries, loadByProject, loadGlobal } = useBibliography();
let currentDecorations = DecorationSet.empty

// -- Marker gutter --
const editorScrollRef = ref<HTMLElement | null>(null);
const editorWithGutterRef = ref<HTMLElement | null>(null);
const markerPositions = ref<Array<{ id: string; type: string; icon: string; label: string; text: string; top: number }>>([]);

const updateMarkerPositions = () => {
    if (!editorWithGutterRef.value || !editor.value) {
        markerPositions.value = [];
        return;
    }
    const container = editorWithGutterRef.value;
    const scrollEl = editorScrollRef.value;
    if (!scrollEl) return;

    const containerRect = container.getBoundingClientRect();
    const spans = container.querySelectorAll<HTMLElement>('[data-mark-id], [data-marker-id]');
    const seen = new Set<string>();
    const positions: typeof markerPositions.value = [];

    spans.forEach((span) => {
        const id = span.dataset.markId || span.dataset.markerId;
        if (!id || seen.has(id)) return;
        seen.add(id);

        const type = (span.dataset.markType || span.dataset.markerType || 'highlight') as MarkType;
        const config = MARK_CONFIG[type] || MARK_CONFIG.highlight;
        const rect = span.getBoundingClientRect();
        // Position relative to the flex container (which is the gutter's parent)
        const top = rect.top - containerRect.top;

        positions.push({
            id,
            type,
            icon: config.icon,
            label: config.label,
            text: (span.textContent || '').slice(0, 40),
            top,
        });
    });

    markerPositions.value = positions;
};

const handleMarkerGutterClick = (markerId: string) => {
    if (!editor.value) return;

    const el = editorWithGutterRef.value?.querySelector(`[data-mark-id="${markerId}"], [data-marker-id="${markerId}"]`) as HTMLElement | null;
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Flash highlight
        el.style.transition = 'box-shadow 0.3s ease, background-color 0.3s ease';
        el.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.5)';
        el.style.backgroundColor = 'rgba(59, 130, 246, 0.2)';
        setTimeout(() => {
            el.style.boxShadow = '';
            el.style.backgroundColor = '';
        }, 2000);
    }
};

const initialSettings = { fontSize: 16, fontFamily: 'sans-serif', paragraphSpacing: 1.5 };
const settings = ref({ ...initialSettings });

const cssVars = ref({
    '--font-size-p': settings.value.fontSize.toString(),
    '--font-family': settings.value.fontFamily,
    '--paragraph-spacing': settings.value.paragraphSpacing.toString(),
});

function createSearchDecorationPlugin(getDecorations: () => DecorationSet) {
    return new Plugin({
        props: {
            decorations() {
                return getDecorations()
            },
        },
    })
}

const highlightComment = (commentId: string) => {
    emit('highlight-comment', commentId);
};

const onMarkClick = (markId: string) => {
    emit('highlight-mark', markId);
    const el = editorWithGutterRef.value?.querySelector(`[data-mark-id="${markId}"]`) as HTMLElement | null;
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
};

const handleAddMark = (selection: { text: string; from: number; to: number; type?: MarkType }) => {
    applyMark({
        text: selection.text,
        from: selection.from,
        to: selection.to,
        type: selection.type || 'highlight',
    });
};

const onMarkShortcut = (type: MarkType) => {
    if (!editor.value) return false;
    const { from, to } = editor.value.state.selection;
    if (from === to) return false;
    const text = editor.value.state.doc.textBetween(from, to);
    handleAddMark({ text, from, to, type });
    return true;
};

const checkForMarkChanges = (editor: CoreEditor) => {
    if (markContentMap.value.size === 0) return;

    const doc = editor.state.doc;
    const markChanges = new Map<string, string>();

    const processNode = (node: ProseMirrorNode) => {
        const marks = node.marks.filter((mark) => mark.type.name === 'textMark');

        if (marks.length > 0) {
            const content = node.text;

            marks.forEach((mark) => {
                const markId = mark.attrs.markId;
                const originalContent = markContentMap.value.get(markId);

                if (originalContent && content !== originalContent && !markChanges.has(markId)) {
                    markChanges.set(markId, content);
                }
            });
        }
    };

    doc.descendants((node) => {
        if (node.isText) {
            processNode(node);
        }
        return true;
    });

    if (markChanges.size > 0) {
        markChanges.forEach((newContent, markId) => {
            updateMark(markId, newContent)
                .then(() => {
                    markContentMap.value.set(markId, newContent);
                    console.log(`Updated mark ${markId} with new content: ${newContent}`);
                })
                .catch(error => {
                    console.error(`Error updating mark ${markId}:`, error);
                });
        });
    }
};

const handleDatasetViewInsert = (config: { datasetId: number; datasetName: string; fields: string[]; filters: { field: string; operator: string; value: string }[] }) => {
    editor.value
        .chain()
        .focus()
        .insertDatasetView(config)
        .run();
};

const handleDatasetChartInsert = (config: { chartId: number; chartName: string; datasetId: number; datasetName: string }) => {
    editor.value
        .chain()
        .focus()
        .insertDatasetChart(config)
        .run();
};

const handleCanvasViewInsert = (config: { canvasId: number; canvasName: string }) => {
    editor.value
        .chain()
        .focus()
        .insertCanvasView(config)
        .run();
};

const handleTimelineViewInsert = (config: { timelineId: number; timelineName: string; filterMode: string; epochId?: string; dateFrom?: string; dateTo?: string }) => {
    editor.value
        .chain()
        .focus()
        .insertTimelineView(config)
        .run();
};

const handleConvertTableToDataset = () => {
    if (!editor.value) return;
    const parsed = parseTableFromEditor(editor.value);
    if (!parsed || parsed.headers.length === 0) return;
    parsedTableData.value = parsed;
    showTableToDatasetModal.value = true;
};

const handleTableDatasetCreated = (info: { datasetId: number; datasetName: string; schema: DatasetField[]; replaceTable: boolean }) => {
    if (info.replaceTable && parsedTableData.value?.tablePos && editor.value) {
        const { from, to } = parsedTableData.value.tablePos;
        editor.value.chain().focus()
            .deleteRange({ from, to })
            .insertDatasetView({
                datasetId: info.datasetId,
                datasetName: info.datasetName,
                fields: info.schema.map(f => f.key),
                filters: [],
            })
            .run();
    }
};

const handleReferenceInsert = (item: { refId: string; refType: RefType; label: string; displayMode: string }) => {
    if (!editor.value) return;
    editor.value
        .chain()
        .focus()
        .insertReference({
            refId: item.refId,
            refType: item.refType,
            label: item.label,
            displayMode: item.displayMode,
        })
        .run();

    const style = props.citationFormat as string;
    if (item.refType === 'bibliography' && (style === 'ieee' || style === 'vancouver')) {
        renumberCitations();
    }
};

const renumberCitations = () => {
    if (!editor.value) return;
    const doc = editor.value.state.doc;
    const order: string[] = [];
    const seen = new Set<string>();
    doc.descendants((node: ProseMirrorNode) => {
        if (node.type.name === 'referenceNode' && node.attrs['data-ref-type'] === 'bibliography') {
            const id = node.attrs['data-ref-id'];
            if (id != null && !seen.has(id)) {
                seen.add(id);
                order.push(id);
            }
        }
    });
    const tr = editor.value.state.tr;
    let changed = false;
    const style = props.citationFormat as string;
    doc.descendants((node: ProseMirrorNode, pos: number) => {
        if (node.type.name === 'referenceNode' && node.attrs['data-ref-type'] === 'bibliography') {
            const id = node.attrs['data-ref-id'];
            const idx = order.indexOf(id) + 1;
            const newLabel = style === 'vancouver' ? `(${idx})` : `[${idx}]`;
            if (node.attrs['data-label'] !== newLabel) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, 'data-label': newLabel });
                changed = true;
            }
        }
    });
    if (changed) {
        editor.value.view.dispatch(tr);
    }
};

const citedBibIds = computed<string[]>(() => {
    if (!editor.value) return [];
    const ids: string[] = [];
    const seen = new Set<string>();
    editor.value.state.doc.descendants((node: ProseMirrorNode) => {
        if (node.type.name === 'referenceNode' && node.attrs['data-ref-type'] === 'bibliography') {
            const id = node.attrs['data-ref-id'];
            if (id != null && !seen.has(id)) {
                seen.add(id);
                ids.push(id);
            }
        }
    });
    return ids;
});

const applySettings = () => {
    cssVars.value = {
        '--font-size-p': settings.value.fontSize.toString(),
        '--font-family': settings.value.fontFamily || 'sans-serif',
        '--paragraph-spacing': settings.value.paragraphSpacing.toString(),
    };
};

const loadAndApplySettings = async () => {
    if (window.electronAPI && window.electronAPI.getSettings) {
        const loaded = await window.electronAPI.getSettings();
        if (loaded) {
            settings.value = {
                fontSize: loaded.fontSize ?? initialSettings.fontSize,
                fontFamily: loaded.fontFamily ?? initialSettings.fontFamily,
                paragraphSpacing: loaded.paragraphSpacing ?? initialSettings.paragraphSpacing,
            };
        }
    }
    applySettings();
};

onMounted(async () => {
    isMounted.value = true;
    window.addEventListener('keydown', onReadingPointKeydown);

    editor.value = new Editor({
        extensions: [
            StarterKit.configure({
                heading: {
                    levels: [1, 2, 3],
                },
                blockquote: {
                    HTMLAttributes: {
                        class: 'border-l-4 border-border pl-4 my-2 text-text-muted',
                    },
                },
                codeBlock: {
                    HTMLAttributes: {
                        class: 'code-block',
                    },
                },
                code: {
                    HTMLAttributes: {
                        class: 'inline-code',
                    },
                },
                link: false,
                underline: false,
            }),
            Table.configure({
                resizable: true,
                HTMLAttributes: {
                    class: 'border-collapse w-full my-2',
                },
            }),
            TableRow,
            TableHeader.configure({
                HTMLAttributes: {
                    class: 'bg-surface-hover font-semibold',
                },
            }),
            TableCell.configure({
                HTMLAttributes: {
                    class: 'border border-border p-2',
                },
            }),
            Underline,
            TextStyle,
            Color,
            Highlight.configure({
                multicolor: true,
            }),
            TextAlign.configure({
                types: ['heading', 'paragraph'],
            }),
            Link.configure({
                openOnClick: false,
                autolink: true,
                linkOnPaste: true,
                HTMLAttributes: {
                    class: 'text-blue-500 underline cursor-pointer',
                    target: '_blank',
                    rel: 'noopener noreferrer',
                },
            }),
            Placeholder.configure({
                placeholder: 'Start writing...',
            }),
            CommentExtension.configure({
                HTMLAttributes: {
                    class: 'bg-yellow-100 rounded px-1',
                },
                onCommentClick: (commentId) => {
                    highlightComment(commentId);
                    if (!showComments.value) {
                        toggleComments();
                    }
                },
            }),
            MarkExtension.configure({
                onMarkClick: onMarkClick,
                onMarkShortcut: onMarkShortcut,
            }),
            MathExtension,
            VideoExtension,
            ReferenceNode.configure({
                getEntries: () => bibliographyEntries.value,
                citationStyle: (props.citationFormat || 'apa') as CitationStyle,
            }),
            DatasetViewExtension,
            DatasetChartExtension,
            CanvasViewExtension,
            TimelineViewExtension,
            Image.configure({
                inline: false,
                allowBase64: true,
            }),
        ],
        content: props.content || '<p></p>',
        autofocus: !pane,
        editable: true,
        editorProps: {
            transformPastedHTML: normalizeTableWidths,
        },
        onUpdate: ({ editor }) => {
            const html = editor.getHTML();
            checkForMarkChanges(editor);
            emit('content-change', html);
            nextTick(() => updateMarkerPositions());
        },
    });

    if (editor.value) {
        registerReferenceEditor(editor.value);
        editor.value.registerPlugin(createSearchDecorationPlugin(() => currentDecorations))
    }

    await loadDocumentMarks();
    if (props.projectId) {
        loadByProject(props.projectId);
    } else {
        loadGlobal();
    }
    loadAndApplySettings();

    if(pane && props.resumeId && editor.value && editorScrollRef.value && !editor.value.isDestroyed){
        trackPosition(editor.value,editorScrollRef.value,sessionKey()+'-doc-'+props.resumeId);
    }
    // Initial marker gutter update
    nextTick(() => updateMarkerPositions());

    // Update marker gutter on scroll (positions are relative to viewport so need recalc)
    if (editorScrollRef.value) {
        editorScrollRef.value.addEventListener('scroll', updateMarkerPositions);
    }
});

let releasePosition: (()=>void)|undefined;
function trackPosition(instance:Editor,element:HTMLElement,key:string){
    let timer:ReturnType<typeof setTimeout>;
    let observer:ResizeObserver|undefined;
    let dirty=false;
    const save=()=>{
        clearTimeout(timer);
        if(!dirty||instance.isDestroyed)return;
        const {from,to}=instance.state.selection;
        try{
            localStorage.setItem(key,JSON.stringify({from,to,top:element.scrollTop,size:instance.state.doc.content.size}));
            dirty=false;
        }catch{/* Positions are optional. */}
    };
    const schedule=()=>{
        if(!element.clientHeight)return;
        dirty=true;
        clearTimeout(timer);timer=setTimeout(save,250);
    };
    function restore(){
        if(!element.clientHeight||instance.isDestroyed)return;
        observer?.disconnect();
        if(!route.query.evidence && !instance.isFocused){
            try{
                const pos=JSON.parse(localStorage.getItem(key)||'null');
                if(pos && pos.size===instance.state.doc.content.size && Number.isInteger(pos.from)
                    && Number.isInteger(pos.to) && pos.from>=1 && pos.to>=pos.from && pos.to<=pos.size){
                    instance.commands.setTextSelection({from:pos.from,to:pos.to});
                    if(Number.isFinite(pos.top))element.scrollTop=pos.top;
                }
            }catch{/* Use the default caret for an unreadable position. */}
        }
        element.addEventListener('scroll',schedule,{passive:true});
        instance.on('selectionUpdate',schedule);
        window.addEventListener('pagehide',save);
    }
    if(element.clientHeight)restore();
    else if(typeof ResizeObserver!=='undefined'){
        observer=new ResizeObserver(restore);
        observer.observe(element);
    }
    releasePosition=()=>{
        observer?.disconnect();save();
        element.removeEventListener('scroll',schedule);
        instance.off('selectionUpdate',schedule);
        window.removeEventListener('pagehide',save);
    };
}
onBeforeUnmount(() => {
    releasePosition?.();
    isMounted.value = false;
    window.removeEventListener('keydown', onReadingPointKeydown);
    if (editorScrollRef.value) {
        editorScrollRef.value.removeEventListener('scroll', updateMarkerPositions);
    }
    if (editor.value) {
        editor.value.destroy();
    }
});

watch(() => props.content, (newContent) => {
    if (editor.value && newContent !== editor.value.getHTML()) {
        editor.value.commands.setContent(newContent || '<p></p>',{emitUpdate:false});
        nextTick(() => updateMarkerPositions());
    }
}, { deep: true });

watch(
    () => settings.value,
    () => {
        applySettings();
    },
    { deep: true }
);

const setLink = (url: string) => {
    if (url === '' || url === undefined) {
        editor.value.chain().focus().extendMarkRange('link').unsetLink().run();
        return;
    }

    // Make sure the URL has a valid protocol
    if (!/^https?:\/\//i.test(url) && !url.startsWith('#')) {
        url = 'https://' + url;
    }

    editor.value
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: url, target: '_blank' })
        .run();
};

const handleRemoveMark = async (markId: string) => {
    try {
        if (!editor.value) return;

        editor.value.chain()
            .focus()
            .extendMarkRange('textMark')
            .unsetMark('textMark')
            .run();

        await deleteMark(markId);
        markContentMap.value.delete(markId);
    } catch (error) {
        console.error('Error removing mark:', error);
    }
};

const findCommentMarkPosition = (commentId: string): { from: number; to: number } | null => {
    if (!editor.value) return null;
    let result: { from: number; to: number } | null = null;
    editor.value.state.doc.descendants((node: ProseMirrorNode, pos: number) => {
        if (result) return false;
        const marks = node.marks.filter(
            (mark) => mark.type.name === 'comment' && mark.attrs.commentId === commentId,
        );
        if (marks.length > 0) {
            result = { from: pos, to: pos + node.nodeSize };
            return false;
        }
        return true;
    });
    return result;
};

const findAndHighlightCommentMark = (commentId: string) => {
    if (!editor.value) return;
    const position = findCommentMarkPosition(commentId);
    if (!position) return;
    editor.value.commands.setTextSelection(position);
    editor.value.chain().focus().run();

    const commentMark = document.querySelector(`span[data-comment-id="${commentId}"]`) as HTMLElement | null;
    if (commentMark) {
        commentMark.style.transition = 'background-color 0.5s ease';
        commentMark.style.backgroundColor = 'var(--color-accent-subtle, rgba(99, 102, 241, 0.2))';
        commentMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
            commentMark.style.backgroundColor = '';
        }, 2000);
    }
};

const removeCommentMark = (commentId: string) => {
    if (!editor.value) return;
    const position = findCommentMarkPosition(commentId);
    if (!position) return;
    editor.value.commands.setTextSelection({ from: position.from, to: position.to });
    editor.value.commands.unsetComment();
    emit('content-change', editor.value.getHTML());
};

const search = (text: string) => {
    matches.value = [];
    const decorations: Decoration[] = [];
    editor.value.state.doc.descendants((node, pos) => {
        if (node.isText) {
            let index = node.text.indexOf(text);
            while (index !== -1) {
                const from = pos + index;
                const to = pos + index + text.length;

                matches.value.push({
                    from,
                    to,
                    match: text
                });
                decorations.push(
                    Decoration.inline(from, to, { class: 'search-highlight' })
                );

                index = node.text.indexOf(text, index + 1);
            }
        }
    });
    currentDecorations = DecorationSet.create(editor.value.state.doc, decorations)
    editor.value.view.dispatch(editor.value.state.tr)
    return matches.value.length;
}

const scrollTo = (index: number) => {
    if (!matches.value.length || index >= matches.value.length || !editor.value) return;

    const { from, to } = matches.value[index];

    editor.value.chain().setTextSelection({ from, to }).run();

    requestAnimationFrame(() => {
        try {
            const dom = editor.value.view.domAtPos(from);
            const element = dom.node.nodeType === 3 ? dom.node.parentElement : dom.node as HTMLElement;

            if (element && typeof element.scrollIntoView === 'function') {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } catch (e) {
            console.error('scrollTo error:', e);
        }
    });
};

const clearHighlights = () => {
    matches.value = [];
    currentDecorations = DecorationSet.empty;
    if (editor.value) {
        editor.value.view.dispatch(editor.value.state.tr);
    }
};
const focusEvidence = (quote: string) => {
    if (!editor.value) return false;

    const segments: Array<{ target: number; text: string }> = [];
    editor.value.state.doc.descendants((node, pos) => {
        if (node.isText) {
            segments.push({ target: pos, text: node.text || '' });
        }
    });
    const fragments = findEvidenceFragments(
        segments,
        quote,
    );
    if (!fragments.length) return false;

    const decorations = fragments.map((fragment) =>
        Decoration.inline(fragment.target + fragment.from,
            fragment.target + fragment.to,
            { class: 'search-highlight evidence-highlight' })
    );
    matches.value = fragments.map((fragment) => ({
        from: fragment.target + fragment.from,
        to: fragment.target + fragment.to,
        match: quote,
    }));
    currentDecorations = DecorationSet.create(editor.value.state.doc, decorations);
    editor.value.view.dispatch(editor.value.state.tr);
    scrollTo(0);
    return true;

};
const scrollToPosition = (position: number) => {
    if (!editor.value) return;

    // First, set the text selection at the position
    editor.value.chain().setTextSelection(position).run();
    editor.value.commands.focus();

    // Find the editor container element for proper scrolling
    const editorElement = editor.value.view.dom;
    const scrollContainer = editorElement.closest('.editor-content') || editorElement.parentElement;

    // Scroll the element into view with proper timing
    setTimeout(() => {
        try {
            const dom = editor.value.view.domAtPos(position);
            let targetElement = dom.node instanceof Element ? dom.node : dom.node.parentElement;

            // Find the actual heading element
            while (targetElement && !['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(targetElement.tagName)) {
                targetElement = targetElement.parentElement;
                if (!targetElement || targetElement === document.body) break;
            }

            if (targetElement && typeof targetElement.scrollIntoView === 'function') {
                // Use scrollIntoView with proper options for better positioning
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                    inline: 'nearest'
                });

                // Additional manual scroll adjustment to ensure proper viewport positioning
                setTimeout(() => {
                    if (scrollContainer?.scrollTop !== undefined) {
                        const elementRect = targetElement.getBoundingClientRect();
                        const containerRect = scrollContainer.getBoundingClientRect();

                        // Calculate the offset to position the heading near the top of the viewport
                        const offset = 20; // 20px from top
                        const currentScroll = scrollContainer.scrollTop;
                        const elementPosition = elementRect.top - containerRect.top;
                        const targetScroll = currentScroll + elementPosition - offset;

                        scrollContainer.scrollTo({
                            top: Math.max(0, targetScroll),
                            behavior: 'smooth'
                        });
                    }
                }, 100);
            }
        } catch (e) {
            console.error('scrollToPosition error:', e);
        }
    }, 150);
}; defineExpose({
    editor,
    editorScrollRef,
    readingPointsController,
    openReadingPoint(point: ReadingPoint) {
        readingPointsLayerRef.value?.openPoint(point);
    },
    setLink,
    search,
    scrollTo,
    scrollToPosition,
    clearHighlights,
    focusEvidence,
    findAndHighlightCommentMark,
    removeCommentMark,
    undo() {
        if (editor.value) {
            editor.value.commands.undo();
        }
    },
    redo() {
        if (editor.value) {
            editor.value.commands.redo();
        }
    },
});

</script>

<style scoped>
.editor-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    width: 100%;
}

.editor-scroll-wrapper {
    flex: 1 1 auto;
    min-height: 0;
    max-height: 100%;
    height: calc(100vh - 200px);
    overflow: hidden;
    display: flex;
    flex-direction: column;
}

.editor-content {
    position: relative;
    height: 100%;
    max-height: 100%;
    overflow-y: scroll;
    scrollbar-width: thin;
    scrollbar-color: var(--color-border) var(--color-surface-hover);
}

.editor-with-gutter {
    display: flex;
    min-height: 100%;
}

.editor-main {
    flex: 1;
    min-width: 0;
}

.marker-gutter {
    width: 32px;
    flex-shrink: 0;
    position: relative;
}

.marker-gutter-icon {
    position: absolute;
    right: 0;
    width: 26px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    cursor: pointer;
    border-radius: 6px;
    user-select: none;
    z-index: 5;
}

@media (prefers-reduced-motion: no-preference) {
    .marker-gutter-icon {
        transition: transform 0.15s, box-shadow 0.15s;
    }

    .marker-gutter-icon:hover {
        transform: scale(1.2);
    }
}

.marker-gutter-icon:hover {
    box-shadow: 0 1px 4px rgba(0,0,0,0.12);
}

.marker-gutter-icon-idea {
    background: rgba(59, 130, 246, 0.1);
}
.marker-gutter-icon-idea:hover {
    background: rgba(59, 130, 246, 0.2);
}

.marker-gutter-icon-important {
    background: rgba(239, 68, 68, 0.1);
}
.marker-gutter-icon-important:hover {
    background: rgba(239, 68, 68, 0.2);
}

.marker-gutter-icon-review {
    background: rgba(245, 158, 11, 0.1);
}
.marker-gutter-icon-review:hover {
    background: rgba(245, 158, 11, 0.2);
}

.marker-gutter-icon-highlight {
    background: rgba(255, 224, 130, 0.4);
}
.marker-gutter-icon-highlight:hover {
    background: rgba(255, 224, 130, 0.7);
}

.editor-content::-webkit-scrollbar {
    width: 8px;
}

.editor-content::-webkit-scrollbar-thumb {
    background: var(--color-border);
    border-radius: 4px;
}

.editor-content::-webkit-scrollbar-track {
    background: var(--color-surface-hover);
}

:deep(.search-highlight) {
    background-color: yellow;
    border-radius: 2px;
}

:deep(.ProseMirror) {
    min-height: 280px;
    padding: 0.5rem;
    outline: none;
    font-size: calc(var(--font-size-p) * 1px);
    margin-bottom: calc(var(--paragraph-spacing) * 0.5em);
    font-family: var(--font-family);
}

:deep(.ProseMirror :is(h1,h2,h3)) { font-weight: 650; letter-spacing: -.025em; }
:deep(.ProseMirror h1) {
    font-size: calc(var(--font-size-p) * 2.2px);
    margin-bottom: calc(var(--paragraph-spacing) * 1em);
    margin-top: calc(var(--paragraph-spacing) * 0.1em);
}

:deep(.ProseMirror h2) {
    font-size: calc(var(--font-size-p) * 1.45px);
    margin-bottom: calc(var(--paragraph-spacing) * 0.4em);
    margin-top: calc(var(--paragraph-spacing) * 0.1em);
}

:deep(.ProseMirror h3) {
    font-size: calc(var(--font-size-p) * 1.25px);
    margin-bottom: calc(var(--paragraph-spacing) * 0.35em);
    margin-top: calc(var(--paragraph-spacing) * 0.1em);
}

:deep(.ProseMirror p) {
    margin-bottom: calc(var(--paragraph-spacing) * 0.5em);
}

:deep(.ProseMirror p.is-editor-empty:first-child::before) {
    color: var(--color-text-muted);
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
}

.menu-item {
    background: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: 0.25rem;
    padding: 0.25rem 0.5rem;
    margin: 0 0.25rem;
    cursor: pointer;
}

.menu-item:hover {
    background-color: var(--color-surface-hover);
}

.menu-item.is-active {
    background-color: var(--color-border);
    font-weight: bold;
}

:deep(.editor-content table) {
    border-collapse: collapse;
    /* Fill the editor while honoring larger column widths from Tiptap. */
    width: 100%;
    min-inline-size: 100%;
    margin: 1rem 0;
}

:deep(.editor-content :is(td,th):has(.ProseMirror-trailingBreak:only-child)) { min-width: 3em; }
:deep(.editor-content :is(td,th) p:last-child) { margin-bottom: 0; }
:deep(.editor-content th) {
    background-color: var(--color-surface-hover);
    font-weight: 600;
    text-align: left;
    border: 1px solid var(--color-border);
    padding: 0.5rem;
}

:deep(.editor-content td) {
    border: 1px solid var(--color-border);
    padding: 0.5rem;
}

:deep(.editor-content tr:nth-child(even)) {
    background-color: var(--color-surface-hover);
}

:deep(.editor-content ul) {
    list-style-type: disc;
    padding-left: 2.5rem;
    margin: 0.5rem 0;
}

:deep(.editor-content ul li) {
    display: list-item;
    margin-bottom: 0.25rem;
    list-style-type: disc;
}

:deep(.editor-content ol) {
    list-style-type: decimal;
    padding-left: 2.5rem;
    margin: 0.5rem 0;
}

:deep(.editor-content ol li) {
    display: list-item;
    margin-bottom: 0.25rem;
}

:deep(.editor-content a) {
    color: #3b82f6;
    text-decoration: underline;
    cursor: pointer;
}

:deep(.editor-content a:hover) {
    color: #2563eb;
}

:deep(.editor-content blockquote) {
    border-left: 4px solid var(--color-border);
    padding-left: 1rem;
    margin: 0.5rem 0;
    color: var(--color-text-muted);
}

:deep(.comment-mark) {
    background-color: rgba(255, 255, 0, 0.3);
    border-bottom: 2px solid #FFD700;
    cursor: pointer;
    position: relative;
    display: inline;
    padding: 2px 0;
}

:deep(.comment-mark:hover) {
    background-color: rgba(255, 255, 0, 0.5);
}

:deep(.text-mark) {
    background-color: #FFE082;
    border-radius: 0.15rem;
    padding: 0.05rem 0.15rem;
    cursor: pointer;
}

/* Inline code */
:deep(.ProseMirror code),
:deep(.inline-code) {
    background-color: var(--color-surface-hover);
    border: 1px solid var(--color-border);
    border-radius: 4px;
    padding: 1px 5px;
    font-family: 'SF Mono', 'Fira Code', 'Fira Mono', Menlo, Consolas, monospace;
    font-size: 0.875em;
    color: #EB5757;
}

/* Code block */
:deep(.code-block),
:deep(.ProseMirror pre) {
    background-color: #1E1E2E;
    color: #CDD6F4;
    border-radius: 8px;
    padding: 32px 20px 16px 20px;
    margin: 12px 0;
    font-family: 'SF Mono', 'Fira Code', 'Fira Mono', Menlo, Consolas, monospace;
    font-size: 0.875em;
    line-height: 1.6;
    overflow-x: auto;
    white-space: pre;
    position: relative;
}

:deep(.ProseMirror pre)::before {
    content: attr(data-language);
    position: absolute;
    top: 6px;
    right: 12px;
    font-size: 0.7em;
    color: #7F849C;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-family: system-ui, sans-serif;
    pointer-events: none;
}

:deep(.ProseMirror pre code) {
    background: none;
    border: none;
    padding: 0;
    color: inherit;
    font-size: inherit;
}

/* Marker highlights */
:deep(.marker-highlight) {
    cursor: pointer;
    transition: background-color 0.2s;
}

:deep(.marker-highlight:hover) {
    filter: brightness(0.92);
}

:deep(.marker-type-idea) {
    background: rgba(59, 130, 246, 0.12);
    border-bottom: 2px solid #3B82F6;
}

:deep(.marker-type-important) {
    background: rgba(239, 68, 68, 0.12);
    border-bottom: 2px solid #EF4444;
}

:deep(.marker-type-review) {
    background: rgba(245, 158, 11, 0.12);
    border-bottom: 2px solid #F59E0B;
}

:deep(.marker-type-highlight) {
    background: #FFE082;
}

/* Legacy class names kept for content saved before the unified mark model. */
:deep(.marker-idea) {
    background: rgba(59, 130, 246, 0.12);
    border-bottom: 2px solid #3B82F6;
}

:deep(.marker-important) {
    background: rgba(239, 68, 68, 0.12);
    border-bottom: 2px solid #EF4444;
}

:deep(.marker-review) {
    background: rgba(245, 158, 11, 0.12);
    border-bottom: 2px solid #F59E0B;
}

/* Math nodes */
:deep(.math-node) {
    display: inline-block;
    vertical-align: middle;
    cursor: pointer;
}

:deep(.math-node:hover) {
    --math-node-background: #EDE9FE;
    --math-node-border: #C4B5FD;
}

/* Video embeds */
:deep(.video-embed) {
    margin: 12px 0;
    text-align: center;
}

:deep(.video-embed iframe) {
    max-width: 100%;
    border-radius: 8px;
}

:deep(.video-embed video) {
    max-width: 100%;
    border-radius: 8px;
}

/* Dataset View styling */
:deep(.dataset-view-wrapper) {
    margin: 12px 0;
    user-select: none;
}

:deep(.dataset-view-wrapper .dataset-view-node) {
    transition: box-shadow 0.15s ease;
}

:deep(.ProseMirror .dataset-view-wrapper.ProseMirror-selectednode .dataset-view-node) {
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.3);
}

/* Dataset Chart styling */
:deep(.dataset-chart-wrapper) {
    margin: 12px 0;
    user-select: none;
}

:deep(.dataset-chart-wrapper .dataset-chart-node) {
    transition: box-shadow 0.15s ease;
}

:deep(.ProseMirror .dataset-chart-wrapper.ProseMirror-selectednode .dataset-chart-node) {
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.3);
}

/* Canvas View styling */
:deep(.canvas-view-wrapper) {
    margin: 12px 0;
    user-select: none;
}

:deep(.canvas-view-wrapper .canvas-view-node) {
    transition: box-shadow 0.15s ease;
}

:deep(.ProseMirror .canvas-view-wrapper.ProseMirror-selectednode .canvas-view-node) {
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.3);
}

/* Timeline View styling */
:deep(.timeline-view-wrapper) {
    margin: 12px 0;
    user-select: none;
}

:deep(.timeline-view-wrapper .timeline-view-node) {
    transition: box-shadow 0.15s ease;
}

:deep(.ProseMirror .timeline-view-wrapper.ProseMirror-selectednode .timeline-view-node) {
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.3);
}

/* Image styling */
:deep(.ProseMirror img) {
    width: 100%;
    max-width: 100%;
    height: auto;
    margin: calc(var(--paragraph-spacing) * 0.5em) 0;
    border-radius: 6px;
}

:deep(.ProseMirror img.ProseMirror-selectednode) {
    outline: 3px solid #3B82F6;
    outline-offset: 2px;
}

/* Highlight mark backgrounds */
:deep(mark) {
    border-radius: 2px;
    padding: 1px 2px;
}
</style>
