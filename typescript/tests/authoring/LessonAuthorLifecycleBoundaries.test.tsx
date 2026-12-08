import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { zStaffLessonPublicationReceipt } from '@signalsafe/learning-core/contracts/authoring/zod';
import { expect, it, vi } from 'vitest';
import type { ContentClient } from '../../src/authoring/client.js';
import { ContentHttpError } from '../../src/authoring/client.js';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import { LessonAuthor } from '../../src/lessons/LessonAuthor.js';
import { contentClientFixture } from './contentClientFixture.js';
import { preview } from './staffLessonFixture.js';
import { manifest, receipt } from './staffLessonTopicFixture.js';

// These typed child ports expose coordinator transitions; publication and release
// retain their separate actual HTTP/interaction suites.
vi.mock('../../src/lessons/LessonPublicationForm.js', () => ({
    LessonPublicationForm: ({
        source,
        sourceCategorySnapshots,
        onBack,
        onPublished,
    }: ComponentProps<
        typeof import('../../src/lessons/LessonPublicationForm.js').LessonPublicationForm
    >) => (
        <section aria-label="Lesson publication port">
            <output aria-label="Source release">{source?.release_id ?? 'new'}</output>
            <output aria-label="Source category_snapshots">
                {JSON.stringify(sourceCategorySnapshots ?? [])}
            </output>
            <button onClick={onBack}>Leave publication</button>
            <button onClick={() => onPublished(zStaffLessonPublicationReceipt.parse(receipt))}>
                Complete publication
            </button>
        </section>
    ),
}));
vi.mock('../../src/lessons/LessonRelease.js', () => ({
    LessonRelease: ({
        releaseId,
        notice,
        expected,
        onBack,
        onNewVersion,
    }: ComponentProps<typeof import('../../src/lessons/LessonRelease.js').LessonRelease>) => (
        <section aria-label="Lesson release port">
            <output aria-label="Release identity">{releaseId}</output>
            <output aria-label="Release notice">{notice}</output>
            <output aria-label="Expected receipt">{JSON.stringify(expected ?? null)}</output>
            <button onClick={onBack}>Leave release</button>
            <button onClick={() => onNewVersion(preview, manifest.category_snapshots)}>
                Create next version
            </button>
        </section>
    ),
}));

it('returns a new lesson draft through its host callback', () => {
    const back = vi.fn();
    render(<LessonAuthor api={contentClientFixture()} onBack={back} onFailure={vi.fn()} />);
    expect(screen.getByLabelText('Source release')).toHaveTextContent('new');
    expect(screen.getByLabelText('Source category_snapshots')).toHaveTextContent('[]');
    fireEvent.click(screen.getByRole('button', { name: 'Leave publication' }));
    expect(back).toHaveBeenCalledOnce();
});

it('retains publication receipt and notice when leaving a new-version draft for its prior release', () => {
    const back = vi.fn();
    render(<LessonAuthor api={contentClientFixture()} onBack={back} onFailure={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Complete publication' }));
    expect(screen.getByLabelText('Release identity')).toHaveTextContent(receipt.release_id);
    expect(screen.getByLabelText('Release notice')).toHaveTextContent(
        `Publication recorded by user ${receipt.actor_id}.`,
    );
    expect(
        zStaffLessonPublicationReceipt.parse(
            JSON.parse(screen.getByLabelText('Expected receipt').textContent ?? ''),
        ),
    ).toEqual(receipt);
    fireEvent.click(screen.getByRole('button', { name: 'Create next version' }));
    expect(screen.getByLabelText('Source release')).toHaveTextContent(preview.release_id);
    expect(screen.getByLabelText('Source category_snapshots').textContent).toBe(
        JSON.stringify(manifest.category_snapshots),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Leave publication' }));
    expect(
        zStaffLessonPublicationReceipt.parse(
            JSON.parse(screen.getByLabelText('Expected receipt').textContent ?? ''),
        ),
    ).toEqual(receipt);
    expect(back).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Leave release' }));
    expect(back).toHaveBeenCalledOnce();
});

it('opens an existing release without fetching edit inputs and delegates routed edits', () => {
    const edit = vi.fn();
    const navigation: ContentNavigation = {
        route: { kind: 'lesson', type: 'list' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: edit,
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => false,
    };
    const api = contentClientFixture();
    render(
        <StaffContentNavigationContext.Provider value={navigation}>
            <LessonAuthor
                api={api}
                releaseId={preview.release_id}
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />
        </StaffContentNavigationContext.Provider>,
    );
    expect(screen.getByLabelText('Expected receipt')).toHaveTextContent('null');
    expect(screen.getByLabelText('Release notice')).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Create next version' }));
    expect(edit).toHaveBeenCalledWith(preview.release_id);
    expect(
        screen.queryByRole('region', { name: 'Lesson publication port' }),
    ).not.toBeInTheDocument();
    expect(api.lessonPreview).not.toHaveBeenCalled();
    expect(api.lessonCategories).not.toHaveBeenCalled();
});

it('hands matching immutable lesson and topic snapshots to an edit and returns to its host', async () => {
    const read = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(preview);
    const category_snapshots = vi
        .fn<ContentClient['lessonCategories']>()
        .mockResolvedValue(manifest);
    const back = vi.fn(),
        failure = vi.fn();
    render(
        <LessonAuthor
            api={contentClientFixture({
                lessonPreview: read,
                lessonCategories: category_snapshots,
            })}
            releaseId={preview.release_id}
            editing
            onBack={back}
            onFailure={failure}
        />,
    );
    expect(await screen.findByLabelText('Source release')).toHaveTextContent(preview.release_id);
    expect(screen.getByLabelText('Source category_snapshots').textContent).toBe(
        JSON.stringify(manifest.category_snapshots),
    );
    expect(read).toHaveBeenCalledWith(preview.release_id, expect.any(AbortSignal));
    expect(category_snapshots).toHaveBeenCalledWith(preview.release_id, expect.any(AbortSignal));
    expect(failure).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Leave publication' }));
    expect(back).toHaveBeenCalledOnce();
});

it.each(['preview', 'manifest'] as const)(
    'reports a refused %s read and preserves the return action',
    async (rejected) => {
        const error = new Error(`Refused ${rejected}`),
            back = vi.fn(),
            failure = vi.fn();
        const read = vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(preview);
        const category_snapshots = vi
            .fn<ContentClient['lessonCategories']>()
            .mockResolvedValue(manifest);
        if (rejected === 'preview') read.mockRejectedValue(error);
        else category_snapshots.mockRejectedValue(error);
        render(
            <LessonAuthor
                api={contentClientFixture({
                    lessonPreview: read,
                    lessonCategories: category_snapshots,
                })}
                releaseId={preview.release_id}
                editing
                onBack={back}
                onFailure={failure}
            />,
        );
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Could not load lesson for editing.',
        );
        expect(failure).toHaveBeenCalledWith(error);
        fireEvent.click(screen.getByRole('button', { name: 'Back to lessons' }));
        expect(back).toHaveBeenCalledOnce();
    },
);

it('rejects a valid topic manifest belonging to a different immutable snapshot', async () => {
    const failure = vi.fn();
    render(
        <LessonAuthor
            api={contentClientFixture({
                lessonPreview: vi.fn<ContentClient['lessonPreview']>().mockResolvedValue(preview),
                lessonCategories: vi
                    .fn<ContentClient['lessonCategories']>()
                    .mockResolvedValue({ ...manifest, digest: 'b'.repeat(64) }),
            })}
            releaseId={preview.release_id}
            editing
            onBack={vi.fn()}
            onFailure={failure}
        />,
    );
    await screen.findByRole('alert');
    expect(failure).toHaveBeenCalledWith(expect.any(ContentHttpError));
    expect(failure).toHaveBeenCalledWith(expect.objectContaining({ code: 'invalid_response' }));
    expect(
        screen.queryByRole('region', { name: 'Lesson publication port' }),
    ).not.toBeInTheDocument();
});

it.each(['resolve', 'reject'] as const)(
    'ignores an edit read that will %s after leaving its loading state',
    async (settlement) => {
        let finish: ((value: typeof preview) => void) | undefined;
        let refuse: ((error: Error) => void) | undefined;
        let signal: AbortSignal | undefined;
        const failure = vi.fn(),
            back = vi.fn();
        const read = vi.fn<ContentClient['lessonPreview']>().mockImplementation((_id, active) => {
            signal = active;
            return new Promise((resolve, reject) => {
                finish = resolve;
                refuse = reject;
            });
        });
        const view = render(
            <LessonAuthor
                api={contentClientFixture({
                    lessonPreview: read,
                    lessonCategories: vi
                        .fn<ContentClient['lessonCategories']>()
                        .mockResolvedValue(manifest),
                })}
                releaseId={preview.release_id}
                editing
                onBack={back}
                onFailure={failure}
            />,
        );
        expect(screen.getByRole('status')).toHaveTextContent('Loading lesson…');
        fireEvent.click(screen.getByRole('button', { name: 'Back to lessons' }));
        expect(back).toHaveBeenCalledOnce();
        view.unmount();
        expect(signal?.aborted).toBe(true);
        await act(async () => {
            if (settlement === 'resolve') finish?.(preview);
            else refuse?.(new Error('Late refusal'));
        });
        expect(failure).not.toHaveBeenCalled();
    },
);

it('keeps a new draft available when edit mode has no release identity', () => {
    const api = contentClientFixture();
    render(<LessonAuthor api={api} editing onBack={vi.fn()} onFailure={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'Lesson publication port' })).toBeInTheDocument();
    expect(api.lessonPreview).not.toHaveBeenCalled();
    expect(api.lessonCategories).not.toHaveBeenCalled();
});
