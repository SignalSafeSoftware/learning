import { test, expect, type Page } from '@playwright/test';

async function selectColor(page: Page, label: string, value: string) {
    await page.getByRole('combobox', { name: label, exact: true }).click();
    const search = page.getByRole('searchbox');
    await search.fill(value);
    await search.press('Enter');
}

for (const color of ['#9933cc', 'success'])
    test(`catalog ${color} definitions drive graph colors and custom preview counts through an explicit assessment rule`, async ({
        page,
    }) => {
        await page.goto('/#/outcomes');
        await page.getByRole('button', { name: 'Create outcome', exact: true }).click();
        await page.getByLabel('Outcome key', { exact: true }).fill('needs_review');
        await page.getByLabel('Outcome name', { exact: true }).fill('Needs review');
        await selectColor(page, 'Background color', color);
        const textColor = color === 'success' ? 'light' : '#fff';
        await selectColor(page, 'Text color', textColor);
        await page.getByLabel('Order', { exact: true }).fill('3');
        await page.getByRole('button', { name: 'Save outcome', exact: true }).click();
        await expect(
            page.getByRole('gridcell', { name: 'Needs review', exact: true }),
        ).toBeVisible();
        await page.evaluate(() => {
            window.location.hash =
                '/scenarios/drafts/00000000-0000-4000-8000-000000000404/edit/graph';
        });
        await page.getByRole('tab', { name: 'Settings', exact: true }).click();
        await page
            .getByRole('combobox', { name: /^Assessment for Needs review/ })
            .selectOption('at_risk');
        await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
        await page.locator('.graph-editor-outline-select[title="pause"]').click();
        await page.locator('.graph-editor-outline-choice[title="pause"]').click();
        await page
            .getByLabel('Outcome classification', { exact: true })
            .selectOption('needs_review');
        const path = page.locator('.react-flow__edge-path').first();
        const expected =
            color === 'success'
                ? await page.evaluate(() => {
                      const probe = document.createElement('span');
                      probe.style.color = 'var(--bs-success)';
                      document.body.append(probe);
                      const resolved = getComputedStyle(probe).color;
                      probe.remove();
                      return resolved;
                  })
                : 'rgb(153, 51, 204)';
        await expect(path).toHaveCSS('stroke', expected);
        const expectedText = await page.evaluate((value) => {
            const probe = document.createElement('span');
            probe.style.color = value === 'light' ? 'var(--bs-light)' : value;
            document.body.append(probe);
            const result = getComputedStyle(probe).color;
            probe.remove();
            return result;
        }, textColor);
        await expect(page.locator('.react-flow__node [title="Needs review"]')).toHaveCSS(
            'color',
            expectedText,
        );
        await page.getByRole('button', { name: 'Preview scenario', exact: true }).click();
        const dialog = page.getByRole('dialog', {
            name: 'Payment request drill — five decisions',
            exact: true,
        });
        for (const name of [
            'Pause and inspect the request',
            'Call the supplier using a number already on file',
            'Compare the invoice and account details with approved records',
            'Report the request to the finance and security teams',
            'Reject the payment and preserve the evidence',
        ])
            await dialog.getByRole('button', { name, exact: true }).click();
        await expect(dialog.getByText('Needs review: 1', { exact: true })).toBeVisible();
        await expect(dialog.getByText('Needs review: 1', { exact: true })).toHaveCSS(
            'color',
            expectedText,
        );
        await expect(dialog.getByText('Safe: 4', { exact: true })).toBeVisible();
        await expect(
            dialog.getByRole('heading', { name: 'Success but risky', exact: true }),
        ).toBeVisible();
        await dialog.getByRole('button', { name: 'Restart preview', exact: true }).click();
        await expect(dialog.getByText('1/5', { exact: true })).toBeVisible();
    });
