<template>
  <div class="h-full flex flex-col overflow-hidden bg-surface-elevated px-3 py-2">
    <!-- Loading state -->
    <div v-if="isLoadingDocument" class="flex-1 flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>

    <template v-else>
      <Breadcrumb v-if="!pane" :items="breadcrumbItems" />
      <button v-if="saveFailed" role="alert" class="text-red-600" @click="flushDocument">Save failed. Retry</button>
      <!-- Editor + Split/Sidebar -->
      <div class="doc-layout flex-1 min-h-0 flex gap-4 relative"
        :class="{ 'drag-overlay-active': isDragOver }" @dragover="onDragOver" @dragenter="onDragEnter"
        @dragleave="onDragLeave" @drop="onDrop">

        <!-- Drag overlay -->
        <Transition name="fade">
          <div v-if="isDragOver"
            class="absolute inset-0 z-20 rounded-lg border-2 border-dashed border-accent bg-accent/5 flex items-center justify-center pointer-events-none">
            <div class="flex flex-col items-center gap-2 text-accent">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24"
                stroke="currentColor" stroke-width="1.5">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span class="text-sm font-medium">Drop document or resource to open in split view</span>
            </div>
          </div>
        </Transition>

        <!-- Editor area -->
        <div class="flex-1 min-w-0 flex flex-col min-h-0">
          <!-- Empty state for new documents -->
          <div v-if="isNewDocument && !docData.name && !htmlContent"
            class="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div class="text-center pointer-events-none opacity-60">
              <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="h-10 w-10 mx-auto text-text-muted mb-3" fill="none"
                viewBox="0 0 24 24" stroke="currentColor" stroke-width="1">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p class="text-sm text-text-muted font-medium">Start by naming your document above</p>
              <p class="text-xs text-text-muted mt-1">Then begin writing here</p>
            </div>
          </div>
          <EditorContent ref="editorContentRef" :resume-id="!isNewDocument ? String(route.params.id) : undefined" :content="docData?.content" :isSaving="isSaving"
            :savedSuccessfully="savedSuccessfully" :show-toc="showToc" @content-change="handleEditorContentChange"
            @toggle-comments="toggleComments" @highlight-comment="highlightComment"
            @comment-created="refreshCommentSidebar"
            :reading-points-controller="readingPointsController">
            <template #title>
              <textarea rows="1" aria-label="Document name" @keydown.enter.prevent :id="pane ? undefined : 'docName'" v-model="docData.name" @input="handleDocumentNameChange" required :title="docData.name" placeholder="Document name..."
            class="block [field-sizing:content] resize-none w-full min-w-0 max-h-36 p-2 bg-transparent border-0 border-b border-transparent text-2xl font-semibold text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent hover:border-text-muted transition-colors tracking-tight rounded-t-md focus:bg-surface-hover/50" />
            </template>
            <template #actions>
              <div class="flex items-center gap-1">
            <IconButton v-if="pane" icon="sidebar" label="Contents and comments" :active="showSidebar" @click="showSidebar=!showSidebar"/>
            <details class="relative">
              <summary title="Document actions" class="icon-control cursor-pointer" aria-label="Document actions"><AppIcon name="more"/></summary>
              <div class="absolute top-full right-0 z-30 bg-surface-elevated p-2 shadow-lg rounded-md border border-border flex gap-1">
            <Button v-if="!isNewDocument" variant="secondary" size="small" @click="exportDocx"
              :disabled="exportingDocx" title="Export as Word document (.docx)">
              <svg aria-hidden="true" v-if="exportingDocx" class="animate-spin h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" fill="none"
                viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                <path class="opacity-75" fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <svg aria-hidden="true" v-else class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span class="hidden sm:inline">DOCX</span>
            </Button>
            <Button v-if="!isNewDocument" variant="secondary" size="small" @click="exportPdf"
              :disabled="exportingPdf" title="Export as PDF">
              <svg aria-hidden="true" v-if="exportingPdf" class="animate-spin h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" fill="none"
                viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                <path class="opacity-75" fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <svg aria-hidden="true" v-else class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span class="hidden sm:inline">PDF</span>
            </Button>
            <Button v-if="!isNewDocument" variant="danger" size="small" @click="removeDoc"
              title="Remove document (Del)">
              <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span class="hidden sm:inline">Remove</span>
            </Button>
              </div>
            </details>
                <span v-if="pane" :ref="registerCloseTarget" class="contents" />
              </div>
            </template>
          </EditorContent>
        </div>

        <!-- Split View: Dropped Document -->
        <div v-if="splitViewActive && splitDocument"
          class="flex-shrink-0 w-full sm:w-[320px] lg:w-[400px] flex flex-col min-h-0">
          <div class="bg-surface-elevated rounded-2xl border border-accent/20 flex-shrink-0">
            <div class="flex items-center justify-between px-4 py-3 border-b border-border-light">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <span
                  class="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-accent" title="Split view panel"></span>
                <span class="text-sm font-semibold text-text-primary truncate">{{ splitDocument.name }}</span>
              </div>
              <SplitViewActions :link-to="`/document/${splitDocument.id}`" link-title="Open document"
                @close="closeSplitView" @swap="swapSplitDocument" />
            </div>
          </div>
          <div class="overflow-y-auto flex-1 min-h-0 mt-3 bg-surface-elevated rounded-2xl border border-border p-4">
            <EditorContent ref="splitEditorRef" :content="splitDocument.content || ''" :is-saving="false"
              :saved-successfully="false" />
          </div>
        </div>

        <!-- Split View: Dropped Resource -->
        <div v-if="splitViewActive && splitResource"
          class="flex-shrink-0 w-full sm:w-[320px] lg:w-[400px] flex flex-col min-h-0">
          <div class="bg-surface-elevated rounded-2xl border border-accent/20 flex-shrink-0">
            <div class="flex items-center justify-between px-4 py-3 border-b border-border-light">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <IconType :mimeType="splitResource.mimeType" />
                <span class="text-sm font-semibold text-text-primary truncate">{{ splitResource.name }}</span>
              </div>
              <SplitViewActions :link-to="`/resource/${splitResource.id}`" link-title="Open resource"
                @close="closeSplitView" />
            </div>
          </div>
          <div class="overflow-y-auto flex-1 min-h-0 mt-3 bg-surface-elevated rounded-2xl border border-border p-4">
            <div v-if="splitResource.content" class="prose max-w-none text-sm" v-html="splitResource.content"></div>
            <div v-else class="flex items-center justify-center py-12 text-sm text-text-muted">
              No extracted content available
            </div>
          </div>
        </div>

        <!-- Sidebar (TOC/Comments) -->
        <div v-if="!isNewDocument && showSidebar"
          class="pane-inspector flex-shrink-0 w-[280px] flex-col min-h-0 flex"
          :class="{ 'absolute right-0 top-0 bottom-0 z-30 bg-surface shadow-lg rounded-xl p-3 lg:relative lg:shadow-none lg:p-0 lg:bg-transparent': splitViewActive }">
          <div class="flex items-center gap-1 mb-3 flex-shrink-0">
            <ButtonGroup>
              <Button variant="secondary" size="small" :active="viewSideBar === 'toc'"
                @click="(viewSideBar = 'toc', refreshTocFromChild())" title="Table of Contents">
                TOC
              </Button>
              <Button variant="secondary" size="small" :active="viewSideBar === 'comments'"
                @click="viewSideBar = 'comments'" title="Comments">
                Comments
                <Badge v-if="commentCount > 0" variant="accent" class="ml-1.5 !py-0 !px-1.5 text-[10px]">
                  {{ commentCount }}
                </Badge>
              </Button>
              <Button variant="secondary" size="small" :active="viewSideBar === 'search'"
                @click="viewSideBar = 'search'" title="Search related content">
                <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </Button>
            </ButtonGroup>
            <!-- Close sidebar button when floating over split view -->
            <button aria-label="Close sidebar"
              class="ml-auto p-1 rounded text-text-muted hover:text-text-secondary transition-colors cursor-pointer"
              @click="showSidebar = false">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto">
            <CommentSidebar v-if="viewSideBar === 'comments'" ref="commentSidebarRef"
              :doc-id="String(route.params.id)" @comment-clicked="findAndHighlightCommentMark"
              @comment-deleted="removeCommentMark" @comment-added="loadCommentCount" />
            <TableOfContents v-else-if="viewSideBar === 'toc'" ref="tocRef" :editor="editorContentRef?.editor"
              :controller="readingPointsController" :target="editorScrollTarget" @scroll-to="scrollToPosition" />
            <SemanticSearchPanel v-else-if="viewSideBar === 'search'"
              :project-id="relationId(docData.project) || projectStore.currentProject?.id"
              @insert-link="insertSearchResultLink" />
          </div>
        </div>

        <!-- Floating sidebar toggle for mobile or when sidebar is hidden -->
        <button v-if="!pane && !isNewDocument && (!showSidebar || splitViewActive)"
          class="fixed bottom-4 right-4 lg:absolute lg:bottom-2 lg:right-2 z-20 p-2.5 bg-accent text-white rounded-full shadow-lg hover:bg-accent-dark transition-colors cursor-pointer"
          :class="{ 'hidden': showSidebar && !splitViewActive }"
          @click="showSidebar = !showSidebar" title="Toggle sidebar (TOC/Comments)">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
            stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M4 6h16M4 12h16M4 18h7" />
          </svg>
        </button>
      </div>
    </template>

    <!-- Confirm Modal -->
    <ConfirmModal :is-open="showRemoveDocModal" title="Remove Document"
      message="Are you sure you want to remove this document?" confirm-text="Remove" cancel-text="Cancel"
      confirm-variant="danger" @confirm="handleRemoveDocConfirm" @cancel="handleRemoveDocCancel" />
  </div>
</template>

<script setup lang="ts">
import type { LookupResult } from '../services/search/useLookup';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { useDocument, type DocumentRecord } from '../services/documents/useDocument';
import { useThread } from '../services/threads/useThread';
import { useResource, type Resource } from '../services/resources/useResource';
import { useCommentList } from '../services/comments/useCommentList';
import { useDragDrop } from '../composables/useDragDrop';
import AppIcon from '../components/ui/AppIcon.vue';
import IconButton from '../components/ui/IconButton.vue';
import {provideChatSource} from '../composables/useChatSources';
import { registerCitationTarget } from '../composables/useCitationTargets';
import {usePane} from '../composables/useWorkbench';
import {usePendingWrites} from '../composables/usePendingWrites';
import { useAutoSave } from '../composables/useAutoSave';
import apiClient from '../services/api';
import { ref, onMounted, computed, watch, nextTick, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import EditorContent from '../components/editor/EditorContent.vue';
import Breadcrumb from '../components/ui/Breadcrumb.vue';
import { useProjectStore } from '../store/projectStore';
import CommentSidebar from '../components/comments/CommentSidebar.vue';
import { useReadingPointsController } from '../components/readingPoints/useReadingPointsController';
import TableOfContents from '../components/editor/TableOfContents.vue';
import Button from '../components/ui/Button.vue';
import ButtonGroup from '../components/ui/ButtonGroup.vue';
import Badge from '../components/ui/Badge.vue';
import ConfirmModal from '../components/ui/ConfirmModal.vue';
import IconType from '../components/resources/IconType.vue';
import LoadingSpinner from '../components/ui/LoadingSpinner.vue';
import SplitViewActions from '../components/doc/SplitViewActions.vue';
import SemanticSearchPanel from '../components/doc/SemanticSearchPanel.vue';

const htmlContent = ref('');
const editorContentRef = ref<InstanceType<typeof EditorContent> | null>(null);
const splitEditorRef = ref(null);
const docData = ref<Partial<DocumentRecord> & { name: string }>({ name: '', content: '' });
const pane=usePane();
function registerCloseTarget(element: unknown) {
  pane?.closeTarget?.(element instanceof HTMLElement ? element : null);
}
registerCitationTarget({
  name: () => docData.value.name,
  selection() {
    const editor = editorContentRef.value?.editor;
    if (!editor?.isEditable || editor.isDestroyed) return null;
    const { selection, doc } = editor.state;
    const { from, to, empty, $from, $to } = selection;
    if (empty || !$from.sameParent($to) || !$from.parent.inlineContent ||
        !editorContentRef.value?.editorScrollRef?.clientWidth) return null;
    const original = doc.textBetween(from, to);
    // Do not overwrite inline objects, citations or a selection that has since changed.
    if (!original || original.length !== to - from) return null;
    return {
      original,
      replace(replacement: string) {
        if (!replacement.trim() || editorContentRef.value?.editor !== editor || editor.isDestroyed ||
            !editor.isEditable || !editorContentRef.value?.editorScrollRef?.clientWidth ||
            editor.state.doc !== doc || !editor.state.selection.eq(selection)) return false;
        return editor.chain().focus().insertContentAt({ from, to }, { type: 'text', text: replacement }).run();
      },
    };
  },
  insert(text, label, href) {
    const editor = editorContentRef.value?.editor;
    if (!editor?.isEditable || editor.isDestroyed || !editorContentRef.value?.editorScrollRef?.clientWidth) return false;
    return editor.chain().focus().insertContentAt(editor.state.selection.to, [
      { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
      { type: 'paragraph', content: [{ type: 'text', text: label, marks: [{ type: 'link', attrs: {href} }] }] },
    ]).run();
  },
});
provideChatSource(()=>{
  const editor=editorContentRef.value?.editor;
  if(!editor||editor.isDestroyed||!editorContentRef.value?.editorScrollRef?.clientWidth)return null;
  const {from,to,empty,$from}=editor.state.selection;
  const path = docData.value.id ? '/document/' + docData.value.id : undefined;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name !== 'table' || !empty) continue;
    const rows: string[] = [];
    node.forEach(row => {
      const cells: string[] = [];
      row.forEach(cell => { cells.push(cell.textContent); });
      rows.push(cells.join('\t'));
    });
    return {path, name:docData.value.name + ' · table', content:rows.join('\n')};
  }
  return {path, name:docData.value.name+(empty?'':' · selection'),content:empty?editor.getText():editor.state.doc.textBetween(from,to,'\n')};
});
const route = useRoute();
const router = useRouter();
const isSaving = ref(false);
const savedSuccessfully = ref(false);
const saveFailed = ref(false);
const { loadDocument, saveDocument, createDocument, removeDocument } = useDocument();
const { loadThread } = useThread();
const { isDragOver, handleDragOver, handleDragEnter, handleDragLeave, handleDrop } = useDragDrop();
const thread = ref(null);
const projectStore = useProjectStore();
const isNewDocument = computed(() => route.params.id === 'new' && !docData.value.id);
const viewSideBar = ref<'toc' | 'comments' | 'search' | 'hidden'>(isNewDocument.value ? 'hidden' : 'toc');
const showToc = computed(() => showSidebar.value && viewSideBar.value === 'toc');
const tocRef = ref(null);
const showRemoveDocModal = ref(false);
const isLoadingDocument = ref(false);
const showSidebar = ref(!pane && !isNewDocument.value);
const evidenceFromRoute = () => {
  const evidence = route.query.evidence;
  return typeof evidence === 'string' ? evidence : '';
};

const focusEvidenceFromRoute = async () => {
  const evidence = evidenceFromRoute();
  if (!evidence) return;
  await nextTick();
  editorContentRef.value?.focusEvidence?.(evidence);
};


// Reading points (marcas de lectura y puntos de libro)
const readingPointsController = useReadingPointsController(() => String(route.params.id || ''), 'doc');
const editorScrollTarget = computed(() => editorContentRef.value?.editorScrollRef ?? null);

// Comment count
const commentCount = ref(0);
const { comments: commentListData, loadComments: fetchComments } = useCommentList();

const loadCommentCount = async () => {
  if (isNewDocument.value) return;
  try {
    await fetchComments(String(route.params.id), 'doc');
    commentCount.value = commentListData.value.length;
  } catch {
    commentCount.value = 0;
  }
};

// Split view state
const splitViewActive = ref(false);
const splitDocument = ref<Partial<DocumentRecord> & { name: string } | null>(null);
const splitResource = ref<Resource | null>(null);

const closeSplitView = () => {
  splitViewActive.value = false;
  splitDocument.value = null;
  splitResource.value = null;
};

const swapSplitDocument = async () => {
  if (!splitDocument.value || isNewDocument.value) return;

  const currentDocData = { ...docData.value };
  const splitDocId = splitDocument.value.id;

  // Navigate to the split document's page
  router.push(`/document/${splitDocId}`);

  // Set the current doc as the new split view
  splitDocument.value = currentDocData;
  splitViewActive.value = true;
};

// Drag-and-drop handlers
const onDragOver = (event: DragEvent) => {
  event.preventDefault();
  event.stopPropagation();
  handleDragOver(event);
};

const onDragEnter = (event: DragEvent) => {
  event.preventDefault();
  event.stopPropagation();
  handleDragEnter(event);
};

const onDragLeave = (event: DragEvent) => {
  event.preventDefault();
  event.stopPropagation();
  handleDragLeave(event);
};

const onDrop = async (event: DragEvent) => {
  event.preventDefault();
  event.stopPropagation();

  const droppedData = handleDrop(event);

  if (droppedData && droppedData.type === 'document') {
    try {
      const document = droppedData.document;
      if (document && document.id && String(document.id) !== String(route.params.id)) {
        if (pane) return pane.beside('/document/'+document.id);
        const fullDocument = await loadDocument(document.id);
        splitResource.value = null;
        splitDocument.value = fullDocument;
        splitViewActive.value = true;
      }
    } catch (error) {
      console.error('Failed to load document for split view:', error);
    }
  } else if (droppedData && droppedData.type === 'resource') {
    try {
      const droppedResource = droppedData.resource as { id?: number | string } | undefined;
      if (droppedResource && droppedResource.id) {
        if (pane) return pane.beside('/resource/'+droppedResource.id);
        const { loadResource } = useResource();
        const fullResource = await loadResource(String(droppedResource.id));
        splitDocument.value = null;
        splitResource.value = fullResource;
        splitViewActive.value = true;
      }
    } catch (error) {
      console.error('Failed to load resource for split view:', error);
    }
  }
};

const toggleComments = (value?: boolean) => {
  if (typeof value === 'boolean') {
    viewSideBar.value = value ? 'comments' : 'hidden';
  } else {
    viewSideBar.value = viewSideBar.value === 'comments' ? 'hidden' : 'comments';
  }
};

const refreshTocFromChild = () => {
  try {
    if (tocRef.value && typeof tocRef.value.extractHeadings === 'function') {
      tocRef.value.extractHeadings();
    }
  } catch (e) {
    // ignore
  }
};

watch(viewSideBar, (newVal) => {
  if(newVal==='comments')showSidebar.value=true;
  if (newVal === 'toc') refreshTocFromChild();
});

const breadcrumbItems = computed(() => {
  const items = [];

  items.push({
    name: projectStore.currentProject?.name,
    path: `/project/${projectStore.currentProject?.id}`,
    icon: 'project'
  });

  if (thread.value) {
    items.push({
      name: thread.value.name,
      path: `/thread/${thread.value.id}`,
      icon: 'thread'
    });
  }

  if (isNewDocument.value) {
    items.push({
      name: 'New Document',
      icon: 'document'
    });
  } else if (docData.value) {
    items.push({
      name: docData.value.name,
      icon: 'document'
    });
  }

  return items;
});

const relationId = (relation: unknown): number | undefined => {
  const value = typeof relation === 'object' && relation !== null
    ? (relation as { id?: unknown }).id
    : relation;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
};

const loadDocumentData = async () => {
  const id = route.params.id;

  isLoadingDocument.value = true;
  docData.value = { name: '', content: '' };
  thread.value = null;
  closeSplitView();

  try {
    if (!isNewDocument.value) {
      docData.value = await loadDocument(String(id));
    }

    const threadId = relationId(route.query.threadId) || relationId(docData.value.thread);
    let projectId = isNewDocument.value
      ? relationId(route.query.projectId) || projectStore.currentProject?.id
      : relationId(docData.value.project);

    try {
      if (threadId) {
        thread.value = await loadThread(String(threadId));

        if (thread.value?.project) {
          projectId = relationId(thread.value.project) ?? projectId;
        }
      }
    } catch (error) {
      console.error('Error loading hierarchy data for breadcrumbs:', error);
    }

    if (isNewDocument.value) {
      docData.value = {
        name: '',
        content: '',
        thread: threadId ? Number(threadId) : null,
        project: projectId ? Number(projectId) : null
      };
    }

    pane?.describe({name:docData.value.name || 'Document',threadId,projectId:relationId(docData.value.project) || projectId});
    htmlContent.value = docData.value.content;
  } finally {
    isLoadingDocument.value = false;
  }

  // Load comment count after document is ready
  loadCommentCount();
  await focusEvidenceFromRoute();
};

onMounted(loadDocumentData);

watch(() => route.params.id, (newId, oldId) => {
  if (newId !== oldId && route.path.startsWith('/document/')) {
    loadDocumentData();
    readingPointsController.load();
  }
});
watch(() => route.query.evidence, () => {
  focusEvidenceFromRoute();
});

let leaving = false;
let creating = false;
const autoSave = useAutoSave(async () => {
  if (docData.value && (isNewDocument.value || saveFailed.value || htmlContent.value !== docData.value.content)) {
    try {
      const submitted = htmlContent.value;
      const original = docData.value;

      if (isNewDocument.value) {
        if(!original.name.trim()) return;
        const createdName = original.name;
        const created = await createDocument({
          name: docData.value.name,
          content: htmlContent.value,
          citationFormat: docData.value.citationFormat,
          threadId: relationId(docData.value.thread),
          projectId: relationId(docData.value.project),
        });
        docData.value = { ...created, name: original.name };
        creating = true;
        if (createdName !== original.name) nameAutoSave.trigger();
        if (htmlContent.value === submitted) htmlContent.value = created.content ?? submitted;
        else autoSave.trigger();
      } else {
        await saveDocument(original.id, { content: submitted });
        if(htmlContent.value===submitted)original.content=submitted;
      }
      if (creating && !leaving && htmlContent.value === docData.value.content && await nameAutoSave.flush()) {
        creating = false;
        await router.replace({path: '/document/'+docData.value.id, query:route.query});
      }
      savedSuccessfully.value = true;
      saveFailed.value=false;
    } catch (error) {
      saveFailed.value=true;
      throw error;
    } finally {
      isSaving.value = false;

      setTimeout(() => {
        savedSuccessfully.value = false;
      }, 3000);
    }
  } else {
    isSaving.value = false;
  }
}, 1000);

const nameAutoSave = useAutoSave(async () => {
  const name = docData.value.name?.trim();
  if (isNewDocument.value || !docData.value.id || !name) return;

  try {
    await saveDocument(docData.value.id, { name });
    if(docData.value.name.trim()===name) docData.value.name = name;
    pane?.describe({name,threadId:relationId(docData.value.thread),projectId:relationId(docData.value.project)});
    saveFailed.value=false;
    savedSuccessfully.value = true;
  } catch (error) {
    saveFailed.value=true;
    throw error;
  } finally {
    isSaving.value = false;
    setTimeout(() => {
      savedSuccessfully.value = false;
    }, 3000);
  }
}, 1000);

const handleDocumentNameChange = () => {
  docData.value.name = docData.value.name.replace(/[\r\n]+/g, ' ');
  if (!docData.value.name.trim()) return;
  if (isNewDocument.value) {
    autoSave.trigger();
    return;
  }

  isSaving.value = true;
  savedSuccessfully.value = false;
  nameAutoSave.trigger();
};

const handleEditorContentChange = (content: string) => {
  htmlContent.value = content;
  if (!docData.value.name?.trim()) return;

  isSaving.value = true;
  savedSuccessfully.value = false;

  autoSave.trigger();
};

async function flushDocument(){
  if (!docData.value.name?.trim() && htmlContent.value && htmlContent.value !== '<p></p>') {
    saveFailed.value = true;
    return false;
  }
  const ok=await autoSave.flush();
  const named=await nameAutoSave.flush();
  saveFailed.value=!(ok && named);
  return !saveFailed.value;
}
if(pane) pane.beforeClose(flushDocument);
else {
  async function finishDraft(){
    leaving = true;
    const saved = await flushDocument();
    if (!saved) leaving = false;
    return saved;
  }
  usePendingWrites(finishDraft);
  const stop = router.beforeEach(to => {
    if (docData.value.id && to.path === '/document/'+docData.value.id) return true;
    return finishDraft();
  });
  onUnmounted(stop);
}

// Keyboard shortcuts
const handleKeydown = (e: KeyboardEvent) => {
  if (pane && !pane.active()) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (docData.value.name && htmlContent.value !== docData.value.content) {
      handleEditorContentChange(htmlContent.value);
    }
    void flushDocument();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  autoSave.cancel();
  nameAutoSave.cancel();
});

// -- Search result link insertion --
const insertSearchResultLink = (result: LookupResult) => {
  if (!editorContentRef.value || !editorContentRef.value.editor) return;
  const editor = editorContentRef.value.editor;
  const url = `/document/${result.id}`;
  editor.chain().focus().setLink({ href: url }).insertContent(result.name).run();
};

const commentSidebarRef = ref(null);

const highlightComment = (commentId: string) => {
  if (commentSidebarRef.value) {
    commentSidebarRef.value.highlightComment(commentId);
  }
};

function findCommentMarkPosition(doc: ProseMirrorNode, commentId: string): { from: number; to: number } | null {
  let result: { from: number; to: number } | null = null;

  doc.descendants((node, pos) => {
    if (result) return false;

    const marks = node.marks.filter(
      mark => mark.type.name === 'comment' && mark.attrs.commentId === commentId
    );

    if (marks.length > 0) {
      result = {
        from: pos,
        to: pos + node.nodeSize
      };
      return false;
    }

    return true;
  });

  return result;
}

const findAndHighlightCommentMark = (commentId: string) => {
  if (!editorContentRef.value?.editor) return;

  const editor = editorContentRef.value.editor;
  const doc = editor.state.doc;

  const position = findCommentMarkPosition(doc, commentId);

  if (position) {
    editor.commands.setTextSelection(position);
    editor.chain().focus().run();

    const commentMark = document.querySelector(`span[data-comment-id="${commentId}"]`) as HTMLElement | null;
    if (commentMark) {
      commentMark.style.backgroundColor = 'var(--color-accent-subtle, rgba(99, 102, 241, 0.2))';
      commentMark.style.transition = 'background-color 0.5s ease';

      setTimeout(() => {
        commentMark.style.backgroundColor = '';
      }, 2000);
    }
  }
};

const removeCommentMark = (commentId: string) => {
  if (!editorContentRef.value?.editor) return;

  const editor = editorContentRef.value.editor;
  const doc = editor.state.doc;

  const position = findCommentMarkPosition(doc, commentId);

  if (position) {
    editor.commands.setTextSelection({ from: position.from, to: position.to });
    editor.commands.unsetComment();
    handleEditorContentChange(editor.getHTML());
  }

  // Update comment count
  loadCommentCount();
};

// Export to DOCX / PDF
const exportingDocx = ref(false);
const exportingPdf = ref(false);

const exportDoc = async (format: 'docx' | 'pdf') => {
  if (!docData.value.id) return;
  const isDocx = format === 'docx';
  const refFlag = isDocx ? exportingDocx : exportingPdf;
  refFlag.value = true;
  try {
    const response = await apiClient.get(`/docs/${docData.value.id}/export/${format}`, {
      responseType: 'blob',
    });

    const contentDisposition = response.headers['content-disposition'];
    let filename = `${docData.value.name || 'document'}.${format}`;
    if (contentDisposition) {
      const match = contentDisposition.match(/filename="?([^";\n]+)"?/);
      if (match) filename = match[1];
    }

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error(`Failed to export document as ${format.toUpperCase()}:`, error);
  } finally {
    refFlag.value = false;
  }
};

const exportDocx = () => exportDoc('docx');
const exportPdf = () => exportDoc('pdf');

const removeDoc = async () => {
  if (!docData.value.id) return;
  showRemoveDocModal.value = true;
};

const handleRemoveDocConfirm = async () => {
  showRemoveDocModal.value = false;
  if (!docData.value.id) return;
  try {
    if (!await flushDocument())return;
    await removeDocument(docData.value.id);
    if(pane)return pane.removed();
    if (thread.value) {
      router.push(`/thread/${thread.value.id}`);
    } else {
      router.push(`/project/${projectStore.currentProject?.id}`);
    }
  } catch (error) {
    console.error('Failed to remove document:', error);
  }
};

const handleRemoveDocCancel = () => {
  showRemoveDocModal.value = false;
};

const scrollToPosition = (position: number) => {
  if (editorContentRef.value && editorContentRef.value.scrollToPosition) {
    editorContentRef.value.scrollToPosition(position);
  }
};

// -- Comment sidebar refresh --
const refreshCommentSidebar = () => {
  loadCommentCount();
  if (viewSideBar.value === 'comments' && commentSidebarRef.value) {
    // Force remount by toggling
    viewSideBar.value = 'hidden';
    nextTick(() => {
      viewSideBar.value = 'comments';
    });
  }
};
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
