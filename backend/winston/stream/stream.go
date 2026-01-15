package stream

import (
	"context"
	"errors"
	"time"
)

type Codec string

const (
	CodecH264  Codec = "h264"
	CodecH265  Codec = "h265"
	CodecHEVC  Codec = "hevc" // Alias for H265
	CodecMJPEG Codec = "mjpeg"
)

// IsH265 returns true if codec is H.265/HEVC
func (c Codec) IsH265() bool {
	return c == CodecH265 || c == CodecHEVC
}

func (c Codec) Ptr() *Codec {
	return &c
}

type Info struct {
	CodecType string `json:"codec_type"`
	CodecName Codec  `json:"codec_name"`
	Width     int32  `json:"width,omitempty"`
	Height    int32  `json:"height,omitempty"`
}

var ErrInvalidRTSPURL = errors.New("invalid rtsp url")
var ErrNoStreamsFound = errors.New("no streams found")
var ErrStreamUnavailable = errors.New("stream unavailable")

// RecordingSegment represents a recording segment with metadata
type RecordingSegment struct {
	FilePath        string
	StartTime       time.Time
	EndTime         time.Time
	DurationSeconds int
	FileSize        int64
}

type Interface interface {
	// Probe analyzes stream metadata (codec, resolution)
	Probe(rtspURL string) (*[]Info, error)

	// CheckAvailability tests if stream is reachable and active
	CheckAvailability(ctx context.Context, rtspURL string) error

	// RecordSegment records a segment to disk using fragmented MP4 for scrubbability
	// Returns segment info or error
	RecordSegment(ctx context.Context, rtspURL string, outputPath string, durationSeconds int) (*RecordingSegment, error)
}
