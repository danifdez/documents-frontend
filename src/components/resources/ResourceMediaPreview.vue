<template>
  <div class="h-full">
    <iframe
      v-if="isHtml"
      class="w-full h-full border-0"
      :srcdoc="content"
      sandbox="allow-same-origin"
      title="HTML Preview"
    />
    <PdfReader
      v-else-if="isPdf"
      :key="resourceId"
      :resource-id="resourceId"
      :target="page"
      :quote="quote"
      :src="`${baseUrl}/resources/${resourceId}/view`"
      :name="originalName || 'PDF Preview'"
      @added="emit('added')"
      ><template #actions><slot name="actions" /></template
    ></PdfReader>
    <div v-else-if="isImage" @keydown.esc.stop="selecting = false" class="flex flex-col h-full min-h-0">
      <div class="flex items-center justify-center gap-2 py-1">
        <button class="icon-control" aria-label="Zoom out" :disabled="zoom <= 25" @click="zoom -= 25">
          −
        </button>
        <button class="btn-secondary" :aria-label="zoom === 100 ? 'Fit image' : `${zoom}% zoom, reset to fit image`" @click="zoom = 100">
          {{ zoom === 100 ? 'Fit' : zoom + '%' }}
        </button>
        <button class="icon-control" aria-label="Zoom in" :disabled="zoom >= 400" @click="zoom += 25">
          +
        </button>
        <button class="btn-secondary" :aria-pressed="selecting" @click="selecting = !selecting">
          {{ selecting ? 'Cancel selection' : 'Select area' }}
        </button>
      </div>
      <div class="overflow-auto grow min-h-0">
        <ImageSelection
          :src="`${baseUrl}/resources/${resourceId}/view`"
          :name="originalName || 'Image Preview'"
          :resource-id="resourceId"
          :zoom="zoom"
          :active="selecting"
        />
      </div>
    </div>
    <ResourcePlayer
      v-else-if="isVideo || isAudio"
      :resource-id="resourceId"
      :video="isVideo"
      class="max-h-full"
      :src="`${baseUrl}/resources/${resourceId}/view`"
    />
    <div v-else class="flex items-center justify-center h-full text-text-muted text-sm">
      Preview not available for this file type
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import ResourcePlayer from './ResourcePlayer.vue';
import ImageSelection from './ImageSelection.vue';
import PdfReader from './PdfReader.vue';
const emit = defineEmits<{ added: [] }>();
const selecting = ref(false);
const zoom = ref(100);
defineProps<{
  resourceId: string | number;
  page?: number;
  quote?: string;
  mimeType?: string | null;
  originalName?: string | null;
  content?: string | null;
  baseUrl: string;
  isHtml: boolean;
  isPdf: boolean;
  isImage: boolean;
  isVideo: boolean;
  isAudio: boolean;
}>();
</script>
