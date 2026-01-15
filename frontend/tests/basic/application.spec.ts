import { test, expect } from "@playwright/test";

test.describe("Basic Application Tests", () => {
  test("should load the application", async ({ page }) => {
    await page.goto("/");

    // Should be able to navigate to the app
    await expect(page).toHaveURL(/\//);

    // Should show some basic UI elements
    await expect(page.locator("body")).toBeVisible();
  });

  test("should navigate to settings page", async ({ page }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Should be on the streams settings page
    await expect(page).toHaveURL(/\/settings\/streams$/);

    // Should show the main streams heading (H4 specifically)
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();

    // Should also show the Settings heading
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  });

  test("should show stream management interface", async ({ page }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Should show Add Stream option (this appears to always be available)
    await expect(page.getByText("Add Stream")).toBeVisible();

    // Should show the main streams heading (H4 specifically)
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();

    // Should show substreams section heading
    await expect(page.locator("h6").filter({ hasText: "SubStreams" })).toBeVisible();
  });

  test("should have basic page structure", async ({ page }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Check for basic page elements
    await expect(page.getByText("Settings")).toBeVisible();
    await expect(page.getByText("Add Stream")).toBeVisible();

    // Should have content container (likely a div or section)
    await expect(page.locator("div, section").first()).toBeVisible();
  });

  test("should handle different viewport sizes", async ({ page }) => {
    // Test desktop layout
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();

    // Test tablet layout
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();

    // Test mobile layout
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();
  });
});
