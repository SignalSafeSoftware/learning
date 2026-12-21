import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { FormEvent, ReactNode } from 'react';
import { LessonReviewHeading } from '../../src/lessons/editor/LessonReviewHeading.js';
import { LessonReviewActions } from '../../src/lessons/editor/LessonReviewActions.js';
import {
    LessonMetadataFields,
    type LessonMetadata,
} from '../../src/lessons/editor/LessonMetadataFields.js';
import { CopyComponentDialog } from '@signalsafe/slide-editor-react/CopyComponentDialog';
import { leaveLesson, LESSON_DEPARTURE_MESSAGE } from '../../src/lessons/editor/lessonDeparture.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
        disabled,
        toolbarEnd,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
        disabled?: boolean;
        toolbarEnd?: ReactNode;
    }) => (
        <>
            {toolbarEnd}
            <label>
                {label}
                <textarea
                    value={markdown}
                    disabled={disabled}
                    onChange={(event) => onChange(event.target.value)}
                />
            </label>
        </>
    ),
}));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it('focuses the review heading when the review view is mounted', () => {
    render(<LessonReviewHeading />);
    expect(screen.getByRole('heading', { name: 'Review lesson' })).toHaveFocus();
});
it('asks before leaving an unsaved draft and respects either answer', () => {
    const confirm = vi.spyOn(window, 'confirm'),
        leave = vi.fn();
    leaveLesson(false, leave);
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockReturnValue(false);
    leaveLesson(true, leave);
    expect(leave).toHaveBeenCalledTimes(1);
    confirm.mockReturnValue(true);
    leaveLesson(true, leave);
    expect(leave).toHaveBeenCalledTimes(2);
    expect(confirm).toHaveBeenCalledWith(LESSON_DEPARTURE_MESSAGE);
});
it('preserves retry/publication state while forwarding deliberate review and cancellation actions', () => {
    const publish = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault()),
        edit = vi.fn(),
        cancel = vi.fn();
    const view = render(
        <LessonReviewActions
            busy={false}
            attempted={false}
            publish={publish}
            edit={edit}
            cancel={cancel}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
    expect(publish).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson draft' }));
    expect(edit).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancel).toHaveBeenCalledOnce();
    view.rerender(
        <LessonReviewActions busy attempted publish={publish} edit={edit} cancel={cancel} />,
    );
    expect(screen.getByRole('button', { name: 'Publishing…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit lesson draft' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    view.rerender(
        <LessonReviewActions
            busy={false}
            attempted
            blocked
            publish={publish}
            edit={edit}
            cancel={cancel}
        />,
    );
    expect(screen.getByRole('button', { name: 'Retry same publication' })).toBeDisabled();
    view.rerender(
        <LessonReviewActions
            busy={false}
            attempted={false}
            unsaved
            publish={publish}
            edit={edit}
            cancel={cancel}
        />,
    );
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancel).toHaveBeenCalledOnce();
});
it('keeps incomplete metadata editable and adds catalogue/publication fields through their own slots', () => {
    const value: LessonMetadata = {
            key: 'draft',
            title: 'Title',
            category: 'General',
            short_takeaway: 'Remember',
            description: 'Unfinished **draft',
        },
        change = vi.fn();
    const view = render(
        <LessonMetadataFields value={value} onChange={change}>
            <p>Publication extras</p>
        </LessonMetadataFields>,
    );
    expect(screen.getByLabelText('Description')).toHaveValue(value.description);
    for (const [label, key] of [
        ['Lesson key', 'key'],
        ['Lesson title', 'title'],
        ['Category', 'category'],
        ['Short takeaway', 'short_takeaway'],
        ['Description', 'description'],
    ] as const) {
        const draft = key === 'description' ? 'Exact\ntext  ' : 'Edited ' + key;
        fireEvent.change(screen.getByLabelText(label), { target: { value: draft } });
        expect(change).toHaveBeenLastCalledWith(key, draft);
    }
    expect(screen.getByLabelText('Lesson title')).not.toBeRequired();
    view.rerender(
        <LessonMetadataFields
            value={value}
            onChange={change}
            publication
            disabled
            categoryEditor={<button>Choose categories</button>}
        />,
    );
    expect(screen.getByRole('button', { name: 'Choose categories' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Category')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Lesson title')).toBeRequired();
    expect(screen.getByLabelText('Short takeaway')).not.toBeRequired();
    expect(screen.getByLabelText('Description')).toBeDisabled();
    expect(screen.getByLabelText('Lesson title')).toHaveAttribute('maxlength', '200');
});
it('keeps a failed copy open, clears errors when choosing another destination and closes only after success', () => {
    const source = createSlideDocument().lesson.slides[0];
    if (!source) throw new Error('Missing source slide');
    const close = vi.fn(),
        copy = vi
            .fn<(id: string) => string | undefined>()
            .mockReturnValueOnce('Destination is full')
            .mockReturnValue(undefined);
    const view = render(
        <CopyComponentDialog
            slides={[source, { ...source, id: 'second', title: 'Second slide' }]}
            sourceId={source.id}
            onClose={close}
            onCopy={copy}
        />,
    );
    expect(screen.getByLabelText('Destination slide')).toHaveValue('second');
    fireEvent.click(screen.getByRole('button', { name: 'Copy component' }));
    expect(copy).toHaveBeenLastCalledWith('second');
    expect(screen.getByRole('alert')).toHaveTextContent('Destination is full');
    expect(close).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Destination slide'), { target: { value: '' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy component' }));
    expect(copy).toHaveBeenLastCalledWith('');
    expect(close).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledTimes(3);
    view.unmount();
    render(
        <CopyComponentDialog
            slides={[source]}
            sourceId={source.id}
            onClose={close}
            onCopy={copy}
        />,
    );
    expect(screen.getByLabelText('Destination slide')).toHaveValue('');
});
