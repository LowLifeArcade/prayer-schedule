import { expect, test, type Page } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
);

async function addFirstDynamicSection(page: Page) {
    const sections = page.locator('.content-block.dynamic');
    await expect(sections).toHaveCount(0);
    await page.getByRole('button', {
        name: 'Add dynamic section',
    }).click();
    await expect(sections).toHaveCount(1);
}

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

    test('explains rejected creates and keeps the prayer available to correct', async ({ page }) => {
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        const create = page.locator('.compact-header').getByRole('button', {
            name: 'Create',
        });
        const title = page.locator('input[name="title"]');
        const warning = page.getByText('Please enter a prayer title before saving.');
        await expect(warning).toBeHidden();
        await create.click();
        await expect(title).toBeFocused();
        await expect(warning).toBeVisible();
        await title.fill('   ');
        await create.click();
        await expect(title).toHaveAttribute('aria-invalid', 'true');
        await title.fill('Prayer for peace');
        await expect(warning).toBeHidden();
        await page.getByPlaceholder('Prayer text').fill('For peace.');
        await page.locator('summary').filter({
            hasText: 'Prayer details',
        }).click();
        const link = page.getByLabel('Attribution link');
        await link.fill('ftp://example.org');
        await create.click();
        await expect(page.locator('.prayer-form [role=alert]')).toHaveText('Use a valid HTTP or HTTPS attribution link');
        await expect(page.getByPlaceholder('Prayer text')).toHaveValue('For peace.');
        await link.fill('https://example.org');
        await create.click();
        await expect(page.locator('.prayer-item h3')).toContainText(['Prayer for peace']);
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

        await imageBlock.getByPlaceholder('Optional image title').fill('Our Lady');
        await imageBlock.getByPlaceholder('Image description').fill('Mary at prayer');
        const text = page.getByPlaceholder('Prayer text');
        await text.press('End');
        await page.getByLabel('Insert image').selectOption({
            label: '1. Our Lady',
        });
        await expect(text).toHaveValue('Opening prayer text\n{{image:Our Lady}}\n');
        const up = imageBlock.getByLabel('Move block up');
        await expect(up).toBeDisabled();
        await page.locator('.text-editor .preview').click();
        await expect(page.locator('.sample').getByAltText('Mary at prayer')).toBeVisible();
        const displayTitle = imageBlock.getByRole('checkbox', {
            name: 'Display image title',
        });
        const heading = page.locator('.sample h4');
        await expect(displayTitle).not.toBeChecked();
        await expect(heading).toHaveCount(0);
        await imageBlock.getByText('Display image title').click();
        await expect(heading).toHaveText('Our Lady');
        await imageBlock.getByText('Display image title').click();
        await expect(heading).toHaveCount(0);
        await page.locator('.text-editor .preview').click();
        await text.fill('Opening prayer text');
        await expect(up).toBeEnabled();
        await text.fill('Opening prayer text\n{{image:Our Lady}}\nAmen');
        await imageBlock.getByLabel('Rename image').click();
        await page.getByRole('dialog').getByText('Rename image', {
            exact: true,
        }).click();
        const imageTitle = imageBlock.getByPlaceholder('Optional image title');
        await imageTitle.fill('Mother of God');
        await imageTitle.blur();
        await expect(text).toHaveValue('Opening prayer text\n{{image:Mother of God}}\nAmen');
        await expect(up).toBeDisabled();

        await page.getByText('Read image as text', { exact: true }).locator('input[type=file]').setInputFiles({
            name: 'prayer.png',
            mimeType: 'image/png',
            buffer: tinyPng,
        });
        await expect(page.getByPlaceholder('Optional section title')).toHaveCount(0);
        await expect(page.getByPlaceholder('Prayer text').last()).toHaveValue('Imported Hail Mary text');

        await page.locator('.compact-header').getByRole('button', { name: 'Create' }).click();
        await expect(page.locator('.prayer').filter({ hasText: 'UI Prayer' })).toBeVisible();
        const prayers = await (await page.request.get('/api/prayers')).json();
        const saved = prayers.find((item: { title: string }) => item.title === 'UI Prayer');
        await page.goto(`/prayer/${saved.id}`);
        await waitForHydration(page);
        const parts = page.locator('.prayer-content .prayer-section');
        await expect(parts.nth(0)).toContainText('Opening prayer text');
        await expect(parts.nth(1).getByAltText('Mary at prayer')).toBeVisible();
        await expect(parts.nth(1).locator('.section-title')).toHaveCount(0);
        await expect(parts.nth(2)).toContainText('Amen');
        await expect(parts.locator('img')).toHaveCount(1);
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
        await addFirstDynamicSection(page);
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
        await addFirstDynamicSection(page);
        const names = page.getByPlaceholder('Variant name');
        await names.first().fill('Morning');
        await names.last().fill('Evening');
        const bodies = page.getByPlaceholder('Content for this variant');
        await expect(bodies).toHaveCount(1);
        await bodies.first().fill('First intention');
        await page.getByRole('button', {
            name: 'Add Variant Section',
            exact: true,
        }).click();
        await expect(bodies).toHaveCount(2);
        await expect(page.locator('.dynamic-day h5').last()).toHaveText('Evening');
        await bodies.last().fill('Second intention');
        const grouping = page.getByRole('switch', {
            name: 'Group by variant',
        });
        await grouping.press('Space');
        const evening = page.locator('.grouped-day').last();
        await expect(evening.locator('h5').first()).toHaveText('Evening');
        await expect(evening.locator('textarea')).toHaveValue('Second intention');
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

    test.describe('touch editor', () => {
        test.use({
            hasTouch: true,
            viewport: {
                width: 375,
                height: 812,
            },
        });

        test('taps disabled arrows to show and dismiss the placement hint', async ({ page }) => {
            await page.goto('/');
            await waitForHydration(page);
            await page.locator('.add-prayer').tap();
            await page.locator('input[name="title"]').fill('Touch Novena');
            await page.getByText('Multi day prayer', {
                exact: true,
            }).tap();
            await addFirstDynamicSection(page);
            await page.getByPlaceholder('Dynamic section name').fill('Intention');
            const body = page.locator('.content-block textarea').first();
            await body.fill('{{dynamic:Intention}}');
            const controls = page.getByRole('group', {
                name: 'Section order',
            }).filter({
                hasText: 'Markdown controls',
            });
            const tooltip = controls.getByRole('tooltip');
            await controls.tap({
                position: {
                    x: 20,
                    y: 20,
                },
            });
            await expect(tooltip).toBeVisible();
            await expect(tooltip).toBeInViewport({
                ratio: 1,
            });
            await controls.tap({
                position: {
                    x: 65,
                    y: 20,
                },
            });
            await expect(tooltip).toBeHidden();
            await controls.tap();
            await body.tap();
            await expect(tooltip).toBeHidden();
        });
    });

    test('expands days independently inside each dynamic section', async ({ page }) => {
        await page.goto('/');
        await waitForHydration(page);
        await page.locator('.add-prayer').click();
        await page.getByText('Multi day prayer', {
            exact: true,
        }).click();
        const actions = page.locator('.content-add-actions');
        await expect(actions.locator('button')).toHaveText(['Add static section', 'Add dynamic section', 'Add image']);
        await actions.getByRole('button', {
            name: 'Add static section',
        }).click();
        await expect(page.getByPlaceholder('This content appears every day')).toHaveCount(2);
        await addFirstDynamicSection(page);
        await page.getByRole('button', {
            name: 'Add dynamic section',
        }).click();
        const sections = page.locator('.content-block.dynamic');
        const first = sections.first();
        const second = sections.last();
        await expect(sections).toHaveCount(2);
        await expect(first.locator('.dynamic-day')).toHaveCount(1);
        const add = first.getByRole('button', {
            name: 'Add Day Section',
            exact: true,
        });
        await add.click();
        await expect(first.locator('.dynamic-day')).toHaveCount(2);
        await expect(first.locator('textarea').last()).toBeFocused();
        await expect(page.locator('.day-detail')).toHaveCount(2);
        await add.click();
        await expect(first.locator('.dynamic-day')).toHaveCount(3);
        await expect(page.locator('.day-detail')).toHaveCount(3);
        await expect(second.locator('.dynamic-day')).toHaveCount(1);
        const grouping = page.getByRole('switch', {
            name: 'Group by day',
        });
        await first.locator('textarea').last().fill('Third day');
        await grouping.press('Space');
        const entries = page.locator('.grouped-day').last().locator('textarea');
        await expect(entries).toHaveCount(2);
        await expect(entries.first()).toHaveValue('Third day');
        await entries.last().fill('Third day intention');
        await grouping.press('Space');
        await expect(second.locator('textarea').last()).toHaveValue('Third day intention');
    });

    test('preserves existing static and dynamic headings when editing text', async ({ page, context }) => {
        const prayer = await createPrayer(context.request, {
            days: [
                {
                    dayNumber: 1,
                },
                {
                    dayNumber: 2,
                },
            ],
            contentBlocks: [
                {
                    id: 'opening',
                    type: 'static',
                    title: 'Opening',
                    body: 'Come, Holy Spirit.',
                },
                {
                    id: 'daily',
                    type: 'dynamic',
                    days: [
                        {
                            dayNumber: 1,
                            title: 'For peace',
                            body: 'Hear us.',
                        },
                    ],
                },
            ],
        });
        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        await expect(page.getByPlaceholder('Optional section title')).toHaveCount(0);
        const opening = page.getByPlaceholder('This content appears every day');
        const daily = page.locator('.dynamic-day textarea').first();
        await expect(opening).toHaveValue('## Opening\nCome, Holy Spirit.');
        await expect(daily).toHaveValue('## For peace\nHear us.');
        await opening.fill('## Invocation\nCome, Holy Spirit.');
        await daily.fill('## For unity\nLord, hear our prayer.');
        await page.locator('.compact-header').getByText('Save', {
            exact: true,
        }).click();
        await expect(page.locator('.prayer-section :is(h2, h3)')).toHaveText(['Invocation', 'For unity']);
        await page.goto(`/prayer/${prayer.id}/edit`);
        await waitForHydration(page);
        await expect(opening).toHaveValue('## Invocation\nCome, Holy Spirit.');
        await expect(daily).toHaveValue('## For unity\nLord, hear our prayer.');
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
        await addFirstDynamicSection(page);
        const sectionName = page.getByPlaceholder('Dynamic section name');
        await sectionName.fill('Meditation');
        await sectionName.blur();
        await expect(sectionName).toBeDisabled();
        const rename = page.getByRole('button', {
            name: 'Rename dynamic section',
        });
        const modal = page.getByRole('dialog', {
            name: 'Rename section?',
        });
        const staticText = page.locator('.content-block textarea').first();
        await staticText.fill('{{dynamic:Meditation}}');
        await rename.click();
        await expect(modal).toContainText('will update automatically');
        await modal.getByRole('button', {
            name: 'Cancel',
        }).click();
        await expect(modal).toBeHidden();
        await expect(sectionName).toBeDisabled();
        await expect(sectionName).toHaveValue('Meditation');
        await rename.click();
        await modal.getByRole('button', {
            name: 'Rename section',
        }).click();
        await expect(modal).toBeHidden();
        await expect(sectionName).toBeFocused();
        await sectionName.fill('Daily meditation');
        await sectionName.press('Enter');
        await expect(sectionName).toBeDisabled();
        const header = page.locator('.content-block.dynamic .content-block-header');
        const moveUp = header.getByRole('button', {
            name: 'Move block up',
        });
        await expect(staticText).toHaveValue('{{dynamic:Daily meditation}}');
        await expect(moveUp).toBeDisabled();
        await expect(header.getByRole('button', {
            name: 'Move block down',
        })).toBeDisabled();
        const controls = header.getByRole('group', {
            name: 'Section order',
        });
        const tooltip = header.getByRole('tooltip');
        await controls.hover();
        await expect(tooltip).toContainText('Markdown controls where this section appears');
        await sectionName.hover();
        await expect(tooltip).toBeHidden();
        await controls.focus();
        await expect(tooltip).toBeVisible();
        await staticText.clear();
        await expect(moveUp).toBeEnabled();
        const showName = header.getByRole('checkbox', {
            name: 'Display section name',
        });
        await expect(showName).not.toBeChecked();
        await page.getByText('Display section name', {
            exact: true,
        }).click();
        await expect(showName).toBeChecked();
        await page.getByText('Day details (3)').click();
        await page.getByPlaceholder('Optional day title').nth(0).fill('Hope');
        await page.getByPlaceholder('Optional day title').nth(1).fill('Faith');
        await expect(page.getByPlaceholder('Optional section title')).toHaveCount(0);
        await page.locator('.dynamic-day textarea').first().fill('## Trust\nFirst day from UI');
        const addDay = page.getByRole('button', {
            name: 'Add Day Section',
            exact: true,
        });
        await addDay.click();
        await page.locator('.dynamic-day textarea').nth(1).fill('Second day from UI');
        await addDay.click();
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
        await expect(page.locator('.dynamic-day')).toHaveCount(3);
        await expect(page.locator('.dynamic-day textarea').last()).toHaveValue('Third day from UI');
        await page.getByText('Display section name', {
            exact: true,
        }).click();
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
        await expect(sectionName).toHaveValue('Daily meditation');
        await expect(sectionName).toBeDisabled();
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
        const search = tools.getByRole('searchbox');
        await expect(add).toBeVisible();
        await expect(add).toHaveCSS('border-style', 'dashed');
        const last = (await grid.locator('.prayer').last().boundingBox())!;
        const tile = (await add.boundingBox())!;
        expect(tile.x).toBeGreaterThan(last.x);
        expect(tile.y).toBeCloseTo(last.y);
        expect(tile.width).toBeCloseTo(last.width, 0);
        await expect(tools.getByText('Mark all not prayed')).toHaveCount(0);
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
        await page.getByText('Day details (2)').click();
        await first.locator('summary').click();
        await second.locator('summary').click();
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
            await expect(page.getByPlaceholder('Defaults to your profile name')).toBeHidden();
            await page.locator('.day-stepper input').fill('9');
            const summary = page.getByText('Day details (9)');
            await expect(summary).toBeVisible();
            const lastDay = page.locator('.day-detail').last();
            await expect(lastDay).toBeHidden();
            await summary.click();
            await expect(lastDay).toBeVisible();
            await summary.click();
            await expect(lastDay).toBeHidden();
            await summary.click();
            await addFirstDynamicSection(page);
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
        // Give the scrolling assertions a long form even when optional details start collapsed.
        await fields.getByText('Day details (4)').click();
        await expect(fields.locator('.day-detail').last()).toBeVisible();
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
