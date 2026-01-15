package models

import (
	"time"

	"github.com/google/uuid"
)

// Recording represents a recorded video segment from a substream
type Recording struct {
	ID              uuid.UUID `json:"id"`
	SubStreamID     uuid.UUID `json:"sub_stream_id"`
	StartTime       time.Time `json:"start_time"`
	EndTime         time.Time `json:"end_time"`
	DurationSeconds int       `json:"duration_seconds"`
	FilePath        string    `json:"file_path"`
	FileSizeBytes   int64     `json:"file_size_bytes"`
	CreatedAt       time.Time `json:"created_at"`
}

// SubStreamStatus represents the operational status of a substream
type SubStreamStatus string

const (
	SubStreamStatusOnline  SubStreamStatus = "online"
	SubStreamStatusOffline SubStreamStatus = "offline"
	SubStreamStatusUnknown SubStreamStatus = "unknown"
)
