<template>
  <div class="flex h-full flex-col overflow-hidden bg-surface">
    <Topbar @pointerdown.capture="rememberOrigin" />
    <main class="flex min-h-0 flex-1 flex-col overflow-hidden">
      <slot></slot>
    </main>
    <Modal
      v-model="showAgenda"
      title="Agenda"
      toolbar-panel class="tool-overlay toolbar-panel"
    >
      <Calendar v-if="showAgenda" compact :scope-id="project.currentProject?.id ?? null"
        :scope-project="project.currentProject" @close="showAgenda = false" />
    </Modal>
    <NotesPanel v-model="showNotesPanel" :initialNoteId="noteToOpen" :quickCreate="quickNoteRequested" />
  </div>
</template>

<script setup lang="ts">
import { watch, nextTick } from 'vue';
import Modal from '../components/ui/Modal/Modal.vue';
import Calendar from '../pages/Calendar.vue';
import { useProjectStore } from '../store/projectStore';
import Topbar from './Topbar.vue';
import NotesPanel from '../components/notes/NotesPanel.vue';
import { useGlobalKeyboard } from '../composables/useGlobalKeyboard';

import { useTaskPanel } from '../composables/useTaskPanel';
import { useFavoritesPanel } from '../composables/useFavoritesPanel';
const project = useProjectStore();
const { showAgenda, showNotesPanel, quickNoteRequested, noteToOpen, showAssistant, showGlobalSearch } =
  useGlobalKeyboard();
const { showTaskPanel } = useTaskPanel();
const { showFavoritesPanel } = useFavoritesPanel();
const overlays = [
  showAgenda,
  showNotesPanel,
  showAssistant,
  showGlobalSearch,
  showTaskPanel,
  showFavoritesPanel,
];
let origin: HTMLElement | null = null;
function rememberOrigin(event: PointerEvent) {
  if (overlays.some(tool => tool.value)) return;
  const element = document.activeElement;
  origin = (event.target as Element).closest('.tools') && element instanceof HTMLElement && element.closest('main')
    ? element : null;
}
for (const current of overlays) {
  watch(
    current,
    (open) => {
      if (open) {
        origin ??= document.activeElement as HTMLElement | null;
        for (const other of overlays) if (other !== current) other.value = false;
      } else {
        nextTick(() => {
          if (!overlays.some((tool) => tool.value)) {
            if (origin?.isConnected) origin.focus({ preventScroll: true });
            origin = null;
          }
        });
      }
    },
    { flush: 'sync' },
  );
}

// `noteToOpen` is an opening request, not persistent panel state: clear it when
// the panel closes so the next open starts on the list instead of a stale note.
watch(showNotesPanel, (open) => {
  if (!open) noteToOpen.value = null;
});
</script>
