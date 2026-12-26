<template>
  <div v-if="failed" class="h-full flex flex-col">
    <div class="flex justify-end"><slot name="actions" /></div>
    <iframe
      class="w-full h-full border-0"
      :src="src + '#toolbar=1&navpanes=0'"
      type="application/pdf"
      :title="name"
    />
  </div>
  <section v-else class="flex flex-col h-full min-h-0 text-xs" aria-label="PDF reader">
    <div class="flex items-center flex-wrap gap-1 px-2 py-1 border-b border-border">
      <button class="icon-control" aria-label="Previous page" :disabled="page <= 1" @click="go(page - 1)">
        ‹
      </button>
      <input
        type="number"
        aria-label="Page number"
        class="w-14 text-center bg-surface rounded border border-border py-1"
        :value="page"
        min="1"
        :max="count"
        @change="changePage"
        @keydown.enter="($event.target as HTMLInputElement).blur()"
      />
      <span class="text-text-muted tabular-nums">/ {{ count || '…' }}</span>
      <button class="icon-control" aria-label="Next page" :disabled="page >= count" @click="go(page + 1)">
        ›
      </button>
      <button class="icon-control" aria-label="Zoom out" :disabled="zoom <= 0.5" @click="zoom -= 0.25">
        −
      </button>
      <button
        class="px-1 hover:text-accent"
        :aria-label="fitPage ? 'Fit width' : 'Fit page'"
        :title="fitPage ? 'Fit width' : 'Fit page'"
        @click="
          fitPage = !fitPage;
          zoom = 1;
        "
      >
        {{ zoom === 1 ? (fitPage ? 'Full page' : 'Fit width') : Math.round(zoom * 100) + '%' }}
      </button>
      <button class="icon-control" aria-label="Zoom in" :disabled="zoom >= 3" @click="zoom += 0.25">+</button>
      <input
        v-model="query"
        @input="linkedQuote = false"
        type="search"
        aria-label="Find in PDF"
        placeholder="Find in PDF"
        class="bg-surface ml-auto min-w-0 w-28 px-2 py-1 rounded border border-border"
        @keydown.enter.prevent="nextMatch($event.shiftKey ? -1 : 1)"
        @keydown.esc.stop="query = ''"
      />
      <template v-if="query.trim()">
        <button
          class="icon-control"
          aria-label="Previous result"
          :disabled="searching || !ready"
          @click="nextMatch(-1)"
        >
          ↑
        </button>
        <span role="status" class="text-text-muted tabular-nums">{{
          searchStatus || (matches.length ? match + 1 + '/' + matches.length + ' on page' : '0 on page')
        }}</span>
        <button
          class="icon-control"
          aria-label="Next result"
          :disabled="searching || !ready"
          @click="nextMatch(1)"
        >
          ↓
        </button>
      </template>
      <button
        v-if="!review"
        :aria-expanded="showMarks"
        class="px-2 py-1 rounded hover:bg-surface-hover"
        @click="showMarks = !showMarks"
      >
        Marks · {{ pdfMarks.length }}
      </button>
      <slot name="actions" />
    </div>
    <div v-if="showMarks" class="max-h-32 overflow-auto border-b border-border p-2">
      <div v-for="m in pdfMarks" :key="m.id" class="flex items-center gap-2">
        <button
          class="truncate flex-1 text-left p-1 hover:text-accent"
          @click="locate(m.sourcePage!, m.content)"
        >
          p. {{ m.sourcePage }} · {{ m.content }}
        </button>
        <button class="icon-control" aria-label="Remove highlight" @click="remove(m.id)">×</button>
      </div>
      <p v-if="!pdfMarks.length" class="text-text-muted">Select text to highlight it.</p>
    </div>
    <div v-if="selection && !review" class="px-3 py-2 border-b border-border">
      <SourceActions
        :key="page + '-' + offset"
        :position="offset"
        :quote="selection"
        :page="page"
        :resource-id="resourceId"
        :name="name"
        @added="emit('added')"
      >
        <button class="btn-secondary" :disabled="saving" @click="mark">Highlight</button>
        <button class="ml-auto icon-control" aria-label="Clear selection" @click="selection = ''">×</button>
      </SourceActions>
    </div>
    <p v-if="notice" role="status" class="px-2 py-1 text-text-muted">{{ notice }}</p>
    <div ref="host" class="min-h-0 flex-1 overflow-auto p-3 bg-surface-hover" @scroll.passive="checkpoint">
      <div v-if="!count" class="text-center text-text-muted py-6">Opening PDF…</div>
      <div
        ref="paper"
        class="relative mx-auto bg-white shadow-sm"
        :style="{ visibility: ready ? 'visible' : 'hidden' }"
      >
        <canvas ref="canvas" class="block w-full h-full" />
        <div ref="layer" class="pdf-text" @mouseup="select" @keyup="select" />
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, onBeforeUnmount, onMounted, watch } from 'vue';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask, TextLayer } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { sessionKey } from '../../composables/useWorkbench';
import api from '../../services/api';
import { useMarks } from '../../services/marks/useMarks';
import { useMarkCreate } from '../../services/marks/useMarkCreate';
import { useMarkDelete } from '../../services/marks/useMarkDelete';
import { provideChatSource } from '../../composables/useChatSources';
import { findPdfPage } from './pdfSearch';
import SourceActions from './SourceActions.vue';
const props = defineProps<{
  resourceId: string | number;
  src: string;
  name: string;
  target?: number;
  quote?: string;
  review?: boolean;
}>();
const emit = defineEmits<{ added: [] }>();
const host = ref<HTMLElement>(),
  layer = ref<HTMLElement>(),
  paper = ref<HTMLElement>(),
  canvas = ref<HTMLCanvasElement>();
const fitPage = ref(!props.review);
const page = ref(1),
  zoom = ref(1),
  count = ref(0),
  ready = ref(false),
  failed = ref(false),
  notice = ref('');
const selection = ref(''),
  offset = ref(0),
  showMarks = ref(false),
  query = ref(''),
  match = ref(0),
  matches = ref<number[]>([]);
const { marks, loadMarks } = useMarks(),
  { createMark, isLoading: saving } = useMarkCreate(),
  { deleteMark } = useMarkDelete();
const pdfMarks = computed(() =>
  marks.value.filter((m) => m.sourcePage).sort((a, b) => a.sourcePage! - b.sourcePage!),
);
const key = sessionKey() + '-pdf-' + props.resourceId + (props.review ? '-review' : '');
const request = new AbortController();
let pdf: typeof import('pdfjs-dist'),
  loading: PDFDocumentLoadingTask | undefined,
  doc: PDFDocumentProxy | undefined;
let rendering: RenderTask | undefined, textLayer: TextLayer | undefined, observer: ResizeObserver | undefined;
let timer: ReturnType<typeof setTimeout>,
  serial = 0,
  scroll = 0,
  spans: HTMLElement[] = [],
  text = '';
provideChatSource(() =>
  ready.value && host.value?.clientWidth
    ? {
        path: '/resource/' + props.resourceId + '?page=' + page.value,
        name: props.name + ' · p. ' + page.value + (selection.value ? ' · selection' : ''),
        content: selection.value || spans.map((s) => s.textContent).join(' '),
      }
    : null,
);
function checkpoint() {
  if (!ready.value || !host.value) return;
  scroll = host.value.scrollTop / Math.max(1, host.value.scrollHeight);
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ page: page.value, zoom: zoom.value, fitPage: fitPage.value, scroll }),
    );
  } catch {
    /* Optional preference. */
  }
}
function go(value: number) {
  if (!Number.isInteger(value) || !count.value) return;
  const next = Math.max(1, Math.min(value, count.value));
  if (next !== page.value) {
    scroll = 0;
    selection.value = '';
    page.value = next;
  }
}
function changePage(event: Event) {
  const input = event.target as HTMLInputElement;
  go(input.valueAsNumber);
  input.value = String(page.value);
}
const linkedQuote = ref(false);
function locate(value: number, quote = '') {
  linkedQuote.value = Boolean(quote);
  go(value);
  query.value = quote;
  showMarks.value = false;
  match.value = 0;
  if (ready.value) paint(true);
}
watch(
  () => [props.target, props.quote],
  () => {
    if (props.target) locate(props.target, props.quote);
  },
);
function select() {
  const sel = window.getSelection();
  if (!sel?.rangeCount || sel.isCollapsed || !layer.value) return;
  const range = sel.getRangeAt(0);
  if (!layer.value.contains(range.commonAncestorContainer)) return;
  const prefix = range.cloneRange();
  prefix.selectNodeContents(layer.value);
  prefix.setEnd(range.startContainer, range.startOffset);
  const raw = range.toString();
  offset.value = prefix.toString().length + raw.length - raw.trimStart().length;
  selection.value = raw.trim();
}
async function mark() {
  try {
    const m = await createMark(String(props.resourceId), selection.value, 'resource', 'highlight', {
      position: offset.value,
      sourcePage: page.value,
    });
    marks.value.push(m);
    selection.value = '';
    window.getSelection()?.removeAllRanges();
    paint();
  } catch {
    notice.value = 'Could not save highlight. Try again.';
  }
}
async function remove(id: string) {
  try {
    await deleteMark(id);
    marks.value = marks.value.filter((m) => m.id !== id);
    paint();
  } catch {
    notice.value = 'Could not remove highlight.';
  }
}
const searching = ref(false),
  searchStatus = ref('');
let searchId = 0;
function resetSearch() {
  searchId++;
  searching.value = false;
  searchStatus.value = '';
  match.value = 0;
}
watch(page, resetSearch, { flush: 'sync' });
async function nextMatch(direction: 1 | -1) {
  if (!doc || !ready.value || searching.value || !query.value.trim()) return;
  if (linkedQuote.value && matches.value.length > 1) {
    linkedQuote.value = false;
    searchStatus.value = '';
    match.value = direction === 1 ? 0 : matches.value.length - 1;
    paint(true);
    return;
  }
  linkedQuote.value = false;
  const next = match.value + direction;
  if (next >= 0 && next < matches.value.length) {
    match.value = next;
    paint(true);
    return;
  }
  const id = ++searchId;
  searching.value = true;
  try {
    const target = await findPdfPage(
      page.value,
      count.value,
      direction,
      query.value,
      async (n) => {
        searchStatus.value = 'Searching p. ' + n;
        const p = await doc!.getPage(n);
        try {
          const content = await p.getTextContent();
          return content.items.map((item) => ('str' in item ? item.str : '')).join('');
        } finally {
          if (n !== page.value) p.cleanup();
        }
      },
      () => searchId !== id,
    );
    if (searchId !== id) return;
    searchStatus.value = '';
    if (target) go(target);
    else if (!matches.value.length) {
      searchStatus.value = 'No results';
      return;
    }
    match.value = direction === 1 ? 0 : -1;
    paint(true);
  } catch {
    if (id === searchId) searchStatus.value = 'Search failed. Retry.';
  } finally {
    if (id === searchId) searching.value = false;
  }
}
watch(query, () => {
  resetSearch();
  match.value = 0;
  paint(true);
});
function paint(reveal = false) {
  if (!ready.value) return;
  const needle = query.value.trim().toLowerCase(),
    hay = text.toLowerCase();
  const starts: number[] = [];
  if (needle)
    for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) starts.push(i);
  matches.value = starts;
  if (match.value < 0) match.value = Math.max(0, starts.length - 1);
  const ranges = pdfMarks.value
    .filter((m) => m.sourcePage === page.value && m.content)
    .map((m) => {
      const start =
        m.position != null && text.startsWith(m.content, m.position) ? m.position : text.indexOf(m.content);
      return { start, end: start + m.content.length, active: false };
    })
    .filter((r) => r.start >= 0);
  const uncertain = linkedQuote.value && starts.length !== 1;
  if (uncertain) {
    searchStatus.value = starts.length ? starts.length + ' matches · choose one' : 'Quote not found on page';
  } else {
    starts.forEach((start, i) => ranges.push({ start, end: start + needle.length, active: i === match.value }));
  }
  ranges.sort((a, b) => a.start - b.start);
  let pos = 0,
    first = 0,
    focus: HTMLElement | undefined;
  for (const span of spans) {
    const value = span.textContent || '',
      end = pos + value.length;
    while (first < ranges.length && ranges[first].end <= pos) first++;
    const nodes: (Node | string)[] = [];
    let cursor = pos;
    for (let i = first; i < ranges.length && ranges[i].start < end; i++) {
      const r = ranges[i],
        left = Math.max(r.start, cursor),
        right = Math.min(end, r.end);
      if (r.active) focus ??= span;
      if (right <= left) continue;
      nodes.push(value.slice(cursor - pos, left - pos));
      const mark = document.createElement('mark');
      mark.textContent = value.slice(left - pos, right - pos);
      mark.style.background = r.active ? '#f59e0b85' : '#fde04775';
      mark.style.color = 'transparent';
      nodes.push(mark);
      cursor = right;
    }
    nodes.push(value.slice(cursor - pos));
    span.replaceChildren(...nodes);
    pos = end;
  }
  if (reveal) focus?.scrollIntoView({ block: 'nearest' });
}
function schedule() {
  clearTimeout(timer);
  serial++;
  ready.value = false;
  rendering?.cancel();
  textLayer?.cancel();
  timer = setTimeout(() => void draw(serial), 85);
}
watch([zoom, page, fitPage], schedule, { flush: 'sync' });
async function draw(version: number) {
  if (!doc || !host.value?.clientWidth) return;
  try {
    const p = await doc.getPage(page.value);
    if (version !== serial) return;
    const base = p.getViewport({ scale: 1 });
    const widthScale = (host.value!.clientWidth - 26) / base.width;
    const scale =
      Math.max(
        0.1,
        fitPage.value ? Math.min(widthScale, (host.value!.clientHeight - 26) / base.height) : widthScale,
      ) * zoom.value;
    const viewport = p.getViewport({ scale });
    const { width, height } = viewport;
    const ratio = Math.min(
      devicePixelRatio || 1,
      Math.sqrt(10000000 / (width * height)),
      8192 / Math.max(width, height),
    );
    const surface = canvas.value!,
      container = layer.value!;
    const box = paper.value!;
    box.style.width = width + 'px';
    box.style.height = height + 'px';
    box.style.setProperty('--total-scale-factor', String(scale * p.userUnit));
    surface.width = Math.ceil(width * ratio);
    surface.height = Math.ceil(height * ratio);
    container.replaceChildren();
    rendering = p.render({ canvas: surface, viewport, transform: [ratio, 0, 0, ratio, 0, 0] });
    await rendering.promise;
    if (version !== serial) return;
    textLayer = new pdf.TextLayer({ textContentSource: p.streamTextContent(), container, viewport });
    await textLayer.render();
    if (version !== serial) return;
    spans = Array.from(container.querySelectorAll<HTMLElement>('span:not(.markedContent)'));
    text = spans.map((s) => s.textContent).join('');
    ready.value = true;
    notice.value = text ? '' : 'This page has no selectable text.';
    host.value!.scrollTop = scroll * host.value!.scrollHeight;
    paint(Boolean(query.value));
    checkpoint();
    p.cleanup();
  } catch {
    if (version === serial) {
      observer?.disconnect();
      failed.value = true;
    }
  }
}
onMounted(async () => {
  if (!props.review)
    void loadMarks(String(props.resourceId), 'resource')
      .then(() => paint())
      .catch(() => {
        notice.value = 'Highlights could not be loaded.';
      });
  try {
    const { data } = await api.get('/resources/' + props.resourceId + '/view', {
      responseType: 'arraybuffer',
      signal: request.signal,
    });
    if (!data?.byteLength) throw new Error('Empty PDF');
    pdf = await import('pdfjs-dist');
    if (request.signal.aborted) return;
    pdf.GlobalWorkerOptions.workerSrc = workerUrl;
    loading = pdf.getDocument({ data: new Uint8Array(data), useWasm: false });
    doc = await loading.promise;
    if (request.signal.aborted) return;
    count.value = doc.numPages;
    try {
      const previous = JSON.parse(localStorage.getItem(key) || '{}');
      go(previous.page);
      if (typeof previous.fitPage === 'boolean') fitPage.value = previous.fitPage;
      if (previous.zoom >= 0.5 && previous.zoom <= 3) zoom.value = Number(previous.zoom);
      if (previous.scroll >= 0 && previous.scroll < 1) scroll = Number(previous.scroll);
    } catch {
      /* Default to page one. */
    }
    if (props.target) locate(props.target, props.quote);
    observer = new ResizeObserver(schedule);
    observer.observe(host.value!);
    schedule();
  } catch {
    if (!request.signal.aborted) failed.value = true;
  }
});
onBeforeUnmount(() => {
  resetSearch();
  serial++;
  clearTimeout(timer);
  request.abort();
  observer?.disconnect();
  rendering?.cancel();
  textLayer?.cancel();
  void loading?.destroy();
});
</script>
<style scoped>
.pdf-text {
  position: absolute;
  inset: 0;
  line-height: 1;
  overflow: clip;
  transform-origin: 0 0;
  letter-spacing: normal;
  word-spacing: normal;
  text-size-adjust: none;
  --min-font-size: 1;
  --text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size));
}
.pdf-text :deep(:is(span, br)) {
  position: absolute;
  color: transparent;
  white-space: pre;
  user-select: text;
  cursor: text;
  transform-origin: 0 0;
  font-size: calc(var(--text-scale-factor) * var(--font-height, 0px));
  transform: rotate(var(--rotate, 0deg)) scaleX(var(--scale-x, 1)) scale(calc(1 / var(--min-font-size)));
}
.pdf-text :deep(.markedContent) {
  display: contents;
}
.pdf-text :deep(::selection) {
  background: #60a5fa66;
}
</style>
