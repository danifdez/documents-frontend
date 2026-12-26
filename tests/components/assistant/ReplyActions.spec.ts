import { fireEvent, render, screen } from '@testing-library/vue';
import { defineComponent } from 'vue';
import { createPinia } from 'pinia';
import { it, expect, vi } from 'vitest';
import ReplyActions from '@/components/assistant/ReplyActions.vue';
import { provideCitationTargets, registerCitationTarget } from '@/composables/useCitationTargets';

it('keeps the selection intact until confirmed and reports a stale edit', async () => {
  const replace = vi.fn().mockReturnValue(false);
  const target = defineComponent({
    setup() {
      registerCitationTarget({ name: () => 'Report', insert: () => false,
        selection: () => ({ original: 'Before', replace }) });
    },
    template: '<div />',
  });
  const shell = defineComponent({
    components: { ReplyActions, EditTarget: target },
    setup() { provideCitationTargets(); },
    template: '<EditTarget /><ReplyActions conversation="assistant-2" reply="After" />',
  });
  render(shell, { global: { plugins: [createPinia()] } });
  await fireEvent.click(screen.getByText('Review edit · Report'));
  expect(screen.getByText('Before')).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
  await fireEvent.update(screen.getByLabelText('Proposed text'), 'Checked');
  await fireEvent.click(screen.getByText('Replace selection'));
  expect(replace).toHaveBeenCalledExactlyOnceWith('Checked');
  expect(screen.getByRole('alert').textContent).toContain('selection changed');
});
