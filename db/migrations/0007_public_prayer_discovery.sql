ALTER TABLE prayers ADD COLUMN description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 280);
ALTER TABLE prayers ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE prayers ADD COLUMN show_preview INTEGER NOT NULL DEFAULT 0 CHECK (show_preview IN (0, 1));

CREATE INDEX prayer_positions_by_prayer_user ON prayer_positions(prayer_id, user_id);
