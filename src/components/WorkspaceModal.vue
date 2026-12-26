<template>
  <div
    :class="embedded ? 'max-w-3xl' : 'fixed inset-0 z-50 flex items-center justify-center bg-surface/90'"
    tabindex="-1"
    @click.self="closable && $emit('close')"
    @keydown.esc="closable && $emit('close')"
  >
    <div
      role="dialog"
      :aria-modal="!embedded"
      aria-label="Workspace connection"
      :class="embedded ? 'w-full' : 'bg-surface-elevated border border-border rounded-xl shadow-sm w-full max-w-lg p-7'"
    >
      <h2 class="text-2xl font-semibold text-text-primary mb-6">
        {{ editing ? 'Edit Workspace' : 'Add Workspace' }}
      </h2>

      <form @submit.prevent="handleSubmit" class="flex flex-col gap-4">
        <FormField label="Name" v-model="name" required placeholder="My Server" />
        <FormField
          label="Server URL"
          v-model="url"
          type="url"
          required
          placeholder="http://192.168.1.100:3000"
        />

        <button
          type="button"
          @click="testConnection"
          :disabled="testing || !url"
          class="w-full py-2 rounded-lg border border-border text-sm font-medium transition-colors cursor-pointer"
          :class="
            testResult === 'ok'
              ? 'border-green-500 text-green-600 bg-green-50 dark:bg-green-900/20'
              : testResult === 'fail'
                ? 'border-red-500 text-red-500 bg-red-50 dark:bg-red-900/20'
                : 'text-text-secondary hover:bg-surface-hover'
          "
        >
          <span v-if="testing">Testing...</span>
          <span v-else-if="testResult === 'ok'">Connected</span>
          <span v-else-if="testResult === 'fail'">Connection failed</span>
          <span v-else>Test Connection</span>
        </button>

        <div
          v-if="error"
          role="alert"
          class="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2"
        >
          {{ error }}
        </div>

        <div class="flex gap-3 mt-2 border-t border-border pt-5" :class="{ 'justify-end': !embedded }">
          <button
            v-if="closable"
            type="button"
            @click="$emit('close')"
            class="px-4 py-2 rounded-lg border border-border text-sm text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 transition-colors cursor-pointer"
          >
            {{ editing ? 'Save' : 'Add' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue';
import axios from 'axios';
import type { Workspace } from '../types/Workspace';
import FormField from './ui/FormField.vue';
import { trimTrailingSlashes } from '../utils/urlPath';

const props = withDefaults(
  defineProps<{
    workspace?: Workspace | null;
    closable?: boolean;
    embedded?: boolean;
  }>(),
  {
    closable: true,
  },
);

const emit = defineEmits<{
  close: [];
  save: [{ name: string; url: string }];
}>();

const editing = computed(() => Boolean(props.workspace));
const name = ref(props.workspace?.name || '');
const url = ref(props.workspace?.url || '');
const testing = ref(false);
const testResult = ref<'ok' | 'fail' | null>(null);
const error = ref('');

function endpoint() {
  error.value = '';
  try {
    const address = new URL(url.value.trim());
    if (
      !['http:', 'https:'].includes(address.protocol) ||
      address.username ||
      address.password ||
      address.search ||
      address.hash
    )
      throw new Error();
    return trimTrailingSlashes(url.value.trim());
  } catch {
    error.value = 'Use an HTTP or HTTPS server URL without credentials, query parameters or fragments.';
    return '';
  }
}
let revision = 0;
watch(
  url,
  () => {
    revision++;
    testResult.value = null;
    error.value = '';
    testing.value = false;
  },
  { flush: 'sync' },
);
async function testConnection() {
  const base = endpoint();
  if (!base) return;
  const current = ++revision;
  testing.value = true;
  testResult.value = null;
  try {
    const { data } = await axios.get(`${base}/auth/status`, { timeout: 5000 });
    if (current !== revision) return;
    if (typeof data?.authEnabled !== 'boolean') throw new Error();
    testResult.value = 'ok';
  } catch {
    if (current !== revision) return;
    testResult.value = 'fail';
    error.value = 'Check the server address and connection, then test again.';
  } finally {
    if (current === revision) testing.value = false;
  }
}

function handleSubmit() {
  if (!name.value.trim() || !url.value.trim()) return;
  const cleanUrl = endpoint();
  if (!cleanUrl) return;
  emit('save', { name: name.value.trim(), url: cleanUrl });
}

onMounted(() => {
  if (props.workspace) {
    name.value = props.workspace.name;
    url.value = props.workspace.url;
  }
});
</script>
