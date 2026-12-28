ALTER TABLE prayers ADD COLUMN has_variants INTEGER NOT NULL DEFAULT 0 CHECK (has_variants IN (0, 1));
