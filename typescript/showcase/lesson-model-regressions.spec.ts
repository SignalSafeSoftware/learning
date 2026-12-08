import { expect } from '@playwright/test';
import { test } from './lessonBrowserTest.js';
import {
    canvasChoice,
    openLesson,
    pickerChoice,
    readLesson,
    replaceFirstSlide,
} from './lessonBrowser.js';

test('lesson legacy Group grids migrate into Row and Column while preserving authored HTML in Source', async ({
    page,
}) => {
    await openLesson(page);
    await replaceFirstSlide(page, [
        { type: 'Group', props: { id: 'saved-row', cssClasses: 'row gx-2', element: 'div' } },
        {
            type: 'Group',
            props: {
                id: 'saved-col',
                parentId: 'saved-row',
                cssClasses: 'col-sm-6 col-lg-4',
                element: 'div',
            },
        },
        {
            type: 'Group',
            props: {
                id: 'saved-wrapper',
                parentId: 'saved-col',
                cssClasses: 'ordinary-wrapper',
                element: 'div',
            },
        },
        {
            type: 'Text',
            props: {
                id: 'saved-text',
                parentId: 'saved-wrapper',
                text: 'My <strong>saved edits</strong>',
                format: 'html',
                element: 'p',
            },
        },
    ]);
    await expect(
        page.locator('[data-outline-block="saved-row"] .content-outline-selector'),
    ).toHaveText('Row');
    await expect(
        page.locator('[data-outline-block="saved-col"] .content-outline-selector'),
    ).toHaveText('Column');
    await expect(
        page.locator('[data-outline-block="saved-wrapper"] .content-outline-selector'),
    ).toHaveText('Group');
    await expect(page.locator('.content-authoring-canvas')).toContainText('My saved edits');
    const source = JSON.stringify(await readLesson(page));
    expect(source).toContain('"type":"Row"');
    expect(source).toContain('"type":"Column"');
    expect(source).toContain('My <strong>saved edits</strong>');
});

test('lesson image adapter preserves URL alt and caption in a responsive nested column and duplication', async ({
    page,
}) => {
    await page.route('**/images/editor-test.svg', (route) =>
        route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="black"/></svg>',
        }),
    );
    await openLesson(page);
    async function add(name: string) {
        await page.getByRole('button', { name: 'Add element', exact: true }).click();
        await (await pickerChoice(page, name)).click();
        const id = await page
            .locator('[data-outline-block][aria-pressed="true"]')
            .getAttribute('data-outline-block');
        if (!id) throw new Error(`Missing selected ${name}`);
        return id;
    }
    const rowId = await add('Row');
    const columnId = await add('Column');
    await page
        .getByRole('spinbutton', { name: 'Desktop width (out of 12)', exact: true })
        .fill('8');
    await add('Image');
    const url = page.getByRole('textbox', { name: 'Image URL', exact: true });
    await url.fill('/images/editor-test.svg');
    await url.press('Tab');
    const alt = page.getByRole('textbox', { name: /Alt text/ });
    await alt.fill('Editor image');
    await alt.press('Tab');
    const caption = page.getByRole('textbox', { name: 'Caption', exact: true });
    await caption.fill('Editable caption');
    await caption.press('Tab');
    await canvasChoice(page, 'width', '992');
    const row = page.locator(`.content-authoring-canvas [data-block-id="${rowId}"]`);
    const column = row.locator(`[data-block-id="${columnId}"]`);
    await expect(column.getByRole('img', { name: 'Editor image', exact: true })).toHaveAttribute(
        'src',
        '/images/editor-test.svg',
    );
    await expect(column.getByText('Editable caption', { exact: true })).toBeVisible();
    const bounds = await column.boundingBox(),
        parent = await row.boundingBox();
    if (!bounds || !parent) throw new Error('Missing grid bounds');
    expect(bounds.width / parent.width).toBeCloseTo(8 / 12, 2);
    await page.getByRole('button', { name: 'Duplicate component', exact: true }).click();
    await expect(column.getByRole('img', { name: 'Editor image', exact: true })).toHaveCount(2);
});

test('lesson root controls and Source selection retain the canvas while Preview blocks history shortcuts', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await openLesson(page);
    const root = page.locator('.editor-selection-path .editor-path-link').first();
    await root.click();
    const fields = page.locator('.editor-container-fields');
    await expect(
        fields.getByRole('combobox', { name: 'Slide container', exact: true }),
    ).toBeVisible();
    await fields.getByRole('combobox', { name: 'Slide padding', exact: true }).selectOption('5');
    await fields
        .getByRole('combobox', { name: 'Slide background', exact: true })
        .selectOption('warning');
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(
        fields.getByRole('combobox', { name: 'Slide background', exact: true }),
    ).not.toHaveValue('warning');
    expect(
        await root.evaluate((node) => ({
            border: getComputedStyle(node).borderWidth,
            padding: getComputedStyle(node).padding,
        })),
    ).toEqual({ border: '0px', padding: '0px' });
    await page.getByRole('button', { name: 'Canvas settings', exact: true }).click();
    await expect(
        page.getByRole('combobox', { name: 'Canvas width', exact: true }).locator('option'),
    ).toHaveText([
        'Available',
        'xs (<576px)',
        'sm (576px)',
        'md (768px)',
        'lg (992px)',
        'xl (1200px)',
        'xxl (1400px)',
    ]);
    await page.keyboard.press('Escape');
    await canvasChoice(page, 'width', '576');
    await expect(
        page.getByRole('spinbutton', { name: 'Custom canvas width in pixels' }),
    ).toHaveCount(0);
    await expect(page.locator('.content-authoring-canvas')).toHaveCSS('width', '576px');
    await canvasChoice(page, 'width', 'fluid');
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    await page.locator('.content-outline [data-outline-block]').first().click();
    await expect(page.getByRole('tab', { name: 'Canvas', exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    await expect(page.locator('.content-authoring-canvas')).toBeVisible();
    await page.locator('[data-outline-collection]').first().press('Control+d');
    const count = await page.locator('[data-outline-collection]').count();
    const beforePreview = await readLesson(page);
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    await page.locator('[data-outline-collection]').first().press('Control+z');
    await expect(page.locator('[data-outline-collection]')).toHaveCount(count);
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    await expect(page.locator('.jsoneditor-mode-view')).toBeVisible();
    await page.getByRole('button', { name: 'Back to editing', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Canvas', exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    expect(await readLesson(page)).toEqual(beforePreview);
});
