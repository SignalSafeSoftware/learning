import { expect, test } from '@playwright/test';

for (const theme of ['Sandstone', 'Slate'])
    for (const mode of ['Light', 'Dark'])
        test(`preview controls remain readable and workspace tools stay compact in ${theme} ${mode}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: 1440, height: 1000 });
            await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
            if (theme !== 'Sandstone') {
                await page.getByRole('button', { name: 'Layout', exact: true }).click();
                await page.getByRole('menuitem', { name: 'Theme', exact: true }).click();
                await page.getByRole('menuitemradio', { name: theme, exact: true }).click();
                await expect(page.locator(`link[data-workspace-theme="${theme}"]`)).toHaveCount(1);
            }
            await page.getByRole('button', { name: 'Layout', exact: true }).click();
            await page.getByRole('menuitem', { name: 'Variant', exact: true }).click();
            await page.getByRole('menuitemradio', { name: mode, exact: true }).click();
            const reset = page.getByRole('button', { name: 'Reset examples', exact: true });
            const header = page.locator('.workspace-header');
            const resetBox = await reset.boundingBox(),
                headerBox = await header.boundingBox();
            if (!resetBox || !headerBox) throw new Error('Workspace controls are missing');
            expect(resetBox.height).toBeLessThan(headerBox.height - 8);
            expect(
                Math.abs(resetBox.y + resetBox.height / 2 - headerBox.y - headerBox.height / 2),
            ).toBeLessThan(2);
            await page.getByRole('button', { name: 'Preview scenario', exact: true }).click();
            const dialog = page.getByRole('dialog');
            const choice = dialog.getByRole('button', {
                name: 'Call the requester using a number I already trust',
                exact: true,
            });
            async function contrast() {
                return choice.evaluate((el) => {
                    const rgb = (value: string) => {
                        const parts = value.match(/[\d.]+/g);
                        if (!parts) throw new Error('Expected RGB');
                        return parts.slice(0, 3).map(Number);
                    };
                    const luminance = (values: number[]) =>
                        values.reduce((sum, value, index) => {
                            const channel = value / 255;
                            return (
                                sum +
                                (channel <= 0.04045
                                    ? channel / 12.92
                                    : ((channel + 0.055) / 1.055) ** 2.4) *
                                    ([0.2126, 0.7152, 0.0722][index] ?? 0)
                            );
                        }, 0);
                    const style = getComputedStyle(el);
                    let background = style.backgroundColor;
                    if (background === 'rgba(0, 0, 0, 0)') {
                        const modal = el.closest('.modal-content');
                        if (!modal) throw new Error('Missing modal surface');
                        background = getComputedStyle(modal).backgroundColor;
                    }
                    const a = luminance(rgb(style.color)),
                        b = luminance(rgb(background));
                    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
                });
            }
            await expect(choice).toBeEnabled();
            await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
            await choice.hover();
            await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
            await choice.focus();
            await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
            await choice.click();
            await expect(
                dialog.getByRole('heading', { name: 'Success', exact: true }),
            ).toBeVisible();
        });
