import { Box, Card, CardContent, Chip, Stack, Typography, CardActionArea } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { WebRTCPlayer } from "./WebRTCPlayer";
import type { StreamConfig } from "@/shared/streams-hooks";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";

export interface CameraTileProps {
  config: StreamConfig;
  go2rtcUrl?: string;
}

/**
 * Camera tile component displaying a live stream with metadata.
 * Shows stream name, resolution, codec, and online/offline status.
 * Clickable - navigates to full-size stream view.
 */
export function CameraTile({ config, go2rtcUrl }: CameraTileProps) {
  const navigate = useNavigate();
  const statusColor = config.status === "online" ? "success" : config.status === "offline" ? "error" : "default";

  const handleClick = () => {
    navigate(`/stream/${config.streamId}`);
  };

  return (
    <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <CardActionArea
        onClick={handleClick}
        sx={{ flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start" }}
      >
      {/* Video player */}
      <Box sx={{ position: "relative", paddingTop: "56.25%", backgroundColor: "black" }}>
        <Box sx={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          <WebRTCPlayer streamName={config.go2rtcStreamName} go2rtcUrl={go2rtcUrl} />
        </Box>

        {/* Status indicator overlay */}
        <Box
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
          }}
        >
          <Chip
            icon={<FiberManualRecordIcon sx={{ fontSize: 12 }} />}
            label={config.status}
            color={statusColor}
            size="small"
            sx={{
              textTransform: "capitalize",
              backgroundColor: "rgba(0, 0, 0, 0.6)",
              backdropFilter: "blur(4px)",
            }}
          />
        </Box>
      </Box>

      {/* Metadata */}
      <CardContent sx={{ flexGrow: 1 }}>
        <Stack spacing={1}>
          <Typography variant="h6" component="div" noWrap>
            {config.streamName}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {config.subStreamName}
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip
              label={`${config.resolutionW}x${config.resolutionH}`}
              size="small"
              variant="outlined"
            />
            <Chip label={config.codec} size="small" variant="outlined" />
          </Stack>
        </Stack>
      </CardContent>
      </CardActionArea>
    </Card>
  );
}
