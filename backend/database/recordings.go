package database

import (
	"context"
	"time"
	"winston/backend/database/generated"
	"winston/backend/database/models"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type RecordingsInterface interface {
	CreateRecording(ctx context.Context, subStreamID uuid.UUID, startTime, endTime time.Time, durationSeconds int, filePath string, fileSizeBytes int64) (models.Recording, error)
	UpdateRecording(ctx context.Context, id uuid.UUID, endTime time.Time, durationSeconds int, fileSizeBytes int64) error
	GetRecordingsBySubStreamID(ctx context.Context, subStreamID uuid.UUID) ([]models.Recording, error)
	GetRecordingsByStreamID(ctx context.Context, streamID uuid.UUID) ([]models.Recording, error)
	DeleteRecording(ctx context.Context, id uuid.UUID) error
	GetRecordingsOlderThan(ctx context.Context, cutoffTime time.Time) ([]models.Recording, error)
	DeleteRecordingsOlderThan(ctx context.Context, cutoffTime time.Time) error
	UpdateSubStreamStatus(ctx context.Context, id uuid.UUID, status models.SubStreamStatus, lastSeen time.Time) error
	GetSubStreamStatus(ctx context.Context, id uuid.UUID) (models.SubStreamStatus, *time.Time, error)
}

// Recording conversion helpers
func recordingFromGenerated(r generated.Recording) models.Recording {
	return models.Recording{
		ID:              pgtypeToUUID(r.ID),
		SubStreamID:     pgtypeToUUID(r.SubStreamID),
		StartTime:       r.StartTime.Time,
		EndTime:         r.EndTime.Time,
		DurationSeconds: int(r.DurationSeconds),
		FilePath:        r.FilePath,
		FileSizeBytes:   r.FileSizeBytes,
		CreatedAt:       r.CreatedAt.Time,
	}
}

func timeToPgtype(t time.Time) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: t, Valid: true}
}

func (d *Database) CreateRecording(ctx context.Context, subStreamID uuid.UUID, startTime, endTime time.Time, durationSeconds int, filePath string, fileSizeBytes int64) (models.Recording, error) {
	row, err := d.db.CreateRecording(ctx, generated.CreateRecordingParams{
		SubStreamID:     uuidToPgtype(subStreamID),
		StartTime:       timeToPgtype(startTime),
		EndTime:         timeToPgtype(endTime),
		DurationSeconds: int32(durationSeconds),
		FilePath:        filePath,
		FileSizeBytes:   fileSizeBytes,
	})
	if err != nil {
		return models.Recording{}, err
	}
	return recordingFromGenerated(row.Recording), nil
}

func (d *Database) UpdateRecording(ctx context.Context, id uuid.UUID, endTime time.Time, durationSeconds int, fileSizeBytes int64) error {
	return d.db.UpdateRecording(ctx, generated.UpdateRecordingParams{
		ID:              uuidToPgtype(id),
		EndTime:         timeToPgtype(endTime),
		DurationSeconds: int32(durationSeconds),
		FileSizeBytes:   fileSizeBytes,
	})
}

func (d *Database) GetRecordingsBySubStreamID(ctx context.Context, subStreamID uuid.UUID) ([]models.Recording, error) {
	rows, err := d.db.GetRecordingsBySubStreamID(ctx, uuidToPgtype(subStreamID))
	if err != nil {
		return nil, err
	}

	result := make([]models.Recording, len(rows))
	for i, row := range rows {
		result[i] = recordingFromGenerated(row.Recording)
	}
	return result, nil
}

func (d *Database) GetRecordingsByStreamID(ctx context.Context, streamID uuid.UUID) ([]models.Recording, error) {
	rows, err := d.db.GetRecordingsByStreamID(ctx, uuidToPgtype(streamID))
	if err != nil {
		return nil, err
	}

	result := make([]models.Recording, len(rows))
	for i, row := range rows {
		result[i] = recordingFromGenerated(row.Recording)
	}
	return result, nil
}

func (d *Database) DeleteRecording(ctx context.Context, id uuid.UUID) error {
	return d.db.DeleteRecording(ctx, uuidToPgtype(id))
}

func (d *Database) GetRecordingsOlderThan(ctx context.Context, cutoffTime time.Time) ([]models.Recording, error) {
	rows, err := d.db.GetRecordingsOlderThan(ctx, timeToPgtype(cutoffTime))
	if err != nil {
		return nil, err
	}

	result := make([]models.Recording, len(rows))
	for i, row := range rows {
		result[i] = recordingFromGenerated(row.Recording)
	}
	return result, nil
}

func (d *Database) DeleteRecordingsOlderThan(ctx context.Context, cutoffTime time.Time) error {
	return d.db.DeleteRecordingsOlderThan(ctx, timeToPgtype(cutoffTime))
}

func (d *Database) UpdateSubStreamStatus(ctx context.Context, id uuid.UUID, status models.SubStreamStatus, lastSeen time.Time) error {
	return d.db.UpdateSubStreamStatus(ctx, generated.UpdateSubStreamStatusParams{
		ID:       uuidToPgtype(id),
		Status:   string(status),
		LastSeen: timeToPgtype(lastSeen),
	})
}

func (d *Database) GetSubStreamStatus(ctx context.Context, id uuid.UUID) (models.SubStreamStatus, *time.Time, error) {
	row, err := d.db.GetSubStreamStatus(ctx, uuidToPgtype(id))
	if err != nil {
		return models.SubStreamStatusUnknown, nil, err
	}

	var lastSeen *time.Time
	if row.LastSeen.Valid {
		lastSeen = &row.LastSeen.Time
	}

	return models.SubStreamStatus(row.Status), lastSeen, nil
}
