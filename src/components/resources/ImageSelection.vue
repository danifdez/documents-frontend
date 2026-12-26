<template>
  <div ref="host" class="relative mx-auto select-none" :style="{ width: zoom + '%', height: zoom + '%' }">
    <img
      ref="image"
      class="block object-contain w-full h-full max-w-none"
      :src="src"
      :alt="name"
      draggable="false"
      @load="measure"
    />
    <div
      v-if="active && fitted.width"
      class="absolute overflow-hidden cursor-crosshair touch-none"
      :style="{
        top: fitted.y + 'px',
        left: fitted.x + 'px',
        width: fitted.width + 'px',
        height: fitted.height + 'px',
      }"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="finish"
      @pointercancel="clear"
    >
      <div
        v-if="area"
        class="absolute border-2 border-white pointer-events-none"
        :style="{
          left: area.x * 100 + '%',
          top: area.y * 100 + '%',
          width: area.width * 100 + '%',
          height: area.height * 100 + '%',
          boxShadow: '0 0 0 1px #243ee8,0 0 0 100vmax #0006',
        }"
      />
    </div>
    <div
      v-if="active && area && pointer === null"
      class="absolute flex items-center gap-2 rounded bg-surface-elevated shadow-lg p-2 text-xs"
      :style="{
        left: 'clamp(0px,' + (fitted.x + area.x * fitted.width) + 'px,100% - 17rem)',
        top: 'clamp(0px,' + (fitted.y + area.y * fitted.height - 52) + 'px,100% - 56px)',
      }"
    >
      <button class="btn-secondary" :disabled="busy" @click="exportArea(true)">Copy</button>
      <button class="btn-primary" :disabled="busy" @click="exportArea(false)">Save PNG</button>
      <button class="icon-control" aria-label="Clear selection" @click="clear">×</button>
      <span role="status">{{ status }}</span>
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import api from '../../services/api';
const props = defineProps<{
  src: string;
  name: string;
  zoom: number;
  active: boolean;
  resourceId: string | number;
}>();
const host = ref<HTMLElement>(),
  image = ref<HTMLImageElement>();
const fitted = ref({ width: 0, height: 0, x: 0, y: 0 });
const pointer = ref<number | null>(null);
const busy = ref(false),
  status = ref('');
let observer: ResizeObserver | undefined;
function measure() {
  const el = image.value;
  if (!el?.naturalWidth) return;
  const scale = Math.min(el.clientWidth / el.naturalWidth, el.clientHeight / el.naturalHeight);
  const width = el.naturalWidth * scale,
    height = el.naturalHeight * scale;
  fitted.value = { width, height, x: (el.clientWidth - width) / 2, y: (el.clientHeight - height) / 2 };
}
onMounted(() => {
  observer = new ResizeObserver(measure);
  observer.observe(host.value!);
  measure();
});
onBeforeUnmount(() => observer?.disconnect());
type Point = { x: number; y: number };
const origin = ref<Point>(),
  end = ref<Point>();
function point(event: PointerEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return {
    x: clamp((event.clientX - rect.left) / rect.width),
    y: clamp((event.clientY - rect.top) / rect.height),
  };
}
function start(event: PointerEvent) {
  if (event.button !== 0 || busy.value || !event.isPrimary) return;
  clear();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  origin.value = point(event);
  pointer.value = event.pointerId;
}
function move(event: PointerEvent) {
  if (event.pointerId === pointer.value) end.value = point(event);
}
function finish(event: PointerEvent) {
  if (pointer.value !== event.pointerId) return;
  move(event);
  pointer.value = null;
}
function clear() {
  origin.value = end.value = undefined;
  pointer.value = null;
  status.value = '';
}
watch(() => [props.active, props.src], clear);
const area = computed(() => {
  const a = origin.value,
    b = end.value;
  if (!a || !b) return;
  const width = Math.abs(a.x - b.x),
    height = Math.abs(a.y - b.y);
  if (width * fitted.value.width < 4 || height * fitted.value.height < 4) return;
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width, height };
});
async function exportArea(copy: boolean) {
  const rect = area.value;
  if (!rect || busy.value) return;
  busy.value = true;
  let url = '';
  try {
    const { data } = await api.get('/resources/' + props.resourceId + '/view', { responseType: 'blob' });
    const original = new Image();
    url = URL.createObjectURL(data);
    original.src = url;
    await original.decode();
    if (rect !== area.value) return;
    const canvas = document.createElement('canvas');
    const w = original.naturalWidth,
      h = original.naturalHeight;
    canvas.width = Math.max(1, Math.round(rect.width * w));
    canvas.height = Math.max(1, Math.round(rect.height * h));
    canvas
      .getContext('2d')!
      .drawImage(
        original,
        rect.x * w,
        rect.y * h,
        rect.width * w,
        rect.height * h,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), 'image/png'),
    );
    if (copy) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      status.value = 'Copied';
    } else {
      const link = document.createElement('a');
      link.download = props.name.replace(/\.[^.]*$/, '') + '-selection.png';
      link.href = URL.createObjectURL(png);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }
  } catch {
    status.value = 'Export failed';
  } finally {
    if (url) URL.revokeObjectURL(url);
    busy.value = false;
  }
}
</script>
