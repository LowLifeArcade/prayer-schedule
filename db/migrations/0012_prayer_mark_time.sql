-- UTC milliseconds. Existing daily marks lack timing information.
ALTER TABLE prayer_daily_marks ADD COLUMN prayed_at INTEGER;
