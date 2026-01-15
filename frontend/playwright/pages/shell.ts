import { expect, type Page } from "@playwright/test";

export class Shell {
    constructor(private readonly page: Page) {}

    async openMenu() {
        await this.page.getByLabel("open navigation menu").click();
        // Wait for drawer animation to complete
        await this.page.waitForTimeout(500);
    }

    async goToSummary() {
        await this.openMenu();
        // Click on the Summary text in the drawer - use role="link" to be more specific
        await this.page.getByRole("link", { name: "Summary" }).click();
        await expect(this.page).toHaveURL(/\/summary$/);
    }

    async goToSettings() {
        await this.openMenu();
        // Click on the Settings link in the drawer navigation (not the page content)
        await this.page.getByRole("link", { name: "Settings" }).click();
        await expect(this.page).toHaveURL(/\/settings(\/|$)/);
    }
}