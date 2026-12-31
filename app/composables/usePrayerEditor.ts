import { computed, reactive } from 'vue';
import { editableSection } from '../../shared/prayer/markdown';
import { isRecord } from '../../shared/prayer/guards';
import type { PrayerEditorContentBlock, PrayerEditorDay, PrayerEditorLoadInput, PrayerEditorState } from '~~/shared/prayer';

type ContentBlockType = PrayerEditorContentBlock['type'];

function createDynamicDay(dayNumber: number) {
    return {
        dayNumber,
        title: '',
        body: '',
        markdown: true,
    };
}

export function createDynamicDays(dayCount: number) {
    return Array.from(
        {
            length: dayCount,
        },
        (_, index) => createDynamicDay(index + 1),
    );
}

export function createEditorContentBlock(type: ContentBlockType = 'static', dayCount = 2): PrayerEditorContentBlock {
    return {
        id: `${Date.now()}-${Math.random()}`,
        type,
        markdown: true,
        name: '',
        showSectionName: false,
        showImageTitle: false,
        title: '',
        body: '',
        imageUrl: '',
        alt: '',
        days: type === 'dynamic' ? createDynamicDays(dayCount) : [],
    };
}

// Older prayers stored the main passage and optional daily text separately.
// Retain the reader's passage IDs so existing notes still have a target.
export function legacyEditorBlocks(value: PrayerEditorLoadInput): PrayerEditorContentBlock[] {
    const days = value.days ?? [];
    const shared = value.editBody ?? value.body ?? '';
    const main = createEditorContentBlock('static');
    main.id = 'body';
    main.markdown = false;
    main.body = shared;
    if (!days.length) {
        return [main];
    }

    const daily = createEditorContentBlock('dynamic', days.length);
    daily.id = 'day';
    daily.days = days.map((day) => ({
        dayNumber: day.dayNumber,
        title: '',
        body: day.contentMode === 'dynamic' && day.body !== shared ? day.body || '' : '',
        markdown: false,
    }));

    if (days.some((day) => day.contentMode !== 'dynamic')) {
        main.type = 'dynamic';
        main.body = '';
        main.days = days.map((day) => ({
            dayNumber: day.dayNumber,
            title: '',
            body: day.contentMode === 'dynamic' ? shared : day.body || '',
            markdown: false,
        }));
    }

    if (!main.body && !main.days.length) {
        return [daily];
    }

    return daily.days.some((day) => day.body) ? [main, daily] : [main];
}

export function createPrayerEditorState(): PrayerEditorState {
    return {
        title: '',
        body: '',
        isPublic: false,
        description: '',
        category: '',
        author: '',
        century: null,
        attribution: '',
        tags: [],
        showDescription: true,
        showPreview: true,
        showTitleInThumbnail: true,
        hasVariants: false,
        isMultiDay: false,
        dayCount: 2,
        contentBlocks: [createEditorContentBlock()],
        days: [
            { dayNumber: 1, title: '', imageUrl: '', thumbnailImageUrl: '', useThumbnail: false },
            { dayNumber: 2, title: '', imageUrl: '', thumbnailImageUrl: '', useThumbnail: false },
        ],
    };
}

export function syncPrayerEditorDays(prayer: PrayerEditorState) {
    const dayCount = Math.max(Number(prayer.dayCount) || 2, 2);
    prayer.dayCount = dayCount;
    while (prayer.days.length < dayCount) {
        prayer.days.push({ dayNumber: prayer.days.length + 1, title: '', imageUrl: '', thumbnailImageUrl: '', useThumbnail: false });
    }

    prayer.days.splice(dayCount);
    prayer.days.forEach((day, index) => (day.dayNumber = index + 1));

    prayer.contentBlocks.forEach((block) => {
        if (block.type !== 'dynamic') {
            return;
        }

        while (block.days.length < dayCount) {
            block.days.push(createDynamicDay(block.days.length + 1));
        }


        block.days.splice(dayCount);
        block.days.forEach((day, index) => (day.dayNumber = index + 1));
    });
}

export function serializeEditorContentBlocks(prayer: PrayerEditorState) {
    return prayer.contentBlocks
        .filter((block) => prayer.isMultiDay || prayer.hasVariants || block.type !== 'dynamic')
        .map((block) => {
            if (block.type === 'dynamic') {
                return { id: block.id, type: block.type, name: block.name, showSectionName: block.showSectionName, days: block.days };
            }

            if (block.type === 'image') {
                return {
                    id: block.id,
                    type: block.type,
                    title: block.title,
                    showImageTitle: block.showImageTitle,
                    imageUrl: block.imageUrl,
                    alt: block.alt,
                };
            }

            return {
                id: block.id,
                type: block.type,
                title: block.title,
                body: block.body,
                markdown: block.markdown,
            };
        });
}

export function buildEditorPrayerPayload(prayer: PrayerEditorState) {
    if (prayer.isMultiDay || prayer.hasVariants) {
        syncPrayerEditorDays(prayer);
    }

    const base = {
        title: prayer.title,
        description: prayer.description,
        category: prayer.category,
        author: prayer.author,
        century: prayer.century,
        attribution: prayer.attribution,
        tags: prayer.tags,
        showDescription: prayer.showDescription,
        showPreview: prayer.showPreview,
        visibility: prayer.isPublic ? ('public' as const) : ('private' as const),
        showTitleInThumbnail: prayer.showTitleInThumbnail,
        contentBlocks: serializeEditorContentBlocks(prayer),
    };
    if (!prayer.isMultiDay && !prayer.hasVariants) {
        return { ...base, body: '' };
    }

    return {
        ...base,
        hasVariants: prayer.hasVariants,
        days: prayer.days.map((day) => ({
            dayNumber: day.dayNumber,
            variantName: prayer.hasVariants ? day.variantName : undefined,
            title: day.title,
            body: prayer.contentBlocks
                .filter((block) => block.type === 'dynamic')
                .map((block) => block.days.find((item) => item.dayNumber === day.dayNumber)?.body.trim() || '')
                .filter(Boolean)
                .join('\n\n'),
            imageUrl: day.imageUrl,
            thumbnailImageUrl: day.useThumbnail ? day.thumbnailImageUrl : '',
            contentMode: 'dynamic' as const,
        })),
    };
}

export function prayerSaveMessage(error: unknown, fallback: string) {
    if (!isRecord(error) || !isRecord(error.data)) {
        return fallback;
    }

    const details = error.data.data;
    if (isRecord(details) && typeof details.reason === 'string') {
        return details.reason;
    }

    return fallback;
}

export function usePrayerEditor() {
    const { clearOcrStatus, imageFileToDataUrl, imageFileToText } = usePrayerImageTools();
    const prayer = reactive(createPrayerEditorState());
    const dynamicContentBlocks = computed(() => prayer.contentBlocks.filter((block) => block.type === 'dynamic'));

    function syncDays() {
        return syncPrayerEditorDays(prayer);
    }

    function reset() {
        Object.assign(prayer, createPrayerEditorState());
    }

    function load(value: PrayerEditorLoadInput) {
        const dayCount = Math.max(value.days?.length || 0, 2);
        prayer.title = value.title || '';
        prayer.description = value.description || '';
        prayer.category = value.category || '';
        prayer.author = value.author || '';
        prayer.century = value.century ?? null;
        prayer.attribution = value.attribution || '';
        prayer.tags = [...(value.tags || [])];
        prayer.showDescription = value.showDescription !== false;
        prayer.showPreview = Boolean(value.showPreview);
        prayer.isPublic = value.visibility === 'public';
        prayer.showTitleInThumbnail = value.showTitleInThumbnail !== false;
        prayer.hasVariants = Boolean(value.hasVariants);
        prayer.isMultiDay = !prayer.hasVariants && Boolean(value.days?.length);
        prayer.body = '';
        prayer.dayCount = dayCount;
        prayer.days = value.days?.length
            ? value.days.map((day) => ({
                  dayNumber: day.dayNumber,
                  variantName: day.variantName || '',
                  title: day.title || '',
                  imageUrl: day.imageUrl || '',
                  thumbnailImageUrl: day.thumbnailImageUrl || '',
                  useThumbnail: Boolean(day.thumbnailImageUrl),
                  body: day.body || '',
              }))
            : createPrayerEditorState().days;

        if (value.contentBlocks?.length) {
            prayer.contentBlocks = value.contentBlocks.map((block) => {
                const type = !prayer.isMultiDay && !prayer.hasVariants && block.type === 'dynamic' ? 'static' : block.type;
                const editorBlock = createEditorContentBlock(type, dayCount);
                editorBlock.id = block.id;
                if (block.type === 'dynamic') {
                    editorBlock.name = block.name;
                    editorBlock.showSectionName = block.showSectionName ?? true;
                    const savedDays = new Map(block.days.map((day) => [day.dayNumber, day]));
                    editorBlock.days = createDynamicDays(dayCount).map((empty) => {
                        const saved = savedDays.get(empty.dayNumber);
                        if (!saved) {
                            return empty;
                        }

                        return {
                            dayNumber: saved.dayNumber,
                            ...editableSection(saved, editorBlock.showSectionName && Boolean(block.name)),
                        };
                    });
                } else if (block.type === 'image') {
                    editorBlock.title = block.title;
                    editorBlock.showImageTitle = block.showImageTitle ?? true;
                    editorBlock.imageUrl = block.imageUrl;
                    editorBlock.alt = block.alt;
                } else {
                    Object.assign(editorBlock, editableSection(block));
                }

                return editorBlock;
            });
        } else {
            prayer.contentBlocks = legacyEditorBlocks(value);
        }

        syncDays();
    }

    function changeDayCount(amount: number) {
        prayer.dayCount = Math.max(Number(prayer.dayCount) + amount || 2, 2);
        syncDays();
    }

    function addDay() {
        prayer.dayCount = prayer.days.length + 1;
        syncDays();
    }

    function removeDay(dayNumber: number) {
        if (prayer.days.length <= 2) {
            return;
        }

        const index = prayer.days.findIndex((day) => day.dayNumber === dayNumber);
        if (index < 0) {
            return;
        }

        prayer.days.splice(index, 1);
        for (const block of prayer.contentBlocks) {
            if (block.type === 'dynamic') {
                block.days.splice(index, 1);
            }
        }

        prayer.dayCount = prayer.days.length;
        syncDays();
    }

    function addContentBlock(type: ContentBlockType) {
        syncDays();
        const blockType = !prayer.isMultiDay && !prayer.hasVariants && type === 'dynamic' ? 'static' : type;
        prayer.contentBlocks.push(createEditorContentBlock(blockType, prayer.dayCount));
    }

    function addImageContentBlock() {
        return addContentBlock('image');
    }

    function syncBlockType(block: PrayerEditorContentBlock) {
        if (!prayer.isMultiDay && !prayer.hasVariants && block.type === 'dynamic') {
            block.type = 'static';
        }

        if (block.type === 'dynamic' && !block.days.length) {
            block.days = createDynamicDays(prayer.dayCount);
        }

        if (block.type !== 'dynamic') {
            block.days = [];
        }

        syncDays();
    }

    function removeContentBlock(id: string) {
        if (prayer.contentBlocks.length > 1) {
            prayer.contentBlocks = prayer.contentBlocks.filter((block) => block.id !== id);
        }
    }

    function moveContentBlock(index: number, direction: number) {
        const next = index + direction;
        if (next < 0 || next >= prayer.contentBlocks.length) {
            return;
        }

        const [block] = prayer.contentBlocks.splice(index, 1);
        if (block) {
            prayer.contentBlocks.splice(next, 0, block);
        }
    }

    function getDynamicDay(block: PrayerEditorContentBlock, dayNumber: number) {
        let day = block.days.find((item) => item.dayNumber === dayNumber);
        if (!day) {
            day = createDynamicDay(dayNumber);
            block.days.push(day);
            block.days.sort((a, b) => a.dayNumber - b.dayNumber);
        }

        return day;
    }

    async function onImageDrop(event: DragEvent, handler: (file: File) => Promise<void>) {
        const file = event.dataTransfer?.files?.[0];
        if (file) {
            await handler(file);
        }
    }

    async function setDisplayImage(block: PrayerEditorContentBlock, file: File) {
        try {
            block.type = 'image';
            block.imageUrl = await imageFileToDataUrl(file);
            block.alt ||= file.name.replace(/\.[^.]+$/, '');
            clearOcrStatus();
        } catch (error) {
            console.error({ error });
        }
    }

    async function setDayThumbnailImage(day: PrayerEditorDay, file: File) {
        try {
            day.thumbnailImageUrl = await imageFileToDataUrl(file);
            clearOcrStatus();
        } catch (error) {
            console.error({ error });
        }
    }

    async function onDisplayImageFile(block: PrayerEditorContentBlock, event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (file) {
            await setDisplayImage(block, file);
        }

        input.value = '';
    }

    async function onDayThumbnailImageFile(day: PrayerEditorDay, event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (file) {
            await setDayThumbnailImage(day, file);
        }

        input.value = '';
    }

    async function addDisplayImageFromFile(file?: File) {
        if (!file) {
            return;
        }

        const block = createEditorContentBlock('image', prayer.dayCount);
        await setDisplayImage(block, file);
        if (block.imageUrl) {
            prayer.contentBlocks.push(block);
        }
    }

    async function addTextFromImage(file?: File, targetDay: PrayerEditorDay | null = null, block: PrayerEditorContentBlock | null = null) {
        if (!file) {
            return;
        }

        try {
            const importedText = await imageFileToText(file);
            if (targetDay && block) {
                const day = getDynamicDay(block, targetDay.dayNumber);
                day.body = [day.body, importedText].filter(Boolean).join('\n\n');
            } else {
                const imported = createEditorContentBlock('static', prayer.dayCount);
                imported.body = importedText;
                prayer.contentBlocks.push(imported);
            }
        } catch (error) {
            clearOcrStatus();
            console.error({ error });
        }
    }

    async function onTextImageFile(event: Event) {
        const input = event.target as HTMLInputElement;
        await addTextFromImage(input.files?.[0]);
        input.value = '';
    }

    async function onDynamicTextImageFile(event: Event, day: PrayerEditorDay, block: PrayerEditorContentBlock) {
        const input = event.target as HTMLInputElement;
        await addTextFromImage(input.files?.[0], day, block);
        input.value = '';
    }

    function onMultiDayToggle() {
        if (!prayer.isMultiDay && !prayer.hasVariants) {
            prayer.contentBlocks = prayer.contentBlocks.map((block) => {
                if (block.type !== 'dynamic') {
                    return block;
                }

                const replacement = createEditorContentBlock('static', prayer.dayCount);
                const firstDay = block.days[0];
                const content = editableSection({
                    title: block.name || block.title,
                    markdown: firstDay?.markdown,
                    body: firstDay?.body || '',
                });
                Object.assign(replacement, content);
                return replacement;
            });
        }

        syncDays();
    }

    return {
        prayer,
        dynamicContentBlocks,
        reset,
        load,
        syncDays,
        changeDayCount,
        addDay,
        removeDay,
        addContentBlock,
        addImageContentBlock,
        syncBlockType,
        removeContentBlock,
        moveContentBlock,
        getDynamicDay,
        onImageDrop,
        setDisplayImage,
        setDayThumbnailImage,
        onDisplayImageFile,
        onDayThumbnailImageFile,
        addDisplayImageFromFile,
        onTextImageFile,
        onDynamicTextImageFile,
        addTextFromImage,
        buildPrayerPayload: () => buildEditorPrayerPayload(prayer),
        onMultiDayToggle,
    };
}
