import { expect, test } from '@playwright/test';
import { createPrayer, loginBrowser, resetTestData, waitForHydration } from './helpers';

test('links, publishes and detaches a prayer note', async function ({ page, context }) {
    const api = context.request;
    await resetTestData(api);
    await loginBrowser(context);
    const prayer = await createPrayer(api, {
        visibility: 'public',
    });
    const url = '/api/prayer/' + prayer.id + '/annotations?day=1';
    await page.goto('/prayer/' + prayer.id);
    await waitForHydration(page);
    const edit = page.getByLabel('Annotate prayer');
    const section = page.getByRole('button', {
        name: 'Annotations',
        exact: true,
    });
    await expect(section).toHaveAttribute('aria-expanded', 'false');
    await section.click();
    const publicSwitch = page.locator('.annotation-notes').getByRole('switch', {
        name: 'Show public annotations',
    });
    await expect(publicSwitch).not.toBeChecked();
    await publicSwitch.click();
    await expect(publicSwitch).toBeChecked();
    await publicSwitch.press('Space');
    await expect(publicSwitch).not.toBeChecked();
    await section.click();
    await edit.click();
    await expect(page.locator('.annotation-bar button')).toHaveCount(3);
    await expect(section).toHaveAttribute('aria-expanded', 'false');
    const text = page.locator('[data-passage]').first();
    await text.click({
        position: {
            x: 25,
            y: 12,
        },
    });
    await page.getByLabel('Add footnote').click();
    const field = page.getByLabel('Annotation note');
    await field.fill('A reflection');
    await page.getByLabel('Link another reference').click();
    await text.selectText();
    await page.getByLabel('Add footnote').click();
    await expect(page.locator('.footnote')).toHaveCount(2);
    await edit.click();
    const visibility = page.locator('.note-visibility');
    await expect(visibility).toHaveText('Private');
    await visibility.click();
    const dialog = page.getByRole('dialog', {
        name: 'Make this note public?',
    });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(visibility).toBeFocused();
    await visibility.click();
    await dialog.getByText('Cancel').click();
    await expect(visibility).toHaveText('Private');
    await visibility.click();
    await page
        .getByText('Make public', {
            exact: true,
        })
        .click();
    await expect(visibility).toHaveText('Public');
    await expect(page.locator('.annotation-notes small').first()).toHaveText('Saved');
    await page.reload();
    await waitForHydration(page);
    await expect(section).toHaveAttribute('aria-expanded', 'false');
    await section.click();
    await expect(visibility).toHaveText('Public');
    await visibility.click();
    await page
        .getByText('Make private', {
            exact: true,
        })
        .click();
    await expect(visibility).toHaveText('Private');
    await expect(page.locator('.annotation-notes small').first()).toHaveText('Saved');
    expect((await (await api.get(url)).json()).notes[0].shared).toBe(false);
    await visibility.click();
    await page
        .getByText('Make public', {
            exact: true,
        })
        .click();
    await edit.click();
    await page
        .getByLabel('Footnote 1', {
            exact: true,
        })
        .click();
    await expect(page.getByRole('tooltip')).toContainText('A reflection');
    await page.getByLabel('Remove footnote').click();
    await page.getByText('Remove this reference only').click();
    await expect(page.locator('.footnote')).toHaveCount(1);
    await expect(page.locator('.annotation-notes small').first()).toHaveText('Saved');
    await loginBrowser(context, 'member');
    expect((await (await api.get(url)).json()).notes).toEqual([]);
    expect((await (await api.get(url + '&public=1')).json()).notes).toHaveLength(1);
    await loginBrowser(context);
    await page.locator('.footnote').click();
    await page.getByLabel('Remove footnote').click();
    await page.getByText('Keep as orphaned note').click();
    await expect(field).toHaveValue('A reflection');
    await expect(page.getByText('Orphaned notes')).toBeVisible();
    await expect(page.locator('.annotation-notes small').first()).toHaveText('Saved');
    await loginBrowser(context, 'member');
    expect((await (await api.get(url + '&public=1')).json()).notes).toEqual([]);
});

test.describe('touch reader', () => {
    test.use({
        hasTouch: true,
        isMobile: true,
        viewport: {
            width: 390,
            height: 844,
        },
    });
    test('taps in formatted text and removes an empty note', async function ({ page, context }) {
        await resetTestData(context.request);
        await loginBrowser(context);
        const prayer = await createPrayer(context.request, {
            contentBlocks: [
                {
                    id: 'opening',
                    type: 'static',
                    markdown: true,
                    title: '',
                    body: 'Lord, **hear our prayer**.',
                },
            ],
        });
        await page.goto('/prayer/' + prayer.id);
        await waitForHydration(page);
        await page.getByLabel('Annotate prayer').tap();
        await page.locator('[data-passage] strong').tap();
        await expect(page.locator('.annotation-caret')).toBeVisible();
        await page.getByLabel('Add footnote').tap();
        await expect(page.locator('strong + .footnote:has(+ strong)')).toBeVisible();
        await page.locator('.note-visibility').tap();
        await expect(page.getByRole('dialog')).toBeInViewport({
            ratio: 1,
        });
        await page.getByRole('dialog').getByText('Cancel').tap();
        await page.locator('.footnote').tap();
        await page.getByLabel('Remove footnote').tap();
        await expect(page.locator('.footnote')).toHaveCount(0);
        await expect(page.getByLabel('Annotation note')).toHaveCount(0);
    });
});
