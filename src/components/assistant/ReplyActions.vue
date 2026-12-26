<template>
  <div v-if="retry || review || options.length" class="mt-2 text-xs">
    <template v-if="retry">
      <div class="flex flex-wrap gap-2 justify-end">
        <button v-if="missing?.length" class="btn-secondary" :disabled="hasDraft" @click="restore(true)">
          Choose another source
        </button>
        <button class="btn-primary" :disabled="hasDraft" @click="restore(false)">
          {{ missing?.length ? 'Retry' : 'Review and retry' }}
        </button>
      </div>
      <p v-if="hasDraft" role="status" class="mt-1">
        {{ restored ? 'Check your sources before sending again.' : 'Send or clear your draft first.' }}
      </p>
    </template>
    <div v-else-if="review" ref="reviewCard" class="rounded-md border border-border p-3 bg-surface text-text-primary">
      <strong class="block truncate" :title="review.name">{{ review.name }}</strong>
      <div class="mt-2 text-text-muted">Original</div>
      <p class="max-h-28 overflow-auto whitespace-pre-wrap break-words">{{ review.edit.original }}</p>
      <label class="block mt-2">Proposed text
        <textarea v-model="replacement" class="block mt-1 p-2 w-full bg-surface-elevated border border-border rounded" rows="4" />
      </label>
      <p v-if="stale" role="alert" class="mt-2">The selection changed. Dismiss and select the text again.</p>
      <div class="mt-2 flex justify-end flex-wrap gap-2">
        <button class="btn-secondary" @click="review = null">Dismiss</button>
        <button class="btn-primary" :disabled="stale || !replacement.trim()" @click="apply">Replace selection</button>
      </div>
    </div>
    <template v-else>
      <button v-for="(option, index) in options" :key="index" class="btn-secondary max-w-full" @click="begin(option)">
        <span class="truncate">Review edit · {{ option.name }}</span>
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue';
import { useCitationTargets, type SelectionEdit } from '../../composables/useCitationTargets';
import { useChatDraft, readChatMessage } from '../../composables/useChatSources';

const props = defineProps<{ conversation: string; reply: string; retry?: string; missing?: string[] }>();
const { draft } = useChatDraft(() => props.conversation);
const targets = useCitationTargets();
const restored = ref(false);
const reviewCard = ref<HTMLElement>();
const stale = ref(false);
const replacement = ref('');
interface Review { name: string; edit: SelectionEdit }
const review = shallowRef<Review | null>(null);
const options = computed(() => Array.from(targets ?? []).flatMap(target => {
  const edit = target.selection?.();
  return edit ? [{ name: target.name(), edit }] : [];
}));
function begin(option: Review) {
  stale.value = false;
  replacement.value = props.reply;
  review.value = option;
  void nextTick(() => reviewCard.value?.scrollIntoView?.({ block: 'nearest' }));
}
function apply() {
  if (!review.value?.edit.replace(replacement.value)) {
    stale.value = true;
    return;
  }
  review.value = null;
}
const hasDraft = computed(() => draft.value.busy || !!draft.value.text || !!draft.value.sources.length);
function restore(chooseSource: boolean) {
  if (!props.retry || hasDraft.value) return;
  const { text, sources } = readChatMessage(props.retry);
  if (props.missing?.length) {
    Object.assign(draft.value, {
      text: chooseSource ? 'Review the replacement source.' : 'Report only the missing information. Do not repeat previous actions.',
      sources: [], error: '', chooseSource,
      recovery: { names: [...props.missing], replace: chooseSource },
    });
  } else {
    Object.assign(draft.value, { text, sources, error: '', chooseSource });
  }
  restored.value = true;
}
</script>
