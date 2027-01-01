import type { PrayerSummary, PublicPrayerSummary } from './types';

export function showPublicPrayerEdit(prayer: Pick<PublicPrayerSummary, 'isOwner' | 'isCollaborator' | 'isAdded'>) {
    return prayer.isOwner || (prayer.isCollaborator && prayer.isAdded);
}

type ListPrayer = Pick<PrayerSummary, 'id' | 'pos' | 'isDraft' | 'isPrayed' | 'prayedAt'>;

export function orderedPrayers<T extends ListPrayer>(prayers: readonly T[]) {
    return prayers.filter((prayer) => !prayer.isDraft).sort((left, right) => left.pos - right.pos);
}

export function nextUnprayed<T extends ListPrayer>(ordered: readonly T[], currentId: string): T | undefined {
    const index = ordered.findIndex((prayer) => prayer.id === currentId);
    if (index < 0) {
        return;
    }

    for (let offset = 1; offset < ordered.length; offset++) {
        const candidate = ordered[(index + offset) % ordered.length];
        if (candidate && !candidate.isPrayed) {
            return candidate;
        }
    }
}

export function getPrayerBookmark<T extends ListPrayer>(prayers: readonly T[]) {
    const ordered = orderedPrayers(prayers);
    let latest: T | undefined;
    for (const prayer of ordered) {
        // For marks made before timestamps were recorded, fall back to list order.
        if (prayer.isPrayed && (!latest || (prayer.prayedAt ?? 0) >= (latest.prayedAt ?? 0))) {
            latest = prayer;
        }
    }

    return latest && nextUnprayed(ordered, latest.id);
}
