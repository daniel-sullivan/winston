import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test.describe("Summary Page", () => {
  let shell: Shell;

  test.beforeEach(async ({ page }) => {
    shell = new Shell(page);
  });

  test("should display summary page", async ({ page }) => {
    await shell.goToSummary();
    await expect(page).toHaveURL(/\/summary$/);

    // Should show summary page heading specifically
    await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
  });

  test("should navigate from summary to settings and back", async ({ page }) => {
    // Start at summary
    await shell.goToSummary();
    await expect(page).toHaveURL(/\/summary$/);

    // Go to settings
    await shell.goToSettings();
    await expect(page).toHaveURL(/\/settings\/streams$/);

    // Go back to summary
    await shell.goToSummary();
    await expect(page).toHaveURL(/\/summary$/);
  });

  test("should show summary page content", async ({ page }) => {
    await shell.goToSummary();

    // Should show the summary heading
    await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();

    // Should have some content (even if placeholder)
    await expect(page.locator("body")).toBeVisible();
  });

  test("should handle empty state gracefully", async ({ page }) => {
    // Go to summary
    await shell.goToSummary();

    // Should show summary heading regardless of content
    await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
  });

  test("should maintain navigation from summary", async ({ page }) => {
    // Test that hamburger menu works from summary
    await shell.goToSummary();

    // Should be able to open menu
    await shell.openMenu();

    // Should be able to navigate to settings
    await shell.goToSettings();
    await expect(page).toHaveURL(/\/settings\/streams$/);
  });

  test("should be accessible via direct URL", async ({ page }) => {
    // Navigate directly to summary page
    await page.goto("/summary");
    await expect(page).toHaveURL(/\/summary$/);

    // Should load correctly
    await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
  });

  test("should handle browser refresh on summary page", async ({ page }) => {
    // Navigate to summary
    await shell.goToSummary();

    // Refresh the page
    await page.reload();

    // Should still be on summary page
    await expect(page).toHaveURL(/\/summary$/);
    await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
  });
});
