-- name: GetStreams :many
SELECT
    streams.id,
    streams.name,
    COALESCE(
        json_agg(
            json_build_object(
                'id', sub_streams.id,
                'parent_stream_id', sub_streams.parent_stream_id,
                'name', sub_streams.name,
                'rtsp_url', sub_streams.rtsp_url,
                'resolution_w', sub_streams.resolution_w,
                'resolution_h', sub_streams.resolution_h,
                'codec', sub_streams.codec
            )
        ) FILTER (WHERE sub_streams.id IS NOT NULL),
        '[]'
    )::json AS sub_streams
FROM streams
LEFT JOIN sub_streams ON streams.id = sub_streams.parent_stream_id
GROUP BY streams.id
ORDER BY streams.id;

-- name: GetSubStreams :many
SELECT sqlc.embed(sub_streams)
FROM sub_streams
ORDER BY sub_streams.parent_stream_id, sub_streams.id;

-- name: GetSubStreamsByParentID :many
SELECT sqlc.embed(sub_streams)
FROM sub_streams
WHERE sub_streams.parent_stream_id = sqlc.arg(parent_stream_id)
ORDER BY sub_streams.id;

-- name: CreateStream :one
INSERT INTO streams (name)
VALUES (sqlc.arg(name)) RETURNING sqlc.embed(streams);

-- name: GetStream :one
SELECT
    sqlc.embed(streams)
FROM streams
WHERE streams.id = sqlc.arg(id);

-- name: DeleteStream :exec
DELETE FROM streams
WHERE id = sqlc.arg(id);

-- name: UpdateStream :one
UPDATE streams
SET name = sqlc.arg(name)
WHERE id = sqlc.arg(id)
RETURNING sqlc.embed(streams);

-- name: CreateSubStream :one
INSERT INTO sub_streams (parent_stream_id, name, rtsp_url, resolution_h, resolution_w, codec)
VALUES (sqlc.arg(parent_stream_id), sqlc.arg(name), sqlc.arg(rtsp_url), sqlc.arg(resolution_h), sqlc.arg(resolution_w), sqlc.arg(codec)) RETURNING sqlc.embed(sub_streams);

-- name: UpdateSubStream :one
UPDATE sub_streams
SET name = sqlc.arg(name),
    rtsp_url = sqlc.arg(rtsp_url),
    resolution_h = sqlc.arg(resolution_h),
    resolution_w = sqlc.arg(resolution_w),
    codec = sqlc.arg(codec)
WHERE id = sqlc.arg(id)
RETURNING sqlc.embed(sub_streams);

-- name: DeleteSubStream :exec
DELETE FROM sub_streams
WHERE id = sqlc.arg(id);
