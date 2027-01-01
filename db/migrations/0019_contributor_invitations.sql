CREATE TABLE contributor_invitations (
    token_hash TEXT PRIMARY KEY,
    prayer_id TEXT NOT NULL REFERENCES prayers(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL DEFAULT (unixepoch() + 86400),
    accepted_by TEXT
);
CREATE INDEX contributor_invitation_prayer ON contributor_invitations(prayer_id);
CREATE INDEX contributor_invitation_expiry ON contributor_invitations(expires_at);

-- Claiming a link and granting access must succeed or fail in the same statement.
CREATE TRIGGER grant_contributor_access AFTER UPDATE OF accepted_by ON contributor_invitations
WHEN OLD.accepted_by IS NULL AND NEW.accepted_by IS NOT NULL
BEGIN
    INSERT INTO prayer_collaborators(prayer_id, user_id) VALUES (NEW.prayer_id, NEW.accepted_by);
    DELETE FROM contributor_invitations WHERE token_hash = NEW.token_hash;
END;

CREATE TABLE contributor_attempts (
    account TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    attempted_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX contributor_account_time ON contributor_attempts(account, attempted_at);
CREATE INDEX contributor_ip_time ON contributor_attempts(ip_hash, attempted_at);
CREATE INDEX contributor_attempt_time ON contributor_attempts(attempted_at);
