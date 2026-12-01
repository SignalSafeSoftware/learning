import { expect, test } from '@playwright/test';
import { FILTER_OPERATOR, type FilterOperator } from '@signalsafe/data-table/configuration';
import { createCategoryClient } from './categoryClient.js';

test('category list adapter supports every filter operator exposed by the shared table', async () => {
    const api = createCategoryClient();
    const cases: ReadonlyArray<{
        operator: FilterOperator;
        value?: string;
        to?: string;
        names: string[];
    }> = [
        { operator: 'contains', value: 'security', names: ['Security habits'] },
        { operator: 'equals', value: 'Reporting', names: ['Reporting'] },
        { operator: 'notEqual', value: 'Reporting', names: ['Security habits'] },
        { operator: 'lessThan', value: 's', names: ['Reporting'] },
        { operator: 'greaterThan', value: 's', names: ['Security habits'] },
        { operator: 'inRange', value: 'q', to: 't', names: ['Reporting', 'Security habits'] },
        { operator: 'blank', names: [] },
        { operator: 'empty', names: [] },
        { operator: 'notBlank', names: ['Reporting', 'Security habits'] },
        { operator: 'notEmpty', names: ['Reporting', 'Security habits'] },
    ];
    expect(cases.map((item) => item.operator).sort()).toEqual(
        Object.values(FILTER_OPERATOR).sort(),
    );
    for (const item of cases) {
        const result = await api.categories({
            page: 0,
            pageSize: 50,
            sort: [{ column: 'name', direction: 'asc' }],
            filters: [
                {
                    column: 'name',
                    operator: item.operator,
                    ...(item.value === undefined ? {} : { value: item.value }),
                    ...(item.to === undefined ? {} : { to: item.to }),
                },
            ],
        });
        expect(result.items.map((row) => row.name)).toEqual(item.names);
    }
});

test('course controls use real outline components and retain state across navigation', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Learning, assembled.' })).toBeVisible();
    await page.getByRole('link', { name: 'Everyday security habits', exact: true }).click();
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
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Slide canvas' })).toHaveCount(0);
    await page
        .getByRole('navigation', { name: 'Playground sections' })
        .getByRole('link', { name: 'Courses' })
        .click();
    await page.getByRole('link', { name: 'Everyday security habits', exact: true }).click();
    await expect(page.getByText('3 steps · example course')).toBeVisible();
    await page.getByRole('button', { name: 'Reset examples' }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await page.getByRole('link', { name: 'Everyday security habits', exact: true }).click();
    await expect(page.getByText('2 steps · example course')).toBeVisible();
    expect(errors).toEqual([]);
});

test('lesson authoring saves and opens the actual learner preview', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#lessons');
    await page.getByRole('link', { name: 'Pause before you act', exact: true }).click();
    const editorUrl = page.url();
    await page.getByRole('link', { name: 'Skip to playground', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    expect(page.url()).toBe(editorUrl);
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
    await page.getByRole('button', { name: 'Review', exact: true }).click();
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
    await page.getByRole('link', { name: 'An unexpected payment request', exact: true }).click();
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
    await page.getByRole('link', { name: 'Back to scenarios', exact: true }).click();
    await page.getByRole('link', { name: 'A new contact asks for help', exact: true }).click();
    await expect(
        page.getByRole('cell', { name: 'A new contact asks for help', exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
});

test('mobile navigation remains usable with enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await expect(page.getByRole('button', { name: 'Create course', exact: true })).toBeVisible();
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

test('all collection links open lists, and category creation returns to its list', async ({
    page,
}) => {
    for (const section of ['courses', 'lessons', 'scenarios', 'categories']) {
        await page.goto('/#' + section);
        await expect(page.getByRole(section === 'categories' ? 'grid' : 'table')).toBeVisible();
        await expect(page.getByRole('group', { name: 'Slide canvas' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Validate', exact: true })).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Create category', exact: true }).click();
    await page.getByLabel('Category key', { exact: true }).fill('awareness');
    await page.getByLabel('Category name', { exact: true }).fill('Security awareness');
    await page.getByRole('button', { name: 'Save category', exact: true }).click();
    await expect(page.getByRole('grid', { name: 'Categories' })).toContainText(
        'Security awareness',
    );
    await page.getByRole('button', { name: 'Edit Security awareness', exact: true }).click();
    await page.getByLabel('Category name', { exact: true }).fill('Updated awareness');
    await page.getByRole('button', { name: 'Save category', exact: true }).click();
    await expect(page.getByRole('grid', { name: 'Categories' })).toContainText('Updated awareness');
    await page
        .getByRole('navigation', { name: 'Playground sections' })
        .getByRole('link', { name: 'Courses' })
        .click();
    await page.getByRole('button', { name: 'Create course', exact: true }).click();
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('New sample course');
    await page.getByRole('link', { name: 'Back to courses', exact: true }).click();
    await expect(page.getByRole('table')).toContainText('New sample course');
});
