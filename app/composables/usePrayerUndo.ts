export function usePrayerUndo() {
    return useState<{
        prayerId: string;
        date: string;
        uid: string;
        title: string;
    } | null>('prayer-undo', () => null);
}
