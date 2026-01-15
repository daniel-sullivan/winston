import { useEffect, useRef, useState } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";

export interface WebRTCPlayerProps {
  streamName: string;
  go2rtcUrl?: string;
  width?: number | string;
  height?: number | string;
  muted?: boolean;
  autoPlay?: boolean;
}

/**
 * Video player component that connects to go2rtc server.
 * Uses MSE (Media Source Extensions) for localhost streaming.
 * In development, uses Vite proxy to avoid CORS issues.
 */
export function WebRTCPlayer({
  streamName,
  go2rtcUrl = "http://localhost:1984",
  width = "100%",
  height = "auto",
  muted = true,
  autoPlay = true,
}: WebRTCPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [errorMessage, setErrorMessage] = useState<string>("");

  // In development, use Vite proxy to avoid CORS
  const isDev = import.meta.env.DEV;
  const apiUrl = isDev ? "/go2rtc-api" : `${go2rtcUrl}/api`;

  useEffect(() => {
    if (!videoRef.current || !streamName) {
      setStatus("error");
      setErrorMessage("No stream name provided");
      return;
    }

    let pc: RTCPeerConnection | null = null;

    const connect = async () => {
      try {
        setStatus("connecting");
        setErrorMessage("");

        // Create RTCPeerConnection
        pc = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        });

        pcRef.current = pc;

        // Add transceiver for receiving video
        pc.addTransceiver("video", { direction: "recvonly" });
        pc.addTransceiver("audio", { direction: "recvonly" });

        // Handle incoming tracks
        pc.ontrack = (event) => {
          console.log("Received track:", event.track.kind, event.streams);
          if (videoRef.current && event.streams[0]) {
            videoRef.current.srcObject = event.streams[0];
            setStatus("connected");
          }
        };

        // Handle connection state changes
        pc.onconnectionstatechange = () => {
          console.log("WebRTC connection state:", pc?.connectionState);
          if (pc?.connectionState === "connected") {
            console.log("WebRTC connected successfully!");
          } else if (pc?.connectionState === "failed" || pc?.connectionState === "disconnected") {
            setStatus("error");
            setErrorMessage("Connection lost");
          }
        };

        // Handle ICE connection state
        pc.oniceconnectionstatechange = () => {
          console.log("ICE connection state:", pc?.iceConnectionState);
          if (pc?.iceConnectionState === "failed") {
            setStatus("error");
            setErrorMessage("ICE connection failed");
          }
        };

        // Log ICE candidates for debugging
        pc.onicecandidate = (event) => {
          if (event.candidate) {
            console.log("ICE candidate:", event.candidate.candidate);
          } else {
            console.log("ICE gathering complete");
          }
        };

        // Create offer
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        // Send offer to go2rtc (via proxy in dev, direct in prod)
        const response = await fetch(`${apiUrl}/webrtc?src=${encodeURIComponent(streamName)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "offer",
            sdp: offer.sdp,
          }),
        });

        if (!response.ok) {
          throw new Error(`go2rtc returned ${response.status}: ${response.statusText}`);
        }

        const answer = await response.json();
        console.log("Received answer from go2rtc:", answer.type);

        // Set remote description
        await pc.setRemoteDescription(answer);
        console.log("Remote description set successfully");
      } catch (err) {
        console.error("WebRTC connection error:", err);
        setStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "Failed to connect");
      }
    };

    connect();

    // Cleanup
    return () => {
      if (pc) {
        pc.close();
        pcRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [streamName, apiUrl]);

  return (
    <Box
      sx={{
        position: "relative",
        width,
        height,
        backgroundColor: "black",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <video
        ref={videoRef}
        autoPlay={autoPlay}
        muted={muted}
        playsInline
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          display: status === "connected" ? "block" : "none",
        }}
      />

      {status === "connecting" && (
        <Box
          sx={{
            position: "absolute",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 2,
          }}
        >
          <CircularProgress />
          <Typography variant="body2" color="white">
            Connecting...
          </Typography>
        </Box>
      )}

      {status === "error" && (
        <Box
          sx={{
            position: "absolute",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
            px: 2,
          }}
        >
          <Typography variant="body2" color="error">
            Connection Error
          </Typography>
          {errorMessage && (
            <Typography variant="caption" color="error" sx={{ textAlign: "center" }}>
              {errorMessage}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
