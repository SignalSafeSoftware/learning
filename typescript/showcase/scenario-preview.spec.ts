import { expect, test } from '@playwright/test';

const graph = '/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph';

test('toolbar preview runs the current unsaved draft without changing or saving it', async ({
    page,
}) => {
    const writes: string[] = [];
    page.on('request', (request) => {
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method()))
            writes.push(request.url());
    });
    await page.goto(graph);
    await page.getByTitle('request', { exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    const key = page.getByRole('textbox', { name: 'Choice key', exact: true });
    await key.fill('preview-current-draft');
    await key.press('Enter');
    await page.getByLabel('Outcome classification', { exact: true }).selectOption('at_risk');
    const preview = page.getByRole('button', { name: 'Preview scenario', exact: true });
    await preview.click();
    const dialog = page.getByRole('dialog', { name: 'An unexpected payment request', exact: true });
    await expect(dialog.locator('.tree-spec-decision-view')).toBeVisible();
    await dialog
        .getByRole('button', {
            name: 'Call the requester using a number I already trust',
            exact: true,
        })
        .click();
    await expect(
        dialog.getByRole('heading', { name: /^(Success|Success but risky|Failed)$/ }),
    ).toBeVisible();
    await expect(dialog.getByText('At risk: 1', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Path taken', { exact: true })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Restart preview', exact: true }).click();
    await expect(dialog.getByText('1/1', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close preview', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(preview).toBeFocused();
    await expect(page.locator('.graph-editor-outline-choice').first()).toHaveText(
        'preview-current-draft',
    );
    expect(writes).toEqual([]);
});

test('preview lets authors select multiple answers before submitting', async ({ page }) => {
    await page.goto(graph);
    await page.getByTitle('request', { exact: true }).click();
    await page.getByLabel('Response type', { exact: true }).selectOption('multiple');
    await page.getByRole('button', { name: 'Preview scenario', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'An unexpected payment request', exact: true });
    await expect(
        dialog.getByText('Select any combination, then submit your answer.', { exact: true }),
    ).toBeVisible();
    await dialog
        .getByRole('button', {
            name: 'Call the requester using a number I already trust',
            exact: true,
        })
        .click();
    await expect(
        dialog.getByRole('button', {
            name: 'Selected: Call the requester using a number I already trust',
            exact: true,
        }),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Submit answer', exact: true }).click();
    await expect(
        dialog.getByRole('heading', { name: /^(Success|Success but risky|Failed)$/ }),
    ).toBeVisible();
});

test('five-decision sample exercises progress, all outcomes, and restart isolation', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000404/edit/graph');
    await page.getByRole('button', { name: 'Preview scenario', exact: true }).click();
    const dialog = page.getByRole('dialog', {
        name: 'Payment request drill — five decisions',
        exact: true,
    });
    const footer = dialog.locator('.modal-footer');
    const safePath = [
        'Pause and inspect the request',
        'Call the supplier using a number already on file',
        'Compare the invoice and account details with approved records',
        'Report the request to the finance and security teams',
        'Reject the payment and preserve the evidence',
    ];
    for (const [index, label] of safePath.entries()) {
        await expect(footer.getByRole('status')).toHaveText(`${index + 1}/5`);
        await dialog.getByRole('button', { name: label, exact: true }).click();
    }
    await expect(footer.getByRole('status')).toHaveText('5/5');
    for (const label of ['Safe: 5', 'At risk: 0', 'Compromised: 0', 'Not reached: 0'])
        await expect(dialog.getByText(label, { exact: true })).toBeVisible();
    await footer.getByRole('button', { name: 'Restart preview', exact: true }).click();
    await expect(footer.getByRole('status')).toHaveText('1/5');
    await dialog
        .getByRole('button', { name: 'Pause and inspect the request', exact: true })
        .click();
    await dialog
        .getByRole('button', {
            name: 'Reply to the suspicious message and ask if it is genuine',
            exact: true,
        })
        .click();
    await expect(footer.getByRole('status')).toHaveText('3/5');
    await expect(dialog.getByText('Unverified sender', { exact: true })).toBeVisible();
    await dialog
        .getByRole('button', {
            name: 'Compare the invoice and account details with approved records',
            exact: true,
        })
        .click();
    await dialog
        .getByRole('button', { name: 'Ignore the message without telling anyone', exact: true })
        .click();
    await expect(dialog.getByText('Risk remains', { exact: true })).toBeVisible();
    await dialog
        .getByRole('button', {
            name: 'Reject the payment and preserve the evidence',
            exact: true,
        })
        .click();
    await expect(dialog.getByText('Safely resolved', { exact: true })).toBeVisible();
    await expect(
        dialog.getByRole('heading', { name: 'Success but risky', exact: true }),
    ).toBeVisible();
    await expect(footer.getByRole('status')).toHaveText('5/5');
    for (const label of ['Safe: 3', 'At risk: 2', 'Compromised: 0'])
        await expect(dialog.getByText(label, { exact: true })).toBeVisible();
    await footer.getByRole('button', { name: 'Restart preview', exact: true }).click();
    await expect(footer.getByRole('status')).toHaveText('1/5');
    await dialog
        .getByRole('button', { name: 'Pay immediately to avoid a late fee', exact: true })
        .click();
    for (const label of ['Safe: 0', 'At risk: 0', 'Compromised: 1', 'Not reached: 4'])
        await expect(dialog.getByText(label, { exact: true })).toBeVisible();
});

test('continuing-choice classifications drive mixed preview results', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000404/edit/graph');
    await page.locator('.graph-editor-outline-select[title="pause"]').click();
    await page.locator('.graph-editor-outline-choice[title="pause"]').click();
    const path = [
        'Pause and inspect the request',
        'Call the supplier using a number already on file',
        'Compare the invoice and account details with approved records',
        'Report the request to the finance and security teams',
        'Reject the payment and preserve the evidence',
    ];
    for (const outcome of ['at_risk', 'compromised']) {
        await page.getByLabel('Outcome classification', { exact: true }).selectOption(outcome);
        await expect(page.getByLabel('Next node', { exact: true })).toHaveValue('verify_sender');
        await page.getByRole('button', { name: 'Preview scenario', exact: true }).click();
        const dialog = page.getByRole('dialog', {
            name: 'Payment request drill — five decisions',
            exact: true,
        });
        for (const label of path)
            await dialog.getByRole('button', { name: label, exact: true }).click();
        await expect(
            dialog.getByRole('heading', {
                name: outcome === 'at_risk' ? 'Success but risky' : 'Failed',
                exact: true,
            }),
        ).toBeVisible();
        await expect(dialog.getByText('Safe: 4', { exact: true })).toBeVisible();
        await expect(
            dialog.getByText(outcome === 'at_risk' ? 'At risk: 1' : 'Compromised: 1', {
                exact: true,
            }),
        ).toBeVisible();
        await dialog.getByRole('button', { name: 'Close preview', exact: true }).click();
    }
});
