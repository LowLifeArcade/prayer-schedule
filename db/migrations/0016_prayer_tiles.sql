ALTER TABLE prayer_positions ADD COLUMN tile_size TEXT NOT NULL DEFAULT '1x1'
    CHECK (tile_size IN ('1x1', '1x2', '2x1', '2x2'));
ALTER TABLE prayer_positions ADD COLUMN marker_color TEXT;

CREATE TABLE removed_prayer_positions (
    user_id TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    prayer_id TEXT NOT NULL REFERENCES prayers(id) ON DELETE CASCADE,
    list_name TEXT NOT NULL,
    pos INTEGER NOT NULL,
    tile_size TEXT NOT NULL,
    marker_color TEXT,
    personal_tags TEXT,
    PRIMARY KEY (user_id, list_name, prayer_id)
);

CREATE TRIGGER remember_removed_prayer AFTER DELETE ON prayer_positions
BEGIN
    INSERT OR REPLACE INTO removed_prayer_positions
    VALUES (OLD.user_id, OLD.prayer_id, OLD.list_name, OLD.pos, OLD.tile_size, OLD.marker_color, OLD.personal_tags);
END;

CREATE TRIGGER forget_restored_prayer AFTER INSERT ON prayer_positions
BEGIN
    DELETE FROM removed_prayer_positions
    WHERE user_id = NEW.user_id AND list_name = NEW.list_name AND prayer_id = NEW.prayer_id;
END;
