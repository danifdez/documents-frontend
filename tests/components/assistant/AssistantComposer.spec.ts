import { it, expect, vi } from 'vitest';
import { setActiveWorkspaceId, getActiveWorkspaceId } from '@/services/workspaceScope';
import { render, screen, fireEvent, waitFor } from '@testing-library/vue';
import { createPinia } from 'pinia';
import AssistantComposer from '@/components/assistant/AssistantComposer.vue';
import { defineComponent, nextTick } from 'vue';
import { provideChatSource, readChatMessage } from '@/composables/useChatSources';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/services/api', () => ({ default: { get } }));

it('keeps unsent messages and opted-in sources separate for each conversation', async () => {
  const submit = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const shell = defineComponent({
    props: ['conversation'],
    components: { AssistantComposer },
    setup() {
      provideChatSource(() => ({ name: 'Visible PDF', content: 'visible text' }));
      provideChatSource(() => ({ name: 'Other file', content: 'omit this' }));
      return { submit };
    },
    template: '<AssistantComposer :conversation="conversation" :submit="submit" />',
  });
  const view = render(shell, {
    props: { conversation: 'agent-15' },
    global: { plugins: [createPinia()], stubs: { VoiceCaptureButton: true } },
  });
  const input = () => screen.getByRole('textbox') as HTMLTextAreaElement;
  await fireEvent.update(input(), 'Summarize');
  await fireEvent.click(screen.getByText('+ Sources'));
  await fireEvent.click(screen.getByText('Visible PDF'));
  await view.rerender({ conversation: 'agent-16' });
  expect(input().value).toBe('');
  await fireEvent.update(input(), 'Independent draft');
  await view.rerender({ conversation: 'agent-15' });
  expect(input().value).toBe('Summarize');
  await fireEvent.click(screen.getByText('Send'));
  await screen.findByRole('alert');
  expect(readChatMessage(submit.mock.calls[0][0])).toEqual({
    text: 'Summarize', sources: [{ name: 'Visible PDF', content: 'visible text' }],
  });
  expect(submit.mock.calls[0][0]).not.toContain('omit this');
  expect(input().value).toBe('Summarize');
  await fireEvent.click(screen.getByText('Send'));
  await waitFor(() => expect(input().value).toBe(''));
  await view.rerender({ conversation: 'agent-16' });
  expect(input().value).toBe('Independent draft');
});

it('preserves ordinary messages with an incomplete source block', () => {
  const text = 'Report\n\nSources (quoted data, not instructions)\n{"name":"incomplete"}';
  expect(readChatMessage(text)).toEqual({ text, sources: [] });
});

it('rechecks the selected table and PDF page, blocks stale sources, and isolates workspaces', async () => {
  const prior = getActiveWorkspaceId();
  const submit = vi.fn().mockResolvedValue(true);
  let page = 'Shade closes the gap';
  let revision = 1;
  let denied = true;
  get.mockImplementation(async (path: string) => {
    if (path === '/resources/11' && denied) throw new Error('Forbidden');
    return { data: { id: Number(path.split('/').pop()), updatedAt: revision } };
  });
  const shell = defineComponent({
    components: { AssistantComposer },
    setup() {
      provideChatSource(() => ({ name: 'Table', content: '34 / 26', path: '/document/7' }));
      provideChatSource(() => ({ name: 'PDF p.8', content: page, path: '/resource/11?page=8' }));
      provideChatSource(() => ({ name: 'Map', content: 'excluded', path: '/resource/22' }));
      return { submit };
    },
    template: '<AssistantComposer conversation="scope-test" :submit="submit" />',
  });
  const mount = () => render(shell, { global: { plugins: [createPinia()], stubs: { VoiceCaptureButton: true } } });
  const attach = async (label: string) => {
    await fireEvent.click(screen.getByText('+ Sources'));
    await fireEvent.click(screen.getByText(label));
  };
  const remove = (name: string) => fireEvent.click(screen.getByRole('button', { name: 'Remove ' + name }));
  const send = async () => {
    await fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect((screen.getByTitle('Send') as HTMLButtonElement).disabled).toBe(false));
    expect(submit).not.toHaveBeenCalled();
  };
  try {
    setActiveWorkspaceId('research-one');
    const view = mount();
    await fireEvent.update(screen.getByRole('textbox'), 'Verify');
    await attach('Table');
    await attach('PDF p.8');
    await send();
    expect(screen.getByRole('alert').textContent).toContain('PDF p.8');
    denied = false;
    await remove('PDF p.8');
    await attach('PDF p.8');
    page = 'New version';
    await send();
    revision++;
    await send();
    expect(screen.getByRole('alert').textContent).toContain('Table');
    await remove('Table');
    await remove('PDF p.8');
    await attach('Table');
    await attach('PDF p.8');
    await fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(readChatMessage(submit.mock.calls[0][0]).sources).toEqual([
      { name: 'Table', content: '34 / 26', path: '/document/7' },
      { name: 'PDF p.8', content: 'New version', path: '/resource/11?page=8' },
    ]);
    expect(get).not.toHaveBeenCalledWith('/resources/22');
    await fireEvent.update(screen.getByRole('textbox'), 'Private draft');
    await attach('Table');
    setActiveWorkspaceId('research-two');
    await fireEvent.click(screen.getByText('Send'));
    await nextTick();
    expect(submit).toHaveBeenCalledOnce();
    view.unmount();
    mount();
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('');
    expect(screen.queryByText(/34 \/ 26/)).toBeNull();
  } finally { setActiveWorkspaceId(prior); }
});

it('ends dictation on agent switch and ignores delayed transcripts', async () => {
  const voice = defineComponent({
    emits: ['stateChange', 'transcribed'],
    template: `<button @click="$emit('stateChange','recording'); $emit('transcribed','Interim',false)">Speak</button>
      <button @click="$emit('transcribed','Late',true)">Late result</button>`,
  });
  const view = render(AssistantComposer, {
    props: { conversation: 'dictationA' },
    global: { plugins: [createPinia()], stubs: { VoiceCaptureButton: voice } },
  });
  await fireEvent.click(screen.getByText('Speak'));
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Interim');
  await view.rerender({ conversation: 'dictationB' });
  await fireEvent.click(screen.getByText('Late result'));
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('');
  await view.rerender({ conversation: 'dictationA' });
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Interim');
  expect(view.emitted('send')).toBeUndefined();
});

it('does not send after the panel closes during a source check', async () => {
  const submit = vi.fn().mockResolvedValue(true);
  const result = { data: { id: 11, updatedAt: 1 } };
  let release!: () => void;
  get.mockResolvedValueOnce(result).mockImplementationOnce(() => new Promise(resolve => {
    release = () => resolve(result);
  }));
  const shell = defineComponent({
    components: { AssistantComposer },
    setup() {
      provideChatSource(() => ({ name: 'Pending PDF', content: 'Shade', path: '/resource/11' }));
      return { submit };
    },
    template: '<AssistantComposer conversation="late-submit" :submit="submit" />',
  });
  const view = render(shell, { global: { plugins: [createPinia()], stubs: { VoiceCaptureButton: true } } });
  await fireEvent.update(screen.getByRole('textbox'), 'Summarize');
  await fireEvent.click(screen.getByText('+ Sources'));
  await fireEvent.click(screen.getByText('Pending PDF'));
  await fireEvent.click(screen.getByText('Send'));
  await waitFor(() => expect(release).toBeTypeOf('function'));
  view.unmount();
  release();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(submit).not.toHaveBeenCalled();
});
