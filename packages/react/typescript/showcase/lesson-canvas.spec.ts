import { expect } from '@playwright/test';
import { test } from './lessonBrowserTest.js';
import { openLesson, readLesson, replaceFirstSlide } from './lessonBrowser.js';

test.use({ viewport: { width: 1600, height: 1000 } });

const blocks = [
    { type: 'Group', props: { id: 'left' } },
    { type: 'Group', props: { id: 'branch', parentId: 'left' } },
    {
        type: 'Text',
        props: {
            id: 'leaf',
            parentId: 'branch',
            text: 'Retain this text',
            format: 'plain',
            element: 'p',
        },
    },
    { type: 'Group', props: { id: 'right', cssClasses: 'p-4' } },
];

for (const input of ['keyboard', 'drag']) {
    test('native subtree move with ' + input + ' preserves undo and redo', async ({ page }) => {
        await openLesson(page);
        await replaceFirstSlide(page, blocks);
        // A move cannot span revisions. Let the fixture autosave before starting the gesture.
        await expect(page).toHaveURL(/\/drafts\/[^/]+\/edit\/slides$/);
        const original = await readLesson(page);
        const select = page.locator('[data-outline-block="branch"]');
        await select.click();
        const move = page.getByRole('button', { name: 'Move component', exact: true });
        await expect(move).toBeEnabled();
        const parent = page.locator('[data-block-id="right"]').first();
        const subtree = parent.locator('[data-block-id="branch"] [data-block-id="leaf"]');
        if (input === 'keyboard') {
            await move.press('Enter');
            const destination = page.getByRole('combobox', { name: 'Move destination' });
            await destination.press('Escape');
            await expect(move).toBeFocused();
            await expect(destination).toHaveCount(0);
            await move.press('Enter');
            await move.press('Tab');
            await expect(destination).toBeFocused();
            // Cycle through the two inside options without relying on a timed prefix.
            const selected = destination.locator('option:checked');
            await destination.press('i');
            await expect(selected).toHaveText('inside 1. Group');
            await destination.press('i');
            await expect(selected).toHaveText('inside 4. Group');
            await expect(parent).toHaveAttribute('data-lesson-drop', 'inside');
            await destination.press('Tab');
            await expect(
                page.getByRole('button', { name: 'Move here', exact: true }),
            ).toBeFocused();
            await page.keyboard.press('Enter');
        } else {
            await move.dragTo(parent);
        }
        await expect(subtree).toContainText('Retain this text');
        const moved = await readLesson(page);
        expect(moved).not.toEqual(original);
        await page.getByRole('button', { name: 'Undo', exact: true }).click();
        expect(await readLesson(page)).toEqual(original);
        await page.getByRole('button', { name: 'Redo', exact: true }).click();
        expect(await readLesson(page)).toEqual(moved);
        if (input === 'keyboard') {
            await page.getByRole('button', { name: 'Save draft', exact: true }).click();
            await expect(page).toHaveURL(/\/drafts\/[^/]+\/edit\/slides$/);
            await page
                .getByRole('navigation', { name: 'Content library pages' })
                .getByRole('link', { name: 'Lessons', exact: true })
                .click();
            await page
                .getByRole('link', { name: 'Edit draft Pause before you act', exact: true })
                .click();
            await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
            expect(await readLesson(page)).toEqual(moved);
        }
    });
}
