import { Box } from "@mui/material";
import { CameraTile } from "./CameraTile";
import type { StreamConfig } from "@/shared/streams-hooks";

export interface CameraGridProps {
  configs: StreamConfig[];
  go2rtcUrl?: string;
}

/**
 * Grid layout for displaying multiple camera tiles.
 * Responsive grid that adjusts based on screen size using CSS Grid.
 */
export function CameraGrid({ configs, go2rtcUrl }: CameraGridProps) {
  if (configs.length === 0) {
    return null;
  }

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(1, 1fr)",
          sm: "repeat(2, 1fr)",
          md: "repeat(3, 1fr)",
          lg: "repeat(4, 1fr)",
        },
        gap: 2,
      }}
    >
      {configs.map((config) => (
        <CameraTile key={config.subStreamId} config={config} go2rtcUrl={go2rtcUrl} />
      ))}
    </Box>
  );
}
