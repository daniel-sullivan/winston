import { test, expect, mockUtils } from "../fixtures/mock-winston-client";
import { Shell } from "../../playwright/pages/shell";

test.describe("Stream Management with Mocked Client", () => {
  test("should display mocked test streams", async ({ page, mockClient }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Should show the mocked test stream
    await expect(page.getByText("Test Stream 1")).toBeVisible();

    // Should show substream count
    await expect(page.getByText("2 substreams")).toBeVisible();
  });

  test("should create new stream using mock", async ({ page, mockClient }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    const initialStreams = mockClient.getState();
    expect(initialStreams).toHaveLength(1); // Default test data

    // Add a new stream
    await page.getByText("Add Stream").click();
    await page.waitForTimeout(500);

    const streamNameInput = page.locator('input:visible').first();
    const newStreamName = `New Stream ${Date.now()}`;
    await streamNameInput.fill(newStreamName);

    // Simulate save action (this would trigger the mocked createStream)
    // Note: Actual save mechanism depends on UI implementation
    await streamNameInput.press('Enter'); // or find and click save button

    // Verify the mock client received the new stream
    const updatedStreams = mockClient.getState();
    expect(updatedStreams).toHaveLength(2);

    const newStream = updatedStreams.find(s => s.name === newStreamName);
    expect(newStream).toBeDefined();
  });

  test("should handle stream with substreams", async ({ page, mockClient }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Should show the substream names from mock data
    await expect(page.getByText("Main Camera")).toBeVisible();
    await expect(page.getByText("Sub Camera")).toBeVisible();

    // Should show RTSP URLs from mock data
    await expect(page.getByText("rtsp://test.example.com/main")).toBeVisible();
    await expect(page.getByText("rtsp://test.example.com/sub")).toBeVisible();
  });
});

test.describe("Empty State with Mocked Client", () => {
  const emptyTest = mockUtils.createEmptyTest();

  emptyTest("should show empty state when no streams exist", async ({ page, mockClient }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Verify mock client has no data
    const streams = mockClient.getState();
    expect(streams).toHaveLength(0);

    // Should show empty state UI
    await expect(page.getByText("Add Stream")).toBeVisible();

    // Should not show any stream names
    await expect(page.getByText("Test Stream 1")).not.toBeVisible();
  });
});

test.describe("Custom Test Data", () => {
  const customStreams = [
    {
      id: "custom-1",
      name: "Custom Stream A",
      subStreams: [
        {
          id: "custom-sub-1",
          parentStreamId: "custom-1",
          name: "Camera A1",
          rtspUrl: "rtsp://custom.example.com/a1",
          resolutionW: 1920,
          resolutionH: 1080,
          codec: "H264"
        }
      ]
    },
    {
      id: "custom-2",
      name: "Custom Stream B",
      subStreams: []
    }
  ];

  const customTest = mockUtils.createTestWithData(customStreams);

  customTest("should display custom stream data", async ({ page, mockClient }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Should show custom stream names
    await expect(page.getByText("Custom Stream A")).toBeVisible();
    await expect(page.getByText("Custom Stream B")).toBeVisible();

    // Should show custom substream
    await expect(page.getByText("Camera A1")).toBeVisible();
    await expect(page.getByText("rtsp://custom.example.com/a1")).toBeVisible();

    // Verify mock client has the custom data
    const streams = mockClient.getState();
    expect(streams).toHaveLength(2);
    expect(streams.find(s => s.name === "Custom Stream A")).toBeDefined();
    expect(streams.find(s => s.name === "Custom Stream B")).toBeDefined();
  });
});

test.describe("Mock Client Operations", () => {
  test("should perform CRUD operations on mock client", async ({ page, mockClient }) => {
    // Test the mock client directly
    const initialStreams = await mockClient.getStreams();
    expect(initialStreams).toHaveLength(1);

    // Create a new stream
    const newStream = await mockClient.createStream({ name: "Direct Mock Stream" });
    expect(newStream.name).toBe("Direct Mock Stream");
    expect(newStream.id).toBeDefined();

    // Verify it was added
    const afterCreate = await mockClient.getStreams();
    expect(afterCreate).toHaveLength(2);


    // Delete the stream
    await mockClient.deleteStream(newStream.id);

    // Verify it was deleted
    const afterDelete = await mockClient.getStreams();
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete.find(s => s.id === newStream.id)).toBeUndefined();
  });

  test("should handle substream operations", async ({ page, mockClient }) => {
    const streams = await mockClient.getStreams();
    const testStream = streams[0];

    // Create a substream
    const newSubStream = await mockClient.createSubStream({
      streamId: testStream.id,
      name: "New SubStream",
      rtspUrl: "rtsp://new.example.com/stream"
    });

    expect(newSubStream.name).toBe("New SubStream");
    expect(newSubStream.parentStreamId).toBe(testStream.id);

    // Verify it was added
    const updatedStreams = await mockClient.getStreams();
    const updatedStream = updatedStreams.find(s => s.id === testStream.id);
    expect(updatedStream?.subStreams).toHaveLength(3); // 2 original + 1 new

    // Update the substream
    const updatedSubStream = await mockClient.updateSubStream({
      subStreamId: newSubStream.id,
      name: "Updated SubStream",
      rtspUrl: "rtsp://updated.example.com/stream"
    });

    expect(updatedSubStream.name).toBe("Updated SubStream");

    // Delete the substream
    await mockClient.deleteSubStream(testStream.id, newSubStream.id);

    // Verify it was deleted
    const finalStreams = await mockClient.getStreams();
    const finalStream = finalStreams.find(s => s.id === testStream.id);
    expect(finalStream?.subStreams).toHaveLength(2); // Back to original count
  });
});

test.describe("Navigation with Mocked Data", () => {
  test("should maintain mock data across navigation", async ({ page, mockClient }) => {
    const shell = new Shell(page);

    // Start at streams page
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Should show mocked data
    await expect(page.getByText("Test Stream 1")).toBeVisible();

    // Navigate to summary
    await shell.goToSummary();
    await expect(page).toHaveURL(/\/summary$/);

    // Navigate back to streams
    await shell.goToSettings();
    await expect(page).toHaveURL(/\/settings\/streams$/);

    // Should still show mocked data
    await expect(page.getByText("Test Stream 1")).toBeVisible();

    // Mock client should still have the same data
    const streams = mockClient.getState();
    expect(streams).toHaveLength(1);
    expect(streams[0].name).toBe("Test Stream 1");
  });
});
