package models

import (
	"fmt"
	"time"
	shared "winston/backend/grpc/generated/shared"
	"winston/backend/winston/stream"

	"github.com/google/uuid"
)

type Stream struct {
	ID         uuid.UUID   `json:"id"`
	Name       string      `json:"name"`
	SubStreams []SubStream `json:"sub_streams"`
}

// ToProto converts Stream model to protobuf Stream
func (s *Stream) ToProto() *shared.Stream {
	proto := &shared.Stream{
		Id:   s.ID[:],
		Name: s.Name,
	}

	for _, subStream := range s.SubStreams {
		proto.SubStreams = append(proto.SubStreams, subStream.ToProto())
	}

	return proto
}

// FromProto converts protobuf Stream to Stream model
func (s *Stream) FromProto(proto *shared.Stream) error {
	if len(proto.Id) != 16 {
		return fmt.Errorf("invalid UUID bytes length: expected 16, got %d", len(proto.Id))
	}

	copy(s.ID[:], proto.Id)
	s.Name = proto.Name
	s.SubStreams = make([]SubStream, len(proto.SubStreams))

	for i, subProto := range proto.SubStreams {
		if err := s.SubStreams[i].FromProto(subProto); err != nil {
			return err
		}
	}

	return nil
}

type SubStream struct {
	ID             uuid.UUID       `json:"id"`
	ParentStreamID uuid.UUID       `json:"parent_stream_id"`
	Name           string          `json:"name"`
	RtspUrl        string          `json:"rtsp_url"`
	ResolutionW    *int32          `json:"resolution_w,omitempty"`
	ResolutionH    *int32          `json:"resolution_h,omitempty"`
	Codec          *stream.Codec   `json:"codec,omitempty"`
	Status         SubStreamStatus `json:"status"`
	LastSeen       *time.Time      `json:"last_seen,omitempty"`
}

// ToProto converts SubStream model to protobuf SubStream
func (s *SubStream) ToProto() *shared.SubStream {
	proto := &shared.SubStream{
		Id:             s.ID[:],
		ParentStreamId: s.ParentStreamID[:],
		Name:           s.Name,
		RtspUrl:        s.RtspUrl,
		Status:         statusToProtoStatus(s.Status),
	}

	if s.ResolutionW != nil {
		proto.ResolutionW = *s.ResolutionW
	}
	if s.ResolutionH != nil {
		proto.ResolutionH = *s.ResolutionH
	}
	if s.Codec != nil {
		proto.Codec = codecToProtoCodec(*s.Codec)
	}
	if s.LastSeen != nil {
		proto.LastSeenUnix = s.LastSeen.Unix()
	}

	return proto
}

// FromProto converts protobuf SubStream to SubStream model
func (s *SubStream) FromProto(proto *shared.SubStream) error {
	if len(proto.Id) != 16 {
		return fmt.Errorf("invalid UUID bytes length for ID: expected 16, got %d", len(proto.Id))
	}
	if len(proto.ParentStreamId) != 16 {
		return fmt.Errorf("invalid UUID bytes length for ParentStreamID: expected 16, got %d", len(proto.ParentStreamId))
	}

	copy(s.ID[:], proto.Id)
	copy(s.ParentStreamID[:], proto.ParentStreamId)
	s.Name = proto.Name
	s.RtspUrl = proto.RtspUrl

	// Handle optional fields - convert zero values to nil pointers
	if proto.ResolutionW != 0 {
		s.ResolutionW = &proto.ResolutionW
	}
	if proto.ResolutionH != 0 {
		s.ResolutionH = &proto.ResolutionH
	}

	s.Codec = protoToCodec(proto.Codec)

	return nil
}

func codecToProtoCodec(codec stream.Codec) shared.Codec {
	switch codec {
	case stream.CodecH264:
		return shared.Codec_H264
	case stream.CodecH265, stream.CodecHEVC:
		return shared.Codec_H265
	case stream.CodecMJPEG:
		return shared.Codec_MJPEG
	default:
		return shared.Codec_UNKNOWN
	}
}

func protoToCodec(proto shared.Codec) *stream.Codec {
	switch proto {
	case shared.Codec_H264:
		return stream.CodecH264.Ptr()
	case shared.Codec_H265:
		return stream.CodecH265.Ptr()
	case shared.Codec_MJPEG:
		return stream.CodecMJPEG.Ptr()
	default:
		return nil

	}
}

func statusToProtoStatus(status SubStreamStatus) shared.SubStreamStatus {
	switch status {
	case SubStreamStatusOnline:
		return shared.SubStreamStatus_STATUS_ONLINE
	case SubStreamStatusOffline:
		return shared.SubStreamStatus_STATUS_OFFLINE
	default:
		return shared.SubStreamStatus_STATUS_UNKNOWN
	}
}

// ToStreamConfig converts Stream and SubStream to protobuf StreamConfig
// go2rtcStreamName should be in format: "{stream_name}_{substream_name}"
func (s *Stream) ToStreamConfig(subStream SubStream, go2rtcStreamName string) *shared.StreamConfig {
	config := &shared.StreamConfig{
		StreamId:         s.ID[:],
		StreamName:       s.Name,
		SubStreamId:      subStream.ID[:],
		SubStreamName:    subStream.Name,
		Go2RtcStreamName: go2rtcStreamName,
		Status:           statusToProtoStatus(subStream.Status),
	}

	if subStream.ResolutionW != nil {
		config.ResolutionW = *subStream.ResolutionW
	}
	if subStream.ResolutionH != nil {
		config.ResolutionH = *subStream.ResolutionH
	}
	if subStream.Codec != nil {
		config.Codec = codecToProtoCodec(*subStream.Codec)
	}

	return config
}
