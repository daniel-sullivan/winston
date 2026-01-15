import type { StreamConfig } from "./winston-client";

/**
 * Groups stream configs by stream ID and selects the best substream for each.
 */
export function selectBestSubstreamsForViewport(
  configs: StreamConfig[],
  targetWidth: number
): StreamConfig[] {
  // Group configs by streamId
  const byStream = new Map<string, StreamConfig[]>();
  for (const config of configs) {
    const existing = byStream.get(config.streamId) || [];
    existing.push(config);
    byStream.set(config.streamId, existing);
  }

  // For each stream, select the best substream
  const selected: StreamConfig[] = [];
  for (const substreams of byStream.values()) {
    const best = selectBestSubstream(substreams, targetWidth);
    if (best) {
      selected.push(best);
    }
  }

  return selected;
}

/**
 * Selects the substream with resolution closest to (but not smaller than) target width.
 * Falls back to highest resolution if no substream meets target.
 */
function selectBestSubstream(
  substreams: StreamConfig[],
  targetWidth: number
): StreamConfig | null {
  if (substreams.length === 0) return null;
  if (substreams.length === 1) return substreams[0];

  // Sort by resolution (descending)
  const sorted = [...substreams].sort((a, b) => {
    const pixelsA = a.resolutionW * a.resolutionH;
    const pixelsB = b.resolutionW * b.resolutionH;
    return pixelsB - pixelsA;
  });

  // Find the smallest substream that's >= targetWidth
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].resolutionW >= targetWidth) {
      return sorted[i];
    }
  }

  // If no substream is large enough, return the highest quality
  return sorted[0];
}

/**
 * Gets the highest quality substream for each stream.
 */
export function selectHighestQualitySubstreams(
  configs: StreamConfig[]
): StreamConfig[] {
  // Group configs by streamId
  const byStream = new Map<string, StreamConfig[]>();
  for (const config of configs) {
    const existing = byStream.get(config.streamId) || [];
    existing.push(config);
    byStream.set(config.streamId, existing);
  }

  // For each stream, select the highest quality substream
  const selected: StreamConfig[] = [];
  for (const substreams of byStream.values()) {
    const highest = selectHighestQuality(substreams);
    if (highest) {
      selected.push(highest);
    }
  }

  return selected;
}

/**
 * Selects the substream with the highest resolution.
 */
function selectHighestQuality(substreams: StreamConfig[]): StreamConfig | null {
  if (substreams.length === 0) return null;

  return substreams.reduce((best, current) => {
    const bestPixels = best.resolutionW * best.resolutionH;
    const currentPixels = current.resolutionW * current.resolutionH;
    return currentPixels > bestPixels ? current : best;
  });
}
