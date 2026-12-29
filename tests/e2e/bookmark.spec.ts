import { expect, test } from '@playwright/test';
import type { PrayerSummary } from '../../shared/prayer';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test('bookmarks only on leaving an unfinished prayer and returns to skipped prayers before finishing', async function ({
    page,
    context,
}) {
    const api = context.request;
    await resetTestData(api);
    await loginBrowser(context);
    for (const title of ['Morning offering', 'Angelus', 'Hail Mary', 'Glory Be']) {
        await createPrayer(api, {
            title,
        });
    }

    const prayers: PrayerSummary[] = await (await api.get('/api/prayers')).json();
    prayers.sort((left, right) => left.pos - right.pos);
    const first = prayers[0]!;
    const skipped = prayers[1]!;
    const alreadyPrayed = prayers[2]!;
    const last = prayers[3]!;
    const markPrayed = page.getByRole('button', {
        name: 'Mark prayed',
        exact: true,
    });
    const shortcut = page.getByRole('button', {
        name: 'Go to bookmark',
    });
    const heading = page.locator('.prayer-hero h1');
    const bookmarkButton = page.getByRole('button', {
        name: 'Bookmark this place',
    });
    const savedButton = page.getByRole('button', {
        name: 'Remove bookmark',
    });

    const mark = await api.post(`/api/prayer/${alreadyPrayed.id}/progress`, {
        data: {
            dayNumber: 1,
            isComplete: true,
        },
    });
    expect(mark.ok()).toBe(true);
    await page.goto('/');
    await waitForHydration(page);
    await expect(page.locator('.bookmark-badge')).toHaveCount(0);
    await expect(shortcut).toHaveCount(0);
    await page.goto(`/prayer/${first.id}`);
    await waitForHydration(page);
    await markPrayed.click();
    await expect(heading).toHaveText(skipped.title);
    await expect(bookmarkButton).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.prayer-completion small')).toHaveText(`Next: ${last.title}`);
    await page.getByRole('link', {
        name: 'Home',
        exact: true,
    }).click();
    await expect(page.locator('.bookmark-badge')).toBeVisible();
    await page.reload();
    await waitForHydration(page);
    await page.setViewportSize({
        width: 375,
        height: 440,
    });
    await expect(shortcut).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(shortcut).toBeInViewport();
    await shortcut.click();
    await expect(heading).toHaveText(skipped.title);
    await expect(savedButton).toHaveAttribute('aria-pressed', 'true');
    await savedButton.click();
    await page.mouse.wheel(0, -500);
    await page.getByRole('link', {
        name: 'Home',
        exact: true,
    }).click();
    await expect(page.locator('.bookmark-badge')).toHaveCount(0);
    await expect(shortcut).toHaveCount(0);
    await page.goto(`/prayer/${skipped.id}`);
    await waitForHydration(page);
    await markPrayed.click();
    await expect(heading).toHaveText(last.title);
    await expect(bookmarkButton).toHaveAttribute('aria-pressed', 'false');
    await markPrayed.click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('.prayed-badge')).toHaveCount(4);
    await expect(page.locator('.bookmark-badge')).toHaveCount(0);
});

test('saves a reading position and manages the bookmark from My Prayers', async function manual({ page, context }) {
    await resetTestData(context.request);
    await loginBrowser(context);
    await createPrayer(context.request, {
        title: 'Morning offering',
        contentBlocks: [
            {
                id: 'opening',
                type: 'static',
                title: 'Opening',
                body: 'Lord, hear our prayer. '.repeat(600),
            },
        ],
    });
    await page.goto('/');
    await waitForHydration(page);
    const actions = page.getByRole('button', {
        name: 'Prayer actions',
        exact: true,
    });
    const badge = page.locator('.bookmark-badge');
    await actions.click();
    await page.getByText('Bookmark prayer', {
        exact: true,
    }).click();
    await page.setViewportSize({
        width: 375,
        height: 740,
    });
    await badge.click();
    await page.getByRole('button', {
        name: 'Remove bookmark',
    }).click();
    await page.evaluate(() => window.scrollTo(0, 500));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500);
    await page.getByRole('button', {
        name: 'Bookmark this place',
    }).click();
    await expect(page.getByRole('button', {
        name: 'Remove bookmark',
    })).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500);
    await page.goto('/');
    await waitForHydration(page);
    await expect(page.locator('.prayed-badge')).toHaveCount(0);
    await page.setViewportSize({
        width: 1440,
        height: 900,
    });
    const shortcut = page.getByRole('button', {
        name: 'Go to bookmark',
    });
    const tools = await page.locator('.prayer-list-tools').boundingBox();
    const chip = await shortcut.boundingBox();
    expect(chip!.y).toBeGreaterThanOrEqual(tools!.y + tools!.height);
    await shortcut.click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500);
    await page.goto('/');
    await waitForHydration(page);
    await actions.click();
    await page.getByText('Remove bookmark').click();
    await expect(badge).toHaveCount(0);

    await page.setViewportSize({
        width: 1440,
        height: 900,
    });
    await page.getByText('Morning offering', {
        exact: true,
    }).first().click();
    await page.getByRole('button', {
        name: 'Bookmark this place',
    }).click();
    await page.getByRole('button', {
        name: 'Mark prayed',
        exact: true,
    }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('.prayed-badge')).toHaveCount(1);
    await expect(badge).toHaveCount(0);
});
