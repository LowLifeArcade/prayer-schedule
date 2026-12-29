CREATE TABLE prayer_filters (
    user_id TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    id TEXT NOT NULL,
    definition TEXT NOT NULL,
    PRIMARY KEY (user_id, id)
);
