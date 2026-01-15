import { test, expect } from "@playwright/test";

test.describe("SubStreams Management", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/settings/streams");

    // Create a test stream first
    const streamName = "SubStream Test Stream " + Date.now();
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(streamName)).toBeVisible();
  });

  test("should show substreams section in stream card", async ({ page }) => {
    // Enter edit mode for the stream
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Should show substreams section
    await expect(page.getByText("Substreams")).toBeVisible();
    await expect(page.getByRole("button", { name: /add substream/i })).toBeVisible();
  });

  test("should add a new substream", async ({ page }) => {
    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Add a substream
    await page.getByRole("button", { name: /add substream/i }).click();

    // Fill substream details
    const subStreamName = "Test SubStream " + Date.now();
    const rtspUrl = "rtsp://example.com/stream1";

    await page.getByPlaceholder("Substream name").last().fill(subStreamName);
    await page.getByPlaceholder("RTSP URL").last().fill(rtspUrl);

    // Save the stream (which includes the substream)
    await page.getByRole("button", { name: "Save" }).click();

    // Enter edit mode again to verify substream was saved
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Should show the created substream
    await expect(page.locator(`input[value="${subStreamName}"]`)).toBeVisible();
    await expect(page.locator(`input[value="${rtspUrl}"]`)).toBeVisible();
  });

  test("should validate substream RTSP URL format", async ({ page }) => {
    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Add a substream
    await page.getByRole("button", { name: /add substream/i }).click();

    // Fill with invalid RTSP URL
    await page.getByPlaceholder("Substream name").last().fill("Test SubStream");
    await page.getByPlaceholder("RTSP URL").last().fill("http://invalid.url");

    // Save button should be disabled due to invalid RTSP URL
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();

    // Fix with valid RTSP URL
    await page.getByPlaceholder("RTSP URL").last().clear();
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://valid.url/stream");

    // Save button should now be enabled
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  test("should edit existing substream", async ({ page }) => {
    const originalName = "Original SubStream " + Date.now();
    const originalUrl = "rtsp://original.url/stream";
    const updatedName = "Updated SubStream " + Date.now();
    const updatedUrl = "rtsp://updated.url/stream";

    // Enter edit mode and create a substream
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(originalName);
    await page.getByPlaceholder("RTSP URL").last().fill(originalUrl);
    await page.getByRole("button", { name: "Save" }).click();

    // Edit the stream again
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Update the substream
    const nameInput = page.locator(`input[value="${originalName}"]`);
    await nameInput.clear();
    await nameInput.fill(updatedName);

    const urlInput = page.locator(`input[value="${originalUrl}"]`);
    await urlInput.clear();
    await urlInput.fill(updatedUrl);

    // Save changes
    await page.getByRole("button", { name: "Save" }).click();

    // Verify changes
    await page.getByRole("button", { name: "Edit" }).first().click();
    await expect(page.locator(`input[value="${updatedName}"]`)).toBeVisible();
    await expect(page.locator(`input[value="${updatedUrl}"]`)).toBeVisible();
  });

  test("should remove substream", async ({ page }) => {
    const subStreamName = "Remove Test SubStream " + Date.now();
    const rtspUrl = "rtsp://remove.test/stream";

    // Enter edit mode and create a substream
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(subStreamName);
    await page.getByPlaceholder("RTSP URL").last().fill(rtspUrl);
    await page.getByRole("button", { name: "Save" }).click();

    // Edit the stream again
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Remove the substream
    await page.getByRole("button", { name: "Remove" }).last().click();

    // Save changes
    await page.getByRole("button", { name: "Save" }).click();

    // Verify substream is gone
    await page.getByRole("button", { name: "Edit" }).first().click();
    await expect(page.locator(`input[value="${subStreamName}"]`)).not.toBeVisible();
  });

  test("should handle multiple substreams", async ({ page }) => {
    const subStream1 = { name: "SubStream 1 " + Date.now(), url: "rtsp://stream1.test/feed" };
    const subStream2 = { name: "SubStream 2 " + Date.now(), url: "rtsp://stream2.test/feed" };

    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Add first substream
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(subStream1.name);
    await page.getByPlaceholder("RTSP URL").last().fill(subStream1.url);

    // Add second substream
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(subStream2.name);
    await page.getByPlaceholder("RTSP URL").last().fill(subStream2.url);

    // Save all changes
    await page.getByRole("button", { name: "Save" }).click();

    // Verify both substreams exist
    await page.getByRole("button", { name: "Edit" }).first().click();
    await expect(page.locator(`input[value="${subStream1.name}"]`)).toBeVisible();
    await expect(page.locator(`input[value="${subStream1.url}"]`)).toBeVisible();
    await expect(page.locator(`input[value="${subStream2.name}"]`)).toBeVisible();
    await expect(page.locator(`input[value="${subStream2.url}"]`)).toBeVisible();
  });

  test("should validate required substream fields", async ({ page }) => {
    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Add a substream but leave fields empty
    await page.getByRole("button", { name: /add substream/i }).click();

    // Save button should be disabled with empty fields
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();

    // Fill only name
    await page.getByPlaceholder("Substream name").last().fill("Test Name");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();

    // Fill only RTSP URL (clear name)
    await page.getByPlaceholder("Substream name").last().clear();
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://test.url/stream");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();

    // Fill both fields
    await page.getByPlaceholder("Substream name").last().fill("Test Name");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  test("should show substream count in stream card", async ({ page }) => {
    const subStreamName = "Count Test SubStream " + Date.now();

    // Initially should show 0 substreams
    await expect(page.getByText("0 substreams")).toBeVisible();

    // Enter edit mode and add a substream
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(subStreamName);
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://count.test/stream");
    await page.getByRole("button", { name: "Save" }).click();

    // Should now show 1 substream
    await expect(page.getByText("1 substream")).toBeVisible();
  });

  test("should prevent saving with duplicate substream names within same stream", async ({ page }) => {
    const duplicateName = "Duplicate Name " + Date.now();

    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Add first substream
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(duplicateName);
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://first.test/stream");

    // Add second substream with same name
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(duplicateName);
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://second.test/stream");

    // Save should be disabled due to duplicate names
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});
