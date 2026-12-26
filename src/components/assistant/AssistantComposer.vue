<template>
  <div class="composer-bar mx-4 mb-4 px-3 py-2 shrink-0 rounded-xl border border-border focus-within:border-accent">

    <div v-if="draft.recovery" class="text-xs mb-1 break-words" role="status">
      <strong>Read-only retry · {{ draft.recovery.names.join(', ') }}</strong>
      <p>{{ draft.recovery.replace ? 'Attach the replacement to continue.' : 'Only the missing file will be requested again.' }} Previous attachments and actions are excluded.</p>
      <button type="button" class="text-accent" :disabled="draft.busy" @click="cancelRecovery">Cancel retry</button>
    </div>
    <div v-if="choosing" class="source-picker max-h-56 overflow-auto p-2 mb-2 border border-border rounded-md text-xs">
      <strong class="block mb-2">Add context</strong>
      <input v-if="available.length" v-model="filter" type="search" aria-label="Find an open source"
        placeholder="Find an open source" class="w-full border border-border bg-surface-elevated rounded p-1.5 mb-2" />
      <p v-if="available.length && !filtered.length" class="text-text-muted">No matching sources</p>
      <button
        v-for="(source, index) in filtered"
        :key="index"
        class="flex items-center gap-2 text-left w-full hover:bg-surface-hover p-1.5"
        :disabled="disabled || draft.busy"
        @click="attach(source)"
      >
        <AppIcon name="document" class="size-4 text-accent" />
        <span class="truncate" :title="source.name">{{ source.name }}</span>
      </button>
      <p v-if="!available.length" class="text-text-muted">
        Open a document, PDF, transcript or dataset to include an excerpt.
      </p>
      <button class="text-accent py-1" :disabled="disabled || draft.busy" @click="files?.click()">
        Choose a text, Markdown, CSV or JSON file…
      </button>
      <input ref="files" type="file" class="hidden" accept=".txt,.md,.csv,.json" @change="readFile" />
    </div>
    <div class="included-sources max-h-44 overflow-auto">
      <div v-for="(source, i) in draft.sources" :key="i" class="flex gap-2 items-start text-xs py-1">
        <details class="min-w-0 flex-1">
          <summary class="truncate cursor-pointer">
            {{ source.name }} · {{ source.content.length }} characters
          </summary>
          <pre class="whitespace-pre-wrap break-words p-2 bg-surface">{{ source.content }}</pre>
        </details>
        <button
          :disabled="draft.busy"
          :aria-label="'Remove ' + source.name"
          @click="draft.sources.splice(i, 1)"
        >
          ×
        </button>
      </div>
    </div>
    <p v-if="draft.error || message.length > 250000" class="text-red-500 text-xs py-1" role="alert">
      {{ message.length > 250000 ? 'Shorten the message or remove a source.' : draft.error }}
    </p>
    <div>
      <textarea
        aria-label="Message the assistant"
        ref="textareaRef"
        v-model="text"
        :placeholder="placeholder || 'Message the assistant…'"
        rows="2" :disabled="disabled"
        title="Enter to send · Shift+Enter for a new line"
        class="block w-full resize-none bg-transparent pt-1 text-sm leading-relaxed placeholder:text-text-muted focus:outline-none"
        @keydown="handleKeydown"
      />
    </div>
    <div class="flex items-center gap-2 mt-1">
      <button type="button" class="text-xs text-text-secondary hover:text-accent mr-auto"
        :disabled="disabled || draft.busy" :aria-expanded="choosing" @click="list(); choosing = !choosing">
        + Sources
      </button>
      <span v-if="draft.sources.length" class="text-xs text-text-muted">Included as text</span>
      <VoiceCaptureButton
        :key="conversation ?? 'scratch'"
        mode="standalone"
        :disabled="disabled || draft.busy"
        @transcribed="onDictation"
        @state-change="onDictationState"
      />
      <button @click="send" :disabled="!canSend" class="btn-primary !p-1.5 shrink-0" title="Send">
        <AppIcon name="arrow" class="-rotate-90 size-4" /><span class="sr-only">Send</span>
      </button>
    </div>

  </div>
</template>

<script setup lang="ts">
import { sessionKey } from '../../composables/useWorkbench';
import { prepareSource, verifySources, useChatDraft, type ChatSource } from '../../composables/useChatSources';
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import VoiceCaptureButton from '../voice/VoiceCaptureButton.vue';
import { useDictationInsert } from '../../composables/useDictationInsert';

const props = defineProps<{
  conversation?: string | null;
  submit?: (text: string) => Promise<boolean | undefined>;
  disabled?: boolean;
  placeholder?: string;
}>();

const emit = defineEmits<{
  (e: 'send', text: string): void;
}>();

import { getActiveWorkspaceId } from '../../services/workspaceScope';
const ownerKey = () => props.conversation ? sessionKey() : getActiveWorkspaceId();
const owner = ownerKey();
let disposed = false;
onBeforeUnmount(() => { disposed = true; });
const { available, list, draft, text, message } = useChatDraft(() => props.conversation ?? null);
const choosing = ref(false),
  files = ref<HTMLInputElement>();
const filter = ref('');
watch(choosing, () => { filter.value = ''; });
watch(() => props.conversation, () => { choosing.value = false; });
const filtered = computed(() => available.value.filter(item =>
  item.name.toLowerCase().includes(filter.value.trim().toLowerCase()),
));
function attach(source: ChatSource) {
  if (!draft.value.sources.some((s) => s.name === source.name && s.content === source.content && s.path === source.path))
    draft.value.sources.push(prepareSource(source));
  draft.value.error = '';
  choosing.value = false;
}
async function readFile() {
  const file = files.value?.files?.[0];
  if (!file) return;
  files.value!.value = '';
  const current = draft.value;
  if (file.size > 1000000 || !/[.](txt|md|json|csv)$/i.test(file.name)) {
    current.error = 'Choose a text file up to 1 MB.';
    return;
  }
  try {
    const content = await file.text();
    if (current !== draft.value || current.busy || props.disabled) return;
    if (!content.trim() || content.includes('\0')) throw new Error();
    attach({ name: file.name, content, verify: async () => await file.text() === content });
  } catch {
    current.error = 'Unable to read this file as text.';
  }
}
const textareaRef = ref<HTMLTextAreaElement | null>(null);

watch(() => draft.value.chooseSource, choose => {
  if (choose === undefined) return;
  draft.value.chooseSource = undefined;
  choosing.value = choose;
  if (choose) list();
  void nextTick(() => textareaRef.value?.focus());
});

function cancelRecovery() {
  Object.assign(draft.value,{text:'',sources:[],recovery:undefined,error:''});
  choosing.value=false;
}
const canSend = computed(
  () =>
    !capturing.value && !props.disabled && !draft.value.busy && (!draft.value.recovery?.replace || draft.value.sources.length>0) && message.value.length <= 250000 && text.value.trim().length > 0,
);

// Dictation: when VoiceCaptureButton emits 'transcribed', we replace the
// dictated zone in the textarea (it is never auto-sent — premise of the
// change: Whisper can mishear words and auto-send would be fragile).
const dictation = useDictationInsert(textareaRef, text);
const capturing = ref(false);
watch(draft, () => {
  capturing.value = false;
  dictation.abort();
}, { flush: 'sync' });

function onDictationState(state: string) {
  capturing.value = state === 'recording' || state === 'stopping' || state === 'starting';
  if (state === 'recording') dictation.beginDictation();
  else if (state === 'idle' || state === 'error') dictation.endDictation();
}

function onDictation(partial: string, _isFinal: boolean) {
  if (capturing.value) dictation.applyPartial(partial);
}

async function send() {
  if (!canSend.value) return;
  const current = draft.value;
  const original=current.text;
  current.busy = true;
  current.error = '';
  try {
    const snapshot = message.value;
    if (owner !== ownerKey()) throw new Error();
    const invalid = current.sources.length ? await verifySources(current.sources) : null;
    if (disposed || owner !== ownerKey() || current !== draft.value || props.disabled || snapshot !== message.value) throw new Error();
    if (invalid !== null) {
      current.error = invalid + ' changed or is unavailable. Remove it and attach the current version.';
      return;
    }
    if (props.submit) {
      if (!(await props.submit(snapshot))) throw new Error();
    } else emit('send', snapshot);
    if(current.text===original)current.text = '';
    current.sources = [];
    current.recovery = undefined;
  } catch {
    current.error = 'Message not sent. Review your draft and retry.';
  } finally {
    current.busy = false;
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
}

defineExpose({
  focus() {
    textareaRef.value?.focus();
  },
});
</script>

<style scoped>
.composer-bar { background-color: var(--color-surface-elevated); }
</style>
