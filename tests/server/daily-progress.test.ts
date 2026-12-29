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
        batch: (statements: { run(): unknown }[]) => statements.map((s) => s.run()),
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
