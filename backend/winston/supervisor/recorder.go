package supervisor

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
	"time"
	"winston/backend/database"
	"winston/backend/database/models"
	"winston/backend/winston/stream"

	"github.com/google/uuid"
)

// StreamRecorder manages recording for a single stream
type StreamRecorder struct {
	stream        models.Stream
	recordingsDir string
	db            database.DatabaseInterface
	ffmpeg        stream.Interface
	status        RecorderStatus
	statusMu      sync.RWMutex
	ctx           context.Context
	cancel        context.CancelFunc
	wg            sync.WaitGroup
}

// NewStreamRecorder creates a new stream recorder
func NewStreamRecorder(stream models.Stream, recordingsDir string, db database.DatabaseInterface, ffmpeg stream.Interface) *StreamRecorder {
	return &StreamRecorder{
		stream:        stream,
		recordingsDir: recordingsDir,
		db:            db,
		ffmpeg:        ffmpeg,
		status:        RecorderStatusOffline,
	}
}

// Start begins recording from this stream
func (r *StreamRecorder) Start(ctx context.Context) {
	r.ctx, r.cancel = context.WithCancel(ctx)
	r.wg.Add(1)
	go r.recordLoop()
}

// Stop stops recording
func (r *StreamRecorder) Stop() {
	if r.cancel != nil {
		r.cancel()
	}
	r.wg.Wait()
}

// GetStatus returns the current recorder status
func (r *StreamRecorder) GetStatus() RecorderStatus {
	r.statusMu.RLock()
	defer r.statusMu.RUnlock()
	return r.status
}

// setStatus updates the recorder status
func (r *StreamRecorder) setStatus(status RecorderStatus) {
	r.statusMu.Lock()
	r.status = status
	r.statusMu.Unlock()
}

// Retry attempts to restart recording for offline streams
func (r *StreamRecorder) Retry() {
	r.statusMu.RLock()
	status := r.status
	r.statusMu.RUnlock()

	if status == RecorderStatusOffline {
		slog.Info("retrying offline stream", "stream", r.stream.Name)
		// The record loop will automatically retry
	}
}

// recordLoop continuously records from the stream
func (r *StreamRecorder) recordLoop() {
	defer r.wg.Done()

	// Track last availability check time
	lastAvailabilityCheck := time.Time{}

	for {
		select {
		case <-r.ctx.Done():
			return
		default:
			// Select best substream
			subStream := r.selectBestSubStream()
			if subStream == nil {
				slog.Warn("no substreams available for stream", "stream", r.stream.Name)
				r.setStatus(RecorderStatusOffline)
				r.markAllSubStreamsOffline()
				time.Sleep(30 * time.Second) // Wait before retry
				continue
			}

			// Periodically check stream availability even when not recording
			// This updates online/offline status without recording
			if time.Since(lastAvailabilityCheck) > 30*time.Second {
				if err := r.ffmpeg.CheckAvailability(r.ctx, subStream.RtspUrl); err != nil {
					slog.Debug("stream availability check failed",
						"stream", r.stream.Name,
						"substream", subStream.Name,
						"error", err)
					r.markSubStreamOffline(subStream.ID)
					lastAvailabilityCheck = time.Now()
					time.Sleep(5 * time.Second)
					continue
				}
				r.markSubStreamOnline(subStream.ID)
				lastAvailabilityCheck = time.Now()
			}

			// Attempt to record
			if err := r.recordSegment(subStream); err != nil {
				slog.Error("recording failed",
					"stream", r.stream.Name,
					"substream", subStream.Name,
					"error", err)
				r.setStatus(RecorderStatusFailed)
				r.markSubStreamOffline(subStream.ID)
				time.Sleep(5 * time.Second) // Wait before retry
				continue
			}

			// Recording succeeded
			r.setStatus(RecorderStatusRecording)
			r.markSubStreamOnline(subStream.ID)
		}
	}
}

// selectBestSubStream selects the highest quality available substream
func (r *StreamRecorder) selectBestSubStream() *models.SubStream {
	if len(r.stream.SubStreams) == 0 {
		return nil
	}

	// Find highest resolution substream
	var best *models.SubStream
	bestPixels := 0

	for i := range r.stream.SubStreams {
		sub := &r.stream.SubStreams[i]
		pixels := getPixelCount(*sub)

		if pixels > bestPixels {
			best = sub
			bestPixels = pixels
		}
	}

	return best
}

// recordSegment records a 60-second segment from the substream
// Creates database record at START, then updates when complete
func (r *StreamRecorder) recordSegment(subStream *models.SubStream) error {
	startTime := time.Now()

	// Generate file path: /recordings/{stream_id}/{YYYY}/{MM}/{DD}/{timestamp}_{substream_id}.mp4
	filePath := r.generateFilePath(subStream.ID, startTime)

	// Ensure directory exists
	dir := filepath.Dir(filePath)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return fmt.Errorf("failed to create directory: %w", err)
	}

	// Create database record at segment START (allows frontend to track in-progress recordings)
	recording, err := r.db.CreateRecording(
		r.ctx,
		subStream.ID,
		startTime,
		startTime, // end_time same as start_time initially
		0,         // duration 0 initially
		filePath,
		0, // size 0 initially
	)
	if err != nil {
		slog.Error("failed to create recording metadata",
			"error", err,
			"file", filePath)
		// Continue anyway - recording is more important than metadata
	}

	// Record 60 seconds using FFmpegImpl interface
	segment, err := r.ffmpeg.RecordSegment(r.ctx, subStream.RtspUrl, filePath, 60)
	if err != nil {
		// Delete incomplete database record on failure
		if recording.ID != uuid.Nil {
			if delErr := r.db.DeleteRecording(r.ctx, recording.ID); delErr != nil {
				slog.Error("failed to delete incomplete recording metadata", "error", delErr)
			}
		}
		return fmt.Errorf("recording segment failed: %w", err)
	}

	// Update database record with final metadata
	if recording.ID != uuid.Nil {
		if err := r.db.UpdateRecording(
			r.ctx,
			recording.ID,
			segment.EndTime,
			segment.DurationSeconds,
			segment.FileSize,
		); err != nil {
			slog.Error("failed to update recording metadata",
				"error", err,
				"recording_id", recording.ID)
			// Don't return error - we have the file
		}
	}

	slog.Info("recorded segment",
		"stream", r.stream.Name,
		"substream", subStream.Name,
		"duration", segment.DurationSeconds,
		"size_mb", segment.FileSize/(1024*1024))

	return nil
}

// generateFilePath creates the path for a recording file
func (r *StreamRecorder) generateFilePath(subStreamID uuid.UUID, timestamp time.Time) string {
	// Format: /recordings/{stream_id}/{YYYY}/{MM}/{DD}/{YYYYMMDDHHmmss}_{substream_id}.mp4
	return filepath.Join(
		r.recordingsDir,
		r.stream.ID.String(),
		fmt.Sprintf("%04d", timestamp.Year()),
		fmt.Sprintf("%02d", timestamp.Month()),
		fmt.Sprintf("%02d", timestamp.Day()),
		fmt.Sprintf("%s_%s.mp4",
			timestamp.Format("20060102_150405"),
			subStreamID.String()),
	)
}

// markSubStreamOnline updates the substream status to online
func (r *StreamRecorder) markSubStreamOnline(subStreamID uuid.UUID) {
	err := r.db.UpdateSubStreamStatus(r.ctx, subStreamID, models.SubStreamStatusOnline, time.Now())
	if err != nil {
		slog.Error("failed to mark substream online", "error", err)
	}
}

// markSubStreamOffline updates the substream status to offline
func (r *StreamRecorder) markSubStreamOffline(subStreamID uuid.UUID) {
	err := r.db.UpdateSubStreamStatus(r.ctx, subStreamID, models.SubStreamStatusOffline, time.Now())
	if err != nil {
		slog.Error("failed to mark substream offline", "error", err)
	}
}

// markAllSubStreamsOffline marks all substreams as offline
func (r *StreamRecorder) markAllSubStreamsOffline() {
	for _, sub := range r.stream.SubStreams {
		r.markSubStreamOffline(sub.ID)
	}
}
