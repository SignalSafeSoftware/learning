import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import { renderAuthoring as render } from './authoringRenderFixture.js';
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
import { advanceEditorWizard } from './editorWizardTest.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { StaffCourseAuthor } from '../../src/courses/StaffCourseAuthor.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { zStaffCoursePublish } from '@signalsafe/learning-core/contracts/authoring/zod';
import { preview as historicalPreview, receipt, json } from './staffCourseFixture.js';
afterEach(() => vi.restoreAllMocks());

const preview = {
    ...historicalPreview,
    baseline_scenario: {
        ...historicalPreview.steps[0],
        step_id: '00000000-0000-0000-0000-000000000091',
        step_type: 'baseline_test' as const,
        required: false,
    },
    final_scenario: {
        ...historicalPreview.steps[0],
        step_id: '00000000-0000-0000-0000-000000000092',
        step_type: 'final_test' as const,
        required: false,
        description: '',
    },
    steps: [{ ...historicalPreview.steps[0], description: '' }] satisfies [StaffCourseStep],
};

function courseApi(fetcher: typeof fetch) {
    const api = new StaffClient(withAuthoring(fetcher, receipt.actor_id));
    vi.spyOn(api, 'categories').mockResolvedValue({
        items: [{ id: '1', key: 'security', name: 'Security awareness', description: '' }],
        page: 0,
        pageSize: 100,
        total: 1,
        links: {
            first: '/api/categories/',
            self: '/api/categories/',
            last: '/api/categories/',
            next: null,
            previous: null,
        },
    });
    vi.spyOn(api, 'contentPage').mockResolvedValue({
        items: [],
        page: 0,
        pageSize: 100,
        total: 0,
    });
    return api;
}

describe('reviewed course authoring', () => {
    it.each([false, true])(
        'handles omitted empty publication fields with changed categories=%s',
        async (changed) => {
            const fetcher = vi.fn<typeof fetch>().mockImplementation((_path, options) => {
                const body = zStaffCoursePublish.parse(JSON.parse(String(options?.body)));
                return Promise.resolve(
                    json({ ...receipt, release_id: body.release_id, version: body.version }),
                );
            });
            const api = courseApi(fetcher);
            const freeze = api.freezeAuthoringDraft.bind(api);
            vi.spyOn(api, 'freezeAuthoringDraft').mockImplementation(async (...args) => {
                const record = await freeze(...args);
                if (record.command?.kind !== 'course_publish')
                    throw new Error('Expected course command');
                delete record.command.body.description;
                delete record.command.body.category;
                if (changed) record.command.body.categories = ['different'];
                return record;
            });
            const onPublished = vi.fn();
            render(
                <StaffCourseAuthor
                    api={api}
                    original={{ ...preview, description: '' }}
                    onCancel={vi.fn()}
                    onPublished={onPublished}
                    onFailure={vi.fn()}
                />,
            );
            await screen.findByRole('option', { name: 'Security awareness', hidden: true });
            fireEvent.change(screen.getByLabelText('Categories', { selector: 'select' }), {
                target: { value: 'security' },
            });
            fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
            fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
            if (changed) {
                await screen.findByText(
                    'Publication could not be confirmed. Your saved command can be recovered from this content page; retry sends the same publication.',
                );
                expect(fetcher).not.toHaveBeenCalled();
            } else {
                await waitFor(() => expect(onPublished).toHaveBeenCalledOnce());
                expect(fetcher).toHaveBeenCalledOnce();
            }
        },
    );

    it('requires explicit review and confirmation before publishing the exact cloned version', async () => {
        const fetcher = vi.fn<typeof fetch>().mockImplementation((_path, options) => {
            const body = zStaffCoursePublish.parse(JSON.parse(String(options?.body)));
            return Promise.resolve(
                json({
                    ...receipt,
                    operation_id: '00000000-0000-0000-0000-000000000099',
                    release_id: body.release_id,
                    version: body.version,
                }),
            );
        });
        const onPublished = vi.fn();
        render(
            <StaffCourseAuthor
                api={courseApi(fetcher)}
                original={preview}
                onCancel={vi.fn()}
                onPublished={onPublished}
                onFailure={vi.fn()}
            />,
        );
        expect(screen.getByRole('button', { name: 'Save course draft' }).closest('fieldset')).toBe(
            screen.getByRole('button', { name: 'Review course' }).closest('fieldset'),
        );
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add course step' })).toBeVisible();
        expect(screen.getByLabelText('Course version')).toHaveValue('2');
        await screen.findByRole('option', { name: 'Security awareness', hidden: true });
        fireEvent.change(screen.getByLabelText('Categories', { selector: 'select' }), {
            target: { value: 'security' },
        });
        fireEvent.change(screen.getByLabelText('Course name'), {
            target: { value: 'Next course' },
        });
        fireEvent.change(screen.getByLabelText('Description'), {
            target: {
                value: '**Verify independently**\n\n> Use a trusted contact.\n\n<script>window.descriptionInjected=true</script>',
            },
        });
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
        expect(screen.getByText('Verify independently', { selector: 'strong' })).toBeVisible();
        expect(screen.getByText('Use a trusted contact.').closest('blockquote')).toBeVisible();
        expect(fetcher).not.toHaveBeenCalled();
        expect(screen.getByText(/window.courseInjected/).textContent).toBe(
            preview.baseline_scenario.description,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
        await waitFor(() => expect(onPublished).toHaveBeenCalledOnce());
        const sent = zStaffCoursePublish.parse(
            JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)),
        );
        expect(sent.steps).toEqual(preview.steps);
        expect(sent.course_id).toBe(preview.course_id);
        expect(sent.name).toBe('Next course');
        expect(sent.categories).toEqual(['security']);
        expect(document.querySelector('script')).toBeNull();
    });
    it('saves categories and a Markdown description privately and restores them', async () => {
        const errors = vi.spyOn(console, 'error');
        const api = courseApi(vi.fn<typeof fetch>());
        const save = vi.spyOn(api, 'saveAuthoringDraft');
        const props = { api, onCancel: vi.fn(), onPublished: vi.fn(), onFailure: vi.fn() };
        const editor = render(
            <StaffCourseAuthor {...props} original={{ ...preview, category: 'retired-key' }} />,
        );
        await screen.findByRole('option', { name: 'Security awareness', hidden: true });
        expect(screen.getByLabelText('Categories', { selector: 'select' })).toHaveValue([
            'retired-key',
        ]);
        fireEvent.change(screen.getByLabelText('Categories', { selector: 'select' }), {
            target: { value: 'security' },
        });
        fireEvent.change(screen.getByLabelText('Description'), {
            target: { value: '# Course overview\n\n**Verify** requests.' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save course draft' }));
        await screen.findByText('Draft saved privately for your staff account.');
        expect(save.mock.calls[0]?.[1].document).toMatchObject({
            categories: ['security'],
            description: '# Course overview\n\n**Verify** requests.',
        });
        const pendingSave = save.mock.results[0];
        if (pendingSave?.type !== 'return') throw new Error('Draft save was not dispatched');
        const recovery = await pendingSave.value;
        editor.unmount();
        render(<StaffCourseAuthor {...props} recovery={recovery} />);
        await waitFor(() =>
            expect(screen.getByLabelText('Categories', { selector: 'select' })).toBeEnabled(),
        );
        expect(screen.getByLabelText('Description')).toHaveValue(
            '# Course overview\n\n**Verify** requests.',
        );
        expect(screen.getByLabelText('Categories', { selector: 'select' })).toHaveValue([
            'security',
        ]);
        expect(errors).not.toHaveBeenCalled();
    });
    it('freezes identities, timestamp, order and content after an uncertain failure', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockRejectedValue(new TypeError('Network unavailable'));
        render(
            <StaffCourseAuthor
                api={courseApi(fetcher)}
                original={preview}
                onCancel={vi.fn()}
                onPublished={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
        fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
        await screen.findByText(
            'Publication could not be confirmed. Your saved command can be recovered from this content page; retry sends the same publication.',
        );
        expect(screen.queryByRole('button', { name: 'Edit course' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retry publication' }));
        await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
        expect(fetcher.mock.calls[0]?.[1]?.body).toBe(fetcher.mock.calls[1]?.[1]?.body);
    });
    it('retains a rejected frozen command for catalogue reconciliation', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValue(
                json(
                    { code: 'conflict', message: 'Administration request could not be completed' },
                    409,
                ),
            );
        render(
            <StaffCourseAuthor
                api={courseApi(fetcher)}
                original={preview}
                onCancel={vi.fn()}
                onPublished={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
        fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
        await screen.findByText(
            'Publication could not be confirmed. Your saved command can be recovered from this content page; retry sends the same publication.',
        );
        expect(screen.queryByRole('button', { name: 'Edit course' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry publication' })).toBeEnabled();
    });
    it('does not publish an empty draft or invalid version', async () => {
        const errors = vi.spyOn(console, 'error');
        const fetcher = vi.fn<typeof fetch>();
        render(
            <StaffCourseAuthor
                api={courseApi(fetcher)}
                onCancel={vi.fn()}
                onPublished={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        await waitFor(() =>
            expect(screen.getByLabelText('Categories', { selector: 'select' })).toBeEnabled(),
        );
        advanceEditorWizard();
        fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Check the course');
        expect(screen.getByRole('alert')).toHaveFocus();
        expect(fetcher).not.toHaveBeenCalled();
        expect(errors).not.toHaveBeenCalled();
    });
});

it('removes either optional assessment without removing or renumbering learning steps', async () => {
    const api = courseApi(vi.fn<typeof fetch>());
    render(
        <StaffCourseAuthor
            api={api}
            original={preview}
            onCancel={vi.fn()}
            onPublished={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    expect(screen.getAllByRole('button', { name: /^Move .+ up$/ })).toHaveLength(
        preview.steps.length,
    );
    await waitFor(() =>
        expect(screen.getByLabelText('Baseline scenario', { selector: 'select' })).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText('Baseline scenario', { selector: 'select' }), {
        target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Final-test scenario', { selector: 'select' }), {
        target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    expect(screen.getByRole('button', { name: 'Publish reviewed course' })).toBeEnabled();
    expect(screen.getAllByText('None selected')).toHaveLength(2);
    expect(screen.getByText(preview.steps[0].name, { selector: 'strong' })).toBeVisible();
});
