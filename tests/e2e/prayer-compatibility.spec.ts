import { expect, test, type Page } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test.beforeEach(async ({ context }) => {
    await resetTestData(context.request);
    await loginBrowser(context);
});

async function editAndSave(page: Page, id: string) {
    await page.goto(`/prayer/${id}/edit`);
    await waitForHydration(page);
    await page.locator('.compact-header').getByText('Save', {
        exact: true,
    }).click();
    await expect(page).toHaveURL(new RegExp(`/prayer/${id}$`));
}

test('keeps a sparse novena in order with progress, image titles and shared text intact', async ({ page, context }) => {
    const api = context.request;
    const days = Array.from({
        length: 9,
    }, (_, index) => ({
        dayNumber: index + 1,
        title: `Intention ${index + 1}`,
    }));
    const prayer = await createPrayer(api, {
        days,
        contentBlocks: [
            {
                id: 'intro',
                type: 'static',
                body: 'Come, Holy Spirit.',
            },
            {
                id: 'daily',
                type: 'dynamic',
                name: 'Meditation',
                showSectionName: false,
                days: [
                    {
                        dayNumber: 9,
                        body: 'Only on the last day.',
                    },
                ],
            },
            {
                id: 'picture',
                type: 'image',
                title: 'Holy Spirit',
                imageUrl: '/favicon.ico',
                alt: 'Dove',
            },
            {
                id: 'closing',
                type: 'static',
                markdown: true,
                body: '**Amen.**',
            },
        ],
    });
    const path = `/api/prayer/${prayer.id}`;
    const progress = await api.post(`${path}/progress`, {
        data: {
            dayNumber: 1,
            isComplete: true,
        },
    });
    expect(progress.ok()).toBe(true);
    async function snapshot() {
        const results = [];
        for (const day of days) {
            const response = await api.get(`${path}?day=${day.dayNumber}`);
            expect(response.ok()).toBe(true);
            const detail = await response.json();
            results.push({
                day: detail.selectedDayNumber,
                title: detail.selectedDayTitle,
                completed: detail.completedDays,
                blocks: detail.selectedBlocks,
            });
        }

        return results;
    }

    const before = await snapshot();
    expect(before[8]?.blocks.map((block: { id: string }) => block.id)).toEqual(['intro', 'daily', 'picture', 'closing']);
    expect(before[0]?.completed).toEqual([1]);
    await editAndSave(page, prayer.id);
    expect(await snapshot()).toEqual(before);
});

test('preserves legacy shared text and per-day bodies without content blocks', async ({ page, context }) => {
    const prayer = await createPrayer(context.request, {
        body: 'Shared opening.',
        contentBlocks: [],
        days: [1, 2].map((dayNumber) => ({
            dayNumber,
            contentMode: 'dynamic',
            body: `Day ${dayNumber} prayer.`,
        })),
    });
    await editAndSave(page, prayer.id);
    for (const day of [1, 2]) {
        await page.goto(`/prayer/${prayer.id}?day=${day}`);
        await waitForHydration(page);
        await expect(page.locator('.prayer-card')).toContainText('Shared opening.');
        await expect(page.locator('.prayer-card')).toContainText(`Day ${day} prayer.`);
    }
});

test('keeps old variant names, titles, plain punctuation and repeated edits stable', async ({ page, context }) => {
    const api = context.request;
    const days = ['Morning', 'Evening'].map((variantName, index) => ({
        dayNumber: index + 1,
        variantName,
    }));
    const literal = '**literal**\n{{dynamic:Prayer}}\n- Amen';
    const prayer = await createPrayer(api, {
        hasVariants: true,
        days,
        contentBlocks: [
            {
                id: 'opening',
                type: 'static',
                title: 'Opening',
                body: literal,
            },
            {
                id: 'prayer',
                type: 'dynamic',
                name: 'Prayer',
                days: days.map((day) => ({
                    dayNumber: day.dayNumber,
                    title: day.variantName,
                    body: `Words for ${day.variantName}`,
                })),
            },
        ],
    });
    const path = `/api/prayer/${prayer.id}`;
    const original = await (await api.get(path)).json();
    await page.goto(`/prayer/${prayer.id}/edit`);
    await waitForHydration(page);
    expect((await (await api.get(path)).json()).contentBlocks).toEqual(original.contentBlocks);
    await editAndSave(page, prayer.id);
    const saved = await (await api.get(path)).json();
    await editAndSave(page, prayer.id);
    for (const day of days) {
        const result = await (await api.get(`${path}?day=${day.dayNumber}`)).json();
        expect(result.contentBlocks).toEqual(saved.contentBlocks);
        expect(result.selectedVariantName).toBe(day.variantName);
        expect(result.selectedBlocks).toHaveLength(2);
        expect(result.selectedBlocks[1]).toMatchObject({
            name: 'Prayer',
            title: '',
            body: `### ${day.variantName}\nWords for ${day.variantName}`,
        });
    }

    await expect(page.locator('.prayer-section').first()).toContainText('**literal**');
    await expect(page.locator('.prayer-section').first()).toContainText('{{dynamic:Prayer}}');
});

test('renames a repeated placement without changing an image of the same name', async ({ page, context }) => {
    const api = context.request;
    const days = [1, 2].map((dayNumber) => ({
        dayNumber,
        body: `Response ${dayNumber}`,
    }));
    const template = 'Begin\n{{dynamic:Grace}}\n{{image:Grace}}\n{{dynamic:Grace}}\nAmen';
    const prayer = await createPrayer(api, {
        days,
        contentBlocks: [
            {
                id: 'prayer',
                type: 'static',
                body: template,
                markdown: true,
            },
            {
                id: 'icon',
                type: 'image',
                imageUrl: '/favicon.ico',
                title: 'Grace',
                showImageTitle: false,
                alt: 'Icon',
            },
            {
                id: 'response',
                type: 'dynamic',
                showSectionName: false,
                name: 'Grace',
                days,
            },
        ],
    });
    await page.goto(`/prayer/${prayer.id}/edit`);
    await waitForHydration(page);
    const text = page.getByPlaceholder('This content appears every day');
    await expect(text).toHaveValue(template);
    await page.getByLabel('Rename dynamic section').click();
    await page.getByRole('dialog').getByRole('button', {
        name: 'Rename section',
    }).click();
    const field = page.getByPlaceholder('Dynamic section name');
    await field.fill('Refrain');
    await field.press('Enter');
    const renamed = template.replaceAll('dynamic:Grace', 'dynamic:Refrain');
    await expect(text).toHaveValue(renamed);
    await page.locator('.compact-header').getByText('Save', {
        exact: true,
    }).click();
    await expect(page).toHaveURL(new RegExp(`/prayer/${prayer.id}$`));
    for (const day of days) {
        const response = await api.get(`/api/prayer/${prayer.id}?day=${day.dayNumber}`);
        const detail = await response.json();
        expect(detail.contentBlocks[0].body).toBe(renamed);
        expect(detail.selectedBlocks.map((part: { body: string }) => part.body)).toEqual([
            'Begin',
            day.body,
            '',
            day.body,
            'Amen',
        ]);
        expect(detail.selectedBlocks[2]).toMatchObject({
            id: 'icon',
            title: '',
            alt: 'Icon',
        });
    }
});

test('keeps an unformatted single prayer literal and retains its passage ID on save', async ({ page, context }) => {
    const body = '# A literal line\n*Keep these stars*\n- Pray\n{{image:Hope}}';
    const prayer = await createPrayer(context.request, {
        body,
        contentBlocks: [],
    });
    await page.goto(`/prayer/${prayer.id}`);
    await waitForHydration(page);
    const passage = page.locator('[data-passage="body"]');
    await expect(passage).toHaveText(body);
    await editAndSave(page, prayer.id);
    await expect(passage).toHaveText(body);
    await expect(passage.locator('em, h1, li, img')).toHaveCount(0);
});
