import { expect, test } from '@playwright/test';
import { createPrayer, loginAs, resetTestData, waitForHydration } from './helpers';

test('saved chips filter the list and stay off profiles', async function filters({ context, page }) {
    const api = context.request;
    await resetTestData(api);
    const { user } = await loginAs(api);
    await createPrayer(api, {
        title: 'Canticle',
        author: 'St. Francis',
        century: 13,
        tags: ['Creation'],
    });
    await createPrayer(api, {
        title: 'Evening prayer',
    });
    await page.setViewportSize({
        width: 390,
        height: 844,
    });
    await page.goto('/');
    await waitForHydration(page);
    const button = (name: string) => page.getByRole('button', {
        name,
        exact: true,
    });
    await button('Create filter').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Filter name').fill('My canticles');
    await dialog.getByLabel('Author').fill('St. Francis');
    await dialog.getByLabel('Century').selectOption('13');
    await dialog.getByLabel('Creation').check();
    await dialog.locator('button[type=submit]').click();
    await expect(button('My canticles')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.prayer-item')).toHaveCount(1);
    const edit = button('Edit filter My canticles');
    await expect(edit).toBeVisible();
    await button('My canticles').click();
    await expect(edit).toBeHidden();
    await button('My canticles').click();
    await edit.click();
    await dialog.getByLabel('Century').selectOption('14');
    await button('Save changes').click();
    await expect(page.getByText('No prayers match the selected filters.')).toBeVisible();
    await button('My canticles').click();
    await expect(page.locator('.prayer-item')).toHaveCount(2);
    await page.goto('/profile/' + user.uid);
    await waitForHydration(page);
    await expect(page.getByRole('heading', {
        name: 'Prayers created',
    })).toBeVisible();
    await expect(page.getByText('My canticles')).toHaveCount(0);
    await loginAs(api, 'member');
    await page.reload();
    await waitForHydration(page);
    await expect(page.getByRole('heading', {
        name: 'Test Owner',
    })).toBeVisible();
    await expect(page.getByText('My canticles')).toHaveCount(0);
});
