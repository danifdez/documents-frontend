import { it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/vue';
import TableImport from '@/components/resources/TableImport.vue';

it('can combine simple tables but keeps merged and incompatible grids out of the selection', async () => {
  const table = (header: string, span = 1) =>
    '<table><tr><th>' + header + '</th></tr><tr><td colspan="' + span + '">Park</td></tr></table>';
  const html = table('Place') + table('Place') + table('Other') + table('Place', 2);
  render(TableImport, {
    props: { html, resourceId: 8, name: 'Places' },
    global: { stubs: { TableToDatasetModal: true } },
  });
  await fireEvent.click(screen.getByText('Tables · 4'));
  const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
  await fireEvent.click(boxes[0]);
  expect(boxes[2].disabled).toBe(true);
  expect(boxes[3].disabled).toBe(true);
  await fireEvent.click(boxes[1]);
  expect(screen.getByText('Review 2 rows')).toBeTruthy();
});
