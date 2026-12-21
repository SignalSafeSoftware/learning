import { renderAuthoring as render } from './authoringRenderFixture.js';
vi.mock('../../src/authoring/CategoriesSelect.js', () => ({
    CategoriesSelect: ({
        value,
        onChange,
    }: {
        value: readonly string[];
        onChange: (value: string[]) => void;
    }) => (
        <select
            aria-label="Categories"
            multiple
            value={value}
            onChange={(event) =>
                onChange(Array.from(event.target.selectedOptions, (option) => option.value))
            }
        >
            <option value="">Select a category</option>
            <option value="security">Security</option>
            <option value="verification">Verification</option>
        </select>
    ),
}));
import { advanceEditorWizard } from './editorWizardTest.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { zStaffLessonPublishWithCategoriesInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { LessonAuthor } from '../../src/lessons/LessonAuthor.js';
import { LessonPublicationForm } from '../../src/lessons/LessonPublicationForm.js';
import { entry, preview, json } from './staffLessonFixture.js';

// Publication/recovery tests drive Markdown values; browser checks cover the rich editor UI.
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        disabled,
        onChange,
    }: {
        label: string;
        markdown: string;
        disabled?: boolean;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));

const PREFIX = '/api/lessons/';
function published(body: unknown) {
    const command = zStaffLessonPublishWithCategoriesInput.parse(body);
    return {
        operation_id: '00000000-0000-0000-0000-000000000099',
        actor_id: '43001',
        release_id: command.release_id,
        lesson_id: command.lesson_id,
        version: command.version,
        action: 'publish',
        digest: entry.digest,
        created_at: command.published_at,
    };
}
function publicationResponse(_path: RequestInfo | URL, options?: RequestInit) {
    return Promise.resolve(json(published(JSON.parse(String(options?.body)))));
}
function detailResponse(_path: RequestInfo | URL, options?: RequestInit) {
    const receipt = published(JSON.parse(String(options?.body)));
    return receipt;
}
function author(fetcher: typeof fetch, releaseId?: string, onFailure = vi.fn(), onBack = vi.fn()) {
    return {
        ...render(
            <LessonAuthor
                api={new StaffClient(withAuthoring(fetcher))}
                {...(releaseId === undefined ? {} : { releaseId })}
                onFailure={onFailure}
                onBack={onBack}
            />,
        ),
        onFailure,
        onBack,
    };
}
function fill() {
    for (const [label, value] of [
        ['Lesson key', 'verify'],
        ['Lesson title', 'Verify requests'],
        ['Categories', 'security'],
        ['Description', '# Authored body\n\nExact text.  \n'],
    ] satisfies ReadonlyArray<readonly [string, string]>)
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
async function review() {
    fill();
    advanceEditorWizard();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('heading', { name: 'Review lesson' });
}
function withdrawn() {
    return {
        ...published({
            category_snapshots: [],
            ...Object.fromEntries(
                Object.entries(preview).filter(
                    ([key]) => key !== 'digest' && key !== 'withdrawn_at',
                ),
            ),
        }),
        action: 'withdraw',
    };
}

describe('staff immutable lesson authoring', () => {
    beforeEach(() => {
        let next = 10;
        vi.spyOn(crypto, 'randomUUID').mockImplementation(
            () => `00000000-0000-0000-0000-${String(++next).padStart(12, '0')}`,
        );
    });
    afterEach(() => vi.restoreAllMocks());
    it('reviews safe text without publishing and focuses the confirmation heading', async () => {
        const fetcher = vi.fn<typeof fetch>();
        author(fetcher);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Add slide' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Edit lesson slides' })).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Add topic' })).not.toBeInTheDocument();
        fill();
        fireEvent.change(screen.getByLabelText('Description'), {
            target: {
                value: '# Safe lesson\n\n<script>window.injected=true</script>\n\n[unsafe](javascript:alert(1))',
            },
        });
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review' }));
        await screen.findByRole('heading', { name: 'Review lesson' });
        expect(screen.getByText(/# Safe lesson/)).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Review lesson' })).toHaveFocus();
        expect(document.querySelector('script')).toBeNull();
        expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
        expect(fetcher).not.toHaveBeenCalled();
    });
    it('allows editing before submission and regenerates the reviewed identity', async () => {
        author(vi.fn<typeof fetch>());
        await review();
        const initial = screen.getByText('Release identity').parentElement?.textContent;
        fireEvent.click(screen.getByRole('button', { name: 'Edit lesson draft' }));
        expect(screen.getByLabelText('Lesson title')).toHaveValue('Verify requests');
        fireEvent.change(screen.getByLabelText('Lesson title'), {
            target: { value: 'Changed title' },
        });
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review' }));
        await screen.findByRole('heading', { name: 'Review lesson' });
        expect(
            screen.getByRole('heading', { name: 'Changed title · Version 1' }),
        ).toBeInTheDocument();
        expect(screen.queryByText(initial ?? '')).not.toBeInTheDocument();
    });
    it('requires explicit publication and opens the exact confirmed release', async () => {
        let releaseId = '';
        let lessonId = '';
        const fetcher = vi
            .fn<typeof fetch>()
            .mockImplementationOnce(async (path, options) => {
                const value = detailResponse(path, options);
                releaseId = value.release_id;
                lessonId = value.lesson_id;
                return json(value);
            })
            .mockImplementationOnce(async () =>
                json({
                    ...preview,
                    release_id: releaseId,
                    lesson_id: lessonId,
                }),
            );
        author(fetcher);
        await review();
        expect(fetcher).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        expect(await screen.findByText(/Publication recorded by user 43001/)).toBeInTheDocument();
        await screen.findByRole('button', { name: 'Withdraw release' });
        expect(fetcher.mock.calls[1]?.[0]).toBe(PREFIX + releaseId + '/');
        const body = zStaffLessonPublishWithCategoriesInput.parse(
            JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)),
        );
        expect(body.content_json?.lesson.slides).toHaveLength(1);
        expect(body.description).toBe('# Authored body\n\nExact text.  \n');
        expect(body.estimated_minutes).toBeNull();
    });
    it('freezes all text, UUIDs and timestamps through an uncertain retry', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockImplementationOnce(publicationResponse)
            .mockResolvedValueOnce(json(preview));
        author(fetcher);
        await review();
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await screen.findByText(/retry the exact submitted command/);
        expect(screen.getByRole('button', { name: 'Edit lesson draft' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Retry same publication' }));
        await screen.findByText(/Publication recorded/);
        expect(fetcher.mock.calls[0]?.[1]?.body).toBe(fetcher.mock.calls[1]?.[1]?.body);
    });
    it('blocks conflicted publication and retains the command for inspection', async () => {
        author(
            vi
                .fn<typeof fetch>()
                .mockResolvedValue(json({ code: 'conflict', message: 'Conflict' }, 409)),
        );
        await review();
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await screen.findByText(/Publication conflicts with retained content/);
        expect(screen.getByRole('button', { name: 'Retry same publication' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Edit lesson draft' })).toBeDisabled();
        expect(screen.getByText('Release identity')).toBeInTheDocument();
    });
    it('retains the submitted command after a malformed receipt', async () => {
        author(vi.fn<typeof fetch>().mockResolvedValue(json({ release_id: entry.release_id })));
        await review();
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await screen.findByText(/retry the exact submitted command/);
        expect(screen.queryByText(/Publication recorded/)).not.toBeInTheDocument();
    });
    it('keeps invalid drafts local', () => {
        const fetcher = vi.fn<typeof fetch>();
        author(fetcher);
        fill();
        fireEvent.change(screen.getByLabelText('Estimated minutes'), { target: { value: '01' } });
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Check the required text');
        expect(fetcher).not.toHaveBeenCalled();
        expect(screen.getByLabelText('Estimated minutes')).toHaveValue('01');
    });
    it('creates a new version with the same logical lesson and copied exact text', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(
                json({
                    release_id: preview.release_id,
                    lesson_id: preview.lesson_id,
                    version: preview.version,
                    digest: preview.digest,
                    category_snapshots: [],
                }),
            )
            .mockImplementationOnce(publicationResponse)
            .mockResolvedValueOnce(json(preview));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
        await screen.findByRole('heading', { name: 'Create a new lesson version' });
        expect(screen.getByLabelText('Version')).toHaveValue('2');
        expect(screen.getByLabelText('Estimated minutes')).toHaveValue('0');
        expect(screen.queryByLabelText('Lesson Markdown')).not.toBeInTheDocument();
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review' }));
        await screen.findByRole('heading', { name: 'Review lesson' });
        expect(fetcher).toHaveBeenCalledTimes(2);
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await screen.findByText(/Publication recorded/);
        const body = zStaffLessonPublishWithCategoriesInput.parse(
            JSON.parse(String(fetcher.mock.calls[2]?.[1]?.body)),
        );
        expect(body.lesson_id).toBe(preview.lesson_id);
        expect(body.version).toBe(2);
        expect(body.release_id).not.toBe(preview.release_id);
        expect(body.content_json?.lesson.slides).toHaveLength(1);
        expect(body.content_markdown).toContain(preview.content_markdown);
        expect(
            Object.values(body.content_json?.content ?? {})
                .flatMap((slide) => slide.content)
                .some(
                    (block) =>
                        'text' in block.props && block.props.text === preview.content_markdown,
                ),
        ).toBe(true);
    });
    it('cancels a new version back to the original immutable release', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(
                json({
                    release_id: preview.release_id,
                    lesson_id: preview.lesson_id,
                    version: preview.version,
                    digest: preview.digest,
                    category_snapshots: [],
                }),
            )
            .mockResolvedValueOnce(json(preview));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
        await screen.findByRole('heading', { name: 'Create a new lesson version' });
        await screen.findByLabelText('Version');
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await screen.findByRole('button', { name: 'Create next version' });
        expect(fetcher.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
    });
    it('confirms withdrawal explicitly and preserves history after success', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockImplementationOnce(async (_path, options) => {
                const body: unknown = JSON.parse(String(options?.body));
                const parsed = await import('@signalsafe/learning-core/contracts/authoring/zod');
                parsed.zEmptyContentRequest.parse(body);
                return json(withdrawn());
            })
            .mockResolvedValueOnce(json({ ...preview, withdrawn_at: '2026-10-16T01:00:00Z' }));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw release' }));
        expect(fetcher).toHaveBeenCalledOnce();
        expect(screen.getByText(/cannot be reactivated/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
        await screen.findByText(/Withdrawal recorded by user 43001/);
        expect(await screen.findByRole('button', { name: 'Withdraw release' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
        expect(screen.getByRole('slider', { name: 'Slide time' })).toBeInTheDocument();
    });
    it('cancels an unsubmitted withdrawal without dispatch', async () => {
        const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => json(preview));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw release' }));
        fireEvent.click(screen.getByRole('button', { name: 'Cancel withdrawal' }));
        expect(fetcher).toHaveBeenCalledOnce();
        expect(screen.getByRole('button', { name: 'Withdraw release' })).toBeEnabled();
    });
    it('retries an uncertain withdrawal with its original operation identity', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockImplementationOnce(async (_path, options) => {
                const { zEmptyContentRequest } =
                    await import('@signalsafe/learning-core/contracts/authoring/zod');
                zEmptyContentRequest.parse(JSON.parse(String(options?.body)));
                return json(withdrawn());
            })
            .mockResolvedValueOnce(json({ ...preview, withdrawn_at: '2026-10-16T01:00:00Z' }));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw release' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
        await screen.findByText(/retry the same withdrawal/);
        expect(screen.getByRole('button', { name: 'Cancel withdrawal' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Reload release' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Retry same withdrawal' }));
        await screen.findByText(/Withdrawal recorded/);
        expect(fetcher.mock.calls[1]?.[1]?.body).toBe(fetcher.mock.calls[2]?.[1]?.body);
    });
    it('keeps a confirmed withdrawal when its follow-up read fails', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockImplementationOnce(async (_path, options) => {
                const { zEmptyContentRequest } =
                    await import('@signalsafe/learning-core/contracts/authoring/zod');
                zEmptyContentRequest.parse(JSON.parse(String(options?.body)));
                return json(withdrawn());
            })
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockResolvedValueOnce(json({ ...preview, withdrawn_at: '2026-10-16T01:00:00Z' }));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw release' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
        await screen.findByRole('alert');
        expect(screen.getByText(/Withdrawal recorded/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reload release' }));
        expect(await screen.findByRole('button', { name: 'Withdraw release' })).toBeDisabled();
        expect(fetcher.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(
            1,
        );
    });
    it('allows new versions of withdrawn content but disables re-withdrawal and overflow versions', async () => {
        author(
            vi
                .fn<typeof fetch>()
                .mockResolvedValue(
                    json({ ...preview, version: 2147483647, withdrawn_at: '2026-10-16T01:00:00Z' }),
                ),
            entry.release_id,
        );
        expect(await screen.findByRole('button', { name: 'Withdraw release' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Create next version' })).toBeDisabled();
    });
    it('does not interpret a failed read as an empty draft', async () => {
        author(vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline')), entry.release_id);
        await screen.findByRole('alert');
        expect(screen.queryByLabelText('Lesson title')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Withdraw release' })).not.toBeInTheDocument();
    });
    it('ignores a late publication response after unmount and aborts its request', async () => {
        let resolve: (value: Response) => void = () => {};
        const fetcher = vi.fn<typeof fetch>().mockImplementation(
            () =>
                new Promise((value) => {
                    resolve = value;
                }),
        );
        const onPublished = vi.fn();
        const view = render(
            <LessonPublicationForm
                api={new StaffClient(withAuthoring(fetcher))}
                onBack={vi.fn()}
                onFailure={vi.fn()}
                onPublished={onPublished}
            />,
        );
        await review();
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
        const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
        view.unmount();
        expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
        resolve(json(published(body)));
        await new Promise((value) => setTimeout(value, 0));
        expect(onPublished).not.toHaveBeenCalled();
    });
    it('ignores a late preview after leaving the release', async () => {
        let resolve: (value: Response) => void = () => {};
        const fetcher = vi.fn<typeof fetch>().mockImplementation(
            () =>
                new Promise((value) => {
                    resolve = value;
                }),
        );
        const view = author(fetcher, entry.release_id);
        view.unmount();
        expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
        resolve(json(preview));
        await new Promise((value) => setTimeout(value, 0));
        expect(view.onFailure).not.toHaveBeenCalled();
    });
    it.each(['lesson_id', 'version', 'digest'] as const)(
        'rejects a published body that disagrees with its retained receipt: %s',
        async (field) => {
            let detail = { ...preview };
            let finishRead: (response: Response) => void = () => {
                throw new Error('Release read has not initialized');
            };
            const readResponse = new Promise<Response>((resolve) => {
                finishRead = resolve;
            });
            const fetcher = vi
                .fn<typeof fetch>()
                .mockImplementationOnce(async (_path, options) => {
                    const receipt = published(JSON.parse(String(options?.body)));
                    detail = {
                        ...preview,
                        release_id: receipt.release_id,
                        lesson_id: receipt.lesson_id,
                        version: receipt.version,
                        digest: receipt.digest,
                    };
                    if (field === 'lesson_id') detail.lesson_id = entry.release_id;
                    if (field === 'version') detail.version += 1;
                    if (field === 'digest') detail.digest = 'b'.repeat(64);
                    return json(receipt);
                })
                .mockReturnValueOnce(readResponse);
            const view = author(fetcher);
            await review();
            fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
            await screen.findByText(/Publication recorded/);
            await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
            expect(screen.getByText('Loading release…')).toBeInTheDocument();
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
            await act(async () => {
                finishRead(json(detail));
                await readResponse;
            });
            await screen.findByRole('alert');
            expect(view.onFailure).toHaveBeenCalledTimes(1);
            expect(view.onFailure).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: 200,
                    code: 'invalid_response',
                    message: 'Invalid content response.',
                }),
            );
            expect(screen.getByText('Not loaded')).toBeInTheDocument();
            expect(
                screen.queryByRole('button', { name: 'Withdraw release' }),
            ).not.toBeInTheDocument();
            expect(screen.getByText(/Publication recorded/)).toBeInTheDocument();
        },
    );
    it('blocks conflicting withdrawal until a fresh release read', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(json({ code: 'conflict', message: 'Conflict' }, 409))
            .mockResolvedValueOnce(json(preview));
        author(fetcher, entry.release_id);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw release' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
        await screen.findByText(/Withdrawal conflicts/);
        expect(screen.getByRole('button', { name: 'Retry same withdrawal' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Reload release' }));
        expect(await screen.findByRole('button', { name: 'Withdraw release' })).toBeEnabled();
    });
});
