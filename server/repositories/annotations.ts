import type { Annotation } from '../../shared/prayer/annotations';

export function annotationStore(db: D1Database, id: string, day: number, uid: string) {
    return {
        accessible() {
            return db
                .prepare(
                    `SELECT 1 FROM prayers p WHERE p.id=? AND p.deleted_at IS NULL
            AND (p.draft_visibility IS NULL OR p.user_id=?)
            AND (p.visibility='public' OR EXISTS (SELECT 1 FROM prayer_positions WHERE prayer_id=p.id AND user_id=?))
            AND (?=1 OR EXISTS (SELECT 1 FROM prayer_days WHERE prayer_id=p.id AND day_number=?))`,
                )
                .bind(id, uid, uid, day, day)
                .first();
        },
        own() {
            return db
                .prepare(
                    'SELECT notes, revision FROM prayer_annotations WHERE prayer_id=? AND day_number=? AND user_id=?',
                )
                .bind(id, day, uid)
                .first<{ notes: string; revision: number }>();
        },
        async published() {
            const rows = await db
                .prepare(
                    `SELECT j.value AS note FROM prayer_annotations a, json_each(a.notes) j
            WHERE a.prayer_id=? AND a.day_number=? AND a.shared=1 AND a.user_id<>?
            AND json_extract(j.value,'$.shared')=1 AND json_array_length(j.value,'$.anchors')>0
            ORDER BY a.user_id,j.key LIMIT 201`,
                )
                .bind(id, day, uid)
                .all<{ note: string }>();
            return rows.results.map((row) => JSON.parse(row.note) as Annotation);
        },
        save(notes: Annotation[], revision: number) {
            const json = JSON.stringify(notes);
            const shared = Number(notes.some((note) => note.shared && note.anchors.length));
            if (!revision) {
                return db
                    .prepare(
                        'INSERT OR IGNORE INTO prayer_annotations(prayer_id,day_number,user_id,notes,shared) VALUES(?,?,?,?,?)',
                    )
                    .bind(id, day, uid, json, shared)
                    .run();
            }

            return db
                .prepare(
                    'UPDATE prayer_annotations SET notes=?, shared=?, revision=revision+1 WHERE prayer_id=? AND day_number=? AND user_id=? AND revision=?',
                )
                .bind(json, shared, id, day, uid, revision)
                .run();
        },
    };
}
