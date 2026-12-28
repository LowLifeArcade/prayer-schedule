import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { recordProgress } from '../../server/repositories/d1-prayer-progress';
import { prayerDate } from '../../shared/prayer';

// Exercise the actual migrations and write statements with an injected clock.
it('preserves past counts and novena progress across the cutoff and same-day undo', async () => {
    const sql = new DatabaseSync(':memory:');
    try {
        for (const file of readdirSync('db/migrations').filter((file) => file.endsWith('.sql')).sort()) {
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
                return { bind: (...args: (string | number)[]) => {
                    const values = query.includes('?1') ? [Object.fromEntries(args.map((v, i) => ['?' + (i + 1), v]))] : args;
                    return { first: () => stmt.get(...values), run: () => stmt.run(...values) };
                } };
            },
            batch: (statements: { run(): unknown }[]) => statements.map((s) => s.run()),
        } as unknown as D1Database;
        const before = new Date('2026-11-01T09:59:59Z');
        const after = new Date('2026-11-01T10:00:00Z');

        function dates() {
            return sql.prepare('SELECT prayer_date FROM prayer_daily_marks ORDER BY prayer_date').all().map((r) => r.prayer_date);
        }

        function days() {
            return sql.prepare('SELECT day_number FROM prayer_progress ORDER BY day_number').all().map((r) => r.day_number);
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
        expect(sql.prepare('SELECT max(prayed_at) AS latest FROM prayer_daily_marks').get()?.latest).toBe(after.getTime());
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
