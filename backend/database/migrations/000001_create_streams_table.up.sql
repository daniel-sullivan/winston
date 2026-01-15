CREATE TABLE streams (
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    name text NOT NULL
);

CREATE TABLE sub_streams (
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    parent_stream_id uuid NOT NULL ,
    name text NOT NULL ,
    rtsp_url text NOT NULL,
    resolution_w int,
    resolution_h int,
    codec varchar
);