import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ContextType } from 'react';
import { DetailBreadcrumbContext } from '@signalsafe/platform-react/detailBreadcrumbs';
import type {
    StaffDraftRecord,
    StaffCoursePreview,
    StaffCourseEntry,
    StaffLessonPreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { StaffCourseRelease } from '../../src/courses/StaffCourseRelease.js';
import { LessonRelease } from '../../src/lessons/LessonRelease.js';
import { StaffDraftRecovery } from '../../src/authoring/authoringRecovery.js';
import { ContentHttpError, type ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from './contentClientFixture.js';
import { preview as course, entry, receipt as courseReceipt } from './staffCourseFixture.js';
import { preview as lesson } from './staffLessonFixture.js';
import { receipt as lessonReceipt, manifest } from './staffLessonTopicFixture.js';
const ID = '00000000-0000-0000-0000-000000000099';
function result(receipt: StaffDraftRecord['receipt']): StaffDraftRecord {
    return {
        draft_id: ID,
        actor_id: courseReceipt.actor_id,
        state: 'resolved',
        document: {
            kind: 'course',
            source_release_id: course.release_id,
            course_id: course.course_id,
            name: course.name,
            version: '1',
            steps: course.steps,
        },
        command: { kind: 'course_withdraw', release_id: course.release_id, body: {} },
        receipt,
        created_at: course.published_at,
        updated_at: course.published_at,
    };
}
function courseView(
    overrides: Partial<ContentClient> = {},
    registry?: ContextType<typeof DetailBreadcrumbContext>,
    selectedEntry: StaffCourseEntry = entry,
) {
    const api = contentClientFixture({
        coursePreview: vi.fn<ContentClient['coursePreview']>().mockResolvedValue(course),
        ...overrides,
    });
    const back = vi.fn(),
        changed = vi.fn(),
        failure = vi.fn(),
        version = vi.fn();
    return {
        ...render(
            <DetailBreadcrumbContext.Provider value={registry}>
                <StaffCourseRelease
                    api={api}
                    entry={selectedEntry}
                    onBack={back}
                    onChanged={changed}
                    onVersion={version}
                    onFailure={failure}
                />
            </DetailBreadcrumbContext.Provider>,
        ),
        api,
        back,
        changed,
        failure,
        version,
    };
}
function lessonView(
    overrides: Partial<ContentClient> = {},
    registry?: ContextType<typeof DetailBreadcrumbContext>,
) {
    const api = contentClientFixture({
        lessonPreview: vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(lesson),
        lessonCategories: vi.fn<ContentClient['lessonCategories']>().mockResolvedValue(manifest),
        ...overrides,
    });
    const back = vi.fn(),
        failure = vi.fn(),
        version = vi.fn();
    return {
        ...render(
            <DetailBreadcrumbContext.Provider value={registry}>
                <LessonRelease
                    api={api}
                    releaseId={lesson.release_id}
                    notice=""
                    onBack={back}
                    onNewVersion={version}
                    onFailure={failure}
                />
            </DetailBreadcrumbContext.Provider>,
        ),
        api,
        back,
        failure,
        version,
    };
}
async function confirmCourse() {
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw course publication' }));
    return screen.getByRole('button', { name: 'Confirm course withdrawal' });
}
async function confirmLesson() {
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw release' }));
    return screen.getByRole('form', { name: 'Confirm lesson withdrawal' });
}
afterEach(() => vi.restoreAllMocks());
it.each([null, { ...lessonReceipt, action: 'withdraw' as const }])(
    'rejects a course withdrawal receipt without course identity',
    async (receipt) => {
        const publish = vi
            .spyOn(StaffDraftRecovery.prototype, 'publish')
            .mockResolvedValue(result(receipt));
        const p = courseView();
        fireEvent.click(await confirmCourse());
        await screen.findByRole('alert');
        expect(p.failure).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Missing withdrawal receipt.' }),
        );
        expect(p.changed).not.toHaveBeenCalled();
        expect(publish).toHaveBeenCalledOnce();
    },
);
it.each(['course_id', 'version', 'digest'] as const)(
    'refuses a course receipt with changed %s while preserving its frozen recovery',
    async (field) => {
        const receipt = {
            ...courseReceipt,
            action: 'withdraw' as const,
            ...(field === 'version'
                ? { version: 2 }
                : field === 'digest'
                  ? { digest: 'b'.repeat(64) }
                  : { course_id: ID }),
        };
        vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockResolvedValue(result(receipt));
        const p = courseView();
        fireEvent.click(await confirmCourse());
        await screen.findByRole('alert');
        expect(p.failure).toHaveBeenCalledWith(
            expect.objectContaining({
                message: 'The withdrawal receipt does not match this course.',
            }),
        );
        expect(p.changed).not.toHaveBeenCalled();
    },
);
it('reloads a refused course read and ignores an aborted earlier snapshot', async () => {
    let finish: ((value: StaffCoursePreview) => void) | undefined;
    const read = vi
        .fn<ContentClient['coursePreview']>()
        .mockRejectedValueOnce(new TypeError('offline'))
        .mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        );
    const p = courseView({ coursePreview: read });
    fireEvent.click(await screen.findByRole('button', { name: 'Reload course snapshot' }));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    p.unmount();
    await act(async () => finish?.(course));
    expect(p.failure).toHaveBeenCalledOnce();
});
it('keeps course breadcrumb navigation blocked during one same-tick retained withdrawal', async () => {
    let back: (() => void) | undefined, finish: ((value: StaffDraftRecord) => void) | undefined;
    const registry: NonNullable<ContextType<typeof DetailBreadcrumbContext>> = {
        path: '/courses',
        register: (_id, crumb) => {
            if (crumb) back = crumb.onBack;
        },
    };
    const publish = vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const p = courseView({}, registry);
    await screen.findByRole('button', { name: 'Withdraw course publication' });
    // The button commits before the breadcrumb's passive registration effect.
    await waitFor(() => expect(back).toBeTypeOf('function'));
    act(() => back?.());
    expect(p.back).toHaveBeenCalledOnce();
    p.back.mockClear();
    const button = await confirmCourse();
    act(() => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(publish).toHaveBeenCalledOnce();
    act(() => back?.());
    expect(p.back).not.toHaveBeenCalled();
    await act(async () => finish?.(result({ ...courseReceipt, action: 'withdraw' })));
    expect(p.changed).toHaveBeenCalledOnce();
});
it('suppresses callbacks for a course withdrawal that completes after unmount', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const p = courseView();
    fireEvent.click(await confirmCourse());
    p.unmount();
    await act(async () => finish?.(result({ ...courseReceipt, action: 'withdraw' })));
    expect(p.changed).not.toHaveBeenCalled();
    expect(p.failure).not.toHaveBeenCalled();
});
it.each([null, { ...courseReceipt, action: 'withdraw' as const }])(
    'rejects a lesson withdrawal receipt without lesson identity',
    async (receipt) => {
        vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockResolvedValue(result(receipt));
        const p = lessonView();
        fireEvent.submit(await confirmLesson());
        await screen.findByText(/Withdrawal could not be confirmed/);
        expect(p.failure).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Missing withdrawal receipt.' }),
        );
    },
);
it('retains a conflict until an explicit lesson reload and permits a new exact topic read', async () => {
    const publish = vi
        .spyOn(StaffDraftRecovery.prototype, 'publish')
        .mockRejectedValue(new ContentHttpError(409, 'content_conflict', 'Retained conflict'));
    const p = lessonView();
    fireEvent.submit(await confirmLesson());
    await screen.findByText(/Withdrawal conflicts with retained content/);
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson withdrawal' }));
    expect(publish).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Reload release' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
    await waitFor(() =>
        expect(p.version).toHaveBeenCalledWith(lesson, manifest.category_snapshots),
    );
});
it('refuses changed topic provenance for a new lesson version and ignores aborted topic failures', async () => {
    let reject: ((error: Error) => void) | undefined;
    const category_snapshots = vi
        .fn<ContentClient['lessonCategories']>()
        .mockResolvedValueOnce({ ...manifest, version: 2 })
        .mockImplementationOnce(
            () =>
                new Promise((_resolve, fail) => {
                    reject = fail;
                }),
        );
    const p = lessonView({ lessonCategories: category_snapshots });
    fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
    await screen.findByText(/Could not load the exact topic snapshots/);
    expect(p.version).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Create next version' }));
    await waitFor(() => expect(category_snapshots).toHaveBeenCalledTimes(2));
    p.unmount();
    await act(async () => reject?.(new Error('late failure')));
    expect(p.failure).toHaveBeenCalledOnce();
});
it('does not dispatch duplicate same-tick new-version topic reads', async () => {
    let finish: ((value: typeof manifest) => void) | undefined;
    const category_snapshots = vi.fn<ContentClient['lessonCategories']>().mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const p = lessonView({ lessonCategories: category_snapshots });
    const button = await screen.findByRole('button', { name: 'Create next version' });
    act(() => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(category_snapshots).toHaveBeenCalledOnce();
    await act(async () => finish?.(manifest));
    expect(p.version).toHaveBeenCalledOnce();
});
it('does not dispatch duplicate same-tick lesson withdrawals', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const publish = vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    lessonView();
    const form = await confirmLesson();
    act(() => {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(publish).toHaveBeenCalledOnce();
    await act(async () => finish?.(result({ ...lessonReceipt, action: 'withdraw' })));
});
it('ignores a lesson snapshot or withdrawal completed after its session unmounts', async () => {
    let readFinish: ((value: StaffLessonPreview) => void) | undefined;
    const read = vi.fn<ContentClient['lessonPreview']>().mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                readFinish = resolve;
            }),
    );
    const p = lessonView({ lessonPreview: read });
    p.unmount();
    await act(async () => readFinish?.(lesson));
    expect(p.failure).not.toHaveBeenCalled();
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const q = lessonView();
    fireEvent.submit(await confirmLesson());
    q.unmount();
    await act(async () => finish?.(result({ ...lessonReceipt, action: 'withdraw' })));
    expect(q.failure).not.toHaveBeenCalled();
});
it('starts an independent course release session and aborts prior UI work when the release identity changes', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const publish = vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const read = vi
        .fn<ContentClient['coursePreview']>()
        .mockImplementation(async (id) => ({ ...course, release_id: id }));
    const p = courseView({ coursePreview: read });
    fireEvent.click(await confirmCourse());
    const signal = publish.mock.calls[0]?.[2];
    expect(signal).toBeDefined();
    p.rerender(
        <DetailBreadcrumbContext.Provider value={undefined}>
            <StaffCourseRelease
                api={p.api}
                entry={{ ...entry, release_id: ID }}
                onBack={p.back}
                onChanged={p.changed}
                onVersion={p.version}
                onFailure={p.failure}
            />
        </DetailBreadcrumbContext.Provider>,
    );
    expect(signal?.aborted).toBe(true);
    expect(
        await screen.findByRole('button', { name: 'Withdraw course publication' }),
    ).toBeEnabled();
    await act(async () => finish?.(result({ ...courseReceipt, action: 'withdraw' })));
    expect(p.changed).not.toHaveBeenCalled();
    expect(p.failure).not.toHaveBeenCalled();
});
it('starts an independent lesson release session without reusing a previous frozen command', async () => {
    let finish: ((value: StaffDraftRecord) => void) | undefined;
    const publish = vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const read = vi
        .fn<ContentClient['lessonPreview']>()
        .mockImplementation(async (id) => ({ ...lesson, release_id: id }));
    const p = lessonView({ lessonPreview: read });
    fireEvent.submit(await confirmLesson());
    const signal = publish.mock.calls[0]?.[2];
    expect(signal).toBeDefined();
    p.rerender(
        <DetailBreadcrumbContext.Provider value={undefined}>
            <LessonRelease
                api={p.api}
                releaseId={ID}
                notice=""
                onBack={p.back}
                onNewVersion={p.version}
                onFailure={p.failure}
            />
        </DetailBreadcrumbContext.Provider>,
    );
    expect(signal?.aborted).toBe(true);
    expect(await screen.findByRole('button', { name: 'Withdraw release' })).toBeEnabled();
    await act(async () => finish?.(result({ ...lessonReceipt, action: 'withdraw' })));
    expect(p.failure).not.toHaveBeenCalled();
});
it('preserves authored course description and explicit assessment absence in its retained command', async () => {
    const value = {
        ...course,
        description: 'Retained description',
        baseline_scenario: null,
        final_scenario: null,
    };
    const publish = vi
        .spyOn(StaffDraftRecovery.prototype, 'publish')
        .mockResolvedValue(result({ ...courseReceipt, action: 'withdraw' }));
    const p = courseView(
        {
            coursePreview: vi.fn<ContentClient['coursePreview']>().mockResolvedValue(value),
        },
        undefined,
        { ...entry, description: value.description },
    );
    expect(await screen.findByText('Retained description')).toBeVisible();
    fireEvent.click(await confirmCourse());
    await waitFor(() => expect(p.changed).toHaveBeenCalledOnce());
    expect(publish).toHaveBeenCalledWith(
        expect.objectContaining({
            description: value.description,
            baseline_scenario: null,
            final_scenario: null,
        }),
        expect.objectContaining({ kind: 'course_withdraw', release_id: course.release_id }),
        expect.any(AbortSignal),
    );
});
it.each(['read', 'withdraw'] as const)(
    'ignores a course %s rejection after the session unmounts',
    async (operation) => {
        let reject: ((error: Error) => void) | undefined;
        const promise = () =>
            new Promise<never>((_resolve, fail) => {
                reject = fail;
            });
        if (operation === 'withdraw')
            vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(promise);
        const p = courseView(
            operation === 'read'
                ? {
                      coursePreview: vi
                          .fn<ContentClient['coursePreview']>()
                          .mockImplementation(promise),
                  }
                : {},
        );
        if (operation === 'withdraw') fireEvent.click(await confirmCourse());
        p.unmount();
        await act(async () => reject?.(new Error('late failure')));
        expect(p.failure).not.toHaveBeenCalled();
    },
);
it.each(['read', 'withdraw'] as const)(
    'ignores an explicit cancellation from the course %s port',
    async (operation) => {
        const error = new DOMException('Cancelled', 'AbortError');
        if (operation === 'withdraw')
            vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockRejectedValue(error);
        const p = courseView(
            operation === 'read'
                ? {
                      coursePreview: vi
                          .fn<ContentClient['coursePreview']>()
                          .mockRejectedValue(error),
                  }
                : {},
        );
        if (operation === 'withdraw') fireEvent.click(await confirmCourse());
        await waitFor(() => expect(screen.queryByText('Withdrawing…')).not.toBeInTheDocument());
        expect(p.failure).not.toHaveBeenCalled();
    },
);
it('keeps the lesson breadcrumb guarded during pending topic loading and resumes navigation afterward', async () => {
    let back: (() => void) | undefined, finish: ((value: typeof manifest) => void) | undefined;
    const registry: NonNullable<ContextType<typeof DetailBreadcrumbContext>> = {
        path: '/lessons',
        register: (_id, crumb) => {
            if (crumb) back = crumb.onBack;
        },
    };
    const p = lessonView(
        {
            lessonCategories: vi.fn<ContentClient['lessonCategories']>().mockImplementation(
                () =>
                    new Promise((resolve) => {
                        finish = resolve;
                    }),
            ),
        },
        registry,
    );
    const button = await screen.findByRole('button', { name: 'Create next version' });
    await waitFor(() => expect(back).toBeTypeOf('function'));
    act(() => back?.());
    expect(p.back).toHaveBeenCalledOnce();
    p.back.mockClear();
    fireEvent.click(button);
    act(() => back?.());
    expect(p.back).not.toHaveBeenCalled();
    await act(async () => finish?.(manifest));
    act(() => back?.());
    expect(p.back).toHaveBeenCalledOnce();
});
it.each(['lesson_id', 'version', 'digest'] as const)(
    'rejects mismatched expected lesson %s before showing retained text',
    async (field) => {
        const expected = {
            ...lessonReceipt,
            action: 'publish' as const,
            ...(field === 'version'
                ? { version: 2 }
                : field === 'digest'
                  ? { digest: 'b'.repeat(64) }
                  : { lesson_id: ID }),
        };
        const failure = vi.fn();
        render(
            <LessonRelease
                api={contentClientFixture({
                    lessonPreview: vi
                        .fn<ContentClient['lessonPreview']>()
                        .mockResolvedValue(lesson),
                })}
                releaseId={lesson.release_id}
                expected={expected}
                notice=""
                onBack={vi.fn()}
                onNewVersion={vi.fn()}
                onFailure={failure}
            />,
        );
        await screen.findByRole('alert');
        expect(failure).toHaveBeenCalledWith(expect.objectContaining({ code: 'invalid_response' }));
        expect(
            screen.queryByRole('button', { name: 'Create next version' }),
        ).not.toBeInTheDocument();
    },
);
it('reloads a failed lesson read and preserves withdrawn metadata without allowing a second withdrawal', async () => {
    const value = {
        ...lesson,
        estimated_minutes: null,
        short_takeaway: '',
        withdrawn_at: course.published_at,
        content_updated_at: course.published_at,
        category: '',
        categories: [],
        content_json: createSlideDocument(),
    };
    const read = vi
        .fn<ContentClient['lessonPreview']>()
        .mockRejectedValueOnce(new TypeError('offline'))
        .mockResolvedValue(value);
    const p = lessonView({ lessonPreview: read });
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Reload release' }));
    expect(await screen.findByText('Withdrawn release')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Withdraw release' })).toBeDisabled();
    expect(p.failure).toHaveBeenCalledOnce();
});
it('can cancel a lesson withdrawal before a command is submitted', async () => {
    const publish = vi.spyOn(StaffDraftRecovery.prototype, 'publish');
    lessonView();
    await confirmLesson();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel withdrawal' }));
    expect(
        screen.queryByRole('form', { name: 'Confirm lesson withdrawal' }),
    ).not.toBeInTheDocument();
    expect(publish).not.toHaveBeenCalled();
});
it('ignores a lesson read rejection after unmount and an aborted topic response', async () => {
    let reject: ((error: Error) => void) | undefined;
    const p = lessonView({
        lessonPreview: vi.fn<ContentClient['lessonPreview']>().mockImplementation(
            () =>
                new Promise((_resolve, fail) => {
                    reject = fail;
                }),
        ),
    });
    p.unmount();
    await act(async () => reject?.(new Error('late')));
    expect(p.failure).not.toHaveBeenCalled();
    let finish: ((value: typeof manifest) => void) | undefined;
    const q = lessonView({
        lessonCategories: vi.fn<ContentClient['lessonCategories']>().mockImplementation(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        ),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
    q.unmount();
    await act(async () => finish?.(manifest));
    expect(q.version).not.toHaveBeenCalled();
    expect(q.failure).not.toHaveBeenCalled();
});
it('does not turn an aborted lesson withdrawal into a host error', async () => {
    let reject: ((error: Error) => void) | undefined;
    vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockImplementation(
        () =>
            new Promise((_resolve, fail) => {
                reject = fail;
            }),
    );
    const p = lessonView();
    fireEvent.submit(await confirmLesson());
    p.unmount();
    await act(async () => reject?.(new Error('late')));
    expect(p.failure).not.toHaveBeenCalled();
});
it.each(['unattempted', 'uncertain', 'conflict'] as const)(
    'preserves %s lesson command reload policy during re-verification of the same release',
    async (state) => {
        let finish: ((value: StaffLessonPreview) => void) | undefined;
        const read = vi
            .fn<ContentClient['lessonPreview']>()
            .mockResolvedValueOnce(lesson)
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        finish = resolve;
                    }),
            );
        vi.spyOn(StaffDraftRecovery.prototype, 'publish').mockRejectedValue(
            state === 'conflict'
                ? new ContentHttpError(409, 'content_conflict', 'Retained conflict')
                : new TypeError('unconfirmed'),
        );
        const p = lessonView({ lessonPreview: read });
        const form = await confirmLesson();
        if (state !== 'unattempted') {
            fireEvent.submit(form);
            await screen.findByText(
                state === 'conflict'
                    ? /Withdrawal conflicts with retained content/
                    : /Withdrawal could not be confirmed/,
            );
        }
        const failure = (error: unknown) => p.failure(error);
        p.rerender(
            <DetailBreadcrumbContext.Provider value={undefined}>
                <LessonRelease
                    api={p.api}
                    releaseId={lesson.release_id}
                    notice=""
                    onBack={p.back}
                    onNewVersion={p.version}
                    onFailure={failure}
                />
            </DetailBreadcrumbContext.Provider>,
        );
        await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        const reload = screen.getByRole('button', { name: 'Reload release' });
        if (state === 'uncertain') expect(reload).toBeDisabled();
        else expect(reload).toBeEnabled();
        await act(async () => finish?.(lesson));
    },
);
it('shows a pending lesson operation as loading while its same-release snapshot is reverified', async () => {
    let finishRead: ((value: StaffLessonPreview) => void) | undefined,
        finishTopics: ((value: typeof manifest) => void) | undefined;
    const read = vi
        .fn<ContentClient['lessonPreview']>()
        .mockResolvedValueOnce(lesson)
        .mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finishRead = resolve;
                }),
        );
    const p = lessonView({
        lessonPreview: read,
        lessonCategories: vi.fn<ContentClient['lessonCategories']>().mockImplementation(
            () =>
                new Promise((resolve) => {
                    finishTopics = resolve;
                }),
        ),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
    const failure = (error: unknown) => p.failure(error);
    p.rerender(
        <DetailBreadcrumbContext.Provider value={undefined}>
            <LessonRelease
                api={p.api}
                releaseId={lesson.release_id}
                notice=""
                onBack={p.back}
                onNewVersion={p.version}
                onFailure={failure}
            />
        </DetailBreadcrumbContext.Provider>,
    );
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Reload release' })).toBeDisabled();
    expect(screen.getByText('Loading', { exact: true })).toBeVisible();
    await act(async () => {
        finishTopics?.(manifest);
        finishRead?.(lesson);
    });
    expect(p.version).toHaveBeenCalledOnce();
});
