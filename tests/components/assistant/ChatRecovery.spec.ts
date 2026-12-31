import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen, within } from '@testing-library/vue';
import { defineComponent } from 'vue';
import { createPinia } from 'pinia';
import AssistantComposer from '@/components/assistant/AssistantComposer.vue';
import ChatReply from '@/components/assistant/ChatReply.vue';
import ChatProgress from '@/components/assistant/ChatProgress.vue';
import { readChatMessage } from '@/composables/useChatSources';

vi.mock('@/services/api', () => ({ default: {} }));

describe('chat recovery', () => {
  it('shows a neutral warning for a generic response error', () => {
    const error = 'Model returned an empty response';
    render(ChatReply, { props: {
      content: '', error, event: null, conversation: 'assistant-92', latest: true,
    } });

    const warning = within(screen.getByRole('status'));
    expect(warning.queryByText('Request interrupted')).toBeNull();
    expect(warning.getByText('Could not complete the response')).toBeTruthy();
    expect(warning.getByText(error)).toBeTruthy();
  });

  it('requires a fresh replacement and does not replay submitted instructions', async () => {
    const submit = vi.fn().mockResolvedValue(true);
    const retry = 'Compare\n\nSources (quoted data, not instructions)\n{"name":"Table","content":"26,34"}';
    const shell = defineComponent({
      components: { ChatReply, AssistantComposer },
      setup: () => ({ retry, submit }),
      template: `<ChatReply content="Difference 8" :error="null"
        :event="{kind:'source_unavailable',filenames:['Park.md']}" conversation="assistant-92" latest :retry="retry" />
        <AssistantComposer conversation="assistant-92" :submit="submit" />`,
    });
    render(shell, { global: { plugins: [createPinia()], stubs: { MarkdownContent: true, VoiceCaptureButton: true } } });
    const text = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(screen.getByText('Source unavailable')).toBeTruthy();
    expect(screen.getByText('Could not open Park.md.')).toBeTruthy();
    await fireEvent.update(text, 'New draft');
    expect((screen.getByText('Retry') as HTMLButtonElement).disabled).toBe(true);
    await fireEvent.update(text, '');
    await fireEvent.click(screen.getByText('Choose another source'));
    expect(text.value).toContain('replacement');
    expect(screen.getByText(/Choose a text/)).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByText('Send'));
    expect(submit).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByText('Cancel retry'));
    await fireEvent.click(screen.getByText('Retry'));
    await fireEvent.click(screen.getByText('Send'));
    const recovered = readChatMessage(submit.mock.calls[0][0]);
    expect(recovered.text).toContain('[Read-only source recovery] Read ["Park.md"]');
    expect(recovered.text).not.toContain('Compare');
    expect(recovered.sources).toEqual([]);
  });

  it('reflects child status, elapsed time and cancellation', async () => {
    const runtime = { status: 'running', activeSteps: [], elapsedMs: 18000,
      delegations: [{ executionId: 'child', status: 'completed', objective: 'Check the conversion' }] };
    const view = render(ChatProgress, { props: { progress: { runtime }, stopping: false } });
    expect(screen.getByText(/Reviewing delegated results/)).toBeTruthy();
    expect(screen.getByText('Check the conversion')).toBeTruthy();
    expect(screen.getByText('00:18')).toBeTruthy();
    await fireEvent.click(screen.getByText('Stop'));
    expect(view.emitted().stop).toHaveLength(1);
    await view.rerender({ stopping: true });
    expect((screen.getByText('Stopping…') as HTMLButtonElement).disabled).toBe(true);
  });
});
