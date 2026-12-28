import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { Nav, Tab, ThemeProvider } from 'react-bootstrap';
import { ScenarioGraphTabs } from '@signalsafe/learning-react/scenarios/ScenarioGraphTabs';
import { CategoriesSelect } from '@signalsafe/learning-react/authoring/CategoriesSelect';
import { CourseScenarioSelect } from '@signalsafe/learning-react/courses/CourseScenarioSelect';
import { zCategoryRecord } from '@signalsafe/learning-core/contracts/authoring/zod';

// Include the native slide editor and its icon imports in the installed client bundle.
export { LessonSlides } from '@signalsafe/learning-react/lessons/editor/LessonSlides';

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
function categoryPage() {
    return {
        items: [
            zCategoryRecord.parse({ id: '9', key: 'report', name: 'Reporting', description: '' }),
        ],
        total: 1,
    };
}
function contentPage() {
    return { items: [], total: 0 };
}
// Validate fixture records before supplying normalized counted rows to portable views.
categoryPage();
contentPage();
const api = {
    categories: async () => categoryPage(),
    contentPage: async () => contentPage(),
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
