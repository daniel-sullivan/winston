package grpc

import (
	"context"
	"winston/backend/database"
	"winston/backend/database/models"
	frontend "winston/backend/grpc/generated/frontend"
	shared "winston/backend/grpc/generated/shared"
	"winston/backend/winston/stream"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// StreamingServer implements the gRPC streaming service
type StreamingServer struct {
	frontend.UnimplementedStreamingServiceServer
	db database.DatabaseInterface
	si stream.Interface
}

// NewStreamingServer creates a new gRPC streaming server
func NewStreamingServer(db database.DatabaseInterface, si stream.Interface) *StreamingServer {
	return &StreamingServer{
		db: db,
		si: si,
	}
}

// GetStreams implements the GetStreams RPC
func (s *StreamingServer) GetStreams(ctx context.Context, _ *frontend.GetStreamsRequest) (*frontend.GetStreamsResponse, error) {
	streams, err := s.db.GetStreams(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get streams: %v", err)
	}

	protoStreams := make([]*shared.Stream, len(streams))
	for i, s := range streams {
		protoStreams[i] = s.ToProto()
	}

	return &frontend.GetStreamsResponse{
		Streams: protoStreams,
	}, nil
}

// GetStreamsConfig implements the GetStreamsConfig RPC
func (s *StreamingServer) GetStreamsConfig(ctx context.Context, _ *frontend.GetStreamsConfigRequest) (*frontend.GetStreamsConfigResponse, error) {
	streams, err := s.db.GetStreams(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get streams: %v", err)
	}

	var configs []*shared.StreamConfig
	for _, stream := range streams {
		for _, subStream := range stream.SubStreams {
			// Build go2rtc stream name: "StreamName_SubstreamName"
			go2rtcStreamName := stream.Name + "_" + subStream.Name
			configs = append(configs, stream.ToStreamConfig(subStream, go2rtcStreamName))
		}
	}

	return &frontend.GetStreamsConfigResponse{
		Configs: configs,
	}, nil
}

// CreateStream implements the CreateStream RPC
func (s *StreamingServer) CreateStream(ctx context.Context, req *frontend.CreateStreamRequest) (*frontend.CreateStreamResponse, error) {
	// Validate request using protovalidate constraints
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	st, err := s.db.CreateStream(ctx, req.Name)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to create stream: %v", err)
	}

	return &frontend.CreateStreamResponse{
		Stream: st.ToProto(),
	}, nil
}

// DeleteStream implements the DeleteStream RPC
func (s *StreamingServer) DeleteStream(ctx context.Context, req *frontend.DeleteStreamRequest) (*frontend.DeleteStreamResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	streamID, err := models.BytesToUuid(req.StreamId)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid stream ID: %v", err)
	}

	err = s.db.DeleteStream(ctx, streamID)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to delete stream: %v", err)
	}

	return &frontend.DeleteStreamResponse{}, nil
}

// RenameStream implements the RenameStream RPC
func (s *StreamingServer) UpdateStream(ctx context.Context, req *frontend.UpdateStreamRequest) (*frontend.UpdateStreamResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	st, err := s.db.UpdateStream(ctx, models.BytesToUUIDNoCheck(req.StreamId), req.Name)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to rename stream: %v", err)
	}

	return &frontend.UpdateStreamResponse{
		Stream: st.ToProto(),
	}, nil
}

// GetSubStreamsByParentID implements the GetSubStreamsByParentID RPC
func (s *StreamingServer) GetSubStreamsByParentID(ctx context.Context, req *frontend.GetSubStreamsByParentIDRequest) (*frontend.GetSubStreamsByParentIDResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	subStreams, err := s.db.GetSubStreamsByParentID(ctx, models.BytesToUUIDNoCheck(req.StreamId))
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get substreams: %v", err)
	}

	protoSubStreams := make([]*shared.SubStream, len(subStreams))
	for i, subStream := range subStreams {
		protoSubStreams[i] = subStream.ToProto()
	}

	return &frontend.GetSubStreamsByParentIDResponse{
		SubStreams: protoSubStreams,
	}, nil
}

// CreateSubStream implements the CreateSubStream RPC
func (s *StreamingServer) CreateSubStream(ctx context.Context, req *frontend.CreateSubStreamRequest) (*frontend.CreateSubStreamResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	parentStreamID := models.BytesToUUIDNoCheck(req.StreamId)

	// ensure parent stream exists
	if _, err := s.db.GetStream(ctx, parentStreamID); err != nil {
		return nil, status.Errorf(codes.NotFound, "parent stream not found")
	}

	info, err := s.checkRtspURL(req.RtspUrl)
	if err != nil {
		return nil, err
	}

	subStream, err := s.db.CreateSubStream(ctx, parentStreamID, req.Name, req.RtspUrl, &info.Width, &info.Height, (*string)(info.CodecName.Ptr()))
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to create substream: %v", err)
	}

	return &frontend.CreateSubStreamResponse{
		SubStream: subStream.ToProto(),
	}, nil
}

// DeleteSubStream implements the DeleteSubStream RPC
func (s *StreamingServer) DeleteSubStream(ctx context.Context, req *frontend.DeleteSubStreamRequest) (*frontend.DeleteSubStreamResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	err := s.db.DeleteSubStream(ctx, models.BytesToUUIDNoCheck(req.SubStreamId))
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to delete substream: %v", err)
	}

	return &frontend.DeleteSubStreamResponse{}, nil
}

// UpdateSubStream implements the UpdateSubStream RPC
func (s *StreamingServer) UpdateSubStream(ctx context.Context, request *frontend.UpdateSubStreamRequest) (*frontend.UpdateSubStreamResponse, error) {
	if err := ValidateMessage(request); err != nil {
		return nil, err
	}

	info, err := s.checkRtspURL(request.RtspUrl)
	if err != nil {
		return nil, err
	}

	substream, err := s.db.UpdateSubStream(ctx, models.BytesToUUIDNoCheck(request.SubStreamId), request.Name, request.RtspUrl, &info.Width, &info.Height, (*string)(info.CodecName.Ptr()))
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to update substream: %v", err)
	}

	return &frontend.UpdateSubStreamResponse{
		SubStream: substream.ToProto(),
	}, nil
}

func (s *StreamingServer) checkRtspURL(rtspURL string) (*stream.Info, error) {
	if rtspURL == "" {
		return nil, status.Errorf(codes.InvalidArgument, "RTSP URL is required")
	}

	streamsInfo, err := s.si.Probe(rtspURL)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "failed to probe RTSP URL: %v", err)
	}

	if streamsInfo == nil || len(*streamsInfo) == 0 {
		return nil, status.Errorf(codes.InvalidArgument, "no streams found at RTSP URL")
	}

	return &(*streamsInfo)[0], nil
}

// GetRecordingsByStreamID implements the GetRecordingsByStreamID RPC
func (s *StreamingServer) GetRecordingsByStreamID(ctx context.Context, req *frontend.GetRecordingsByStreamIDRequest) (*frontend.GetRecordingsByStreamIDResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	streamID, err := models.BytesToUuid(req.StreamId)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid stream ID: %v", err)
	}

	recordings, err := s.db.GetRecordingsByStreamID(ctx, streamID)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get recordings: %v", err)
	}

	protoRecordings := make([]*shared.Recording, len(recordings))
	for i, rec := range recordings {
		protoRecordings[i] = recordingToProto(rec)
	}

	return &frontend.GetRecordingsByStreamIDResponse{
		Recordings: protoRecordings,
	}, nil
}

// GetRecordingsByTimeRange implements the GetRecordingsByTimeRange RPC
func (s *StreamingServer) GetRecordingsByTimeRange(ctx context.Context, req *frontend.GetRecordingsByTimeRangeRequest) (*frontend.GetRecordingsByTimeRangeResponse, error) {
	if err := ValidateMessage(req); err != nil {
		return nil, err
	}

	streamID, err := models.BytesToUuid(req.StreamId)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid stream ID: %v", err)
	}

	// Get all recordings for the stream, then filter by time range
	// (We could add a database query for this, but for simplicity we'll filter in code)
	recordings, err := s.db.GetRecordingsByStreamID(ctx, streamID)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get recordings: %v", err)
	}

	// Filter recordings by time range
	var filtered []models.Recording
	for _, rec := range recordings {
		// Check if recording overlaps with requested time range
		if rec.EndTime.Unix() >= req.StartTimeUnix && rec.StartTime.Unix() <= req.EndTimeUnix {
			filtered = append(filtered, rec)
		}
	}

	protoRecordings := make([]*shared.Recording, len(filtered))
	for i, rec := range filtered {
		protoRecordings[i] = recordingToProto(rec)
	}

	return &frontend.GetRecordingsByTimeRangeResponse{
		Recordings: protoRecordings,
	}, nil
}

// recordingToProto converts a models.Recording to proto
func recordingToProto(rec models.Recording) *shared.Recording {
	return &shared.Recording{
		Id:              rec.ID[:],
		SubStreamId:     rec.SubStreamID[:],
		StartTimeUnix:   rec.StartTime.Unix(),
		EndTimeUnix:     rec.EndTime.Unix(),
		DurationSeconds: int32(rec.DurationSeconds),
		FilePath:        rec.FilePath,
		FileSizeBytes:   rec.FileSizeBytes,
		CreatedAtUnix:   rec.CreatedAt.Unix(),
	}
}
