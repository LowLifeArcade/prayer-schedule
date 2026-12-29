import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test('home remembers the next prayer across visits', async function review({ context, page }) {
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

    await page.goto('/');
    await waitForHydration(page);
    await page.getByText('Begin praying').click();
    await expect(page.locator('h1')).toHaveText(first.title);
    const mark = page.getByRole('button', {
        name: 'Mark prayed',
    });
    await mark.click();
    await expect(page.locator('h1')).toHaveText(second.title);
    await page.goto('/');
    await waitForHydration(page);
    await expect(page.getByText('Go to bookmark')).toBeVisible();
    await expect(page.getByText('Continue praying')).toHaveCount(0);
    await page.locator('.prayer-item').nth(1).getByRole('button', {
        name: 'Prayer actions',
    }).click();
    await page.getByRole('menuitem', {
        name: 'Remove bookmark',
    }).click();
    await expect(page.getByText('Continue praying')).toBeVisible();
    await page.reload();
    await waitForHydration(page);
    await page.getByText('Continue praying').click();
    await expect(page.locator('h1')).toHaveText(second.title);
    await mark.click();
    await expect(page.getByText('All prayers prayed today')).toBeVisible();
});

test('a saved prayer replaces the begin chip', async function resumeSaved({ context, page }) {
    await resetTestData(context.request);
    await loginBrowser(context);
    for (const title of ['Morning offering', 'Angelus']) {
        await createPrayer(context.request, {
            title,
        });
    }

    await page.goto('/');
    await waitForHydration(page);
    const second = page.locator('.prayer-item').nth(1);
    const title = await second.locator('h3').innerText();
    await second.getByRole('button', {
        name: 'Prayer actions',
    }).click();
    await page.getByRole('menuitem', {
        name: 'Bookmark prayer',
    }).click();
    await expect(page.getByText('Begin praying')).toHaveCount(0);
    const shortcuts = page.locator('.prayer-chips');
    await expect(shortcuts.getByRole('button', {
        name: 'Continue praying',
        exact: true,
    })).toHaveCount(0);
    await shortcuts.getByRole('button', {
        name: 'Go to bookmark',
    }).click();
    await expect(page.locator('h1')).toHaveText(title);
});
