-- NULL means finished. A draft remembers the owner's visibility choice for Create.
ALTER TABLE prayers ADD COLUMN draft_visibility TEXT
    CHECK (draft_visibility IS NULL OR (draft_visibility IN ('private', 'public') AND visibility = 'private'));
