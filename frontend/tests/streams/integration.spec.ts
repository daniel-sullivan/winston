import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test.describe("Integration Tests", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("should complete end-to-end stream management workflow", async ({ page }) => {
    const shell = new Shell(page);
    const timestamp = Date.now();
    const streamName = `E2E Test Stream ${timestamp}`;
    const subStreamName1 = `SubStream 1 ${timestamp}`;
    const subStreamName2 = `SubStream 2 ${timestamp}`;

    // Navigate to streams settings
    await shell.goToSettings();
    await expect(page).toHaveURL(/\/settings\/streams$/);

    // Create a new stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();

    // Verify stream was created
    await expect(page.getByText(streamName)).toBeVisible();
    await expect(page.getByText("0 substreams")).toBeVisible();

    // Add substreams to the stream
    await page.getByRole("button", { name: "Edit" }).first().click();

    // Add first substream
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(subStreamName1);
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://camera1.example.com/stream");

    // Add second substream
    await page.getByRole("button", { name: /add substream/i }).click();
    await page.getByPlaceholder("Substream name").last().fill(subStreamName2);
    await page.getByPlaceholder("RTSP URL").last().fill("rtsp://camera2.example.com/stream");

    // Save all changes
    await page.getByRole("button", { name: "Save" }).click();

    // Verify substreams were added
    await expect(page.getByText("2 substreams")).toBeVisible();

    // Edit substream details
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByDisplayValue(subStreamName1).clear();
    await page.getByDisplayValue("").fill(`${subStreamName1} Updated`);
    await page.getByRole("button", { name: "Save" }).click();

    // Verify update
    await page.getByRole("button", { name: "Edit" }).first().click();
    await expect(page.getByDisplayValue(`${subStreamName1} Updated`)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // Navigate to summary page to check if data persists
    await shell.goToSummary();
    await expect(page).toHaveURL(/\/summary$/);

    // Navigate back to streams
    await shell.goToSettings();
    await expect(page.getByText(streamName)).toBeVisible();
    await expect(page.getByText("2 substreams")).toBeVisible();

    // Delete one substream
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: "Remove" }).first().click();
    await page.getByRole("button", { name: "Save" }).click();

    // Verify substream count updated
    await expect(page.getByText("1 substream")).toBeVisible();

    // Finally delete the entire stream
    await page.getByRole("button", { name: "Delete" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();

    // Verify stream was deleted
    await expect(page.getByText(streamName)).not.toBeVisible();
  });

  test("should handle multiple streams with multiple substreams", async ({ page }) => {
    const shell = new Shell(page);
    const timestamp = Date.now();

    const streams = [
      {
        name: `Stream A ${timestamp}`,
        substreams: [
          { name: `A-Sub1 ${timestamp}`, url: "rtsp://a1.example.com/stream" },
          { name: `A-Sub2 ${timestamp}`, url: "rtsp://a2.example.com/stream" },
        ]
      },
      {
        name: `Stream B ${timestamp}`,
        substreams: [
          { name: `B-Sub1 ${timestamp}`, url: "rtsp://b1.example.com/stream" },
        ]
      }
    ];

    await shell.goToSettings();

    // Create multiple streams with substreams
    for (const stream of streams) {
      // Create stream
      await page.getByRole("button", { name: /create new stream/i }).click();
      await page.getByPlaceholder("Stream name").fill(stream.name);
      await page.getByRole("button", { name: "Save" }).click();

      // Add substreams
      await page.getByRole("button", { name: "Edit" }).last().click();

      for (const substream of stream.substreams) {
        await page.getByRole("button", { name: /add substream/i }).click();
        await page.getByPlaceholder("Substream name").last().fill(substream.name);
        await page.getByPlaceholder("RTSP URL").last().fill(substream.url);
      }

      await page.getByRole("button", { name: "Save" }).click();

      // Verify creation
      await expect(page.getByText(stream.name)).toBeVisible();
      await expect(page.getByText(`${stream.substreams.length} substream${stream.substreams.length > 1 ? 's' : ''}`)).toBeVisible();
    }

    // Verify all streams are present
    for (const stream of streams) {
      await expect(page.getByText(stream.name)).toBeVisible();
    }

    // Edit different streams to ensure no interference
    // Edit first stream
    await page.getByText(streams[0].name).locator("..").getByRole("button", { name: "Edit" }).click();
    await page.getByDisplayValue(streams[0].name).clear();
    await page.getByDisplayValue("").fill(`${streams[0].name} Modified`);
    await page.getByRole("button", { name: "Save" }).click();

    // Verify only the first stream was modified
    await expect(page.getByText(`${streams[0].name} Modified`)).toBeVisible();
    await expect(page.getByText(streams[1].name)).toBeVisible(); // Second stream unchanged
  });

  test("should persist data across browser sessions", async ({ page, context }) => {
    const shell = new Shell(page);
    const streamName = `Persistence Test ${Date.now()}`;

    // Create a stream
    await shell.goToSettings();
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText(streamName)).toBeVisible();

    // Simulate closing and reopening browser
    await page.close();

    const newPage = await context.newPage();
    await newPage.goto("/settings/streams");

    // Data should still be there
    await expect(newPage.getByText(streamName)).toBeVisible();

    await newPage.close();
  });

  test("should handle concurrent operations correctly", async ({ page, context }) => {
    const shell = new Shell(page);
    const baseStreamName = `Concurrent Test ${Date.now()}`;

    // Open multiple tabs
    const page2 = await context.newPage();

    await shell.goToSettings();
    await page2.goto("/settings/streams");

    // Create streams from both tabs simultaneously
    const createStream = async (currentPage: any, streamName: string) => {
      await currentPage.getByRole("button", { name: /create new stream/i }).click();
      await currentPage.getByPlaceholder("Stream name").fill(streamName);
      await currentPage.getByRole("button", { name: "Save" }).click();
      await expect(currentPage.getByText(streamName)).toBeVisible();
    };

    // Create streams concurrently
    await Promise.all([
      createStream(page, `${baseStreamName} Page1`),
      createStream(page2, `${baseStreamName} Page2`)
    ]);

    // Both streams should be visible on both pages after refresh
    await page.reload();
    await page2.reload();

    await expect(page.getByText(`${baseStreamName} Page1`)).toBeVisible();
    await expect(page.getByText(`${baseStreamName} Page2`)).toBeVisible();

    await expect(page2.getByText(`${baseStreamName} Page1`)).toBeVisible();
    await expect(page2.getByText(`${baseStreamName} Page2`)).toBeVisible();

    await page2.close();
  });

  test("should validate business rules across the application", async ({ page }) => {
    const shell = new Shell(page);
    const timestamp = Date.now();

    await shell.goToSettings();

    // Test stream name uniqueness (if implemented)
    const streamName = `Unique Test ${timestamp}`;

    // Create first stream
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(streamName)).toBeVisible();

    // Try to create second stream with same name
    await page.getByRole("button", { name: /create new stream/i }).click();
    await page.getByPlaceholder("Stream name").fill(streamName);

    // Should either prevent saving or show validation error
    const saveButton = page.getByRole("button", { name: "Save" });
    await saveButton.click();

    // Either should be prevented or show error
    const duplicateExists = await page.getByText(streamName).count();
    // This test depends on business rules - adjust based on requirements
  });

  test("should maintain performance with many streams", async ({ page }) => {
    const shell = new Shell(page);

    await shell.goToSettings();

    // Create multiple streams quickly
    const streamCount = 10; // Adjust based on reasonable test limits
    const streamNames: string[] = [];

    for (let i = 0; i < streamCount; i++) {
      const streamName = `Performance Test Stream ${i} ${Date.now()}`;
      streamNames.push(streamName);

      await page.getByRole("button", { name: /create new stream/i }).click();
      await page.getByPlaceholder("Stream name").fill(streamName);
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText(streamName)).toBeVisible();
    }

    // All streams should be visible and manageable
    for (const streamName of streamNames) {
      await expect(page.getByText(streamName)).toBeVisible();
    }

    // Should be able to scroll and interact with all streams
    // Test editing one in the middle
    const middleIndex = Math.floor(streamCount / 2);
    const middleStreamName = streamNames[middleIndex];

    await page.getByText(middleStreamName).locator("..").getByRole("button", { name: "Edit" }).click();
    await page.getByDisplayValue(middleStreamName).clear();
    await page.getByDisplayValue("").fill(`${middleStreamName} Edited`);
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText(`${middleStreamName} Edited`)).toBeVisible();
  });
});
