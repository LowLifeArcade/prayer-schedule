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

    test('moves between prayers with desktop controls and tablet swipes', async ({ page, context }) => {
        await createPrayer(context.request, { title: 'Morning offering' });
        await createPrayer(context.request, { title: 'Evening prayer' });
        const prayers = await (await context.request.get('/api/prayers')).json();
        const [first, second] = prayers.sort(function byPosition(left: { pos: number }, right: { pos: number }) {
            return left.pos - right.pos;
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`/prayer/${first.id}`);
        await waitForHydration(page);
        const previous = page.getByRole('button', { name: 'Previous prayer' });
        await expect(previous).toBeHidden();
        await page.getByRole('button', { name: 'Next prayer' }).click();
        const heading = page.locator('.prayer-hero h1');
        await expect(heading).toHaveText(second.title);
        await expect(previous).toBeVisible();
        await page.setViewportSize({ width: 768, height: 900 });
        await expect(previous).toBeHidden();

        async function swipe(x: number, y: number) {
            const main = page.locator('.prayer-shell');
            await main.dispatchEvent('touchstart', { touches: [{ identifier: 1, clientX: 300, clientY: 300 }] });
            await main.dispatchEvent('touchend', { changedTouches: [{ identifier: 1, clientX: x, clientY: y }] });
        }

        await swipe(400, 520);
        await expect(heading).toHaveText(second.title);
        await swipe(450, 310);
        await expect(heading).toHaveText(first.title);
        await swipe(150, 310);
        await expect(heading).toHaveText(second.title);
        await page.keyboard.press('ArrowLeft');
        await expect(heading).toHaveText(first.title);

        const markPrayed = page.getByRole('button', {
            name: 'Mark prayed',
            exact: true,
        });
        await markPrayed.click();
        await expect(heading).toHaveText(second.title);
        await markPrayed.click();
        await expect(page).toHaveURL('/');
        await expect(page.locator('.prayer .prayed-badge')).toHaveCount(2);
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

        await page.locator('.compact-header').getByRole('button', { name: 'Create' }).click();
        await expect(page.locator('.prayer').filter({ hasText: 'UI Prayer' })).toBeVisible();
    });

    test('keeps creation options and actions available on desktop and mobile', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 800 });
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        const panel = page.locator('.edit-panel');
        const bar = page.locator('.compact-header');
        const title = page.locator('input[name="title"]');
        await title.fill('Prayer for unity');
        await expect(panel.getByRole('heading')).toHaveText('Prayer for unity');
        await expect(panel.locator('time')).toHaveCount(0);
        await expect(panel.getByRole('switch')).toHaveCount(4);
        await panel.getByText('Multi day prayer').click();
        await panel.getByRole('spinbutton', { name: 'Days' }).fill('4');
        await page.locator('.dynamic-day textarea').first().fill('Lord, hear our prayer.');
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(panel.getByText('Create')).toBeInViewport();
        await expect(panel.getByText('Cancel')).toBeInViewport();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(page.locator('.edit-options')).not.toBeInViewport();
        await expect(bar.getByText('Create')).toBeInViewport();
        await expect(bar.getByText('Cancel')).toBeInViewport();
        await bar.getByText('Cancel').click();
        await page.getByRole('button', { name: 'Keep editing' }).click();
        await expect(title).toHaveValue('Prayer for unity');
        await bar.getByText('Create').click();
        await expect(page.locator('.prayer').filter({ hasText: 'Prayer for unity' }).locator('.day-option')).toHaveCount(4);
        await page.locator('.add-prayer').click();
        await expect(title).toHaveValue('');
        await bar.getByText('Cancel').click();
        await page.getByRole('button', { name: 'Discard' }).click();
        await expect(page.locator('.add-prayer')).toBeVisible();
    });

    test('saves a mobile draft, resumes on desktop, and finishes the same prayer', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        await page.getByText('Public prayer', { exact: true }).click();
        await page.getByPlaceholder('Prayer text').fill('Lord, hear us.');
        await page.locator('.compact-header').getByRole('button', { name: 'Save draft' }).click();
        const badge = page.getByRole('button', { name: /Resume draft:/ });
        await expect(badge).toBeVisible();
        await page.reload();
        await waitForHydration(page);
        await page.setViewportSize({ width: 1440, height: 900 });
        await badge.click();
        await expect(page.getByPlaceholder('Prayer text')).toHaveValue('Lord, hear us.');
        await expect(page.getByRole('switch', { name: 'Public prayer' })).toBeChecked();
        await page.locator('input[name="title"]').fill('Evening offering');
        await page.getByRole('button', { name: 'Save draft' }).click();
        await expect(badge).toHaveAccessibleName('Resume draft: Evening offering');
        await page.getByText('Evening offering', { exact: true }).click();
        await page.getByRole('button', { name: 'Create' }).click();
        await expect(page.locator('.prayer')).toHaveCount(1);
        await expect(page.locator('.prayer')).toContainText('Evening offering');
        await expect(badge).toHaveCount(0);
    });

    test('scrolls days horizontally inside the mobile prayer hero', async ({ page, context }) => {
        const prayer = await createPrayer(context.request, {
            days: Array.from({
                length: 12,
            }, (_, index) => ({
                dayNumber: index + 1,
                body: `Prayer for day ${index + 1}`,
            })),
        });
        await page.setViewportSize({
            width: 390,
            height: 844,
        });
        await page.goto(`/prayer/${prayer.id}`);
        await waitForHydration(page);
        const row = page.locator('.day-options');
        const hero = page.locator('.prayer-hero');
        expect(await row.evaluate((el) => el.clientWidth)).toBe(await hero.evaluate((el) => el.clientWidth));
        expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
        await page.getByLabel('Open day 12', {
            exact: true,
        }).click();
        await expect(page.getByText('Day 12 of 12')).toBeVisible();
        expect(await row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });

    test('switches prayer variants while keeping shared content', async ({ page, context }) => {
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        await page.locator('input[name="title"]').fill('Prayer with variants');
        await page.getByText('Prayer variants', {
            exact: true,
        }).click();
        await page.getByPlaceholder('This content appears every variant').fill('Shared opening');
        const names = page.getByPlaceholder('Variant name');
        await names.first().fill('Morning');
        await names.last().fill('Evening');
        const bodies = page.getByPlaceholder('Content for this variant');
        await bodies.first().fill('First intention');
        await bodies.last().fill('Second intention');
        await page.locator('.compact-header').getByRole('button', {
            name: 'Create',
        }).click();

        await expect(page.locator('.prayer .day-option').getByText('Evening')).toBeVisible();
        const list = await (await context.request.get('/api/prayers')).json();
        const prayer = list.find((item: { title: string }) => item.title === 'Prayer with variants');
        expect(prayer.hasVariants).toBe(true);
        await page.goto(`/prayer/${prayer.id}`);
        await waitForHydration(page);
        await expect(page.getByText('First intention')).toBeVisible();
        await page.getByRole('button', {
            name: 'Evening',
            exact: true,
        }).click();
        await expect(page.getByText('Second intention')).toBeVisible();
        await expect(page.getByText('Shared opening')).toBeVisible();
        await expect(page.getByText('First intention')).toHaveCount(0);
        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        await expect(names.last()).toHaveValue('Evening');
        await expect(bodies.last()).toHaveValue('Second intention');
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
        await page.locator('.compact-header').getByRole('button', { name: 'Create' }).click();

        await expect(page.locator('.prayer-item h3')).toContainText(['UI Novena']);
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

        function dayButton(day: number) {
            return preview.getByRole('button', { name: `Day ${day}`, exact: true });
        }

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

    test('keeps Add prayer in the grid and exposes list tools on desktop', async ({ page, context }) => {
        await createPrayer(context.request, { title: 'Morning offering' });
        await createPrayer(context.request, { title: 'Evening prayer' });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/');
        await waitForHydration(page);
        const grid = page.locator('.prayers');
        const add = grid.getByRole('button', { name: 'Add prayer' });
        const tools = page.getByRole('group', { name: 'Prayer list tools' });
        const reset = tools.getByRole('button', { name: 'Mark all not prayed' });
        const search = tools.getByRole('searchbox');
        await expect(add).toBeVisible();
        await expect(add).toHaveCSS('border-style', 'dashed');
        const last = (await grid.locator('.prayer').last().boundingBox())!;
        const tile = (await add.boundingBox())!;
        expect(tile.x).toBeGreaterThan(last.x);
        expect(tile.y).toBeCloseTo(last.y);
        expect(tile.width).toBeCloseTo(last.width, 0);
        await expect(reset).toBeDisabled();
        await grid.getByRole('button', { name: 'Prayer actions' }).first().click();
        await page.getByRole('menuitem', { name: 'Mark prayed' }).click();
        await expect(reset).toBeEnabled();
        await reset.click();
        await expect(grid.locator('.prayed-badge')).toHaveCount(0);
        await search.fill('Morning');
        await expect(grid.locator('.prayer')).toHaveCount(1);
        await search.clear();
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(tools).toBeHidden();
        await expect(page.getByRole('button', { name: 'Open prayer actions' })).toBeVisible();
        await add.click();
        await expect(page.locator('.compact-header').getByRole('button', { name: 'Create' })).toBeVisible();
    });

    test('desktop public logo animates on press and links to the prayer list', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/prayers/public');
        await waitForHydration(page);
        const logo = page.locator('.desktop-header .logo');
        await expect(logo).toHaveText('Public Prayers');
        await expect(logo).toHaveCSS('background-color', 'rgb(178, 34, 34)');
        const header = page.locator('.desktop-header');

        async function centerY(selector: string) {
            return header.locator(selector).evaluate(function getCenter(element) {
                const { top, height } = element.getBoundingClientRect();
                return top + height / 2;
            });
        }

        const logoCenter = await centerY('.logo');
        expect(await centerY('.desktop-links')).toBeCloseTo(logoCenter, 0);
        expect(await centerY('.desktop-account-trigger')).toBeCloseTo(logoCenter, 0);
        expect((await logo.boundingBox())!.y).toBeGreaterThan(20);
        await logo.hover();
        await page.mouse.down();
        await expect(logo).toHaveCSS('transform', 'matrix(0.9, 0, 0, 0.9, 0, 0)');
        await page.mouse.up();
        await expect(page).toHaveURL('/');
        await expect(logo).toHaveText('Prayer List');
    });

    test('desktop Home returns from the reader and protects unsaved edits', async ({ page, context }) => {
        const prayer = await createPrayer(context.request);
        await page.setViewportSize({ width: 1440, height: 900 });
        const home = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Home' });
        for (const suffix of ['', '/edit']) {
            await page.goto(`/prayer/${prayer.id}${suffix}`);
            await waitForHydration(page);
            await home.click();
            await expect(page).toHaveURL('/');
        }

        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        await page.locator('input[name="title"]').fill('Unsaved title');
        await home.click();
        await page.getByRole('button', { name: 'Keep editing' }).click();
        await expect(page.locator('input[name="title"]')).toHaveValue('Unsaved title');
        await home.click();
        await page.getByRole('button', { name: 'Discard' }).click();
        await expect(page).toHaveURL('/');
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

    test('enables and removes a thumbnail independently for each day', async ({ page, context }) => {
        const prayer = await createPrayer(context.request, {
            days: [
                { dayNumber: 1, body: 'First', thumbnailImageUrl: 'https://example.com/first.jpg' },
                { dayNumber: 2, body: 'Second' },
            ],
        });
        await page.setViewportSize({ width: 390, height: 844 });

        async function edit() {
            await page.goto(`/prayer/${prayer.id}/edit`);
            await waitForHydration(page);
        }

        await edit();
        const days = page.locator('.day-detail');
        const first = days.nth(0);
        const second = days.nth(1);
        const thumbnail = 'Thumbnail image URL';
        await expect(first.getByPlaceholder(thumbnail)).toHaveValue('https://example.com/first.jpg');
        await expect(second.getByPlaceholder(thumbnail)).toHaveCount(0);
        await first.getByText('Use day thumbnail').click();
        await expect(first.getByText('Drop or choose thumbnail image')).toHaveCount(0);
        await expect(first.getByPlaceholder('Description image URL')).toBeVisible();
        await second.getByText('Use day thumbnail').click();
        await second.getByPlaceholder(thumbnail).fill('https://example.com/second.jpg');
        await page.locator('.compact-header').getByText('Save', { exact: true }).click();
        await expect(page).toHaveURL(`/prayer/${prayer.id}`);
        await edit();
        await expect(first.getByPlaceholder(thumbnail)).toHaveCount(0);
        await expect(second.getByPlaceholder(thumbnail)).toHaveValue('https://example.com/second.jpg');
    });

    test('keeps mobile content blocks and days unboxed in both prayer forms', async ({ page, context }) => {
        const prayer = await createPrayer(context.request);
        await page.setViewportSize({ width: 390, height: 844 });
        for (const path of ['/', `/prayer/${prayer.id}/edit`]) {
            await page.goto(path);
            await waitForHydration(page);
            if (path === '/') {
                await page.locator('.add-prayer').click();
            }

            await page.getByText('Multi day prayer', { exact: true }).click();
            await expect(page.locator('.day-detail')).toHaveCount(2);
            for (const selector of ['.content-block', '.day-detail']) {
                const divider = page.locator(selector).nth(1);
                expect(await divider.evaluate((item) => getComputedStyle(item, '::before').height)).toBe('1px');
            }

            for (const section of await page.locator('.content-block, .day-detail').all()) {
                await expect(section).toHaveCSS('padding', '0px');
                await expect(section).toHaveCSS('border-width', '0px');
                await expect(section).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
            }

            await page.setViewportSize({ width: 800, height: 844 });
            await expect(page.locator('.day-detail').first()).not.toHaveCSS('padding', '0px');
            await page.setViewportSize({ width: 390, height: 844 });
        }
    });

    test('keeps edit options and actions available through scrolling and resizing', async ({ page, context }) => {
        const prayer = await createPrayer(context.request, { title: 'Prayer for Peace' });
        await page.setViewportSize({ width: 1440, height: 800 });
        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        const panel = page.locator('.edit-mode');
        const fields = page.locator('.edit-fields');
        const bar = page.locator('.compact-header');
        const actions = page.locator('.prayer-form .btns');
        await expect(panel.getByRole('switch')).toHaveCount(4);
        await expect(panel.locator('time')).toHaveCount(2);
        await expect(panel.getByText('Last edited')).toBeVisible();
        expect((await panel.boundingBox())!.x).toBeGreaterThan((await fields.boundingBox())!.x);
        const count = panel.getByRole('spinbutton', { name: 'Days' });
        await expect(count).toBeHidden();
        await panel.getByText('Multi day prayer').click();
        await expect(count).toHaveValue('2');
        await panel.getByLabel('Add a day').click();
        await expect(fields.locator('.day-detail')).toHaveCount(3);
        await panel.getByLabel('Remove a day').click();
        await expect(fields.locator('.day-detail')).toHaveCount(2);
        await count.fill('4');
        await expect(fields.locator('.day-detail')).toHaveCount(4);
        await page.locator('input[name="title"]').fill('Edited prayer');
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(panel).toBeInViewport();
        await expect(actions.getByText('Save Changes')).toBeInViewport();
        await actions.getByText('Cancel').click();
        await page.getByRole('button', { name: 'Keep editing' }).click();
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(count).toHaveValue('4');
        await expect(panel.getByRole('switch', { name: 'Multi day prayer' })).toBeChecked();
        expect((await panel.boundingBox())!.y).toBeLessThan((await fields.boundingBox())!.y);
        expect((await actions.boundingBox())!.y).toBeGreaterThan((await fields.boundingBox())!.y);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(panel).not.toBeInViewport();
        await expect(bar.getByText('Cancel')).toBeInViewport();
        await bar.getByText('Cancel').click();
        await page.getByRole('button', { name: 'Keep editing' }).click();
        await bar.getByText('Save', { exact: true }).click();
        await expect(page).toHaveURL(`/prayer/${prayer.id}`);
        await expect(page.locator('h1')).toHaveText('Edited prayer');
    });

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
