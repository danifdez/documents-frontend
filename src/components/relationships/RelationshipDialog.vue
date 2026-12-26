<template>
  <Modal :class="{ 'bottom-panel': mode === 'edit' }" :model-value="true" :title="title" @update:model-value="close">
    <form class="grid gap-3 text-sm" @submit.prevent="submit">
      <template v-if="mode === 'create'">
        <label v-if="!resourceId" class="grid gap-1"
          >Source resource
          <select v-model="source" class="workspace-filter" required>
            <option :value="0" disabled>Select a resource</option>
            <option v-for="r in choices" :key="r.id" :value="Number(r.id)">{{ r.name }}</option>
          </select>
        </label>
        <label class="grid gap-1"
          >Subject
          <select v-model="subject" class="workspace-filter" required>
            <option :value="0" disabled>Select an entity</option>
            <option v-for="e in options" :key="e.id" :value="Number(e.id)">{{ e.name }}</option>
          </select>
        </label>
      </template>
      <template v-else>
        <p class="bg-surface rounded p-3 break-words">
          {{ nameOf(subject) }} · {{ relationship?.predicate }} → {{ nameOf(object) }}
        </p>
        <p class="text-xs text-text-muted">{{ resourceName || 'Resource #' + source }}</p>
      </template>
      <p v-if="mode === 'delete'">
        Only this relationship will be removed. Both entities and the source will be kept.
      </p>
      <label v-else class="grid gap-1"
        >Predicate
        <input
          v-model="predicate"
          class="workspace-filter"
          maxlength="200"
          required
          placeholder="e.g. located in"
        />
      </label>
      <label v-if="mode === 'create'" class="grid gap-1"
        >Object
        <select v-model="object" class="workspace-filter" required>
          <option :value="0" disabled>Select an entity</option>
          <option v-for="e in options" :key="e.id" :value="Number(e.id)">{{ e.name }}</option>
        </select>
      </label>
      <button v-if="mode === 'create'" type="button" class="btn-secondary justify-self-start"
        :disabled="!subject || !object || isLoading" @click="swapEndpoints">Swap subject and object</button>
      <p v-if="error" role="alert" class="text-sm text-red-600">
        Could not save this relationship. Try again.
      </p>
      <button v-if="loadError" type="button" class="btn-secondary" @click="load">Reload options</button>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="btn-secondary" :disabled="isLoading" @click="close">Cancel</button>
        <button
          :disabled="!valid || isLoading"
          :class="mode === 'delete' ? 'bg-red-600 text-white rounded px-3 py-1' : 'btn-primary'"
        >
          {{ mode === 'delete' ? 'Delete relationship' : mode === 'create' ? 'Add' : 'Save changes' }}
        </button>
      </div>
    </form>
  </Modal>
</template>
<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import Modal from '../ui/Modal/Modal.vue';
import {
  useRelationships,
  type Relationship,
  type ProjectResource,
} from '../../services/relationships/useRelationships';
import { useEntities } from '../../services/entities/useEntities';
import { useResourceDirectory } from '../../services/resources/useResourceDirectory';
type Choice = { id: string | number; name: string };
const props = defineProps<{
  mode: 'edit' | 'delete' | 'create';
  relationship?: Relationship;
  entities: Choice[];
  resourceId?: number;
  resourceName?: string;
  resources?: ProjectResource[];
  initialSource?: number;
}>();
const emit = defineEmits<{ close: []; saved: [] }>();
const title = computed(() =>
  props.mode === 'edit'
    ? 'Edit relationship'
    : props.mode === 'delete'
      ? 'Delete relationship'
      : 'Add Relationship',
);
const subject = ref(Number(props.relationship?.source || 0)),
  object = ref(Number(props.relationship?.target || 0));
const predicate = ref(props.relationship?.predicate || '');
const source = ref(props.resourceId || props.relationship?.resource_id || props.initialSource || 0);
const { createRelationship, updateRelationship, deleteRelationship, isLoading, error } = useRelationships();
const choices = ref<ProjectResource[]>(props.resources || []);
const alternatives = ref<Choice[]>([]);
const options = computed(() => [
  ...new Map(
    [...props.entities, ...alternatives.value].filter((e) => Number(e.id) > 0).map((e) => [Number(e.id), e]),
  ).values(),
]);
const loadError = ref(false);
async function load() {
  loadError.value = false;
  try {
    if (props.resourceId) alternatives.value = await useEntities().getAllEntities();
    else if (!props.resources) choices.value = await useResourceDirectory().fetchAllResources();
  } catch {
    loadError.value = !options.value.length || (!props.resourceId && !choices.value.length);
  }
}
onMounted(() => {
  if (props.mode === 'create') void load();
});
const valid = computed(
  () =>
    subject.value > 0 &&
    object.value > 0 &&
    source.value > 0 &&
    predicate.value.trim().length &&
    (props.mode !== 'edit' || predicate.value.trim() !== props.relationship?.predicate),
);
function nameOf(id: number) {
  return options.value.find((e) => Number(e.id) === id)?.name || '#' + id;
}
function swapEndpoints() {
  [subject.value, object.value] = [object.value, subject.value];
}
function close() {
  if (!isLoading.value) emit('close');
}
async function submit() {
  if (!valid.value || isLoading.value) return;
  const dto = {
    subjectId: subject.value,
    objectId: object.value,
    resourceId: source.value,
    predicate: props.relationship?.predicate ?? predicate.value.trim(),
  };
  if (props.mode === 'create') await createRelationship(dto);
  else if (props.mode === 'edit') await updateRelationship({ ...dto, newPredicate: predicate.value.trim() });
  else await deleteRelationship(dto);
  if (!error.value) emit('saved');
}
</script>
