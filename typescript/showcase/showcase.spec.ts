import { expect, test } from '@playwright/test';

test('course controls use real outline components and retain state across navigation', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Learning, assembled.' })).toBeVisible();
    await page.getByRole('button', { name: 'Add reinforcement lesson' }).click();
    await expect(page.getByText('3 steps · example course')).toBeVisible();
    await page.getByRole('button', { name: 'Toggle practice requirement' }).click();
    await expect(
        page.getByRole('listitem').filter({ hasText: 'An unexpected payment request' }),
    ).toContainText('Required');
    await page
        .getByRole('navigation', { name: 'Playground sections' })
        .getByRole('link', { name: 'Lessons' })
        .click();
    await expect(page.getByRole('group', { name: 'Slide canvas' })).toBeVisible();
    await page
        .getByRole('navigation', { name: 'Playground sections' })
        .getByRole('link', { name: 'Courses' })
        .click();
    await expect(page.getByText('3 steps · example course')).toBeVisible();
    await page.getByRole('button', { name: 'Reset examples' }).click();
    await expect(page.getByText('2 steps · example course')).toBeVisible();
    expect(errors).toEqual([]);
});

test('lesson authoring saves and opens the actual learner preview', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#lessons');
    await expect(page.getByRole('group', { name: 'Slide canvas' })).toBeVisible();
    await page
        .getByRole('group', { name: 'Slide canvas' })
        .getByRole('heading', { name: 'Pause before you act' })
        .dblclick();
    await page
        .getByRole('textbox', { name: 'Edit heading on canvas' })
        .fill('Pause, verify, report');
    await page.getByRole('button', { name: 'Done editing', exact: true }).click();
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page.getByRole('status', { name: 'Playground status' })).toContainText(
        'Lesson draft saved',
    );
    await page
        .getByRole('navigation', { name: 'Playground sections' })
        .getByRole('link', { name: 'Learner preview' })
        .click();
    await expect(
        page.getByRole('heading', { name: 'Pause, verify, report', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
});

test('the scenario canvas mounts its real editor and validation controls', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#scenarios');
    await expect(page.getByRole('button', { name: 'zoom in', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Validate', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Validate', exact: true }).click();
    await expect(
        page
            .getByText(
                'A message from a new number asks you to approve an urgent payment. What do you do?',
            )
            .first(),
    ).toBeVisible();
    expect(errors).toEqual([]);
});

test('mobile navigation remains usable with enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await expect(page.getByRole('button', { name: 'Add reinforcement lesson' })).toBeVisible();
    const overflow = await page.evaluate(() =>
        Array.from(document.querySelectorAll('body *'))
            .filter((element) => {
                const bounds = element.getBoundingClientRect();
                return bounds.right > window.innerWidth + 1 || bounds.left < -1;
            })
            .map((element) => ({ tag: element.tagName, text: element.textContent?.slice(0, 100) })),
    );
    expect(overflow).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390,
    );
});
