<template>
  <div
    class="content-pane min-w-0 min-h-0 overflow-hidden bg-surface-elevated"
    @focusin="emit('focus')"
    @pointerdown.capture="emit('focus')"
  >
    <div v-if="failed" role="alert" class="p-6">
      Unable to open this item.
      <button class="btn-secondary" @click="failed = false">Retry</button>
    </div>
    <component v-else :is="component" />
  </div>
</template>
<script setup lang="ts">
import { computed, onErrorCaptured, provide, shallowReactive, ref, watch } from 'vue';
import { routeLocationKey, useRouter } from 'vue-router';
import { paneKey, type PaneInfo } from '../composables/useWorkbench';
const props = defineProps<{ url: string; active: boolean }>();
const emit = defineEmits<{
  closeTarget: [element: HTMLElement | null];
  removed: [];
  focus: [];
  describe: [info: PaneInfo];
  guard: [check: () => Promise<boolean>];
  beside: [path: string];
}>();
const router = useRouter();
const localRoute = shallowReactive(router.resolve(props.url));
watch(
  () => props.url,
  (url) => Object.assign(localRoute, router.resolve(url)),
);
provide(routeLocationKey, localRoute);
const component = computed(() => localRoute.matched.at(-1)?.components?.default);
const failed = ref(false);
onErrorCaptured((err, _instance, info) => {
  // Keep the editor mounted when a secondary action fails.
  if (!['render function', 'mounted hook', 'setup function', '0', '1', 'm'].includes(info)) return;
  console.error('Panel error', err);
  failed.value = true;
  return false;
});
provide(paneKey, {
  active: () => props.active,
  closeTarget: element => emit('closeTarget', element),
  removed: () => emit('removed'),
  describe: (info) => emit('describe', info),
  beforeClose: (check) => emit('guard', check),
  beside: (path) => emit('beside', path),
});
</script>
