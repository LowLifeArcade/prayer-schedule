import type { Annotation, Anchor } from '../../shared/prayer/annotations';

function validAnchor(anchor: Anchor) {
    return (
        anchor &&
        typeof anchor.block === 'string' &&
        anchor.block.length <= 256 &&
        Number.isSafeInteger(anchor.offset) &&
        anchor.offset >= 0 &&
        typeof anchor.before === 'string' &&
        typeof anchor.after === 'string' &&
        anchor.before.length <= 40 &&
        anchor.after.length <= 40 &&
        Boolean(anchor.before || anchor.after)
    );
}

export function validNotes(notes: unknown): notes is Annotation[] {
    if (!Array.isArray(notes) || notes.length > 200) {
        return false;
    }

    const ids = new Set<string>();
    return notes.every(function validNote(note: Annotation) {
        if (!note || typeof note.id !== 'string' || !/^[a-f0-9-]{36}$/.test(note.id) || ids.has(note.id)) {
            return false;
        }

        ids.add(note.id);
        return (
            typeof note.body === 'string' &&
            note.body.length <= 5000 &&
            typeof note.shared === 'boolean' &&
            Array.isArray(note.anchors) &&
            note.anchors.length <= 30 &&
            note.anchors.every(validAnchor)
        );
    });
}
