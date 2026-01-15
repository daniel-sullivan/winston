import { test, expect } from "@playwright/test";
import { MockWinstonClient } from "../mocks/MockWinstonClient";
import { setWinstonClient, resetWinstonClient } from "@/shared/streams-hooks";

test.describe("Mock Client Unit Tests", () => {
  let mockClient: MockWinstonClient;

  test.beforeEach(() => {
    mockClient = new MockWinstonClient();
    setWinstonClient(mockClient);
  });

  test.afterEach(() => {
    resetWinstonClient();
    mockClient.clear();
  });

  test("should create and manage streams", async () => {
    // Initially empty
    let streams = await mockClient.getStreams();
    expect(streams).toHaveLength(0);

    // Create a stream
    const newStream = await mockClient.createStream({ name: "Test Stream" });
    expect(newStream.name).toBe("Test Stream");
    expect(newStream.id).toBeDefined();
    expect(newStream.subStreams).toHaveLength(0);

    // Verify it was added
    streams = await mockClient.getStreams();
    expect(streams).toHaveLength(1);
    expect(streams[0].name).toBe("Test Stream");

    // Update the stream name
    const updatedStream = await mockClient.updateStream({
      streamId: newStream.id,
      name: "Updated Test Stream"
    });
    expect(updatedStream.name).toBe("Updated Test Stream");
    expect(updatedStream.id).toBe(newStream.id);

    // Verify the update was applied
    streams = await mockClient.getStreams();
    expect(streams).toHaveLength(1);
    expect(streams[0].name).toBe("Updated Test Stream");

    // Delete the stream
    await mockClient.deleteStream(newStream.id);

    // Verify it was deleted
    streams = await mockClient.getStreams();
    expect(streams).toHaveLength(0);
  });

  test("should manage substreams", async () => {
    // Create a parent stream
    const parentStream = await mockClient.createStream({ name: "Parent Stream" });

    // Create a substream
    const subStream = await mockClient.createSubStream({
      streamId: parentStream.id,
      name: "Sub Camera",
      rtspUrl: "rtsp://test.example.com/sub"
    });

    expect(subStream.name).toBe("Sub Camera");
    expect(subStream.parentStreamId).toBe(parentStream.id);
    expect(subStream.rtspUrl).toBe("rtsp://test.example.com/sub");

    // Verify substream was added to parent
    const streams = await mockClient.getStreams();
    const updatedParent = streams.find(s => s.id === parentStream.id);
    expect(updatedParent?.subStreams).toHaveLength(1);
    expect(updatedParent?.subStreams[0].name).toBe("Sub Camera");

    // Update the substream
    const updatedSubStream = await mockClient.updateSubStream({
      subStreamId: subStream.id,
      name: "Updated Sub Camera",
      rtspUrl: "rtsp://updated.example.com/sub"
    });

    expect(updatedSubStream.name).toBe("Updated Sub Camera");
    expect(updatedSubStream.rtspUrl).toBe("rtsp://updated.example.com/sub");

    // Delete the substream
    await mockClient.deleteSubStream(parentStream.id, subStream.id);

    // Verify it was deleted
    const finalStreams = await mockClient.getStreams();
    const finalParent = finalStreams.find(s => s.id === parentStream.id);
    expect(finalParent?.subStreams).toHaveLength(0);
  });

  test("should handle errors appropriately", async () => {
    // Try to delete non-existent stream
    await expect(mockClient.deleteStream("non-existent")).rejects.toThrow("Stream not found");

    // Try to update non-existent stream
    await expect(mockClient.updateStream({
      streamId: "non-existent",
      name: "Updated Name"
    })).rejects.toThrow("Stream not found");

    // Try to create substream for non-existent parent
    await expect(mockClient.createSubStream({
      streamId: "non-existent",
      name: "Sub Camera",
      rtspUrl: "rtsp://test.com/sub"
    })).rejects.toThrow("Stream not found");

    // Try to update non-existent substream
    await expect(mockClient.updateSubStream({
      subStreamId: "non-existent",
      name: "Updated",
      rtspUrl: "rtsp://updated.com"
    })).rejects.toThrow("SubStream not found");
  });

  test("should simulate realistic async behavior", async () => {
    const start = Date.now();

    await mockClient.createStream({ name: "Async Test Stream" });

    const end = Date.now();
    const elapsed = end - start;

    // Should have some delay (at least 40ms due to our 50ms delay with some variance)
    expect(elapsed).toBeGreaterThan(40);
  });

  test("should manage test data properly", async () => {
    // Add test data
    const testStreams = [
      {
        id: "test-1",
        name: "Test Stream 1",
        subStreams: [
          {
            id: "sub-1",
            parentStreamId: "test-1",
            name: "Camera 1",
            rtspUrl: "rtsp://test1.com",
            resolutionW: 1920,
            resolutionH: 1080,
            codec: "H264"
          }
        ]
      },
      {
        id: "test-2",
        name: "Test Stream 2",
        subStreams: []
      }
    ];

    mockClient.addTestData(testStreams);

    // Verify data was added
    const streams = await mockClient.getStreams();
    expect(streams).toHaveLength(2);
    expect(streams.find(s => s.name === "Test Stream 1")).toBeDefined();
    expect(streams.find(s => s.name === "Test Stream 2")).toBeDefined();

    // Verify substream was included
    const stream1 = streams.find(s => s.name === "Test Stream 1");
    expect(stream1?.subStreams).toHaveLength(1);
    expect(stream1?.subStreams[0].name).toBe("Camera 1");

    // Clear data
    mockClient.clear();

    const clearedStreams = await mockClient.getStreams();
    expect(clearedStreams).toHaveLength(0);
  });
});
