import { lazy, Suspense, useEffect, useState } from 'react';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import { LearningAppearanceContext } from '@signalsafe/learning-react/authoring/LearningAppearance';
import { createCourse, createLesson, createScenario } from './fixtures.js';

const CourseDemo = lazy(() => import('./CourseDemo.js'));
const LessonDemo = lazy(() => import('./LessonDemo.js'));
const ScenarioDemo = lazy(() => import('./ScenarioDemo.js'));
const PreviewDemo = lazy(() => import('./PreviewDemo.js'));
type Section = 'courses' | 'lessons' | 'scenarios' | 'preview';
const sections: ReadonlyArray<{ id: Section; name: string; description: string }> = [
    {
        id: 'courses',
        name: 'Courses',
        description: 'Assemble a clear path from learning to practice.',
    },
    {
        id: 'lessons',
        name: 'Lessons',
        description: 'Create slide-based lessons with the shared authoring workspace.',
    },
    {
        id: 'scenarios',
        name: 'Scenarios',
        description: 'Explore decisions, choices and consequences on a real graph.',
    },
    {
        id: 'preview',
        name: 'Learner preview',
        description: 'Play back the lesson you have been editing.',
    },
];
function currentSection(): Section | undefined {
    const candidate = window.location.hash.slice(1);
    return sections.find((section) => section.id === candidate)?.id;
}

export function App() {
    const [section, setSection] = useState<Section>(() => currentSection() ?? 'courses');
    const [steps, setSteps] = useState(createCourse);
    const [graph, setGraph] = useState(createScenario);
    const [initial] = useState(() => JSON.stringify(createLesson()));
    const history = useContentHistory(initial);
    const [saved, setSaved] = useState(initial);
    const [savedAt, setSavedAt] = useState<Date | null>(null);
    const [notice, setNotice] = useState(
        'Example data only. Edits stay in this browser tab and reset when the page reloads.',
    );
    useEffect(() => {
        const changed = () => {
            const next = currentSection();
            if (next) setSection(next);
        };
        window.addEventListener('hashchange', changed);
        return () => window.removeEventListener('hashchange', changed);
    }, []);
    const selected = sections.find((item) => item.id === section);
    function save() {
        setSaved(history.value);
        setSavedAt(new Date());
        setNotice('Lesson draft saved for this browser tab.');
    }
    function reset() {
        const lesson = JSON.stringify(createLesson());
        setSteps(createCourse());
        setGraph(createScenario());
        history.reset(lesson);
        setSaved(lesson);
        setSavedAt(null);
        setNotice('All sample data has been reset.');
    }
    return (
        <LearningAppearanceContext.Provider value={{ colorScheme: 'light' }}>
            <a className="demo-skip" href="#playground-main">
                Skip to playground
            </a>
            <header className="demo-header">
                <a className="demo-brand" href="#courses">
                    <span aria-hidden="true" className="demo-mark">
                        L
                    </span>
                    <span>
                        SignalSafe <strong>Learning React</strong>
                    </span>
                </a>
                <div className="demo-header-links">
                    <span className="demo-badge">INTERACTIVE PLAYGROUND</span>
                    <a href="https://github.com/SignalSafeSoftware/learning-react">Repository ↗</a>
                </div>
            </header>
            <div className="demo-intro">
                <div>
                    <p className="demo-eyebrow">REUSABLE LEARNING COMPONENTS</p>
                    <h1>Learning, assembled.</h1>
                    <p className="demo-lede">
                        Build a course. Shape a lesson. Explore a decision.
                        <br />
                        Try the real components, together in one place.
                    </p>
                </div>
                <p className="demo-intro-note">
                    A portable playground for <strong>@signalsafe/learning-react</strong>.<br />
                    No account or backend required.
                </p>
            </div>
            <div className="demo-navigation">
                <nav aria-label="Playground sections">
                    {sections.map((item, index) => (
                        <a
                            key={item.id}
                            href={`#${item.id}`}
                            aria-current={section === item.id ? 'page' : undefined}
                        >
                            <span aria-hidden="true">0{index + 1}</span>
                            {item.name}
                        </a>
                    ))}
                </nav>
                <button className="btn btn-sm btn-outline-secondary" onClick={reset}>
                    Reset examples
                </button>
            </div>
            <main id="playground-main" tabIndex={-1}>
                <div className="demo-section-heading">
                    <div>
                        <h2>{selected?.name}</h2>
                        <p>{selected?.description}</p>
                    </div>
                    <span
                        className="demo-session-note"
                        role="status"
                        aria-label="Playground status"
                    >
                        {notice}
                    </span>
                </div>
                <div className="demo-stage">
                    <Suspense
                        fallback={
                            <p role="status" className="p-4">
                                Loading the {selected?.name.toLowerCase()} components…
                            </p>
                        }
                    >
                        {section === 'courses' && <CourseDemo steps={steps} onChange={setSteps} />}
                        {section === 'lessons' && (
                            <LessonDemo
                                history={history}
                                draftState={{
                                    failed: false,
                                    failureMessage: '',
                                    saving: false,
                                    dirty: history.value !== saved,
                                    savedAt,
                                }}
                                save={save}
                                cancel={() => {
                                    history.reset(saved);
                                    setNotice('Returned to the saved lesson draft.');
                                }}
                                review={() => {
                                    window.location.hash = 'preview';
                                }}
                            />
                        )}
                        {section === 'scenarios' && (
                            <ScenarioDemo
                                graph={graph}
                                onChange={setGraph}
                                save={() => {
                                    setNotice('Scenario draft retained for this browser tab.');
                                }}
                            />
                        )}
                        {section === 'preview' && <PreviewDemo text={history.value} />}
                    </Suspense>
                </div>
            </main>
            <footer className="demo-footer">
                <p>Actual package components. Illustrative learning content.</p>
                <p>
                    Looking for the generic editors?{' '}
                    <a href="https://signalsafesoftware.github.io/content-editor-react/">
                        Content editor ↗
                    </a>
                    <a href="https://signalsafesoftware.github.io/slide-editor-react/">
                        Slide editor ↗
                    </a>
                </p>
            </footer>
        </LearningAppearanceContext.Provider>
    );
}
