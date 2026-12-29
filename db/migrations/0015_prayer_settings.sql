-- NULL keeps the nightly reset enabled. A date starts carrying marks from that prayer day.
ALTER TABLE users ADD COLUMN keep_marks_from TEXT;
ALTER TABLE prayer_daily_marks ADD COLUMN cleared INTEGER NOT NULL DEFAULT 0;

CREATE VIEW current_prayer_marks AS
SELECT m.*, u.keep_marks_from
FROM prayer_daily_marks m JOIN users u ON u.uid = m.user_id
WHERE m.cleared = 0 AND m.prayer_date = (
    SELECT MAX(h.prayer_date) FROM prayer_daily_marks h
    WHERE h.user_id = m.user_id AND h.prayer_id = m.prayer_id
);
