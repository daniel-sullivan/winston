package supervisor

import (
	"fmt"
	"log/slog"
	"os"
	"time"
)

// runRetentionCleanup deletes recordings older than the retention period
func (s *SupervisorImpl) runRetentionCleanup() error {
	cutoffTime := time.Now().AddDate(0, 0, -s.config.RetentionDays)

	slog.Info("running retention cleanup", "cutoff_time", cutoffTime, "retention_days", s.config.RetentionDays)

	// Get old recordings from database
	recordings, err := s.config.Database.GetRecordingsOlderThan(s.ctx, cutoffTime)
	if err != nil {
		return fmt.Errorf("failed to get old recordings: %w", err)
	}

	if len(recordings) == 0 {
		slog.Info("no recordings to clean up")
		return nil
	}

	// Delete files from disk
	deletedCount := 0
	for _, recording := range recordings {
		if err := os.Remove(recording.FilePath); err != nil {
			if !os.IsNotExist(err) {
				slog.Warn("failed to delete recording file",
					"file", recording.FilePath,
					"error", err)
			}
		} else {
			deletedCount++
		}
	}

	// Delete database records
	if err := s.config.Database.DeleteRecordingsOlderThan(s.ctx, cutoffTime); err != nil {
		return fmt.Errorf("failed to delete recording records: %w", err)
	}

	slog.Info("retention cleanup completed",
		"recordings_deleted", deletedCount,
		"total_recordings", len(recordings))

	return nil
}
