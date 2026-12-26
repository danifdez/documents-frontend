import { expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class ThreadPage extends BasePage {
  get newMenu() { return this.page.getByRole('button', {name:'New',exact:true}).and(this.page.locator('[aria-haspopup="menu"]')); }
  get newDocumentButton() { return this.page.getByRole('menuitem', { name: 'Document', exact: true }); }
  get newCanvasButton() { return this.page.getByRole('menuitem', { name: 'Canvas', exact: true }); }
  get emptyState() { return this.page.getByText('No documents yet.', { exact: true }); }

  async expectVisible() {
    await expect(this.page).toHaveURL(/\/thread\/\d+/, { timeout: 15_000 });
  }

  async expectEmpty() {
    await this.newMenu.click();
    await expect(this.newDocumentButton).toBeVisible();
    await expect(this.newCanvasButton).toBeVisible();
    await this.page.keyboard.press('Escape');
    await expect(this.emptyState).toBeVisible();
  }

  async createDocument() {
    await this.newMenu.click();
    await this.newDocumentButton.click();
    await expect(this.page).toHaveURL(/\/document\//, { timeout: 15_000 });
  }

  async goToProject(projectName: string) {
    await this.clickBreadcrumb(projectName);
    await expect(this.page).toHaveURL(/\/project\/\d+/, { timeout: 10_000 });
  }
}
