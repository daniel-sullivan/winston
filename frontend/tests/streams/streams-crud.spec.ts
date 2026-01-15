import { test, expect } from "../fixtures/mock-api";

test.describe("Streams CRUD Operations", () => {
  test.beforeEach(async ({ page, mockApi }) => {
    // Clear any existing mock data
    mockApi.clearMockData();

    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');
  });

  test("should display streams overview page", async ({ page }) => {
    await expect(page.getByText("Streams", { exact: true })).toBeVisible();
    await expect(page.getByText("Manage your streaming sources")).toBeVisible();
  });

  test("should show create new stream button", async ({ page }) => {
    await expect(page.getByRole("button", { name: /create new stream/i })).toBeVisible();
  });

  test("should enter and exit create mode", async ({ page }) => {
    // Enter create mode
    await page.getByRole("button", { name: /create new stream/i }).click();

    // Should show create form
    await expect(page.getByPlaceholder("Stream name")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();

    // Exit create mode
    await page.getByRole("button", { name: "Cancel" }).click();

    // Should return to overview
    await expect(page.getByRole("button", { name: /create new stream/i })).toBeVisible();
  });

  test("should create a new stream with valid name", async ({ page }) => {
    const streamName = "Test Stream " + Date.now();

    // Enter create mode
    await page.getByRole("button", { name: /create new stream/i }).click();

    // Fill in stream name
    await page.getByPlaceholder("Stream name").fill(streamName);

    // Save button should be enabled when name is provided
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();

    // Save the stream
    await page.getByRole("button", { name: "Save" }).click();

    // Should show the created stream
    await expect(page.getByText(streamName)).toBeVisible();
  });

  test("should not allow saving stream with empty name", async ({ page }) => {
    // Enter create mode
    await page.getByRole("button", { name: /create new stream/i }).click();

    // Save button should be disabled when no name
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();

    // Fill and then clear the name
    await page.getByPlaceholder("Stream name").fill("Test");
    await page.getByPlaceholder("Stream name").clear();

    // Save button should still be disabled
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  test("should edit existing stream name", async ({ page }) => {
    const originalName = "Original Stream " + Date.now();
    const updatedName = "Updated Stream " + Date.now();

    // Create a stream first
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(originalName);
    await page.getByRole("button", { name: "Save" }).click();

    // Wait for stream to be created
    await expect(page.getByText(originalName)).toBeVisible();

    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Update the name
    const nameInput = page.locator('input').filter({ hasText: originalName });
    await nameInput.clear();
    await nameInput.fill(updatedName);

    // Save the changes
    await page.getByRole("button", { name: "Save" }).click();

    // Should show updated name
    await expect(page.getByText(updatedName)).toBeVisible();
    await expect(page.getByText(originalName)).not.toBeVisible();
  });

  test("should cancel stream editing", async ({ page }) => {
    const streamName = "Cancel Test Stream " + Date.now();

    // Create a stream first
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();

    // Wait for stream to be created
    await expect(page.getByText(streamName)).toBeVisible();

    // Enter edit mode
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Change the name
    const nameInput = page.locator('input[value*="' + streamName + '"]');
    await nameInput.clear();
    await nameInput.fill("Modified Name");

    // Cancel the changes
    await page.getByRole("button", { name: "Cancel" }).click();

    // Should show original name
    await expect(page.getByText(streamName)).toBeVisible();
    await expect(page.getByText("Modified Name")).not.toBeVisible();
  });

  test("should delete stream with confirmation", async ({ page }) => {
    const streamName = "Delete Test Stream " + Date.now();

    // Create a stream first
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();

    // Wait for stream to be created
    await expect(page.getByText(streamName)).toBeVisible();

    // Click delete button
    await page.getByRole("button", { name: "Delete" }).first().click();

    // Should show confirmation dialog
    await expect(page.getByText(/are you sure you want to delete/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();

    // Confirm deletion
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();

    // Stream should be removed
    await expect(page.getByText(streamName)).not.toBeVisible();
  });

  test("should cancel stream deletion", async ({ page }) => {
    const streamName = "Cancel Delete Stream " + Date.now();

    // Create a stream first
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();

    // Wait for stream to be created
    await expect(page.getByText(streamName)).toBeVisible();

    // Click delete button
    await page.getByRole("button", { name: "Delete" }).first().click();

    // Cancel deletion
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

    // Stream should still be there
    await expect(page.getByText(streamName)).toBeVisible();
  });

  test("should prevent editing multiple streams simultaneously", async ({ page }) => {
    const stream1Name = "Stream 1 " + Date.now();
    const stream2Name = "Stream 2 " + Date.now();

    // Create two streams
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(stream1Name);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(stream1Name)).toBeVisible();

    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(stream2Name);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(stream2Name)).toBeVisible();

    // Edit first stream
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Try to edit second stream - button should be disabled or not work
    const secondEditButton = page.getByRole("button", { name: "Edit" }).last();
    await expect(secondEditButton).toBeDisabled();
  });
});
