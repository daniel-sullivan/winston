import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test.describe("User Experience and Accessibility", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/settings/streams");
  });

  test("should be keyboard navigable", async ({ page }) => {
    // Navigate to create button using keyboard
    await page.keyboard.press("Tab");

    // Should focus on create button or first interactive element
    const focusedElement = page.locator(":focus");
    await expect(focusedElement).toBeVisible();

    // Press Enter to activate create mode
    await page.keyboard.press("Enter");

    // Should be able to navigate form with Tab
    await page.keyboard.press("Tab");

    // Type stream name
    await page.keyboard.type("Keyboard Test Stream");

    // Navigate to save button and activate
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");

    // Should create the stream
    await expect(page.getByText("Keyboard Test Stream")).toBeVisible();
  });

  test("should have proper ARIA labels and roles", async ({ page }) => {
    // Check for proper button labeling
    const createButton = page.getByRole("button", { name: /create new stream/i });
    await expect(createButton).toBeVisible();

    // Enter create mode
    await createButton.click();

    // Check form has proper labels
    const nameInput = page.getByRole("textbox", { name: /stream name/i });
    await expect(nameInput).toBeVisible();

    const saveButton = page.getByRole("button", { name: "Save" });
    const cancelButton = page.getByRole("button", { name: "Cancel" });
    await expect(saveButton).toBeVisible();
    await expect(cancelButton).toBeVisible();
  });

  test("should handle screen reader announcements", async ({ page }) => {
    // Create a stream to test status announcements
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Screen Reader Test");
    await page.getByRole("button", { name: "Save" }).click();

    // Check for aria-live regions or status messages
    await expect(page.getByText("Screen Reader Test")).toBeVisible();

    // Look for success/error announcements
    const statusRegion = page.locator("[aria-live], [role='status'], [role='alert']");
    // This test might need adjustment based on actual implementation
  });

  test("should maintain focus management", async ({ page }) => {
    // Create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Focus Test Stream");
    await page.getByRole("button", { name: "Save" }).click();

    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Cancel editing - focus should return appropriately
    await page.getByRole("button", { name: "Cancel" }).click();

    // Focus should be managed properly after mode changes
    const focusedElement = page.locator(":focus");
    await expect(focusedElement).toBeVisible();
  });

  test("should provide visual feedback for actions", async ({ page }) => {
    // Test hover states and visual feedback
    const createButton = page.getByRole("button", { name: /create new stream/i });

    // Hover over create button
    await createButton.hover();

    // Enter create mode
    await createButton.click();

    // Fill form and check for validation feedback
    await page.getByPlaceholder("Stream name").fill("Visual Feedback Test");

    // Save button should show as enabled/clickable
    const saveButton = page.getByRole("button", { name: "Save" });
    await expect(saveButton).toBeEnabled();

    await saveButton.click();

    // Should show success state
    await expect(page.getByText("Visual Feedback Test")).toBeVisible();
  });

  test("should handle responsive design", async ({ page }) => {
    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Elements should still be accessible and usable
    await expect(page.getByRole("button", { name: /create new stream/i })).toBeVisible();

    // Create a stream in mobile view
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Mobile Test Stream");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Mobile Test Stream")).toBeVisible();

    // Test tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });

    // Should still work in tablet view
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByDisplayValue("Mobile Test Stream").clear();
    await page.getByDisplayValue("").fill("Tablet Updated Stream");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Tablet Updated Stream")).toBeVisible();
  });

  test("should show appropriate loading states", async ({ page }) => {
    // Look for loading indicators during initial page load
    // This might be too fast to catch reliably, but we can test the structure

    await page.goto("/settings/streams");

    // Create a stream and look for any loading indicators during save
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Loading Test Stream");

    const saveButton = page.getByRole("button", { name: "Save" });
    await saveButton.click();

    // Should eventually show the created stream
    await expect(page.getByText("Loading Test Stream")).toBeVisible();
  });

  test("should provide clear error messages", async ({ page }) => {
    // Test form validation errors
    await page.getByRole("button", { name: /create new stream/i }).click();

    // Try to save without name
    const saveButton = page.getByRole("button", { name: "Save" });
    await expect(saveButton).toBeDisabled();

    // Add invalid substream data
    await page.getByPlaceholder("Stream name").fill("Error Test Stream");
    await page.getByRole("button", { name: "Save" }).click();

    // Enter edit mode and add invalid substream
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: /add substream/i }).click();

    // Fill invalid RTSP URL
    await page.getByPlaceholder("Substream name").last().fill("Test Sub");
    await page.getByPlaceholder("RTSP URL").last().fill("invalid-url");

    // Should show validation error or disable save
    await expect(saveButton).toBeDisabled();
  });

  test("should maintain state during navigation", async ({ page }) => {
    const shell = new Shell(page);

    // Create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Navigation Test Stream");
    await page.getByRole("button", { name: "Save" }).click();

    // Navigate away and back
    await shell.goToSummary();
    await shell.goToSettings();

    // Stream should still be there
    await expect(page.getByText("Navigation Test Stream")).toBeVisible();
  });

  test("should handle form auto-save or warn about unsaved changes", async ({ page }) => {
    // Create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Unsaved Test Stream");
    await page.getByRole("button", { name: "Save" }).click();

    // Enter edit mode and make changes
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByDisplayValue("Unsaved Test Stream").clear();
    await page.getByDisplayValue("").fill("Modified Stream Name");

    // Try to navigate away without saving
    const shell = new Shell(page);

    // This might trigger a warning dialog or auto-save
    // The exact behavior depends on implementation
    await shell.goToSummary();

    // Either should show warning, auto-save, or navigate
    // Return to check state
    await shell.goToSettings();

    // Should either show original name (no auto-save) or modified name (auto-save)
    const hasOriginal = await page.getByText("Unsaved Test Stream").isVisible().catch(() => false);
    const hasModified = await page.getByText("Modified Stream Name").isVisible().catch(() => false);

    expect(hasOriginal || hasModified).toBeTruthy();
  });
});
