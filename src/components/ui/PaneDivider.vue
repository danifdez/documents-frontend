<template>
  <div ref="bar" role="separator" tabindex="0" :aria-label="label" :aria-orientation="vertical ? 'vertical' : 'horizontal'"
    :aria-valuenow="modelValue" :aria-valuemin="min" :aria-valuemax="max" class="pane-divider"
    :class="{ vertical }" @pointerdown="start" @pointermove="move" @lostpointercapture="dragging=false"
    @keydown="step" @dblclick="change(50)" />
</template>
<script setup lang="ts">
import { ref } from 'vue';
const props = withDefaults(defineProps<{label:string; modelValue:number; vertical:boolean; min?:number; max?:number}>(),{min:30,max:70});
const emit = defineEmits<{ 'update:modelValue':[value:number] }>();
const bar=ref<HTMLElement>();
const dragging=ref(false);
function change(n:number) {
  emit('update:modelValue', Math.max(props.min,Math.min(props.max,Math.round(n))));
}
function start(event:PointerEvent) {
  if(event.button!==0)return;
  bar.value?.setPointerCapture(event.pointerId);
  dragging.value=true;
}
function move(event:PointerEvent) {
  const box=bar.value?.parentElement?.getBoundingClientRect();
  if(!dragging.value||!box||!bar.value?.hasPointerCapture(event.pointerId))return;
  change(100*(props.vertical?(event.clientX-box.left)/box.width:(event.clientY-box.top)/box.height));
}
function step(event:KeyboardEvent){
  const k=event.key;
  if(k==='Home'||k==='End')change(k==='Home'?props.min:props.max);
  else if(k===(props.vertical?'ArrowLeft':'ArrowUp'))change(props.modelValue-2);
  else if(k===(props.vertical?'ArrowRight':'ArrowDown'))change(props.modelValue+2);
  else return;
  event.preventDefault();
}
</script>
<style scoped>
.pane-divider {touch-action:none;cursor:row-resize;min-height:6px;min-width:6px;position:relative;z-index:2;background:var(--color-border-light)}
.vertical {cursor:col-resize}
.pane-divider:hover,.pane-divider:focus-visible {background:var(--color-accent);outline-offset:-1px}
</style>
