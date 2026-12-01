import { lazy, Suspense, useEffect, useState } from 'react';
import { CategoriesPage } from '@signalsafe/learning-react/authoring/CategoriesPage';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { createCategoryClient } from './categoryClient.js';
import { createCourse, createLesson, createScenario } from './fixtures.js';

const CourseDemo = lazy(() => import('./CourseDemo.js'));
const LessonDemo = lazy(() => import('./LessonDemo.js'));
const ScenarioDemo = lazy(() => import('./ScenarioDemo.js'));
const PreviewDemo = lazy(() => import('./PreviewDemo.js'));
export type Collection = 'courses' | 'lessons' | 'scenarios' | 'categories';
type Entry = { id: string; name: string } & (
    | { kind: 'courses'; steps: StaffCourseStep[] }
    | { kind: 'lessons'; text: string }
    | { kind: 'scenarios'; graph: TreeSpecWire }
);
function createEntry(kind: Exclude<Collection, 'categories'>, name: string): Entry {
    const common = { id: crypto.randomUUID(), name };
    if (kind === 'courses') return { ...common, kind, steps: createCourse() };
    if (kind === 'lessons') return { ...common, kind, text: JSON.stringify(createLesson()) };
    return { ...common, kind, graph: createScenario() };
}
function LessonItem({
    entry,
    change,
    notice,
}: Readonly<{
    entry: Extract<Entry, { kind: 'lessons' }>;
    change: (entry: Entry) => void;
    notice: (message: string) => void;
}>) {
    const [initial] = useState(entry.text);
    const history = useContentHistory(initial);
    const [saved, setSaved] = useState(initial);
    const [savedAt, setSavedAt] = useState<Date | null>(null);
    useEffect(() => {
        if (entry.text !== history.value) change({ ...entry, text: history.value });
    }, [entry, history.value, change]);
    return (
        <LessonDemo
            title={entry.name}
            history={{
                ...history,
                change: (text, label, group) => {
                    history.change(text, label, group);
                    change({ ...entry, text });
                },
            }}
            draftState={{
                failed: false,
                failureMessage: '',
                saving: false,
                dirty: history.value !== saved,
                savedAt,
            }}
            save={() => {
                setSaved(history.value);
                setSavedAt(new Date());
                notice('Lesson draft saved for this browser tab.');
            }}
            cancel={() => {
                history.reset(saved);
                change({ ...entry, text: saved });
                notice('Returned to the saved lesson draft.');
            }}
            review={() => {
                change({ ...entry, text: history.value });
                window.location.hash = `lessons/${entry.id}/preview`;
            }}
        />
    );
}
export function Collections({
    section,
    notice,
}: Readonly<{ section: Collection; notice: (message: string) => void }>) {
    const [entries, setEntries] = useState<Entry[]>(() => [
        createEntry('courses', 'Everyday security habits'),
        createEntry('courses', 'Safe communication'),
        createEntry('lessons', 'Pause before you act'),
        createEntry('lessons', 'Verify through another channel'),
        createEntry('scenarios', 'An unexpected payment request'),
        createEntry('scenarios', 'A new contact asks for help'),
    ]);
    const [categoryClient] = useState(createCategoryClient);
    const [route, setRoute] = useState(window.location.hash);
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');
    useEffect(() => {
        const changed = () => {
            setRoute(window.location.hash);
            setSearch('');
            setError('');
        };
        window.addEventListener('hashchange', changed);
        return () => window.removeEventListener('hashchange', changed);
    }, []);
    const parts = route.slice(1).split('/');
    const selected =
        parts[0] === section
            ? entries.find((entry) => entry.kind === section && entry.id === parts[1])
            : undefined;
    function change(next: Entry) {
        setEntries((current) => current.map((entry) => (entry.id === next.id ? next : entry)));
    }
    if (section === 'categories')
        return (
            <>
                <p>
                    Organize sample content with the package's category list and create/edit forms.
                </p>
                {error && <p role="alert">{error}</p>}
                <CategoriesPage
                    api={categoryClient}
                    onFailure={(failure) =>
                        setError(
                            failure instanceof Error
                                ? failure.message
                                : 'The category action could not be completed.',
                        )
                    }
                />
            </>
        );
    if (parts[1] && !selected)
        return (
            <>
                <p role="alert">This item does not exist in this browser session.</p>
                <a href={`#${section}`}>Back to {section}</a>
            </>
        );
    if (selected)
        return (
            <>
                <a className="btn btn-outline-secondary mb-3" href={`#${section}`}>
                    Back to {section}
                </a>
                <h3>{selected.name}</h3>
                <label className="form-label d-block mb-3">
                    Name
                    <input
                        className="form-control"
                        value={selected.name}
                        onChange={(event) => change({ ...selected, name: event.target.value })}
                    />
                </label>
                <Suspense fallback={<p role="status">Loading editor…</p>}>
                    {selected.kind === 'courses' && (
                        <CourseDemo
                            title={selected.name}
                            steps={selected.steps}
                            onChange={(steps) => change({ ...selected, steps })}
                        />
                    )}
                    {selected.kind === 'lessons' &&
                        (parts[2] === 'preview' ? (
                            <>
                                <a
                                    className="btn btn-outline-primary mb-3"
                                    href={`#lessons/${selected.id}`}
                                >
                                    Back to lesson editor
                                </a>
                                <PreviewDemo text={selected.text} />
                            </>
                        ) : (
                            <LessonItem
                                key={selected.id}
                                entry={selected}
                                change={change}
                                notice={notice}
                            />
                        ))}
                    {selected.kind === 'scenarios' && (
                        <ScenarioDemo
                            key={selected.id}
                            id={selected.id}
                            title={selected.name}
                            graph={selected.graph}
                            onChange={(graph) => change({ ...selected, graph })}
                            save={() => notice('Scenario draft retained for this browser tab.')}
                        />
                    )}
                </Suspense>
            </>
        );
    const singular =
        section === 'courses' ? 'course' : section === 'lessons' ? 'lesson' : 'scenario';
    const rows = entries.filter(
        (entry) =>
            entry.kind === section && entry.name.toLowerCase().includes(search.toLowerCase()),
    );
    return (
        <section aria-label={`${section} list`}>
            <div className="d-flex flex-wrap justify-content-between gap-3 mb-3">
                <label className="form-label">
                    Search {section}
                    <input
                        className="form-control"
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </label>
                <button
                    className="btn btn-primary align-self-end"
                    onClick={() => {
                        const entry = createEntry(section, `New ${singular}`);
                        setEntries((current) => [...current, entry]);
                        window.location.hash = `${section}/${entry.id}`;
                    }}
                >
                    Create {singular}
                </button>
            </div>
            <div className="table-responsive">
                <table className="table demo-collection-table">
                    <caption>
                        {rows.length} {section} · browser examples
                    </caption>
                    <thead>
                        <tr>
                            <th scope="col">Name</th>
                            <th scope="col">Status</th>
                            <th scope="col">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((entry) => (
                            <tr key={entry.id}>
                                <td>
                                    <a href={`#${section}/${entry.id}`}>{entry.name}</a>
                                </td>
                                <td>Draft</td>
                                <td>
                                    <a
                                        className="btn btn-sm btn-outline-primary"
                                        href={`#${section}/${entry.id}`}
                                        aria-label={`Edit ${entry.name}`}
                                    >
                                        Edit
                                    </a>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {rows.length === 0 && <p role="status">No {section} match your search.</p>}
        </section>
    );
}
