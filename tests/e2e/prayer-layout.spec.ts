import { expect, test } from '@playwright/test';
import { createPrayer, loginAs, resetTestData, waitForHydration } from './helpers';

test('My Prayers keeps tiles even and remembers list view', async function layout({ context, page }) {
    const api = context.request;
    await resetTestData(api);
    await loginAs(api);

    for (const title of ['Angelus', 'Prayer for the intentions of the Holy Father', 'Evening prayer']) {
        await createPrayer(api, {
            title,
            author: 'Test author',
            tags: ['Morning'],
        });
    }

    await page.goto('/');
    await waitForHydration(page);
    const cards = page.locator('.prayer-item .prayer');
    await expect(cards).toHaveCount(3);

    for (const width of [1440, 390]) {
        await page.setViewportSize({
            width,
            height: 900,
        });
        const heights = await cards.evaluateAll((items) => items.map((item) => item.clientHeight));
        expect(new Set(heights).size).toBe(1);
    }

    const list = page.getByRole('button', {
        name: 'List view',
    });
    await list.click();
    await expect(list).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await waitForHydration(page);
    await expect(list).toHaveAttribute('aria-pressed', 'true');
    const rows = await cards.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
    expect(new Set(rows).size).toBe(3);
    const columns = page.locator('.prayer-columns');
    await expect(columns.locator('.row-author')).toBeHidden();
    await expect(columns.locator('.row-status')).toBeVisible();
    await page.setViewportSize({
        width: 1440,
        height: 900,
    });

    for (const selector of ['.row-author', '.row-day', '.row-status']) {
        const heading = columns.locator(selector);
        await expect(heading).toBeVisible();
        const left = await heading.evaluate((element) => element.getBoundingClientRect().left);
        const positions = await cards.locator(selector).evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().left));
        expect(positions).toEqual([left, left, left]);
    }

    await cards.first().locator('h3').click();
    await page.getByRole('button', {
        name: 'Home',
        exact: true,
    }).click();
    const returning = page.locator('[data-returning] .prayer');
    await expect(returning).toHaveCSS('outline-style', 'none');
    await expect(returning).toHaveCSS('box-shadow', /inset/);
    await expect(returning).toHaveCSS('box-shadow', 'none');

    await page.getByRole('button', {
        name: 'Grid view',
    }).click();
    await expect(list).toHaveAttribute('aria-pressed', 'false');
    await expect(columns).toHaveCount(0);
});
