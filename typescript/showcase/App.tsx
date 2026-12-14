import { useEffect, useRef, useState } from 'react';
import { TableThemeProvider } from '@signalsafe/data-table/TableThemeProvider';
import { appearancePreferences } from '@signalsafe/data-table/theme';
import { LearningAppearanceContext } from '@signalsafe/learning-react/authoring/LearningAppearance';
import {
    StaffDetailBreadcrumbContext,
    type StaffDetailBreadcrumb,
} from '@signalsafe/learning-react/authoring/StaffDetailBreadcrumb';
import { useShowcaseTheme } from './useShowcaseTheme.js';
import { Collections, collections, type Collection } from './Collections.js';

const labels: Readonly<Record<Collection, string>> = {
    courses: 'Courses',
    lessons: 'Lessons',
    scenarios: 'Scenarios',
    categories: 'Categories',
    outcomes: 'Outcomes',
};
const icons: Readonly<Record<Collection, string>> = {
    courses: 'book',
    lessons: 'journal-text',
    scenarios: 'diagram-3',
    categories: 'tags',
    outcomes: 'flag',
};
const sections = collections.map((id) => ({ id, name: labels[id] }));
function currentSection(hash: string): Collection {
    const candidate = hash.slice(1).replace(/^\//, '').split('/')[0];
    return sections.find((section) => section.id === candidate)?.id ?? 'courses';
}

/** Workspace chrome is host-owned; lists, forms and editors stay in their packages. */
export function App() {
    const { site, colorScheme, ready, error } = useShowcaseTheme();
    const tableAppearance = appearancePreferences({
        preset: 'quartz',
        colorScheme,
        iconSet: 'bootstrap',
    });
    const [route, setRoute] = useState(() => window.location.hash);
    const section = currentSection(route);
    const [resetKey, setResetKey] = useState(0);
    const [notice, setNotice] = useState(
        'Sample data only. Changes stay in this tab until reset or reload.',
    );
    const [detail, setDetail] = useState<StaffDetailBreadcrumb>();
    const [collapsed, setCollapsed] = useState(true);
    const [menuOpen, setMenuOpen] = useState(false);
    const shell = useRef<HTMLDivElement>(null);
    const header = useRef<HTMLElement>(null);
    useEffect(() => {
        const changed = () => {
            setRoute(window.location.hash);
            setMenuOpen(false);
        };
        window.addEventListener('learning-route-change', changed);
        return () => window.removeEventListener('learning-route-change', changed);
    }, []);
    useEffect(() => {
        const element = header.current;
        if (!element) return;
        const measure = () =>
            shell.current?.style.setProperty(
                '--workspace-header-height',
                `${element.getBoundingClientRect().height}px`,
            );
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [ready]);
    const scenarioEditing = section === 'scenarios' && /\/edit\/(?:graph|properties)$/.test(route);
    const projectLinks = (
        <nav aria-label="Project links" className="d-flex flex-wrap gap-3">
            <a href="https://github.com/SignalSafeSoftware/learning-react">Repository</a>
            <a href="https://github.com/SignalSafeSoftware/learning-react/blob/main/docs/README.md">
                Documentation
            </a>
            <a href="https://www.npmjs.com/package/@signalsafe/learning-react">npm</a>
        </nav>
    );
    const selected = sections.find((item) => item.id === section);
    function reset() {
        if (!window.dispatchEvent(new Event('learning-reset', { cancelable: true }))) return;
        setResetKey((value) => value + 1);
        window.location.hash = '/' + section;
        setNotice('All sample data has been reset.');
    }
    if (!ready) return <p role="status">Loading workspace theme…</p>;
    return (
        <TableThemeProvider theme={tableAppearance} filterMode="popup">
            <LearningAppearanceContext.Provider
                value={{ colorScheme, editorTheme: site, editorStatus: projectLinks }}
            >
                <StaffDetailBreadcrumbContext.Provider value={setDetail}>
                    <div
                        ref={shell}
                        className="workspace-shell"
                        data-collapsed={collapsed}
                        data-menu-open={menuOpen}
                    >
                        <a
                            className="workspace-skip"
                            href="#playground-main"
                            onClick={(event) => {
                                event.preventDefault();
                                document.getElementById('playground-main')?.focus();
                            }}
                        >
                            Skip to content
                        </a>
                        <header
                            ref={header}
                            className="navbar navbar-dark bg-primary shadow-sm workspace-header"
                            data-bs-theme="dark"
                        >
                            <div className="container-fluid gap-2">
                                <a className="navbar-brand" href="#/courses">
                                    Learning React
                                </a>
                                <button
                                    className="btn btn-outline-light workspace-menu-toggle"
                                    aria-expanded={menuOpen}
                                    aria-controls="workspace-sidebar"
                                    onClick={() => setMenuOpen((value) => !value)}
                                >
                                    {menuOpen ? 'Close menu' : 'Open menu'}
                                </button>
                                <nav
                                    className="navbar-nav flex-row flex-wrap align-items-center gap-3 ms-auto"
                                    aria-label="Sample workspace tools"
                                >
                                    <span className="navbar-text">Sample workspace</span>
                                    <button type="button" className="nav-link" onClick={reset}>
                                        Reset examples
                                    </button>
                                </nav>
                            </div>
                        </header>
                        <aside
                            id="workspace-sidebar"
                            className="workspace-sidebar bg-body-tertiary border-end"
                            data-bs-theme="dark"
                            aria-label="Workspace pages"
                        >
                            <div className="workspace-sidebar-heading mb-4">
                                {!collapsed && (
                                    <span className="navbar-brand text-white">Content library</span>
                                )}
                                <button
                                    className="btn btn-link text-white-50"
                                    aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                                    onClick={() => setCollapsed((value) => !value)}
                                >
                                    <span aria-hidden="true">{collapsed ? '→' : '←'}</span>
                                </button>
                            </div>
                            <nav
                                aria-label="Content library pages"
                                className="nav nav-pills flex-column workspace-sidebar-nav"
                            >
                                {sections.map((item) => (
                                    <a
                                        key={item.id}
                                        href={'#/' + item.id}
                                        className={`nav-link${section === item.id ? ' active' : ''}`}
                                        aria-label={item.name}
                                        aria-current={section === item.id ? 'page' : undefined}
                                        title={collapsed ? item.name : undefined}
                                    >
                                        <i
                                            className={`bi bi-${icons[item.id]} workspace-sidebar-icon`}
                                            aria-hidden="true"
                                        />
                                        <span className={collapsed ? 'visually-hidden' : undefined}>
                                            {item.name}
                                        </span>
                                    </a>
                                ))}
                            </nav>
                        </aside>
                        <main
                            id="playground-main"
                            className="container-fluid workspace-content"
                            tabIndex={-1}
                        >
                            <nav aria-label="Breadcrumb">
                                <ol className="breadcrumb mb-3">
                                    <li className="breadcrumb-item">
                                        <a href="#/courses">Home</a>
                                    </li>
                                    <li className="breadcrumb-item">
                                        <a href="#/courses">Content library</a>
                                    </li>
                                    <li
                                        className={`breadcrumb-item${detail ? '' : ' active'}`}
                                        aria-current={detail ? undefined : 'page'}
                                    >
                                        {detail ? (
                                            <a
                                                href={'#/' + section}
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    detail.onBack();
                                                }}
                                            >
                                                {selected?.name}
                                            </a>
                                        ) : (
                                            selected?.name
                                        )}
                                    </li>
                                    {detail && (
                                        <li
                                            className={`breadcrumb-item${detail.view ? '' : ' active'}`}
                                            aria-current={detail.view ? undefined : 'page'}
                                        >
                                            {detail.label}
                                        </li>
                                    )}
                                    {detail?.view && (
                                        <li className="breadcrumb-item active" aria-current="page">
                                            {detail.view}
                                        </li>
                                    )}
                                </ol>
                            </nav>

                            <h1 className="visually-hidden">Content library</h1>
                            <div className="workspace-stage">
                                {error && <p role="alert">{error}</p>}
                                <Collections key={resetKey} notice={setNotice} />
                            </div>
                            {!scenarioEditing && (
                                <footer
                                    className="small text-muted mt-3"
                                    role="status"
                                    aria-label="Sample workspace status"
                                >
                                    {notice}
                                </footer>
                            )}
                        </main>
                        {!scenarioEditing && (
                            <footer className="workspace-content gallery-footer border-top">
                                {projectLinks}
                            </footer>
                        )}
                    </div>
                </StaffDetailBreadcrumbContext.Provider>
            </LearningAppearanceContext.Provider>
        </TableThemeProvider>
    );
}
