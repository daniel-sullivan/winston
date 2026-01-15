import { useEffect, useRef, useState, useMemo } from "react";
import { Box, Slider, Typography, Stack, Chip, IconButton } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import { WebRTCPlayer } from "./WebRTCPlayer";
import type { StreamConfig, Recording } from "@/shared/winston-client";

export interface HybridVideoPlayerProps {
  config: StreamConfig;
  recordings: Recording[];
  go2rtcUrl?: string;
}

type PlayerMode = "live" | "recorded";

/**
 * Hybrid video player that can switch between live WebRTC and recorded playback.
 * Automatically switches to live mode when scrubbing within 5 seconds of current time.
 */
export function HybridVideoPlayer({ config, recordings, go2rtcUrl }: HybridVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<PlayerMode>("live");
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const loadingVideoRef = useRef(false);

  // Get backend base URL for serving recordings
  const backendUrl = import.meta.env.VITE_GRPC_BASE_URL || "http://localhost:8090";

  // Convert database filePath to HTTP URL
  const getVideoUrl = (recording: Recording): string => {
    // Strip any leading directory prefix to get relative path
    // Database stores paths like "./recordings/stream_id/..." or "recordings/stream_id/..."
    // We need just "stream_id/..."
    let relativePath = recording.filePath;

    // Remove leading ./ if present
    if (relativePath.startsWith("./")) {
      relativePath = relativePath.substring(2);
    }

    // Remove "recordings/" prefix if present
    if (relativePath.startsWith("recordings/")) {
      relativePath = relativePath.substring("recordings/".length);
    }

    return `${backendUrl}/recordings/${relativePath}`;
  };

  // Sort recordings by start time (oldest first)
  const sortedRecordings = useMemo(() => {
    return [...recordings].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }, [recordings]);

  // Calculate timeline bounds (earliest recording to now)
  const timelineBounds = useMemo(() => {
    if (sortedRecordings.length === 0) {
      const now = Date.now();
      return { min: now - 3600000, max: now }; // Default: last hour
    }
    return {
      min: sortedRecordings[0].startTime.getTime(),
      max: Date.now(),
    };
  }, [sortedRecordings]);

  // Find recording for a given timestamp
  const findRecordingAtTime = (timestamp: number): Recording | null => {
    return sortedRecordings.find(
      (rec) => timestamp >= rec.startTime.getTime() && timestamp <= rec.endTime.getTime()
    ) || null;
  };

  // Check if timestamp is within 5 seconds of "live"
  const isNearLive = (timestamp: number): boolean => {
    return Date.now() - timestamp < 5000;
  };

  // Handle timeline scrubbing (visual only - fires continuously during drag)
  const handleTimelineChange = (_event: Event, value: number | number[]) => {
    const timestamp = typeof value === "number" ? value : value[0];
    setCurrentTime(timestamp);
  };

  // Handle timeline scrubbing commit (fires when user releases slider)
  const handleTimelineChangeCommitted = (_event: Event | React.SyntheticEvent, value: number | number[]) => {
    const timestamp = typeof value === "number" ? value : value[0];

    // Switch to live if scrubbing near current time
    if (isNearLive(timestamp)) {
      setMode("live");
      setPlaying(true);
      return;
    }

    // Find recording for this timestamp
    const recording = findRecordingAtTime(timestamp);
    if (recording && videoRef.current) {
      setMode("recorded");

      // Calculate offset within this recording
      const offsetMs = timestamp - recording.startTime.getTime();
      const offsetSec = offsetMs / 1000;

      const videoUrl = getVideoUrl(recording);
      console.log("Loading recording:", videoUrl, "seeking to", offsetSec);

      // Load the recording and seek to position
      if (videoRef.current.src !== videoUrl) {
        loadingVideoRef.current = true;
        videoRef.current.src = videoUrl;
        // Wait for canplay event to seek and play
        videoRef.current.addEventListener("canplay", () => {
          if (videoRef.current && loadingVideoRef.current) {
            videoRef.current.currentTime = offsetSec;
            if (playing) {
              videoRef.current.play().catch((err) => {
                console.error("Error playing video:", err);
              });
            }
            loadingVideoRef.current = false;
          }
        }, { once: true });
      } else {
        // Same video, just seek
        videoRef.current.currentTime = offsetSec;
      }
    } else {
      // No recording available at this time
      setMode("recorded");
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.src = "";
      }
      setPlaying(false);
    }
  };

  // Sync currentTime with video playback and manage playback state
  useEffect(() => {
    const video = videoRef.current;
    if (!video || mode !== "recorded") return;

    const handleTimeUpdate = () => {
      // Find which recording is currently playing by checking URL path
      const currentRecording = sortedRecordings.find((rec) => {
        const recUrl = getVideoUrl(rec);
        return video.src === recUrl;
      });

      if (currentRecording) {
        const absoluteTime = currentRecording.startTime.getTime() + video.currentTime * 1000;
        setCurrentTime(absoluteTime);

        // Auto-switch to live if playback catches up
        if (isNearLive(absoluteTime)) {
          setMode("live");
          setPlaying(true);
        }
      }
    };

    const handleLoadedMetadata = () => {
      setDuration(video.duration * 1000);
    };

    const handlePlay = () => {
      setPlaying(true);
    };

    const handlePause = () => {
      setPlaying(false);
    };

    const handleError = (e: ErrorEvent) => {
      console.error("Video error:", e, video.error);
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("error", handleError);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("error", handleError);
    };
  }, [mode, sortedRecordings]);

  // Update currentTime in live mode
  useEffect(() => {
    if (mode !== "live") return;

    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 100);

    return () => clearInterval(interval);
  }, [mode]);

  // Toggle play/pause
  const togglePlayPause = () => {
    if (mode === "recorded" && videoRef.current && videoRef.current.src) {
      if (playing) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch((err) => {
          console.error("Error playing video:", err);
        });
      }
    }
    // Don't manually set playing state - let video events handle it
  };

  // Format timestamp for display
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  return (
    <Stack spacing={2}>
      {/* Video Display */}
      <Box
        sx={{
          position: "relative",
          width: "100%",
          backgroundColor: "black",
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        <Box sx={{ position: "relative", paddingTop: "56.25%" }}>
          <Box sx={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
            {mode === "live" ? (
              <WebRTCPlayer streamName={config.go2rtcStreamName} go2rtcUrl={go2rtcUrl} />
            ) : (
              <video
                ref={videoRef}
                playsInline
                controls={false}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                }}
              />
            )}
          </Box>

          {/* Mode Indicator */}
          <Box sx={{ position: "absolute", top: 8, right: 8 }}>
            <Chip
              icon={<FiberManualRecordIcon sx={{ fontSize: 12 }} />}
              label={mode === "live" ? "LIVE" : "RECORDED"}
              color={mode === "live" ? "error" : "default"}
              size="small"
              sx={{
                backgroundColor: "rgba(0, 0, 0, 0.7)",
                backdropFilter: "blur(4px)",
                color: "white",
              }}
            />
          </Box>
        </Box>
      </Box>

      {/* Controls */}
      <Stack direction="row" spacing={2} alignItems="center">
        <IconButton onClick={togglePlayPause} size="small" disabled={mode === "live"}>
          {playing ? <PauseIcon /> : <PlayArrowIcon />}
        </IconButton>

        <Typography variant="caption" sx={{ minWidth: 100 }}>
          {formatTime(currentTime)}
        </Typography>

        {/* Timeline Scrubber */}
        <Box sx={{ flexGrow: 1, px: 2 }}>
          <Slider
            value={currentTime}
            min={timelineBounds.min}
            max={timelineBounds.max}
            onChange={handleTimelineChange}
            onChangeCommitted={handleTimelineChangeCommitted}
            valueLabelDisplay="auto"
            valueLabelFormat={formatTime}
            sx={{
              "& .MuiSlider-thumb": {
                width: 16,
                height: 16,
              },
              "& .MuiSlider-track": {
                height: 6,
              },
              "& .MuiSlider-rail": {
                height: 6,
                opacity: 0.3,
              },
            }}
          />
          {/* Recording segments visualization */}
          <Box sx={{ position: "relative", height: 4, mt: -3 }}>
            {sortedRecordings.map((rec) => {
              const left = ((rec.startTime.getTime() - timelineBounds.min) / (timelineBounds.max - timelineBounds.min)) * 100;
              const width = ((rec.endTime.getTime() - rec.startTime.getTime()) / (timelineBounds.max - timelineBounds.min)) * 100;
              return (
                <Box
                  key={rec.id}
                  sx={{
                    position: "absolute",
                    left: `${left}%`,
                    width: `${width}%`,
                    height: 4,
                    backgroundColor: "primary.main",
                    opacity: 0.6,
                  }}
                />
              );
            })}
          </Box>
        </Box>

        <Typography variant="caption" sx={{ minWidth: 100, textAlign: "right" }}>
          {formatTime(timelineBounds.max)}
        </Typography>
      </Stack>

      {/* Status info */}
      <Typography variant="caption" color="text.secondary">
        {sortedRecordings.length} recording{sortedRecordings.length !== 1 ? "s" : ""} available
      </Typography>
    </Stack>
  );
}
