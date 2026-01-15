package database

import (
	"context"
	"encoding/json"
	"time"
	"winston/backend/database/generated"
	"winston/backend/database/models"
	"winston/backend/winston/stream"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type StreamsInterface interface {
	CreateStream(ctx context.Context, name string) (models.Stream, error)
	DeleteStream(ctx context.Context, id uuid.UUID) error
	UpdateStream(ctx context.Context, id uuid.UUID, name string) (models.Stream, error)
	GetStreams(ctx context.Context) ([]models.Stream, error)
	GetStream(ctx context.Context, id uuid.UUID) (models.Stream, error)
	CreateSubStream(ctx context.Context, parentStreamID uuid.UUID, name string, rtspURL string, resolutionW, resolutionH *int32, codec *string) (models.SubStream, error)
	DeleteSubStream(ctx context.Context, id uuid.UUID) error
	UpdateSubStream(ctx context.Context, id uuid.UUID, name string, rtspURL string, resolutionW, resolutionH *int32, codec *string) (models.SubStream, error)
	GetSubStreams(ctx context.Context) ([]models.SubStream, error)
	GetSubStreamsByParentID(ctx context.Context, parentStreamID uuid.UUID) ([]models.SubStream, error)
}

// UUID conversion helpers
func uuidToPgtype(id uuid.UUID) pgtype.UUID {
	return pgtype.UUID{Bytes: id, Valid: true}
}

func pgtypeToUUID(id pgtype.UUID) uuid.UUID {
	if !id.Valid {
		return uuid.Nil
	}
	return id.Bytes
}

func int32ToPgtype(i *int32) pgtype.Int4 {
	if i == nil {
		return pgtype.Int4{Valid: false}
	}
	return pgtype.Int4{Int32: *i, Valid: true}
}

func stringToPgtype(s *string) pgtype.Text {
	if s == nil {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: *s, Valid: true}
}

// Stream conversion helpers
func streamFromGenerated(s generated.Stream) models.Stream {
	return models.Stream{
		ID:   pgtypeToUUID(s.ID),
		Name: s.Name,
	}
}

func subStreamFromGenerated(s generated.SubStream) models.SubStream {
	var lastSeen *time.Time
	if s.LastSeen.Valid {
		lastSeen = &s.LastSeen.Time
	}

	return models.SubStream{
		ID:             pgtypeToUUID(s.ID),
		ParentStreamID: pgtypeToUUID(s.ParentStreamID),
		Name:           s.Name,
		RtspUrl:        s.RtspUrl,
		ResolutionW:    s.ResolutionW,
		ResolutionH:    s.ResolutionH,
		Codec:          (*stream.Codec)(s.Codec),
		Status:         models.SubStreamStatus(s.Status),
		LastSeen:       lastSeen,
	}
}

// subStreamJSON is used for parsing JSON aggregated sub-streams from GetStreams
type subStreamJSON struct {
	ID             uuid.UUID  `json:"id"`
	ParentStreamID uuid.UUID  `json:"parent_stream_id"`
	Name           string     `json:"name"`
	RtspUrl        string     `json:"rtsp_url"`
	ResolutionW    *int32     `json:"resolution_w"`
	ResolutionH    *int32     `json:"resolution_h"`
	Codec          *string    `json:"codec"`
	Status         string     `json:"status"`
	LastSeen       *time.Time `json:"last_seen"`
}

func substreamFromJSON(s subStreamJSON) models.SubStream {
	var codec *stream.Codec
	if s.Codec != nil {
		c := stream.Codec(*s.Codec)
		codec = &c
	}
	return models.SubStream{
		ID:             s.ID,
		ParentStreamID: s.ParentStreamID,
		Name:           s.Name,
		RtspUrl:        s.RtspUrl,
		ResolutionW:    s.ResolutionW,
		ResolutionH:    s.ResolutionH,
		Codec:          codec,
		Status:         models.SubStreamStatus(s.Status),
		LastSeen:       s.LastSeen,
	}
}

func (d *Database) CreateStream(ctx context.Context, name string) (models.Stream, error) {
	row, err := d.db.CreateStream(ctx, name)
	if err != nil {
		return models.Stream{}, err
	}
	return streamFromGenerated(row.Stream), nil
}

func (d *Database) DeleteStream(ctx context.Context, id uuid.UUID) error {
	return d.db.DeleteStream(ctx, uuidToPgtype(id))
}

func (d *Database) UpdateStream(ctx context.Context, id uuid.UUID, name string) (models.Stream, error) {
	row, err := d.db.UpdateStream(ctx, generated.UpdateStreamParams{
		ID:   uuidToPgtype(id),
		Name: name,
	})
	if err != nil {
		return models.Stream{}, err
	}
	return streamFromGenerated(row.Stream), nil
}

func (d *Database) GetStreams(ctx context.Context) ([]models.Stream, error) {
	rows, err := d.db.GetStreams(ctx)
	if err != nil {
		return nil, err
	}

	result := make([]models.Stream, 0, len(rows))
	for _, row := range rows {
		var subStreamsJSON []subStreamJSON
		if err := json.Unmarshal(row.SubStreams, &subStreamsJSON); err != nil {
			return nil, err
		}

		subStreams := make([]models.SubStream, len(subStreamsJSON))
		for i, s := range subStreamsJSON {
			subStreams[i] = substreamFromJSON(s)
		}

		result = append(result, models.Stream{
			ID:         pgtypeToUUID(row.ID),
			Name:       row.Name,
			SubStreams: subStreams,
		})
	}

	return result, nil
}

func (d *Database) GetStream(ctx context.Context, id uuid.UUID) (models.Stream, error) {
	row, err := d.db.GetStream(ctx, uuidToPgtype(id))
	if err != nil {
		return models.Stream{}, err
	}
	return streamFromGenerated(row.Stream), nil
}

func (d *Database) CreateSubStream(ctx context.Context, parentStreamID uuid.UUID, name string, rtspURL string, resolutionW, resolutionH *int32, codec *string) (models.SubStream, error) {
	row, err := d.db.CreateSubStream(ctx, generated.CreateSubStreamParams{
		ParentStreamID: uuidToPgtype(parentStreamID),
		Name:           name,
		RtspUrl:        rtspURL,
		ResolutionW:    resolutionW,
		ResolutionH:    resolutionH,
		Codec:          codec,
	})
	if err != nil {
		return models.SubStream{}, err
	}
	return subStreamFromGenerated(row.SubStream), nil
}

func (d *Database) DeleteSubStream(ctx context.Context, id uuid.UUID) error {
	return d.db.DeleteSubStream(ctx, uuidToPgtype(id))
}

func (d *Database) UpdateSubStream(ctx context.Context, id uuid.UUID, name string, rtspURL string, resolutionW, resolutionH *int32, codec *string) (models.SubStream, error) {
	row, err := d.db.UpdateSubStream(ctx, generated.UpdateSubStreamParams{
		ID:          uuidToPgtype(id),
		Name:        name,
		RtspUrl:     rtspURL,
		ResolutionW: resolutionW,
		ResolutionH: resolutionH,
		Codec:       codec,
	})
	if err != nil {
		return models.SubStream{}, err
	}
	return subStreamFromGenerated(row.SubStream), nil
}

func (d *Database) GetSubStreams(ctx context.Context) ([]models.SubStream, error) {
	rows, err := d.db.GetSubStreams(ctx)
	if err != nil {
		return nil, err
	}

	result := make([]models.SubStream, len(rows))
	for i, row := range rows {
		result[i] = subStreamFromGenerated(row.SubStream)
	}
	return result, nil
}

func (d *Database) GetSubStreamsByParentID(ctx context.Context, parentStreamID uuid.UUID) ([]models.SubStream, error) {
	rows, err := d.db.GetSubStreamsByParentID(ctx, uuidToPgtype(parentStreamID))
	if err != nil {
		return nil, err
	}

	result := make([]models.SubStream, len(rows))
	for i, row := range rows {
		result[i] = subStreamFromGenerated(row.SubStream)
	}
	return result, nil
}
