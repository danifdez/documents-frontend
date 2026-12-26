<template>
  <section data-transcript class="flex flex-col min-h-0 flex-1 overflow-hidden">
    <ResourcePlayer
      ref="player"
      :resource-id="resourceId"
      :src="src"
      :video="video"
      class="max-h-[36%] shrink-0"
      @position="time = $event"
    />
    <div class="flex gap-2 items-center border-b border-border p-3 text-xs">
      <strong>Transcript</strong>
      <span class="text-text-muted">{{ formatTime(time) }}</span>
      <input
        v-model="search"
        :disabled="!!edit"
        type="search"
        placeholder="Find in transcript"
        aria-label="Find in transcript"
        class="ml-auto bg-surface min-w-0 border border-border px-2 py-1 rounded"
      />
      <label class="flex items-center gap-1"><input v-model="follow" type="checkbox" />Follow</label>
    </div>
    <div ref="list" class="min-h-0 overflow-auto flex-1 py-1" @wheel="follow = false">
      <p v-if="!visible.length" class="p-3 text-xs text-text-muted">No matching segments</p>
      <div
        v-for="cue in visible"
        :key="cue.index"
        class="px-3 py-1"
        :class="{ 'bg-surface-hover': cue.index === current }"
        :data-index="cue.index"
      >
        <button
          class="flex gap-4 w-full text-left text-sm items-baseline py-2"
          :aria-current="cue.index === current ? 'true' : undefined"
          @click="jump(cue.index)"
        >
          <span class="tabular-nums text-accent text-xs">{{ formatTime(cue.start) }}</span>
          <span>{{ cue.text }} <small v-if="cue.correction" class="text-text-muted">Corrected</small></span>
        </button>
        <SourceActions
          v-if="!edit && selected === cue.index"
          :key="cue.index"
          :name="name"
          :quote="cue.text"
          :resource-id="resourceId"
          :time="cue.start"
          @added="emit('added')"
        >
          <button v-if="auth.hasPermission('write')" class="btn-secondary" @click="beginEdit(cue.index)">
            Correct text
          </button>
        </SourceActions>
        <form
          v-if="edit && edit.index === cue.index"
          class="space-y-2 pb-3 text-xs"
          @submit.prevent="save"
          @keydown.esc.stop="cancel"
        >
          <p class="text-text-muted">Original · {{ segments[cue.index].text }}</p>
          <textarea
            ref="input"
            v-model="edit.draft"
            aria-label="Corrected transcript"
            maxlength="10000"
            :disabled="saving"
            class="w-full text-sm p-2 rounded border border-border bg-surface"
            rows="3"
          />
          <div class="flex gap-2 items-center">
            <button
              type="button"
              class="text-accent mr-auto"
              :disabled="saving"
              @click="edit.draft = segments[cue.index].text"
            >
              Restore original
            </button>
            <button type="button" class="btn-secondary" :disabled="saving" @click="cancel">Cancel</button>
            <button
              class="btn-primary"
              :disabled="saving || !edit.draft.trim() || edit.draft.trim() === edit.expected"
            >
              {{ saving ? 'Saving…' : 'Save correction' }}
            </button>
          </div>
          <p v-if="failure" role="alert" class="text-red-600">{{ failure }}</p>
        </form>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { provideChatSource } from '../../composables/useChatSources';
import ResourcePlayer from './ResourcePlayer.vue';
import SourceActions from './SourceActions.vue';
import { formatTime } from '../../services/resources/mediaTime';
type Segment = { start: number; end: number; text: string; correction?: string };
const auth = useAuthStore();
const props = defineProps<{
  resourceId: string | number;
  name: string;
  src: string;
  video: boolean;
  segments: Segment[];
  target?: number;
}>();
const emit = defineEmits<{ added: []; corrected: [number, Segment] }>();
const player = ref<InstanceType<typeof ResourcePlayer>>(),
  list = ref<HTMLElement>();
const time = ref(0),
  search = ref(''),
  follow = ref(true),
  selected = ref(-1);
const rows = computed(() =>
  props.segments.map((cue, index) => ({ ...cue, index, text: cue.correction ?? cue.text })),
);
const visible = computed(() =>
  rows.value.filter((c) => c.text.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())),
);
provideChatSource(() => {
  const cue = rows.value[selected.value >= 0 ? selected.value : current.value];
  return cue && list.value?.clientWidth
    ? { path: '/resource/' + props.resourceId, name: props.name + ' · ' + formatTime(cue.start), content: cue.text }
    : null;
});
const edit = ref<{ index: number; expected: string; draft: string; start: number }>();
const input = ref<HTMLTextAreaElement[]>([]);
const saving = ref(false);
const failure = ref('');
function beginEdit(index: number) {
  follow.value = false;
  failure.value = '';
  const { text, start } = rows.value[index];
  edit.value = { index, expected: text, draft: text, start };
  void nextTick(() => input.value[0]?.focus());
}
function cancel() {
  if (!saving.value) edit.value = undefined;
}
async function save() {
  const draft = edit.value;
  if (!draft || saving.value || !draft.draft.trim() || draft.expected === draft.draft.trim()) return;
  failure.value = '';
  saving.value = true;
  try {
    const { data } = await api.patch<Segment>(
      '/resources/' + props.resourceId + '/transcript/' + draft.index,
      {
        text: draft.draft.trim(),
        start: draft.start,
        expected: draft.expected,
      },
    );
    emit('corrected', draft.index, data);
    search.value = '';
    edit.value = undefined;
  } catch (error) {
    failure.value =
      (error as { response?: { status: number } })?.response?.status === 409
        ? 'This segment changed elsewhere. Copy your draft and reopen the resource.'
        : 'Could not save your correction. Try again.';
  } finally {
    saving.value = false;
  }
}
defineExpose({
  focusDraft: () => {
    input.value[0]?.focus();
    failure.value = 'Save or cancel this correction before switching views.';
  },
  canClose: () => !saving.value && (!edit.value || edit.value.draft === edit.value.expected),
});
function indexAt(seconds: number) {
  const cues = props.segments;
  let low = 0,
    high = cues.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (cues[mid].start <= seconds) low = mid + 1;
    else high = mid;
  }
  return low > 0 && seconds < cues[low - 1].end ? low - 1 : -1;
}
const current = computed(() => indexAt(time.value));
function reveal(i: number) {
  list.value?.querySelector('[data-index="' + i + '"]')?.scrollIntoView({ block: 'nearest' });
}
watch(
  [current, follow],
  ([i, on]) => {
    if (on) reveal(i);
  },
  { flush: 'post' },
);
function jump(index: number) {
  selected.value = index;
  player.value?.seek(props.segments[index].start);
}
watch(
  () => props.target,
  async (seconds) => {
    if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return;
    await nextTick();
    search.value = '';
    selected.value = indexAt(seconds);
    player.value?.seek(seconds);
    await nextTick();
    reveal(selected.value);
  },
  { immediate: true },
);
</script>
