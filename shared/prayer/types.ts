import type { PrayerMetadata } from './discovery';

export type PrayerVisibility = 'private' | 'public';
export type PrayerContentMode = 'static' | 'dynamic';

export interface PrayerDynamicContentDay {
    markdown?: boolean;
    dayNumber: number;
    title: string;
    body: string;
}

export interface PrayerStaticContentBlock {
    markdown?: boolean;
    id: string;
    type: 'static';
    title: string;
    body: string;
}

export interface PrayerDynamicContentBlock {
    id: string;
    type: 'dynamic';
    name: string;
    showSectionName?: boolean;
    days: PrayerDynamicContentDay[];
}

export interface PrayerImageContentBlock {
    id: string;
    type: 'image';
    showImageTitle?: boolean;
    title: string;
    imageUrl: string;
    alt: string;
}

export type PrayerContentBlock = PrayerStaticContentBlock | PrayerDynamicContentBlock | PrayerImageContentBlock;

export interface PrayerDayInput {
    variantName: string | null;
    dayNumber: number;
    title: string | null;
    body: string;
    imageUrl: string | null;
    thumbnailImageUrl: string | null;
    contentMode: PrayerContentMode;
}

export interface PrayerWritePayload extends Partial<PrayerMetadata> {
    isDraft?: boolean;
    title: string;
    body?: string;
    hasVariants?: boolean;
    days?: unknown;
    contentBlocks?: unknown;
    listName?: string;
    visibility?: PrayerVisibility;
    showTitleInThumbnail?: boolean;
}

export interface NormalizedPrayerWritePayload extends PrayerMetadata {
    draftVisibility: PrayerVisibility | null;
    title: string;
    body: string;
    hasVariants: boolean;
    serializedBody: string;
    preview: string;
    days: PrayerDayInput[];
    contentBlocks: PrayerContentBlock[];
    listName: string;
    visibility: PrayerVisibility;
    showTitleInThumbnail: boolean;
}

export interface PrayerEditorDay {
    variantName?: string;
    dayNumber: number;
    title: string;
    body?: string;
    imageUrl: string;
    thumbnailImageUrl: string;
    useThumbnail: boolean;
}

export interface PrayerEditorContentBlock {
    markdown?: boolean;
    id: string;
    type: PrayerContentBlock['type'];
    name: string;
    showSectionName: boolean;
    showImageTitle: boolean;
    title: string;
    body: string;
    imageUrl: string;
    alt: string;
    days: PrayerDynamicContentDay[];
}

export interface PrayerEditorState extends PrayerMetadata {
    title: string;
    body: string;
    isPublic: boolean;
    showTitleInThumbnail: boolean;
    hasVariants: boolean;
    isMultiDay: boolean;
    dayCount: number;
    contentBlocks: PrayerEditorContentBlock[];
    days: PrayerEditorDay[];
}

export interface PrayerEditorLoadInput extends Partial<PrayerMetadata> {
    id: string;
    title?: string;
    visibility?: PrayerVisibility;
    showTitleInThumbnail?: boolean;
    body?: string;
    editBody?: string;
    hasVariants?: boolean;
    days?: (Omit<PrayerEditorDay, 'useThumbnail'> & {
        contentMode?: PrayerContentMode;
    })[];
    contentBlocks?: PrayerContentBlock[];
}

export interface SelectedPrayerContentBlock {
    markdown?: boolean;
    id: string;
    type: PrayerContentBlock['type'];
    title: string;
    body: string;
    name?: string;
    imageUrl?: string;
    alt?: string;
}

export interface PrayerPreviewDetail {
    days: PrayerListDay[];
    hasVariants?: boolean;
    body: string;
    selectedDayTitle: string | null;
    selectedDayBody: string | null;
    selectedBlocks: SelectedPrayerContentBlock[];
    selectedDayImageUrl: string | null;
    selectedDayNumber: number;
}

export interface PrayerListDay {
    variantName?: string | null;
    dayNumber: number;
    isComplete: boolean;
}

export interface PrayerSummary extends Partial<PrayerMetadata> {
    tileSize?: string;
    markerColor?: string | null;
    previousDate?: string | null;
    prayedDayNumber: number | null;
    prayedAt: number | null;
    prayerCount: number;
    isDraft: boolean;
    id: string;
    title: string;
    user_id: string;
    visibility: PrayerVisibility;
    showTitleInThumbnail: boolean;
    preview: string;
    pos: number;
    isCollaborator: boolean;
    isOwner: boolean;
    days: PrayerListDay[];
    hasVariants?: boolean;
    totalDays: number;
    completedDays: number;
    isPrayed: boolean;
    currentDayNumber: number;
    searchText: string;
    currentDayPreview: string;
    currentDayImageUrl: string | null;
    hasDynamicContent: boolean;
}

export interface PublicPrayerSummary extends PrayerMetadata {
    id: string;
    title: string;
    showTitleInThumbnail: boolean;
    preview: string;
    isPrayed: boolean;
    creatorId: string;
    creatorName: string | null;
    hasVariants?: boolean;
    totalDays: number;
    isAdded: boolean;
    isCollaborator: boolean;
    isOwner: boolean;
    readPreview: string;
    creatorAvatar: string | null;
    imageUrl: string | null;
    prayerCount: number;
    listCount: number;
}

export interface PrayerContentEnvelope {
    kind: 'prayer-content-blocks';
    version: 1;
    blocks: PrayerContentBlock[];
}
