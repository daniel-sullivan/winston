import { Alert, Box, Button, CircularProgress, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { Page } from "@/pages/root.tsx";
import { CameraGrid } from "@/components/CameraGrid";
import { useStreamsConfig } from "@/shared/streams-hooks";
import { selectBestSubstreamsForViewport } from "@/shared/stream-selection";
import { useMemo } from "react";

export function SummaryPage() {
    const { data: configs, isLoading, error } = useStreamsConfig();

    // Get go2rtc URL from environment variable or use default
    const go2rtcUrl = import.meta.env.VITE_GO2RTC_URL || "http://localhost:1984";

    // Select best substream for each stream (optimized for grid view)
    // Target 640px width - will select lower resolution substreams for better performance
    const selectedConfigs = useMemo(() => {
        if (!configs) return [];
        return selectBestSubstreamsForViewport(configs, 640);
    }, [configs]);

    return (
        <Page title="Live Streams">
            <Stack spacing={3}>
                {/* Actions */}
                <Stack direction="row" spacing={2}>
                    <Button component={RouterLink} to="/settings/streams" variant="contained">
                        Manage Streams
                    </Button>
                </Stack>

                {/* Loading state */}
                {isLoading && (
                    <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                        <CircularProgress />
                    </Box>
                )}

                {/* Error state */}
                {error && (
                    <Alert severity="error">
                        Failed to load streams: {error instanceof Error ? error.message : "Unknown error"}
                    </Alert>
                )}

                {/* Empty state */}
                {!isLoading && !error && selectedConfigs.length === 0 && (
                    <Alert severity="info">
                        No streams configured. Go to{" "}
                        <Button
                            component={RouterLink}
                            to="/settings/streams"
                            size="small"
                            sx={{ textTransform: "none" }}
                        >
                            Settings
                        </Button>{" "}
                        to add cameras.
                    </Alert>
                )}

                {/* Camera grid */}
                {!isLoading && !error && selectedConfigs.length > 0 && (
                    <>
                        <Typography variant="body2" color="text.secondary">
                            Showing {selectedConfigs.length} {selectedConfigs.length === 1 ? "stream" : "streams"}
                        </Typography>
                        <CameraGrid configs={selectedConfigs} go2rtcUrl={go2rtcUrl} />
                    </>
                )}
            </Stack>
        </Page>
    );
}