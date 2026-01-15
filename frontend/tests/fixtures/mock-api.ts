import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

// Mock data types
export interface MockStream {
  id: string;
  name: string;
  subStreams: MockSubStream[];
}

export interface MockSubStream {
  id: string;
  parentStreamId: string;
  name: string;
  rtspUrl: string;
  resolutionW: number;
  resolutionH: number;
  codec: string;
}

// Test fixtures with API mocking
type TestFixtures = {
  mockApi: MockApiHelper;
};

class MockApiHelper {
  private streams: MockStream[] = [];
  private streamIdCounter = 1;
  private subStreamIdCounter = 1;

  constructor(private page: Page) {}

  // Generate UUID-like string for testing
  private generateId(): string {
    return `00000000-0000-0000-0000-${String(this.streamIdCounter++).padStart(12, '0')}`;
  }

  private generateSubId(): string {
    return `11111111-1111-1111-1111-${String(this.subStreamIdCounter++).padStart(12, '0')}`;
  }

  // Mock all gRPC-Web API calls
  async setup() {
    // Mock the streams overview endpoint
    await this.page.route('**/streaming.StreamingService/GetStreamsOverview', async (route) => {
      const streams = this.streams.map(stream => ({
        id: this.stringToBytes(stream.id),
        name: stream.name,
        subStreams: stream.subStreams.map(sub => ({
          id: this.stringToBytes(sub.id),
          parentStreamId: this.stringToBytes(sub.parentStreamId),
          name: sub.name,
          rtspUrl: sub.rtspUrl,
          resolutionW: sub.resolutionW,
          resolutionH: sub.resolutionH,
          codec: 1, // H264
        }))
      }));

      await route.fulfill({
        status: 200,
        contentType: 'application/grpc-web+proto',
        body: this.createGrpcResponse({ streams })
      });
    });

    // Mock create stream endpoint
    await this.page.route('**/streaming.StreamingService/CreateStream', async (route) => {
      const request = await route.request().postDataBuffer();
      const requestData = this.parseGrpcRequest(request);

      const newStream: MockStream = {
        id: this.generateId(),
        name: requestData.name || 'New Stream',
        subStreams: []
      };

      this.streams.push(newStream);

      await route.fulfill({
        status: 200,
        contentType: 'application/grpc-web+proto',
        body: this.createGrpcResponse({
          id: this.stringToBytes(newStream.id),
          name: newStream.name,
          subStreams: []
        })
      });
    });

    // Mock update stream endpoint
    await this.page.route('**/streaming.StreamingService/UpdateStream', async (route) => {
      const request = await route.request().postDataBuffer();
      const requestData = this.parseGrpcRequest(request);

      const streamIndex = this.streams.findIndex(s => s.id === requestData.streamId);
      if (streamIndex !== -1) {
        this.streams[streamIndex].name = requestData.name;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/grpc-web+proto',
        body: this.createGrpcResponse({})
      });
    });

    // Mock delete stream endpoint
    await this.page.route('**/streaming.StreamingService/DeleteStream', async (route) => {
      const request = await route.request().postDataBuffer();
      const requestData = this.parseGrpcRequest(request);

      this.streams = this.streams.filter(s => s.id !== requestData.streamId);

      await route.fulfill({
        status: 200,
        contentType: 'application/grpc-web+proto',
        body: this.createGrpcResponse({})
      });
    });

    // Mock batch substream operations endpoint
    await this.page.route('**/streaming.StreamingService/BatchSubStreamOperations', async (route) => {
      const request = await route.request().postDataBuffer();
      const requestData = this.parseGrpcRequest(request);

      const streamIndex = this.streams.findIndex(s => s.id === requestData.streamId);
      if (streamIndex !== -1) {
        // Handle create operations
        if (requestData.creates) {
          for (const create of requestData.creates) {
            const newSubStream: MockSubStream = {
              id: this.generateSubId(),
              parentStreamId: this.streams[streamIndex].id,
              name: create.name,
              rtspUrl: create.rtspUrl,
              resolutionW: 1920,
              resolutionH: 1080,
              codec: 'H264'
            };
            this.streams[streamIndex].subStreams.push(newSubStream);
          }
        }

        // Handle update operations
        if (requestData.updates) {
          for (const update of requestData.updates) {
            const subIndex = this.streams[streamIndex].subStreams.findIndex(s => s.id === update.subStreamId);
            if (subIndex !== -1) {
              this.streams[streamIndex].subStreams[subIndex].name = update.name;
              this.streams[streamIndex].subStreams[subIndex].rtspUrl = update.rtspUrl;
            }
          }
        }

        // Handle delete operations
        if (requestData.deletes) {
          for (const deleteId of requestData.deletes) {
            this.streams[streamIndex].subStreams = this.streams[streamIndex].subStreams.filter(s => s.id !== deleteId);
          }
        }
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/grpc-web+proto',
        body: this.createGrpcResponse({})
      });
    });
  }

  // Utility methods for handling gRPC-Web protocol
  private stringToBytes(str: string): Uint8Array {
    // Simple UUID string to bytes conversion for testing
    const hex = str.replace(/-/g, '');
    const bytes = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes;
  }

  private parseGrpcRequest(buffer: Buffer | null): any {
    // Simplified gRPC request parsing for testing
    if (!buffer) return {};

    try {
      // In a real implementation, this would properly decode protobuf
      // For testing, we'll use a simplified approach
      const str = buffer.toString();
      if (str.includes('name')) {
        const nameMatch = str.match(/"name":\s*"([^"]+)"/);
        return { name: nameMatch ? nameMatch[1] : 'Test Stream' };
      }
      return {};
    } catch {
      return {};
    }
  }

  private createGrpcResponse(data: any): Buffer {
    // Simplified gRPC response creation for testing
    // In a real implementation, this would properly encode protobuf
    return Buffer.from(JSON.stringify(data));
  }

  // Helper methods for test setup
  async addMockStream(name: string, subStreams: Partial<MockSubStream>[] = []): Promise<MockStream> {
    const stream: MockStream = {
      id: this.generateId(),
      name,
      subStreams: subStreams.map(sub => ({
        id: this.generateSubId(),
        parentStreamId: '',
        name: sub.name || 'Test SubStream',
        rtspUrl: sub.rtspUrl || 'rtsp://test.example.com/stream',
        resolutionW: sub.resolutionW || 1920,
        resolutionH: sub.resolutionH || 1080,
        codec: sub.codec || 'H264'
      }))
    };

    // Update parent IDs
    stream.subStreams.forEach(sub => sub.parentStreamId = stream.id);

    this.streams.push(stream);
    return stream;
  }

  getMockStreams(): MockStream[] {
    return [...this.streams];
  }

  clearMockData() {
    this.streams = [];
    this.streamIdCounter = 1;
    this.subStreamIdCounter = 1;
  }
}

// Export the test with fixtures
export const test = base.extend<TestFixtures>({
  mockApi: async ({ page }, use) => {
    const mockApi = new MockApiHelper(page);
    await mockApi.setup();
    await use(mockApi);
  },
});

export { expect };
