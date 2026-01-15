package database_test

import (
	"context"
	"testing"
	"time"
	"winston/backend/database/models"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRecording(t *testing.T) {
	t.Run("can create", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		// Create parent stream and substream
		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		// Create recording
		startTime := time.Now().Add(-2 * time.Minute)
		endTime := time.Now().Add(-1 * time.Minute)
		recording, err := tc.CreateRecording(ctx, subStream.ID, startTime, endTime, 60, "/recordings/test.mp4", 1024*1024)
		require.NoError(t, err)

		assert.NotNil(t, recording.ID)
		assert.Equal(t, subStream.ID, recording.SubStreamID)
		assert.WithinDuration(t, startTime, recording.StartTime, time.Second)
		assert.WithinDuration(t, endTime, recording.EndTime, time.Second)
		assert.Equal(t, 60, recording.DurationSeconds)
		assert.Equal(t, "/recordings/test.mp4", recording.FilePath)
		assert.Equal(t, int64(1024*1024), recording.FileSizeBytes)
	})

	t.Run("can get by substream ID", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		// Create multiple recordings
		_, err = tc.CreateRecording(ctx, subStream.ID, time.Now().Add(-3*time.Minute), time.Now().Add(-2*time.Minute), 60, "/recordings/1.mp4", 1000)
		require.NoError(t, err)
		_, err = tc.CreateRecording(ctx, subStream.ID, time.Now().Add(-2*time.Minute), time.Now().Add(-1*time.Minute), 60, "/recordings/2.mp4", 2000)
		require.NoError(t, err)

		recordings, err := tc.GetRecordingsBySubStreamID(ctx, subStream.ID)
		require.NoError(t, err)
		assert.Len(t, recordings, 2)
		// Results should be ordered by start_time DESC (newest first)
		assert.Equal(t, "/recordings/2.mp4", recordings[0].FilePath)
		assert.Equal(t, "/recordings/1.mp4", recordings[1].FilePath)
	})

	t.Run("can get by stream ID", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		sub1, err := tc.CreateSubStream(ctx, stream.ID, "Sub 1", "rtsp://example.com/1", nil, nil, nil)
		require.NoError(t, err)
		sub2, err := tc.CreateSubStream(ctx, stream.ID, "Sub 2", "rtsp://example.com/2", nil, nil, nil)
		require.NoError(t, err)

		// Create recordings for both substreams
		_, err = tc.CreateRecording(ctx, sub1.ID, time.Now().Add(-3*time.Minute), time.Now().Add(-2*time.Minute), 60, "/recordings/1.mp4", 1000)
		require.NoError(t, err)
		_, err = tc.CreateRecording(ctx, sub2.ID, time.Now().Add(-2*time.Minute), time.Now().Add(-1*time.Minute), 60, "/recordings/2.mp4", 2000)
		require.NoError(t, err)

		recordings, err := tc.GetRecordingsByStreamID(ctx, stream.ID)
		require.NoError(t, err)
		assert.Len(t, recordings, 2)
	})

	t.Run("can delete", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		recording, err := tc.CreateRecording(ctx, subStream.ID, time.Now().Add(-2*time.Minute), time.Now().Add(-1*time.Minute), 60, "/recordings/test.mp4", 1000)
		require.NoError(t, err)

		err = tc.DeleteRecording(ctx, recording.ID)
		require.NoError(t, err)

		recordings, err := tc.GetRecordingsBySubStreamID(ctx, subStream.ID)
		require.NoError(t, err)
		assert.Empty(t, recordings)
	})

	t.Run("can get recordings older than cutoff", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		// Create old recording
		oldTime := time.Now().Add(-24 * time.Hour)
		_, err = tc.CreateRecording(ctx, subStream.ID, oldTime, oldTime.Add(time.Minute), 60, "/recordings/old.mp4", 1000)
		require.NoError(t, err)

		// Create recent recording
		recentTime := time.Now().Add(-1 * time.Hour)
		_, err = tc.CreateRecording(ctx, subStream.ID, recentTime, recentTime.Add(time.Minute), 60, "/recordings/recent.mp4", 2000)
		require.NoError(t, err)

		// Get recordings older than 12 hours
		cutoff := time.Now().Add(-12 * time.Hour)
		oldRecordings, err := tc.GetRecordingsOlderThan(ctx, cutoff)
		require.NoError(t, err)
		assert.Len(t, oldRecordings, 1)
		assert.Equal(t, "/recordings/old.mp4", oldRecordings[0].FilePath)
	})

	t.Run("can delete recordings older than cutoff", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		// Create old recording
		oldTime := time.Now().Add(-24 * time.Hour)
		_, err = tc.CreateRecording(ctx, subStream.ID, oldTime, oldTime.Add(time.Minute), 60, "/recordings/old.mp4", 1000)
		require.NoError(t, err)

		// Create recent recording
		recentTime := time.Now().Add(-1 * time.Hour)
		_, err = tc.CreateRecording(ctx, subStream.ID, recentTime, recentTime.Add(time.Minute), 60, "/recordings/recent.mp4", 2000)
		require.NoError(t, err)

		// Delete recordings older than 12 hours
		cutoff := time.Now().Add(-12 * time.Hour)
		err = tc.DeleteRecordingsOlderThan(ctx, cutoff)
		require.NoError(t, err)

		// Only recent recording should remain
		recordings, err := tc.GetRecordingsBySubStreamID(ctx, subStream.ID)
		require.NoError(t, err)
		assert.Len(t, recordings, 1)
		assert.Equal(t, "/recordings/recent.mp4", recordings[0].FilePath)
	})

	t.Run("cascade delete when substream deleted", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		_, err = tc.CreateRecording(ctx, subStream.ID, time.Now().Add(-2*time.Minute), time.Now().Add(-1*time.Minute), 60, "/recordings/test.mp4", 1000)
		require.NoError(t, err)

		// Delete substream
		err = tc.DeleteSubStream(ctx, subStream.ID)
		require.NoError(t, err)

		// Recording should be automatically deleted
		recordings, err := tc.GetRecordingsByStreamID(ctx, stream.ID)
		require.NoError(t, err)
		assert.Empty(t, recordings)
	})
}

func TestSubStreamStatus(t *testing.T) {
	t.Run("can update status", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		// Initial status should be unknown
		status, lastSeen, err := tc.GetSubStreamStatus(ctx, subStream.ID)
		require.NoError(t, err)
		assert.Equal(t, models.SubStreamStatusUnknown, status)
		assert.Nil(t, lastSeen)

		// Update to online
		now := time.Now()
		err = tc.UpdateSubStreamStatus(ctx, subStream.ID, models.SubStreamStatusOnline, now)
		require.NoError(t, err)

		status, lastSeen, err = tc.GetSubStreamStatus(ctx, subStream.ID)
		require.NoError(t, err)
		assert.Equal(t, models.SubStreamStatusOnline, status)
		require.NotNil(t, lastSeen)
		assert.WithinDuration(t, now, *lastSeen, time.Second)
	})

	t.Run("can mark as offline", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)
		ctx := context.Background()

		stream, err := tc.CreateStream(ctx, "Test Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(ctx, stream.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		// Mark as offline
		now := time.Now()
		err = tc.UpdateSubStreamStatus(ctx, subStream.ID, models.SubStreamStatusOffline, now)
		require.NoError(t, err)

		status, lastSeen, err := tc.GetSubStreamStatus(ctx, subStream.ID)
		require.NoError(t, err)
		assert.Equal(t, models.SubStreamStatusOffline, status)
		require.NotNil(t, lastSeen)
	})
}
