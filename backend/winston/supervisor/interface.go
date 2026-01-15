package supervisor

import (
	"context"
)

// Supervisor manages recording from all streams
type Supervisor interface {
	// Start begins supervising all streams - starts recorders, syncs to go2rtc, and starts background loops
	Start(ctx context.Context) error

	// Stop gracefully stops all recorders and background loops
	Stop() error

	// OnStreamMutated is called when a stream or substream is created/updated/deleted
	// This triggers a resync to go2rtc
	OnStreamMutated()
}

// Go2RTCClient wraps the go2rtc API client for configuration management
type Go2RTCClient interface {
	// UpdateConfig sends the full stream configuration to go2rtc
	UpdateConfig(config map[string][]string) error

	// Reload triggers go2rtc to reload its configuration
	Reload() error
}

// RecorderStatus represents the current state of a stream recorder
type RecorderStatus string

const (
	RecorderStatusRecording RecorderStatus = "recording"
	RecorderStatusOffline   RecorderStatus = "offline"
	RecorderStatusFailed    RecorderStatus = "failed"
)
