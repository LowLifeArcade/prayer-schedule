import { validTags, descriptionLimit, normalizePrayerWritePayload, prayerCategories } from '../../shared/prayer';
import type { NormalizedPrayerWritePayload, PrayerWritePayload } from '../../shared/prayer';

export interface PrayerWriteRecord extends NormalizedPrayerWritePayload {
    id: string;
    userId: string;
}

export interface PrayerWriteRepository {
    create(prayer: PrayerWriteRecord): Promise<void>;
    update(prayer: PrayerWriteRecord): Promise<boolean>;
}

export class PrayerValidationError extends Error {}
export class PrayerNotFoundError extends Error {}

export class PrayerService {
    constructor(
        private readonly repository: PrayerWriteRepository,
        private readonly createId: () => string,
    ) {}

    async create(userId: string, input: PrayerWritePayload) {
        const prayer = this.prepare(this.createId(), userId, input);
        await this.repository.create(prayer);
        return prayer;
    }

    async update(id: string, userId: string, input: PrayerWritePayload) {
        const prayer = this.prepare(id, userId, input);
        if (!(await this.repository.update(prayer))) {
            throw new PrayerNotFoundError('Prayer not found');
        }

        return prayer;
    }

    private prepare(id: string, userId: string, input: PrayerWritePayload): PrayerWriteRecord {
        if (input.description != null && (typeof input.description !== 'string' || input.description.length > descriptionLimit)) {
            throw new PrayerValidationError(`Description must be at most ${descriptionLimit} characters`);
        }

        if (input.category && !prayerCategories.some((category) => category === input.category)) {
            throw new PrayerValidationError('Unknown prayer category');
        }

        if ([input.showPreview, input.showDescription].some(value => value !== undefined && typeof value !== 'boolean')) {
            throw new PrayerValidationError('Invalid preview options');
        }

        if (input.tags !== undefined && !validTags(input.tags)) {
            throw new PrayerValidationError('Use up to 20 tags of 40 characters each');
        }

        if (input.century != null && (!Number.isInteger(input.century) || input.century < 1 || input.century > 21)) {
            throw new PrayerValidationError('Invalid century');
        }

        if (input.author != null && (typeof input.author !== 'string' || input.author.length > 160)) {
            throw new PrayerValidationError('Invalid author');
        }

        if (input.attribution && (typeof input.attribution !== 'string' || input.attribution.length > 2048 ||
            !/^https?:\/\//i.test(input.attribution.trim()) || !URL.canParse(input.attribution))) {
            throw new PrayerValidationError('Use a valid HTTP or HTTPS attribution link');
        }

        const payload = normalizePrayerWritePayload(input);
        if (!payload.title && !payload.draftVisibility) {
            throw new PrayerValidationError('Title is required');
        }

        return { id, userId, ...payload };
    }
}
