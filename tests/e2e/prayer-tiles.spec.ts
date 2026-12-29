import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';
import type { PrayerSummary } from '../../shared/prayer';

test('personal tiles and order survive removal and re-adding', async ({ page, context }) => {
    const api = context.request;
    await resetTestData(api);
    await loginBrowser(context);
    for (const title of ['Angelus', 'Glory Be', 'Hail Mary']) {
        await createPrayer(api, {
            title,
            visibility: 'public',
        });
    }

    const prayers: PrayerSummary[] = await (await api.get('/api/prayers')).json();
    const item = prayers.sort((a, b) => a.pos - b.pos)[1]!;
    await page.setViewportSize({
        width: 390,
        height: 740,
    });
    await page.goto('/');
    await waitForHydration(page);
    const tile = page.locator('.prayer-item').filter({
        hasText: item.title,
    });
    await tile.getByLabel('Prayer actions').click();
    const menu = tile.getByRole('menu');
    await expect(menu).toBeInViewport({
        ratio: 1,
    });
    await menu.getByLabel('Rose').click();
    await expect(tile.locator('.marker-ribbon')).toHaveAttribute('fill', '#c85368');
    for (const size of ['2x1', '1x2', '2x2']) {
        await menu.getByText(size.replace('x', '×')).click();
        await expect(tile).toHaveAttribute('data-size', size);
        await expect(tile).toHaveCSS('grid-column-start', size.startsWith('2') ? 'span 2' : 'auto');
        await expect(tile).toHaveCSS('grid-row-start', size.endsWith('2') ? 'span 2' : 'auto');
    }

    await page.keyboard.press('Escape');
    const title = tile.locator('h3');
    const fontSize = await title.evaluate((heading) => getComputedStyle(heading).fontSize);
    await page.reload();
    await waitForHydration(page);
    await expect(tile).toHaveAttribute('data-size', '2x2');
    await expect(tile).toHaveCSS('grid-column-start', 'span 2');
    await expect(tile).toHaveCSS('grid-row-start', 'span 2');
    await expect(title).toHaveCSS('font-size', fontSize);
    await expect(tile.locator('.title')).toHaveCSS('display', 'grid');
    await title.click();
    await page.getByRole('button', {
        name: 'Close prayer',
        exact: true,
    }).click();
    await expect(tile).toBeInViewport();
    const path = '/api/prayer/' + item.id;
    expect((await api.delete(path + '/remove')).ok()).toBe(true);
    const added = await api.post(path + '/add', {
        data: {
            listName: 'default',
        },
    });
    expect(added.ok(), await added.text()).toBe(true);
    const restored: PrayerSummary[] = await (await api.get('/api/prayers')).json();
    expect(restored.find((entry) => entry.id === item.id)).toMatchObject({
        pos: item.pos,
        markerColor: '#c85368',
        tileSize: '2x2',
    });
});

test('close stays right of a wrapping heading and prayed check', async ({ page, context }) => {
    const api = context.request;
    await resetTestData(api);
    await loginBrowser(context);
    const prayer = await createPrayer(api, {
        title: 'A long prayer of thanksgiving for the blessings of the day',
    });
    await api.post('/api/prayer/' + prayer.id + '/progress', {
        data: {
            dayNumber: 1,
            isComplete: true,
        },
    });
    await page.goto('/prayer/' + prayer.id);
    await waitForHydration(page);
    const row = page.locator('.hero-title');
    await expect(row.locator('.prayed-check')).toBeVisible();
    for (const width of [320, 1440]) {
        await page.setViewportSize({
            width,
            height: 800,
        });
        const title = (await row.locator('h1').boundingBox())!;
        const check = (await row.locator('.prayed-check').boundingBox())!;
        const close = (await row.getByRole('button', {
            name: 'Close prayer',
        }).boundingBox())!;
        const bounds = (await row.boundingBox())!;
        expect(title.x + title.width).toBeLessThanOrEqual(check.x);
        expect(check.x + check.width).toBeLessThanOrEqual(close.x);
        expect(close.x + close.width).toBeCloseTo(bounds.x + bounds.width, 0);
        expect(close.y).toBeCloseTo(title.y, 0);
    }
});

test('desktop refresh keeps the expanded tile, title actions and logo in place', async ({ page, context }) => {
    const api = context.request;
    await resetTestData(api);
    await loginBrowser(context);
    await createPrayer(api, {
        title: 'Prayer for the beginning of the day',
    });
    await createPrayer(api, {
        title: 'Angelus',
    });
    await page.setViewportSize({
        width: 1536,
        height: 900,
    });
    await page.goto('/');
    await waitForHydration(page);
    const large = page.locator('.prayer-item').filter({
        hasText: 'Prayer for the beginning of the day',
    });
    const small = page.locator('.prayer-item').filter({
        hasText: 'Angelus',
    });
    await large.getByLabel('Prayer actions').click();
    await large.getByText('2×2').click();
    await expect(large).toHaveAttribute('data-size', '2x2');
    await page.keyboard.press('Escape');

    async function checkLayout() {
        const regular = (await small.boundingBox())!;
        const expanded = (await large.boundingBox())!;
        expect(expanded.width).toBeGreaterThanOrEqual(regular.width * 2);
        expect(expanded.height).toBeGreaterThanOrEqual(regular.height * 2);
        const title = large.locator('h3');
        const fontSize = await title.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
        expect(fontSize).toBeGreaterThanOrEqual(16);
        const dots = (await large.getByLabel('Prayer actions').boundingBox())!;
        const heading = (await title.boundingBox())!;
        expect(Math.abs(heading.y - dots.y)).toBeLessThan(10);
        const logo = (await page.locator('.desktop-header .logo').boundingBox())!;
        expect(logo.width).toBeLessThan(300);
    }

    await checkLayout();
    await page.reload();
    await waitForHydration(page);
    await checkLayout();
    // Check the server-rendered page before component CSS and hydration are available.
    await page.route('**/*', function delayComponents(route) {
        const request = route.request();
        if (request.resourceType() === 'script' || request.url().includes('.vue?')) {
            return route.abort();
        }

        return route.continue();
    });
    await page.reload();
    await checkLayout();
});

test('thumbnail preference only hides compact image titles and all tile sizes fit their content', async ({
    page,
    context,
}) => {
    const api = context.request;
    await resetTestData(api);
    await loginBrowser(context);
    await page.route('https://example.com/portrait.jpg', (route) =>
        route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1800"></svg>',
        }),
    );
    for (const size of ['1x1', '2x1', '1x2', '2x2']) {
        const prayer = await createPrayer(api, {
            title: 'A long prayer for the beginning of the day ' + size,
            showTitleInThumbnail: false,
            showPreview: true,
            days: [
                {
                    dayNumber: 1,
                    body: 'First day',
                    thumbnailImageUrl: 'https://example.com/portrait.jpg',
                },
                {
                    dayNumber: 2,
                    body: 'Second day',
                },
            ],
        });
        const saved = await api.put('/api/prayer/' + prayer.id + '/tile', {
            data: {
                tileSize: size,
                markerColor: null,
            },
        });
        expect(saved.ok()).toBe(true);
    }

    await createPrayer(api, {
        title: 'Prayer without an image',
        showTitleInThumbnail: false,
    });
    await page.goto('/');
    await waitForHydration(page);
    await expect(page.getByRole('heading', {
        name: 'Prayer without an image',
    })).toBeVisible();
    for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
            width,
            height: 850,
        });
        for (const size of ['1x1', '2x1', '1x2', '2x2']) {
            const tile = page.locator(`.prayer-item[data-size="${size}"]`).filter({
                has: page.locator('.prayer-image'),
            });
            const title = tile.locator('h3');
            if (size === '1x1') {
                await expect(title).toHaveCount(0);
            } else {
                await expect(title).toBeVisible();
                const heading = (await title.boundingBox())!;
                const image = (await tile.locator('img').boundingBox())!;
                const actions = (await tile.getByLabel('Prayer actions').boundingBox())!;
                expect(heading.x + heading.width).toBeLessThanOrEqual(actions.x + 1);
                expect(image.x + image.width <= heading.x || image.y + image.height <= heading.y).toBe(true);
            }

            const bounds = (await tile.boundingBox())!;
            const picker = (await tile.locator('.day-picker').boundingBox())!;
            expect(picker.y + picker.height).toBeLessThanOrEqual(bounds.y + bounds.height);
            expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
        }
    }
});
