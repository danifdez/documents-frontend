<template>
  <Modal :modelValue="modelValue" @update:modelValue="$emit('update:modelValue', $event)" class="import-panel" title="Import resources"
    :close-on-backdrop="false" @dragenter.prevent="handleDragEnter" @dragover.prevent="handleDragOver"
    @dragleave.prevent="handleDragLeave" @drop.prevent="handleDrop">
    <div class="space-y-4 overflow-y-auto">
      <div v-if="destination" class="min-w-0">
        <p class="text-xs text-text-secondary mb-1">Destination</p>
        <p class="rounded-md border border-border bg-surface px-3 py-2 truncate" :title="destination">{{ destination }}</p>
      </div>
      <div class="flex flex-col">
        <label :for="`${formId}-document-files`" class="block text-sm font-medium text-text-secondary mb-1">Select files</label>
        <button type="button" ref="dropZoneRef"
          class="text-left border-2 border-dashed border-border rounded-md p-6 flex flex-col items-center justify-center cursor-pointer hover:bg-surface-hover w-full min-h-28"
          :class="{ 'border-blue-500 bg-blue-50': dragging }" @click="selectDocuments"
          @dragenter.prevent="handleDragEnter" @dragover.prevent="handleDragOver" @dragleave.prevent="handleDragLeave"
          @drop.prevent="handleDrop">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-10 w-10 text-text-muted" fill="none" viewBox="0 0 24 24"
            stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <span class="block mt-2 text-sm text-text-muted">{{ dragging ? 'Drop files here' : 'Choose files or drop them here' }}</span>
          <span class="block text-xs text-text-muted">You can select multiple files</span>
        </button>
        <!-- Hidden file input fallback for non-electron browsers -->
        <input :id="`${formId}-document-files`" ref="fileInputRef" type="file" class="hidden" multiple @change="onFileInputChange" />
      </div>

      <div v-if="selectedFiles.length > 0" class="mt-4">
        <h4 class="text-sm font-semibold mb-2">Selected files ({{ selectedFiles.length }})</h4>
        <div class="max-h-48 overflow-y-auto">
          <div v-for="(file, index) in selectedFiles" :key="index"
            class="flex justify-between items-center py-2 border-b last:border-b-0">
            <div class="flex items-center min-w-0">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-text-muted mr-2" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span class="text-sm truncate" :title="file.name">{{ file.name }}</span>
            </div>
            <Button @click="removeFile(index)" title="Remove file" variant="secondary">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          </div>
        </div>
      </div>

      <div v-if="isImporting" class="flex items-center justify-center space-x-2 py-2">
        <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-text-primary"></div>
        <span class="text-sm">Processing resources... ({{ processedCount }}/{{ selectedFiles.length }})</span>
      </div>
    </div>

    <template #footer>
      <div class="flex justify-end space-x-2">
        <Button @click="$emit('update:modelValue', false)" variant="secondary">
          Cancel
        </Button>
        <Button @click="importDocuments" :disabled="isImporting || selectedFiles.length === 0">
          {{ isImporting ? 'Importing...' : 'Import resources' }}
        </Button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { DocumentUploadResult } from '../../types/electron';
import { useId, ref } from 'vue';
import Modal from '../ui/Modal/Modal.vue';
import Button from '../ui/Button.vue';
import { useNotification } from '../../composables/useNotification';
import { getApiBaseUrl } from '../../services/apiBase';
import { getAccessToken } from '../../services/workspaceScope';

const formId = useId();

const props = defineProps({
  modelValue: {
    type: Boolean,
    required: true
  },
  destination: String,
  projectId: {
    type: String,
    default: ''
  },
  threadId: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['update:modelValue', 'documents:imported']);

type ImportFile = (File & { path?: string }) | { path: string; name: string };

const selectedFiles = ref<ImportFile[]>([]);
const dragging = ref(false);
const dragCounter = ref(0);
const isImporting = ref(false);
const processedCount = ref(0);
const notification = useNotification();

const buildUploadFormData = (file: ImportFile): FormData => {
  const fd = new FormData();
  fd.append('file', file as File, file.name || 'file');
  fd.append('name', file.name || 'file');
  if (props.projectId) {
    fd.append('projectId', props.projectId);
  }
  if (props.threadId) {
    fd.append('threadId', props.threadId);
  }
  return fd;
};

const uploadFile = async (file: ImportFile): Promise<DocumentUploadResult> => {
  // If Electron API is available and we have a path, use it
  if (window.electronAPI?.uploadDocument && file.path) {
    return props.threadId
      ? window.electronAPI.uploadDocument(props.projectId || null, file.path, props.threadId)
      : window.electronAPI.uploadDocument(props.projectId || null, file.path);
  }

  // Fallback: browser File -> FormData to API
  if (file instanceof File || ('arrayBuffer' in file && typeof file.arrayBuffer === 'function')) {
    try {
      const fd = buildUploadFormData(file);
      const headers: Record<string, string> = {};
      const token = getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch(`${getApiBaseUrl()}/resources/upload`, {
        method: 'POST',
        headers,
        body: fd,
      });
      if (!resp.ok) {
        return { error: `Upload failed with status ${resp.status}` };
      }
      const json = await resp.json();
      return json;
    } catch (err) {
      return { error: `Failed to upload file via fetch: ${(err as Error).message}` };
    }
  }

  return { error: 'Unsupported file object' };
};
const fileInputRef = ref<HTMLInputElement | null>(null);
const dropZoneRef = ref<HTMLElement | null>(null);

const selectDocuments = async () => {
  try {
    // Prefer Electron dialog if available, otherwise fallback to native input
    if (window.electronAPI?.openMultipleFileDialog) {
      const files = await window.electronAPI.openMultipleFileDialog();
      if (files && files.length > 0) addFiles(files);
    } else if (fileInputRef.value) {
      fileInputRef.value.value = '';
      fileInputRef.value.click();
    }
  } catch (error) {
    notification.error('Error selecting resources', {
      title: 'There was a problem selecting resources'
    });
  }
};

const onFileInputChange = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const files = input.files;
  if (files && files.length > 0) addFiles(files);
};

const removeFile = (index: number) => {
  selectedFiles.value.splice(index, 1);
};

const addFiles = (files: FileList | ImportFile[]) => {
  const arr = Array.from<ImportFile>(files);
  for (const file of arr) {
    const path = file.path ?? ('webkitRelativePath' in file ? file.webkitRelativePath : undefined) ?? file.name;
    const already = selectedFiles.value.some(f => (f.path ?? f.name) === path);
    if (!already) {
      selectedFiles.value.push(file as File);
    }
  }
};

const handleDragEnter = (e: DragEvent) => {
  e.preventDefault();
  // Only set dragging if inside the drop zone area
  if (dropZoneRef.value && !dropZoneRef.value.contains(e.target as Node)) return;
  dragCounter.value++;
  if (dragCounter.value > 0) dragging.value = true;
};

const handleDragOver = (e: DragEvent) => {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  // Only set dragging if inside drop zone
  if (dropZoneRef.value?.contains(e.target as Node)) dragging.value = true;
};

const handleDragLeave = (e: DragEvent) => {
  e.preventDefault();
  // Only update state if leaving the drop zone
  if (dropZoneRef.value && !dropZoneRef.value.contains(e.target as Node)) return;
  dragCounter.value--;
  if (dragCounter.value <= 0) {
    dragCounter.value = 0;
    dragging.value = false;
  }
};

const handleDrop = (e: DragEvent) => {
  e.preventDefault();
  // Ignore drops outside the drop zone area
  if (dropZoneRef.value && !dropZoneRef.value.contains(e.target as Node)) return;
  dragCounter.value = 0;
  dragging.value = false;
  const transfer = e.dataTransfer;
  if (!transfer) return;
  if (transfer.files?.length) {
    addFiles(transfer.files);
    return;
  }
  // Some browsers only expose the items list for dropped files.
  const files = Array.from(transfer.items ?? [])
    .filter(item => item.kind === 'file')
    .map(item => item.getAsFile())
    .filter((file): file is File => file !== null);
  if (files.length) addFiles(files);
};

const uploadSelectedFiles = () => {
  const uploadPromises = selectedFiles.value.map(file => {
    return (async () => {
      try {
        const r = await uploadFile(file);
        processedCount.value++;
        return { status: 'fulfilled' as const, value: r };
      } catch (err) {
        processedCount.value++;
        notification.error(`Error importing document: ${file.name}`, { title: (err as Error).message || 'Failed to import document' });
        return { status: 'rejected' as const, reason: err };
      }
    })();
  });

  return Promise.all(uploadPromises);
};

const summarizeImportResults = (
  results: Awaited<ReturnType<typeof uploadSelectedFiles>>
) => {
  let successCount = 0;
  let failureCount = 0;

  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (res?.status === 'fulfilled') {
      const value = res.value;
      if (!value || value.error) {
        failureCount++;
        notification.error(`Failed to import: ${selectedFiles.value[i]?.name ?? 'unknown'}`, { title: value?.error ?? 'Upload failed' });
      } else {
        successCount++;
      }
    } else if (res?.status === 'rejected') {
      failureCount++;
      notification.error(`Failed to import: ${selectedFiles.value[i]?.name ?? 'unknown'}`, { title: (res.reason as Error)?.message ?? 'Upload failed' });
    }
  }

  return { successCount, failureCount };
};

const importDocuments = async () => {
  if (selectedFiles.value.length === 0) return;

  isImporting.value = true;
  processedCount.value = 0;

  try {
    const results = await uploadSelectedFiles();
    const { successCount, failureCount } = summarizeImportResults(results);

    if (successCount > 0) notification.success(`${successCount} of ${selectedFiles.value.length} resources imported successfully`);
    if (failureCount > 0) notification.warning(`${failureCount} resources could not be imported`);

    selectedFiles.value = [];
    emit('documents:imported');
    emit('update:modelValue', false);
  } catch (error) {
    notification.error('Error importing resources', {
      title: (error as Error).message || 'Failed to import resources'
    });
  } finally {
    isImporting.value = false;
    processedCount.value = 0;
  }
};
</script>
