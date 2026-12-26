import { it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/vue';
import ThreadTree from '@/components/threads/ThreadTree.vue';

it('bounds the initial DOM and handles a very deep thread chain without recursion', async () => {
  const threads = Array.from({ length: 5000 }, (_, i) => ({
    id: i + 1,
    name: 'Thread ' + (i + 1),
    parent: i ? { id: i } : null,
  }));
  const { container, rerender } = render(ThreadTree, {
    props: { threads },
    global: { stubs: { RouterLink: { template: '<a><slot/></a>' } } },
  });
  expect(container.querySelectorAll('a')).toHaveLength(100);
  await fireEvent.click(screen.getByText(/Show more/));
  expect(container.querySelectorAll('a')).toHaveLength(200);
  await fireEvent.click(screen.getByLabelText('Toggle Thread 1'));
  expect(container.querySelectorAll('a')).toHaveLength(1);
  await rerender({ threads: threads.slice(-1) });
  expect(screen.getByText('Thread 5000')).toBeTruthy();
});
