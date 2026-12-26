<template>
  <div ref="surface" class="w-full h-full relative">
    <VueFlow :id="flowId" :delete-key-code="null" v-model:nodes="nodes" v-model:edges="edges" :node-types="nodeTypes" :default-viewport="viewport"
      :snap-to-grid="true" :snap-grid="[15, 15]" :connection-mode="ConnectionMode.Loose"
      :fit-view-on-init="!savedViewport" @viewport-change-end="saveViewport" class="canvas-flow" @nodes-change="onNodesChange"
      @edges-change="onEdgesChange" @connect="onConnect" @viewport-change="onViewportChange"
      @node-double-click="onNodeDoubleClick"
      @node-click="onNodeClick"
      @pane-click="onPaneClick"
      :class="{ 'cursor-crosshair': !!pendingTool }">
      <Background :gap="15" :size="1" />
      <Controls />
      <MiniMap :node-color="miniMapNodeColor" :mask-color="'rgba(0,0,0,0.15)'" />
    </VueFlow>
    <div v-if="canGroup || groupedSelection" class="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 rounded-lg shadow bg-surface-elevated p-1">
      <button v-if="canGroup" class="btn-secondary" @click="groupSelection">Group {{ getSelectedNodes.length }} items</button>
      <button v-if="groupedSelection" class="btn-secondary" @click="ungroupSelection">Ungroup</button>
    </div>
    <template v-if="proposals">
      <svg class="absolute inset-0 w-full h-full pointer-events-none z-10" aria-hidden="true">
        <line v-for="line in previewLines" :key="line.id" v-bind="line" stroke="currentColor"
          class="text-accent" stroke-width="2" stroke-dasharray="6 5" />
      </svg>
      <aside class="absolute right-3 top-3 z-20 max-h-[75%] w-72 max-w-[90%] overflow-auto bg-surface-elevated border border-border rounded-lg shadow-lg p-3 text-sm"
        aria-label="Review connections" @keydown.esc.stop="proposals=null">
        <h3 class="font-semibold mb-2">Connections · {{ chosen.length }} selected</h3>
        <p v-if="!proposals.length" class="text-text-muted">No new connections between these entities.</p>
        <label v-for="edge in proposals" :key="edge.id" class="flex items-start gap-2 py-2 border-b border-border">
          <input type="checkbox" class="mt-1" :value="edge.id" v-model="chosen" />
          <span>{{ findNode(edge.source)?.data.entityName }} → {{ findNode(edge.target)?.data.entityName }}
            <small class="block text-text-muted">{{ edge.label }}</small></span>
        </label>
        <div class="mt-3 flex justify-end gap-2">
          <button class="btn-secondary" @click="proposals=null">Cancel</button>
          <button class="btn-primary" :disabled="!chosen.length" @click="confirmConnections">Add connections</button>
        </div>
      </aside>
    </template>

    <div v-if="framing" ref="overlay" class="absolute inset-0 z-30 overflow-hidden touch-none cursor-crosshair" tabindex="0"
      role="group" aria-label="Select export area" @keydown.esc="framing=false" @pointerdown="startFrame" @pointermove="moveFrame" @pointerup="endFrame" @pointercancel="origin=null">
      <div class="absolute border-2 border-accent pointer-events-none" :style="{left:frame.x+'px',top:frame.y+'px',width:frame.width+'px',height:frame.height+'px',boxShadow:'0 0 0 200vw #11182755'}"/>
      <div class="absolute right-4 bottom-4 bg-surface-elevated shadow-lg border border-border rounded-lg px-4 py-3 flex flex-col gap-3 text-xs cursor-default max-w-[95%]" @pointerdown.stop>
        <strong class="text-sm text-text-primary">Export frame</strong>
        <span>Drag to resize · {{Math.round(frame.width*exportScale/viewport.zoom)}} × {{Math.round(frame.height*exportScale/viewport.zoom)}} px</span>
        <label class="flex items-center justify-between gap-3">Scale
          <select aria-label="Export scale" class="rounded bg-surface border border-border p-1" v-model.number="exportScale">
            <option v-for="scale in [1,2,3]" :key="scale" :value="scale">{{scale}}×</option>
          </select>
        </label>
        <label class="flex gap-2"><input type="checkbox" v-model="includeBackground" /> Include background</label>
        <button :disabled="exporting" @click="framing=false">Cancel</button>
        <button class="btn-secondary" :disabled="frame.width<8||frame.height<8||exporting" @click="exportAsImage(frame)">Export PNG</button>
      </div>
    </div>
    <div v-if="exportError" role="alert" class="absolute bottom-1 left-4 text-xs bg-surface-elevated p-2 text-red-500 z-40">{{exportError}} <button @click="exportError=''">Dismiss</button></div>
    <!-- Edge toolbar -->
    <div v-if="selectedEdge" class="absolute top-3 left-1/2 -translate-x-1/2 z-20
      flex items-center gap-0.5 bg-surface-elevated border border-border rounded-lg shadow-lg px-1.5 py-1">

      <!-- Edge type: smoothstep / bezier -->
      <button @click="updateEdgeProp('type', 'smoothstep')" title="Straight segments"
        :class="[edgeBtnClass, (selectedEdge.type === 'smoothstep' || !selectedEdge.type) && edgeActiveClass]">
        <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="4,4 4,20 20,20" />
        </svg>
      </button>
      <button @click="updateEdgeProp('type', 'default')" title="Curved line"
        :class="[edgeBtnClass, selectedEdge.type === 'default' && edgeActiveClass]">
        <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4,4 C4,20 20,4 20,20" />
        </svg>
      </button>

      <div class="h-4 w-px bg-border mx-0.5"></div>

      <!-- Arrow toggle -->
      <button @click="toggleArrow" title="Toggle arrow"
        :class="[edgeBtnClass, selectedEdge.data?.arrow && edgeActiveClass]">
        <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
        </svg>
      </button>

      <!-- Dashed toggle -->
      <button @click="toggleDashed" title="Toggle dashed"
        :class="[edgeBtnClass, selectedEdge.data?.dashed && edgeActiveClass]">
        <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3">
          <line x1="4" y1="12" x2="20" y2="12" />
        </svg>
      </button>

      <div class="h-4 w-px bg-border mx-0.5"></div>

      <!-- Edge color -->
      <div class="relative">
        <button @click="showEdgeColors = !showEdgeColors" title="Line color" :class="edgeBtnClass">
          <div class="w-3.5 h-3.5 rounded border border-border"
            :style="{ backgroundColor: selectedEdge.data?.color || '#94a3b8' }"></div>
        </button>
      </div>

      <!-- Delete edge -->
      <button @click="deleteSelectedEdge" title="Delete" :class="edgeBtnClass" class="!text-red-500">
        <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round"
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>

    <!-- Edge color picker (teleported) -->
    <Teleport to="body">
      <button type="button" v-if="showEdgeColors" class="text-left fixed inset-0 z-[9998]" @click="showEdgeColors = false"
          aria-label="Dismiss overlay"
          @keydown.esc.stop="showEdgeColors = false"></button>
      <div v-if="showEdgeColors" class="fixed z-[9999] bg-surface-elevated border border-border rounded-xl shadow-xl p-2.5"
        :style="edgeColorPos">
        <div class="grid grid-cols-5 gap-1.5">
          <button v-for="c in edgeColors" :key="c" @click="setEdgeColor(c)"
            class="w-7 h-7 rounded-lg border-2 cursor-pointer hover:scale-110 transition-transform"
            :class="(selectedEdge?.data?.color || '#94a3b8') === c ? 'border-accent shadow-sm' : 'border-transparent'"
            :style="{ backgroundColor: c }" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { usePane } from '../../composables/useWorkbench';
import { nanoid } from 'nanoid';
import { useId, shallowRef, ref, computed, watch, markRaw, onMounted, onBeforeUnmount, provide, type CSSProperties, type Ref } from 'vue';
import { VueFlow, ConnectionMode, MarkerType, useVueFlow, type Node, type Edge, type Connection } from '@vue-flow/core';
import { Background } from '@vue-flow/background';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/controls/dist/style.css';
import '@vue-flow/minimap/dist/style.css';

import TextNode from './nodes/TextNode.vue';
import ShapeNode from './nodes/ShapeNode.vue';
import BubbleNode from './nodes/BubbleNode.vue';
import CardNode from './nodes/CardNode.vue';
import ImageNode from './nodes/ImageNode.vue';
import DocRefNode from './nodes/DocRefNode.vue';
import ResourceRefNode from './nodes/ResourceRefNode.vue';
import ChartNode from './nodes/ChartNode.vue';
import TimelineNode from './nodes/TimelineNode.vue';
import EntityGraphNode from './nodes/EntityGraphNode.vue';

import type { CanvasData, CanvasEdgeData, CanvasNodeData, CanvasNodeType } from '../../types/canvas';
import apiClient from '../../services/api';
import { type RelationshipData } from '../../services/relationships/useRelationships';

const props = defineProps<{
  canvasData: CanvasData | null;
  projectId?: number;
  pendingTool: { type: string; data: CanvasNodeData } | null;
}>();

const emit = defineEmits<{
  'canvas-change': [data: CanvasData];
  'edit-image': [nodeId: string, currentSrc: string];
  'node-placed': [];
  'node-selected': [node: { id: string; type: string; data: CanvasNodeData } | null];
}>();

const nodeTypes = {
  text: markRaw(TextNode),
  shape: markRaw(ShapeNode),
  bubble: markRaw(BubbleNode),
  card: markRaw(CardNode),
  image: markRaw(ImageNode),
  docRef: markRaw(DocRefNode),
  resourceRef: markRaw(ResourceRefNode),
  chart: markRaw(ChartNode),
  timeline: markRaw(TimelineNode),
  entityGraph: markRaw(EntityGraphNode),
};

const nodes = ref([]) as Ref<Node<CanvasNodeData>[]>;
const edges = ref([]) as Ref<Edge<CanvasEdgeData>[]>;
const viewport = ref({ x: 0, y: 0, zoom: 1 });
let skipDataWatch = false;
let internalChange = false;

const pane=usePane();
const flowId='canvas-'+useId();
const { addSelectedNodes, getSelectedNodes, getSelectedEdges, removeNodes, removeEdges, findNode, screenToFlowCoordinate } = useVueFlow({id:flowId});
const groupedSelection = computed(() => getSelectedNodes.value.some(node => node.data.groupId));
const canGroup = computed(() => getSelectedNodes.value.length > 1 && !groupedSelection.value);
function groupSelection() {
  if (!canGroup.value) return;
  const groupId = nanoid();
  for (const node of getSelectedNodes.value) node.data = { ...node.data, groupId };
  emitChange();
}
function ungroupSelection() {
  const groups = new Set(getSelectedNodes.value.map(node => node.data.groupId).filter(Boolean));
  for (const node of nodes.value) {
    if (groups.has(node.data.groupId)) delete node.data.groupId;
  }
  emitChange();
}
const savedViewport = ref(false);
function saveViewport() {
  if (!skipDataWatch && nodes.value.length) emitChange();
}
// A canvas node only references its source. Other canvases may still use it.
const deleteNode = (nodeId: string) => {
  const node = findNode(nodeId);
  if (node) {

    removeNodes([node]);
    emitChange();
  }
};

const duplicateNode = (nodeId: string) => {
  const original = findNode(nodeId);
  if (!original) return;
  const newNode: Node<CanvasNodeData> = {
    id: `${original.type}-${Date.now()}`,
    type: original.type,
    position: { x: original.position.x + 30, y: original.position.y + 30 },
    data: { ...original.data, groupId: undefined },
  };
  nodes.value = [...nodes.value, newNode];
  emitChange();
};

const proposals = shallowRef<Edge<CanvasEdgeData>[] | null>(null);
const chosen = ref<string[]>([]);
const previewLines = computed(() => {
  const point = (id: string) => {
    const node = findNode(id);
    if (!node) return;
    return {
      x: (node.position.x + node.dimensions.width / 2) * viewport.value.zoom + viewport.value.x,
      y: (node.position.y + node.dimensions.height / 2) * viewport.value.zoom + viewport.value.y,
    };
  };
  return (proposals.value ?? []).flatMap(edge => {
    const from = point(edge.source), to = point(edge.target);
    return chosen.value.includes(edge.id) && from && to
      ? [{ id: edge.id, x1: from.x, x2: to.x, y1: from.y, y2: to.y }] : [];
  });
});
function connected(a: string, b: string) {
  return edges.value.some(e => (e.source === a && e.target === b) || (e.source === b && e.target === a));
}
function confirmConnections() {
  for (const edge of proposals.value ?? []) {
    if (chosen.value.includes(edge.id) && findNode(edge.source) && findNode(edge.target) && !connected(edge.source, edge.target)) {
      edges.value = [...edges.value, edge];
    }
  }
  proposals.value = null;
  emitChange();
}
let lookup = 0;
async function drawRelationships(nodeId: string) {
  const entities = nodes.value.filter(n => n.type === 'entityGraph' && n.data.entityName);
  if (entities.length < 2) return;
  const current = ++lookup;
  const names = entities.map(n => encodeURIComponent(String(n.data.entityName))).join(',');
  const useIds = entities.every(n => n.data.entityId != null);
  const scope = props.projectId ? 'project/' + props.projectId : 'all';
  const url = useIds ? '/relationships/' + scope : '/relationships/neighborhood?names=' + names
    + (props.projectId ? '&projectId=' + props.projectId : '');
  const endpoint = (key: number | string) => {
    const matches = entities.filter(node => useIds
      ? String(node.data.entityId) === String(key)
      : node.data.entityName?.toLowerCase() === String(key).toLowerCase());
    return matches.length === 1 ? matches[0].id : undefined;
  };
  const candidates: Edge<CanvasEdgeData>[] = [];
  const pairs = new Set<string>();
  const response = await apiClient.get<RelationshipData>(url).catch((): null => null);
  if (current !== lookup || !findNode(nodeId)) return;
  for (const rel of response?.data?.relationships ?? []) {
    const source = endpoint(rel.source), target = endpoint(rel.target);
    if (!source || !target || source === target || (source !== nodeId && target !== nodeId)) continue;
    const pair = JSON.stringify([source, target].sort());
    if (pairs.has(pair) || connected(source, target)) continue;
    pairs.add(pair);
    candidates.push({
      id: 'rel-' + nanoid(), source, target, type: 'smoothstep',
      label: rel.predicate.replaceAll('_', ' '),
      data: { arrow: true, color: '#6366f1' },
      style: { '--canvas-edge-color': '#6366f1' },
      markerEnd: { type: MarkerType.ArrowClosed, width: 12, height: 12, color: '#6366f1' },
    });
  }
  proposals.value = candidates;
  chosen.value = candidates.map(edge => edge.id);
}

provide('canvasDeleteNode', deleteNode);
provide('canvasDuplicateNode', duplicateNode);
provide('canvasDrawRelationships', drawRelationships);

const onKeyDown = (e: KeyboardEvent) => {
  if (proposals.value) {
    if (e.key === 'Escape') proposals.value = null;
    return;
  }
  if(framing.value)return;
  if ((pane && !pane.active()) || document.querySelector('dialog[open]')) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;

    const selectedNodes = getSelectedNodes.value;
    const selectedEdges = getSelectedEdges.value;
    if (selectedNodes.length > 0 || selectedEdges.length > 0) {
      e.preventDefault();
      if (selectedNodes.length > 0) {

        removeNodes(selectedNodes);
      }
      if (selectedEdges.length > 0) removeEdges(selectedEdges);
      emitChange();
    }
  }
};

onMounted(() => {
  document.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeyDown);
});

watch(() => props.canvasData, (data) => {
  if (data) {
    if (internalChange) { internalChange = false; return; }
    skipDataWatch = true;
    nodes.value = data.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: n.position,
      data: n.data,
      style: n.style && typeof n.style !== 'function' ? {
        width: n.style.width ? `${n.style.width}px` : undefined,
        height: n.style.height ? `${n.style.height}px` : undefined,
      } : undefined,
    }));
    edges.value = data.edges.map((e) => {
      const edgeData = e.data || {};
      const color = edgeData.color || '#94a3b8';
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
        type: e.type || 'smoothstep',
        label: e.label,
        data: edgeData,
        style: buildEdgeStyle(edgeData),
        markerEnd: edgeData.arrow ? { type: MarkerType.ArrowClosed, width: 12, height: 12, color } : undefined,
      };
    });
    if (data.viewport) {
      viewport.value = { ...data.viewport };
      savedViewport.value = Boolean(data.viewport.x || data.viewport.y || data.viewport.zoom !== 1);
    }
    setTimeout(() => { skipDataWatch = false; }, 0);
  }
}, { immediate: true });

// Watch for node data changes (e.g. text edits inside nodes via useNode)
watch(nodes, () => {
  if (skipDataWatch) return;
  emitChange();
}, { deep: true });

const emitChange = () => {
  const data: CanvasData = {
    nodes: nodes.value.map((n) => ({
      id: n.id,
      type: n.type as CanvasNodeType,
      position: n.position,
      data: n.data,
      style: n.style && typeof n.style !== 'function' ? {
        width: typeof n.style.width === 'string' ? Number.parseInt(n.style.width) : n.style.width,
        height: typeof n.style.height === 'string' ? Number.parseInt(n.style.height) : n.style.height,
      } : undefined,
    })),
    edges: edges.value.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      type: e.type,
      label: typeof e.label === 'string' ? e.label : undefined,
      data: e.data,
    })),
    viewport: viewport.value,
  };
  internalChange = true;
  emit('canvas-change', data);
};

const onNodesChange = () => emitChange();
const onEdgesChange = () => emitChange();
const onViewportChange = (vp: { x: number; y: number; zoom: number }) => {
  viewport.value = vp;
};

const onConnect = (connection: Connection) => {
  const newEdge: Edge = {
    id: `e-${connection.source}-${connection.target}-${Date.now()}`,
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle,
    targetHandle: connection.targetHandle,
    type: 'smoothstep',
    data: {},
    style: buildEdgeStyle({}),
  };
  edges.value = [...edges.value, newEdge];
  emitChange();
};

const onNodeClick = ({ node }: { node: Node }) => {
  if (node.data.groupId) {
    addSelectedNodes(nodes.value.filter(n => n.data.groupId === node.data.groupId)
      .map(n => findNode(n.id)!).filter(Boolean));
  }
  emit('node-selected', { id: node.id, type: node.type as string, data: node.data });
};

const onNodeDoubleClick = ({ node }: { node: Node }) => {
  if (node.type === 'image') {
    emit('edit-image', node.id, node.data.src || '');
  }
};

// --- Edge toolbar ---
const edgeBtnClass = 'p-1.5 rounded-md text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer flex items-center justify-center';
const edgeActiveClass = 'bg-accent-subtle !text-accent';
const showEdgeColors = ref(false);
const edgeColors = ['#94a3b8', '#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

const selectedEdge = computed(() => {
  const sel = getSelectedEdges.value;
  return sel.length === 1 ? sel[0] : null;
});

const edgeColorPos = computed(() => {
  // Position below the toolbar, centered
  return { top: '52px', left: '50%', transform: 'translateX(-50%)' };
});

function buildEdgeStyle(data: CanvasEdgeData | undefined) {
  const color = data?.color || '#94a3b8';
  const dashed = data?.dashed;
  return {
    '--canvas-edge-color': color,
    ...(dashed ? { strokeDasharray: '6 4' } : {}),
  };
}

const updateEdgeProp = (prop: string, value: string | boolean) => {
  if (!selectedEdge.value) return;
  const idx = edges.value.findIndex(e => e.id === selectedEdge.value!.id);
  if (idx === -1) return;
  const edge = edges.value[idx];

  if (prop === 'type') {
    edges.value[idx] = { ...edge, type: value as string, data: { ...edge.data }, style: buildEdgeStyle(edge.data) };
  } else {
    const newData = { ...edge.data, [prop]: value };
    edges.value[idx] = { ...edge, data: newData, style: buildEdgeStyle(newData) };
  }
  edges.value = [...edges.value];
  emitChange();
};

const toggleArrow = () => {
  if (!selectedEdge.value) return;
  const hasArrow = selectedEdge.value.data?.arrow;
  const idx = edges.value.findIndex(e => e.id === selectedEdge.value!.id);
  if (idx === -1) return;
  const edge = edges.value[idx];
  const newData = { ...edge.data, arrow: !hasArrow };
  const color = newData.color || '#94a3b8';
  edges.value[idx] = {
    ...edge,
    data: newData,
    style: buildEdgeStyle(newData),
    markerEnd: !hasArrow ? { type: MarkerType.ArrowClosed, width: 12, height: 12, color } : undefined,
  };
  edges.value = [...edges.value];
  emitChange();
};

const toggleDashed = () => {
  const current = selectedEdge.value?.data?.dashed;
  updateEdgeProp('dashed', !current);
};

const setEdgeColor = (color: string) => {
  showEdgeColors.value = false;
  if (!selectedEdge.value) return;
  const idx = edges.value.findIndex(e => e.id === selectedEdge.value!.id);
  if (idx === -1) return;
  const edge = edges.value[idx];
  const newData = { ...edge.data, color };
  const hasArrow = newData.arrow;
  edges.value[idx] = {
    ...edge,
    data: newData,
    style: buildEdgeStyle(newData),
    markerEnd: hasArrow ? { type: MarkerType.ArrowClosed, width: 12, height: 12, color } : undefined,
  };
  edges.value = [...edges.value];
  emitChange();
};

const deleteSelectedEdge = () => {
  if (!selectedEdge.value) return;
  removeEdges([selectedEdge.value]);
  emitChange();
};

const updateNodeData = (nodeId: string, data: CanvasNodeData) => {
  const node = nodes.value.find(n => n.id === nodeId);
  if (node) {
    node.data = { ...node.data, ...data };
    emitChange();
  }
};

const defaultSizes: Record<string, { width: number; height: number }> = {
  text: { width: 150, height: 40 },
  shape: { width: 60, height: 60 },
  'bubble-central': { width: 180, height: 80 },
  'bubble-topic': { width: 140, height: 56 },
  'bubble-sub': { width: 110, height: 44 },
  'card-person': { width: 160, height: 70 },
  'card-team': { width: 170, height: 70 },
  image: { width: 160, height: 120 },
  docRef: { width: 160, height: 36 },
  resourceRef: { width: 160, height: 36 },
  chart: { width: 300, height: 220 },
  timeline: { width: 240, height: 200 },
  entityGraph: { width: 120, height: 56 },
};

const resolveType = (type: string) => {
  if (type.startsWith('shape-')) return 'shape';
  if (type.startsWith('bubble-')) return 'bubble';
  if (type.startsWith('card-')) return 'card';
  return type;
};

const addNodeAt = (type: string, data: CanvasNodeData, x: number, y: number) => {
  const realType = resolveType(type);
  const size = defaultSizes[type] || defaultSizes[realType] || { width: 150, height: 40 };
  const newNode: Node<CanvasNodeData> = {
    id: `${realType}-${Date.now()}`,
    type: realType,
    position: { x: x - size.width / 2, y: y - size.height / 2 },
    data,
    style: { width: `${size.width}px`, height: `${size.height}px` },
  };
  nodes.value = [...nodes.value, newNode];
  emitChange();
};

const addNode = (type: string, data: CanvasNodeData = {}, style?: CSSProperties) => {
  const centerX = (-viewport.value.x + 400) / viewport.value.zoom;
  const centerY = (-viewport.value.y + 300) / viewport.value.zoom;
  const realType = resolveType(type);
  const size = defaultSizes[type] || defaultSizes[realType] || { width: 150, height: 40 };
  const newNode: Node<CanvasNodeData> = {
    id: `${realType}-${Date.now()}`,
    type: realType,
    position: { x: centerX, y: centerY },
    data,
    style: { width: `${size.width}px`, height: `${size.height}px`, ...style },
  };
  nodes.value = [...nodes.value, newNode];
  emitChange();
};



const onPaneClick = (event: MouseEvent) => {
  emit('node-selected', null);
  if (!props.pendingTool) return;
  const position = screenToFlowCoordinate({ x: event.clientX, y: event.clientY });
  addNodeAt(props.pendingTool.type, { ...props.pendingTool.data }, position.x, position.y);
  emit('node-placed');
};

const miniMapNodeColor = (node: Node) => {
  switch (node.type) {
    case 'shape': return '#818cf8';
    case 'bubble': return '#60a5fa';
    case 'card': return '#a78bfa';
    case 'image': return '#34d399';
    case 'docRef': return '#6366f1';
    case 'resourceRef': return '#10b981';
    case 'chart': return '#f59e0b';
    case 'timeline': return '#14b8a6';
    case 'entityGraph': return '#f97316';
    default: return '#94a3b8';
  }
};

const surface=ref<HTMLElement>(),overlay=ref<HTMLElement>(),framing=ref(false),exporting=ref(false),exportError=ref('');
const frame=ref({x:0,y:0,width:0,height:0});
const origin=ref<{x:number;y:number}|null>(null);
const exportScale=ref(1),includeBackground=ref(true);
function selectFrame(){
  const el=surface.value;
  if(!el)return;
  framing.value=true;
  frame.value={x:24,y:24,width:Math.max(0,el.clientWidth-48),height:Math.max(0,el.clientHeight-96)};
  requestAnimationFrame(()=>overlay.value?.focus());
}
function point(e:PointerEvent){
  const box=overlay.value!.getBoundingClientRect();
  return {x:Math.round(Math.max(0,Math.min(box.width,e.clientX-box.left))),y:Math.round(Math.max(0,Math.min(box.height,e.clientY-box.top)))};
}
function startFrame(e:PointerEvent){
  if(e.button!==0||exporting.value)return;
  overlay.value!.setPointerCapture(e.pointerId);
  origin.value=point(e);
}
function moveFrame(e:PointerEvent){
  const a=origin.value;
  if(!a)return;
  const b=point(e);
  frame.value={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)};
}
function endFrame(e:PointerEvent){
  moveFrame(e);origin.value=null;
}
const exportAsImage = async (area?:typeof frame.value) => {
  const root=surface.value;
  const el=root?.querySelector<HTMLElement>('.canvas-flow .vue-flow__transformationpane');
  if(!el||!root||exporting.value)return;
  exportError.value='';
  exporting.value=true;
  const pixelRatio=area?exportScale.value/Math.max(0.01,viewport.value.zoom):1;
  const rect=area??{x:0,y:0,width:root.clientWidth,height:root.clientHeight};
  // Inline edge styles so html-to-image renders them correctly
  const edgePaths = el.querySelectorAll('.vue-flow__edge-path');
  const originalStyles: { el: SVGElement; style: string }[] = [];
  edgePaths.forEach((path) => {
    const svgPath = path as SVGElement;
    originalStyles.push({ el: svgPath, style: svgPath.getAttribute('style') || '' });
    const computed = getComputedStyle(svgPath);
    svgPath.setAttribute('style',
      `stroke: ${computed.stroke || '#94a3b8'}; stroke-width: ${computed.strokeWidth || '1.5'}; fill: none;`
    );
  });

  // Remove marker-end references (they render as black blocks)
  const markerPaths = el.querySelectorAll('[marker-end]');
  const originalMarkers: { el: SVGElement; marker: string }[] = [];
  markerPaths.forEach((path) => {
    const svgPath = path as SVGElement;
    originalMarkers.push({ el: svgPath, marker: svgPath.getAttribute('marker-end') || '' });
    svgPath.removeAttribute('marker-end');
  });

  try {
    if (rect.width * rect.height * pixelRatio ** 2 > 32000000 || Math.max(rect.width,rect.height)*pixelRatio > 16384) {
      exportError.value='Choose a smaller area or scale.';
      return;
    }
    const {toPng}=await import('html-to-image');
    const transform=getComputedStyle(el).transform;
    const dataUrl = await toPng(el, {
      width:rect.width,height:rect.height,pixelRatio,
      style:{transformOrigin:'0 0',transform:'translate(-'+rect.x+'px,-'+rect.y+'px) '+(transform==='none'?'':transform)},
      backgroundColor: area && !includeBackground.value ? undefined : getComputedStyle(document.documentElement).getPropertyValue('--color-surface-base')?.trim() || '#f8fafc',
      filter: (node) => {
        if (node instanceof HTMLElement) {
          if (node.classList?.contains('vue-flow__handle')) return false;
          if (node.classList?.contains('vue-flow__resize-control')) return false;
        }
        return true;
      },
    });

    const link = document.createElement('a');
    link.download = area?'canvas-frame.png':'canvas.png';
    link.href = dataUrl;
    link.click();
    framing.value=false;
  } catch {
    exportError.value='Image export failed. Please try again.';
  } finally {
    exporting.value=false;
    // Restore original styles and markers
    originalStyles.forEach(({ el: svgEl, style }) => svgEl.setAttribute('style', style));
    originalMarkers.forEach(({ el: svgEl, marker }) => svgEl.setAttribute('marker-end', marker));

  }
};

defineExpose({ addNode, updateNodeData, selectFrame, exportAsImage });
</script>

<style>
.canvas-flow {
  background-color: var(--color-surface-base, #f8fafc);
}

.canvas-flow.cursor-crosshair,
.canvas-flow.cursor-crosshair .vue-flow__pane {
  cursor: crosshair;
}

.canvas-flow .vue-flow__edge .vue-flow__edge-path {
  stroke: var(--canvas-edge-color, #94a3b8);
  stroke-width: 1.5;
}

.canvas-flow .vue-flow__edge.selected .vue-flow__edge-path {
  stroke: var(--color-accent, #6366f1);
  stroke-width: 2;
}

.canvas-flow .vue-flow__connection-path {
  stroke: var(--color-accent, #6366f1);
  stroke-width: 1.5;
  stroke-dasharray: 5 5;
}

.canvas-flow .vue-flow__minimap {
  background-color: var(--color-surface-elevated, #fff);
  border: 1px solid var(--color-border, #e2e8f0);
  border-radius: 0.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
</style>
