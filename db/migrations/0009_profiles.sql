ALTER TABLE users ADD COLUMN profile_private INTEGER NOT NULL DEFAULT 0 CHECK (profile_private IN (0, 1));
ALTER TABLE users ADD COLUMN profile_name TEXT;
ALTER TABLE users ADD COLUMN profile_picture TEXT;
ALTER TABLE users ADD COLUMN profile_bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN profile_tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(profile_tags));
