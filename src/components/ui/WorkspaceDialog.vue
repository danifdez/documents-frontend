<template>
  <dialog ref="panel" :aria-label="label" class="workflow-panel" :class="{ compact }"
    @cancel.prevent="!busy && $emit('close')">
    <slot />
  </dialog>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue';

const props = defineProps<{ label: string; busy?: boolean; compact?: boolean }>();
defineEmits<{ close: [] }>();
const panel = ref<HTMLDialogElement>();
let observer: ResizeObserver | undefined;

// The dialog lives in the top layer, with the bounds of its originating pane.
// A second open document stays visible while the form is being filled in.
function place() {
  const el = panel.value;
  if (!el) return;
  const target = el.closest('.content-pane, .workspace-content');
  const box = target?.getBoundingClientRect();
  if (!box?.width || !box.height) return;
  const width = props.compact ? Math.min(560, box.width) : box.width;
  el.classList.toggle('wide', width >= 820 && !props.compact);
  Object.assign(el.style, {
    left: box.right - width + 'px',
    top: box.top + 'px',
    width: width + 'px',
    height: box.height + 'px',
  });
}
onMounted(() => {
  const el = panel.value!;
  place();
  if (el.showModal) el.showModal();
  else el.open = true;
  const target = el.closest('.content-pane, .workspace-content');
  if (target && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(place);
    observer.observe(target);
  }
  window.addEventListener('resize', place);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener('resize', place);
  panel.value?.close?.();
});
</script>

<style scoped>
.workflow-panel {
  position:fixed; inset:0 auto auto 0; width:100vw; height:100dvh;
  max-width:none; max-height:none; margin:0; padding:0;
  background:var(--color-surface-elevated); color:var(--color-text-primary);
  border:0; border-left:1px solid var(--color-border); container-type:inline-size;
}
.workflow-panel[open] { display:flex; flex-direction:column; }
.workflow-panel.wide[open] { display:grid; grid-template-columns:minmax(0,1fr) auto; grid-template-rows:auto minmax(0,1fr); }
.workflow-panel::backdrop {background:rgb(10 20 52 / 5%);}
.workflow-panel.compact { box-shadow:-8px 0 22px rgb(15 23 48 / 8%); }
.workflow-panel :slotted(.workflow-fields) {
  flex:1; min-height:0; width:100%; overflow:auto; max-height:none;
}
.workflow-panel :slotted(.workflow-header), .workflow-panel :slotted(.workflow-footer) {
  flex:none; gap:12px; flex-wrap:wrap;
}
@container (min-width:800px) {
  .workflow-panel :slotted(.workflow-fields) { padding:32px clamp(32px, 6cqw, 120px); }

  .workflow-panel.wide :slotted(.workflow-fields) {grid-column:1/-1; grid-row:2;}
  .workflow-panel.wide :slotted(.workflow-footer) {grid-column:2; grid-row:1; border-top:0; border-bottom:1px solid var(--color-border-light); align-items:center;}
  .workflow-panel :slotted(.workflow-header) { padding:22px 4cqw; }
  .workflow-panel :slotted(.workflow-footer) { padding:18px 4cqw; }
}
</style>
