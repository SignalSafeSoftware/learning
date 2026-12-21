import { expect, type Locator, type Page } from '@playwright/test';
import { EDITOR_THEMES } from '@signalsafe/content-editor-react/editorThemes';
import { test } from './lessonBrowserTest.js';
import { canvasChoice, canvasWidths, openLesson, siteMode, siteTheme } from './lessonBrowser.js';
import { expectReadableText } from './lessonControlContrast.js';

async function controlStates(page: Page, control: Locator, reverseTabOrder: boolean) {
    await control.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await expect(async () => expectReadableText(control)).toPass({ timeout: 3000 });
    await test.step('hover', async () => {
        await control.hover();
        await expect(async () => expectReadableText(control)).toPass({ timeout: 3000 });
    });
    await test.step('keyboard focus', async () => {
        await control.focus();
        await control.press(reverseTabOrder ? 'Shift+Tab' : 'Tab');
        await page.keyboard.press(reverseTabOrder ? 'Tab' : 'Shift+Tab');
        await expect(control).toBeFocused();
        await expect(control).toHaveJSProperty('disabled', false);
        await expect
            .poll(() => control.evaluate((node) => node.matches(':focus-visible')))
            .toBe(true);
        await expect
            .poll(() =>
                control.evaluate((node) => {
                    const css = getComputedStyle(node);
                    return (
                        (css.outlineStyle !== 'none' && Number.parseFloat(css.outlineWidth) > 0) ||
                        css.boxShadow !== 'none'
                    );
                }),
            )
            .toBe(true);
        await expect(async () => expectReadableText(control)).toPass({ timeout: 3000 });
    });
}

for (const theme of EDITOR_THEMES)
    for (const mode of ['light', 'dark'] as const) {
        test(
            `${theme} ${mode}: native lesson canvas preference fields retain painted contrast and keyboard focus at all six widths`,
            {
                tag: ['@contrast', '@hover', '@focus'],
            },
            async ({ page }) => {
                test.setTimeout(90000);
                await page.setViewportSize({ width: 1600, height: 1000 });
                await openLesson(page);
                await siteTheme(page, theme);
                await siteMode(page, mode);
                await canvasChoice(page, 'theme', theme);
                await canvasChoice(page, 'variant', mode);
                for (const width of canvasWidths) {
                    await test.step(`${width}px`, async () => {
                        await canvasChoice(page, 'width', String(width));
                        await expect(page.locator('.content-authoring-canvas')).toHaveAttribute(
                            'data-canvas-theme',
                            theme,
                        );
                        await expect(page.locator('.content-authoring-canvas')).toHaveAttribute(
                            'data-bs-theme',
                            mode,
                        );
                        await page
                            .getByRole('button', { name: 'Canvas settings', exact: true })
                            .click();
                        const settings = page.getByRole('group', {
                            name: 'Canvas settings',
                            exact: true,
                        });
                        for (const name of ['Canvas theme', 'Canvas variant', 'Canvas width']) {
                            // Reverse the last field's Tab excursion so the popup remains open.
                            await controlStates(
                                page,
                                settings.getByRole('combobox', { name, exact: true }),
                                name === 'Canvas width',
                            );
                        }
                        await page.keyboard.press('Escape');
                    });
                }
            },
        );
    }
