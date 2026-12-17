import { expect, test } from '@playwright/test';

test('Pages edits save and reopen with the actual content editor', async ({ page }) => {
    await page.goto('/#/pages');
    await page.getByRole('button', { name: 'Edit Welcome page', exact: true }).click();
    await expect(page.getByLabel('Page key', { exact: true })).toBeDisabled();
    await page.getByLabel('Page name', { exact: true }).fill('Edited welcome page');
    await page.getByRole('button', { name: 'Edit content', exact: true }).click();
    await expect(page.getByRole('group', { name: 'Content composition' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Welcome', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Add element', exact: true }).click();
    await page.getByRole('tab', { name: 'Components', exact: true }).click();
    await page.getByRole('button', { name: 'Card', exact: true }).click();
    await expect(
        page.getByRole('navigation', { name: 'Elements tree' }).getByText('Card', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Save page', exact: true }).click();
    await page.getByRole('button', { name: 'Edit Edited welcome page', exact: true }).click();
    await expect(page.getByLabel('Page name', { exact: true })).toHaveValue('Edited welcome page');
    await page.getByRole('button', { name: 'Edit content', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Welcome', exact: true })).toBeVisible();
    await expect(
        page.getByRole('navigation', { name: 'Elements tree' }).getByText('Card', { exact: true }),
    ).toBeVisible();
});

test('Page navigation supports native keyboard activation without external navigation', async ({
    page,
}) => {
    await page.goto('/#/pages');
    const origin = page.url();
    const example = page.getByRole('region', { name: 'Page playback examples' });
    const canvasLink = example.getByRole('group', { name: 'Composed Page' }).getByRole('link');
    await canvasLink.focus();
    await page.keyboard.press('Enter');
    await expect(example.getByRole('status')).toHaveText('1: https://example.test/verify');
    const button = example.getByRole('button', { name: 'Verification guide' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(example.getByRole('status')).toHaveText('2: https://example.test/verify');
    await page.keyboard.press('Space');
    await expect(example.getByRole('status')).toHaveText('3: https://example.test/verify');
    expect(page.url()).toBe(origin);
});
