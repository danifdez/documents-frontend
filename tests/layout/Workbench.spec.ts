import { mount, flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { defineComponent, h, onMounted } from 'vue';
import { createMemoryHistory, createRouter, useRoute } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Workbench from '@/layout/Workbench.vue';
import { readSession, sessionKey, usePane } from '@/composables/useWorkbench';
import { finishPendingWrites } from '@/composables/usePendingWrites';
import { useProjectStore } from '@/store/projectStore';
import { setActiveWorkspaceId } from '@/services/workspaceScope';
import api from '@/services/api';

vi.mock('@/services/api', () => ({ default: { get: vi.fn() } }));
vi.mock('@/composables/useNotification', () => ({ useNotification: () => ({ error: vi.fn() }) }));
const canLeave = vi.fn(async () => true);
const Reader = defineComponent({
  setup() {
    const pane = usePane()!;
    const route = useRoute();
    onMounted(() => {
      pane.describe({ name: route.path });
      pane.beforeClose(canLeave);
    });
    return () => h('button', { class: 'reader', onClick: () => pane.beside('/resource/9') }, route.path);
  },
});
async function open(path = '/document/2') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/document/:id', '/resource/:id'].map((path) => ({ path, component: Reader })),
  });
  await router.push(path);
  const wrapper = mount(Workbench, {
    global: { plugins: [createPinia(), router], stubs: { ContentExplorer: true } },
  });
  await flushPromises();
  return { router, wrapper };
}
afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  canLeave.mockResolvedValue(true);
});
describe('Workbench', () => {
  it('keeps independent route contexts, switches focus and restores the session only for the same workspace', async () => {
    setActiveWorkspaceId('one');
    const { router, wrapper } = await open();
    const first = wrapper.get('.reader').element;
    await wrapper.get('.reader').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/resource/9');
    expect(wrapper.findAll('.reader').map((node) => node.text())).toEqual(['/document/2', '/resource/9']);
    await wrapper.get('.content-pane').trigger('focusin');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/document/2');
    expect(wrapper.get('.reader').element).toBe(first);
    wrapper.unmount();
    expect(readSession(sessionKey())?.paths).toEqual([
      { path: '/document/2', group: 0 },
      { path: '/resource/9', group: 1 },
    ]);
    setActiveWorkspaceId('two');
    expect(readSession(sessionKey())).toBeNull();
    setActiveWorkspaceId('one');
    const resumed = await open('/document/2?resume=home');
    expect(resumed.wrapper.findAll('.reader')).toHaveLength(2);
    resumed.wrapper.unmount();
  });
  it('blocks leaving or closing when a pending write fails and releases the guard on unmount', async () => {
    const { router, wrapper } = await open();
    canLeave.mockResolvedValue(false);
    await router.push('/');
    expect(router.currentRoute.value.path).toBe('/document/2');
    expect(await finishPendingWrites()).toBe(false);
    await wrapper.get('[aria-label="Close /document/2"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('.reader').exists()).toBe(true);
    wrapper.unmount();
    expect(await finishPendingWrites()).toBe(true);
  });
  it('discards late project responses after a context switch', async () => {
    const project = useProjectStore(createPinia());
    const response = Promise.withResolvers<Awaited<ReturnType<typeof api.get>>>();
    vi.mocked(api.get).mockReturnValueOnce(response.promise);
    const stale = project.loadProject('7');
    project.clearCurrentProject();
    response.resolve({ data: { id: 7, name: 'Old project' } } as Awaited<ReturnType<typeof api.get>>);
    await stale;
    expect(project.currentProject).toBeNull();
    expect(project.loading).toBe(false);
  });
});
