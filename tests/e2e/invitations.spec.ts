import { expect, test } from '@playwright/test';
import { createPrayer, loginAs, resetTestData, waitForHydration } from './helpers';

test('a private invitation requires acceptance and cannot be reused', async ({ context, page }) => {
    const api = context.request;
    await resetTestData(api);
    await loginAs(api);
    const { id } = await createPrayer(api, {
        visibility: 'private',
    });
    const edit = `/prayer/${id}/edit`;
    await page.goto(edit);
    await waitForHydration(page);
    await page.getByRole('button', {
        name: 'Contributors',
        exact: true,
    }).click();
    const create = page.getByText('Create one-time link');
    await expect(create).toBeEnabled();
    await page.evaluate(function captureClipboard() {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                async writeText(text: string) {
                    document.body.dataset.copied = text;
                },
            },
        });
    });
    await create.click();
    const link = await page.getByLabel('Invitation link').inputValue();
    expect(link).toContain('/invite#');
    await expect(page.getByText('Invitation link copied to clipboard.')).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-copied', link);
    await context.clearCookies();
    await page.goto(link);
    await expect(page.getByText('Sign in with Google')).toBeVisible();
    await loginAs(api, 'member');
    await page.reload();
    await waitForHydration(page);
    const detail = () => api.get(`/api/prayer/${id}`).then((response) => response.json());
    expect((await detail()).canEdit).toBeFalsy();
    await page.getByText('Accept invitation').click();
    await expect(page).toHaveURL(edit);
    expect(await detail()).toMatchObject({
        visibility: 'private',
        canEdit: true,
        isAdded: true,
        isOwner: false,
    });
    const list = await (await api.get('/api/prayers')).json();
    expect(list.filter((item: { id: string }) => item.id === id)).toHaveLength(1);
    await page.goto('/');
    await waitForHydration(page);
    const icon = page.getByRole('img', {
        name: 'Contributor',
        exact: true,
    });
    await expect(icon).toBeVisible();
    await page.getByRole('button', {
        name: 'List view',
    }).click();
    await expect(icon).toBeVisible();
    const replay = await api.post('/api/accept-invitation', {
        data: {
            token: link.split('#')[1],
        },
    });
    expect(replay.status()).toBe(404);
});
