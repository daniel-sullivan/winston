-- Add status tracking to sub_streams
ALTER TABLE sub_streams
    ADD COLUMN status TEXT NOT NULL DEFAULT 'unknown',
    ADD COLUMN last_seen TIMESTAMP WITH TIME ZONE;

-- Create recordings table
CREATE TABLE recordings (
    id UUID PRIMARY KEY DEFAULT uuidv7(),
    sub_stream_id UUID NOT NULL REFERENCES sub_streams(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_seconds INTEGER NOT NULL,
    file_path TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes for efficient queries
CREATE INDEX idx_recordings_sub_stream_id ON recordings(sub_stream_id);
CREATE INDEX idx_recordings_start_time ON recordings(start_time);
CREATE INDEX idx_recordings_end_time ON recordings(end_time);
