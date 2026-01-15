import {
  type IWinstonClient,
  type Stream,
  type SubStream,
  type StreamConfig,
  type CreateStreamInput,
  type UpdateStreamInput,
  type CreateSubStreamInput,
  type UpdateSubStreamInput,
  type CallOptions
} from "@/shared/winston-client";

/**
 * Mock implementation of IWinstonClient for testing.
 * Provides in-memory storage and realistic behavior without network calls.
 */
export class MockWinstonClient implements IWinstonClient {
  private streams: Map<string, Stream> = new Map();
  private streamIdCounter = 1;
  private subStreamIdCounter = 1;

  constructor(initialData?: Stream[]) {
    if (initialData) {
      initialData.forEach(stream => {
        this.streams.set(stream.id, { ...stream });
      });
    }
  }

  private generateStreamId(): string {
    return `stream-${this.streamIdCounter++}`;
  }

  private generateSubStreamId(): string {
    return `substream-${this.subStreamIdCounter++}`;
  }

  // Simulate network delay
  private async delay(ms: number = 50): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getStreams(opts?: CallOptions): Promise<Stream[]> {
    await this.delay();
    return Array.from(this.streams.values()).map(stream => ({
      ...stream,
      subStreams: [...stream.subStreams]
    }));
  }

  async getStreamsConfig(opts?: CallOptions): Promise<StreamConfig[]> {
    await this.delay();
    const configs: StreamConfig[] = [];

    for (const stream of this.streams.values()) {
      for (const subStream of stream.subStreams) {
        configs.push({
          streamId: stream.id,
          streamName: stream.name,
          subStreamId: subStream.id,
          subStreamName: subStream.name,
          go2rtcStreamName: `${stream.name}_${subStream.name}`,
          resolutionW: subStream.resolutionW,
          resolutionH: subStream.resolutionH,
          codec: subStream.codec,
          status: "online" // Mock always returns online
        });
      }
    }

    return configs;
  }

  async createStream(input: CreateStreamInput, opts?: CallOptions): Promise<Stream> {
    await this.delay();

    const newStream: Stream = {
      id: this.generateStreamId(),
      name: input.name,
      subStreams: []
    };

    this.streams.set(newStream.id, newStream);
    return { ...newStream };
  }

  async deleteStream(streamId: string, opts?: CallOptions): Promise<void> {
    await this.delay();

    if (!this.streams.has(streamId)) {
      throw new Error(`Stream not found: ${streamId}`);
    }

    this.streams.delete(streamId);
  }

  async updateStream(input: UpdateStreamInput, opts?: CallOptions): Promise<Stream> {
    await this.delay();

    const stream = this.streams.get(input.streamId);
    if (!stream) {
      throw new Error(`Stream not found: ${input.streamId}`);
    }

    const updatedStream: Stream = {
      ...stream,
      name: input.name
    };

    this.streams.set(input.streamId, updatedStream);
    return { ...updatedStream };
  }

  async getSubStreamsByParentID(streamId: string, opts?: CallOptions): Promise<SubStream[]> {
    await this.delay();

    const stream = this.streams.get(streamId);
    if (!stream) {
      throw new Error(`Stream not found: ${streamId}`);
    }

    return [...stream.subStreams];
  }

  async createSubStream(input: CreateSubStreamInput, opts?: CallOptions): Promise<SubStream> {
    await this.delay();

    const stream = this.streams.get(input.streamId);
    if (!stream) {
      throw new Error(`Stream not found: ${input.streamId}`);
    }

    const newSubStream: SubStream = {
      id: this.generateSubStreamId(),
      parentStreamId: input.streamId,
      name: input.name,
      rtspUrl: input.rtspUrl,
      resolutionW: 1920,
      resolutionH: 1080,
      codec: "H264"
    };

    stream.subStreams.push(newSubStream);
    return { ...newSubStream };
  }

  async deleteSubStream(streamId: string, subStreamId: string, opts?: CallOptions): Promise<void> {
    await this.delay();

    const stream = this.streams.get(streamId);
    if (!stream) {
      throw new Error(`Stream not found: ${streamId}`);
    }

    const subStreamIndex = stream.subStreams.findIndex(sub => sub.id === subStreamId);
    if (subStreamIndex === -1) {
      throw new Error(`SubStream not found: ${subStreamId}`);
    }

    stream.subStreams.splice(subStreamIndex, 1);
  }

  async updateSubStream(input: UpdateSubStreamInput, opts?: CallOptions): Promise<SubStream> {
    await this.delay();

    // Find the stream containing this substream
    let parentStream: Stream | undefined;
    let subStream: SubStream | undefined;

    for (const stream of this.streams.values()) {
      const sub = stream.subStreams.find(s => s.id === input.subStreamId);
      if (sub) {
        parentStream = stream;
        subStream = sub;
        break;
      }
    }

    if (!parentStream || !subStream) {
      throw new Error(`SubStream not found: ${input.subStreamId}`);
    }

    const updatedSubStream: SubStream = {
      ...subStream,
      name: input.name,
      rtspUrl: input.rtspUrl
    };

    const index = parentStream.subStreams.findIndex(s => s.id === input.subStreamId);
    parentStream.subStreams[index] = updatedSubStream;

    return { ...updatedSubStream };
  }

  // Utility methods for testing

  /**
   * Clear all data - useful for test setup/teardown
   */
  clear(): void {
    this.streams.clear();
    this.streamIdCounter = 1;
    this.subStreamIdCounter = 1;
  }

  /**
   * Add pre-defined test data
   */
  addTestData(streams: Stream[]): void {
    streams.forEach(stream => {
      this.streams.set(stream.id, { ...stream });
    });
  }

  /**
   * Get current data state - useful for test assertions
   */
  getState(): Stream[] {
    return Array.from(this.streams.values());
  }
}
