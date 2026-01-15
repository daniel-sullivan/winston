package database

import (
	"context"
	"winston/backend/database/models"

	"github.com/google/uuid"
)

// MutationHook is called after a successful stream/substream mutation
type MutationHook func()

// DatabaseWithHooks wraps DatabaseInterface and calls hooks after mutations
type DatabaseWithHooks struct {
	DatabaseInterface
	onStreamMutated MutationHook
}

// NewDatabaseWithHooks creates a database wrapper that calls hooks on mutations
func NewDatabaseWithHooks(db DatabaseInterface, onStreamMutated MutationHook) *DatabaseWithHooks {
	return &DatabaseWithHooks{
		DatabaseInterface: db,
		onStreamMutated:   onStreamMutated,
	}
}

// CreateStream creates a stream and triggers the mutation hook
func (d *DatabaseWithHooks) CreateStream(ctx context.Context, name string) (models.Stream, error) {
	result, err := d.DatabaseInterface.CreateStream(ctx, name)
	if err != nil {
		return result, err
	}

	if d.onStreamMutated != nil {
		d.onStreamMutated()
	}

	return result, nil
}

// UpdateStream updates a stream and triggers the mutation hook
func (d *DatabaseWithHooks) UpdateStream(ctx context.Context, id uuid.UUID, name string) (models.Stream, error) {
	result, err := d.DatabaseInterface.UpdateStream(ctx, id, name)
	if err != nil {
		return result, err
	}

	if d.onStreamMutated != nil {
		d.onStreamMutated()
	}

	return result, nil
}

// DeleteStream deletes a stream and triggers the mutation hook
func (d *DatabaseWithHooks) DeleteStream(ctx context.Context, id uuid.UUID) error {
	err := d.DatabaseInterface.DeleteStream(ctx, id)
	if err != nil {
		return err
	}

	if d.onStreamMutated != nil {
		d.onStreamMutated()
	}

	return nil
}

// CreateSubStream creates a substream and triggers the mutation hook
func (d *DatabaseWithHooks) CreateSubStream(ctx context.Context, parentStreamID uuid.UUID, name string, rtspURL string, resolutionW, resolutionH *int32, codec *string) (models.SubStream, error) {
	result, err := d.DatabaseInterface.CreateSubStream(ctx, parentStreamID, name, rtspURL, resolutionW, resolutionH, codec)
	if err != nil {
		return result, err
	}

	if d.onStreamMutated != nil {
		d.onStreamMutated()
	}

	return result, nil
}

// UpdateSubStream updates a substream and triggers the mutation hook
func (d *DatabaseWithHooks) UpdateSubStream(ctx context.Context, id uuid.UUID, name string, rtspURL string, resolutionW, resolutionH *int32, codec *string) (models.SubStream, error) {
	result, err := d.DatabaseInterface.UpdateSubStream(ctx, id, name, rtspURL, resolutionW, resolutionH, codec)
	if err != nil {
		return result, err
	}

	if d.onStreamMutated != nil {
		d.onStreamMutated()
	}

	return result, nil
}

// DeleteSubStream deletes a substream and triggers the mutation hook
func (d *DatabaseWithHooks) DeleteSubStream(ctx context.Context, id uuid.UUID) error {
	err := d.DatabaseInterface.DeleteSubStream(ctx, id)
	if err != nil {
		return err
	}

	if d.onStreamMutated != nil {
		d.onStreamMutated()
	}

	return nil
}
