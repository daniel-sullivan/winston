import { test as base, expect } from "@playwright/test";
import { setWinstonClient, resetWinstonClient, type Stream } from "@/shared/streams-hooks";
import { MockWinstonClient } from "../mocks/MockWinstonClient";

// Test fixtures with mock client
type TestFixtures = {
  mockClient: MockWinstonClient;
};

/**
 * Extended Playwright test with MockWinstonClient support.
 *
 * Usage:
 * ```typescript
 * import { test, expect } from "../fixtures/mock-winston-client";
 *
 * test("should create stream", async ({ page, mockClient }) => {
 *   // mockClient is automatically set up and injected
 *   await page.goto("/settings/streams");
 *   // ... test interactions
 * });
 * ```
 */
export const test = base.extend<TestFixtures>({
  mockClient: async ({}, use) => {
    const mockClient = new MockWinstonClient();

    // Inject the mock client into the application
    setWinstonClient(mockClient);

    // Add some default test data
    const defaultTestData: Stream[] = [
      {
        id: "test-stream-1",
        name: "Test Stream 1",
        subStreams: [
          {
            id: "test-sub-1",
            parentStreamId: "test-stream-1",
            name: "Main Camera",
            rtspUrl: "rtsp://test.example.com/main",
            resolutionW: 1920,
            resolutionH: 1080,
            codec: "H264"
          },
          {
            id: "test-sub-2",
            parentStreamId: "test-stream-1",
            name: "Sub Camera",
            rtspUrl: "rtsp://test.example.com/sub",
            resolutionW: 640,
            resolutionH: 480,
            codec: "H264"
          }
        ]
      }
    ];

    mockClient.addTestData(defaultTestData);

    try {
      await use(mockClient);
    } finally {
      // Clean up - reset to the real client
      resetWinstonClient();
      mockClient.clear();
    }
  },
});

export { expect };

/**
 * Test utility functions for common mock scenarios
 */
export const mockUtils = {
  /**
   * Create a test with empty data (no streams)
   */
  createEmptyTest: () => {
    return test.extend<TestFixtures>({
      mockClient: async ({}, use) => {
        const mockClient = new MockWinstonClient();
        setWinstonClient(mockClient);

        try {
          await use(mockClient);
        } finally {
          resetWinstonClient();
          mockClient.clear();
        }
      },
    });
  },

  /**
   * Create a test with custom initial data
   */
  createTestWithData: (initialStreams: Stream[]) => {
    return test.extend<TestFixtures>({
      mockClient: async ({}, use) => {
        const mockClient = new MockWinstonClient();
        setWinstonClient(mockClient);
        mockClient.addTestData(initialStreams);

        try {
          await use(mockClient);
        } finally {
          resetWinstonClient();
          mockClient.clear();
        }
      },
    });
  },

  /**
   * Sample test data generators
   */
  sampleStreams: {
    single: (): Stream => ({
      id: "sample-1",
      name: "Sample Stream",
      subStreams: []
    }),

    withSubstreams: (): Stream => ({
      id: "sample-2",
      name: "Stream with Substreams",
      subStreams: [
        {
          id: "sample-sub-1",
          parentStreamId: "sample-2",
          name: "Main",
          rtspUrl: "rtsp://sample.com/main",
          resolutionW: 1920,
          resolutionH: 1080,
          codec: "H264"
        },
        {
          id: "sample-sub-2",
          parentStreamId: "sample-2",
          name: "Sub",
          rtspUrl: "rtsp://sample.com/sub",
          resolutionW: 640,
          resolutionH: 480,
          codec: "H264"
        }
      ]
    }),

    multiple: (): Stream[] => [
      {
        id: "multi-1",
        name: "First Stream",
        subStreams: []
      },
      {
        id: "multi-2",
        name: "Second Stream",
        subStreams: [
          {
            id: "multi-sub-1",
            parentStreamId: "multi-2",
            name: "Camera 1",
            rtspUrl: "rtsp://multi.com/cam1",
            resolutionW: 1920,
            resolutionH: 1080,
            codec: "H264"
          }
        ]
      }
    ]
  }
};
