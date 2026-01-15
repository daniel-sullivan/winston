package grpc_test

import (
	"context"
	"os"
	"testing"

	"winston/backend/database"
	grpcServer "winston/backend/grpc"
	frontend "winston/backend/grpc/generated/frontend"
	testutil "winston/backend/testing"
	"winston/backend/winston/stream"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

var testDB *testutil.TestDB

func TestMain(m *testing.M) {
	var cleanup func()
	testDB, cleanup = testutil.SetupTestDB()
	defer cleanup()

	os.Exit(m.Run())
}

// Mock stream interface for testing
type mockStreamInterface struct {
	probeFunc func(url string) (*[]stream.Info, error)
}

func (m *mockStreamInterface) Probe(url string) (*[]stream.Info, error) {
	if m.probeFunc != nil {
		return m.probeFunc(url)
	}
	// Default: return a valid stream
	return &[]stream.Info{{
		Width:     1920,
		Height:    1080,
		CodecName: stream.CodecH264,
	}}, nil
}

type testContext struct {
	server *grpcServer.StreamingServer
	db     *database.Database
	mock   *mockStreamInterface
}

func newTestContext(t *testing.T) *testContext {
	t.Helper()
	db := testDB.NewTestDatabase(t)
	mock := &mockStreamInterface{}
	server := grpcServer.NewStreamingServer(db, mock)

	return &testContext{
		server: server,
		db:     db,
		mock:   mock,
	}
}

// Stream Tests

func TestGRPCServer_GetStreams(t *testing.T) {
	t.Run("returns empty list when no streams", func(t *testing.T) {
		tc := newTestContext(t)
		resp, err := tc.server.GetStreams(context.Background(), &frontend.GetStreamsRequest{})

		require.NoError(t, err)
		assert.Empty(t, resp.Streams)
	})

	t.Run("returns existing streams", func(t *testing.T) {
		tc := newTestContext(t)
		ctx := context.Background()

		stream1, _ := tc.db.CreateStream(ctx, "Stream 1")
		stream2, _ := tc.db.CreateStream(ctx, "Stream 2")

		resp, err := tc.server.GetStreams(ctx, &frontend.GetStreamsRequest{})

		require.NoError(t, err)
		require.Len(t, resp.Streams, 2)
		assert.Equal(t, stream1.ID[:], resp.Streams[0].Id)
		assert.Equal(t, stream2.ID[:], resp.Streams[1].Id)
	})
}

func TestGRPCServer_CreateStream(t *testing.T) {
	tests := []struct {
		name        string
		streamName  string
		wantErr     bool
		errCode     codes.Code
		errContains string
	}{
		{"valid name", "Test Stream", false, 0, ""},
		{"empty name", "", true, codes.InvalidArgument, "validation failed"},
		{"name too long", string(make([]byte, 256)), true, codes.InvalidArgument, "validation failed"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tc := newTestContext(t)
			resp, err := tc.server.CreateStream(context.Background(), &frontend.CreateStreamRequest{
				Name: tt.streamName,
			})

			if tt.wantErr {
				require.Error(t, err)
				st, ok := status.FromError(err)
				require.True(t, ok)
				assert.Equal(t, tt.errCode, st.Code())
				assert.Contains(t, st.Message(), tt.errContains)
			} else {
				require.NoError(t, err)
				assert.Equal(t, tt.streamName, resp.Stream.Name)
				assert.Len(t, resp.Stream.Id, 16)
			}
		})
	}
}

func TestGRPCServer_UpdateStream(t *testing.T) {
	tests := []struct {
		name        string
		newName     string
		invalidID   bool
		wantErr     bool
		errCode     codes.Code
		errContains string
	}{
		{"valid update", "New Name", false, false, 0, ""},
		{"empty name", "", false, true, codes.InvalidArgument, "validation failed"},
		{"invalid UUID", "New Name", true, true, codes.InvalidArgument, "validation failed"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tc := newTestContext(t)
			ctx := context.Background()

			stream, _ := tc.db.CreateStream(ctx, "Original")
			streamID := stream.ID[:]
			if tt.invalidID {
				streamID = []byte{1, 2, 3}
			}

			resp, err := tc.server.UpdateStream(ctx, &frontend.UpdateStreamRequest{
				StreamId: streamID,
				Name:     tt.newName,
			})

			if tt.wantErr {
				require.Error(t, err)
				st, ok := status.FromError(err)
				require.True(t, ok)
				assert.Equal(t, tt.errCode, st.Code())
				if tt.errContains != "" {
					assert.Contains(t, st.Message(), tt.errContains)
				}
			} else {
				require.NoError(t, err)
				assert.Equal(t, tt.newName, resp.Stream.Name)
			}
		})
	}
}

func TestGRPCServer_DeleteStream(t *testing.T) {
	tests := []struct {
		name        string
		invalidID   bool
		wantErr     bool
		errCode     codes.Code
		errContains string
	}{
		{"valid delete", false, false, 0, ""},
		{"invalid UUID", true, true, codes.InvalidArgument, "validation failed"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tc := newTestContext(t)
			ctx := context.Background()

			stream, _ := tc.db.CreateStream(ctx, "To Delete")
			streamID := stream.ID[:]
			if tt.invalidID {
				streamID = []byte{1, 2, 3}
			}

			_, err := tc.server.DeleteStream(ctx, &frontend.DeleteStreamRequest{
				StreamId: streamID,
			})

			if tt.wantErr {
				require.Error(t, err)
				st, ok := status.FromError(err)
				require.True(t, ok)
				assert.Equal(t, tt.errCode, st.Code())
			} else {
				require.NoError(t, err)
				streams, _ := tc.db.GetStreams(ctx)
				assert.Empty(t, streams)
			}
		})
	}
}

// SubStream Tests

func TestGRPCServer_CreateSubStream(t *testing.T) {
	tests := []struct {
		name        string
		subName     string
		rtspURL     string
		invalidID   bool
		probeErr    string
		emptyProbe  bool
		wantErr     bool
		errCode     codes.Code
		errContains string
	}{
		{"valid", "Sub", "rtsp://valid.com/stream", false, "", false, false, 0, ""},
		{"empty name", "", "rtsp://valid.com/stream", false, "", false, true, codes.InvalidArgument, "validation failed"},
		{"empty URL", "Sub", "", false, "", false, true, codes.InvalidArgument, "validation failed"},
		{"non-rtsp URL", "Sub", "http://invalid.com", false, "", false, true, codes.InvalidArgument, "validation failed"},
		{"invalid parent ID", "Sub", "rtsp://valid.com/stream", true, "", false, true, codes.InvalidArgument, "validation failed"},
		{"probe error", "Sub", "rtsp://bad.com/stream", false, "connection failed", false, true, codes.InvalidArgument, "failed to probe"},
		{"no streams", "Sub", "rtsp://empty.com/stream", false, "", true, true, codes.InvalidArgument, "no streams found"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tc := newTestContext(t)
			ctx := context.Background()

			// Setup mock probe behavior
			if tt.probeErr != "" {
				tc.mock.probeFunc = func(url string) (*[]stream.Info, error) {
					return nil, assert.AnError
				}
			} else if tt.emptyProbe {
				tc.mock.probeFunc = func(url string) (*[]stream.Info, error) {
					return &[]stream.Info{}, nil
				}
			}

			stream, _ := tc.db.CreateStream(ctx, "Parent")
			parentID := stream.ID[:]
			if tt.invalidID {
				parentID = []byte{1, 2, 3}
			}

			resp, err := tc.server.CreateSubStream(ctx, &frontend.CreateSubStreamRequest{
				StreamId: parentID,
				Name:     tt.subName,
				RtspUrl:  tt.rtspURL,
			})

			if tt.wantErr {
				require.Error(t, err)
				st, ok := status.FromError(err)
				require.True(t, ok)
				assert.Equal(t, tt.errCode, st.Code())
				if tt.errContains != "" {
					assert.Contains(t, st.Message(), tt.errContains)
				}
			} else {
				require.NoError(t, err)
				assert.Equal(t, tt.subName, resp.SubStream.Name)
				assert.Equal(t, tt.rtspURL, resp.SubStream.RtspUrl)
			}
		})
	}

	t.Run("parent not found", func(t *testing.T) {
		tc := newTestContext(t)
		nonExistentID := make([]byte, 16)

		_, err := tc.server.CreateSubStream(context.Background(), &frontend.CreateSubStreamRequest{
			StreamId: nonExistentID,
			Name:     "Sub",
			RtspUrl:  "rtsp://valid.com/stream",
		})

		require.Error(t, err)
		st, ok := status.FromError(err)
		require.True(t, ok)
		assert.Equal(t, codes.NotFound, st.Code())
	})
}

func TestGRPCServer_UpdateSubStream(t *testing.T) {
	tests := []struct {
		name        string
		newName     string
		newURL      string
		invalidID   bool
		probeErr    bool
		wantErr     bool
		errCode     codes.Code
		errContains string
	}{
		{"valid update", "New Sub", "rtsp://new.com/stream", false, false, false, 0, ""},
		{"empty name", "", "rtsp://new.com/stream", false, false, true, codes.InvalidArgument, "validation failed"},
		{"empty URL", "New Sub", "", false, false, true, codes.InvalidArgument, "validation failed"},
		{"invalid UUID", "New Sub", "rtsp://new.com/stream", true, false, true, codes.InvalidArgument, "validation failed"},
		{"probe fails", "New Sub", "rtsp://bad.com/stream", false, true, true, codes.InvalidArgument, "failed to probe"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tc := newTestContext(t)
			ctx := context.Background()

			if tt.probeErr {
				tc.mock.probeFunc = func(url string) (*[]stream.Info, error) {
					return nil, assert.AnError
				}
			}

			stream, _ := tc.db.CreateStream(ctx, "Parent")
			subStream, _ := tc.db.CreateSubStream(ctx, stream.ID, "Original", "rtsp://old.com/stream", nil, nil, nil)

			subID := subStream.ID[:]
			if tt.invalidID {
				subID = []byte{1, 2, 3}
			}

			resp, err := tc.server.UpdateSubStream(ctx, &frontend.UpdateSubStreamRequest{
				SubStreamId: subID,
				Name:        tt.newName,
				RtspUrl:     tt.newURL,
			})

			if tt.wantErr {
				require.Error(t, err)
				st, ok := status.FromError(err)
				require.True(t, ok)
				assert.Equal(t, tt.errCode, st.Code())
			} else {
				require.NoError(t, err)
				assert.Equal(t, tt.newName, resp.SubStream.Name)
				assert.Equal(t, tt.newURL, resp.SubStream.RtspUrl)
				assert.Equal(t, int32(1920), resp.SubStream.ResolutionW)
				assert.Equal(t, int32(1080), resp.SubStream.ResolutionH)
			}
		})
	}
}

func TestGRPCServer_GetSubStreamsByParentID(t *testing.T) {
	t.Run("returns substreams", func(t *testing.T) {
		tc := newTestContext(t)
		ctx := context.Background()

		stream, _ := tc.db.CreateStream(ctx, "Parent")
		tc.db.CreateSubStream(ctx, stream.ID, "Sub1", "rtsp://a.com/1", nil, nil, nil)
		tc.db.CreateSubStream(ctx, stream.ID, "Sub2", "rtsp://a.com/2", nil, nil, nil)

		resp, err := tc.server.GetSubStreamsByParentID(ctx, &frontend.GetSubStreamsByParentIDRequest{
			StreamId: stream.ID[:],
		})

		require.NoError(t, err)
		assert.Len(t, resp.SubStreams, 2)
	})

	t.Run("invalid parent ID", func(t *testing.T) {
		tc := newTestContext(t)

		_, err := tc.server.GetSubStreamsByParentID(context.Background(), &frontend.GetSubStreamsByParentIDRequest{
			StreamId: []byte{1, 2, 3},
		})

		require.Error(t, err)
		st, _ := status.FromError(err)
		assert.Equal(t, codes.InvalidArgument, st.Code())
	})
}

func TestGRPCServer_DeleteSubStream(t *testing.T) {
	t.Run("success", func(t *testing.T) {
		tc := newTestContext(t)
		ctx := context.Background()

		stream, _ := tc.db.CreateStream(ctx, "Parent")
		sub, _ := tc.db.CreateSubStream(ctx, stream.ID, "Sub", "rtsp://a.com/1", nil, nil, nil)

		_, err := tc.server.DeleteSubStream(ctx, &frontend.DeleteSubStreamRequest{
			StreamId:    stream.ID[:],
			SubStreamId: sub.ID[:],
		})

		require.NoError(t, err)
		subs, _ := tc.db.GetSubStreamsByParentID(ctx, stream.ID)
		assert.Empty(t, subs)
	})

	t.Run("invalid UUID", func(t *testing.T) {
		tc := newTestContext(t)

		_, err := tc.server.DeleteSubStream(context.Background(), &frontend.DeleteSubStreamRequest{
			StreamId:    make([]byte, 16),
			SubStreamId: []byte{1, 2, 3},
		})

		require.Error(t, err)
		st, _ := status.FromError(err)
		assert.Equal(t, codes.InvalidArgument, st.Code())
	})
}

// Integration Test

func TestGRPCServer_EndToEnd(t *testing.T) {
	tc := newTestContext(t)
	ctx := context.Background()

	// Create stream
	createResp, err := tc.server.CreateStream(ctx, &frontend.CreateStreamRequest{Name: "E2E Stream"})
	require.NoError(t, err)
	streamID := createResp.Stream.Id

	// Create substream
	subResp, err := tc.server.CreateSubStream(ctx, &frontend.CreateSubStreamRequest{
		StreamId: streamID,
		Name:     "E2E Sub",
		RtspUrl:  "rtsp://example.com/stream",
	})
	require.NoError(t, err)
	subID := subResp.SubStream.Id

	// Update substream
	updateResp, err := tc.server.UpdateSubStream(ctx, &frontend.UpdateSubStreamRequest{
		SubStreamId: subID,
		Name:        "Updated Sub",
		RtspUrl:     "rtsp://new.com/stream",
	})
	require.NoError(t, err)
	assert.Equal(t, "Updated Sub", updateResp.SubStream.Name)

	// Delete substream
	_, err = tc.server.DeleteSubStream(ctx, &frontend.DeleteSubStreamRequest{
		StreamId:    streamID,
		SubStreamId: subID,
	})
	require.NoError(t, err)

	// Delete stream
	_, err = tc.server.DeleteStream(ctx, &frontend.DeleteStreamRequest{StreamId: streamID})
	require.NoError(t, err)

	// Verify cleanup
	streams, _ := tc.server.GetStreams(ctx, &frontend.GetStreamsRequest{})
	assert.Empty(t, streams.Streams)
}
