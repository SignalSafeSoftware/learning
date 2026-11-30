import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type {
    StaffCourseEntry,
    StaffCoursePreview,
    StaffLessonPublicationReceipt,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { StaffCourseRelease } from '../../src/courses/StaffCourseRelease.js';
import { LessonRelease } from '../../src/lessons/LessonRelease.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from './contentClientFixture.js';
import { entry, preview, publication } from './staffCourseFixture.js';
import { preview as lesson } from './staffLessonFixture.js';
import { receipt } from './staffLessonTopicFixture.js';

const OTHER = '00000000-0000-0000-0000-000000000099';
const selected: StaffCourseEntry = {
    ...entry,
    description: 'Overview',
    categories: ['Safety'],
};
const course: StaffCoursePreview = {
    ...preview,
    description: 'Overview',
    categories: ['Safety'],
};
const expectedLesson: StaffLessonPublicationReceipt = { ...receipt, action: 'publish' };

function deferred<Value>() {
    let finish: (value: Value) => void = () => {
        throw new Error('Deferred promise has not initialized');
    };
    let fail: (error: unknown) => void = () => {
        throw new Error('Deferred promise has not initialized');
    };
    const promise = new Promise<Value>((resolve, reject) => {
        finish = resolve;
        fail = reject;
    });
    return {
        promise,
        resolve: (value: Value) => finish(value),
        reject: (error: unknown) => fail(error),
    };
}
function courseElement(
    api: ContentClient,
    value: StaffCourseEntry,
    failure: (error: unknown) => void,
    version = vi.fn<(value: StaffCoursePreview) => void>(),
) {
    return (
        <StaffCourseRelease
            api={api}
            entry={value}
            onBack={vi.fn()}
            onChanged={vi.fn()}
            onVersion={version}
            onFailure={failure}
        />
    );
}
function lessonElement(
    api: ContentClient,
    expected: StaffLessonPublicationReceipt | undefined,
    failure: (error: unknown) => void,
) {
    return (
        <LessonRelease
            api={api}
            releaseId={lesson.release_id}
            {...(expected === undefined ? {} : { expected })}
            notice=""
            onBack={vi.fn()}
            onNewVersion={vi.fn()}
            onFailure={failure}
        />
    );
}

it('retains one verified course read across equal cloned metadata and equivalent legacy categories', async () => {
    const read = vi.fn<ContentClient['coursePreview']>().mockResolvedValue(course);
    const api = contentClientFixture({ coursePreview: read });
    const failure = vi.fn();
    const view = render(courseElement(api, selected, failure));
    await screen.findByRole('button', { name: 'Create new course version' });
    view.rerender(courseElement(api, { ...selected, categories: ['Safety'] }, failure));
    view.rerender(
        courseElement(api, { ...selected, categories: undefined, category: 'Safety' }, failure),
    );
    expect(read).toHaveBeenCalledOnce();
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(false);
    expect(screen.getByRole('button', { name: 'Create new course version' })).toBeEnabled();
    expect(failure).not.toHaveBeenCalled();
});

const courseChanges: readonly Readonly<{
    name: string;
    patch: Partial<StaffCourseEntry>;
}>[] = [
    { name: 'course identity', patch: { course_id: OTHER } },
    { name: 'version', patch: { version: 2 } },
    { name: 'digest', patch: { digest: 'b'.repeat(64) } },
    { name: 'name', patch: { name: 'Changed course' } },
    { name: 'description', patch: { description: '' } },
    { name: 'categories', patch: { categories: ['Changed category'] } },
    { name: 'publication time', patch: { published_at: '2026-02-01T00:00:00Z' } },
    { name: 'step count', patch: { step_count: publication.steps.length + 1 } },
];
it.each(courseChanges)(
    'reverifies changed course $name and rejects the stale snapshot',
    async ({ patch }) => {
        const read = vi.fn<ContentClient['coursePreview']>().mockResolvedValue(course);
        const api = contentClientFixture({ coursePreview: read });
        const failure = vi.fn();
        const view = render(courseElement(api, selected, failure));
        await screen.findByRole('button', { name: 'Create new course version' });
        const previous = read.mock.calls[0]?.[1];
        view.rerender(courseElement(api, { ...selected, ...patch }, failure));
        await screen.findByRole('alert');
        expect(read).toHaveBeenCalledTimes(2);
        expect(previous?.aborted).toBe(true);
        expect(failure).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ message: 'The selected immutable course changed.' }),
        );
        expect(
            screen.queryByRole('button', { name: 'Create new course version' }),
        ).not.toBeInTheDocument();
    },
);

it.each([
    { name: 'withdrawal', patch: { withdrawn_at: '2026-02-01T00:00:00Z' } },
    { name: 'dependency availability', patch: { dependencies_available: false } },
])('refreshes genuine course $name changes', async ({ patch }) => {
    const latest = { ...course, ...patch };
    const read = vi
        .fn<ContentClient['coursePreview']>()
        .mockResolvedValueOnce(course)
        .mockResolvedValue(latest);
    const api = contentClientFixture({ coursePreview: read });
    const failure = vi.fn();
    const version = vi.fn<(value: StaffCoursePreview) => void>();
    const view = render(courseElement(api, selected, failure, version));
    await screen.findByRole('button', { name: 'Create new course version' });
    view.rerender(courseElement(api, { ...selected, ...patch }, failure, version));
    fireEvent.click(await screen.findByRole('button', { name: 'Create new course version' }));
    expect(read).toHaveBeenCalledTimes(2);
    expect(version).toHaveBeenCalledExactlyOnceWith(latest);
    expect(failure).not.toHaveBeenCalled();
});

it('ignores a late course snapshot after genuine availability changed', async () => {
    const pending = deferred<StaffCoursePreview>();
    const latest = { ...course, dependencies_available: false };
    const read = vi
        .fn<ContentClient['coursePreview']>()
        .mockReturnValueOnce(pending.promise)
        .mockResolvedValue(latest);
    const api = contentClientFixture({ coursePreview: read });
    const failure = vi.fn();
    const version = vi.fn<(value: StaffCoursePreview) => void>();
    const view = render(courseElement(api, selected, failure, version));
    const oldSignal = read.mock.calls[0]?.[1];
    view.rerender(
        courseElement(api, { ...selected, dependencies_available: false }, failure, version),
    );
    await screen.findByRole('button', { name: 'Create new course version' });
    expect(oldSignal?.aborted).toBe(true);
    await act(async () => pending.resolve(course));
    fireEvent.click(screen.getByRole('button', { name: 'Create new course version' }));
    expect(version).toHaveBeenCalledExactlyOnceWith(latest);
    expect(failure).not.toHaveBeenCalled();
});

it('captures course metadata arrays independently of an old caller object', async () => {
    const pending = deferred<StaffCoursePreview>();
    const supplied = { ...selected, categories: ['Safety'] };
    const read = vi.fn<ContentClient['coursePreview']>().mockReturnValue(pending.promise);
    const api = contentClientFixture({ coursePreview: read });
    const failure = vi.fn();
    const view = render(courseElement(api, supplied, failure));
    supplied.categories[0] = 'Later mutation';
    view.rerender(courseElement(api, { ...selected, categories: ['Safety'] }, failure));
    expect(read).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(course));
    expect(screen.getByRole('button', { name: 'Create new course version' })).toBeEnabled();
    expect(failure).not.toHaveBeenCalled();
});

it('uses a replacement course API and ignores rejection from the aborted old API', async () => {
    const pending = deferred<StaffCoursePreview>();
    const oldRead = vi.fn<ContentClient['coursePreview']>().mockReturnValue(pending.promise);
    const nextRead = vi.fn<ContentClient['coursePreview']>().mockResolvedValue(course);
    const failure = vi.fn();
    const view = render(
        courseElement(contentClientFixture({ coursePreview: oldRead }), selected, failure),
    );
    view.rerender(
        courseElement(contentClientFixture({ coursePreview: nextRead }), selected, failure),
    );
    await screen.findByRole('button', { name: 'Create new course version' });
    expect(oldRead.mock.calls[0]?.[1]?.aborted).toBe(true);
    await act(async () => pending.reject(new Error('old authority')));
    expect(nextRead).toHaveBeenCalledOnce();
    expect(failure).not.toHaveBeenCalled();
});

it('routes a refreshed course failure to the current failure handler', async () => {
    const pending = deferred<StaffCoursePreview>();
    const error = new Error('new authority');
    const read = vi
        .fn<ContentClient['coursePreview']>()
        .mockReturnValueOnce(pending.promise)
        .mockRejectedValue(error);
    const api = contentClientFixture({ coursePreview: read });
    const previousFailure = vi.fn(),
        currentFailure = vi.fn();
    const view = render(courseElement(api, selected, previousFailure));
    view.rerender(courseElement(api, selected, currentFailure));
    await screen.findByRole('alert');
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(currentFailure).toHaveBeenCalledExactlyOnceWith(error);
    await act(async () => pending.reject(new Error('old failure')));
    expect(previousFailure).not.toHaveBeenCalled();
});

it('retains one verified lesson read across an equal cloned expected receipt', async () => {
    const read = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(lesson);
    const api = contentClientFixture({ lessonPreview: read });
    const failure = vi.fn();
    const view = render(lessonElement(api, expectedLesson, failure));
    await screen.findByRole('button', { name: 'Create next version' });
    view.rerender(lessonElement(api, { ...expectedLesson }, failure));
    expect(read).toHaveBeenCalledOnce();
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(false);
    expect(screen.getByRole('button', { name: 'Create next version' })).toBeEnabled();
    expect(failure).not.toHaveBeenCalled();
});

it.each([
    { name: 'lesson identity', patch: { lesson_id: OTHER } },
    { name: 'version', patch: { version: 2 } },
    { name: 'digest', patch: { digest: 'b'.repeat(64) } },
])('reverifies changed expected lesson $name and rejects stale content', async ({ patch }) => {
    const read = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(lesson);
    const api = contentClientFixture({ lessonPreview: read });
    const failure = vi.fn();
    const view = render(lessonElement(api, expectedLesson, failure));
    await screen.findByRole('button', { name: 'Create next version' });
    view.rerender(lessonElement(api, { ...expectedLesson, ...patch }, failure));
    await screen.findByRole('alert');
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(failure).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ code: 'invalid_response' }),
    );
    expect(screen.queryByRole('button', { name: 'Create next version' })).not.toBeInTheDocument();
});

it('reverifies when expected lesson identity is added or removed', async () => {
    const read = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(lesson);
    const api = contentClientFixture({ lessonPreview: read });
    const failure = vi.fn();
    const view = render(lessonElement(api, undefined, failure));
    await screen.findByRole('button', { name: 'Create next version' });
    view.rerender(lessonElement(api, expectedLesson, failure));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    await screen.findByRole('button', { name: 'Create next version' });
    view.rerender(lessonElement(api, undefined, failure));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
    await screen.findByRole('button', { name: 'Create next version' });
    expect(failure).not.toHaveBeenCalled();
});

it('captures a pending expected lesson receipt independently of an old caller object', async () => {
    const pending = deferred<typeof lesson>();
    const supplied = { ...expectedLesson };
    const read = vi.fn<ContentClient['lessonPreview']>().mockReturnValue(pending.promise);
    const api = contentClientFixture({ lessonPreview: read });
    const failure = vi.fn();
    const view = render(lessonElement(api, supplied, failure));
    supplied.version = 2;
    view.rerender(lessonElement(api, { ...expectedLesson }, failure));
    expect(read).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(lesson));
    expect(screen.getByRole('button', { name: 'Create next version' })).toBeEnabled();
    expect(failure).not.toHaveBeenCalled();
});

it('ignores a stale lesson completion after its expected digest changed', async () => {
    const pending = deferred<typeof lesson>();
    const latest = { ...lesson, digest: 'b'.repeat(64) };
    const read = vi
        .fn<ContentClient['lessonPreview']>()
        .mockReturnValueOnce(pending.promise)
        .mockResolvedValue(latest);
    const api = contentClientFixture({ lessonPreview: read });
    const failure = vi.fn();
    const view = render(lessonElement(api, expectedLesson, failure));
    view.rerender(lessonElement(api, { ...expectedLesson, digest: latest.digest }, failure));
    await screen.findByRole('button', { name: 'Create next version' });
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(true);
    await act(async () => pending.resolve(lesson));
    expect(screen.getByRole('button', { name: 'Create next version' })).toBeEnabled();
    expect(failure).not.toHaveBeenCalled();
});

it('uses a replacement lesson API and ignores the aborted old response', async () => {
    const pending = deferred<typeof lesson>();
    const oldRead = vi.fn<ContentClient['lessonPreview']>().mockReturnValue(pending.promise);
    const nextRead = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(lesson);
    const failure = vi.fn();
    const view = render(
        lessonElement(contentClientFixture({ lessonPreview: oldRead }), expectedLesson, failure),
    );
    view.rerender(
        lessonElement(contentClientFixture({ lessonPreview: nextRead }), expectedLesson, failure),
    );
    await screen.findByRole('button', { name: 'Create next version' });
    expect(oldRead.mock.calls[0]?.[1]?.aborted).toBe(true);
    await act(async () => pending.resolve(lesson));
    expect(nextRead).toHaveBeenCalledOnce();
    expect(failure).not.toHaveBeenCalled();
});

it('routes a refreshed lesson failure to the current failure handler', async () => {
    const pending = deferred<typeof lesson>();
    const error = new Error('new lesson authority');
    const read = vi
        .fn<ContentClient['lessonPreview']>()
        .mockReturnValueOnce(pending.promise)
        .mockRejectedValue(error);
    const api = contentClientFixture({ lessonPreview: read });
    const previousFailure = vi.fn(),
        currentFailure = vi.fn();
    const view = render(lessonElement(api, expectedLesson, previousFailure));
    view.rerender(lessonElement(api, expectedLesson, currentFailure));
    await screen.findByRole('alert');
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(currentFailure).toHaveBeenCalledExactlyOnceWith(error);
    await act(async () => pending.reject(new Error('old failure')));
    expect(previousFailure).not.toHaveBeenCalled();
});
