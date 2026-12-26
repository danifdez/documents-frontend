import { test, expect } from './fixtures/electron-app';
import { DashboardPage, Topbar } from './pages';

test.describe('Dashboard', () => {
  test('app launches and shows the dashboard', async ({ window }) => {
    const dashboard = new DashboardPage(window);

    await expect(window).toHaveURL(/#\/$/);
    await dashboard.expectVisible();
    await expect(dashboard.importResourceButton).toBeVisible();
    await new Topbar(window).expectVisible();
    await expect(window.getByRole('button', { name: /Search everything/ })).toHaveCount(0);
  });

  test('open notes from the top navigation', async ({ window }) => {
    const topbar = new Topbar(window);

    await topbar.openNotes();
    await expect(window.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
  });

  test('navigate directly between knowledge base and datasets', async ({ window }) => {
    const topbar = new Topbar(window);

    await topbar.openSection('Knowledge base');
    await expect(window).toHaveURL(/#\/knowledge-base/);
    await topbar.openSection('Datasets');
    await expect(window).toHaveURL(/#\/datasets/);
    await expect(window.getByRole('heading', { name: /Datasets/ })).toBeVisible();
  });
});
