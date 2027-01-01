import { acceptInvitation, allowContributorAttempt, createInvitation, revokeInvitations } from '../../server/repositories/contributor-invitations';
import { listCollaborators, removeCollaborator } from '../../server/repositories/collaborators';
import { D1PrayerWriteRepository } from '../../server/repositories/d1-prayer-write-repository';
import { PrayerNotFoundError, PrayerService } from '../../server/domain/prayer-service';
import { getSettings, saveNightlyReset, clearMarks } from '../../server/repositories/settings';
import { deleteFilter, listFilters, saveFilter } from '../../server/repositories/prayer-filters';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { recordProgress } from '../../server/repositories/d1-prayer-progress';
import { listPublicPrayers } from '../../server/repositories/public-prayers';
import { prayerDate } from '../../shared/prayer';

function setup() {
    const sql = new DatabaseSync(':memory:');

    for (const file of readdirSync('db/migrations')
        .filter((file) => file.endsWith('.sql'))
        .sort()) {
        sql.exec(readFileSync('db/migrations/' + file, 'utf8'));
    }

    sql.exec(`
            INSERT INTO users(uid, email) VALUES ('owner', 'owner@example.invalid');
            INSERT INTO prayers(id, title, preview, user_id) VALUES ('p', 'Novena', '', 'owner');
            INSERT INTO prayer_positions(user_id, prayer_id, pos) VALUES ('owner', 'p', 1);
            INSERT INTO prayer_days(prayer_id, day_number, body) VALUES ('p', 1, ''), ('p', 2, '');
        `);
    const db = {
        prepare(query: string) {
            const stmt = sql.prepare(query);
            // D1 accepts positional values for numbered parameters.
            return {
                run: () => stmt.run(),
                bind: (...args: (string | number)[]) => {
                    const values = query.includes('?1')
                        ? [Object.fromEntries(args.map((v, i) => ['?' + (i + 1), v]))]
                        : args;
                    return {
                        first: () => stmt.get(...values),
                        run: () => stmt.run(...values),
                        all: () => ({
                            results: stmt.all(...values),
                        }),
                    };
                },
            };
        },
        batch: (statements: { run(): unknown }[]) => statements.map((s) => ({
            success: true,
            meta: s.run(),
        })),
    } as unknown as D1Database;
    return {
        sql,
        db,
    };
}

it.each([
    [10, 1, 20],
    [52, 7, 104],
])('counts two people praying %i times at %i-day intervals', async (times, interval, expected) => {
    const { sql, db } = setup();
    try {
        sql.exec(`
            INSERT INTO users(uid, email) VALUES ('member', 'member@example.invalid');
            UPDATE prayers SET visibility = 'public';
            INSERT INTO prayer_bodies(prayer_id, body) VALUES ('p', 'Lord, hear us.');
        `);
        for (let day = 0; day < times; day++) {
            const date = new Date(Date.UTC(2025, 0, 1 + day * interval, 18));
            for (const user of ['owner', 'member']) {
                await recordProgress(db, user, 'p', 1, true, false, date);
                await recordProgress(db, user, 'p', 1, true, false, date);
            }
        }

        const [prayer] = await listPublicPrayers(db, 'member');
        expect(prayer?.prayerCount).toBe(expected);
    } finally {
        sql.close();
    }
});

// Exercise the actual migrations and write statements with an injected clock.
it('preserves past counts and novena progress across the cutoff and same-day undo', async () => {
    const { sql, db } = setup();
    try {
        const before = new Date('2026-11-01T09:59:59Z');
        const after = new Date('2026-11-01T10:00:00Z');

        function dates() {
            return sql
                .prepare('SELECT prayer_date FROM prayer_daily_marks ORDER BY prayer_date')
                .all()
                .map((r) => r.prayer_date);
        }

        function days() {
            return sql
                .prepare('SELECT day_number FROM prayer_progress ORDER BY day_number')
                .all()
                .map((r) => r.day_number);
        }

        await recordProgress(db, 'owner', 'p', 1, true, false, before);
        expect(dates()).toEqual([prayerDate(before)]);
        expect(dates()).not.toContain(prayerDate(after));
        await recordProgress(db, 'owner', 'p', 1, false, false, after);
        expect(days()).toEqual([1]);
        await recordProgress(db, 'owner', 'p', 2, true, false, after);
        await recordProgress(db, 'owner', 'p', 2, true, false, after);
        expect(dates()).toEqual(['2026-10-31', '2026-11-01']);
        expect(days()).toEqual([1, 2]);
        expect(sql.prepare('SELECT max(prayed_at) AS latest FROM prayer_daily_marks').get()?.latest).toBe(
            after.getTime(),
        );
        await recordProgress(db, 'owner', 'p', 2, false, false, after);
        expect(dates()).toEqual(['2026-10-31']);
        expect(days()).toEqual([1]);
        await recordProgress(db, 'owner', 'p', 1, false, true, after);
        expect(dates()).toEqual(['2026-10-31']);
        expect(days()).toEqual([]);
    } finally {
        sql.close();
    }
});

it('isolates saved filters by account even when IDs coincide', async () => {
    const { db, sql } = setup();
    sql.exec("INSERT INTO users(uid, email) VALUES ('other', 'other@example.invalid')");
    const filter = {
        id: crypto.randomUUID(),
        name: 'Morning',
        author: '',
        century: null,
        tags: ['morning'],
    };
    await saveFilter(db, 'owner', filter);
    expect(await listFilters(db, 'other')).toEqual([]);
    await saveFilter(db, 'other', filter);
    const edited = {
        ...filter,
        name: 'Morning prayers',
    };
    await saveFilter(db, 'owner', edited);
    expect(await listFilters(db, 'owner')).toEqual([edited]);
    await deleteFilter(db, 'owner', filter.id);
    expect(await listFilters(db, 'owner')).toEqual([]);
    expect(await listFilters(db, 'other')).toEqual([filter]);
    sql.close();
});

it('lists only public prayers created by the visible profile', async () => {
    const { sql, db } = setup();
    try {
        sql.exec(`
            INSERT INTO users(uid, email) VALUES ('other', 'other@example.invalid');
            UPDATE prayers SET visibility = 'public';
            INSERT INTO prayers(id, title, preview, user_id, visibility) VALUES
                ('q', 'Other prayer', '', 'other', 'public'),
                ('r', 'Private prayer', '', 'owner', 'private');
            INSERT INTO prayer_bodies(prayer_id, body) VALUES ('p', ''), ('q', ''), ('r', '');
        `);
        expect((await listPublicPrayers(db, 'other', 'owner')).map((item) => item.id)).toEqual(['p']);
        sql.exec("UPDATE users SET profile_private = 1 WHERE uid = 'owner'");
        expect(await listPublicPrayers(db, null, 'owner')).toEqual([]);
    } finally {
        sql.close();
    }
});

it('carries marks only when requested and preserves earlier history on manual reset', async () => {
    const { sql, db } = setup();
    try {
        sql.exec("UPDATE prayers SET visibility = 'public'; INSERT INTO prayer_bodies(prayer_id, body) VALUES ('p', 'Amen')");
        const before = new Date('2025-01-01T18:00Z');
        const after = new Date('2025-01-02T18:00Z');
        expect((await getSettings(db, 'owner')).nightlyReset).toBe(true);
        await recordProgress(db, 'owner', 'p', 1, true, false, before);
        expect((await listPublicPrayers(db, 'owner'))[0]?.isPrayed).toBe(false);
        await saveNightlyReset(db, 'owner', false, before);
        expect((await listPublicPrayers(db, 'owner'))[0]?.isPrayed).toBe(true);
        await recordProgress(db, 'owner', 'p', 1, false, false, after);
        expect((await listPublicPrayers(db, 'owner'))[0]?.isPrayed).toBe(false);
        await recordProgress(db, 'owner', 'p', 2, true, false, after);
        await clearMarks(db, 'owner', after);
        const [prayer] = await listPublicPrayers(db, 'owner');
        expect(prayer?.isPrayed).toBe(false);
        expect(prayer?.prayerCount).toBe(1);
        expect(sql.prepare('SELECT day_number FROM prayer_progress').all()).toEqual([
            {
                day_number: 1,
            },
        ]);
    } finally {
        sql.close();
    }
});

it.each([true, false])('limits contributor edits and enforces revocation (draft %s)', async (isDraft) => {
    const { db, sql } = setup();
    sql.exec("INSERT INTO users(uid, email) VALUES ('editor', 'editor@example.invalid'), ('other', 'other@example.invalid')");
    const service = new PrayerService(new D1PrayerWriteRepository(db), () => 'shared');
    const payload = {
        title: 'Prayer',
        body: 'Original',
        isDraft,
    };
    await service.create('owner', payload);
    await joinPrayer(db, 'shared');
    const position = sql.prepare("SELECT pos FROM prayer_positions WHERE user_id = 'editor' AND prayer_id = 'shared'");
    expect(position.get()?.pos).toBe(1000);
    expect(await createInvitation(db, 'shared', 'editor')).toBeNull();
    await removeCollaborator(db, 'shared', 'editor', 'editor');
    expect(await listCollaborators(db, 'shared', 'editor')).toBeNull();
    expect(await listCollaborators(db, 'shared', 'owner')).toHaveLength(1);
    await expect(service.update('p', 'editor', payload)).rejects.toThrow(PrayerNotFoundError);
    await service.update('shared', 'editor', {
        ...payload,
        body: 'Edited',
        days: [
            {
                dayNumber: 1,
                body: 'First',
            },
        ],
    });
    await expect(service.update('shared', 'editor', {
        ...payload,
        visibility: 'public',
        isDraft: false,
    })).rejects.toThrow(PrayerNotFoundError);
    await removeCollaborator(db, 'shared', 'owner', 'editor');
    expect(position.get()).toBeUndefined();
    await expect(service.update('shared', 'editor', payload)).rejects.toThrow(PrayerNotFoundError);
    expect(sql.prepare("SELECT body FROM prayer_bodies WHERE prayer_id = 'shared'").get()?.body).toBe('Edited');
    expect(sql.prepare("SELECT body FROM prayer_days WHERE prayer_id = 'shared'").get()?.body).toBe('First');
});

it('reports contributor access independently of public prayer list membership', async () => {
    const { sql, db } = setup();
    try {
        sql.exec(`
            INSERT INTO users(uid, email) VALUES ('editor', 'editor@example.invalid');
            UPDATE prayers SET visibility = 'public';
            INSERT INTO prayer_bodies(prayer_id, body) VALUES ('p', '');
        `);
        await joinPrayer(db, 'p');
        expect((await listPublicPrayers(db, 'editor'))[0]?.isAdded).toBe(true);
        sql.exec("DELETE FROM prayer_positions WHERE user_id = 'editor' AND prayer_id = 'p'");
        expect((await listPublicPrayers(db, 'editor'))[0]).toMatchObject({
            isCollaborator: true,
            isAdded: false,
        });
        expect((await listPublicPrayers(db, 'owner'))[0]?.isCollaborator).toBe(false);
        expect((await listPublicPrayers(db, null))[0]?.isCollaborator).toBe(false);

        sql.exec("INSERT INTO prayer_positions(user_id, prayer_id, pos) VALUES ('editor', 'p', 1)");
        expect((await listPublicPrayers(db, 'editor'))[0]).toMatchObject({
            isCollaborator: true,
            isAdded: true,
        });
        await removeCollaborator(db, 'p', 'owner', 'editor');
        expect((await listPublicPrayers(db, 'editor'))[0]).toMatchObject({
            isCollaborator: false,
            isAdded: true,
        });
    } finally {
        sql.close();
    }
});

it('shows contributor display names to the owner while respecting private profiles', async () => {
    const { sql, db } = setup();
    try {
        sql.exec(`INSERT INTO users(uid, email, name, profile_name)
            VALUES ('editor', 'editor@example.invalid', 'Account name', 'Display name')`);
        await joinPrayer(db, 'p');
        expect((await listCollaborators(db, 'p', 'owner'))?.[0]).toMatchObject({
            name: 'Display name',
            email: 'editor@example.invalid',
        });
        sql.exec("UPDATE users SET profile_name = NULL WHERE uid = 'editor'");
        expect((await listCollaborators(db, 'p', 'owner'))?.[0]?.name).toBe('Account name');
        sql.exec("UPDATE users SET profile_private = 1 WHERE uid = 'editor'");
        expect((await listCollaborators(db, 'p', 'owner'))?.[0]?.name).toBeNull();
    } finally {
        sql.close();
    }
});

async function joinPrayer(db: D1Database, id: string) {
    const token = await createInvitation(db, id, 'owner');
    expect(token).toBeTruthy();
    expect(await acceptInvitation(db, token!, 'editor')).toBe(id);
}

it('only accepts a valid invitation once, even after removal', async () => {
    const { db, sql } = setup();
    try {
        sql.exec("INSERT INTO users(uid, email) VALUES ('editor', 'editor@example.invalid')");
        const token = await createInvitation(db, 'p', 'owner');
        expect(await acceptInvitation(db, token!, 'owner')).toBeNull();
        expect(await acceptInvitation(db, token!, 'editor')).toBe('p');
        await removeCollaborator(db, 'p', 'owner', 'editor');
        expect(await acceptInvitation(db, token!, 'editor')).toBeNull();
        const expired = await createInvitation(db, 'p', 'owner');
        sql.exec('UPDATE contributor_invitations SET expires_at = unixepoch()');
        expect(await acceptInvitation(db, expired!, 'editor')).toBeNull();
        const revoked = await createInvitation(db, 'p', 'owner');
        await revokeInvitations(db, 'p', 'owner');
        expect(await acceptInvitation(db, revoked!, 'editor')).toBeNull();
        expect(await listCollaborators(db, 'p', 'owner')).toEqual([]);
    } finally {
        sql.close();
    }
});

it('reserves at most ten places across active links and contributors', async () => {
    const { db, sql } = setup();
    try {
        sql.exec("INSERT INTO users(uid, email) VALUES ('editor', 'editor@example.invalid')");
        await joinPrayer(db, 'p');
        for (let i = 0; i < 9; i++) {
            expect(await createInvitation(db, 'p', 'owner')).toBeTruthy();
        }

        expect(await createInvitation(db, 'p', 'owner')).toBeNull();
        await revokeInvitations(db, 'p', 'owner');
        expect(await createInvitation(db, 'p', 'owner')).toBeTruthy();
        expect(await listCollaborators(db, 'p', 'owner')).toHaveLength(1);
    } finally {
        sql.close();
    }
});

it('limits invitation attempts across accounts, addresses and rolling time windows', async () => {
    const { db, sql } = setup();
    try {
        for (let minute = 0; minute < 4; minute++) {
            for (let i = 0; i < 5; i++) {
                expect(await allowContributorAttempt(db, 'owner', 'ip')).toBe(true);
            }

            expect(await allowContributorAttempt(db, 'owner', 'different')).toBe(false);
            sql.exec('UPDATE contributor_attempts SET attempted_at = attempted_at - 61');
        }

        expect(await allowContributorAttempt(db, 'owner', 'ip')).toBe(false);
        for (let i = 0; i < 20; i++) {
            expect(await allowContributorAttempt(db, String(i), 'ip')).toBe(true);
        }

        expect(await allowContributorAttempt(db, 'other', 'ip')).toBe(false);
        sql.exec('UPDATE contributor_attempts SET attempted_at = attempted_at - 86400');
        expect(await allowContributorAttempt(db, 'owner', 'ip')).toBe(true);
    } finally {
        sql.close();
    }
});

it('keeps an existing list entry and restores its settings on a later invitation', async () => {
    const { db, sql } = setup();
    try {
        sql.exec(`
            INSERT INTO users(uid, email) VALUES ('editor', 'editor@example.invalid');
            INSERT INTO prayer_positions(user_id, prayer_id, pos, tile_size) VALUES ('editor', 'p', 42, '2x2');
        `);
        const positions = sql.prepare("SELECT pos, tile_size FROM prayer_positions WHERE user_id = 'editor'");
        const original = positions.all();
        await joinPrayer(db, 'p');
        expect(positions.all()).toEqual(original);
        await removeCollaborator(db, 'p', 'owner', 'editor');
        expect(positions.all()).toEqual([]);
        await joinPrayer(db, 'p');
        expect(positions.all()).toEqual(original);
    } finally {
        sql.close();
    }
});
