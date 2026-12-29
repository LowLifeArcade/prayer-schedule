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
    const publicNotes = page.waitForResponse(function (response) {
        return response.url().endsWith(url + '&public=1') && response.ok();
    });
    await page.reload();
    await waitForHydration(page);
    await publicNotes;
    await section.click();
    await expect(publicSwitch).toBeChecked();
    await publicSwitch.press('Space');
    await expect(publicSwitch).not.toBeChecked();
    await page.reload();
    await waitForHydration(page);
    await section.click();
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
    const reflection = 'A reflection\n'.repeat(50) + 'Amen.';
    await field.fill(reflection);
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
    await page.getByRole('button', {
        name: 'Edit annotations',
    }).click();
    await expect(field).toBeEditable();
    await expect(edit).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', {
        name: 'Done editing annotations',
    }).click();
    await expect(field).toBeHidden();
    await expect(edit).toHaveAttribute('aria-pressed', 'false');
    await expect(section).toHaveAttribute('aria-expanded', 'true');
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
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toContainText('Amen.');
    await tooltip.hover();
    await page.mouse.wheel(0, 500);
    await expect.poll(() => tooltip.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.mouse.move(0, 0);
    await expect(tooltip).toBeHidden();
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
    await expect(field).toHaveValue(reflection);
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
