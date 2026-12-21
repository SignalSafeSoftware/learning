import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderAuthoring as render } from './authoringRenderFixture.js';
import { StaffCourseStepEditor } from '../../src/courses/StaffCourseStepEditor.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from './contentClientFixture.js';
import { dependency, LESSON_RELEASE } from './staffCourseFixture.js';
function fixture() {
    const read = vi.fn<ContentClient['courseDependency']>().mockResolvedValue(dependency);
    const props = {
        api: contentClientFixture({ courseDependency: read }),
        onAdd: vi.fn(),
        onCancel: vi.fn(),
        onFailure: vi.fn(),
    };
    return { read, props };
}
function load() {
    fireEvent.change(screen.getByLabelText('Published release ID'), {
        target: { value: LESSON_RELEASE },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load published release' }));
}
it('reports a failed lookup and ignores a canceled transport result', async () => {
    const p = fixture(),
        error = new Error('offline');
    p.read.mockRejectedValueOnce(error);
    render(<StaffCourseStepEditor {...p.props} />);
    load();
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'The published release could not be loaded.',
    );
    expect(p.props.onFailure).toHaveBeenCalledWith(error);
    p.read.mockRejectedValueOnce(new DOMException('Cancelled', 'AbortError'));
    load();
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Load published release' })).toBeEnabled(),
    );
    expect(p.props.onFailure).toHaveBeenCalledOnce();
});
it.each([
    { ...dependency, step_type: 'practice_scenario' as const },
    {
        ...dependency,
        content: { ...dependency.content, release_id: '00000000-0000-0000-0000-000000000090' },
    },
])(
    'refuses to append a lookup whose kind or release does not match the current form',
    async (result) => {
        const p = fixture();
        p.read.mockResolvedValue(result);
        render(<StaffCourseStepEditor {...p.props} />);
        load();
        await screen.findByDisplayValue(dependency.name);
        fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
        expect(p.props.onAdd).not.toHaveBeenCalled();
    },
);
it('sends edited names and optional practice completion through the exact loaded reference', async () => {
    const p = fixture();
    p.read.mockResolvedValue({ ...dependency, step_type: 'practice_scenario' });
    render(<StaffCourseStepEditor {...p.props} />);
    fireEvent.change(screen.getByLabelText('Step type'), {
        target: { value: 'practice_scenario' },
    });
    load();
    await screen.findByDisplayValue(dependency.name);
    fireEvent.change(screen.getByLabelText('Step name'), {
        target: { value: 'Authored practice' },
    });
    fireEvent.change(screen.getByLabelText('Step description'), {
        target: { value: 'Exact guidance' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Required step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    expect(p.props.onAdd).toHaveBeenCalledWith(
        expect.objectContaining({
            step_type: 'practice_scenario',
            completion_mode: 'scenario',
            required: false,
            name: 'Authored practice',
            description: 'Exact guidance',
            content: dependency.content,
        }),
    );
});
it('retains its last supported step kind when a DOM selection has no supported option', async () => {
    const p = fixture();
    render(<StaffCourseStepEditor {...p.props} />);
    fireEvent.change(screen.getByLabelText('Step type'), { target: { value: '' } });
    load();
    await screen.findByDisplayValue(dependency.name);
    expect(p.read).toHaveBeenCalledWith('lesson', LESSON_RELEASE, expect.any(AbortSignal));
});
it('aborts an in-flight lookup before unmount and ignores its late rejection', async () => {
    const p = fixture();
    let reject: (error: Error) => void = () => {
        throw new Error('missing read');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise((_done, fail) => {
                reject = fail;
            }),
    );
    const view = render(<StaffCourseStepEditor {...p.props} />);
    load();
    const signal = p.read.mock.calls[0]?.[2];
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => reject(new Error('late')));
    expect(p.props.onFailure).not.toHaveBeenCalled();
});
