import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StaffCourseAuthor } from '../../src/courses/StaffCourseAuthor.js';
import { AuthoringHostContext, type AuthoringHost } from '../../src/authoring/AuthoringHost.js';
import { coursePorts } from './coursePortsFixture.js';
import { preview } from './staffCourseFixture.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
        disabled,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
        disabled?: boolean;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
afterEach(cleanup);
const host: AuthoringHost = {
    location: { pathname: '/courses/new/edit/properties', search: '', hash: '' },
    navigate: vi.fn(),
    renderLink: (_path, children) => children,
    renderUnsavedChanges: ({ dirty }) => <output aria-label="Dirty course">{String(dirty)}</output>,
};

it('saves changed course UI values privately, then publishes only the review frozen through ports', async () => {
    const p = coursePorts(),
        published = vi.fn(),
        failure = vi.fn();
    render(
        <AuthoringHostContext.Provider value={host}>
            <StaffCourseAuthor
                api={p.api}
                original={preview}
                onCancel={vi.fn()}
                onPublished={published}
                onFailure={failure}
            />
        </AuthoringHostContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText('Course name'), {
        target: { value: 'Reviewed portable course' },
    });
    expect(screen.getByLabelText('Dirty course')).toHaveTextContent('true');
    fireEvent.click(screen.getByRole('button', { name: 'Save course draft' }));
    await screen.findByText('Draft saved privately for your staff account.');
    expect(screen.getByLabelText('Dirty course')).toHaveTextContent('false');
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    await screen.findByRole('heading', { name: 'Reviewed portable course' });
    expect(p.execute).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
    await waitFor(() => expect(published).toHaveBeenCalledOnce());
    expect(p.freeze.mock.calls[0]?.[1].command.kind).toBe('course_publish');
    expect(p.execute).toHaveBeenCalledOnce();
    expect(failure).not.toHaveBeenCalled();
});
it('keeps an uncertain publication review and retries against the same retained command', async () => {
    const p = coursePorts(),
        failure = vi.fn(),
        published = vi.fn();
    p.execute.mockRejectedValueOnce(new TypeError('lost reply'));
    render(
        <AuthoringHostContext.Provider value={host}>
            <StaffCourseAuthor
                api={p.api}
                original={preview}
                onCancel={vi.fn()}
                onPublished={published}
                onFailure={failure}
            />
        </AuthoringHostContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
    await screen.findByText(/Publication could not be confirmed/);
    expect(screen.queryByRole('button', { name: 'Edit course' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry publication' }));
    await waitFor(() => expect(published).toHaveBeenCalledOnce());
    expect(p.freeze).toHaveBeenCalledOnce();
    expect(p.read).toHaveBeenCalledOnce();
    expect(failure).toHaveBeenCalledOnce();
});
