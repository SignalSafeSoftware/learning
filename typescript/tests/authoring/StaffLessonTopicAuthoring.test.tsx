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
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        markdown,
        onChange,
        label,
    }: {
        markdown: string;
        onChange: (value: string) => void;
        label: string;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
import { advanceEditorWizard } from './editorWizardTest.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { zStaffLessonPublishWithTopicsInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { LessonPublicationForm } from '../../src/lessons/LessonPublicationForm.js';
import { LessonAuthor } from '../../src/lessons/LessonAuthor.js';
import { topic, manifest } from './staffLessonTopicFixture.js';
import { preview, json } from './staffLessonFixture.js';
afterEach(() => vi.restoreAllMocks());
function fill() {
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    for (const [label, value] of [
        ['Lesson key', 'verify'],
        ['Lesson title', 'Verify requests'],
        ['Categories', 'security'],
        ['Description', '# Exact body\n\nKeep text.  \n'],
    ] satisfies ReadonlyArray<readonly [string, string]>)
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
async function openSlides() {
    fireEvent.click(await screen.findByRole('tab', { name: 'Canvas' }));
}
function withTopics(fetcher: typeof fetch): typeof fetch {
    const authoring = withAuthoring(fetcher);
    return authoring;
}
function publishResponse(_path: RequestInfo | URL, options?: RequestInit) {
    const body = zStaffLessonPublishWithTopicsInput.parse(JSON.parse(String(options?.body)));
    return Promise.resolve(
        json({
            operation_id: '00000000-0000-0000-0000-000000000099',
            actor_id: '43001',
            release_id: body.release_id,
            lesson_id: body.lesson_id,
            version: body.version,
            digest: manifest.digest,
            action: 'publish',
            created_at: body.published_at,
        }),
    );
}
describe('staff topic-aware lesson authoring', () => {
    it('migrates topic text into slides while retaining immutable snapshots', async () => {
        const fetcher = vi.fn<typeof fetch>().mockImplementation(publishResponse);
        const onPublished = vi.fn();
        render(
            <LessonPublicationForm
                sourceTopics={[topic]}
                api={new StaffClient(withTopics(fetcher))}
                onPublished={onPublished}
                onFailure={vi.fn()}
                onBack={vi.fn()}
            />,
        );
        fill();
        await openSlides();
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review' }));
        await screen.findByRole('heading', { name: 'Review lesson' });
        expect(
            await screen.findByText(topic.name, { selector: '[aria-label="Slide canvas"] h2' }),
        ).toBeInTheDocument();
        expect(fetcher).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await screen.findByText(/submitted text and identities are frozen/);
        expect(fetcher.mock.calls[0]?.[0]).toBe('/api/lessons/with-topics/');
        expect(
            zStaffLessonPublishWithTopicsInput.parse(
                JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)),
            ).topics,
        ).toEqual([topic]);
        expect(onPublished).toHaveBeenCalledOnce();
    });
    it('retains topic identity, text and order through uncertain publication retry', async () => {
        const errors = vi.spyOn(console, 'error');
        const fetcher = vi
            .fn<typeof fetch>()
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockImplementationOnce(publishResponse);
        render(
            <LessonPublicationForm
                sourceTopics={[topic]}
                api={new StaffClient(withTopics(fetcher))}
                onPublished={vi.fn()}
                onFailure={vi.fn()}
                onBack={vi.fn()}
            />,
        );
        fill();
        await openSlides();
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review' }));
        await screen.findByRole('heading', { name: 'Review lesson' });
        fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
        await screen.findByText(/retry the exact submitted command/);
        expect(screen.getByRole('button', { name: 'Edit lesson draft' })).toBeDisabled();
        await act(async () =>
            fireEvent.click(screen.getByRole('button', { name: 'Retry same publication' })),
        );
        expect(fetcher.mock.calls[0]?.[1]?.body).toBe(fetcher.mock.calls[1]?.[1]?.body);
        expect(errors).not.toHaveBeenCalled();
    });
    it('copies the selected immutable manifest into a new version without losing topics', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(json(manifest));
        render(
            <LessonAuthor
                api={new StaffClient(withTopics(fetcher))}
                releaseId={preview.release_id}
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
        await screen.findByRole('heading', { name: 'Create a new lesson version' });
        fireEvent.click(await screen.findByRole('tab', { name: 'Settings' }));
        expect(screen.getByLabelText('Version')).toHaveValue('2');
        fireEvent.click(await screen.findByRole('tab', { name: 'Canvas' }));
        expect(
            await screen.findByText(topic.name, { selector: '[aria-label="Slide canvas"] h2' }),
        ).toBeInTheDocument();
        expect(screen.queryByLabelText('Version')).not.toBeInTheDocument();
        expect(fetcher.mock.calls[1]?.[0]).toBe(`/api/lessons/${preview.release_id}/topics/`);
    });
    it('blocks new-version drafts if their snapshot read fails', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockRejectedValueOnce(new TypeError('offline'));
        render(
            <LessonAuthor
                api={new StaffClient(withTopics(fetcher))}
                releaseId={preview.release_id}
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
        await screen.findByText(/Could not load the exact topic snapshots/);
        expect(screen.queryByLabelText('Lesson title')).not.toBeInTheDocument();
    });
    it('blocks a new version if snapshot identity disagrees with the displayed immutable release', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(json({ ...manifest, digest: 'b'.repeat(64) }));
        render(
            <LessonAuthor
                api={new StaffClient(withTopics(fetcher))}
                releaseId={preview.release_id}
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Create next version' }));
        await screen.findByText(/Could not load the exact topic snapshots/);
        expect(screen.queryByLabelText('Topic 1 identity')).not.toBeInTheDocument();
    });
});
