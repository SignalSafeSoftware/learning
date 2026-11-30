import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { Nav, Tab, ThemeProvider } from 'react-bootstrap';
import { ScenarioGraphTabs } from '@signalsafe/learning-react/scenarios/ScenarioGraphTabs';
import { CategoriesSelect } from '@signalsafe/learning-react/authoring/CategoriesSelect';
import { CourseScenarioSelect } from '@signalsafe/learning-react/courses/CourseScenarioSelect';
import {
    zCategoryPage,
    zStaffContentPage,
} from '@signalsafe/learning-core/contracts/authoring/zod';

const panels = { properties: <p>Properties</p>, canvas: <p>Canvas</p>, json: <p>JSON</p> };
document.body.innerHTML = renderToStaticMarkup(
    <ThemeProvider
        prefixes={{
            nav: 'provider-nav',
            'nav-link': 'provider-link',
            'tab-content': 'provider-content',
        }}
    >
        <section id="reference">
            <Tab.Container activeKey="properties">
                <Nav>
                    <Nav.Link eventKey="properties">Properties</Nav.Link>
                </Nav>
                <Tab.Content>
                    <Tab.Pane eventKey="properties">Reference</Tab.Pane>
                </Tab.Content>
            </Tab.Container>
        </section>
        <section id="scenario">
            <ScenarioGraphTabs {...panels} />
        </section>
    </ThemeProvider>,
);

// These public exports must register the real plugin in a tree-shaken client bundle.
const selection = document.createElement('section');
selection.id = 'select2-consumer';
document.body.append(selection);
const selectionRoot = createRoot(selection);
function categoryPage(query) {
    const link = `https://fixture.invalid/categories?page=${query.page}&pageSize=${query.pageSize}`;
    return zCategoryPage.parse({
        items: [{ id: '9', key: 'report', name: 'Reporting', description: '' }],
        page: query.page,
        pageSize: query.pageSize,
        total: 1,
        links: { first: link, self: link, last: link, next: null, previous: null },
    });
}
function contentPage(query) {
    return zStaffContentPage.parse({
        items: [],
        page: query.page,
        pageSize: query.pageSize,
        total: 0,
    });
}
// Preflight both strict producers even when a closed scenario selector needs no search.
categoryPage({ page: 0, pageSize: 100 });
contentPage({ page: 0, pageSize: 20 });
const api = {
    categories: async (query) => categoryPage(query),
    contentPage: async (_kind, query) => contentPage(query),
};
flushSync(() =>
    selectionRoot.render(
        <>
            <CategoriesSelect
                api={api}
                id="production-categories"
                value={['report']}
                onChange={() => {}}
            />
            <CourseScenarioSelect
                api={api}
                kind="baseline_test"
                label="Baseline scenario"
                value={null}
                disabled={false}
                onChange={() => {}}
                onFailure={(error) => {
                    throw error;
                }}
            />
        </>,
    ),
);
window.unmountSelect2Consumer = () => flushSync(() => selectionRoot.unmount());
