package stream

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"os/exec"
	"time"
)

type FFmpegImpl struct {
}

func NewFFmpeg() *FFmpegImpl {
	return &FFmpegImpl{}
}

var _ Interface = &FFmpegImpl{}

type FFProbeReturn struct {
	Streams []Info `json:"streams"`
}

func (f *FFmpegImpl) Probe(rtspURL string) (*[]Info, error) {
	// validate valid rtsp url
	_, err := url.Parse(rtspURL)
	if err != nil {
		return nil, errors.Join(ErrInvalidRTSPURL, err)
	}

	cmd := exec.Command(
		"ffprobe",
		"-v", "error",
		"-select_streams", "v:0",
		"-show_entries", "stream=codec_name,width,height",
		"-of", "json",
		rtspURL,
	)

	out, err := cmd.Output()
	if err != nil {
		return nil, err
	}

	var probe FFProbeReturn
	if err := json.Unmarshal(out, &probe); err != nil {
		return nil, err
	}

	if len(probe.Streams) == 0 {
		return nil, ErrNoStreamsFound
	}

	return &probe.Streams, nil
}

// CheckAvailability uses ffprobe with a short timeout to verify stream is accessible
func (f *FFmpegImpl) CheckAvailability(ctx context.Context, rtspURL string) error {
	// validate valid rtsp url
	_, err := url.Parse(rtspURL)
	if err != nil {
		return errors.Join(ErrInvalidRTSPURL, err)
	}

	// Use a 10-second timeout for availability check
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	cmd := exec.CommandContext(ctx,
		"ffprobe",
		"-v", "error",
		"-rtsp_transport", "tcp",
		"-analyzeduration", "2000000", // 2 seconds
		"-probesize", "2000000", // 2MB
		"-select_streams", "v:0",
		"-show_entries", "stream=codec_name",
		"-of", "default=noprint_wrappers=1:nokey=1",
		rtspURL,
	)

	if err := cmd.Run(); err != nil {
		return errors.Join(ErrStreamUnavailable, err)
	}

	return nil
}

// RecordSegment records a video segment using fragmented MP4 for scrubbability while writing
func (f *FFmpegImpl) RecordSegment(ctx context.Context, rtspURL string, outputPath string, durationSeconds int) (*RecordingSegment, error) {
	// validate valid rtsp url
	_, err := url.Parse(rtspURL)
	if err != nil {
		return nil, errors.Join(ErrInvalidRTSPURL, err)
	}

	startTime := time.Now()

	// Add timeout buffer (5 seconds beyond target duration)
	ctx, cancel := context.WithTimeout(ctx, time.Duration(durationSeconds+5)*time.Second)
	defer cancel()

	// Use fragmented MP4 format for scrubbable playback while recording
	// -movflags frag_keyframe+empty_moov creates fragments that can be read before file is complete
	cmd := exec.CommandContext(ctx,
		"ffmpeg",
		"-rtsp_transport", "tcp",
		"-i", rtspURL,
		"-t", fmt.Sprintf("%d", durationSeconds),
		"-c", "copy", // Copy streams without re-encoding
		"-movflags", "frag_keyframe+empty_moov+default_base_moof", // Fragmented MP4 for scrubbability
		"-y", // Overwrite output file
		outputPath,
	)

	// Suppress FFmpeg output (already logged by slog)
	cmd.Stdout = nil
	cmd.Stderr = nil

	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("ffmpeg recording failed: %w", err)
	}

	endTime := time.Now()

	// Get file size
	fileInfo, err := os.Stat(outputPath)
	if err != nil {
		return nil, fmt.Errorf("failed to stat recorded file: %w", err)
	}

	return &RecordingSegment{
		FilePath:        outputPath,
		StartTime:       startTime,
		EndTime:         endTime,
		DurationSeconds: int(endTime.Sub(startTime).Seconds()),
		FileSize:        fileInfo.Size(),
	}, nil
}
