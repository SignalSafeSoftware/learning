import { expect, type Locator, type Page } from '@playwright/test';
import { slideDocumentStructureSchema } from '@signalsafe/learning-react/lessons/editor/slideDocument';

export const lessonEditorRoute =
    '/#/lessons/releases/00000000-0000-4000-8000-000000000102/edit/slides';
export const canvasWidths = [375, 576, 768, 992, 1200, 1400] as const;

export async function openLesson(page: Page) {
    await page.goto(lessonEditorRoute);
    await expect(page.getByRole('toolbar', { name: 'Slide editor actions' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toBeVisible();
}

export async function readLesson(page: Page) {
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    const raw = await page.locator('.ace_editor:visible').evaluate((node) => {
        if (!('env' in node)) throw new Error('Missing Ace environment');
        const environment = node.env;
        if (!environment || typeof environment !== 'object' || !('editor' in environment))
            throw new Error('Missing Ace editor');
        const editor = environment.editor;
        if (
            !editor ||
            typeof editor !== 'object' ||
            !('getValue' in editor) ||
            typeof editor.getValue !== 'function'
        )
            throw new Error('Missing Ace value API');
        const value: unknown = editor.getValue();
        if (typeof value !== 'string') throw new Error('Invalid Ace source value');
        return value;
    });
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
    const value: unknown = JSON.parse(raw);
    slideDocumentStructureSchema.parse(value);
    return value;
}

export async function replaceFirstSlide(page: Page, blocks: readonly unknown[]) {
    const document = slideDocumentStructureSchema.parse(await readLesson(page));
    const first = document.lesson.slides[0];
    if (!first) throw new Error('Missing first slide');
    const content = document.content[first.id];
    if (!content) throw new Error('Missing first slide content');
    const next = slideDocumentStructureSchema.parse({
        ...document,
        content: { ...document.content, [first.id]: { ...content, content: blocks } },
    });
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    await page.locator('.ace_editor:visible').evaluate(
        (node, text) => {
            if (!('env' in node)) throw new Error('Missing Ace environment');
            const environment = node.env;
            if (!environment || typeof environment !== 'object' || !('editor' in environment))
                throw new Error('Missing Ace editor');
            const editor = environment.editor;
            if (
                !editor ||
                typeof editor !== 'object' ||
                !('setValue' in editor) ||
                typeof editor.setValue !== 'function'
            )
                throw new Error('Missing Ace update API');
            editor.setValue(text, -1);
        },
        JSON.stringify(next, null, 2),
    );
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
}

export async function canvasChoice(
    page: Page,
    field: 'theme' | 'variant' | 'width',
    value: string,
) {
    const trigger = page.getByRole('button', { name: 'Canvas settings', exact: true });
    await trigger.click();
    const select = page.getByRole('combobox', { name: `Canvas ${field}`, exact: true });
    await select.selectOption(value);
    await expect(select).toHaveValue(value);
    await page.keyboard.press('Escape');
}

export async function siteTheme(page: Page, theme: string) {
    await page.getByRole('button', { name: 'Layout', exact: true }).click();
    const layout = page.getByRole('menu', { name: 'Layout', exact: true });
    await layout.getByRole('menuitem', { name: 'Theme', exact: true }).click();
    await layout.getByRole('menuitemradio', { name: theme, exact: true }).click();
    await expect(page.locator(`link[data-workspace-theme="${theme}"]`)).toHaveCount(1);
}

export async function unclipped(locator: Locator) {
    await expect(locator).toBeVisible();
    expect(
        await locator.evaluate((node) => {
            const rect = node.getBoundingClientRect();
            let left = 0,
                top = 0,
                right = innerWidth,
                bottom = innerHeight;
            for (let parent = node.parentElement; parent; parent = parent.parentElement) {
                if (parent === document.body || parent === document.documentElement) continue;
                const style = getComputedStyle(parent),
                    bounds = parent.getBoundingClientRect();
                if (/auto|scroll|hidden|clip/.test(style.overflowX)) {
                    left = Math.max(left, bounds.left);
                    right = Math.min(right, bounds.right);
                }
                if (/auto|scroll|hidden|clip/.test(style.overflowY)) {
                    top = Math.max(top, bounds.top);
                    bottom = Math.min(bottom, bounds.bottom);
                }
            }
            return (
                rect.width > 0 &&
                rect.height > 0 &&
                rect.left >= left - 1 &&
                rect.right <= right + 1 &&
                rect.top >= top - 1 &&
                rect.bottom <= bottom + 1
            );
        }),
    ).toBe(true);
}

export async function siteMode(page: Page, mode: 'light' | 'dark') {
    await page.getByRole('button', { name: 'Layout', exact: true }).click();
    const layout = page.getByRole('menu', { name: 'Layout', exact: true });
    await layout.getByRole('menuitem', { name: 'Variant', exact: true }).click();
    await layout
        .getByRole('menuitemradio', { name: mode === 'light' ? 'Light' : 'Dark', exact: true })
        .click();
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', mode);
}

export async function pickerChoice(page: Page, name: string) {
    const dialog = page.getByRole('dialog', { name: 'Add element', exact: true });
    const category = await dialog
        .getByRole('button', { name, exact: true, includeHidden: true })
        .evaluate((node) => node.closest('[role="tabpanel"]')?.getAttribute('aria-labelledby'));
    if (!category) throw new Error(`Missing picker category for ${name}`);
    await dialog.locator(`[id=${JSON.stringify(category)}]`).click();
    return dialog.getByRole('button', { name, exact: true });
}
