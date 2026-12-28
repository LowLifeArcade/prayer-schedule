import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test('overview jumps without marking and dismisses in place', async function review({ context, page }) {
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

    for (const width of [1440, 375]) {
        await page.setViewportSize({
            width,
            height: 800,
        });
        await page
            .getByRole('button', {
                name: 'My Prayers, 1 of 2',
            })
            .click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText('0 of 2 prayed today');
        await expect(dialog.locator('[aria-current]')).toContainText(first.title);
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    }

    await page
        .getByRole('button', {
            name: 'My Prayers, 1 of 2',
        })
        .click();
    await page.getByRole('dialog').getByText(second.title).click();
    await expect(page.locator('h1')).toHaveText(second.title);
    await expect(page.getByRole('dialog')).toBeHidden();
});

test('a ten-prayer list updates after advancing', async function advance({ context, page }) {
    await resetTestData(context.request);
    await loginBrowser(context);
    for (let index = 1; index <= 10; index++) {
        await createPrayer(context.request, {
            title: `Prayer ${index}`,
        });
    }

    const response = await context.request.get('/api/prayers');
    const [first] = (await response.json()).sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos);
    await page.goto(`/prayer/${first.id}`);
    await waitForHydration(page);
    await page.getByRole('button', {
        name: 'Mark prayed',
    }).click();
    await page.getByRole('button', {
        name: 'My Prayers, 2 of 10',
    }).click();
    await expect(page.getByRole('dialog')).toContainText('1 of 10 prayed today');
});
