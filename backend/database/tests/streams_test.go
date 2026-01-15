package database_test

import (
	"context"
	"testing"
	"winston/backend/winston/stream"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func ptr[T any](v T) *T {
	return &v
}

func TestStream(t *testing.T) {
	t.Run("can create", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		result, err := tc.CreateStream(context.Background(), "Test Stream")
		require.NoError(t, err)

		assert.NotEqual(t, uuid.Nil, result.ID, "expected valid stream ID")
		assert.Equal(t, "Test Stream", result.Name)

		// Verify via GetStreams
		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		require.Len(t, streams, 1)
		assert.Equal(t, "Test Stream", streams[0].Name)
	})

	t.Run("can delete", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		created, err := tc.CreateStream(context.Background(), "To Delete")
		require.NoError(t, err)

		err = tc.DeleteStream(context.Background(), created.ID)
		require.NoError(t, err)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		assert.Empty(t, streams)
	})

	t.Run("can rename", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		created, err := tc.CreateStream(context.Background(), "Original Name")
		require.NoError(t, err)

		renamed, err := tc.UpdateStream(context.Background(), created.ID, "New Name")
		require.NoError(t, err)
		assert.Equal(t, "New Name", renamed.Name)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		require.Len(t, streams, 1)
		assert.Equal(t, "New Name", streams[0].Name)
	})

	t.Run("returns empty list when none exist", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		assert.Empty(t, streams)
	})
}

func TestSubStream(t *testing.T) {
	t.Run("can create", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		parent, err := tc.CreateStream(context.Background(), "Parent Stream")
		require.NoError(t, err)

		subStream, err := tc.CreateSubStream(context.Background(), parent.ID, "Sub Stream", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		assert.NotEqual(t, uuid.Nil, subStream.ID, "expected valid sub-stream ID")
		assert.Equal(t, "Sub Stream", subStream.Name)
		assert.Equal(t, "rtsp://example.com/stream", subStream.RtspUrl)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		require.Len(t, streams, 1)
		require.Len(t, streams[0].SubStreams, 1)
		assert.Equal(t, "Sub Stream", streams[0].SubStreams[0].Name)
	})

	t.Run("can rename", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		parent, err := tc.CreateStream(context.Background(), "Parent")
		require.NoError(t, err)

		created, err := tc.CreateSubStream(context.Background(), parent.ID, "Original Sub", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		renamed, err := tc.UpdateSubStream(context.Background(), created.ID, "Renamed Sub", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)
		assert.Equal(t, "Renamed Sub", renamed.Name)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		require.Len(t, streams[0].SubStreams, 1)
		assert.Equal(t, "Renamed Sub", streams[0].SubStreams[0].Name)
	})

	t.Run("can update metadata", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		parent, err := tc.CreateStream(context.Background(), "Parent")
		require.NoError(t, err)

		created, err := tc.CreateSubStream(context.Background(), parent.ID, "Sub", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		updated, err := tc.UpdateSubStream(context.Background(), created.ID, "Sub", "rtsp://example.com/stream", ptr(int32(1920)), ptr(int32(1080)), ptr("h264"))
		require.NoError(t, err)

		require.NotNil(t, updated.ResolutionW)
		assert.Equal(t, int32(1920), *updated.ResolutionW)
		require.NotNil(t, updated.ResolutionH)
		assert.Equal(t, int32(1080), *updated.ResolutionH)
		require.NotNil(t, updated.Codec)
		assert.Equal(t, stream.Codec("h264"), *updated.Codec)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)

		sub := streams[0].SubStreams[0]
		require.NotNil(t, sub.ResolutionW)
		assert.Equal(t, int32(1920), *sub.ResolutionW)
		require.NotNil(t, sub.ResolutionH)
		assert.Equal(t, int32(1080), *sub.ResolutionH)
		require.NotNil(t, sub.Codec)
		assert.Equal(t, stream.Codec("h264"), *sub.Codec)
	})

	t.Run("can delete", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		parent, err := tc.CreateStream(context.Background(), "Parent")
		require.NoError(t, err)

		created, err := tc.CreateSubStream(context.Background(), parent.ID, "To Delete", "rtsp://example.com/stream", nil, nil, nil)
		require.NoError(t, err)

		err = tc.DeleteSubStream(context.Background(), created.ID)
		require.NoError(t, err)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		require.Len(t, streams, 1)
		assert.Empty(t, streams[0].SubStreams, "expected no sub-streams after deletion")
	})
}

func TestGetStreams(t *testing.T) {
	t.Run("returns streams with multiple sub-streams grouped", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		parent, err := tc.CreateStream(context.Background(), "Multi Sub Parent")
		require.NoError(t, err)

		for i := 0; i < 3; i++ {
			_, err = tc.CreateSubStream(context.Background(), parent.ID, "Sub "+string(rune('A'+i)), "rtsp://example.com/stream"+string(rune('0'+i)), nil, nil, nil)
			require.NoError(t, err)
		}

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		require.Len(t, streams, 1)
		assert.Equal(t, "Multi Sub Parent", streams[0].Name)
		assert.Len(t, streams[0].SubStreams, 3)
	})
}

func TestTransactionIsolation(t *testing.T) {
	t.Run("each test starts with empty database", func(t *testing.T) {
		tc := NewTestDatabaseTx(t)

		streams, err := tc.GetStreams(context.Background())
		require.NoError(t, err)
		assert.Empty(t, streams, "expected 0 streams for isolation verification")
	})
}
