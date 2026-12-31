import { test, expect } from '@playwright/test';
import { resetTestData, loginAs, createPrayer, waitForHydration } from './helpers';

const listing = {
    title: 'Evening Litany',
    category: 'Litanies',
    description: 'For the close of the day.',
    showPreview: true,
    visibility: 'public',
    contentBlocks: [{ type: 'static', body: 'Grant us peace.' }],
};
test.beforeEach(async ({ context }) => {
    await resetTestData(context.request);
    await loginAs(context.request);
});

test('listing fields survive drafts and publication, and editing preserves prayer progress', async ({ page, context }) => {
    const api = context.request;
    const draft = await createPrayer(api, { ...listing, isDraft: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/prayer/${draft.id}/edit`);
    await waitForHydration(page);
    const description = page.getByLabel('Description', { exact: true });
    await expect(description).toBeHidden();
    await page.locator('summary', {
        hasText: 'Prayer details',
    }).click();
    await expect(description).toHaveValue(listing.description);
    await expect(description).toHaveAttribute('maxlength', '280');
    await expect(page.getByLabel('Category')).toHaveValue('Litanies');
    await expect(page.getByRole('switch', { name: 'Show prayer preview' })).toBeChecked();
    await description.fill('An evening prayer for families.');
    await page.getByLabel('Category').selectOption('Daily prayers');
    await page.getByText('Show prayer preview', { exact: true }).click();
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL('/');
    const path = `/api/prayer/${draft.id}`;
    expect(await (await api.get(path)).json()).toMatchObject({
        category: 'Daily prayers', description: 'An evening prayer for families.', showPreview: false,
    });
    expect((await api.post(path + '/progress', { data: { dayNumber: 1 } })).ok()).toBe(true);
    expect((await api.put(path, { data: listing })).ok()).toBe(true);
    expect(await (await api.get('/api/prayers')).json()).toContainEqual(expect.objectContaining({ id: draft.id, isPrayed: true }));
    for (const invalid of [{ description: 'a'.repeat(281) }, { category: 'Unknown' }]) {
        expect((await api.put(path, { data: { ...listing, ...invalid } })).status()).toBe(422);
    }

    expect(await (await api.get(path)).json()).toMatchObject({ category: 'Litanies', description: listing.description });
});

test('counts a prayer once per person across days and removes only their mark on undo', async ({ context }) => {
    const api = context.request;
    const item = await createPrayer(api, { ...listing, days: [{ dayNumber: 1 }, { dayNumber: 2 }] });
    const path = `/api/prayer/${item.id}`;

    function mark(dayNumber: number, isComplete = true) {
        return api.post(path + '/progress', { data: { dayNumber, isComplete } });
    }

    async function summary() {
        return (await (await api.get('/api/prayers/public')).json()).find((row: { id: string }) => row.id === item.id);
    }

    expect(await summary()).toMatchObject({
        listCount: 1,
        prayerCount: 0,
        totalDays: 2,
        isOwner: true,
    });
    await loginAs(api, 'member');
    expect((await mark(1)).ok()).toBe(true);
    expect(await summary()).toMatchObject({
        isPrayed: true,
        prayerCount: 1,
    });
    for (const listName of ['default', 'default', 'second']) {
        expect((await api.post(path + '/add', { data: { listName } })).ok()).toBe(true);
    }

    expect((await mark(3)).status()).toBe(404);
    for (const day of [1, 1, 2]) expect((await mark(day)).ok()).toBe(true);
    expect(await summary()).toMatchObject({
        listCount: 2,
        prayerCount: 1,
        totalDays: 2,
    });
    await loginAs(api);
    expect((await mark(1)).ok()).toBe(true);
    expect(await summary()).toMatchObject({ prayerCount: 2 });
    await loginAs(api, 'member');
    for (let n = 0; n < 2; n++) expect((await mark(2, false)).ok()).toBe(true);
    expect(await summary()).toMatchObject({ prayerCount: 1 });
    await api.delete('/api/prayer', { params: { id: item.id } });
    expect(await summary()).toMatchObject({
        listCount: 1,
        isAdded: false,
    });
    await context.clearCookies();
    expect((await mark(1)).status()).toBe(401);
    expect(await summary()).toMatchObject({ prayerCount: 1, isOwner: false, isAdded: false });
});

test('only public prayers expose embedded covers', async ({ context }) => {
    const api = context.request;
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const item = await createPrayer(api, { ...listing, contentBlocks: [{ type: 'image', imageUrl: png }, ...listing.contentBlocks] });
    const path = `/api/prayer/${item.id}`;
    const result = await (await api.get('/api/prayers/public')).json();
    expect(result).toContainEqual(expect.objectContaining({ id: item.id, imageUrl: path + '/cover' }));
    expect(JSON.stringify(result)).not.toContain(png);
    const cover = await api.get(path + '/cover');
    expect(cover.headers()['content-type']).toContain('image/png');
    expect(await cover.body()).toEqual(Buffer.from(png.split(',')[1]!, 'base64'));
    for (const state of [{ visibility: 'private' }, { isDraft: true }]) {
        const hidden = await createPrayer(api, { ...listing, ...state });
        const url = `/api/prayer/${hidden.id}`;
        expect((await api.get(url + '/cover')).status()).toBe(404);
    }

    await api.delete('/api/prayer', { params: { id: item.id } });
    expect((await api.get(path + '/cover')).status()).toBe(404);
    expect((await api.post(path + '/progress', { data: { dayNumber: 1 } })).status()).toBe(404);
});

test('visitors can browse, filter and preview, members can add from a tile', async ({ page, context }) => {
    const api = context.request;
    await createPrayer(api, listing);
    await createPrayer(api, { ...listing, title: 'Prayer for the sick', category: 'Intercession', showPreview: false });
    await createPrayer(api, { ...listing, title: 'Morning prayer', description: '', category: '', showPreview: false });
    await context.clearCookies();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/prayers/public');
    await waitForHydration(page);
    const tile = page.locator('article').filter({ hasText: listing.title });
    await expect(tile).toContainText(listing.description);
    await expect(tile).toContainText('Grant us peace.');
    await expect(tile).toContainText('Test Owner');
    await expect(tile.getByRole('img', { name: 'Prayed 0 times' })).toBeVisible();
    await expect(page.locator('article').filter({ hasText: 'Prayer for the sick' })).not.toContainText('Grant us peace.');
    await expect(page.locator('article').filter({
        hasText: 'Morning prayer',
    })).not.toContainText('Grant us peace.');
    await page.getByRole('button', { name: 'Litanies', exact: true }).click();
    await expect(page.getByText('Prayer for the sick', { exact: true })).toBeHidden();
    await page.getByRole('searchbox').fill('no-match-xyz');
    await expect(page.getByText('No matching prayers.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await tile.getByRole('button', { name: 'Preview Evening Litany' }).click();
    await expect(page.getByRole('dialog')).toContainText('Grant us peace.');
    await page.keyboard.press('Escape');
    await loginAs(api, 'member');
    await page.reload();
    await waitForHydration(page);
    await tile.getByRole('button', { name: /Add to my prayers/ }).click();
    await expect(tile.getByRole('button', {
        name: /Remove from prayers/,
    })).toHaveText('2');
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(tile).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('handles a longer gallery and later-day thumbnails without exposing draft metadata', async ({ context, page }) => {
    const api = context.request;
    const group = 'Discovery gallery';
    for (let i = 0; i < 19; i++) {
        await createPrayer(api, { ...listing, title: group + ' ' + i, description: 'x'.repeat(280) });
    }

    const item = await createPrayer(api, {
        ...listing, title: group + ' Novena', category: 'Novenas',
        days: [{ dayNumber: 1 }, { dayNumber: 2, imageUrl: 'https://example.com/day.jpg', thumbnailImageUrl: 'https://example.com/thumb.jpg' }],
    });
    await createPrayer(api, { ...listing, title: group + ' Draft', isDraft: true });
    await page.route('https://example.com/**', (route) => route.abort());
    await page.setViewportSize({ width: 1440, height: 880 });
    await page.goto('/prayers/public');
    await waitForHydration(page);
    await page.getByRole('searchbox').fill(group);
    await expect(page.locator('.tile')).toHaveCount(18);
    await page.locator('.tile').last().scrollIntoViewIfNeeded();
    await expect(page.locator('.tile')).toHaveCount(20);
    await expect(page.getByText(group + ' Draft')).toHaveCount(0);
    await page.getByRole('button', { name: 'Multi-day', exact: true }).click();
    await expect(page.locator('.tile')).toHaveCount(1);
    await expect(page.locator('.tile')).toContainText('Novena');
    const library = await (await api.get('/api/prayers/public')).json();
    expect(library).toContainEqual(expect.objectContaining({ id: item.id, imageUrl: 'https://example.com/thumb.jpg' }));
    await page.setViewportSize({ width: 320, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('reader and list update the public prayed total, including bulk undo', async ({ page, context }) => {
    const item = await createPrayer(context.request, listing);
    const path = `/prayer/${item.id}`;
    const tile = page.locator('.tile').filter({ hasText: listing.title });
    const card = page.locator('.prayer').filter({ hasText: listing.title });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await waitForHydration(page);
    await page.getByRole('button', { name: 'Mark prayed', exact: true }).click();
    await expect(card.locator('.prayed-badge')).toBeVisible();
    await page.goto('/prayers/public');
    await expect(tile.getByRole('img', { name: 'Prayed 1 time' })).toBeVisible();
    await page.goto(path);
    await waitForHydration(page);
    const prayedCheck = page.getByRole('img', {
        name: 'Prayed today',
    });
    await expect(prayedCheck).toBeVisible();
    await expect(page.locator('.prayer-navigation')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const details = page.getByRole('dialog', {
        name: 'Prayer details',
    });
    const trigger = page.getByRole('button', {
        name: 'Open prayer actions',
    });
    await expect(page.locator('.prayer-byline')).toBeHidden();
    await expect(page.locator('.prayer-hero .prayer-details-trigger')).toBeVisible();
    await expect(page.locator('.desktop-header .prayer-details-trigger')).toHaveCount(0);
    await trigger.click();
    await expect(details).toContainText('Prayed 1 time');
    await expect(details.getByRole('link')).toBeVisible();
    await expect(
        details.getByRole('button', {
            name: 'Edit',
        }),
    ).toBeVisible();
    await expect(
        details.getByRole('button', {
            name: 'Copy prayer link',
        }),
    ).toBeVisible();
    const desktop = await details.boundingBox();
    expect(desktop!.y + desktop!.height / 2).toBeCloseTo(450, 0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await page.setViewportSize({
        width: 390,
        height: 844,
    });
    await expect(prayedCheck).toBeVisible();
    await expect(page.locator('.compact-header')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page.locator('.search-toggle + .prayer-details-trigger')).toBeVisible();
    await trigger.click();
    await expect(details).toBeVisible();
    await expect.poll(async function sheetBottom() {
        const mobile = await details.boundingBox();
        return mobile!.y + mobile!.height;
    }).toBeCloseTo(844, 0);
    await details
        .getByRole('button', {
            name: 'Close prayer details',
        })
        .click();
    await expect(details).toBeHidden();
    await page.setViewportSize({
        width: 1440,
        height: 900,
    });
    await page.getByRole('button', { name: 'Mark not prayed', exact: true }).click();
    await expect(prayedCheck).toBeHidden();
    await expect(page.getByRole('button', { name: 'Mark prayed', exact: true })).toBeVisible();
    await page.goto('/');
    await waitForHydration(page);
    await card.getByRole('button', { name: 'Prayer actions' }).click();
    await page.getByRole('menuitem', { name: 'Mark prayed' }).click();
    await expect(card.locator('.prayed-badge')).toBeVisible();
    await page.getByRole('button', {
        name: 'Open account menu',
    }).click();
    await expect(page.locator('.account-identity:visible')).toHaveAttribute('href', /^\/profile\//);
    await page.getByRole('link', {
        name: 'Settings',
    }).click();
    await expect(page.getByRole('group', {
        name: 'Color theme',
    })).toBeVisible();
    const toggle = page.getByRole('switch');
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await page.reload();
    await waitForHydration(page);
    await expect(toggle).not.toBeChecked();
    await page.getByRole('button', {
        name: 'Mark all not prayed',
    }).click();
    await expect(page.getByText('All prayers marked not prayed.')).toBeVisible();
    await page.goto('/');
    await expect(card).toBeVisible();
    await expect(card.locator('.prayed-badge')).toHaveCount(0);
    await page.goto('/prayers/public');
    await expect(tile.getByRole('img', { name: 'Prayed 0 times' })).toBeVisible();
});

test('an open list requests fresh markers at 2 am Pacific without a reload', async ({ page, context }) => {
    const item = await createPrayer(context.request, listing);
    await context.request.post(`/api/prayer/${item.id}/progress`, { data: { dayNumber: 1 } });
    await page.clock.install({ time: new Date('2026-08-01T08:59:00Z') });
    await page.goto('/');
    await waitForHydration(page);
    await expect(page.locator('.prayed-badge')).toBeVisible();
    const updated = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/prayers');
    await page.clock.fastForward(61000);
    expect((await updated).ok()).toBe(true);
});

test('mobile navigation stays hidden during a reading pause until scrolling up', async function mobileBar({ page, context }) {
    const item = await createPrayer(context.request, {
        ...listing,
        contentBlocks: [
            {
                type: 'static',
                body: 'Grant us peace. '.repeat(150),
            },
        ],
    });
    await page.setViewportSize({
        width: 390,
        height: 844,
    });
    await page.goto(`/prayer/${item.id}`);
    await waitForHydration(page);
    const bar = page.locator('.bottom-bar');
    await expect(bar).toHaveCSS('opacity', '1');
    await page.evaluate(() => window.scrollTo(0, 500));
    await expect(bar).toHaveCSS('opacity', '0');
    await expect(page.locator('.v-prayer')).not.toHaveClass(/is-scrolling/);
    await expect(bar).toHaveCSS('opacity', '0');
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(bar).toHaveCSS('opacity', '1');
});

test('personal tags replace inherited tags only for the member', async ({ page, context }) => {
    const api = context.request;
    const item = await createPrayer(api, {
        ...listing,
        tags: ['Evening', 'Family'],
        author: 'St. Thérèse',
        century: 19,
        attribution: 'https://example.org/source',
    });
    await loginAs(api, 'member');
    await api.post(`/api/prayer/${item.id}/add`, {
        data: {},
    });
    await page.goto('/');
    await waitForHydration(page);
    const card = page.locator('.prayer-item').filter({
        hasText: listing.title,
    });
    await expect(card.locator('.prayer-tags')).toContainText('Family');
    await card.locator('.ctx-menu-btn').click();
    await page.getByText('Edit my tags').click();
    await page.getByRole('button', {
        name: 'Remove Family',
    }).click();
    await page.getByLabel('My tags', {
        exact: true,
    }).fill('Personal');
    const save = page.getByRole('button', {
        name: 'Save tags',
    });
    const restore = page.getByRole('button', {
        name: 'Restore creator’s tags',
    });
    for (const width of [1440, 375]) {
        await page.setViewportSize({
            width,
            height: 844,
        });
        await expect(save).toBeVisible();
        await expect(restore).toBeVisible();
        await expect.poll(async () => {
            const first = await save.boundingBox();
            const second = await restore.boundingBox();
            if (!first || !second || first.height < 44 || second.height < 44) {
                return false;
            }

            return width < 480
                ? second.y > first.y + first.height
                : second.x > first.x + first.width;
        }).toBe(true);
    }

    await save.click();
    await expect(card.locator('.prayer-tags')).toHaveText('EveningPersonal');
    await loginAs(api);
    expect(await (await api.get('/api/prayers/tags')).json()).not.toContain('Personal');
    expect(await (await api.get('/api/prayers/public')).json()).toContainEqual(expect.objectContaining({
        id: item.id,
        tags: ['Evening', 'Family'],
        author: 'St. Thérèse',
        century: 19,
    }));
});

test('previous prayers filter includes only the last batch and guides the reader', async ({ page, context }) => {
    const api = context.request;
    await createPrayer(api, {
        title: 'Unrelated prayer',
    });
    const first = await createPrayer(api, {
        title: 'Last week',
    });
    await page.route('**/api/prayers', async route => {
        const response = await route.fetch();
        const rows = await response.json();
        for (const row of rows) {
            row.previousDate = row.id === first.id ? '2026-01-08' : null;
        }

        await route.fulfill({
            response,
            json: rows,
        });
    });
    // Navigate client-side so the fixture intercepts the list request after SSR.
    await page.setViewportSize({
        width: 1440,
        height: 900,
    });
    await page.goto('/prayers/public');
    await waitForHydration(page);
    await page.locator('.desktop-header .brand').click();
    await page.getByText('Previously prayed', {
        exact: false,
    }).click();
    await expect(page.locator('.prayer-item')).toHaveCount(1);
    await page.getByText('Begin praying').click();
    await expect(page).toHaveURL(new RegExp('/prayer/' + first.id));
    await page.getByRole('button', {
        name: 'Mark prayed',
        exact: true,
    }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('.prayer-item')).toHaveCount(1);
});

test('public preview counts a daily mark without adding to the list and supports hiding tags', async ({ page, context }) => {
    await createPrayer(context.request, {
        ...listing,
        tags: ['Evening'],
    });
    await loginAs(context.request, 'member');
    await page.setViewportSize({
        width: 390,
        height: 844,
    });
    await page.goto('/prayers/public');
    await waitForHydration(page);
    const tile = page.locator('.tile').filter({
        hasText: listing.title,
    });
    await page.locator('.search-toggle').click();
    const fontSize = await page.locator('.search-field input').evaluate(input => getComputedStyle(input).fontSize);
    expect(parseFloat(fontSize)).toBeGreaterThanOrEqual(16);
    await page.locator('.search-toggle').click();
    await page.locator('.dots-button').click();
    await page.getByText('Hide tags', {
        exact: true,
    }).filter({
        visible: true,
    }).click();
    await expect(tile.locator('.prayer-tags')).toBeHidden();
    await tile.locator('.preview').click();
    await page.getByRole('button', {
        name: 'Mark prayed',
    }).click();
    await expect(page.getByRole('button', {
        name: /Prayed today/,
    })).toBeDisabled();
    await page.reload();
    await waitForHydration(page);
    await expect(tile.locator('.prayer-tags')).toBeHidden();
    await expect(tile.locator('.prayer-count')).toContainText('1');
    await expect(tile.locator('footer button')).toHaveAttribute('aria-pressed', 'false');
});
