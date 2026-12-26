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

test('collections use the shared data-table grid and actual create forms', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const [section, singular, label] of [
        ['courses', 'course', 'Course name'],
        ['lessons', 'lesson', 'Lesson title'],
        ['scenarios', 'scenario', 'title'],
    ] as const) {
        await page.goto('/#/' + section);
        await expect(page.getByRole('grid')).toBeVisible();
        await page.getByRole('button', { name: 'Create ' + singular, exact: true }).click();
        await expect(page).toHaveURL(new RegExp('#/' + section + '/new/edit/properties$'));
        await expect(page.getByRole('grid')).toHaveCount(0);
        await expect(page.getByLabel(label, { exact: true })).toBeVisible();
        if (singular === 'lesson')
            await expect(
                page.getByRole('group', { name: 'Slide canvas', exact: true }),
            ).toHaveCount(0);
    }
    expect(errors).toEqual([]);
});

test('categories use the actual list and editor', async ({ page }) => {
    await page.goto('/#/categories');
    await expect(page.getByRole('grid', { name: 'Categories' })).toBeVisible();
    await page.getByRole('button', { name: 'Create category', exact: true }).click();
    await page.getByLabel('Category key', { exact: true }).fill('awareness');
    await page.getByLabel('Category name', { exact: true }).fill('Security awareness');
    await page.getByRole('button', { name: 'Save category', exact: true }).click();
    await expect(page.getByRole('grid')).toContainText('Security awareness');
    await page.getByRole('button', { name: 'Edit Security awareness', exact: true }).click();
    await page.getByLabel('Category name', { exact: true }).fill('Updated awareness');
    await page.getByRole('button', { name: 'Save category', exact: true }).click();
    await expect(page.getByRole('grid')).toContainText('Updated awareness');
});

test('unsaved authoring guards host navigation', async ({ page }) => {
    await page.goto('/#/courses');
    await page.getByRole('button', { name: 'Create course', exact: true }).click();
    await page.getByLabel('Course name', { exact: true }).fill('Unsaved course');
    page.once('dialog', (dialog) => dialog.dismiss());
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons' })
        .click();
    await expect(page.getByLabel('Course name', { exact: true })).toHaveValue('Unsaved course');
    await expect(page).toHaveURL(/#\/courses\/new\/edit\/properties$/);
    page.once('dialog', (dialog) => dialog.accept());
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons' })
        .click();
    await expect(page.getByRole('grid', { name: 'Lessons' })).toBeVisible();
});

test('published rows and retained drafts use package preview and course publication workflows', async ({
    page,
}) => {
    await page.goto('/#/courses');
    const view = page.getByRole('link', {
        name: 'View Safer everyday decisions, version 1',
        exact: true,
    });
    await expect(view).toHaveAttribute(
        'href',
        '#/courses/releases/00000000-0000-4000-8000-000000000201/preview',
    );
    await view.click();
    await expect(
        page.getByRole('heading', { name: 'Safer everyday decisions', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Back to courses', exact: true }).click();
    await page
        .getByRole('link', { name: 'Edit draft Safer everyday decisions — draft', exact: true })
        .click();
    await page.getByLabel('Course name', { exact: true }).fill('Reviewed shared course');
    await page.getByRole('button', { name: 'Save course draft', exact: true }).click();
    await expect(
        page.getByText('Draft saved privately for your staff account.', { exact: true }),
    ).toBeVisible();
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons' })
        .click();
    await expect(page.getByRole('grid', { name: 'Lessons' })).toBeVisible();
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Courses' })
        .click();
    await page
        .getByRole('link', { name: 'Edit draft Reviewed shared course', exact: true })
        .click();
    await expect(page.getByLabel('Course name', { exact: true })).toHaveValue(
        'Reviewed shared course',
    );
    await page.getByRole('button', { name: 'Review course', exact: true }).click();
    await page.getByRole('button', { name: 'Publish reviewed course', exact: true }).click();
    await expect(
        page.getByRole('heading', { name: 'Reviewed shared course', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('status', { name: 'Sample workspace status' })).not.toContainText(
        'Error',
    );
});

test('scenario graph tabs preserve dirty edits and browser Back can be cancelled repeatedly', async ({
    page,
}) => {
    await page.goto('/#/scenarios');
    await page
        .getByRole('link', { name: 'Edit draft An unexpected payment request', exact: true })
        .click();
    await page.getByLabel('title', { exact: true }).fill('Unsaved scenario');
    await page.getByRole('button', { name: 'Edit graph', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Validate', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    await expect(page.getByLabel('title', { exact: true })).toHaveCount(0);
    page.once('dialog', (dialog) => dialog.dismiss());
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Courses' })
        .click();
    await expect(page.getByLabel('title', { exact: true })).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/edit\/properties$/);
    await expect(page.getByLabel('title', { exact: true })).toHaveValue('Unsaved scenario');
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.goBack();
    await expect(page).toHaveURL(/\/edit\/properties$/);
    page.once('dialog', (dialog) => dialog.accept());
    await page.goBack();
    await expect(page.getByRole('grid', { name: 'Scenarios' })).toBeVisible();
});

test('content adapter honors actual table columns, filters, numeric versions and pages', async () => {
    const { createContentClient } = await import('./contentClient.js');
    const api = createContentClient();
    const query = {
        page: 0,
        pageSize: 1,
        sort: [{ column: 'created_on', direction: 'desc' as const }],
        filters: [],
    };
    const first = await api.contentPage('course', query);
    expect(first.total).toBe(2);
    expect(first.items).toHaveLength(1);
    const second = await api.contentPage('course', { ...query, page: 1 });
    expect(second.items[0]?.record_id).not.toBe(first.items[0]?.record_id);
    for (const column of ['title', 'state', 'version', 'category', 'created_on']) {
        await expect(
            api.contentPage('course', { ...query, sort: [{ column, direction: 'asc' }] }),
        ).resolves.toHaveProperty('total', 2);
    }
    const published = await api.contentPage('course', {
        ...query,
        filters: [{ column: 'state', operator: 'equals', value: 'Published' }],
    });
    expect(published.items[0]?.record_type).toBe('release');
    const versions = await api.contentPage('course', {
        ...query,
        filters: [{ column: 'version', operator: 'greaterThan', value: 0 }],
    });
    expect(versions.items[0]?.version).toBe(1);
});

test('lesson uses actual canvas editing, draft persistence, review and publication', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#/lessons');
    await expect(page.getByRole('link', { name: /^Edit slides for/ })).toHaveCount(0);
    await page
        .getByRole('link', { name: 'Edit draft Pause before you act — draft', exact: true })
        .click();
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    const canvas = page.getByRole('group', { name: 'Slide canvas', exact: true });
    await canvas.getByRole('heading', { name: 'Pause before you act', exact: true }).dblclick();
    await page
        .getByRole('textbox', { name: 'Edit heading on canvas', exact: true })
        .fill('Pause, verify, report');
    await page.getByRole('button', { name: 'Done editing', exact: true }).click();
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await page.getByRole('button', { name: 'Review', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Publish lesson', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Publish lesson', exact: true }).click();
    await expect(
        page.getByRole('heading', { name: 'Pause, verify, report', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
});

test('shared grid scrolls within its host at mobile width and enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/courses');
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await expect(page.getByRole('grid', { name: 'Courses' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create course', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390,
    );
    const href = await page
        .getByRole('link', { name: 'Skip to content', exact: true })
        .getAttribute('href');
    expect(href).toBe('#playground-main');
    const url = page.url();
    await page.getByRole('link', { name: 'Skip to content', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    expect(page.url()).toBe(url);
    await page.getByRole('button', { name: 'Open menu', exact: true }).click();
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons', exact: true })
        .click();
    await expect(page.getByRole('grid', { name: 'Lessons', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeVisible();
});

test('scenario publication retains the real recovery receipt and reset respects dirty edits', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/properties');
    await page.getByLabel('title', { exact: true }).fill('Reviewed scenario');
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: 'Reset examples', exact: true }).click();
    await expect(page.getByLabel('title', { exact: true })).toHaveValue('Reviewed scenario');
    await page.getByRole('button', { name: 'Review scenario publication', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm scenario publication', exact: true }).click();
    await expect(
        page.getByText('Scenario published. The exact receipt is retained in content drafts.', {
            exact: true,
        }),
    ).toBeVisible();
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Scenarios' })
        .click();
    await page
        .getByRole('link', { name: 'View receipt for Reviewed scenario', exact: true })
        .click();
    await expect(page.getByRole('button', { name: 'Execute retained command' })).toHaveCount(0);
    await expect(
        page.getByRole('heading', { name: 'Publication command recorded', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Reset examples', exact: true }).click();
    await expect(page.getByRole('grid', { name: 'Scenarios' })).toContainText(
        'An unexpected payment request',
    );
});

test('workspace chrome matches DeliveryPlus theme and compact content geometry', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1277, height: 900 });
    await page.goto('/#/courses');
    await expect(page.getByRole('grid', { name: 'Courses', exact: true })).toBeVisible();
    await expect(page.getByText('Learning, assembled.', { exact: true })).toHaveCount(0);
    const appearance = await page.evaluate(() => {
        const header = document.querySelector('header');
        const main = document.querySelector('main');
        const breadcrumb = document.querySelector('.breadcrumb');
        const navigation = document.querySelector('.workspace-sidebar-nav');
        if (!header || !main || !breadcrumb || !navigation)
            throw new Error('Workspace chrome is missing');
        return {
            bodyFont: getComputedStyle(document.body).fontFamily,
            bodyColor: getComputedStyle(document.body).color,
            bodyBackground: getComputedStyle(document.body).backgroundColor,
            headerBackground: getComputedStyle(header).backgroundColor,
            headerHeight: header.getBoundingClientRect().height,
            contentX: main.getBoundingClientRect().x,
            contentPadding: getComputedStyle(main).padding,
            breadcrumbY: breadcrumb.getBoundingClientRect().y,
            navigationY: navigation.getBoundingClientRect().y,
            breadcrumbBackground: getComputedStyle(breadcrumb).backgroundColor,
        };
    });
    expect(appearance).toMatchObject({
        bodyColor: 'rgb(62, 63, 58)',
        bodyBackground: 'rgb(255, 255, 255)',
        headerBackground: 'rgb(50, 93, 136)',
        headerHeight: 56,
        contentX: 70,
        contentPadding: '16px 24px',
        breadcrumbY: 72,
        breadcrumbBackground: 'rgb(248, 245, 240)',
    });
    expect(appearance.bodyFont).toContain('Roboto');
    await expect(page.locator('main nav[aria-label="Content library pages"]')).toHaveCount(0);
    await expect(page.locator('aside nav[aria-label="Content library pages"]')).toHaveCount(1);
    await expect(
        page.getByRole('navigation', { name: 'Content library pages' }).getByRole('link'),
    ).toHaveCount(6);
    await expect(page.getByRole('link', { name: 'Outcomes', exact: true })).toBeVisible();
    await page.screenshot({ path: '/tmp/learning-workspace-desktop.png', fullPage: true });
    await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeVisible();
    expect(
        await page.getByRole('main').evaluate((element) => element.getBoundingClientRect().x),
    ).toBe(280);
    await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
    await page
        .getByRole('link', { name: 'View Safer everyday decisions, version 1', exact: true })
        .click();
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
        'Safer everyday decisions',
    );
    await page
        .getByRole('navigation', { name: 'Breadcrumb' })
        .getByRole('link', { name: 'Courses', exact: true })
        .click();
    await expect(page.getByRole('grid', { name: 'Courses', exact: true })).toBeVisible();
});

test('simulator management is excluded from Pages navigation and deep links', async ({ page }) => {
    await page.goto('/#/courses');
    const navigation = page.getByRole('navigation', { name: 'Content library pages' });
    await expect(navigation.getByRole('link')).toHaveText([
        'Courses',
        'Lessons',
        'Scenarios',
        'Pages',
        'Categories',
        'Outcomes',
    ]);
    await expect(navigation.getByRole('link', { name: 'Simulators', exact: true })).toHaveCount(0);
    await page.goto('/#/simulators');
    await expect(page).toHaveURL(/#\/courses$/);
    await expect(page.getByRole('grid', { name: 'Courses', exact: true })).toBeVisible();
    await expect(page.getByRole('grid', { name: 'Simulators', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Create simulator', exact: true })).toHaveCount(
        0,
    );
});

test('rejecting an unsupported hash preserves dirty edits and multi-entry history rollback', async ({
    page,
}) => {
    await page.goto('/#/scenarios');
    await page
        .getByRole('link', { name: 'Edit draft An unexpected payment request', exact: true })
        .click();
    await page.getByLabel('title', { exact: true }).fill('Retained unsaved scenario');
    await page.getByRole('button', { name: 'Edit graph', exact: true }).click();
    const unsupported = page.waitForEvent('dialog');
    await page.evaluate(() => {
        window.location.hash = '/simulators';
    });
    await (await unsupported).dismiss();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    const departure = page.waitForEvent('dialog');
    await page.evaluate(() => window.history.go(-3));
    await (await departure).dismiss();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/edit\/properties$/);
    await expect(page.getByLabel('title', { exact: true })).toHaveValue(
        'Retained unsaved scenario',
    );
});

test('published scenarios expose editing and categories use the styled Select2 control', async ({
    page,
}) => {
    await page.goto('/#/scenarios');
    await page
        .getByRole('link', { name: 'Edit An unexpected payment request, version 1', exact: true })
        .click();
    await expect(page).toHaveURL(/scenarios\/releases\/[^/]+\/edit\/properties$/);
    await expect(page.getByLabel('title', { exact: true })).toHaveValue(
        'An unexpected payment request',
    );
    const select = page.locator('select.select2-hidden-accessible');
    await expect(select).toHaveCount(1);
    await expect(select).toHaveCSS('position', 'absolute');
    await expect(select).toHaveCSS('width', '1px');
    const categories = page.getByRole('combobox', { name: 'Categories', exact: true });
    await categories.click();
    await page.getByRole('option', { name: 'Reporting', exact: true }).click();
    await expect(
        page.locator('.select2-selection__choice', { hasText: 'Reporting' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByLabel('title', { exact: true }).fill('Updated payment request');
    await page.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(page.getByLabel('version', { exact: true })).toHaveValue('2');
    await page.getByRole('button', { name: 'Review scenario publication', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm scenario publication', exact: true }).click();
    await expect(
        page.getByText('Scenario published. The exact receipt is retained in content drafts.', {
            exact: true,
        }),
    ).toBeVisible();
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Scenarios', exact: true })
        .click();
    await expect(
        page.getByRole('link', { name: 'Edit Updated payment request, version 2', exact: true }),
    ).toBeVisible();
    await page
        .getByRole('link', { name: 'View An unexpected payment request, version 1', exact: true })
        .click();
    await expect(
        page.getByRole('heading', {
            name: 'An unexpected payment request · Version 1',
            exact: true,
        }),
    ).toBeVisible();
});

test('lesson workspace fills the available height and keeps its status clear of the host sidebar', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/lessons/releases/00000000-0000-4000-8000-000000000102/edit/slides');
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toBeVisible();
    for (const expanded of [false, true]) {
        if (expanded)
            await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
        await expect
            .poll(async () =>
                page.evaluate(() => {
                    const footer = document
                        .querySelector('.editor-page-statusbar')
                        ?.getBoundingClientRect();
                    const sidebar = document
                        .querySelector('.workspace-sidebar')
                        ?.getBoundingClientRect();
                    const center = document
                        .querySelector('.lesson-slide-center')
                        ?.getBoundingClientRect();
                    const playback = document
                        .querySelector('.center-playback-footer')
                        ?.getBoundingClientRect();
                    return Boolean(
                        footer &&
                        sidebar &&
                        center &&
                        playback &&
                        Math.abs(footer.left - sidebar.right) < 2 &&
                        Math.abs(footer.right - innerWidth) < 2 &&
                        Math.abs(footer.bottom - innerHeight) < 2 &&
                        footer.top - center.bottom >= 7 &&
                        footer.top - center.bottom <= 9 &&
                        playback.bottom <= footer.top + 2,
                    );
                }),
            )
            .toBe(true);
    }
    await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
    await expect(page.locator('.lesson-timeline-active output')).toHaveCount(0);
    await page.screenshot({ path: '/tmp/learning-editor-compact-timeline.png', fullPage: false });
});

test('lesson details and slides have separate pages with one retained draft and narration-only settings', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.install();
    await page.goto('/#/lessons');
    await expect(page.getByRole('link', { name: /^Edit slides for/ })).toHaveCount(0);
    await page
        .getByRole('link', { name: 'Edit Pause before you act, version 1', exact: true })
        .click();
    await expect(page).toHaveURL(/\/edit\/properties$/);
    await expect(page.getByLabel('Lesson key', { exact: true })).toHaveValue('pause-and-verify');
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toHaveCount(0);
    await page.screenshot({ path: '/tmp/learning-lesson-details-editor.png', fullPage: true });
    await page.getByLabel('Lesson title', { exact: true }).fill('Retained lesson details');
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    await expect(page).toHaveURL(/\/edit\/slides$/);
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Canvas settings', exact: true }).click();
    await expect(page.getByLabel('Canvas theme', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Canvas variant', { exact: true })).toBeVisible();
    await page.getByLabel('Canvas width', { exact: true }).selectOption('992');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    await expect(page.getByLabel('Narration enabled', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Lesson key', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Canvas theme', { exact: true })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
    await page.screenshot({ path: '/tmp/learning-slide-editor-toolbar.png', fullPage: false });
    await expect(
        page.getByRole('button', { name: 'Edit lesson details', exact: true }),
    ).toHaveCount(0);
    await page.goBack();
    await expect(page.getByLabel('Lesson title', { exact: true })).toHaveValue(
        'Retained lesson details',
    );
    await page.goForward();
    await expect(page).toHaveURL(/\/edit\/slides$/);
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toBeVisible();
    // Earlier edits may already be autosaved. Pause its two-second timer before
    // making the fresh edit whose departure confirmation this assertion covers.
    await page.clock.pauseAt(new Date(Date.now() + 2000));
    await page.getByLabel('Slide name', { exact: true }).fill('Unsaved slide after history');
    await expect(
        page.getByRole('button', { name: '01 Unsaved slide after history', exact: true }),
    ).toBeVisible();
    await Promise.all([
        page.waitForEvent('dialog').then(async (dialog) => {
            expect(dialog.type()).toBe('confirm');
            expect(dialog.message()).toBe('Leave without saving your lesson changes?');
            await dialog.dismiss();
        }),
        page
            .getByRole('navigation', { name: 'Content library pages' })
            .getByRole('link', { name: 'Courses', exact: true })
            .click(),
    ]);
    await expect(page).toHaveURL(/\/edit\/slides$/);
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page).toHaveURL(/\/drafts\/[^/]+\/edit\/slides$/);
    await page.clock.resume();
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons', exact: true })
        .click();
    await page
        .getByRole('link', { name: 'Edit draft Retained lesson details', exact: true })
        .click();
    await expect(page.getByLabel('Lesson title', { exact: true })).toHaveValue(
        'Retained lesson details',
    );
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Lessons', exact: true })
        .click();
    await page
        .getByRole('link', { name: 'Edit Pause before you act, version 1', exact: true })
        .click();
    await expect(page).toHaveURL(/\/releases\/[^/]+\/edit\/properties$/);
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    await expect(page).toHaveURL(/\/releases\/[^/]+\/edit\/slides$/);
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toBeVisible();
});

test('canvas preferences stay accessible at enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await page.goto('/#/lessons/releases/00000000-0000-4000-8000-000000000102/edit/slides');
    await page.addStyleTag({ content: 'html {font-size:200%;}' });
    await page.getByRole('button', { name: 'Canvas settings', exact: true }).click();
    await expect(page.getByLabel('Canvas width', { exact: true })).toBeVisible();
    await expect
        .poll(() =>
            page.locator('.editor-canvas-menu-fields').evaluate((menu) => {
                const rect = menu.getBoundingClientRect();
                return (
                    !menu.closest('.lesson-slide-center') &&
                    rect.top >= 0 &&
                    rect.bottom <= innerHeight &&
                    rect.left >= 0 &&
                    rect.right <= innerWidth
                );
            }),
        )
        .toBe(true);
    await page.getByLabel('Canvas width', { exact: true }).scrollIntoViewIfNeeded();
    await page.getByLabel('Canvas width', { exact: true }).selectOption('992');
    await expect(page.getByLabel('Canvas width', { exact: true })).toHaveValue('992');
});

test('lesson details retain the natural height of the read-only player below the properties', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await page.goto('/#/lessons/releases/00000000-0000-4000-8000-000000000102/preview');
    const player = page.locator('.slide-editor[data-read-only="true"] .content-editor-columns');
    await expect(player).toBeVisible();
    await expect
        .poll(() => player.evaluate((element) => element.getBoundingClientRect().height))
        .toBeGreaterThan(300);
    await page.getByRole('button', { name: 'Play', exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await expect
        .poll(() => player.evaluate((element) => element.getBoundingClientRect().height))
        .toBeGreaterThan(300);
    await page.screenshot({ path: '/tmp/lesson-details-player-fixed.png', fullPage: true });
});

test('Pages supplies site theme and variation choices without losing the lesson draft', async ({
    page,
}) => {
    await page.goto('/#/lessons/releases/00000000-0000-4000-8000-000000000102/edit/properties');
    await page.getByLabel('Lesson title', { exact: true }).fill('Theme-preserved lesson');
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    await page.getByRole('button', { name: 'Layout', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Theme', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Flatly', exact: true }).click();
    await expect(page.locator('link[data-workspace-theme="Flatly"]')).toHaveCount(1);
    await expect(page.locator('link[data-workspace-theme="Sandstone"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Layout', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Variant', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
    await expect(page.getByRole('toolbar', { name: 'Slide editor actions' })).toContainText(
        'Theme-preserved lesson',
    );
    await expect(page.getByRole('group', { name: 'Slide canvas', exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByLabel('Lesson title', { exact: true })).toHaveValue(
        'Theme-preserved lesson',
    );
});

test('slide rows use the grip instead of separate movement buttons', async ({ page }) => {
    await page.goto('/#/lessons/releases/00000000-0000-4000-8000-000000000102/edit/slides');
    await expect(page.getByRole('button', { name: 'Move up', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Move down', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Duplicate slide', exact: true })).toBeEnabled();
    const grip = page.getByRole('button', { name: 'Reorder slide 1', exact: true });
    await expect(grip).toHaveAttribute('draggable', 'true');
    await grip.press('Alt+ArrowDown');
    await expect(
        page.getByRole('button', { name: '02 Pause before you act', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Reorder slide 2', exact: true }).press('Alt+ArrowUp');
    await expect(
        page.getByRole('button', { name: '01 Pause before you act', exact: true }),
    ).toBeVisible();
});

test('scenario editor uses shared editor chrome and preserves graph workflows', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    const toolbar = page.getByRole('toolbar', { name: 'Scenario editor actions', exact: true });
    await expect(toolbar).toBeVisible();
    await expect(
        page.getByRole('tablist', { name: 'Scenario content views' }).getByRole('tab'),
    ).toHaveText(['Canvas', 'Settings', 'Source']);
    await expect(page.getByText('Exact device stimulus', { exact: true })).toHaveCount(0);
    await expect(
        page.getByRole('button', { name: 'Attach exact device snapshot', exact: true }),
    ).toHaveCount(0);
    for (const name of ['Validate', 'Save scenario draft', 'Review scenario publication', 'Cancel'])
        await expect(toolbar.getByRole('button', { name, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toHaveCount(0);
    await page.locator('.react-flow__node').first().waitFor({ state: 'visible' });
    await page.locator('.react-flow__node').first().click();
    await expect(page.getByLabel('Response type')).toBeVisible();
    await expect(page.getByLabel('Type', { exact: true })).toHaveValue('prompt');
    await expect(page.getByRole('option', { name: 'email', exact: true })).toHaveCount(0);
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request');
    await expect(
        page.getByText('Type is stored as a string in tree_spec.', { exact: false }),
    ).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Scenario selection' })).toContainText(
        '2 choices',
    );
    await expect(
        page.locator('.graph-editor-workspace-sidebar').getByText('2 choices', { exact: true }),
    ).toHaveCount(0);
    const footer = page.locator('.editor-page-statusbar');
    await expect
        .poll(() => footer.evaluate((element) => element.getBoundingClientRect().height))
        .toBeLessThanOrEqual(36);
    await expect
        .poll(() =>
            footer.evaluate((element) =>
                Math.abs(element.getBoundingClientRect().bottom - innerHeight),
            ),
        )
        .toBeLessThan(2);
    await expect(page.locator('.gallery-footer')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Project links' })).toHaveCount(1);
    await expect(page.locator('.graph-editor-outline-choice').first()).toHaveCSS(
        'text-overflow',
        'ellipsis',
    );
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Details', exact: true })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Global settings', exact: true })).toHaveCount(0);
    await page.getByLabel('Mini-map', { exact: true }).uncheck();
    await page.getByLabel('Scenario default edge type', { exact: true }).selectOption('straight');
    await expect(page.getByLabel('title', { exact: true })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    const source = page.getByRole('application', { name: 'Scenario JSON', exact: true });
    await expect(source.locator('.ace_editor')).toBeVisible();
    const before = await source.locator('.ace_content').innerText();
    await source.locator('.ace_text-input').press('x');
    await expect.poll(() => source.locator('.ace_content').innerText()).toBe(before);
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
    await expect(page.getByLabel('Response type')).toBeVisible();
    await expect(page.locator('.react-flow__minimap')).toHaveCount(0);
    await toolbar.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Private scenario draft saved.' }),
    ).toBeVisible();
});

test('scenario details own metadata and open the graph with the same draft', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/properties');
    await page.getByLabel('title', { exact: true }).fill('Scenario parent details');
    await expect(page.getByRole('region', { name: 'Scenario details', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Canvas', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit graph', exact: true }).click();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    await expect(page.getByLabel('title', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Mini-map', { exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByLabel('title', { exact: true })).toHaveValue('Scenario parent details');
});

test('multiple response answers use Select2 tags and protect referenced options', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.locator('.react-flow__node').first().click();
    await page.getByLabel('Response type', { exact: true }).selectOption('multiple');
    const field = page
        .locator('.graph-editor-field')
        .filter({ has: page.locator('select[id^="scenario-answer-options-"]') });
    const tags = field.locator('.select2-selection__choice');
    await expect(tags).toHaveCount(2);
    const original = await field
        .locator('select')
        .evaluate((select: HTMLSelectElement) =>
            Array.from(select.selectedOptions, (option) => option.value),
        );
    const input = field.locator('.select2-search__field');
    await input.click();
    await input.fill('Another answer');
    await expect(page.getByRole('option', { name: 'Another answer', exact: true })).toContainClass(
        'select2-results__option--highlighted',
    );
    await input.press('Enter');
    await expect(tags).toHaveCount(3);
    await tags
        .filter({ hasText: 'Another answer' })
        .locator('.select2-selection__choice__remove')
        .click();
    await expect(tags).toHaveCount(2);
    await tags.first().locator('.select2-selection__choice__remove').click();
    await expect(tags).toHaveCount(2);
    await expect
        .poll(() =>
            field
                .locator('select')
                .evaluate((select: HTMLSelectElement) =>
                    Array.from(select.selectedOptions, (option) => option.value).sort(),
                ),
        )
        .toEqual([...original].sort());
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    for (const id of original)
        await expect(page.getByRole('application', { name: 'Scenario JSON' })).toContainText(id);
});

test('route matching uses Matched Options Select2 with exclusive Otherwise', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.locator('.react-flow__node').first().click();
    await page.getByLabel('Response type', { exact: true }).selectOption('multiple');
    await page.locator('.graph-editor-outline-choice').last().click();
    const field = page
        .locator('.graph-editor-field:visible')
        .filter({ has: page.locator('select[id^="matched-options-"]') });
    await expect(
        field.getByRole('combobox', { name: 'Matched Options', exact: true }),
    ).toBeVisible();
    await expect(field.locator('.select2-selection__choice')).toContainText('Otherwise');
    await field.getByRole('combobox', { name: 'Matched Options', exact: true }).click();
    await page
        .getByRole('option', {
            name: 'Call the requester using a number I already trust',
            exact: true,
        })
        .click();
    await expect(field.locator('.select2-selection__choice')).toHaveCount(1);
    await expect(field.locator('.select2-selection__choice')).not.toContainText('Otherwise');
    await field.locator('.select2-search__field').press('Escape');
    await field.getByRole('combobox', { name: 'Matched Options', exact: true }).click();
    await page.getByRole('option', { name: 'Otherwise', exact: true }).click();
    await expect(field.locator('.select2-selection__choice')).toHaveCount(1);
    await expect(field.locator('.select2-selection__choice')).toContainText('Otherwise');
    await expect(page.getByText('Match answers for', { exact: false })).toHaveCount(0);
});

test('node keys rename graph links and survive saving and reopening the draft', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.locator('.react-flow__node').first().click();
    const key = page.getByLabel('Node key', { exact: true });
    await expect(key).toHaveValue('request');
    await key.fill('END');
    await key.press('Enter');
    await expect(page.getByRole('alert')).toContainText('reserved');
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request');
    await key.fill('payment-request');
    await key.press('Enter');
    await expect(page.getByLabel('Node key', { exact: true })).toHaveValue('payment-request');
    await expect(page.locator('.graph-editor-status-label')).toHaveText('payment-request');
    await expect(page.locator('.react-flow__node[data-id="payment-request"]')).toBeVisible();
    await expect(page.locator('.react-flow__node[data-id="request"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.locator('.react-flow__node[data-id="request"]')).toBeVisible();
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(page.locator('.react-flow__node[data-id="payment-request"]')).toBeVisible();

    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    const source = page.getByRole('application', { name: 'Scenario JSON', exact: true });
    await expect(source).toContainText('payment-request');
    await page.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Private scenario draft saved.' }),
    ).toBeVisible();
    await page.goto('/#/scenarios');
    await page
        .getByRole('link', { name: 'Edit draft An unexpected payment request', exact: true })
        .click();
    await page.getByRole('button', { name: 'Edit graph', exact: true }).click();
    await page.locator('.react-flow__node[data-id="payment-request"]').click();
    await expect(page.getByLabel('Node key', { exact: true })).toHaveValue('payment-request');
});

test('scenario outline nests choices and switches the inspector by selection', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    const outline = page.getByRole('complementary', { name: 'Scenario outline' });
    await outline.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await expect(page.getByLabel('Node key', { exact: true })).toHaveValue('request');
    await expect(page.getByText('Node properties', { exact: true })).toBeVisible();
    await expect(page.getByText('Choice properties', { exact: true })).toHaveCount(0);
    const choices = outline.getByRole('list', { name: 'Choices for request' });
    await expect(choices.locator('.graph-editor-outline-choice')).toHaveCount(2);
    await choices.locator('.graph-editor-outline-choice').first().click();
    await expect(page.getByText('Choice properties', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Node key', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Label', exact: true })).toHaveText(
        'Call the requester using a number I already trust',
    );
    await expect(page.getByLabel('Next node', { exact: true })).toHaveValue('END');
    await page
        .getByRole('textbox', { name: 'Label', exact: true })
        .fill('Verify using a trusted number');
    await expect(choices.locator('.graph-editor-outline-choice').first()).toHaveText('verify');
    await expect(page.getByRole('textbox', { name: 'Label', exact: true })).toHaveCount(1);
    await outline.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Display', exact: true })).toBeVisible();
    await outline.getByRole('button', { name: 'Add choice to request', exact: true }).click();
    await expect(choices.locator('.graph-editor-outline-choice')).toHaveCount(3);
    await choices.locator('.graph-editor-outline-choice').last().click();
    await page.getByRole('button', { name: 'Delete choice', exact: true }).click();
    await expect(choices.locator('.graph-editor-outline-choice')).toHaveCount(2);
    await expect(page.getByLabel('Node key', { exact: true })).toBeVisible();
    await outline.getByRole('button', { name: 'Collapse node request', exact: true }).click();
    await expect(choices).toBeHidden();
    await outline.getByRole('textbox').fill('trusted number');
    await expect(choices).toBeVisible();
    await outline.getByRole('textbox').fill('');
    await outline.getByRole('button', { name: 'Expand node request', exact: true }).click();
    await choices.locator('.graph-editor-outline-choice').last().click();
    await page.screenshot({ path: '/tmp/scenario-tree-outline.png' });
});

test('graph outline uses slide-style action icons with working duplication', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    const outline = page.getByRole('complementary', { name: 'Scenario outline' });
    await outline.getByRole('button', { name: 'Prompt request', exact: true }).click();
    for (const name of ['Duplicate node request', 'Add choice to request', 'Delete node request']) {
        const button = outline.getByRole('button', { name, exact: true });
        await expect(button).toBeVisible();
        await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(button.locator('.graph-editor-outline-icon')).toHaveCSS(
            'font-family',
            'bootstrap-icons, sans-serif',
        );
    }
    await expect(outline.locator('.graph-editor-outline-icon--choice')).toHaveCount(2);
    await outline.getByRole('button', { name: 'Duplicate node request', exact: true }).click();
    await expect(outline.locator('.graph-editor-outline-node')).toHaveCount(2);
    await outline.getByRole('button', { name: /^Delete node / }).click();
    await expect(outline.locator('.graph-editor-outline-node')).toHaveCount(1);
    await outline.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.screenshot({ path: '/tmp/scenario-outline-slide-icons.png' });
});

test('outline choice grips reorder only choices and preserve graph routing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    const outline = page.getByRole('complementary', { name: 'Scenario outline' });
    await outline.getByRole('button', { name: 'Prompt request', exact: true }).click();
    const labels = outline.locator('.graph-editor-outline-choice');
    const [first, second] = await labels.allTextContents();
    if (first === undefined || second === undefined) throw new Error('Missing sample choices');
    const original = [first, second];
    await expect(outline.locator('.graph-editor-outline-row [draggable="true"]')).toHaveCount(0);
    const grips = outline.locator('.graph-editor-outline-choice-grip');
    await expect(grips).toHaveCount(2);
    await grips.first().dragTo(outline.locator('.graph-editor-outline-choice-row').last());
    await expect(labels).toHaveText([second, first]);
    await expect(page.getByRole('textbox', { name: 'Label', exact: true })).toHaveText(
        'Call the requester using a number I already trust',
    );
    await expect(page.getByLabel('Next node', { exact: true })).toHaveValue('END');
    await expect(
        page.getByRole('combobox', { name: 'Outcome classification', exact: true }),
    ).toHaveValue('safe');
    await expect(
        page
            .locator('.react-flow__node[data-id="request"] .graph-editor-choice-row-selectable')
            .first(),
    ).toContainText(second.trim());
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(labels).toHaveText(original);
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(labels).toHaveText([second, first]);
    await grips.last().focus();
    await grips.last().press('ArrowUp');
    await expect(labels).toHaveText(original);
    await page.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Private scenario draft saved.' }),
    ).toBeVisible();
    await page.screenshot({ path: '/tmp/scenario-outline-choice-grips.png' });
});

test('graph view actions live in the Layout menu instead of the toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    const toolbar = page.getByRole('toolbar', { name: 'Scenario editor actions', exact: true });
    await expect(toolbar.getByRole('button', { name: 'Reset view', exact: true })).toHaveCount(0);
    await expect(toolbar.getByRole('button', { name: 'Auto layout', exact: true })).toHaveCount(0);
    const layout = toolbar.getByRole('button', { name: 'Layout', exact: true });
    await layout.click();
    const menu = page.getByRole('menu', { name: 'Layout', exact: true });
    await expect(menu.getByRole('menuitem', { name: 'Reset view', exact: true })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Auto layout', exact: true })).toBeVisible();
    await expect(menu.locator('hr').last()).toBeVisible();
    await page.screenshot({ path: '/tmp/scenario-layout-menu-actions.png' });
    await menu.getByRole('menuitem', { name: 'Reset view', exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator('.react-flow__node[data-id="request"]')).toBeVisible();
    await layout.click();
    await menu.getByRole('menuitem', { name: 'Auto layout', exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator('.react-flow__node[data-id="request"]')).toBeVisible();
});

test('Add prompt lives below a divider in Templates and creates a prompt node', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    const toolbar = page.getByRole('toolbar', { name: 'Scenario editor actions', exact: true });
    await expect(toolbar.getByRole('button', { name: '+ Add', exact: true })).toHaveCount(0);
    await toolbar.getByRole('button', { name: 'Templates', exact: true }).click();
    const menu = page.getByRole('menu', { name: 'Templates', exact: true });
    const add = menu.getByRole('menuitem', { name: 'Add prompt', exact: true });
    await expect(add).toBeVisible();
    await expect(menu.locator('hr').last()).toBeVisible();
    await add.click();
    await expect(menu).toBeHidden();
    await expect(page.locator('.graph-editor-outline-node')).toHaveCount(2);
    await expect(page.getByLabel('Type', { exact: true })).toHaveValue('prompt');
});

test('display nodes use rich Markdown and an automatic Next link without choices', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page
        .getByRole('toolbar', { name: 'Scenario editor actions', exact: true })
        .getByRole('button', { name: 'Templates', exact: true })
        .click();
    await page.getByRole('menuitem', { name: 'Add node', exact: true }).click();
    await expect(page.getByLabel('Type', { exact: true })).toHaveValue('node');
    await page.getByLabel('Next node', { exact: true }).selectOption('request');
    await expect(page.getByLabel('Input type', { exact: true })).toHaveCount(0);
    const display = page.getByRole('textbox', { name: 'Display', exact: true });
    await display.fill('Welcome to the lesson');
    await expect(
        page.locator('.react-flow__node').filter({ hasText: 'Welcome to the lesson' }),
    ).toBeVisible();
    await expect(page.locator('.graph-editor-edge-label').filter({ hasText: 'Next' })).toHaveCount(
        1,
    );
    await page.screenshot({ path: '/tmp/scenario-display-node.png', fullPage: true });
});

test('choice labels retain rich text when saved', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    const label = page.getByRole('textbox', { name: 'Label', exact: true });
    await expect(label).toHaveAttribute('contenteditable', 'true');
    await label.fill('Verify through a trusted channel');
    await label.press('ControlOrMeta+A');
    await label.press('ControlOrMeta+B');
    await page.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Private scenario draft saved.' }),
    ).toBeVisible();
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    await expect(
        page.getByRole('application', { name: 'Scenario JSON', exact: true }),
    ).toContainText('**Verify through a trusted channel**');
    await page.goto('/#/scenarios/releases/00000000-0000-4000-8000-000000000302/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    await expect(page.getByRole('textbox', { name: 'Label', exact: true })).toBeVisible();
    await page.screenshot({ path: '/tmp/scenario-choice-label-mdx.png' });
});

test('graph panels scroll their bodies with fixed headers and balanced columns', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    const inspector = page.getByRole('complementary', { name: 'Scenario inspector' });
    await expect(inspector).toHaveCSS('overflow-y', 'hidden');
    const body = inspector.locator(
        '.graph-editor-inspector--selection .graph-editor-panel-content',
    );
    await expect(body).toHaveCSS('scrollbar-gutter', 'stable');
    const header = inspector.locator('.graph-editor-card__header').first();
    const before = await header.boundingBox();
    const metrics = await body.evaluate((element) => ({
        width: getComputedStyle(element, '::-webkit-scrollbar').width,
        overflow: element.scrollHeight > element.clientHeight,
    }));
    expect(metrics).toEqual({ width: '14px', overflow: true });
    await body.evaluate((element) => {
        element.scrollTop = 120;
    });
    await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await header.boundingBox()).toEqual(before);
    const right = await inspector.boundingBox();
    if (!right) throw new Error('Missing properties column');
    const outline = await page
        .getByRole('complementary', { name: 'Scenario outline' })
        .boundingBox();
    const center = await page
        .getByRole('region', { name: 'Scenario canvas and settings' })
        .boundingBox();
    if (!outline || !center) throw new Error('Missing editor columns');
    expect(center.x - (outline.x + outline.width)).toBeCloseTo(16, 0);
    expect(right.width).toBeCloseTo(outline.width, 0);
    expect(center.width).toBeCloseTo(outline.width * 2, 0);
    await page.getByRole('tab', { name: 'Canvas', exact: true }).focus();
    expect(
        await body.evaluate((element) => getComputedStyle(element, '::-webkit-scrollbar').width),
    ).toBe('14px');
    await page.screenshot({ path: '/tmp/graph-panel-body-scrollbars.png' });
});

test('minimal scenario text controls and choice paths follow selection', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    const inspector = page.getByRole('complementary', { name: 'Scenario inspector' });
    await expect(inspector.getByRole('textbox', { name: 'Display', exact: true })).toBeVisible();
    await expect(
        inspector.locator('.content-text-toolbar').getByRole('button', { name: /list/i }),
    ).toHaveCount(0);
    await expect(inspector.locator('.content-text-toolbar').getByRole('combobox')).toHaveCount(0);
    const choices = page.locator('.graph-editor-outline-choice');
    await choices.first().click();
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request:verify');
    await expect(inspector.getByRole('textbox', { name: 'Label', exact: true })).toBeVisible();
    await expect(
        inspector.locator('.content-text-toolbar').getByRole('button', { name: /list/i }),
    ).toHaveCount(0);
    await expect(inspector).toContainText('request:verify');
    await choices.last().click();
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request:respond');
    await expect(inspector).toContainText('request:respond');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request');
    await page.screenshot({ path: '/tmp/scenario-minimal-text-path.png' });
});

test('choice properties stay neutral while the tree shows selection', async ({ page }) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').last().click();
    const inspector = page.getByRole('complementary', { name: 'Scenario inspector' });
    await expect(inspector.getByRole('textbox', { name: 'Label', exact: true })).toBeVisible();
    await expect(inspector.locator('.graph-editor-list__item--selected')).toHaveCount(0);
    await expect(
        page.locator('.graph-editor-outline-choice-row.graph-editor-list__item--selected'),
    ).toHaveCount(1);
    await inspector.getByRole('textbox', { name: 'Label', exact: true }).focus();
    await expect(inspector.locator('.graph-editor-list__item--selected')).toHaveCount(0);
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request:respond');
    await page.screenshot({ path: '/tmp/scenario-neutral-choice-properties.png' });
});

test('graph and slide editor chrome share spacing and borders', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    const graph = await page
        .locator('.graph-editor-workspace-inspector .graph-editor-card')
        .first()
        .evaluate((element) => {
            const header = element.querySelector('.graph-editor-card__header');
            const body = element.querySelector('.graph-editor-list__item--choice-inspector');
            if (!header || !body) throw new Error('Missing graph panel');
            const h = getComputedStyle(header),
                b = getComputedStyle(body),
                card = getComputedStyle(element);
            return {
                headerBlock: h.paddingTop,
                headerInline: h.paddingLeft,
                body: b.paddingLeft,
                border: card.borderTopWidth,
                color: card.borderTopColor,
                radius: card.borderTopLeftRadius,
            };
        });
    expect(graph.headerBlock).toBe('8px');
    expect(graph.headerInline).toBe('12px');
    expect(graph.body).toBe('12px');
    for (const field of await page
        .locator('.graph-editor-workspace-inspector .content-text-field')
        .all()) {
        await expect(field).toHaveCSS('margin-bottom', '0px');
    }
    await expect(page.locator('.graph-editor-field-stack').last()).toHaveCSS('gap', '12px');
    await page.screenshot({ path: '/tmp/graph-shared-spacing.png' });
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
    });
    await expect(page.locator('.graph-editor-field-stack').last()).toHaveCSS('gap', '24px');
    const clipped = await page.locator('.graph-editor-workspace-inspector').evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return Array.from(element.querySelectorAll('input, select, .content-text-editor')).some(
            (control) => control.getBoundingClientRect().right > bounds.right + 1,
        );
    });
    expect(clipped).toBe(false);
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '';
    });
    await page.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Private scenario draft saved.' }),
    ).toBeVisible();
    await page.goto('/#/lessons');
    await page
        .getByRole('link', { name: 'Edit Pause before you act, version 1', exact: true })
        .click();
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    const panel = page.locator('.editor-panel:visible').first();
    const slide = await panel.evaluate((element) => {
        const header = element.querySelector('summary');
        if (!header) throw new Error('Missing slide header');
        const h = getComputedStyle(header),
            card = getComputedStyle(element);
        return {
            headerBlock: h.paddingTop,
            headerInline: h.paddingLeft,
            border: card.borderTopWidth,
            color: card.borderTopColor,
            radius: card.borderTopLeftRadius,
        };
    });
    expect(slide).toEqual({
        headerBlock: graph.headerBlock,
        headerInline: graph.headerInline,
        border: graph.border,
        color: graph.color,
        radius: graph.radius,
    });
    await page.screenshot({ path: '/tmp/slide-shared-spacing.png' });
    await page.setViewportSize({ width: 430, height: 900 });
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
});

test('outline content keeps its scrollbar track when content fits', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    const panel = page
        .getByRole('complementary', { name: 'Scenario outline' })
        .locator('.graph-editor-card')
        .first();
    const sizes = await panel.evaluate((element) => {
        const body = element.querySelector('.graph-editor-panel-content');
        const search = element.querySelector('input');
        if (!body || !search) throw new Error('Missing outline content');
        return {
            overflowing: body.scrollHeight > body.clientHeight,
            gutter: body.getBoundingClientRect().width - body.clientWidth,
            rightGap: body.getBoundingClientRect().right - search.getBoundingClientRect().right,
        };
    });
    expect(sizes.overflowing).toBe(false);
    expect(Math.abs(sizes.gutter - 14)).toBeLessThanOrEqual(1);
    expect(Math.abs(sizes.rightGap - 14)).toBeLessThanOrEqual(1);
    await expect(panel.locator('.graph-editor-panel-content')).toHaveCSS('overflow-y', 'scroll');
    await page.screenshot({ path: '/tmp/graph-outline-without-empty-gutter.png' });
});

test('choice key renames update the tree, status and links and persist through saving', async ({
    page,
}) => {
    await page.goto('/#/scenarios/drafts/00000000-0000-4000-8000-000000000402/edit/graph');
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    const key = page.getByRole('textbox', { name: 'Choice key', exact: true });
    await expect(key).toHaveValue('verify');
    await key.fill('respond');
    await key.press('Enter');
    await expect(page.getByRole('alert')).toContainText('already uses');
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request:verify');
    await key.fill('confirm');
    await key.press('Enter');
    await expect(page.locator('.graph-editor-outline-choice').first()).toHaveText('confirm');
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request:confirm');
    await expect(page.getByRole('complementary', { name: 'Scenario inspector' })).toContainText(
        'request:confirm',
    );
    await expect(page.locator('.react-flow__handle[data-handleid="choice:confirm"]')).toHaveCount(
        1,
    );
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.locator('.graph-editor-outline-choice').first()).toHaveText('verify');
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(page.locator('.graph-editor-outline-choice').first()).toHaveText('confirm');
    await page.getByRole('tab', { name: 'Source', exact: true }).click();
    await expect(
        page.getByRole('application', { name: 'Scenario JSON', exact: true }),
    ).toContainText('confirm');
    await page.getByRole('button', { name: 'Save scenario draft', exact: true }).click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Private scenario draft saved.' }),
    ).toBeVisible();
    await page.goto('/#/scenarios');
    await page
        .getByRole('link', { name: 'Edit draft An unexpected payment request', exact: true })
        .click();
    await page.getByRole('button', { name: 'Edit graph', exact: true }).click();
    await page.getByRole('button', { name: 'Prompt request', exact: true }).click();
    await page.locator('.graph-editor-outline-choice').first().click();
    await expect(page.getByRole('textbox', { name: 'Choice key', exact: true })).toHaveValue(
        'confirm',
    );
    await expect(page.getByLabel('Next node', { exact: true })).toHaveValue('END');
    await expect(page.locator('.graph-editor-status-label')).toHaveText('request:confirm');
    await page.screenshot({ path: '/tmp/editable-choice-key.png' });
});

test('slide editor uses 25 50 25 columns', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/lessons');
    await page
        .getByRole('link', { name: 'Edit Pause before you act, version 1', exact: true })
        .click();
    await page.getByRole('button', { name: 'Edit lesson slides', exact: true }).click();
    const widths = await page
        .locator('.content-editor-columns')
        .first()
        .evaluate((element) =>
            getComputedStyle(element).gridTemplateColumns.split(' ').map(Number.parseFloat),
        );
    expect(widths).toHaveLength(3);
    expect(widths[0]).toBeCloseTo(widths[2] ?? 0, 0);
    expect(widths[1]).toBeCloseTo((widths[0] ?? 0) * 2, 0);
    await page.screenshot({ path: '/tmp/slide-columns-25-50-25.png' });
});

test('slide panel bodies keep visible scrollbars beneath fixed headers', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 720 });
    await page.goto('/#/lessons/releases/00000000-0000-4000-8000-000000000102/edit/slides');
    await page.getByRole('button', { name: '01 Pause before you act', exact: true }).click();
    for (const selector of ['[aria-label="Slides tree"]', '.content-editor-inspector']) {
        const sidebar = page.locator(selector).first();
        await expect(sidebar).toHaveCSS('overflow-y', 'hidden');
        const panel = sidebar.locator('.editor-panel').first();
        const body = panel.locator('.editor-panel-content').first();
        const header = panel.locator('summary').first();
        await expect(body).toHaveCSS('overflow-y', 'scroll');
        await expect(body).toHaveCSS('scrollbar-gutter', 'stable');
        expect(
            await body.evaluate(
                (element) => getComputedStyle(element, '::-webkit-scrollbar').width,
            ),
        ).toBe('14px');
        await body.evaluate((element) => {
            const fixture = document.createElement('div');
            fixture.style.height = '1200px';
            fixture.textContent = 'Overflow fixture';
            element.append(fixture);
        });
        const before = await header.boundingBox();
        await body.evaluate((element) => {
            element.scrollTop = 200;
        });
        await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
        expect(await header.boundingBox()).toEqual(before);
    }
    await page.screenshot({ path: '/tmp/slide-fixed-panel-headers.png' });
});
