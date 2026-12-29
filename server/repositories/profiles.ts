import { uniqueTags } from '../../shared/profile-tags';
import { removedPhoto, type ProfileEdit } from '~~/shared/profile';

export function readProfile(db: D1Database, uid: string, editing: true): Promise<ProfileEdit>;
export function readProfile(db: D1Database, uid: string): Promise<(ProfileEdit & { memberSince: string }) | { private: true }>;
export async function readProfile(db: D1Database, uid: string, editing = false) {
    const row = await db.prepare(`
        SELECT profile_private AS hidden, coalesce(profile_name, name, '') AS name,
               profile_picture AS picture, avatar_url AS avatar, profile_bio AS bio, profile_tags AS tags,
               date(created_at, 'unixepoch') AS memberSince
        FROM users WHERE uid = ?
    `).bind(uid).first<{ hidden: number; memberSince: string; name: string; picture: string | null; avatar: string | null; bio: string; tags: string }>();
    if (!row) {
        throw createError({
            statusCode: 404,
            statusMessage: 'Profile not found',
        });
    }

    if (!editing && row.hidden) {
        return {
            private: true,
        } as const;
    }

    const editablePicture = row.picture === '' ? removedPhoto : row.picture ?? '';
    const profile = {
        private: Boolean(row.hidden),
        name: row.name,
        bio: row.bio,
        tags: uniqueTags(JSON.parse(row.tags) as string[]),
        picture: editing ? editablePicture : row.picture ?? row.avatar ?? '',
    };
    if (editing) {
        return profile;
    }

    return {
        ...profile,
        memberSince: row.memberSince,
    };
}

export async function saveProfile(db: D1Database, uid: string, profile: ProfileEdit) {
    const result = await db.prepare(`
        UPDATE users SET profile_private = ?, profile_name = ?, profile_picture = ?, profile_bio = ?, profile_tags = ?
        WHERE uid = ?
    `).bind(Number(profile.private), profile.name, profile.picture === removedPhoto ? '' : profile.picture || null, profile.bio, JSON.stringify(profile.tags), uid).run();
    if (!result.meta.changes) {
        throw createError({
            statusCode: 404,
            statusMessage: 'Profile not found',
        });
    }
}

export async function suggestedTags(db: D1Database, query: string) {
    const { results } = await db.prepare(`
        SELECT t.value AS label FROM users u, json_each(u.profile_tags) t
        WHERE u.profile_private = 0 AND instr(lower(t.value), lower(?)) > 0
        GROUP BY t.value COLLATE NOCASE ORDER BY count(*) DESC, label COLLATE NOCASE LIMIT 24
    `).bind(query.slice(0, 32)).all<{ label: string }>();
    return uniqueTags(results.map(({ label }) => label));
}

export async function publicPhoto(db: D1Database, uid: string) {
    return db.prepare(`
        SELECT profile_picture FROM users WHERE uid = ? AND profile_private = 0
    `).bind(uid).first<string>('profile_picture');
}
