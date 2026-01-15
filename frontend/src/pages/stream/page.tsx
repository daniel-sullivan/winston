import { Alert, Box, Button, CircularProgress, Stack, Typography, Chip } from "@mui/material";
import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import { Page } from "@/pages/root.tsx";
import { HybridVideoPlayer } from "@/components/HybridVideoPlayer";
import { useStreamsConfig, useRecordingsByStreamID } from "@/shared/streams-hooks";
import { selectHighestQualitySubstreams } from "@/shared/stream-selection";
import { useMemo } from "react";

export function StreamDetailPage() {
    const { streamId } = useParams<{ streamId: string }>();
    const navigate = useNavigate();
    const { data: configs, isLoading: configsLoading, error: configsError } = useStreamsConfig();
    const { data: recordings, isLoading: recordingsLoading } = useRecordingsByStreamID(streamId || "");

    const go2rtcUrl = import.meta.env.VITE_GO2RTC_URL || "http://localhost:1984";

    // Find the stream and select highest quality substream
    const streamConfig = useMemo(() => {
        if (!configs || !streamId) return null;

        // Filter to only configs for this stream
        const streamConfigs = configs.filter((c) => c.streamId === streamId);
        if (streamConfigs.length === 0) return null;

        // Select highest quality
        const highest = selectHighestQualitySubstreams(streamConfigs);
        return highest[0] || null;
    }, [configs, streamId]);

    const isLoading = configsLoading || recordingsLoading;
    const error = configsError;

    if (isLoading) {
        return (
            <Page title="Loading...">
                <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                    <CircularProgress />
                </Box>
            </Page>
        );
    }

    if (error) {
        return (
            <Page title="Error">
                <Alert severity="error">
                    Failed to load stream: {error instanceof Error ? error.message : "Unknown error"}
                </Alert>
            </Page>
        );
    }

    if (!streamConfig) {
        return (
            <Page title="Not Found">
                <Alert severity="warning">Stream not found</Alert>
            </Page>
        );
    }

    const statusColor = streamConfig.status === "online" ? "success" : streamConfig.status === "offline" ? "error" : "default";

    return (
        <Page title={streamConfig.streamName}>
            <Stack spacing={2}>
                {/* Back button and header */}
                <Stack direction="row" spacing={2} alignItems="center">
                    <Button
                        startIcon={<ArrowBackIcon />}
                        onClick={() => navigate("/summary")}
                        variant="outlined"
                    >
                        Back to Summary
                    </Button>
                </Stack>

                {/* Stream info */}
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                    <Typography variant="h5">{streamConfig.streamName}</Typography>
                    <Chip
                        icon={<FiberManualRecordIcon sx={{ fontSize: 12 }} />}
                        label={streamConfig.status}
                        color={statusColor}
                        size="small"
                        sx={{ textTransform: "capitalize" }}
                    />
                    <Typography variant="body2" color="text.secondary">
                        {streamConfig.subStreamName}
                    </Typography>
                    <Chip
                        label={`${streamConfig.resolutionW}x${streamConfig.resolutionH}`}
                        size="small"
                        variant="outlined"
                    />
                    <Chip label={streamConfig.codec} size="small" variant="outlined" />
                </Stack>

                {/* Hybrid video player (live + recordings) */}
                <HybridVideoPlayer
                    config={streamConfig}
                    recordings={recordings || []}
                    go2rtcUrl={go2rtcUrl}
                />
            </Stack>
        </Page>
    );
}
