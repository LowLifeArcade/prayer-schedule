ALTER TABLE prayers ADD COLUMN author TEXT NOT NULL DEFAULT '';
ALTER TABLE prayers ADD COLUMN century INTEGER;
ALTER TABLE prayers ADD COLUMN attribution TEXT NOT NULL DEFAULT '';
ALTER TABLE prayers ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE prayers ADD COLUMN show_description INTEGER NOT NULL DEFAULT 1;
-- Preserve the old implicit excerpt on existing listings.
UPDATE prayers SET show_preview = 1 WHERE description = '';
-- NULL follows the creator. An empty array explicitly hides all tags.
ALTER TABLE prayer_positions ADD COLUMN personal_tags TEXT;
CREATE INDEX prayer_history ON prayer_daily_marks(user_id, prayer_date DESC, prayer_id);
