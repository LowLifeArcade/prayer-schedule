CREATE TABLE prayer_annotations (
    prayer_id TEXT NOT NULL REFERENCES prayers(id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    revision INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL,
    shared INTEGER NOT NULL,
    PRIMARY KEY (prayer_id, day_number, user_id)
);
CREATE INDEX shared_annotations ON prayer_annotations(prayer_id, day_number) WHERE shared = 1;
