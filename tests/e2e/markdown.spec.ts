import { expect, test } from '@playwright/test';
import { loginBrowser, resetTestData, waitForHydration } from './helpers';
test('formats, previews, saves and searches across emphasis', async ({ page, context }) => {
    await resetTestData(context.request);
    await loginBrowser(context);
    await page.goto('/');
    await waitForHydration(page);
    await page.locator('.add-prayer').click();
    await page.locator('input[name="title"]').fill('Markdown test');
    const input = page.getByPlaceholder('Prayer text');
    await input.fill('Our Father\n\n### Response\n- Amen\n- Peace');
    await input.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(0, 3));
    await page
        .getByRole('button', {
            name: 'Bold',
            exact: true,
        })
        .click();
    await page
        .getByRole('button', {
            name: 'Italic',
            exact: true,
        })
        .click();
    await page.getByLabel('Text size').selectOption('Large');
    await page.locator('.format-bar .preview').click();
    await expect(page.locator('.sample .size-large')).toHaveText('Our');
    await expect(page.locator('.sample em')).toHaveText('Our');
    await expect(page.locator('.sample li').first()).toHaveCSS('list-style-type', 'disc');
    await expect(page.locator('.sample strong')).toHaveText('Our');
    await expect(page.locator('.sample h3')).toHaveText('Response');
    await expect(page.locator('.sample li')).toHaveCount(2);
    await page.locator('.format-bar .preview').click();
    await expect(input).toHaveValue('***[large]Our[/large]*** Father\n\n### Response\n- Amen\n- Peace');
    await page
        .locator('.compact-header')
        .getByRole('button', {
            name: 'Create',
            exact: true,
        })
        .click();
    const tile = page.locator('.prayer').filter({
        hasText: 'Markdown test',
    });
    await expect(tile).toBeVisible();
    const preview = tile.locator('p');
    await expect(preview).toHaveCSS('white-space', 'pre-line');
    await expect(preview).toHaveCSS('-webkit-line-clamp', 'none');
    const visibleLines = await preview.evaluate(function countLines(element) {
        const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
        return element.getBoundingClientRect().height / lineHeight;
    });
    expect(visibleLines).toBeGreaterThanOrEqual(2.99);
    expect(visibleLines).toBeCloseTo(Math.round(visibleLines), 2);
    expect(await preview.textContent()).toBe('Our Father\nResponse\nAmen\nPeace');
    await page
        .getByRole('button', {
            name: 'Search prayers',
        })
        .click();
    await page.getByRole('searchbox').fill('Our Father');
    await expect(tile).toBeVisible();
    await tile.click();
    await expect(page.locator('.prayer-section strong')).toHaveText('Our');
    await expect(page.locator('.prayer-section p:empty')).toHaveCount(1);
    await page.locator('.search-toggle:visible').first().click();
    await page.getByRole('searchbox').fill('Our Father');
    await expect(
        page.locator('.search-result-nav span').filter({
            hasText: '1 of 1',
        }),
    ).toBeVisible();
    const search = page.getByRole('searchbox');
    await search.fill('absent');
    await expect(page.locator('.search-result-nav span')).toHaveText('No matches');
    await search.fill('Father Response Amen');
    await expect(page.locator('.search-result-nav span')).toHaveText('1 of 1');
});

test('formatting a plain section preserves its literal markers and selection whitespace', async ({ page, context }) => {
    await resetTestData(context.request);
    await loginBrowser(context);
    await page.goto('/');
    await waitForHydration(page);
    await page.locator('.add-prayer').click();
    await page
        .getByRole('button', {
            name: 'Markdown',
            exact: true,
        })
        .click();
    const input = page.getByPlaceholder('Prayer text');
    await input.fill(' Our Father\n# Literal *stars*\n- Item');
    await input.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(0, 5));
    await page
        .getByRole('button', {
            name: 'Italic',
            exact: true,
        })
        .click();
    await page.locator('.format-bar .preview').click();
    await expect(page.locator('.sample em')).toHaveText('Our');
    await expect(page.locator('.sample li, .sample h1')).toHaveCount(0);
    await expect(page.locator('.sample p')).toHaveText(['Our Father', '# Literal *stars*', '- Item']);
});
