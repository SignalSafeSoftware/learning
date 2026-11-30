import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { contentCategories } from '@signalsafe/learning-core/content/categories';
import { CourseScenarioSelect } from './CourseScenarioSelect.js';
import { StaffCourseAssessments } from './StaffCourseAssessments.js';
import { CategoriesSelect } from '../authoring/CategoriesSelect.js';
import { CourseStepType } from './CourseStepType.js';
import {
    StaffContentNavigationContext,
    useContentTitle,
    useSavedContentRoute,
} from '../authoring/StaffContentNavigation.js';
import { StaffUnsavedChanges } from '../authoring/StaffUnsavedChanges.js';
import { DetailActionGroup } from '@signalsafe/platform-react/DetailActionGroup';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';
import { DialogFooter } from '@signalsafe/platform-react/DialogFooter';
import { FormSteps } from '@signalsafe/platform-react/FormSteps';
import { useContext, useEffect, useId, useRef, useState } from 'react';
import type {
    StaffCoursePreview,
    StaffCoursePublish,
    StaffCourseReceipt,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from '../authoring/client.js';
import type {
    StaffDraftRecord,
    StaffCourseDraft,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { isAbortedRequest } from '../authoring/requestErrors.js';
import {
    newCourseDraft,
    separateCourseActivities,
    prepareCoursePublication,
    moveCourseStep,
    appendCourseStep,
} from '@signalsafe/learning-core/content/courseDraft';
import { StaffCourseStepEditor } from './StaffCourseStepEditor.js';
import { StaffCourseSteps } from './StaffCourseSteps.js';

export function StaffCourseAuthor({
    api,
    original,
    recovery,
    onCancel,
    onPublished,
    onFailure,
}: Readonly<{
    api: ContentClient;
    original?: StaffCoursePreview;
    recovery?: StaffDraftRecord;
    onCancel: () => void;
    onPublished: (receipt: StaffCourseReceipt) => void;
    onFailure: (error: unknown) => void;
}>) {
    const categoryId = useId();
    const navigation = useContext(StaffContentNavigationContext);
    const [retained] = useState(() => new StaffDraftRecovery(api, recovery));
    const [draft, setDraft] = useState(() => {
        const document = recovery?.document;
        return document?.kind === 'course'
            ? {
                  courseId: document.course_id,
                  version: document.version,
                  name: document.name,
                  description: document.description ?? '',
                  categories: contentCategories(document),
                  ...separateCourseActivities(document),
              }
            : newCourseDraft(original);
    });
    function document(): StaffCourseDraft {
        return {
            kind: 'course',
            source_release_id: recovery?.document.source_release_id ?? original?.release_id ?? null,
            course_id: draft.courseId,
            version: draft.version,
            name: draft.name,
            description: draft.description,
            categories: draft.categories,
            baseline_scenario: draft.baselineScenario,
            final_scenario: draft.finalScenario,
            steps: draft.steps,
        };
    }
    const [savedDocument, setSavedDocument] = useState(() => JSON.stringify(document()));
    const [savedId, setSavedId] = useState<string>();
    const dirty = JSON.stringify(document()) !== savedDocument;
    useContentTitle(draft.name);
    useSavedContentRoute(savedId, !dirty);
    async function saveDraft() {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        try {
            const saved = await retained.save(document());
            if (!active.current) return;
            setSavedDocument(JSON.stringify(document()));
            setSavedId(saved.draft_id);
            setMessage('Draft saved privately for your staff account.');
        } catch (error) {
            if (active.current) {
                setMessage('The draft could not be confirmed. Retry the same save before leaving.');
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (active.current) setBusy(false);
        }
    }
    const [adding, setAdding] = useState(false);
    const [command, setCommand] = useState<StaffCoursePublish | undefined>(
        recovery?.command?.kind === 'course_publish' ? recovery.command.body : undefined,
    );
    const [attempted, setAttempted] = useState(recovery?.state === 'pending');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const { validationRef, requestValidationFocus } = useValidationFocus();
    const controller = useRef<AbortController | undefined>(undefined);
    const pending = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
            controller.current?.abort();
        };
    }, []);
    function review() {
        try {
            setCommand(prepareCoursePublication(draft, new Date().toISOString(), authoringUuid()));
            setMessage('');
        } catch (error) {
            requestValidationFocus();
            setMessage(error instanceof Error ? error.message : 'Check the course fields.');
        }
    }
    async function publish(command: StaffCoursePublish) {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        setAttempted(true);
        setMessage('');
        const current = new AbortController();
        controller.current = current;
        try {
            const result = await retained.publish(
                document(),
                { kind: 'course_publish', body: command },
                current.signal,
            );
            const receipt = result.receipt;
            if (receipt === null || !('course_id' in receipt))
                throw new Error('Missing course publication receipt.');
            if (!current.signal.aborted) {
                navigation?.allowDeparture();
                if (navigation) navigation.previewRelease(receipt.release_id);
                else onPublished(receipt);
            }
        } catch (error) {
            if (!current.signal.aborted && !isAbortedRequest(error)) {
                setMessage(
                    'Publication could not be confirmed. Your saved command can be recovered from this content page; retry sends the same publication.',
                );
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (!current.signal.aborted) setBusy(false);
        }
    }
    if (command !== undefined)
        return (
            <section aria-label="Review course publication">
                <StaffUnsavedChanges
                    dirty={dirty}
                    message="Leave without saving your course changes?"
                />
                <section aria-label="Review course publication">
                    <h2 className="text-break">{command.name}</h2>
                    <p>Course version {command.version}</p>
                    {!!command.categories?.length && (
                        <p>Categories: {command.categories.join(', ')}</p>
                    )}
                    <StaffCourseAssessments
                        {...(command.baseline_scenario === undefined
                            ? {}
                            : { baseline: command.baseline_scenario })}
                        {...(command.final_scenario === undefined
                            ? {}
                            : { final: command.final_scenario })}
                    />
                    {command.description && (
                        <MarkdownContent>{command.description}</MarkdownContent>
                    )}
                    <h3>Course steps</h3>
                    <StaffCourseSteps steps={command.steps} />
                    {message && (
                        <p ref={validationRef} tabIndex={-1} role="alert">
                            {message}
                        </p>
                    )}
                    <DialogFooter>
                        <button
                            type="button"
                            className="btn btn-outline-secondary"
                            disabled={busy}
                            onClick={onCancel}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-primary"
                            disabled={busy}
                            onClick={() => void publish(command)}
                        >
                            {busy
                                ? 'Publishing…'
                                : attempted
                                  ? 'Retry publication'
                                  : 'Publish reviewed course'}
                        </button>
                        {!attempted && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={() => setCommand(undefined)}
                            >
                                Edit course
                            </button>
                        )}
                    </DialogFooter>
                </section>
            </section>
        );
    return (
        <section aria-label="Course authoring">
            <StaffUnsavedChanges
                dirty={dirty}
                message="Leave without saving your course changes?"
            />{' '}
            <section
                aria-label={
                    original === undefined ? 'Create course publication' : 'Create course version'
                }
            >
                <h2>
                    {original === undefined ? 'Create course publication' : 'Create course version'}
                </h2>
                <p>
                    Save your private draft before leaving. Saved drafts survive navigation and
                    browser closure.
                </p>
                <FormSteps
                    allVisible
                    disabled={busy || adding}
                    navigationActions={
                        <>
                            <button
                                type="button"
                                className="btn btn-outline-primary"
                                disabled={busy}
                                onClick={() => void saveDraft()}
                            >
                                Save course draft
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                disabled={busy}
                                onClick={onCancel}
                            >
                                Cancel
                            </button>
                        </>
                    }
                    steps={[
                        {
                            title: 'Course details',
                            content: (
                                <>
                                    {' '}
                                    <label className="form-label d-block">
                                        Course name
                                        <input
                                            className="form-control"
                                            value={draft.name}
                                            onChange={(event) =>
                                                setDraft((value) => ({
                                                    ...value,
                                                    name: event.target.value,
                                                }))
                                            }
                                        />
                                    </label>
                                    <MarkdownEditor
                                        label="Description"
                                        markdown={draft.description}
                                        disabled={busy}
                                        onChange={(description) =>
                                            setDraft((value) => ({ ...value, description }))
                                        }
                                    />
                                    <div className="mb-3">
                                        <label className="form-label" htmlFor={categoryId}>
                                            Categories
                                        </label>
                                        <CategoriesSelect
                                            id={categoryId}
                                            api={api}
                                            value={draft.categories}
                                            onChange={(categories) =>
                                                setDraft((value) => ({ ...value, categories }))
                                            }
                                        />
                                    </div>
                                    <label className="form-label d-block">
                                        Course version
                                        <input
                                            className="form-control"
                                            inputMode="numeric"
                                            value={draft.version}
                                            onChange={(event) =>
                                                setDraft((value) => ({
                                                    ...value,
                                                    version: event.target.value,
                                                }))
                                            }
                                        />
                                    </label>
                                </>
                            ),
                        },
                        {
                            title: 'Course assessments',
                            content: (
                                <>
                                    {(['baseline_test', 'final_test'] as const).map((kind) => {
                                        const field =
                                            kind === 'baseline_test'
                                                ? 'baselineScenario'
                                                : 'finalScenario';
                                        const label =
                                            kind === 'baseline_test'
                                                ? 'Baseline scenario'
                                                : 'Final-test scenario';
                                        return (
                                            <CourseScenarioSelect
                                                key={kind}
                                                api={api}
                                                kind={kind}
                                                label={label}
                                                value={draft[field]}
                                                disabled={busy || adding}
                                                onFailure={onFailure}
                                                onChange={(selected) =>
                                                    setDraft((current) => ({
                                                        ...current,
                                                        [field]: selected,
                                                    }))
                                                }
                                            />
                                        );
                                    })}
                                </>
                            ),
                        },
                        {
                            title: 'Course steps',
                            headerActions: (
                                <div
                                    className="btn-group ms-auto"
                                    role="group"
                                    aria-label="Course step actions"
                                >
                                    <button
                                        type="button"
                                        className="btn btn-outline-primary"
                                        aria-label="Add course step"
                                        title="Add course step"
                                        disabled={adding || busy || draft.steps.length >= 1000}
                                        onClick={() => setAdding(true)}
                                    >
                                        <i className="bi bi-plus-lg" aria-hidden="true" />
                                    </button>
                                </div>
                            ),
                            content: (
                                <>
                                    {' '}
                                    <ol className="list-group mb-3">
                                        {draft.steps.map((step, index) => (
                                            <li
                                                className="list-group-item d-flex align-items-center gap-3"
                                                key={step.step_id}
                                            >
                                                <p className="text-break flex-grow-1 mb-0">
                                                    <CourseStepType type={step.step_type} /> ·{' '}
                                                    {step.name} · content version{' '}
                                                    {step.content.version}
                                                </p>
                                                <DetailActionGroup
                                                    align="end"
                                                    inline
                                                    label={`Actions for ${step.name}`}
                                                >
                                                    <button
                                                        type="button"
                                                        className="data-table-icon"
                                                        disabled={index === 0}
                                                        aria-label={`Move ${step.name} up`}
                                                        title="Move up"
                                                        onClick={() =>
                                                            setDraft((value) => ({
                                                                ...value,
                                                                steps: moveCourseStep(
                                                                    value.steps,
                                                                    step.step_id,
                                                                    -1,
                                                                ),
                                                            }))
                                                        }
                                                    >
                                                        <i
                                                            className="bi bi-arrow-up"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="data-table-icon"
                                                        disabled={index === draft.steps.length - 1}
                                                        aria-label={`Move ${step.name} down`}
                                                        title="Move down"
                                                        onClick={() =>
                                                            setDraft((value) => ({
                                                                ...value,
                                                                steps: moveCourseStep(
                                                                    value.steps,
                                                                    step.step_id,
                                                                    1,
                                                                ),
                                                            }))
                                                        }
                                                    >
                                                        <i
                                                            className="bi bi-arrow-down"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="data-table-icon text-danger"
                                                        aria-label={`Remove ${step.name}`}
                                                        title="Remove step"
                                                        onClick={() =>
                                                            setDraft((value) => ({
                                                                ...value,
                                                                steps: value.steps.filter(
                                                                    (item) =>
                                                                        item.step_id !==
                                                                        step.step_id,
                                                                ),
                                                            }))
                                                        }
                                                    >
                                                        <i
                                                            className="bi bi-trash"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                </DetailActionGroup>
                                            </li>
                                        ))}
                                    </ol>
                                    {adding && (
                                        <StaffCourseStepEditor
                                            api={api}
                                            onFailure={onFailure}
                                            onCancel={() => setAdding(false)}
                                            onAdd={(step) => {
                                                try {
                                                    const steps = appendCourseStep(
                                                        draft.steps,
                                                        step,
                                                    );
                                                    setDraft((value) => ({ ...value, steps }));
                                                    setAdding(false);
                                                    setMessage('');
                                                } catch (error) {
                                                    setMessage(
                                                        error instanceof Error
                                                            ? error.message
                                                            : 'The step could not be added.',
                                                    );
                                                }
                                            }}
                                        />
                                    )}
                                </>
                            ),
                        },
                    ]}
                    actions={
                        <div className="d-flex gap-2 flex-wrap">
                            <button
                                type="button"
                                className="btn btn-primary"
                                disabled={adding || busy}
                                onClick={review}
                            >
                                Review course
                            </button>
                        </div>
                    }
                />
                {message && (
                    <p ref={validationRef} tabIndex={-1} role="alert">
                        {message}
                    </p>
                )}
            </section>
        </section>
    );
}
