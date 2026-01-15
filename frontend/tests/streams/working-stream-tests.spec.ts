import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test.describe("Stream Management - Working Tests", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');
  });

  test("should display existing streams", async ({ page }) => {
    // Should show the main streams page
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();

    // Should show the existing "Driveway" stream
    await expect(page.getByRole("heading", { name: "Driveway" })).toBeVisible();

    // Should show substreams section
    await expect(page.locator("h6").filter({ hasText: "SubStreams" })).toBeVisible();
  });

  test("should have Add Stream functionality", async ({ page }) => {
    // Should show Add Stream option
    await expect(page.getByText("Add Stream")).toBeVisible();

    // Clicking Add Stream should show an input field
    await page.getByText("Add Stream").click();
    await page.waitForTimeout(500);

    // Should have at least one visible input after clicking
    await expect(page.locator('input:visible')).toBeVisible();
  });

  test("should allow entering stream name", async ({ page }) => {
    // Click Add Stream to show input
    await page.getByText("Add Stream").click();
    await page.waitForTimeout(500);

    // Get the visible input and enter a name
    const streamNameInput = page.locator('input:visible').first();
    await streamNameInput.fill("Test Stream " + Date.now());

    // Input should have the entered value
    await expect(streamNameInput).not.toHaveValue("");
  });

  test("should display stream structure", async ({ page }) => {
    // The page should show the stream hierarchy using specific selectors
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Driveway" })).toBeVisible();
    await expect(page.locator("h6").filter({ hasText: "SubStreams" })).toBeVisible();

    // Should have Sub and Main substreams - use exact match
    await expect(page.getByRole("heading", { name: "Sub", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Main", exact: true })).toBeVisible();
  });

  test("should navigate between summary and settings", async ({ page }) => {
    const shell = new Shell(page);

    // Start at settings/streams
    await expect(page).toHaveURL(/\/settings\/streams$/);

    // Navigate to summary
    await shell.goToSummary();
    await expect(page).toHaveURL(/\/summary$/);

    // Navigate back to settings
    await shell.goToSettings();
    await expect(page).toHaveURL(/\/settings(\/|$)/);

    // Should show streams content again
    await expect(page.getByText("Add Stream")).toBeVisible();
  });

  test("should handle responsive layout for stream management", async ({ page }) => {
    // Test mobile layout
    await page.setViewportSize({ width: 375, height: 667 });

    // Core elements should still be visible
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();
    await expect(page.getByText("Add Stream")).toBeVisible();

    // Test tablet layout
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();

    // Test desktop layout
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(page.locator("h4").filter({ hasText: "Streams" })).toBeVisible();
  });

  test("should show stream content structure", async ({ page }) => {
    // Verify the content hierarchy matches what we observed
    const streamsHeading = page.locator("h4").filter({ hasText: "Streams" });
    const drivewayHeading = page.getByRole("heading", { name: "Driveway" });
    const substreamsHeading = page.locator("h6").filter({ hasText: "SubStreams" });

    await expect(streamsHeading).toBeVisible();
    await expect(drivewayHeading).toBeVisible();
    await expect(substreamsHeading).toBeVisible();

    // Should have Add Stream functionality
    await expect(page.getByText("Add Stream")).toBeVisible();
  });

  test("should maintain state across navigation", async ({ page }) => {
    // Start Add Stream process
    await page.getByText("Add Stream").click();
    await page.waitForTimeout(500);

    const input = page.locator('input:visible').first();
    await input.fill("Persistent Stream");

    // Navigate away and back
    const shell = new Shell(page);
    await shell.goToSummary();
    await shell.goToSettings();

    // Should return to normal state (not still in add mode)
    await expect(page.getByText("Add Stream")).toBeVisible();
  });
});
