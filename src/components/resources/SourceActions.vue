<template>
  <div class="flex flex-wrap gap-2 items-center text-xs">
    <label v-if="page" class="inline-flex items-center gap-1 text-text-muted">
      PDF {{ page }} · Printed page
      <input v-model.trim="printedPage" aria-label="Printed page" placeholder="Optional" maxlength="16"
        class="w-20 rounded border border-border bg-surface px-2 py-1 text-text-primary" />
    </label>
    <Dropdown v-if="targets?.size" label="Insert citation" menu-class-name="!left-0 !right-auto !z-40">
      <DropdownItem v-for="(target, i) in [...targets]" :key="i" @click="insert(target)">
        <span class="block truncate">{{ target.name() }}</span>
      </DropdownItem>
    </Dropdown>
    <button class="btn-secondary" @click="copy">Copy citation</button>
    <button v-if="!editing" class="btn-secondary" @click="editing = true">Comment</button>
    <slot />
    <span v-if="status" role="status">{{ status }}</span>
    <form v-if="editing" class="flex gap-2 items-center w-full" @submit.prevent="save">
      <textarea
        v-model="draft"
        aria-label="New comment"
        placeholder="Add a comment…"
        rows="2"
        class="min-w-0 flex-1 p-2 rounded border border-border bg-surface"
      />
      <button type="button" class="text-text-muted" @click="editing = false">Cancel</button>
      <button class="text-accent" :disabled="isLoading || !draft.trim()">Save</button>
    </form>
  </div>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import Dropdown from '../ui/Dropdown.vue';
import DropdownItem from '../ui/DropdownItem.vue';
import { useCitationTargets, type CitationTarget } from '../../composables/useCitationTargets';
const targets = useCitationTargets();
import { useCommentCreate } from '../../services/comments/useCommentCreate';
import { formatTime } from '../../services/resources/mediaTime';
const props = defineProps<{
  resourceId: string | number;
  name: string;
  quote: string;
  page?: number;
  time?: number;
  position?: number;
}>();
const emit = defineEmits<{ added: [] }>();
const { createComment, isLoading } = useCommentCreate();
const editing = ref(false),
  draft = ref(''),
  status = ref('');
const printedPage = ref('');
function citationLocation() {
  if (!props.page) return formatTime(props.time ?? 0);
  return printedPage.value ? `p. ${printedPage.value} (PDF ${props.page})` : `PDF ${props.page}`;
}
function insert(target: CitationTarget) {
  const place = citationLocation();
  const query = props.page ? 'page=' + props.page : 'time=' + (props.time ?? 0);
  const ok = target.insert(
    props.quote,
    props.name + ' · ' + place,
    '#/resource/' + props.resourceId + '?' + query,
  );
  status.value = ok ? 'Citation inserted' : 'Open this document beside the source to insert a citation.';
}
async function copy() {
  const place = citationLocation();
  const target = props.page ? 'page=' + props.page : 'time=' + (props.time ?? 0);
  try {
    await navigator.clipboard.writeText(
      '“' +
        props.quote +
        '” — ' +
        props.name +
        ' · ' +
        place +
        ' (/resource/' +
        props.resourceId +
        '?' +
        target +
        ')',
    );
    status.value = 'Copied';
  } catch {
    status.value = 'Clipboard unavailable';
  }
}
async function save() {
  if (!draft.value.trim() || isLoading.value) return;
  try {
    await createComment(String(props.resourceId), draft.value.trim(), 'resource', {
      quote: props.quote,
      sourcePage: props.page,
      sourceTime: props.time,
      position: props.position,
    });
    draft.value = '';
    editing.value = false;
    status.value = '';
    emit('added');
  } catch {
    status.value = 'Could not save. Try again.';
  }
}
</script>
