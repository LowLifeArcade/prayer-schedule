import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test.beforeEach(async function prepare({ context }) {
    await resetTestData(context.request);
    await loginBrowser(context);
});

test('restores a long prayer after reopening and highlights it on return', async function ({ page, context }) {
    const prayer = await createPrayer(context.request, {
        title: 'Long prayer',
        contentBlocks: [
            {
                id: 'opening',
                type: 'static',
                body: 'Lord, hear our prayer. '.repeat(250),
            },
        ],
    });
    const path = `/prayer/${prayer.id}`;
    await page.goto(path);
    await waitForHydration(page);
    await expect(page.locator('.prayer-content')).toBeVisible();
    await page.mouse.wheel(0, 750);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(700);
    await page.goto('about:blank');
    await page.goto(path);
    await waitForHydration(page);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(700);
    await page.mouse.wheel(0, -300);
    await page.getByRole('link', {
        name: 'Home',
        exact: true,
    }).click();
    await expect(page.locator('[data-returning]')).toContainText('Long prayer');
});

test('undo after advancing returns to the unmarked prayer', async function ({ page, context }) {
    await createPrayer(context.request, {
        title: 'Morning',
    });
    await createPrayer(context.request, {
        title: 'Evening',
    });
    await page.goto('/');
    await waitForHydration(page);
    const first = page.locator('.prayer h3').first();
    const title = await first.innerText();
    await first.click();
    const mark = page.getByRole('button', {
        name: 'Mark prayed',
        exact: true,
    });
    await mark.click();
    const heading = page.locator('.prayer-hero h1');
    await expect(heading).not.toHaveText(title);
    await page.getByRole('button', {
        name: /Undo marking/,
    }).click();
    await expect(heading).toHaveText(title);
    await expect(mark).toBeVisible();
});

test('screen stays awake by default in the reader and prayer list and releases on exit', async function ({ page, context }) {
    await page.addInitScript(function mockScreenLock() {
        Object.defineProperty(navigator, 'wakeLock', {
            value: {
                async request() {
                    document.documentElement.dataset.awake = 'yes';
                    return {
                        async release() {
                            document.documentElement.dataset.awake = 'no';
                        },
                    };
                },
            },
        });
    });
    const prayer = await createPrayer(context.request);
    await page.goto(`/prayer/${prayer.id}`);
    await waitForHydration(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-awake', 'yes');

    async function toggleWakeLock(label: string) {
        await page.getByRole('button', {
            name: 'Open prayer actions',
        }).first().click();
        await page.getByText(label, {
            exact: true,
        }).click();
    }

    await toggleWakeLock('Allow screen to sleep');
    await expect(root).toHaveAttribute('data-awake', 'no');
    await toggleWakeLock('Keep screen awake');
    await expect(root).toHaveAttribute('data-awake', 'yes');
    await page.getByRole('link', {
        name: 'Home',
        exact: true,
    }).click();
    await expect(page).toHaveURL('/');
    await expect(root).toHaveAttribute('data-awake', 'yes');
    await page.getByRole('link', {
        name: 'Public Prayers',
        exact: true,
    }).first().click();
    await expect(root).toHaveAttribute('data-awake', 'no');
});
