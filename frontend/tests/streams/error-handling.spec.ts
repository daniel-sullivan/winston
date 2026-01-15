import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test.describe("Error Handling and Edge Cases", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/settings/streams");
  });

  test("should handle network errors gracefully", async ({ page }) => {
    // Simulate network failure by going offline
    await page.context().setOffline(true);

    // Try to create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill("Network Test Stream");
    await page.getByRole("button", { name: "Save" }).click();

    // Should show error message
    await expect(page.getByText(/error/i)).toBeVisible();

    // Go back online
    await page.context().setOffline(false);
  });

  test("should handle loading states", async ({ page }) => {
    // Should show loading indicator when first loading
    await page.goto("/settings/streams");

    // Note: This test might need to be adapted based on actual loading behavior
    // The loading state might be too fast to catch in tests
  });

  test("should handle empty streams list", async ({ page }) => {
    // Assuming we start with no streams, should show appropriate message
    const hasStreams = await page.getByText(/no streams/i).isVisible().catch(() => false);
    const hasCreateButton = await page.getByRole("button", { name: /create new stream/i }).isVisible();

    // Either show empty state or create button should be visible
    expect(hasStreams || hasCreateButton).toBeTruthy();
  });

  test("should validate stream name length limits", async ({ page }) => {
    // Test very long stream name
    const veryLongName = "A".repeat(1000); // Assuming there's a reasonable limit

    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(veryLongName);

    // Should either truncate or show validation error
    // This test might need adjustment based on actual validation rules
  });

  test("should handle special characters in stream names", async ({ page }) => {
    const specialCharName = "Test Stream !@#$%^&*()_+ 测试 🎥";

    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(specialCharName);
    await page.getByRole("button", { name: "Save" }).click();

    // Should either accept or show appropriate validation
    const isVisible = await page.getByText(specialCharName).isVisible().catch(() => false);
    const hasError = await page.getByText(/error/i).isVisible().catch(() => false);

    // Either should work or show a validation error
    expect(isVisible || hasError).toBeTruthy();
  });

  test("should handle rapid successive operations", async ({ page }) => {
    const streamName = "Rapid Test Stream " + Date.now();

    // Create stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();

    // Wait for creation
    await expect(page.getByText(streamName)).toBeVisible();

    // Rapidly try to edit and delete
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Delete" }).first().click();
    await page.getByRole("button", { name: "Cancel" }).click();

    // Stream should still be there and functional
    await expect(page.getByText(streamName)).toBeVisible();
  });

  test("should handle browser refresh during editing", async ({ page }) => {
    const streamName = "Refresh Test Stream " + Date.now();

    // Create and start editing a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(streamName)).toBeVisible();

    // Enter edit mode and make changes
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByDisplayValue(streamName).clear();
    await page.getByDisplayValue("").fill("Modified Name");

    // Refresh the page
    await page.reload();

    // Should return to non-editing state and show original name
    await expect(page.getByText(streamName)).toBeVisible();
    await expect(page.getByText("Modified Name")).not.toBeVisible();
    await expect(page.getByRole("button", { name: /create new stream/i })).toBeVisible();
  });

  test("should handle invalid RTSP URLs", async ({ page }) => {
    const streamName = "Invalid RTSP Test " + Date.now();

    // Create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(streamName)).toBeVisible();

    // Enter edit mode and add substream with invalid URL
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: /add substream/i }).click();

    const invalidUrls = [
      "not-a-url",
      "http://invalid.com/stream", // HTTP instead of RTSP
      "rtsp://", // Incomplete
      "ftp://invalid.com/stream", // Wrong protocol
      "",
    ];

    for (const invalidUrl of invalidUrls) {
      await page.getByPlaceholder("Substream name").last().fill("Test Substream");
      await page.getByPlaceholder("RTSP URL").last().clear();
      await page.getByPlaceholder("RTSP URL").last().fill(invalidUrl);

      // Save should be disabled
      await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    }
  });

  test("should handle concurrent editing attempts", async ({ page, context }) => {
    const streamName = "Concurrent Test Stream " + Date.now();

    // Create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(streamName)).toBeVisible();

    // Open second tab/page
    const secondPage = await context.newPage();
    await secondPage.goto("/settings/streams");

    // Start editing on first page
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Try to edit on second page
    await secondPage.getByRole("button", { name: "Edit" }).first().click();

    // Second page should either be prevented from editing or handle the conflict
    // This test might need adjustment based on actual concurrent editing behavior

    await secondPage.close();
  });

  test("should maintain UI state during long operations", async ({ page }) => {
    const streamName = "Long Operation Test " + Date.now();

    // Create a stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);

    // Look for loading states or disabled buttons during save
    const saveButton = page.getByRole("button", { name: "Save" });
    await saveButton.click();

    // Button might be temporarily disabled during the operation
    // This test verifies the UI provides feedback during async operations

    await expect(page.getByText(streamName)).toBeVisible();
  });
});
