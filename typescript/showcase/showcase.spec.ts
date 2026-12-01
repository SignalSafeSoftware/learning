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
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Validate', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    await page.getByRole('tab', { name: 'Properties', exact: true }).click();
    await expect(page.getByLabel('title', { exact: true })).toHaveValue('Unsaved scenario');
    page.once('dialog', (dialog) => dialog.dismiss());
    await page
        .getByRole('navigation', { name: 'Content library pages' })
        .getByRole('link', { name: 'Courses' })
        .click();
    await expect(page.getByLabel('title', { exact: true })).toHaveValue('Unsaved scenario');
    await page.goBack();
    await expect(page).toHaveURL(/\/edit\/graph$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/edit\/properties$/);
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
    ).toHaveCount(4);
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
        'Categories',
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
    await page.getByRole('tab', { name: 'Canvas', exact: true }).click();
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
