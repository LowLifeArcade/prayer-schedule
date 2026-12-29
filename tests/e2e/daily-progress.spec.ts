import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test('daily progress counts marks independently of position', async function review({ context, page }) {
    await resetTestData(context.request);
    await loginBrowser(context);
    await createPrayer(context.request, {
        title: 'Morning offering',
    });
    await createPrayer(context.request, {
        title: 'Angelus',
    });
    const response = await context.request.get('/api/prayers');
    const [first, second] = (await response.json()).sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos);
    await page.goto(`/prayer/${first.id}`);
    await waitForHydration(page);

    await page.setViewportSize({
        width: 1440,
        height: 900,
    });
    await page.goto(`/prayer/${second.id}`);
    await waitForHydration(page);
    if (process.env.NUXT_PUBLIC_FEATURES_DAILY_PROGRESS !== 'true') {
        await expect(page.getByRole('button', {
            name: 'Mark prayed',
            exact: true,
        })).toBeVisible();
        await expect(page.locator('.daily-progress')).toHaveCount(0);
        return;
    }

    await expect(page.locator('.daily-progress')).toContainText('Prayer 2 of 2');
    await expect(page.locator('.daily-progress')).toContainText('0 prayed today');
    await page
        .getByRole('button', {
            name: 'Previous prayer',
        })
        .click();
    await expect(page.locator('h1')).toHaveText(first.title);
    await page
        .getByRole('button', {
            name: 'Mark prayed',
        })
        .click();
    await expect(page.locator('.daily-progress')).toContainText('1 prayed today');
});
