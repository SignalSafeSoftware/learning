import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode, type ComponentProps } from 'react';
import { expect, it, vi } from 'vitest';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { StaffAuthoringDrafts } from '../../src/authoring/StaffAuthoringDrafts.js';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from './contentClientFixture.js';
import { preview as course, receipt } from './staffCourseFixture.js';
import { preview as lesson } from './staffLessonFixture.js';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';
import { newTemplateDraft } from '../../src/simulators/templateDraft.js';
import { lessonDraft } from '../../src/lessons/lessonDraft.js';
import { templateBody } from './staffTemplateFixture.js';

// The child editors have their own interaction suites; these typed ports expose
// which immutable source and retained draft the recovery coordinator hands off.
vi.mock('../../src/courses/StaffCourseAuthor.js', () => ({
    StaffCourseAuthor: ({
        recovery,
        original,
        onCancel,
        onPublished,
    }: ComponentProps<
        typeof import('../../src/courses/StaffCourseAuthor.js').StaffCourseAuthor
    >) => (
        <section aria-label="Recovered course">
            <output>
                {recovery?.draft_id}:{original?.release_id ?? 'new'}
            </output>
            <button onClick={onCancel}>Leave editor</button>
            <button onClick={() => onPublished(receipt)}>Finish editor</button>
        </section>
    ),
}));
vi.mock('../../src/lessons/LessonPublicationForm.js', () => ({
    LessonPublicationForm: ({
        recovery,
        source,
        onBack,
    }: ComponentProps<
        typeof import('../../src/lessons/LessonPublicationForm.js').LessonPublicationForm
    >) => (
        <section aria-label="Recovered lesson">
            <output>
                {recovery?.draft_id}:{source?.release_id ?? 'new'}
            </output>
            <button onClick={onBack}>Leave editor</button>
        </section>
    ),
}));
vi.mock('../../src/scenarios/ScenarioEditor.js', () => ({
    ScenarioEditor: ({
        recovery,
        onBack,
    }: ComponentProps<typeof import('../../src/scenarios/ScenarioEditor.js').ScenarioEditor>) => (
        <section aria-label="Recovered scenario">
            <output>{recovery?.draft_id}</output>
            <button onClick={onBack}>Leave editor</button>
        </section>
    ),
}));
vi.mock('../../src/simulators/SimulatorAuthor.js', () => ({
    SimulatorAuthor: ({
        recovery,
        onBack,
    }: ComponentProps<
        typeof import('../../src/simulators/SimulatorAuthor.js').SimulatorAuthor
    >) => (
        <section aria-label="Recovered template">
            <output>{recovery?.draft_id}</output>
            <button onClick={onBack}>Leave editor</button>
        </section>
    ),
}));

const ID = '00000000-0000-0000-0000-000000000099';
const docs = {
    course: {
        kind: 'course',
        source_release_id: null,
        course_id: course.course_id,
        name: course.name,
        version: '2',
        steps: course.steps,
    },
    lesson: { ...lessonDraft(), kind: 'lesson', source_release_id: null, category_snapshots: [] },
    scenario: scenarioDraft(),
    template: newTemplateDraft(templateBody().device_contract),
} satisfies Record<string, StaffDraftRecord['document']>;
function record(document: StaffDraftRecord['document'] = docs.course): StaffDraftRecord {
    return {
        draft_id: ID,
        actor_id: receipt.actor_id,
        state: 'editing',
        document,
        command: null,
        receipt: null,
        created_at: course.published_at,
        updated_at: course.published_at,
    };
}
function setup(
    value: StaffDraftRecord,
    overrides: Partial<ContentClient> = {},
    navigation?: ContentNavigation,
) {
    const read = vi.fn<ContentClient['authoringDraft']>().mockResolvedValue(value);
    const failure = vi.fn(),
        back = vi.fn();
    const view = render(
        <StaffContentNavigationContext.Provider value={navigation}>
            <StaffAuthoringDrafts
                api={contentClientFixture({ authoringDraft: read, ...overrides })}
                draftId={ID}
                onBack={back}
                onFailure={failure}
            />
        </StaffContentNavigationContext.Provider>,
    );
    return { ...view, read, failure, back };
}
it.each(['course', 'lesson', 'scenario', 'template'] as const)(
    'hands the exact retained %s draft to its editor and returns through the host',
    async (kind) => {
        const value = record(docs[kind]);
        const p = setup(value);
        expect(await screen.findByRole('region', { name: `Recovered ${kind}` })).toHaveTextContent(
            ID,
        );
        expect(p.read).toHaveBeenCalledWith(ID);
        fireEvent.click(screen.getByRole('button', { name: 'Leave editor' }));
        expect(p.back).toHaveBeenCalledOnce();
        expect(p.failure).not.toHaveBeenCalled();
    },
);
it.each(['course', 'lesson'] as const)(
    'loads the immutable %s source before mounting the recovered editor',
    async (kind) => {
        const source = kind === 'course' ? course : lesson;
        const value = record({ ...docs[kind], source_release_id: source.release_id });
        const coursePreview = vi.fn<ContentClient['coursePreview']>().mockResolvedValue(course);
        const lessonPreview = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(lesson);
        setup(value, { coursePreview, lessonPreview });
        expect(await screen.findByRole('region', { name: `Recovered ${kind}` })).toHaveTextContent(
            `${ID}:${source.release_id}`,
        );
        expect(kind === 'course' ? coursePreview : lessonPreview).toHaveBeenCalledWith(
            source.release_id,
        );
        expect(kind === 'course' ? lessonPreview : coursePreview).not.toHaveBeenCalled();
    },
);
it('retains non-lesson/course source identity without fetching an unrelated preview', async () => {
    const value = record({ ...docs.scenario, source_release_id: course.release_id });
    const p = setup(value);
    await screen.findByRole('region', { name: 'Recovered scenario' });
    expect(p.failure).not.toHaveBeenCalled();
});
it('offers retry after a read failure and preserves the host return action', async () => {
    const error = new TypeError('offline');
    const read = vi
        .fn<ContentClient['authoringDraft']>()
        .mockRejectedValueOnce(error)
        .mockResolvedValue(record());
    const p = setup(record(), { authoringDraft: read });
    expect(await screen.findByRole('alert')).toHaveTextContent('Saved draft could not be loaded');
    expect(p.failure).toHaveBeenCalledWith(error);
    fireEvent.click(screen.getByRole('button', { name: 'Back to content' }));
    expect(p.back).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Retry saved draft' }));
    await screen.findByRole('region', { name: 'Recovered course' });
    expect(read).toHaveBeenCalledTimes(2);
});
it('refuses a saved draft from another content page before mounting any editor', async () => {
    const navigation: ContentNavigation = {
        route: { type: 'list', kind: 'lesson' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => false,
    };
    const p = setup(record(), {}, navigation);
    await screen.findByRole('alert');
    expect(p.failure).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Saved draft kind does not match this content page.' }),
    );
    expect(screen.queryByRole('region', { name: 'Recovered course' })).not.toBeInTheDocument();
});
it.each(['lesson_withdraw', 'course_withdraw', 'template_withdraw', 'scenario_withdraw'] as const)(
    'executes retained %s and displays the existing receipt identity',
    async (kind) => {
        const value: StaffDraftRecord = {
            ...record(),
            state: 'pending',
            command: { kind, release_id: course.release_id, body: {} },
        };
        const resolved: StaffDraftRecord = {
            ...value,
            state: 'resolved',
            receipt: { ...receipt, action: 'withdraw' },
        };
        const execute = vi.fn<ContentClient['executeAuthoringDraft']>().mockResolvedValue(resolved);
        const p = setup(value, { executeAuthoringDraft: execute });
        fireEvent.click(await screen.findByRole('button', { name: 'Execute saved withdrawal' }));
        expect(
            await screen.findByRole('region', { name: 'Resolved staff draft' }),
        ).toHaveTextContent(receipt.operation_id);
        expect(execute).toHaveBeenCalledExactlyOnceWith(ID, {});
        fireEvent.click(screen.getByRole('button', { name: 'Back to content' }));
        expect(p.back).toHaveBeenCalledOnce();
    },
);
it('keeps a failed withdrawal recoverable and focuses its explicit status before retry', async () => {
    const value: StaffDraftRecord = {
        ...record(),
        state: 'pending',
        command: { kind: 'course_withdraw', release_id: course.release_id, body: {} },
    };
    const error = new TypeError('lost response');
    const execute = vi
        .fn<ContentClient['executeAuthoringDraft']>()
        .mockRejectedValueOnce(error)
        .mockResolvedValue({ ...value, state: 'resolved', receipt });
    const p = setup(value, { executeAuthoringDraft: execute });
    fireEvent.click(await screen.findByRole('button', { name: 'Execute saved withdrawal' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reload it to review its current status');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(p.failure).toHaveBeenCalledWith(error);
    fireEvent.click(screen.getByRole('button', { name: 'Execute saved withdrawal' }));
    await screen.findByRole('region', { name: 'Resolved staff draft' });
    expect(execute).toHaveBeenCalledTimes(2);
});
it('dispatches one retained withdrawal for same-tick submissions', async () => {
    const value: StaffDraftRecord = {
        ...record(),
        state: 'pending',
        command: { kind: 'course_withdraw', release_id: course.release_id, body: {} },
    };
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const execute = vi.fn<ContentClient['executeAuthoringDraft']>().mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    setup(value, { executeAuthoringDraft: execute });
    const button = await screen.findByRole('button', { name: 'Execute saved withdrawal' });
    act(() => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(execute).toHaveBeenCalledTimes(1);
    await act(async () => finish?.({ ...value, state: 'resolved', receipt }));
});
it('does not start overlapping reads when retry is submitted twice before React commits', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const read = vi
        .fn<ContentClient['authoringDraft']>()
        .mockRejectedValueOnce(new TypeError('offline'))
        .mockImplementation(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        );
    setup(record(), { authoringDraft: read });
    await screen.findByRole('alert');
    const button = screen.getByRole('button', { name: 'Retry saved draft' });
    act(() => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(read).toHaveBeenCalledTimes(2);
    await act(async () => finish?.(record()));
    await screen.findByRole('region', { name: 'Recovered course' });
});
it('loads a new draft session while an earlier draft read is still pending', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const next = { ...record(), draft_id: '00000000-0000-0000-0000-000000000098' };
    const read = vi
        .fn<ContentClient['authoringDraft']>()
        .mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        )
        .mockResolvedValue(next);
    const api = contentClientFixture({ authoringDraft: read }),
        failure = vi.fn(),
        back = vi.fn();
    const p = render(
        <StaffAuthoringDrafts api={api} draftId={ID} onBack={back} onFailure={failure} />,
    );
    await waitFor(() => expect(read).toHaveBeenCalledWith(ID));
    p.rerender(
        <StaffAuthoringDrafts
            api={api}
            draftId={next.draft_id}
            onBack={back}
            onFailure={failure}
        />,
    );
    expect(await screen.findByRole('region', { name: 'Recovered course' })).toHaveTextContent(
        next.draft_id,
    );
    await act(async () => finish?.(record()));
    expect(screen.getByRole('region', { name: 'Recovered course' })).toHaveTextContent(
        next.draft_id,
    );
    expect(failure).not.toHaveBeenCalled();
});
it('preserves the resolved status when nullable receipt metadata is unavailable', async () => {
    const p = setup({ ...record(), state: 'resolved' });
    expect(await screen.findByRole('region', { name: 'Resolved staff draft' })).toHaveTextContent(
        'Publication command recorded',
    );
    expect(p.failure).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back to content' }));
    expect(p.back).toHaveBeenCalledOnce();
});
it('can leave a retained withdrawal without executing it', async () => {
    const execute = vi.fn<ContentClient['executeAuthoringDraft']>();
    const value: StaffDraftRecord = {
        ...record(),
        state: 'pending',
        command: { kind: 'course_withdraw', release_id: course.release_id, body: {} },
    };
    const p = setup(value, { executeAuthoringDraft: execute });
    await screen.findByRole('region', { name: 'Recover withdrawal' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to content' }));
    expect(p.back).toHaveBeenCalledOnce();
    expect(execute).not.toHaveBeenCalled();
});
it('returns through the completion callback supplied to a recovered course editor', async () => {
    const p = setup(record());
    fireEvent.click(await screen.findByRole('button', { name: 'Finish editor' }));
    expect(p.back).toHaveBeenCalledOnce();
});
it('keeps the host return action available while no draft identity is selected', () => {
    const read = vi.fn<ContentClient['authoringDraft']>(),
        back = vi.fn();
    render(
        <StaffAuthoringDrafts
            api={contentClientFixture({ authoringDraft: read })}
            draftId=""
            onBack={back}
            onFailure={vi.fn()}
        />,
    );
    expect(read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back to content' }));
    expect(back).toHaveBeenCalledOnce();
});
it('does not report a departed draft read failure into the new draft session', async () => {
    let reject: ((error: Error) => void) | undefined;
    const next = { ...record(), draft_id: '00000000-0000-0000-0000-000000000098' };
    const read = vi
        .fn<ContentClient['authoringDraft']>()
        .mockImplementationOnce(
            () =>
                new Promise((_resolve, fail) => {
                    reject = fail;
                }),
        )
        .mockResolvedValue(next);
    const api = contentClientFixture({ authoringDraft: read }),
        failure = vi.fn(),
        back = vi.fn();
    const p = render(
        <StaffAuthoringDrafts api={api} draftId={ID} onBack={back} onFailure={failure} />,
    );
    p.rerender(
        <StaffAuthoringDrafts
            api={api}
            draftId={next.draft_id}
            onBack={back}
            onFailure={failure}
        />,
    );
    await screen.findByRole('region', { name: 'Recovered course' });
    await act(async () => reject?.(new Error('previous session failed')));
    expect(failure).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Recovered course' })).toHaveTextContent(
        next.draft_id,
    );
});
it('does not start a source preview after its initial draft read finishes on a departed screen', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const read = vi.fn<ContentClient['authoringDraft']>().mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const preview = vi.fn<ContentClient['coursePreview']>().mockResolvedValue(course);
    const p = setup(record(), { authoringDraft: read, coursePreview: preview });
    fireEvent.click(screen.getByRole('button', { name: 'Back to content' }));
    p.unmount();
    await act(async () =>
        finish?.(record({ ...docs.course, source_release_id: course.release_id })),
    );
    expect(preview).not.toHaveBeenCalled();
    expect(p.failure).not.toHaveBeenCalled();
});
it('suppresses a late immutable source-preview failure after leaving recovery', async () => {
    let reject: ((error: Error) => void) | undefined;
    const preview = vi.fn<ContentClient['lessonPreview']>().mockImplementation(
        () =>
            new Promise((_resolve, fail) => {
                reject = fail;
            }),
    );
    const p = setup(record({ ...docs.lesson, source_release_id: lesson.release_id }), {
        lessonPreview: preview,
    });
    await waitFor(() => expect(preview).toHaveBeenCalledWith(lesson.release_id));
    p.unmount();
    await act(async () => reject?.(new Error('old source unavailable')));
    expect(p.failure).not.toHaveBeenCalled();
});
it('lets the retained command settle after departure without sending its late error to the host', async () => {
    let reject: ((error: Error) => void) | undefined;
    const execute = vi.fn<ContentClient['executeAuthoringDraft']>().mockImplementation(
        () =>
            new Promise((_resolve, fail) => {
                reject = fail;
            }),
    );
    const value: StaffDraftRecord = {
        ...record(),
        state: 'pending',
        command: { kind: 'course_withdraw', release_id: course.release_id, body: {} },
    };
    const p = setup(value, { executeAuthoringDraft: execute });
    fireEvent.click(await screen.findByRole('button', { name: 'Execute saved withdrawal' }));
    p.unmount();
    expect(execute).toHaveBeenCalledExactlyOnceWith(ID, {});
    await act(async () => reject?.(new Error('departed command unconfirmed')));
    expect(p.failure).not.toHaveBeenCalled();
});
it('keeps one pending draft read usable through StrictMode effect replay', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const read = vi.fn<ContentClient['authoringDraft']>().mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const failure = vi.fn();
    render(
        <StrictMode>
            <StaffAuthoringDrafts
                api={contentClientFixture({ authoringDraft: read })}
                draftId={ID}
                onBack={vi.fn()}
                onFailure={failure}
            />
        </StrictMode>,
    );
    expect(read).toHaveBeenCalledExactlyOnceWith(ID);
    await act(async () => finish?.(record()));
    expect(await screen.findByRole('region', { name: 'Recovered course' })).toHaveTextContent(ID);
    expect(failure).not.toHaveBeenCalled();
});
it('suppresses a completed source handoff and command UI update after recovery unmounts', async () => {
    let finishPreview: ((value: typeof lesson) => void) | undefined;
    const preview = vi.fn<ContentClient['lessonPreview']>().mockImplementation(
        () =>
            new Promise((resolve) => {
                finishPreview = resolve;
            }),
    );
    const p = setup(record({ ...docs.lesson, source_release_id: lesson.release_id }), {
        lessonPreview: preview,
    });
    await waitFor(() => expect(preview).toHaveBeenCalled());
    p.unmount();
    await act(async () => finishPreview?.(lesson));
    expect(p.failure).not.toHaveBeenCalled();
    let finishCommand: ((value: StaffDraftRecord) => void) | undefined;
    const value: StaffDraftRecord = {
        ...record(),
        state: 'pending',
        command: { kind: 'course_withdraw', release_id: course.release_id, body: {} },
    };
    const execute = vi.fn<ContentClient['executeAuthoringDraft']>().mockImplementation(
        () =>
            new Promise((resolve) => {
                finishCommand = resolve;
            }),
    );
    const q = setup(value, { executeAuthoringDraft: execute });
    fireEvent.click(await screen.findByRole('button', { name: 'Execute saved withdrawal' }));
    q.unmount();
    await act(async () => finishCommand?.({ ...value, state: 'resolved', receipt }));
    expect(q.failure).not.toHaveBeenCalled();
});
