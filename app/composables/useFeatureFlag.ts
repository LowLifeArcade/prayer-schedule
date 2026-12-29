import type { PublicRuntimeConfig } from 'nuxt/schema';

export function useFeatureFlag(name: keyof PublicRuntimeConfig['features']): boolean {
    return String(useRuntimeConfig().public.features[name]) === 'true';
}
