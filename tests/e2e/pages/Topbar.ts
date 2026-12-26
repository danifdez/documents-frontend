import { expect, type Page } from '@playwright/test';

export class Topbar {
  readonly header;

  constructor(page: Page) {
    this.header = page.locator('header.app-topbar');
  }

  get projectsLink() { return this.header.getByRole('link', { name: 'Home', exact: true }); }
  get calendarLink() { return this.header.getByRole('link', { name: 'Calendar', exact: true }); }
  get noteButton() { return this.header.getByRole('button', { name: 'Notes', exact: true }); }

  async expectVisible() {
    await expect(this.header).toBeVisible();
    await expect(this.projectsLink).toBeVisible();
    await expect(this.calendarLink).toBeVisible();
  }

  async openSection(label: string) {
    await this.header.getByRole('link', { name: new RegExp(label, 'i') }).click();
  }

  async openNotes() {
    await this.noteButton.click();
  }
}
