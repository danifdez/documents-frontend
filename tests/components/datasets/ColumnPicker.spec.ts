import { render, fireEvent, screen } from '@testing-library/vue';
import { it, expect } from 'vitest';
import ColumnPicker from '@/components/datasets/ColumnPicker.vue';

it('protects the last visible column and restores keyboard focus', async () => {
  const { emitted } = render(ColumnPicker, {
    props: {
      fields: [
        { key: 'a', name: 'A' },
        { key: 'b', name: 'B' },
      ],
      modelValue: ['b'],
    },
  });
  const toggle = screen.getByRole('button', { name: /Columns/ });
  await fireEvent.click(toggle);
  const a = screen.getByLabelText('A') as HTMLInputElement;
  expect(a.disabled).toBe(true);
  await fireEvent.click(screen.getByLabelText('B'));
  expect(emitted()['update:modelValue']).toEqual([[[]]]);
  await fireEvent.keyDown(a, { key: 'Escape' });
  expect(document.activeElement).toBe(toggle);
  expect(screen.queryByLabelText('A')).toBeNull();
});
