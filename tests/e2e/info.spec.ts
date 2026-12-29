import { expect, test } from '@playwright/test';
import { waitForHydration } from './helpers';

for (const width of [390, 1440]) {
    test(`About and Contact are accessible at ${width}px`, async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.setViewportSize({
            width,
            height: 900,
        });
        await page.goto('/about');
        await waitForHydration(page);
        await expect(page.getByRole('heading', {
            name: 'About Prayer Schedule',
            exact: true,
        })).toBeVisible();
        await expect(page.getByRole('link', {
            name: 'browse prayers others have shared',
        })).toHaveAttribute('href', '/prayers/public');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        if (width === 390) {
            await page.getByRole('button', {
                name: 'Account and appearance',
            }).click();
            await expect(page.locator('.account-menu-content:visible')).toBeVisible();
            await expect(page.locator('.account-menu-content a[href="/about"], .account-menu-content a[href="/contact"]')).toHaveCount(0);
            await page.keyboard.press('Escape');
            await page.getByRole('link', {
                name: 'Contact us',
            }).click();
        } else {
            await expect(page.locator('header a[href="/about"]')).toBeVisible();
            await page.locator('header a[href="/contact"]').click();
        }

        await expect(page.getByRole('link', {
            name: 'info@prayerschedule.com',
        })).toHaveAttribute('href', 'mailto:info@prayerschedule.com');
        const address = 'Prayer Schedule\n5430 Dewey Drive\nPMB 310-375\nFair Oaks, CA 95628';
        await expect(page.locator('address')).toHaveText(address);
        await page.getByRole('button', {
            name: 'Copy address',
        }).click();
        await expect(page.getByRole('status').filter({
            hasText: 'Copied',
        })).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
}
