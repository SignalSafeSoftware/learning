import { expect } from '@playwright/test';
import { EDITOR_THEMES } from '@signalsafe/content-editor-react/editorThemes';
import { test } from './lessonBrowserTest.js';
import {
    canvasChoice,
    canvasWidths,
    openLesson,
    pickerChoice,
    readLesson,
    replaceFirstSlide,
    siteTheme,
    unclipped,
} from './lessonBrowser.js';

const id = (value: number) => `00000000-0000-4000-8000-${String(98000 + value).padStart(12, '0')}`;
const overflowBlocks = [
    ...Array.from({ length: 5 }, (_, index) => ({
        type: 'Group',
        props: { id: id(index), ...(index ? { parentId: id(index - 1) } : {}) },
    })),
    {
        type: 'Text',
        props: {
            id: id(5),
            parentId: id(4),
            text: 'Scrolling content. '.repeat(450),
            element: 'p',
            format: 'plain',
        },
    },
    {
        type: 'Text',
        props: {
            id: id(6),
            text: 'W'.repeat(240),
            element: 'p',
            format: 'plain',
            cssClasses: 'text-nowrap',
        },
    },
];

test('lesson document survives duplicate, reorder, two undos/redos, saved reopening and Preview Source', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await openLesson(page);
    const original = await readLesson(page);
    const rows = page.locator('[data-outline-collection]');
    const identities = await rows.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('data-outline-collection')),
    );
    await expect(rows).toHaveCount(identities.length);
    await rows.first().click();
    await page.getByRole('button', { name: 'Duplicate slide', exact: true }).click();
    await expect(rows).toHaveCount(identities.length + 1);
    const copyId = await rows.nth(1).getAttribute('data-outline-collection');
    expect(copyId).toBeTruthy();
    expect(identities).not.toContain(copyId);
    await rows.nth(1).press('Alt+ArrowDown');
    await expect
        .poll(() =>
            rows.evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute('data-outline-collection')),
            ),
        )
        .toEqual([identities[0], identities[1], copyId, ...identities.slice(2)]);
    const reordered = await readLesson(page);
    expect(reordered).toMatchObject({ version: 3, lesson: { format: 'deliveryplus-slides-v3' } });
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(rows).toHaveCount(identities.length);
    expect(await readLesson(page)).toEqual(original);
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    expect(await readLesson(page)).toEqual(reordered);
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page).toHaveURL(/\/drafts\/[^/]+\/edit\/slides$/);
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    await expect(page.locator('.jsoneditor-tree .jsoneditor-field').first()).toBeVisible();
    await expect(page.locator('.ace_editor:visible')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
    await page.getByRole('button', { name: 'Back to editing', exact: true }).click();
    expect(await readLesson(page)).toEqual(reordered);
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons', exact: true })
        .click();
    await page.getByRole('link', { name: 'Edit draft Pause before you act', exact: true }).click();
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    expect(await readLesson(page)).toEqual(reordered);
});

for (const theme of EDITOR_THEMES) {
    test(`${theme}: lesson inspector retains its painted scrollbars and fixed header with an independent canvas palette`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openLesson(page);
        await replaceFirstSlide(page, [
            {
                type: 'Popover',
                props: {
                    id: id(20),
                    title: 'Popover title',
                    text: 'Editable popover explanation.',
                    triggerText: 'Popover',
                    placement: 'end',
                },
            },
        ]);
        await siteTheme(page, theme);
        await canvasChoice(page, 'theme', 'Sandstone');
        await page
            .locator(`[data-outline-block="${id(20)}"]`)
            .locator('.content-outline-selector')
            .click();
        const inspector = page.locator('.content-editor-inspector');
        const panel = inspector.locator('.editor-panel').last();
        const body = panel.locator(':scope > .editor-panel-content');
        const header = panel.locator(':scope > summary');
        await expect(inspector).toHaveCSS('overflow-y', 'hidden');
        await expect(body).toHaveCSS('overflow-y', 'scroll');
        await expect
            .poll(() => body.evaluate((node) => node.scrollHeight > node.clientHeight))
            .toBe(true);
        for (const scrollport of [
            body,
            page.locator('.editor-panel-content:has(.editor-tree-list)').first(),
            page.locator('.editor-canvas-scroll'),
        ]) {
            const colors = await scrollport.evaluate((node) => ({
                width: getComputedStyle(node, '::-webkit-scrollbar').width,
                thumb: getComputedStyle(node, '::-webkit-scrollbar-thumb').backgroundColor,
                track: getComputedStyle(node, '::-webkit-scrollbar-track').backgroundColor,
            }));
            expect(colors.width).toBe('14px');
            expect(['rgb(108, 117, 125)', 'rgb(73, 80, 87)']).toContain(colors.thumb);
            expect(colors.track).toBe('rgb(248, 249, 250)');
        }
        await unclipped(panel);
        const before = await header.boundingBox();
        const bounds = await body.boundingBox();
        const outer = await panel.boundingBox();
        if (!before || !bounds || !outer) throw new Error('Missing inspector panel geometry');
        const border = await panel.evaluate((node) =>
            Number.parseFloat(getComputedStyle(node).borderRightWidth),
        );
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(outer.x + outer.width - border);
        expect(bounds.y).toBeGreaterThanOrEqual(before.y + before.height - 1);
        await page.mouse.move(bounds.x + bounds.width - 7, bounds.y + bounds.height / 2);
        await page.mouse.wheel(0, 500);
        await expect.poll(() => body.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
        expect(await inspector.evaluate((node) => node.scrollTop)).toBe(0);
        expect(await header.boundingBox()).toEqual(before);
        await unclipped(header);
    });
}

for (const width of canvasWidths) {
    for (const expanded of [false, true]) {
        test(`lesson footer stays clear at ${width}px with the host sidebar ${expanded ? 'expanded' : 'collapsed'}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: 1600, height: 1000 });
            await openLesson(page);
            await replaceFirstSlide(page, overflowBlocks);
            const status = page.locator('.editor-canvas-statusbar');
            const footer = page.locator('.editor-page-statusbar');
            const scroll = page.locator('.editor-canvas-scroll');
            expect(
                await status.evaluate((node) =>
                    Boolean(node.closest('.editor-canvas-viewport, .content-editor-columns')),
                ),
            ).toBe(false);
            for (const name of ['Settings', 'Source', 'Canvas']) {
                await page.getByRole('tab', { name, exact: true }).click();
                await expect(status).toBeVisible();
            }
            if (expanded)
                await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
            await canvasChoice(page, 'width', String(width));
            await page.locator(`[data-outline-block="${id(5)}"]`).click();
            await expect(status.locator('[aria-current="location"]')).toHaveAccessibleName('Text');
            const before = await footer.boundingBox();
            const sidebar = await page.locator('.workspace-sidebar').boundingBox();
            if (!before || !sidebar) throw new Error('Missing footer/sidebar geometry');
            expect(before.x).toBeCloseTo(sidebar.x + sidebar.width, 0);
            expect(before.x + before.width).toBe(await page.evaluate(() => innerWidth));
            expect(before.y + before.height).toBe(await page.evaluate(() => innerHeight));
            expect(await scroll.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(
                true,
            );
            await scroll.evaluate((node) => {
                node.scrollTop = node.scrollHeight;
                node.scrollLeft = node.scrollWidth;
            });
            expect(await footer.boundingBox()).toEqual(before);
            const ancestors = status.locator('summary');
            await ancestors.focus();
            await ancestors.press('Enter');
            const menu = status.locator('.editor-path-menu');
            await expect(menu).toBeVisible();
            const menuBox = await menu.boundingBox();
            if (!menuBox) throw new Error('Missing ancestor menu');
            expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(before.y + 1);
            await ancestors.press('Tab');
            await expect(menu.getByRole('button').first()).toBeFocused();
            await page.keyboard.press('Enter');
            await expect(status.locator('[aria-current="location"]')).toBeFocused();
            await expect(status.locator('[aria-current="location"]')).toHaveAccessibleName('Group');
            if (expanded) {
                await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
                await expect(
                    page.getByRole('button', { name: 'Expand sidebar', exact: true }),
                ).toBeVisible();
                await expect
                    .poll(async () => {
                        const current = await footer.boundingBox();
                        const host = await page.locator('.workspace-sidebar').boundingBox();
                        return Boolean(
                            current && host && Math.abs(current.x - host.x - host.width) < 1,
                        );
                    })
                    .toBe(true);
                await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
                await expect.poll(() => footer.boundingBox()).toEqual(before);
            }
            await page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }).click();
            const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts', exact: true });
            await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
            await expect(
                page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }),
            ).toBeFocused();
            await page.getByRole('button', { name: 'Preview', exact: true }).click();
            for (const path of await status.locator('.editor-path-link').all())
                await expect(path).toBeDisabled();
            await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
        });
    }
}

for (const width of canvasWidths)
    test(`lesson sidebars collapse independently at ${width}px without losing source or keyboard focus`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1600, height: 1000 });
        await openLesson(page);
        const original = await readLesson(page);
        const layout = page.getByRole('button', { name: 'Layout', exact: true });
        const left = page.getByRole('complementary', { name: 'Slides tree', exact: true });
        const right = page.locator('.content-editor-inspector');
        async function toggle(name: string, key?: string) {
            await layout.click();
            await page.getByRole('menuitem', { name: 'Panels', exact: true }).click();
            const item = page.getByRole('menuitemcheckbox', { name, exact: true });
            const checked = await item.getAttribute('aria-checked');
            if (key) await item.press(key);
            else await item.click();
            if (key) await expect(layout).toBeFocused();
            await layout.click();
            await page.getByRole('menuitem', { name: 'Panels', exact: true }).click();
            const updated = page.getByRole('menuitemcheckbox', { name, exact: true });
            await expect(updated).toHaveAttribute(
                'aria-checked',
                checked === 'true' ? 'false' : 'true',
            );
            await expect(updated.locator('.editor-menu-check svg')).toHaveCount(
                checked === 'true' ? 0 : 1,
            );
            await layout.press('Escape');
        }
        await canvasChoice(page, 'width', String(width));
        const before = await page.locator('.editor-canvas-viewport').boundingBox();
        await toggle('Left sidebar', 'Enter');
        await expect(left).toBeHidden();
        await expect(right).toBeVisible();
        await toggle('Right sidebar', 'Space');
        await expect(right).toBeHidden();
        const expanded = await page.locator('.editor-canvas-viewport').boundingBox();
        expect(expanded?.width).toBeGreaterThan(before?.width ?? Infinity);
        await toggle('Left sidebar');
        await expect(left).toBeVisible();
        await expect(right).toBeHidden();
        await toggle('Right sidebar');
        await expect(right).toBeVisible();
        expect(await readLesson(page)).toEqual(original);
    });

test('lesson canvas preset changes reset the origin without scrolling the toolbar or document', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openLesson(page);
    await replaceFirstSlide(page, overflowBlocks);
    const scroll = page.locator('.editor-canvas-scroll');
    const toolbar = page.getByRole('toolbar', { name: 'Slide editor actions', exact: true });
    await canvasChoice(page, 'width', '1400');
    const bar = page.getByRole('scrollbar', { name: 'Canvas horizontal scroll', exact: true });
    await expect(bar).toBeVisible();
    await bar.focus();
    await bar.press('End');
    await expect.poll(() => scroll.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
    for (const width of [...canvasWidths, 'fluid']) {
        await canvasChoice(page, 'width', String(width));
        await expect.poll(() => scroll.evaluate((node) => node.scrollLeft)).toBe(0);
        const edges = await scroll.evaluate((node) => {
            const canvas = node.querySelector('.content-authoring-canvas');
            if (!canvas) throw new Error('Missing canvas');
            return {
                content: canvas.getBoundingClientRect().left,
                viewport: node.getBoundingClientRect().left + node.clientLeft,
            };
        });
        expect(Math.abs(edges.content - edges.viewport)).toBeLessThanOrEqual(1);
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
            ),
        ).toBe(true);
        const before = await toolbar.boundingBox();
        await scroll.evaluate((node) => {
            node.scrollTop = node.scrollHeight;
            node.scrollLeft = node.scrollWidth;
        });
        await expect.poll(() => scroll.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
        expect(await toolbar.boundingBox()).toEqual(before);
    }
    await canvasChoice(page, 'width', '1400');
    await expect.poll(() => scroll.evaluate((node) => node.scrollLeft)).toBe(0);
    await page.getByRole('button', { name: 'Add element', exact: true }).click();
    await (await pickerChoice(page, 'Row')).click();
    await expect.poll(() => scroll.evaluate((node) => node.scrollLeft)).toBe(0);
});

test('lesson collection keyboard commands restore focus and protect the final slide', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await openLesson(page);
    const rows = page.locator('[data-outline-collection]');
    let row = rows.first();
    await row.click();
    const firstId = await row.getAttribute('data-outline-collection');
    await row.press('Alt+ArrowUp');
    await expect(row).toHaveAttribute('data-outline-collection', firstId ?? '');
    const name = page.getByRole('textbox', { name: 'Slide name', exact: true });
    await name.fill('Boundary focus');
    await expect(name).toBeFocused();
    await row.click();
    await row.press('F2');
    expect(
        await page
            .locator('.content-editor-inspector')
            .evaluate((node) => node.contains(document.activeElement)),
    ).toBe(true);
    await row.click();
    const count = await rows.count();
    await row.press('Control+d');
    await expect(rows).toHaveCount(count + 1);
    row = page.locator('[data-outline-collection][aria-pressed=true]');
    await expect(row).toBeFocused();
    await expect(row).not.toHaveAttribute('data-outline-collection', firstId ?? '');
    await row.press('Alt+ArrowUp');
    await expect(row).toBeFocused();
    await row.press('Delete');
    await expect(rows).toHaveCount(count);
    await expect(page.locator('[data-outline-collection][aria-pressed=true]')).toBeFocused();
    for (let remaining = count; remaining > 1; remaining -= 1) {
        await rows.first().click();
        await rows.first().press('Delete');
        await expect(rows).toHaveCount(remaining - 1);
        await expect(page.locator('[data-outline-collection][aria-pressed=true]')).toBeFocused();
    }
    await rows.first().press('Delete');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toBeFocused();
});
