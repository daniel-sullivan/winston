-- name: CreateRecording :one
INSERT INTO recordings (sub_stream_id, start_time, end_time, duration_seconds, file_path, file_size_bytes)
VALUES (sqlc.arg(sub_stream_id), sqlc.arg(start_time), sqlc.arg(end_time), sqlc.arg(duration_seconds), sqlc.arg(file_path), sqlc.arg(file_size_bytes))
RETURNING sqlc.embed(recordings);

-- name: GetRecordingsBySubStreamID :many
SELECT sqlc.embed(recordings)
FROM recordings
WHERE sub_stream_id = sqlc.arg(sub_stream_id)
ORDER BY start_time DESC;

-- name: GetRecordingsByStreamID :many
SELECT sqlc.embed(recordings)
FROM recordings
         INNER JOIN sub_streams ON recordings.sub_stream_id = sub_streams.id
WHERE sub_streams.parent_stream_id = sqlc.arg(stream_id)
ORDER BY start_time DESC;

-- name: UpdateRecording :exec
UPDATE recordings
SET end_time = sqlc.arg(end_time),
    duration_seconds = sqlc.arg(duration_seconds),
    file_size_bytes = sqlc.arg(file_size_bytes)
WHERE id = sqlc.arg(id);

-- name: DeleteRecording :exec
DELETE FROM recordings
WHERE id = sqlc.arg(id);

-- name: GetRecordingsOlderThan :many
SELECT sqlc.embed(recordings)
FROM recordings
WHERE start_time < sqlc.arg(cutoff_time)
ORDER BY start_time ASC;

-- name: DeleteRecordingsOlderThan :exec
DELETE FROM recordings
WHERE start_time < sqlc.arg(cutoff_time);

-- name: UpdateSubStreamStatus :exec
UPDATE sub_streams
SET status = sqlc.arg(status),
    last_seen = sqlc.arg(last_seen)
WHERE id = sqlc.arg(id);

-- name: GetSubStreamStatus :one
SELECT status, last_seen
FROM sub_streams
WHERE id = sqlc.arg(id);
