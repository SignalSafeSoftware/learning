import { renderAuthoring as render } from './authoringRenderFixture.js';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { StaffCourseStepEditor } from '../../src/courses/StaffCourseStepEditor.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { dependency, LESSON_RELEASE, json } from './staffCourseFixture.js';

describe('verified course step references', () => {
    it('loads a server-owned reference and adds exact content without editable digest fields', async () => {
        const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(dependency));
        const onAdd = vi.fn();
        render(
            <StaffCourseStepEditor
                api={new StaffClient(fetcher)}
                onAdd={onAdd}
                onCancel={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.change(screen.getByLabelText('Published release ID'), {
            target: { value: LESSON_RELEASE },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Load published release' }));
        await screen.findByDisplayValue(dependency.name);
        fireEvent.change(screen.getByLabelText('Step description'), {
            target: { value: 'Exact text  \n' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
        expect(onAdd).toHaveBeenCalledWith(
            expect.objectContaining({
                name: dependency.name,
                description: 'Exact text  \n',
                required: true,
                content: dependency.content,
            }),
        );
        expect(screen.queryByLabelText('Digest')).not.toBeInTheDocument();
    });
    it('does not add withdrawn or mismatched content', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValue(json({ ...dependency, withdrawn_at: '2026-10-16T00:00:00Z' }));
        const onAdd = vi.fn();
        render(
            <StaffCourseStepEditor
                api={new StaffClient(fetcher)}
                onAdd={onAdd}
                onCancel={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.change(screen.getByLabelText('Published release ID'), {
            target: { value: LESSON_RELEASE },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Load published release' }));
        await screen.findByText(
            'This release has been withdrawn. Choose another published version.',
        );
        expect(screen.queryByRole('button', { name: 'Add step' })).not.toBeInTheDocument();
        expect(onAdd).not.toHaveBeenCalled();
    });
    it('clears a prior reference immediately when its identity or kind changes', async () => {
        const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(dependency));
        render(
            <StaffCourseStepEditor
                api={new StaffClient(fetcher)}
                onAdd={vi.fn()}
                onCancel={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.change(screen.getByLabelText('Published release ID'), {
            target: { value: LESSON_RELEASE },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Load published release' }));
        await screen.findByDisplayValue(dependency.name);
        fireEvent.change(screen.getByLabelText('Step type'), {
            target: { value: 'practice_scenario' },
        });
        expect(screen.queryByRole('button', { name: 'Add step' })).not.toBeInTheDocument();
    });
    it('ignores a late lookup response after source editing', async () => {
        let resolve: ((value: Response) => void) | undefined;
        const fetcher = vi.fn<typeof fetch>().mockImplementation(
            () =>
                new Promise<Response>((done) => {
                    resolve = done;
                }),
        );
        render(
            <StaffCourseStepEditor
                api={new StaffClient(fetcher)}
                onAdd={vi.fn()}
                onCancel={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.change(screen.getByLabelText('Published release ID'), {
            target: { value: LESSON_RELEASE },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Load published release' }));
        fireEvent.change(screen.getByLabelText('Published release ID'), {
            target: { value: 'other' },
        });
        resolve?.(json(dependency));
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Load published release' })).toBeEnabled(),
        );
        expect(screen.queryByRole('button', { name: 'Add step' })).not.toBeInTheDocument();
    });
});
