import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
);

test.describe('authenticated prayer UI', () => {
    test.beforeEach(async ({ context }) => {
        await resetTestData(context.request);
        await loginBrowser(context);
    });

    test('creates a single-day prayer with a display image and OCR-imported text', async ({ page }) => {
        await page.addInitScript(() => {
            window.__PRAYER_TEST_OCR_TEXT__ = 'Imported Hail Mary text';
        });
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        await page.locator('input[name="title"]').fill('UI Prayer');
        await page.getByPlaceholder('Prayer text').fill('Opening prayer text');

        await page.getByRole('button', { name: 'Add image' }).click();
        const imageBlock = page.locator('.content-block').filter({ has: page.getByPlaceholder('Image URL') });
        await imageBlock.locator('input[type=file]').setInputFiles({ name: 'mary.png', mimeType: 'image/png', buffer: tinyPng });
        await expect(imageBlock.locator('img.image-block-preview')).toBeVisible();

        await page.getByText('Read image as text', { exact: true }).locator('input[type=file]').setInputFiles({
            name: 'prayer.png',
            mimeType: 'image/png',
            buffer: tinyPng,
        });
        await expect(page.getByPlaceholder('Optional section title').last()).toHaveValue('Imported image text');
        await expect(page.getByPlaceholder('Prayer text').last()).toHaveValue('Imported Hail Mary text');

        await page.getByRole('button', { name: 'Create' }).click();
        await expect(page.locator('.prayer').filter({ hasText: 'UI Prayer' })).toBeVisible();
    });

    test('creates and edits a multi-day prayer', async ({ page, context }) => {
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        await page.locator('input[name="title"]').fill('UI Novena');
        await page.getByText('Multi day prayer', { exact: true }).click();
        await expect(page.getByRole('switch', { name: 'Multi day prayer' })).toBeChecked();
        await page.locator('.day-stepper input').fill('3');
        await page.locator('.day-stepper input').dispatchEvent('input');
        await expect(page.locator('.day-detail')).toHaveCount(3);
        await page.getByPlaceholder('Dynamic section name').fill('Daily meditation');
        const showName = page.getByRole('checkbox', { name: 'Show section name' });
        await expect(showName).not.toBeChecked();
        await page.getByText('Show section name', { exact: true }).click();
        await expect(showName).toBeChecked();
        await page.getByPlaceholder('Optional day title').nth(0).fill('Hope');
        await page.getByPlaceholder('Optional day title').nth(1).fill('Faith');
        await page.locator('.dynamic-day input[type=text]').first().fill('Trust');
        await page.locator('.dynamic-day textarea').nth(0).fill('First day from UI');
        await page.locator('.dynamic-day textarea').nth(1).fill('Second day from UI');
        await page.locator('.dynamic-day textarea').nth(2).fill('Third day from UI');
        await page.getByRole('button', { name: 'Create' }).click();

        const list = await (await context.request.get('/api/prayers')).json();
        const prayer = list.find((item: { title: string }) => item.title === 'UI Novena');
        expect(prayer.totalDays).toBe(3);
        await page.goto(`/prayer/${prayer.id}`);
        await waitForHydration(page);
        const headings = page.locator('.prayer-section :is(h2, h3)');
        await expect(page.locator('h1')).toHaveText('UI Novena — Hope');
        await expect(headings).toHaveText(['Daily meditation', 'Trust']);
        await page.getByLabel('Open day 2').click();
        await expect(page.locator('h1')).toHaveText('UI Novena — Faith');
        await expect(headings).toHaveText(['Daily meditation']);
        await expect(page.getByText('Second day from UI')).toBeVisible();
        await page.getByLabel('Open day 3').click();
        await expect(page.locator('h1')).toHaveText('UI Novena');
        await expect(page.getByText('Third day from UI')).toBeVisible();
        await page.getByLabel('Open day 1').click();
        await expect(headings).toHaveText(['Daily meditation', 'Trust']);
        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        await expect(showName).toBeChecked();
        await page.getByText('Show section name', { exact: true }).click();
        await page.locator('input[name="title"]').fill('Edited UI Novena');
        await page.getByRole('button', { name: 'Save Changes' }).click();
        await expect(page).toHaveURL(new RegExp(`/prayer/${prayer.id}$`));
        await expect(page.locator('h1')).toHaveText('Edited UI Novena — Hope');
        await expect(headings).toHaveText(['Trust']);
        await page.getByLabel('Open day 2').click();
        await expect(page.locator('h1')).toHaveText('Edited UI Novena — Faith');
        await expect(headings).toHaveCount(0);
        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        await expect(showName).not.toBeChecked();
        await expect(page.getByPlaceholder('Dynamic section name')).toHaveValue('Daily meditation');
    });

    test('marks progress, restarts, and deletes from the prayer list', async ({ page, context }) => {
        const created = await createPrayer(context.request, {
            title: 'Progress Novena',
            days: [
                { dayNumber: 1, title: 'One', body: 'First', contentMode: 'dynamic' },
                { dayNumber: 2, title: 'Two', body: 'Second', contentMode: 'dynamic' },
            ],
            contentBlocks: [{ id: 'daily', type: 'dynamic', name: 'Daily', days: [
                { dayNumber: 1, title: 'One', body: 'First' },
                { dayNumber: 2, title: 'Two', body: 'Second' },
            ] }],
        });
        await page.goto('/');
        await waitForHydration(page);
        const card = page.locator('.prayer').filter({ hasText: 'Progress Novena' });
        await card.getByRole('button', { name: 'Prayer actions' }).click();
        await card.getByRole('menuitem', { name: 'Mark prayed' }).click();
        await expect(card.locator('.day-option').nth(0)).toHaveClass(/complete/);

        await card.getByRole('button', { name: 'Prayer actions' }).click();
        await card.getByRole('menuitem', { name: 'Restart prayer' }).click();
        await page.getByRole('button', { name: 'Restart' }).click();
        await expect(card.locator('.day-option').nth(0)).not.toHaveClass(/complete/);

        await card.getByRole('button', { name: 'Prayer actions' }).click();
        await card.getByRole('menuitem', { name: /Delete/ }).click();
        await expect(card).toHaveCount(0);
        expect((await context.request.get(`/api/prayer/${created.id}`)).ok()).toBe(true);
    });

    test('updates titles and respects section visibility when switching days in the mobile public preview', async ({ page, context }) => {
        await createPrayer(context.request, {
            title: 'Shared Novena',
            visibility: 'public',
            days: [
                { dayNumber: 1, title: 'Hope', body: 'First reflection', contentMode: 'dynamic' },
                { dayNumber: 2, title: 'Faith', body: 'Second reflection', contentMode: 'dynamic' },
                { dayNumber: 3, title: '', body: 'Third reflection', contentMode: 'dynamic' },
            ],
            contentBlocks: [
                {
                    id: 'reflection', type: 'dynamic', name: 'Daily meditation', showSectionName: true,
                    days: [
                        { dayNumber: 1, title: 'Trust', body: 'First reflection' },
                        { dayNumber: 2, title: 'Belief', body: 'Second reflection' },
                        { dayNumber: 3, title: '', body: 'Third reflection' },
                    ],
                },
                {
                    id: 'intention', type: 'dynamic', name: 'Private editor label', showSectionName: false,
                    days: [
                        { dayNumber: 1, title: 'For families', body: 'First petition' },
                        { dayNumber: 2, title: '', body: 'Second petition' },
                        { dayNumber: 3, title: 'For peace', body: 'Third petition' },
                    ],
                },
            ],
        });
        await loginBrowser(context, 'member');
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/prayers/public');
        await waitForHydration(page);
        await page.getByRole('button', { name: 'Preview Shared Novena' }).click();
        const preview = page.getByRole('dialog', { name: /^Shared Novena/ });
        const dayButton = (day: number) => preview.getByRole('button', { name: `Day ${day}`, exact: true });

        async function expectDay(day: number, headings: string[], ordinal: string) {
            await expect(dayButton(day)).toHaveAttribute('aria-pressed', 'true');
            await expect(preview).toHaveAccessibleName(headings[0]!);
            await expect(preview.getByRole('heading')).toHaveText(headings);
            await expect(preview.getByText('Private editor label')).toHaveCount(0);
            await expect(preview.getByText(`${ordinal} reflection`, { exact: true })).toBeVisible();
            await expect(preview.getByText(`${ordinal} petition`, { exact: true })).toBeVisible();
        }

        const firstDay = ['Shared Novena — Hope', 'Daily meditation', 'Trust', 'For families'];
        await expectDay(1, firstDay, 'First');
        await dayButton(2).click();
        await expectDay(2, ['Shared Novena — Faith', 'Daily meditation', 'Belief'], 'Second');
        await dayButton(3).click();
        await expectDay(3, ['Shared Novena', 'Daily meditation', 'For peace'], 'Third');
        await dayButton(1).click();
        await expectDay(1, firstDay, 'First');
    });

    test('adds a public prayer and renders without horizontal overflow on mobile', async ({ page, context }) => {
        await createPrayer(context.request, { title: 'Shared Litany', visibility: 'public' });
        await loginBrowser(context, 'member');
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/prayers/public');
        await waitForHydration(page);
        const prayerRow = page.getByRole('button', { name: 'Preview Shared Litany' });
        await expect(prayerRow).toBeVisible();
        await prayerRow.click();
        const preview = page.getByRole('dialog', { name: 'Shared Litany' });
        await expect(preview).toBeVisible();
        await preview.getByRole('button', { name: 'Close panel' }).click();
        await page.getByRole('button', { name: 'Prayer actions for Shared Litany' }).click();
        const addMenu = page.getByRole('menu', { name: 'Actions for Shared Litany' });
        const addResponse = page.waitForResponse((response) => response.url().includes('/add') && response.request().method() === 'POST');
        await addMenu.getByRole('menuitem', { name: 'Add to my prayers' }).click();
        expect((await addResponse).ok()).toBe(true);
        const memberPrayers = await (await context.request.get('/api/prayers')).json();
        expect(memberPrayers).toEqual(expect.arrayContaining([expect.objectContaining({ title: 'Shared Litany', isOwner: false })]));
        await page.reload();
        const savedPrayerRow = page.getByRole('button', { name: 'Preview Shared Litany' });
        await expect(savedPrayerRow.getByText('In my prayers')).toBeVisible();
        await page.getByRole('button', { name: 'Prayer actions for Shared Litany' }).click();
        const removeMenu = page.getByRole('menu', { name: 'Actions for Shared Litany' });
        const removeResponse = page.waitForResponse((response) => response.url().includes('/api/prayer?') && response.request().method() === 'DELETE');
        await removeMenu.getByRole('menuitem', { name: 'Remove from prayers' }).click();
        expect((await removeResponse).ok()).toBe(true);
        await expect(savedPrayerRow.getByText('In my prayers')).toHaveCount(0);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
    });

    for (const width of [390, 1440]) {
        test(`returns to the prayer list from the top bar title and arrow at ${width}px`, async ({ page, context }) => {
            const prayer = await createPrayer(context.request, { title: 'Prayer of Hope' });
            await page.setViewportSize({ width, height: 844 });
            for (const target of ['Prayer of Hope', '←']) {
                await page.goto(`/prayer/${prayer.id}`);
                await waitForHydration(page);
                const header = page.locator('.prayer-navigation header:visible');
                await header.getByText(target, { exact: true }).click();
                await expect(page).toHaveURL('/');
            }
        });
    }

    test('renders the prayer list, detail, and editor without mobile overflow', async ({ page, context }) => {
        const prayer = await createPrayer(context.request, { title: 'Mobile Prayer' });
        await page.setViewportSize({ width: 390, height: 844 });

        for (const path of ['/', `/prayer/${prayer.id}`, `/prayer/${prayer.id}/edit`]) {
            await page.goto(path);
            await waitForHydration(page);
            await expect(page.getByText('Mobile Prayer', { exact: true }).filter({ visible: true }).first()).toBeVisible();
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(overflow, `horizontal overflow at ${path}`).toBeLessThanOrEqual(1);
        }
    });
});
