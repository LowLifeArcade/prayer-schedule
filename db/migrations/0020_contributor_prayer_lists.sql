-- Grant access and add the prayer in the same transaction as invitation acceptance.
CREATE TRIGGER add_contributor_prayer AFTER INSERT ON prayer_collaborators
WHEN NOT EXISTS (
    SELECT 1 FROM prayer_positions
    WHERE user_id = NEW.user_id AND prayer_id = NEW.prayer_id AND list_name = 'default'
)
BEGIN
    INSERT INTO prayer_positions (user_id, prayer_id, list_name, pos, tile_size, marker_color, personal_tags)
    SELECT NEW.user_id, NEW.prayer_id, 'default',
        CASE
            WHEN saved.pos IS NULL THEN (
                SELECT coalesce(max(pos), 0) + 1000 FROM prayer_positions
                WHERE user_id = NEW.user_id AND list_name = 'default'
            )
            WHEN EXISTS (
                SELECT 1 FROM prayer_positions
                WHERE user_id = NEW.user_id AND list_name = 'default' AND pos = saved.pos
            ) THEN (saved.pos + (
                SELECT coalesce(max(pos), saved.pos - 1000) FROM prayer_positions
                WHERE user_id = NEW.user_id AND list_name = 'default' AND pos < saved.pos
            )) / 2.0
            ELSE saved.pos
        END,
        coalesce(saved.tile_size, '1x1'), saved.marker_color, saved.personal_tags
    FROM (SELECT 1) LEFT JOIN removed_prayer_positions saved
        ON saved.user_id = NEW.user_id AND saved.prayer_id = NEW.prayer_id AND saved.list_name = 'default';
END;

-- A list entry also grants read access. Revoking a private share must remove that grant.
CREATE TRIGGER remove_private_contributor_prayer AFTER DELETE ON prayer_collaborators
WHEN EXISTS (SELECT 1 FROM prayers WHERE id = OLD.prayer_id AND visibility = 'private')
BEGIN
    DELETE FROM prayer_positions WHERE user_id = OLD.user_id AND prayer_id = OLD.prayer_id;
END;
