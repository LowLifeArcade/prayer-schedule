export function useTagVisibility() {
    const preference = useCookie<boolean>('show-prayer-tags', {
        default: () => true,
        maxAge: 31536000,
    });
    const visible = useState('show-prayer-tags', () => preference.value);
    return computed({
        get: () => visible.value,
        set(value: boolean) {
            visible.value = value;
            preference.value = value;
        },
    });
}
