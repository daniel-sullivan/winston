import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test("can navigate between summary and settings via hamburger", async ({ page }) => {
    const shell = new Shell(page);

    await page.goto("/settings/streams");
    await shell.goToSummary();

    await shell.goToSettings();
    await expect(page).toHaveURL(/\/settings\/streams$/);
});