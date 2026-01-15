import { createClient } from "@connectrpc/connect";
import { createGrpcWebTransport } from "@connectrpc/connect-web";

import { StreamingService } from "@/shared/grpc_gen/frontend/streaming_service_connect.js";
import type {
  Stream as PbStream,
  SubStream as PbSubStream,
  StreamConfig as PbStreamConfig,
  Recording as PbRecording,
} from "@/shared/grpc_gen/shared/streams_pb.js";
import { Codec, SubStreamStatus } from "@/shared/grpc_gen/shared/streams_pb.js";

/**
 * Domain types (plain TS objects) — use these everywhere in the UI.
 */
export type Stream = {
  id: string; // UUID string
  name: string;
  subStreams: SubStream[];
};

export type SubStream = {
  id: string; // UUID string
  parentStreamId: string; // UUID string
  name: string;
  rtspUrl: string;
  resolutionW: number;
  resolutionH: number;
  codec: string;
};

export type StreamConfig = {
  streamId: string; // UUID string
  streamName: string;
  subStreamId: string; // UUID string
  subStreamName: string;
  go2rtcStreamName: string;
  resolutionW: number;
  resolutionH: number;
  codec: string;
  status: "online" | "offline" | "unknown";
};

export type Recording = {
  id: string; // UUID string
  subStreamId: string; // UUID string
  startTime: Date;
  endTime: Date;
  durationSeconds: number;
  filePath: string;
  fileSizeBytes: number;
  createdAt: Date;
};

export type CreateStreamInput = { name: string };
export type UpdateStreamInput = { streamId: string; name: string };
export type CreateSubStreamInput = { streamId: string; name: string; rtspUrl: string };
export type UpdateSubStreamInput = { subStreamId: string; name: string; rtspUrl: string };

export type CallOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
};

/**
 * Interface for Winston client operations.
 * Use this interface for dependency injection and mocking in tests.
 */
export interface IWinstonClient {
  // Stream operations
  getStreams(opts?: CallOptions): Promise<Stream[]>;
  getStreamsConfig(opts?: CallOptions): Promise<StreamConfig[]>;
  createStream(input: CreateStreamInput, opts?: CallOptions): Promise<Stream>;
  deleteStream(streamId: string, opts?: CallOptions): Promise<void>;
  updateStream(input: UpdateStreamInput, opts?: CallOptions): Promise<Stream>;

  // SubStream operations
  getSubStreamsByParentID(streamId: string, opts?: CallOptions): Promise<SubStream[]>;
  createSubStream(input: CreateSubStreamInput, opts?: CallOptions): Promise<SubStream>;
  deleteSubStream(streamId: string, subStreamId: string, opts?: CallOptions): Promise<void>;
  updateSubStream(input: UpdateSubStreamInput, opts?: CallOptions): Promise<SubStream>;

  // Recording operations
  getRecordingsByStreamID(streamId: string, opts?: CallOptions): Promise<Recording[]>;
  getRecordingsByTimeRange(streamId: string, startTime: Date, endTime: Date, opts?: CallOptions): Promise<Recording[]>;
}

/**
 * UUID (string) <-> bytes (Uint8Array) conversions.
 */
export class UUID {
  private static readonly re =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  static toBytes(uuid: string): Uint8Array<ArrayBuffer> {
    if (!UUID.re.test(uuid)) {
      throw new Error(`Invalid UUID string: "${uuid}"`);
    }

    const hex = uuid.replace(/-/g, "").toLowerCase();
    const out = new Uint8Array(new ArrayBuffer(16));

    for (let i = 0; i < 16; i++) {
      const byteHex = hex.slice(i * 2, i * 2 + 2);
      out[i] = Number.parseInt(byteHex, 16);
    }
    return out;
  }

  static fromBytes(bytes: Uint8Array): string {
    if (bytes.length !== 16) {
      throw new Error(`Invalid UUID bytes length: expected 16, got ${bytes.length}`);
    }

    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return (
      hex.slice(0, 8) +
      "-" +
      hex.slice(8, 12) +
      "-" +
      hex.slice(12, 16) +
      "-" +
      hex.slice(16, 20) +
      "-" +
      hex.slice(20)
    );
  }
}

function mapSubStream(pb: PbSubStream): SubStream {
  // Map codec enum to string, normalize HEVC to H265
  let codecStr = Codec[pb.codec] || "UNKNOWN";
  if (codecStr === "HEVC") {
    codecStr = "H265";
  }

  return {
    id: UUID.fromBytes(pb.id),
    parentStreamId: UUID.fromBytes(pb.parentStreamId),
    name: pb.name,
    rtspUrl: pb.rtspUrl,
    resolutionW: pb.resolutionW,
    resolutionH: pb.resolutionH,
    codec: codecStr,
  };
}

function mapStream(pb: PbStream): Stream {
  return {
    id: UUID.fromBytes(pb.id),
    name: pb.name,
    subStreams: pb.subStreams.map(mapSubStream),
  };
}

function mapStreamConfig(pb: PbStreamConfig): StreamConfig {
  let status: "online" | "offline" | "unknown";
  switch (pb.status) {
    case SubStreamStatus.STATUS_ONLINE:
      status = "online";
      break;
    case SubStreamStatus.STATUS_OFFLINE:
      status = "offline";
      break;
    default:
      status = "unknown";
  }

  // Map codec enum to string, normalize HEVC to H265
  let codecStr = Codec[pb.codec] || "UNKNOWN";
  if (codecStr === "HEVC") {
    codecStr = "H265";
  }

  return {
    streamId: UUID.fromBytes(pb.streamId),
    streamName: pb.streamName,
    subStreamId: UUID.fromBytes(pb.subStreamId),
    subStreamName: pb.subStreamName,
    go2rtcStreamName: pb.go2rtcStreamName,
    resolutionW: pb.resolutionW,
    resolutionH: pb.resolutionH,
    codec: codecStr,
    status,
  };
}

function mapRecording(pb: PbRecording): Recording {
  return {
    id: UUID.fromBytes(pb.id),
    subStreamId: UUID.fromBytes(pb.subStreamId),
    startTime: new Date(Number(pb.startTimeUnix) * 1000),
    endTime: new Date(Number(pb.endTimeUnix) * 1000),
    durationSeconds: pb.durationSeconds,
    filePath: pb.filePath,
    fileSizeBytes: Number(pb.fileSizeBytes),
    createdAt: new Date(Number(pb.createdAtUnix) * 1000),
  };
}

/**
 * Winston gRPC-Web client wrapper using @connectrpc.
 * Returns plain TS objects (no protobuf leaking into UI).
 */
export class WinstonClient implements IWinstonClient {
  private readonly client: ReturnType<typeof createClient<typeof StreamingService>>;

  constructor(opts?: { baseUrl?: string }) {
    // Handle test environment where import.meta.env might not be available
    let envBaseUrl: string | undefined;
    let isDev = false;

    try {
      envBaseUrl = import.meta.env?.VITE_GRPC_BASE_URL;
      isDev = import.meta.env?.DEV === true;
    } catch (e) {
      // In test environment, import.meta.env might not be available
      envBaseUrl = undefined;
      isDev = false;
    }

    // In production, use the environment variable or default backend URL
    const baseUrl = (opts?.baseUrl ??
      envBaseUrl ??
      (isDev ? "" : "http://localhost:8090"))
      .replace(/\/+$/, "");

    const transport = createGrpcWebTransport({
      baseUrl,
    });

    this.client = createClient(StreamingService, transport);
  }

  // -----------------------
  // Streams
  // -----------------------

  async getStreams(opts?: CallOptions): Promise<Stream[]> {
    const resp = await this.client.getStreams({}, {
      signal: opts?.signal,
      timeoutMs: opts?.timeoutMs,
    });
    return resp.streams.map(mapStream);
  }

  async getStreamsConfig(opts?: CallOptions): Promise<StreamConfig[]> {
    const resp = await this.client.getStreamsConfig({}, {
      signal: opts?.signal,
      timeoutMs: opts?.timeoutMs,
    });
    return resp.configs.map(mapStreamConfig);
  }

  async createStream(input: CreateStreamInput, opts?: CallOptions): Promise<Stream> {
    const resp = await this.client.createStream(
      { name: input.name },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    if (!resp.stream) throw new Error("createStream: response missing stream");
    return mapStream(resp.stream);
  }

  async deleteStream(streamId: string, opts?: CallOptions): Promise<void> {
    await this.client.deleteStream(
      { streamId: UUID.toBytes(streamId) },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
  }

  async updateStream(input: UpdateStreamInput, opts?: CallOptions): Promise<Stream> {
    const resp = await this.client.updateStream(
      { streamId: UUID.toBytes(input.streamId), name: input.name },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    if (!resp.stream) throw new Error("updateStream: response missing stream");
    return mapStream(resp.stream);
  }

  // -----------------------
  // SubStreams
  // -----------------------

  async getSubStreamsByParentID(streamId: string, opts?: CallOptions): Promise<SubStream[]> {
    const resp = await this.client.getSubStreamsByParentID(
      { streamId: UUID.toBytes(streamId) },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    return resp.subStreams.map(mapSubStream);
  }

  async createSubStream(input: CreateSubStreamInput, opts?: CallOptions): Promise<SubStream> {
    const resp = await this.client.createSubStream(
      {
        streamId: UUID.toBytes(input.streamId),
        name: input.name,
        rtspUrl: input.rtspUrl,
      },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    if (!resp.subStream) throw new Error("createSubStream: response missing subStream");
    return mapSubStream(resp.subStream);
  }

  async deleteSubStream(streamId: string, subStreamId: string, opts?: CallOptions): Promise<void> {
    await this.client.deleteSubStream(
      {
        streamId: UUID.toBytes(streamId),
        subStreamId: UUID.toBytes(subStreamId),
      },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
  }

  async updateSubStream(input: UpdateSubStreamInput, opts?: CallOptions): Promise<SubStream> {
    const resp = await this.client.updateSubStream(
      {
        subStreamId: UUID.toBytes(input.subStreamId),
        name: input.name,
        rtspUrl: input.rtspUrl,
      },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    if (!resp.subStream) throw new Error("updateSubStream: response missing subStream");
    return mapSubStream(resp.subStream);
  }

  // -----------------------
  // Recordings
  // -----------------------

  async getRecordingsByStreamID(streamId: string, opts?: CallOptions): Promise<Recording[]> {
    const resp = await this.client.getRecordingsByStreamID(
      { streamId: UUID.toBytes(streamId) },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    return resp.recordings.map(mapRecording);
  }

  async getRecordingsByTimeRange(
    streamId: string,
    startTime: Date,
    endTime: Date,
    opts?: CallOptions
  ): Promise<Recording[]> {
    const resp = await this.client.getRecordingsByTimeRange(
      {
        streamId: UUID.toBytes(streamId),
        startTimeUnix: BigInt(Math.floor(startTime.getTime() / 1000)),
        endTimeUnix: BigInt(Math.floor(endTime.getTime() / 1000)),
      },
      { signal: opts?.signal, timeoutMs: opts?.timeoutMs }
    );
    return resp.recordings.map(mapRecording);
  }
}