async function digest(value: string) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function allowContributorAttempt(db: D1Database, account: string, ip: string) {
    const ipHash = await digest(ip);
    // Count and reserve in one write so concurrent requests cannot overshoot the limit.
    const attempt = await db
        .prepare(
            `
        INSERT INTO contributor_attempts(account, ip_hash)
        SELECT ?1, ?2 WHERE
            (SELECT count(*) FROM contributor_attempts WHERE account = ?1 AND attempted_at > unixepoch()-60) < 5
        AND (SELECT count(*) FROM contributor_attempts WHERE account = ?1 AND attempted_at > unixepoch()-86400) < 20
        AND (SELECT count(*) FROM contributor_attempts WHERE ip_hash = ?2 AND attempted_at > unixepoch()-60) < 20
        AND (SELECT count(*) FROM contributor_attempts WHERE ip_hash = ?2 AND attempted_at > unixepoch()-86400) < 100
        RETURNING attempted_at`,
        )
        .bind(account, ipHash)
        .first();
    if (!attempt) {
        return false;
    }

    await db.batch([
        db.prepare('DELETE FROM contributor_attempts WHERE attempted_at <= unixepoch()-86400'),
        db.prepare('DELETE FROM contributor_invitations WHERE expires_at <= unixepoch()'),
    ]);
    return true;
}

export async function createInvitation(db: D1Database, prayerId: string, owner: string) {
    const token = crypto.randomUUID();
    const created = await db
        .prepare(
            `
        INSERT INTO contributor_invitations(token_hash, prayer_id)
        SELECT ?, id FROM prayers p WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        AND (SELECT count(*) FROM prayer_collaborators WHERE prayer_id = p.id)
          + (SELECT count(*) FROM contributor_invitations WHERE prayer_id = p.id AND expires_at > unixepoch()) < 10
        RETURNING expires_at`,
        )
        .bind(await digest(token), prayerId, owner)
        .first();
    return created ? token : null;
}

export async function acceptInvitation(db: D1Database, token: string, account: string) {
    const accepted = await db
        .prepare(
            `
        UPDATE contributor_invitations SET accepted_by = ?1
        WHERE token_hash = ?2 AND accepted_by IS NULL AND expires_at > unixepoch()
        AND EXISTS (SELECT 1 FROM prayers p WHERE p.id = contributor_invitations.prayer_id
            AND p.user_id <> ?1 AND p.deleted_at IS NULL)
        AND NOT EXISTS (SELECT 1 FROM prayer_collaborators c
            WHERE c.prayer_id = contributor_invitations.prayer_id AND c.user_id = ?1)
        AND (SELECT count(*) FROM prayer_collaborators c WHERE c.prayer_id = contributor_invitations.prayer_id) < 10
        RETURNING prayer_id`,
        )
        .bind(account, await digest(token))
        .first<{ prayer_id: string }>();
    return accepted?.prayer_id ?? null;
}

export async function revokeInvitations(db: D1Database, prayerId: string, owner: string) {
    await db
        .prepare(
            `
        DELETE FROM contributor_invitations WHERE prayer_id IN
        (SELECT id FROM prayers WHERE id = ? AND user_id = ? AND deleted_at IS NULL)
    `,
        )
        .bind(prayerId, owner)
        .run();
}
