import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  WinstonClient,
  type IWinstonClient,
  type SubStream,
  type CreateStreamInput,
  type UpdateStreamInput,
  type CreateSubStreamInput,
  type UpdateSubStreamInput,
} from "@/shared/winston-client";

// Re-export types from winston-client for convenience
export type { Stream, SubStream, StreamConfig, Recording } from "@/shared/winston-client";

// Draft types for UI editing
export interface SubStreamDraft {
  id?: string; // undefined for new substreams
  parentStreamId?: string;
  name: string;
  rtspUrl: string;
  resolutionW: number;
  resolutionH: number;
  codec: string;
  isNew?: boolean; // true for newly created drafts
}

// Utility functions for draft management
export function subStreamToDraft(subStream: SubStream): SubStreamDraft {
  return {
    id: subStream.id,
    parentStreamId: subStream.parentStreamId,
    name: subStream.name,
    rtspUrl: subStream.rtspUrl,
    resolutionW: subStream.resolutionW,
    resolutionH: subStream.resolutionH,
    codec: subStream.codec,
    isNew: false,
  };
}

export function createNewSubStreamDraft(): SubStreamDraft {
  return {
    name: "",
    rtspUrl: "",
    resolutionW: 1920,
    resolutionH: 1080,
    codec: "H264",
    isNew: true,
  };
}

// Global client instance (default behavior)
const defaultClient = new WinstonClient();

// Allow override for testing (optional)
let testClient: IWinstonClient | null = null;

/**
 * Get the active Winston client - either test client or default production client
 */
function getClient(): IWinstonClient {
  return testClient ?? defaultClient;
}

/**
 * Set a test client for mocking (used in tests)
 */
export function setWinstonClient(client: IWinstonClient) {
  testClient = client;
}

/**
 * Reset to the default production client
 */
export function resetWinstonClient() {
  testClient = null;
}

// Query keys
export const streamKeys = {
  all: ['streams'] as const,
  byId: (streamId: string) => ['substreams', streamId] as const,
  configs: ['stream-configs'] as const,
};

// Streams queries and mutations
export function useStreamsOverview() {
  return useQuery({
    queryKey: streamKeys.all,
    queryFn: () => getClient().getStreams(),
  });
}

export function useStreamsConfig() {
  return useQuery({
    queryKey: streamKeys.configs,
    queryFn: () => getClient().getStreamsConfig(),
    refetchInterval: 5000, // Refresh every 5 seconds to update status
  });
}

export function useCreateStream() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateStreamInput) => getClient().createStream(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

export function useDeleteStream() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (streamId: string) => getClient().deleteStream(streamId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

export function useUpdateStream() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateStreamInput) => getClient().updateStream(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

// SubStream mutations
export function useCreateSubStream() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSubStreamInput) => getClient().createSubStream(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

export function useDeleteSubStream() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ streamId, subStreamId }: { streamId: string; subStreamId: string }) =>
      getClient().deleteSubStream(streamId, subStreamId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

export function useUpdateSubStream() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateSubStreamInput) => getClient().updateSubStream(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

// Batch operations - no individual cache invalidation
export function useBatchSubStreamOperations() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (operations: {
      deletions?: { streamId: string; subStreamId: string }[];
      creations?: CreateSubStreamInput[];
      updates?: UpdateSubStreamInput[];
    }) => {
      const client = getClient();

      // Execute all operations in sequence
      if (operations.deletions) {
        for (const deletion of operations.deletions) {
          await client.deleteSubStream(deletion.streamId, deletion.subStreamId);
        }
      }

      if (operations.creations) {
        for (const creation of operations.creations) {
          await client.createSubStream(creation);
        }
      }

      if (operations.updates) {
        for (const update of operations.updates) {
          await client.updateSubStream(update);
        }
      }
    },
    onSuccess: () => {
      // Invalidate all stream data after batch operations
      queryClient.invalidateQueries({ queryKey: streamKeys.all });
      queryClient.invalidateQueries({ queryKey: streamKeys.configs });
    },
  });
}

// -----------------------
// Recording Hooks
// -----------------------

const recordingKeys = {
  all: ["recordings"] as const,
  byStream: (streamId: string) => ["recordings", "stream", streamId] as const,
  byTimeRange: (streamId: string, startTime: Date, endTime: Date) =>
    ["recordings", "timeRange", streamId, startTime.toISOString(), endTime.toISOString()] as const,
};

export function useRecordingsByStreamID(streamId: string) {
  return useQuery({
    queryKey: recordingKeys.byStream(streamId),
    queryFn: () => getClient().getRecordingsByStreamID(streamId),
    enabled: !!streamId,
  });
}

export function useRecordingsByTimeRange(streamId: string, startTime: Date, endTime: Date) {
  return useQuery({
    queryKey: recordingKeys.byTimeRange(streamId, startTime, endTime),
    queryFn: () => getClient().getRecordingsByTimeRange(streamId, startTime, endTime),
    enabled: !!streamId,
  });
}
