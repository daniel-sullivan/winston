-- Drop recordings table and indexes
DROP INDEX IF EXISTS idx_recordings_end_time;
DROP INDEX IF EXISTS idx_recordings_start_time;
DROP INDEX IF EXISTS idx_recordings_sub_stream_id;
DROP TABLE IF EXISTS recordings;

-- Remove status tracking from sub_streams
ALTER TABLE sub_streams
    DROP COLUMN IF EXISTS last_seen,
    DROP COLUMN IF EXISTS status;
