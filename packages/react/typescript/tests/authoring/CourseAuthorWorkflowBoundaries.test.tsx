import { runInNewContext } from 'node:vm';
import * as courseModels from '@signalsafe/learning-core/content/courseDraft';
import { StrictMode, type ComponentProps } from 'react';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderAuthoring as render } from './authoringRenderFixture.js';
import { StaffCourseAuthor } from '../../src/courses/StaffCourseAuthor.js';
import { CourseStepType } from '../../src/courses/CourseStepType.js';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import { coursePorts } from './coursePortsFixture.js';
import { preview } from './staffCourseFixture.js';
import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
const SECOND = '00000000-0000-0000-0000-000000000070';
const ADDED = '00000000-0000-0000-0000-000000000071';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
vi.mock('../../src/authoring/CategoriesSelect.js', () => ({
    CategoriesSelect: (
        props: ComponentProps<
            typeof import('../../src/authoring/CategoriesSelect.js').CategoriesSelect
        >,
    ) => (
        <select
            id={props.id}
            multiple
            value={[...props.value]}
            onChange={(event) =>
                props.onChange(Array.from(event.target.selectedOptions, (item) => item.value))
            }
        >
            <option value="security">Security</option>
            <option value="verification">Verification</option>
        </select>
    ),
}));
vi.mock('../../src/courses/CourseScenarioSelect.js', () => ({
    CourseScenarioSelect: (
        props: ComponentProps<
            typeof import('../../src/courses/CourseScenarioSelect.js').CourseScenarioSelect
        >,
    ) => (
        <>
            <button
                onClick={() =>
                    props.onChange({
                        ...preview.steps[0],
                        step_id:
                            props.kind === 'baseline_test'
                                ? '00000000-0000-0000-0000-000000000091'
                                : '00000000-0000-0000-0000-000000000092',
                        step_type: props.kind,
                        required: false,
                        completion_mode: 'scenario',
                        name: props.label,
                    })
                }
            >
                Choose {props.label}
            </button>
            <button onClick={() => props.onChange(null)}>Clear {props.label}</button>
        </>
    ),
}));
vi.mock('../../src/courses/StaffCourseStepEditor.js', () => ({
    StaffCourseStepEditor: (
        props: ComponentProps<
            typeof import('../../src/courses/StaffCourseStepEditor.js').StaffCourseStepEditor
        >,
    ) => (
        <>
            <button
                onClick={() =>
                    props.onAdd({ ...preview.steps[0], step_id: ADDED, name: 'Appended lesson' })
                }
            >
                Append authored step
            </button>
            <button
                onClick={() =>
                    props.onAdd({
                        ...preview.steps[0],
                        step_id: SECOND,
                        name: 'Repeated identity',
                        order: 32767,
                    })
                }
            >
                Append after maximum order
            </button>
            <button onClick={props.onCancel}>Cancel step</button>
        </>
    ),
}));
function navigation(): ContentNavigation {
    return {
        route: { type: 'new', kind: 'course', page: 'properties' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => false,
    };
}
function props() {
    const p = coursePorts();
    return {
        ...p,
        props: {
            api: p.api,
            original: preview,
            onCancel: vi.fn(),
            onPublished: vi.fn(),
            onFailure: vi.fn(),
        },
    };
}
it('edits course details, optional assessments and ordered lessons through the existing child contracts', async () => {
    const p = props();
    const second: StaffCourseStep = {
        ...preview.steps[0],
        step_id: SECOND,
        order: 1,
        name: 'Second lesson',
    };
    render(
        <StaffCourseAuthor
            {...p.props}
            original={{ ...preview, steps: [...preview.steps, second] }}
        />,
    );
    fireEvent.change(screen.getByLabelText('Course name'), { target: { value: 'Edited course' } });
    fireEvent.change(screen.getByLabelText('Course version'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: '# New overview' } });
    fireEvent.change(screen.getByLabelText('Categories'), { target: { value: 'verification' } });
    fireEvent.click(screen.getByRole('button', { name: 'Choose Baseline scenario' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose Final-test scenario' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear Baseline scenario' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move Verify requests down' }));
    const editor = screen.getByRole('region', { name: 'Course authoring' });
    expect(within(editor).getAllByRole('listitem')[0]).toHaveTextContent('Second lesson');
    fireEvent.click(screen.getByRole('button', { name: 'Move Verify requests up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Second lesson' }));
    expect(screen.queryByRole('button', { name: 'Remove Second lesson' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add course step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add course step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Append authored step' }));
    expect(screen.getByRole('button', { name: 'Remove Appended lesson' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    expect(screen.getByRole('heading', { name: 'Edited course' })).toBeVisible();
    expect(screen.getByText('Course version 5')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Edit course' }));
    expect(screen.getByLabelText('Course name')).toHaveValue('Edited course');
    expect(screen.getByLabelText('Course version')).toHaveValue('5');
});
it('reports a failed private save and prevents same-tick duplicate save dispatch', async () => {
    const p = props(),
        error = new Error('offline');
    p.save.mockRejectedValueOnce(error);
    render(<StaffCourseAuthor {...p.props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save course draft' }));
    await screen.findByText(
        'The draft could not be confirmed. Retry the same save before leaving.',
    );
    expect(p.props.onFailure).toHaveBeenCalledWith(error);
    const save = screen.getByRole('button', { name: 'Save course draft' });
    act(() => {
        save.click();
        save.click();
    });
    await screen.findByText('Draft saved privately for your staff account.');
    expect(p.save).toHaveBeenCalledTimes(2);
});
it('serializes a reviewed publication and routes successful receipt through the owning navigation provider', async () => {
    const p = props(),
        nav = navigation();
    render(
        <StaffContentNavigationContext.Provider value={nav}>
            <StaffCourseAuthor {...p.props} />
        </StaffContentNavigationContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    const publish = screen.getByRole('button', { name: 'Publish reviewed course' });
    act(() => {
        publish.click();
        publish.click();
    });
    await waitFor(() => expect(nav.previewRelease).toHaveBeenCalledOnce());
    expect(nav.allowDeparture).toHaveBeenCalledOnce();
    expect(p.props.onPublished).not.toHaveBeenCalled();
    expect(p.execute).toHaveBeenCalledOnce();
});
it('does not report successful publication when execution returns an unresolved retained command', async () => {
    const p = props();
    p.execute.mockImplementationOnce(async () => {
        const result = p.freeze.mock.results[0];
        if (result?.type !== 'return') throw new Error('Missing retained command');
        return result.value;
    });
    render(<StaffCourseAuthor {...p.props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'Publication could not be confirmed.',
    );
    expect(p.props.onPublished).not.toHaveBeenCalled();
    expect(p.props.onFailure).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Missing course publication receipt.' }),
    );
});
it('does not show a publication error for a canceled transport operation', async () => {
    const p = props();
    p.execute.mockRejectedValueOnce(new DOMException('Canceled', 'AbortError'));
    render(<StaffCourseAuthor {...p.props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Retry publication' })).toBeEnabled(),
    );
    expect(p.props.onFailure).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('explains a retained course whose maximum order must be normalized before appending', () => {
    const p = props();
    render(
        <StaffCourseAuthor
            {...p.props}
            original={{ ...preview, steps: [{ ...preview.steps[0], order: 32767 }] }}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add course step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Append authored step' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
        'Reorder the existing steps before adding another step.',
    );
    expect(
        screen.queryByRole('button', { name: 'Remove Appended lesson' }),
    ).not.toBeInTheDocument();
});
it('keeps a readable label for a retained unknown activity type', () => {
    render(<CourseStepType type="future_activity" />);
    expect(screen.getByText('future activity')).toBeVisible();
    expect(document.querySelector('.bi-list-ol')).not.toBeNull();
});

it('resumes an older retained review with omitted empty description and assessment defaults', async () => {
    const p = props();
    p.execute.mockRejectedValueOnce(new TypeError('lost reply'));
    const first = render(<StaffCourseAuthor {...p.props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
    await screen.findByRole('alert');
    const frozen = p.freeze.mock.results[0];
    if (frozen?.type !== 'return') throw new Error('Missing frozen review');
    const retained = await frozen.value;
    if (retained.command?.kind !== 'course_publish' || retained.document.kind !== 'course')
        throw new Error('Expected retained course');
    const { baseline_scenario: _baseline, final_scenario: _final, ...body } = retained.command.body;
    const { description: _description, ...document } = retained.document;
    first.unmount();
    render(
        <StaffCourseAuthor
            {...p.props}
            recovery={{ ...retained, document, command: { kind: 'course_publish', body } }}
        />,
    );
    expect(screen.getByRole('button', { name: 'Retry publication' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Retry publication' }));
    await waitFor(() => expect(p.props.onPublished).toHaveBeenCalledOnce());
    expect(p.freeze).toHaveBeenCalledOnce();
});
it('does not invoke navigation or publication callbacks after leaving during execution', async () => {
    const p = props(),
        base = p.execute.getMockImplementation();
    if (!base) throw new Error('Expected execute fixture');
    let resume: () => void = () => {
        throw new Error('Missing pause');
    };
    const pause = new Promise<void>((resolve) => {
        resume = resolve;
    });
    p.execute.mockImplementationOnce(async (...args) => {
        await pause;
        return base(...args);
    });
    const view = render(<StaffCourseAuthor {...p.props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed course' }));
    await waitFor(() => expect(p.execute).toHaveBeenCalledOnce());
    const signal = p.execute.mock.calls[0]?.[2];
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => resume());
    expect(p.props.onPublished).not.toHaveBeenCalled();
    expect(p.props.onFailure).not.toHaveBeenCalled();
});
it('keeps stable recovery guidance for SDK errors from another JavaScript realm', () => {
    const foreignError: unknown = runInNewContext('new Error("foreign SDK failure")');
    const review = vi.spyOn(courseModels, 'prepareCoursePublication').mockImplementationOnce(() => {
        throw foreignError;
    });
    const p = props();
    try {
        render(<StaffCourseAuthor {...p.props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Check the course fields.');
    } finally {
        review.mockRestore();
    }
    const append = vi.spyOn(courseModels, 'appendCourseStep').mockImplementationOnce(() => {
        throw foreignError;
    });
    try {
        fireEvent.click(screen.getByRole('button', { name: 'Add course step' }));
        fireEvent.click(screen.getByRole('button', { name: 'Append authored step' }));
        expect(screen.getByRole('alert')).toHaveTextContent('The step could not be added.');
    } finally {
        append.mockRestore();
    }
});

it('ignores a late private course-save failure after its editor unmounts', async () => {
    const p = props();
    let reject: (error: Error) => void = () => {
        throw new Error('Missing course save');
    };
    p.save.mockImplementationOnce(
        () =>
            new Promise((_done, fail) => {
                reject = fail;
            }),
    );
    const view = render(<StaffCourseAuthor {...p.props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save course draft' }));
    expect(p.save).toHaveBeenCalledOnce();
    view.unmount();
    await act(async () => reject(new Error('late course failure')));
    expect(p.props.onFailure).not.toHaveBeenCalled();
});

it('finishes a durable course save without navigating after its editor unmounts', async () => {
    const p = props(),
        nav = navigation(),
        base = p.save.getMockImplementation();
    if (!base) throw new Error('Expected course save fixture');
    let resume: () => void = () => {
        throw new Error('Missing course save');
    };
    const pause = new Promise<void>((done) => {
        resume = done;
    });
    p.save.mockImplementationOnce(async (...args) => {
        await pause;
        return base(...args);
    });
    const view = render(
        <StaffContentNavigationContext.Provider value={nav}>
            <StaffCourseAuthor {...p.props} />
        </StaffContentNavigationContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save course draft' }));
    expect(p.save).toHaveBeenCalledOnce();
    view.unmount();
    await act(async () => resume());
    expect(nav.savedDraft).not.toHaveBeenCalled();
    expect(p.props.onFailure).not.toHaveBeenCalled();
    expect(p.props.onPublished).not.toHaveBeenCalled();
});

it('keeps course saves active after StrictMode lifetime replay', async () => {
    const p = props();
    render(
        <StrictMode>
            <StaffCourseAuthor {...p.props} />
        </StrictMode>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save course draft' }));
    expect(await screen.findByText('Draft saved privately for your staff account.')).toBeVisible();
    expect(p.save).toHaveBeenCalledOnce();
    expect(p.props.onFailure).not.toHaveBeenCalled();
});
