package supervisor

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"
	"winston/backend/database"
	"winston/backend/database/models"
	"winston/backend/winston/stream"
)

// Config holds supervisor configuration
type Config struct {
	RecordingsDir string
	RetentionDays int
	Go2RTCClient  Go2RTCClient
	Database      database.DatabaseInterface
	FFmpeg        stream.Interface
}

// SupervisorImpl implements the Supervisor interface
type SupervisorImpl struct {
	config    Config
	recorders map[string]*StreamRecorder // key is stream ID
	mu        sync.RWMutex
	ctx       context.Context
	cancel    context.CancelFunc
	wg        sync.WaitGroup
}

// NewSupervisor creates a new supervisor instance
func NewSupervisor(config Config) *SupervisorImpl {
	return &SupervisorImpl{
		config:    config,
		recorders: make(map[string]*StreamRecorder),
	}
}

// Start begins supervising all streams
func (s *SupervisorImpl) Start(ctx context.Context) error {
	s.ctx, s.cancel = context.WithCancel(ctx)

	// Load streams from database and sync to go2rtc
	if err := s.syncStreamsToGo2RTC(); err != nil {
		return fmt.Errorf("failed to sync streams to go2rtc: %w", err)
	}

	// Start recorders for all streams
	if err := s.startAllRecorders(); err != nil {
		return fmt.Errorf("failed to start recorders: %w", err)
	}

	// Start background loops
	s.wg.Add(2)
	go s.retentionCleanupLoop()
	go s.offlineRetryLoop()

	slog.Info("supervisor started")
	return nil
}

// Stop gracefully stops all recorders and background loops
func (s *SupervisorImpl) Stop() error {
	slog.Info("stopping supervisor")

	// Cancel context to signal all goroutines to stop
	if s.cancel != nil {
		s.cancel()
	}

	// Stop all recorders
	s.mu.Lock()
	for _, recorder := range s.recorders {
		recorder.Stop()
	}
	s.mu.Unlock()

	// Wait for all background loops to finish (with timeout)
	done := make(chan struct{})
	go func() {
		s.wg.Wait()
		close(done)
	}()

	select {
	case <-done:
		slog.Info("supervisor stopped gracefully")
	case <-time.After(10 * time.Second):
		slog.Warn("supervisor shutdown timed out after 10 seconds")
	}

	return nil
}

// OnStreamMutated is called when streams/substreams are modified
func (s *SupervisorImpl) OnStreamMutated() {
	slog.Info("stream mutation detected, resyncing to go2rtc")
	if err := s.syncStreamsToGo2RTC(); err != nil {
		slog.Error("failed to resync streams to go2rtc", "error", err)
	}

	// Restart recorders to pick up changes
	if err := s.restartAllRecorders(); err != nil {
		slog.Error("failed to restart recorders", "error", err)
	}
}

// syncStreamsToGo2RTC builds the configuration and sends it to go2rtc
// Each substream becomes a separate go2rtc stream named: "{stream_name}_{substream_name}"
func (s *SupervisorImpl) syncStreamsToGo2RTC() error {
	streams, err := s.config.Database.GetStreams(s.ctx)
	if err != nil {
		return fmt.Errorf("failed to get streams: %w", err)
	}

	// Build go2rtc configuration - each substream is a separate stream
	config := make(map[string][]string)
	for _, stream := range streams {
		for _, sub := range stream.SubStreams {
			// Name format: "StreamName_SubstreamName"
			go2rtcStreamName := fmt.Sprintf("%s_%s", stream.Name, sub.Name)

			// Start with RTSP source
			sources := []string{sub.RtspUrl}

			// Only add H.264 transcoding if the source codec is H.265/HEVC
			// H.264 streams work natively with WebRTC, H.265 does not
			if sub.Codec != nil && sub.Codec.IsH265() {
				sources = append(sources, fmt.Sprintf("ffmpeg:%s#video=h264#hardware", go2rtcStreamName))
				slog.Debug("adding H.264 transcoding for H.265/HEVC stream", "stream", go2rtcStreamName, "codec", *sub.Codec)
			}

			config[go2rtcStreamName] = sources
		}
	}

	// Send configuration to go2rtc
	if err := s.config.Go2RTCClient.UpdateConfig(config); err != nil {
		return fmt.Errorf("failed to update go2rtc config: %w", err)
	}

	// Reload go2rtc
	if err := s.config.Go2RTCClient.Reload(); err != nil {
		return fmt.Errorf("failed to reload go2rtc: %w", err)
	}

	slog.Info("synced streams to go2rtc", "substream_count", len(config))
	return nil
}

// sortSubStreamsByQuality sorts substreams by resolution (highest first)
func (s *SupervisorImpl) sortSubStreamsByQuality(subStreams []models.SubStream) []models.SubStream {
	if len(subStreams) == 0 {
		return subStreams
	}

	// Create a copy to avoid modifying the original
	sorted := make([]models.SubStream, len(subStreams))
	copy(sorted, subStreams)

	// Simple bubble sort by pixel count (descending)
	for i := 0; i < len(sorted)-1; i++ {
		for j := 0; j < len(sorted)-i-1; j++ {
			pixels1 := getPixelCount(sorted[j])
			pixels2 := getPixelCount(sorted[j+1])
			if pixels2 > pixels1 {
				sorted[j], sorted[j+1] = sorted[j+1], sorted[j]
			}
		}
	}

	return sorted
}

// getPixelCount returns the total pixel count for a substream
func getPixelCount(sub models.SubStream) int {
	if sub.ResolutionW == nil || sub.ResolutionH == nil {
		return 0
	}
	return int(*sub.ResolutionW) * int(*sub.ResolutionH)
}

// startAllRecorders creates and starts a recorder for each stream
func (s *SupervisorImpl) startAllRecorders() error {
	streams, err := s.config.Database.GetStreams(s.ctx)
	if err != nil {
		return fmt.Errorf("failed to get streams: %w", err)
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	for _, stream := range streams {
		if len(stream.SubStreams) == 0 {
			continue
		}

		recorder := NewStreamRecorder(stream, s.config.RecordingsDir, s.config.Database, s.config.FFmpeg)
		s.recorders[stream.ID.String()] = recorder
		recorder.Start(s.ctx)
	}

	slog.Info("started recorders", "recorder_count", len(s.recorders))
	return nil
}

// restartAllRecorders stops all recorders and starts new ones with updated data
func (s *SupervisorImpl) restartAllRecorders() error {
	s.mu.Lock()
	// Stop all existing recorders
	for _, recorder := range s.recorders {
		recorder.Stop()
	}
	s.recorders = make(map[string]*StreamRecorder)
	s.mu.Unlock()

	// Start new recorders with fresh data
	return s.startAllRecorders()
}

// retentionCleanupLoop periodically deletes old recordings
func (s *SupervisorImpl) retentionCleanupLoop() {
	defer s.wg.Done()

	ticker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-s.ctx.Done():
			return
		case <-ticker.C:
			if err := s.runRetentionCleanup(); err != nil {
				slog.Error("retention cleanup failed", "error", err)
			}
		}
	}
}

// offlineRetryLoop periodically retries offline streams
func (s *SupervisorImpl) offlineRetryLoop() {
	defer s.wg.Done()

	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		select {
		case <-s.ctx.Done():
			return
		case <-ticker.C:
			s.retryOfflineStreams()
		}
	}
}

// retryOfflineStreams attempts to restart recorders for offline streams
func (s *SupervisorImpl) retryOfflineStreams() {
	s.mu.RLock()
	offlineRecorders := make([]*StreamRecorder, 0)
	for _, recorder := range s.recorders {
		if recorder.GetStatus() == RecorderStatusOffline {
			offlineRecorders = append(offlineRecorders, recorder)
		}
	}
	s.mu.RUnlock()

	if len(offlineRecorders) > 0 {
		slog.Info("retrying offline streams", "count", len(offlineRecorders))
		for _, recorder := range offlineRecorders {
			recorder.Retry()
		}
	}
}
