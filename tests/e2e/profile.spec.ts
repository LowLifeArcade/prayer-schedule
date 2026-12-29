import { test, expect } from '@playwright/test';
import { resetTestData, loginAs, createPrayer, waitForHydration } from './helpers';

test.beforeEach(async ({ request }) => resetTestData(request));

test('edit a profile, reuse public tags and follow a creator link on mobile', async ({ context, page, request }) => {
    await loginAs(request, 'member');
    const existing = { name: 'Member', picture: '', bio: '', tags: ['Parish choir'], private: false };
    expect((await request.put('/api/profile', { data: existing })).ok()).toBeTruthy();
    const { user } = await loginAs(context.request);
    await createPrayer(context.request, { title: 'Profile prayer', visibility: 'public' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/about');
    await waitForHydration(page);
    await page.getByRole('button', { name: 'Account and appearance' }).click();
    await page.getByRole('link', { name: 'Edit profile' }).click();
    await expect(page.getByLabel('Display name')).toHaveValue('Test Owner');
    await page.getByLabel('Display name').fill('Clare');
    await page.getByLabel('About me').fill('Praying in Fair Oaks.');
    await expect(page.getByRole('button', { name: '+ Traditional' })).toBeVisible();
    await page.getByRole('button', { name: 'Community' }).click();
    await page.getByRole('button', { name: '+ Parish choir' }).click();
    await page.getByRole('button', { name: 'Remove Parish choir' }).click();
    await page.getByRole('button', { name: 'Saints', exact: true }).click();
    await page.getByRole('button', { name: /Show more/ }).click();
    await expect(page.getByRole('button', { name: '+ St. Dominic' })).toBeVisible();
    const input = page.getByRole('textbox', { name: 'Interests' });
    await input.fill('Thérèse');
    await page.getByRole('button', { name: '+ St. Therese of Lisieux' }).click();
    for (const value of ['St Therese', 'trad', 'TRAD']) {
        await input.fill(value);
        await input.press('Enter');
    }

    await expect(page.getByRole('list', { name: 'Interests' }).getByRole('listitem')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page).toHaveURL('/profile/' + user.uid);
    await expect(page.getByRole('heading', { name: 'Clare' })).toBeVisible();
    await expect(page.getByText('Praying in Fair Oaks.')).toBeVisible();
    await expect(page.locator('header time')).toHaveText(/Member since [A-Z][a-z]+ \d+, \d{4}/);
    await page.goto('/prayers/public');
    await page.getByRole('link', { name: /Clare/ }).first().click();
    await expect(page).toHaveURL('/profile/' + user.uid);
    await page.getByRole('link', { name: 'Edit profile' }).click();
    await page.getByRole('button', { name: 'Remove trad' }).click();
    await page.getByLabel('Private profile').check();
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByRole('heading', { name: 'Private' })).toBeVisible();
    expect(await (await context.request.get('/api/profile')).json()).toMatchObject({ tags: ['St. Therese of Lisieux'], private: true });
});

test('private details stay out of anonymous responses, bylines and suggestions', async ({ context, request, page }) => {
    const owner = context.request;
    const { user } = await loginAs(owner);
    const prayer = await createPrayer(owner, { visibility: 'public' });
    const path = '/api/profile/' + user.uid;
    const data = { name: 'Clare', picture: 'https://example.invalid/photo.jpg', bio: 'My bio', tags: ['PrivateTag'], private: false };
    expect((await request.get('/api/profile')).status()).toBe(401);
    expect((await request.put('/api/profile', { data })).status()).toBe(401);
    for (const invalid of [{ tags: [42] }, { picture: 'javascript:alert(1)' }, { bio: 'x'.repeat(401) }, { private: 'false' }]) {
        expect((await owner.put('/api/profile', { data: { ...data, ...invalid } })).status()).toBe(422);
    }

    expect((await owner.put('/api/profile', { data })).ok()).toBeTruthy();
    expect(await (await request.get(path)).json()).toEqual({
        ...data,
        memberSince: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    expect((await owner.put('/api/profile', { data: { ...data, private: true } })).ok()).toBeTruthy();
    expect(await (await request.get(path)).json()).toEqual({ private: true });
    expect(await (await request.get('/api/prayers/public')).json()).toContainEqual(expect.objectContaining({
        id: prayer.id, creatorName: 'Private', creatorAvatar: null,
    }));
    expect(await (await request.get('/api/prayer/' + prayer.id)).json()).toMatchObject({ creatorName: 'Private' });
    await loginAs(request, 'member');
    expect(await (await request.get('/api/profile-tags')).json()).not.toContain('PrivateTag');
    await context.clearCookies();
    await page.goto('/profile/' + user.uid);
    await expect(page.getByRole('heading', { name: 'Private' })).toBeVisible();
    await expect(page.getByText('My bio')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Edit profile' })).toHaveCount(0);
});

test('desktop profile link works for signed-out visitors and cancel discards edits', async ({ page, context }) => {
    const { user } = await loginAs(context.request);
    const data = { name: 'Clare', bio: 'Praying in Fair Oaks.', tags: ['St. Thérèse', 'trad'], picture: '', private: false };
    await context.request.put('/api/profile', { data });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/profile/edit');
    await waitForHydration(page);
    await expect(page.getByLabel('Display name')).toHaveValue('Clare');
    await page.getByLabel('Display name').fill('Discard this');
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: 'Clare' })).toBeVisible();
    await expect(page.getByRole('button', {
        name: 'Copy profile link',
    })).toHaveCount(0);
    await expect(page.getByRole('heading', {
        name: 'Interests',
    })).toHaveCount(0);
    const url = page.url();
    expect(url).toContain('/profile/' + user.uid);
    await context.clearCookies();
    await page.goto(url);
    await waitForHydration(page);
    await expect(page.getByRole('heading', { name: 'Clare' })).toBeVisible();
    await expect(page.getByText('St. Therese of Lisieux')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Edit profile' })).toHaveCount(0);
});

test('portrait upload, privacy, removal and Google restoration', async ({ page, context, request }) => {
    const { user } = await loginAs(context.request);
    const prayer = await createPrayer(context.request, { visibility: 'public' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/profile/edit');
    await waitForHydration(page);
    const edit = page.getByRole('button', { name: 'Edit profile picture' });
    const save = page.getByRole('button', { name: 'Save profile' });
    await expect(page.getByLabel('Photo URL')).toHaveCount(0);
    await expect(edit.locator('svg').locator('..')).toHaveCSS('opacity', '0');
    await edit.hover();
    await expect(edit.locator('svg').locator('..')).toHaveCSS('opacity', '1');
    await edit.click();
    const upload = page.getByRole('button', { name: 'Upload image' });
    const chooser = page.waitForEvent('filechooser');
    await upload.click();
    await (await chooser).setFiles({ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') });
    await expect(page.getByText(/Couldn’t read that photo/)).toBeVisible();
    const png = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 800;
        canvas.height = 500;
        canvas.getContext('2d')!.fillRect(0, 0, 800, 500);
        return canvas.toDataURL().split(',')[1]!;
    });
    await page.getByLabel('Choose profile image').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect(edit.locator('img')).toHaveAttribute('src', /^data:image\/jpeg/);
    await save.click();
    const path = '/profile/' + user.uid;
    await expect(page).toHaveURL(path);
    const photo = '/api' + path + '/photo';
    expect((await request.get(photo)).headers()['content-type']).toBe('image/jpeg');
    expect(await (await request.get('/api/prayers/public')).json()).toContainEqual(expect.objectContaining({
        id: prayer.id, creatorAvatar: photo,
    }));
    const profile = await (await context.request.get('/api/profile')).json();
    expect((await context.request.put('/api/profile', { data: { ...profile, private: true } })).ok()).toBeTruthy();
    expect((await request.get(photo)).status()).toBe(404);
    await page.goto('/profile/edit');
    await waitForHydration(page);
    await page.getByLabel('Private profile').uncheck();
    await edit.click();
    await page.getByRole('button', { name: 'Remove image' }).click();
    await expect(edit.locator('img')).toHaveCount(0);
    await save.click();
    await expect(page).toHaveURL(path);
    expect(await (await request.get('/api' + path)).json()).toMatchObject({ picture: '' });
    await page.goto('/profile/edit');
    await waitForHydration(page);
    await edit.click();
    await page.getByRole('button', { name: 'Use Google photo' }).click();
    await expect(edit.locator('img')).toHaveAttribute('src', user.picture);
    await save.click();
    await expect(page).toHaveURL(path);
    expect(await (await request.get('/api' + path)).json()).toMatchObject({ picture: user.picture });
});

test.describe('touch profile editor', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    test('photo actions are visible without hovering and cancel discards removal', async ({ page, context }) => {
        const { user } = await loginAs(context.request);
        await page.goto('/profile/edit');
        await waitForHydration(page);
        const edit = page.getByRole('button', { name: 'Edit profile picture' });
        await expect(edit.locator('svg').locator('..')).toHaveCSS('opacity', '1');
        await edit.tap();
        await page.getByRole('button', { name: 'Remove image' }).tap();
        await expect(edit.locator('img')).toHaveCount(0);
        await page.getByRole('link', { name: 'Cancel' }).tap();
        await expect(page.locator('main header img')).toHaveAttribute('src', user.picture);
    });
});
