CREATE TABLE prayer_collaborators (
    prayer_id TEXT NOT NULL REFERENCES prayers(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    PRIMARY KEY (prayer_id, user_id)
);
