<template>
  <Dropdown label="New">
    <DropdownItem :title="threadId ? 'New sub-thread' : 'New thread'" @click="emit('thread')"
      >Thread</DropdownItem
    >
    <DropdownItem title="New document" @click="create('document')">Document</DropdownItem>
    <DropdownItem v-if="features.isEnabled('canvas')" title="New canvas" @click="create('canvas')"
      >Canvas</DropdownItem
    >
    <DropdownItem
      v-if="features.isEnabled('timelines') && projectId"
      title="New timeline"
      @click="create('timeline')"
      >Timeline</DropdownItem
    >
    <DropdownItem v-if="includeImport" @click="emit('import')">Import resource</DropdownItem>
  </Dropdown>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useFeatureStore } from '../../store/featureStore';
import Dropdown from '../ui/Dropdown.vue';
import DropdownItem from '../ui/DropdownItem.vue';
const props = defineProps<{
  projectId?: string | number;
  threadId?: string | number;
  includeImport?: boolean;
}>();
const emit = defineEmits<{ thread: []; import: [] }>();
const router = useRouter();
const features = useFeatureStore();
function create(type: 'document' | 'canvas' | 'timeline') {
  const query =
    props.threadId && type !== 'timeline' ? { threadId: props.threadId } : { projectId: props.projectId };
  void router.push({ path: '/' + type + '/new', query });
}
</script>
