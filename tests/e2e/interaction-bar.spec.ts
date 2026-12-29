import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test('shows a loading bar while saving prayer progress', async function saveProgress({ context, page }) {
    await resetTestData(context.request);
    await loginBrowser(context);
    await createPrayer(context.request);
    const response = await context.request.get('/api/prayers');
    const [prayer] = await response.json();
    await page.goto(`/prayer/${prayer.id}`);
    await waitForHydration(page);

    const bar = page.getByRole('progressbar', {
        name: 'Loading',
    });
    await expect(bar).toBeHidden();
    await page.route('**/progress', async function holdSave(route) {
        try {
            await expect(bar).toBeVisible();
        } finally {
            await route.continue();
        }
    });
    const saved = page.waitForResponse('**/progress');
    await page
        .getByRole('button', {
            name: 'Mark prayed',
            exact: true,
        })
        .click();
    await saved;
    await expect(bar).toBeHidden();
});
