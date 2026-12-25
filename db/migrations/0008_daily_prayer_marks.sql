-- One counted day per person and prayer, regardless of device or novena day.
CREATE TABLE prayer_daily_marks (
    prayer_id TEXT NOT NULL REFERENCES prayers(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    prayer_date TEXT NOT NULL,
    day_number INTEGER NOT NULL,
    PRIMARY KEY (prayer_id, user_id, prayer_date)
);
