import { flushPromises, shallowMount } from '@vue/test-utils';
import { ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ContentExplorer from '@/layout/ContentExplorer.vue';
import MoveToThreadModal from '@/components/ui/MoveToThreadModal.vue';

const moveContent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/composables/useMoveContent', () => ({ useMoveContent: () => moveContent }));
vi.mock('@/store/projectStore', () => ({ useProjectStore: () => ({ currentProject: { id: 1, name: 'Project' } }) }));
vi.mock('@/store/featureStore', () => ({ useFeatureStore: () => ({ isEnabled: () => false }) }));
vi.mock('@/composables/useNotification', () => ({ useNotification: () => ({ error: vi.fn() }) }));
vi.mock('@/services/documents/useDocumentList', () => ({
  useDocumentList: () => ({
    loadDocuments: async () => {},
    documents: ref([{ id: 3, name: 'Alpha' }, { id: 4, name: 'Beta' }]),
    error: ref(null),
  }),
}));
vi.mock('@/services/threads/useThreadList', () => ({
  useThreadList: () => ({ loadThreads: async () => {}, threads: ref([{ id: 2, name: 'Thread' }]) }),
}));
vi.mock('@/services/threads/useThread', () => ({
  useThread: () => ({ loadChildThreads: async () => [{ id: 5, name: 'Child thread' }] }),
}));
vi.mock('@/services/resources/useResourceList', () => ({
  useResourceList: () => ({ loadResourcesByThread: async () => [] }),
}));
vi.mock('@/services/canvas/useCanvas', () => ({ useCanvas: () => ({}) }));
vi.mock('@/services/timelines/useTimelines', () => ({ useTimelines: () => ({}) }));
vi.mock('@/services/datasets/useDatasets', () => ({ useDatasets: () => ({}) }));

async function openExplorer() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:type/:id', component: { template: '<div />' } }],
  });
  await router.push('/document/3');
  const wrapper = shallowMount(ContentExplorer, {
    props: { path: '/document/3', info: { name: 'Alpha', projectId: 1, threadId: 2 } },
    global: { plugins: [router] },
  });
  await flushPromises();
  const button = (text: string) => wrapper.findAll('button').find((control) => control.text() === text);
  return { wrapper, button, modal: wrapper.getComponent(MoveToThreadModal) };
}

describe('ContentExplorer bulk moves', () => {
  beforeEach(() => moveContent.mockClear());

  it('clears the selection when switching from Contents to Subthreads', async () => {
    const { wrapper, button } = await openExplorer();
    await wrapper.get('input[aria-label="Select Alpha"]').setValue(true);
    expect(button('Move 1 selected')).toBeDefined();

    await button('Subthreads 1')!.trigger('click');
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(0);
    expect(button('Move 1 selected')).toBeUndefined();

    await button('Contents 2')!.trigger('click');
    expect(wrapper.get<HTMLInputElement>('input[aria-label="Select Alpha"]').element.checked).toBe(false);
  });

  it('does not move the previous selection on a late confirmation from the dialog', async () => {
    const { wrapper, button, modal } = await openExplorer();
    await wrapper.get('input[aria-label="Select Alpha"]').setValue(true);
    await button('Move 1 selected')!.trigger('click');
    expect(modal.props('modelValue')).toBe(true);

    await button('Subthreads 1')!.trigger('click');
    modal.vm.$emit('move', null);
    await flushPromises();
    expect(moveContent).not.toHaveBeenCalled();
    expect(modal.props('modelValue')).toBe(false);
  });

  it('moves only selected files shown by the Contents search', async () => {
    const { wrapper, button, modal } = await openExplorer();
    await wrapper.get('input[aria-label="Select Alpha"]').setValue(true);
    await wrapper.get('input[aria-label="Select Beta"]').setValue(true);
    await wrapper.get('input[type="search"]').setValue('Alpha');
    expect(wrapper.find('input[aria-label="Select Beta"]').exists()).toBe(false);
    const moveButton = button('Move 1 selected');
    expect(moveButton).toBeDefined();
    await moveButton!.trigger('click');
    expect(modal.props('modelValue')).toBe(true);
    modal.vm.$emit('move', null);
    await flushPromises();
    expect(moveContent.mock.calls).toEqual([['document', 3, null]]);
    expect(wrapper.emitted('moved')).toEqual([['/document/3', null]]);
  });
});
