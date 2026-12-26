<template>
  <div
    v-for="{ node, depth, branch } in visible"
    :key="node.id"
    class="flex gap-1 items-center hover:bg-surface-hover rounded-md"
    :style="{ paddingLeft: Math.min(depth, 8) * 12 + 'px' }"
  >
    <button
      v-if="branch"
      type="button"
      class="w-6 h-9 shrink-0"
      :aria-label="'Toggle ' + node.name"
      :aria-expanded="!collapsed.has(node.id)"
      @click="toggle(node.id)"
    >
      {{ collapsed.has(node.id) ? '›' : '⌄' }}
    </button>
    <span v-else class="w-6 shrink-0" />
    <router-link :to="'/thread/' + node.id" class="flex items-center min-w-0 gap-2 grow py-2">
      <AppIcon name="folder" /><ContentName :name="node.name" />
    </router-link>
  </div>
  <button v-if="rows.length > limit" class="text-xs py-2 px-4 text-accent" @click="limit += 100">
    Show more · {{ rows.length - limit }} remaining
  </button>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import ContentName from '../ui/ContentName.vue';
type Thread = { id: number; name: string; parent?: { id: number } | null };
const props = defineProps<{ threads: Thread[]; parent?: number }>();
const collapsed = ref(new Set<number>()),
  limit = ref(100);
function toggle(id: number) {
  if (!collapsed.value.delete(id)) collapsed.value.add(id);
}
const tree = computed(() => {
  const ids = new Set(props.threads.map((t) => t.id)),
    byParent = new Map<number | undefined, Thread[]>();
  for (const node of props.threads) {
    const id = node.parent?.id;
    const parent = id !== undefined && ids.has(id) && id !== node.id ? id : undefined;
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent)!.push(node);
  }
  return byParent;
});
const rows = computed(() => {
  const pending = (tree.value.get(props.parent) || []).map((node) => ({ node, depth: 0 })).reverse();
  const result: { node: Thread; depth: number; branch: boolean }[] = [],
    seen = new Set<number>();
  while (pending.length) {
    const { node, depth } = pending.pop()!;
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    const children = tree.value.get(node.id) || [];
    result.push({ node, depth, branch: children.length > 0 });
    if (!collapsed.value.has(node.id)) {
      for (let i = children.length - 1; i >= 0; i--) pending.push({ node: children[i], depth: depth + 1 });
    }
  }
  return result;
});
const visible = computed(() => rows.value.slice(0, limit.value));
</script>
