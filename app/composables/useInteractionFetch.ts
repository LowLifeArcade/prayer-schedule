export function useInteractionCount() {
    return useState('interaction-count', () => 0);
}

export function useInteractionFetch() {
    const count = useInteractionCount();

    // Keep Nuxt's typed routes and fetch helpers while tracking only opted-in requests.
    return new Proxy($fetch, {
        async apply(target, receiver, args) {
            count.value++;

            try {
                return await Reflect.apply(target, receiver, args);
            } finally {
                count.value--;
            }
        },
    });
}
