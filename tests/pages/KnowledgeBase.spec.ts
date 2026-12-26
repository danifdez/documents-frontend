import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue';
import { createPinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import KnowledgeBase from '@/pages/KnowledgeBase.vue';
import KnowledgeEntryEdit from '@/pages/KnowledgeEntryEdit.vue';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@/services/api', () => ({ default: api }));

const entry = {
  id: 4, title: 'Collections', content: '<p>Research notes</p>', summary: 'Acquisition policy',
  tags: ['archive'], isDefinition: false, updatedAt: '2026-01-15',
};
const other = { ...entry, id: 5, title: 'Reading rooms', summary: 'Access requirements', tags: [] as string[], isDefinition: true };
const entityType = { id: 9, name: 'Institution' };
const institution = { id: 27, name: 'Archive & Library', entityType };
const button = (name: string) => screen.getByRole('button', { name });
const titleInput = () => screen.getByRole('textbox', { name: 'Entry title' }) as HTMLInputElement;

async function openKnowledge(path = '/knowledge-base') {
  const entries = [entry, other];
  api.get.mockImplementation(async (url) => {
    if (url === '/knowledge-entries') return { data: entries.map((item) => structuredClone(item)) };
    if (url === '/knowledge-entries/4') return { data: structuredClone(entry) };
    if (url === '/knowledge-entries/5') return { data: structuredClone(other) };
    if (url === '/knowledge-entries/6') return { data: { ...entry, id: 6, title: 'New entry' } };
    if (url === '/entity-types') return { data: [entityType] };
    if (url === '/bibliography/global') return { data: [] };
    if (url === '/entities/search?q=Archive%20%26%20Library') return { data: [{...institution, id:42, entityType:{id:3,name:'Building'}},institution] };
    throw new Error(`Unexpected GET ${url}`);
  });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/knowledge-base', component: KnowledgeBase },
      { path: '/knowledge-base/:id', component: KnowledgeEntryEdit },
    ],
  });
  await router.push(path);
  const view = render(RouterView, { global: { plugins: [router, createPinia()] } });
  return { router, entries, view };
}

beforeEach(() => {
  vi.resetAllMocks();
  api.patch.mockResolvedValue({ data: {} });
});

describe('knowledge base', () => {
  it('searches by summary and opens the matching entry from the list', async () => {
    const { router } = await openKnowledge();
    expect(await screen.findByRole('heading', { name: 'Collections' })).toBeTruthy();
    expect(screen.getByText('archive')).toBeTruthy();
    const search = screen.getByRole('searchbox', { name: 'Search entries and tags' });
    await fireEvent.update(search, ' access REQUIREMENTS ');
    expect(screen.queryByRole('heading', { name: 'Collections' })).toBeNull();
    expect(screen.getByText('1')).toBeTruthy();
    await fireEvent.click(button('Reading rooms'));
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/knowledge-base/5'));
    await waitFor(() => expect(titleInput().value).toBe('Reading rooms'));
  });

  it('opens the newly created entry by the id returned by the backend', async () => {
    const { router } = await openKnowledge();
    await screen.findByRole('heading', { name: 'Collections' });
    api.post.mockResolvedValue({ data: { id: 6 } });
    await fireEvent.click(button('New entry'));
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/knowledge-base/6'));
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/knowledge-entries', { title: 'New entry' });
    await waitFor(() => expect(titleInput().value).toBe('New entry'));
  });

  it('persists edited metadata and manages tags without adding duplicates', async () => {
    await openKnowledge('/knowledge-base/4');
    await waitFor(() => expect(titleInput().value).toBe(entry.title));
    api.patch.mockClear();
    const savedTags: string[][] = [];
    api.patch.mockImplementation(async (_url, payload: { tags?: string[] }) => {
      if (payload.tags) savedTags.push([...payload.tags]);
      return { data: {} };
    });
    const title = await screen.findByRole('textbox', { name: 'Entry title' });
    await fireEvent.update(title, 'Collections policy');
    await fireEvent.blur(title);
    const summary = screen.getByRole('textbox', { name: 'Entry summary' });
    await fireEvent.update(summary, 'Welcoming donations');
    await fireEvent.keyDown(summary, { key: 'Enter' });
    const definition = screen.getByRole('switch', { name: 'Definition' });
    await fireEvent.click(definition);
    expect(definition.getAttribute('aria-checked')).toBe('true');

    await fireEvent.click(button('Tag'));
    await fireEvent.update(screen.getByRole('textbox', { name: 'New tag' }), '  donations ');
    await fireEvent.keyDown(screen.getByRole('textbox', { name: 'New tag' }), { key: 'Enter' });
    await fireEvent.click(button('Tag'));
    await fireEvent.update(screen.getByRole('textbox', { name: 'New tag' }), 'donations');
    await fireEvent.keyDown(screen.getByRole('textbox', { name: 'New tag' }), { key: 'Enter' });
    expect(screen.getAllByText('donations')).toHaveLength(1);

    await fireEvent.click(within(screen.getByText('archive')).getByRole('button', { name: '×' }));
    await waitFor(() => expect(savedTags).toEqual([['archive', 'donations'], ['donations']]));
    expect(api.patch.mock.calls.slice(0, 3)).toEqual([
      ['/knowledge-entries/4', { title: 'Collections policy' }],
      ['/knowledge-entries/4', { summary: 'Welcoming donations' }],
      ['/knowledge-entries/4', expect.objectContaining({ isDefinition: true })],
    ]);
    expect(savedTags).toEqual([['archive', 'donations'], ['donations']]);
  });

  it('finds, links and unlinks an existing entity', async () => {
    await openKnowledge('/knowledge-base/4');
    await screen.findByRole('textbox', { name: 'Entry title' });
    await fireEvent.click(button('Link entity'));
    await fireEvent.update(screen.getByRole('textbox', { name: 'Search entities' }), ' Archive & Library ');
    await screen.findByText('Building');
    expect(screen.getAllByText(institution.name)).toHaveLength(2);
    await fireEvent.click(screen.getByText('Institution'));
    expect(api.get).toHaveBeenCalledWith('/entities/search?q=Archive%20%26%20Library');
    expect(api.patch).toHaveBeenCalledWith('/knowledge-entries/4', { entityId: 27 });
    expect(screen.queryByRole('textbox', { name: 'Search entities' })).toBeNull();

    const linked = screen.getByText(institution.name);
    await fireEvent.click(within(linked).getByRole('button', { name: 'Unlink entity' }));
    await waitFor(() => expect(api.patch).toHaveBeenLastCalledWith('/knowledge-entries/4', { entityId: null }));
    expect(button('Link entity')).toBeTruthy();
  });

  it('uses the entry metadata to create an entity and permits retrying a failed creation', async () => {
    const created = { id: 28, name: entry.title, entityType };
    api.post.mockRejectedValueOnce(new Error('Entity service unavailable')).mockResolvedValueOnce({ data: created });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await openKnowledge('/knowledge-base/4');
      await screen.findByRole('textbox', { name: 'Entry title' });
      await fireEvent.click(button('Link entity'));
      await fireEvent.click(button('+ Create new entity'));
      expect((button('Create') as HTMLButtonElement).disabled).toBe(true);

      await screen.findByRole('option', {name: entityType.name});
      await fireEvent.update(screen.getByLabelText('New entity type'), String(entityType.id));
      await fireEvent.click(button('Create'));
      await waitFor(() => expect(consoleError).toHaveBeenCalled());
      expect(api.patch.mock.calls.some(([, payload]) => 'entityId' in payload)).toBe(false);
      await fireEvent.click(button('Create'));

      await waitFor(()=>expect(screen.queryByLabelText('New entity type')).toBeNull());
      expect(api.post.mock.calls).toEqual([
        ['/entities', { name: entry.title, entityTypeId: entityType.id, description: entry.summary }],
        ['/entities', { name: entry.title, entityTypeId: entityType.id, description: entry.summary }],
      ]);
      expect(api.patch).toHaveBeenCalledWith('/knowledge-entries/4', { entityId: created.id });
      expect(screen.queryByLabelText('New entity type')).toBeNull();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('removes an entry only after confirmation and returns to the index', async () => {
    const { router, entries } = await openKnowledge('/knowledge-base/4');
    api.delete.mockImplementation(async () => { entries.shift(); return { data: {} }; });
    await screen.findByRole('textbox', { name: 'Entry title' });

    await fireEvent.click(screen.getByTitle('Delete entry'));
    await fireEvent.click(button('Cancel'));
    expect(api.delete).not.toHaveBeenCalled();

    await fireEvent.click(screen.getByTitle('Delete entry'));
    await fireEvent.click(button('Delete'));
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/knowledge-base'));
    expect(api.delete).toHaveBeenCalledExactlyOnceWith('/knowledge-entries/4');
    expect(await screen.findByRole('heading', { name: 'Reading rooms' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Collections' })).toBeNull();
  });
});

it('keeps unsaved fields on a failed write and retries the latest values before leaving', async () => {
  const { router } = await openKnowledge('/knowledge-base/4');
  const title = await screen.findByLabelText('Entry title');
  await screen.findByText('archive');
  api.patch.mockRejectedValueOnce(new Error('Connection interrupted'));
  await fireEvent.update(title, 'Provisional title');
  await fireEvent.blur(title);
  await screen.findByRole('alert');
  await fireEvent.update(title, 'Corrected title');
  await fireEvent.blur(title);
  await router.push('/knowledge-base');
  expect(router.currentRoute.value.path).toBe('/knowledge-base/4');
  await fireEvent.click(button('Retry'));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(api.patch).toHaveBeenLastCalledWith('/knowledge-entries/4', { title: 'Corrected title' });
  await router.push('/knowledge-base');
  expect(router.currentRoute.value.path).toBe('/knowledge-base');
});

it('recovers the latest failed draft after remount and requires review if the server changed', async () => {
  const { view } = await openKnowledge('/knowledge-base/4');
  const title = await screen.findByLabelText('Entry title');
  await screen.findByText('archive');
  api.patch.mockRejectedValueOnce(new Error('Offline'));
  await fireEvent.update(title, 'Provisional title');
  await fireEvent.blur(title);
  await screen.findByRole('alert');
  await fireEvent.update(title, 'Latest title');
  await fireEvent.blur(title);
  view.unmount();
  const version = entry.updatedAt;
  entry.updatedAt = '2026-03-20';
  try {
    await openKnowledge('/knowledge-base/4');
    expect((await screen.findByRole('alert')).textContent).toContain('server version changed');
    expect(titleInput().value).toBe('Latest title');
    expect(api.patch).toHaveBeenCalledTimes(1);
    await fireEvent.click(button('Apply draft'));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(api.patch).toHaveBeenLastCalledWith('/knowledge-entries/4', { title: 'Latest title' });
    expect(Object.keys(localStorage).some(key => key.includes('-kb-draft-4'))).toBe(false);
  } finally { entry.updatedAt = version; }
});

it('retries only the link after the entity has been created and still allows unlinking', async () => {
  await openKnowledge('/knowledge-base/4');
  await screen.findByText('archive');
  api.post.mockResolvedValueOnce({ data: institution });
  api.patch.mockRejectedValueOnce(new Error('Connection interrupted'));
  await fireEvent.click(button('Link entity'));
  await fireEvent.click(button('+ Create new entity'));
  await screen.findByRole('option', {name: entityType.name});
  await fireEvent.update(screen.getByLabelText('New entity type'), String(entityType.id));
  await fireEvent.click(button('Create'));
  await screen.findByRole('alert');
  await fireEvent.click(button('Retry'));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  await fireEvent.click(button('Unlink entity'));
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.patch.mock.calls.map(([, body]) => body.entityId)).toEqual([27, 27, null]);
  expect(api.delete).not.toHaveBeenCalled();
  expect(titleInput().value).toBe(entry.title);
});
