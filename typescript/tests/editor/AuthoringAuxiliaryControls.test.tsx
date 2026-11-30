import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { FormEvent, ReactNode } from 'react';
import { ContentKeyboardHelp } from '@signalsafe/content-editor-react/ContentKeyboardHelp';
import { LessonReviewHeading } from '../../src/lessons/editor/LessonReviewHeading.js';
import { LessonReviewActions } from '../../src/lessons/editor/LessonReviewActions.js';
import {
    LessonMetadataFields,
    type LessonMetadata,
} from '../../src/lessons/editor/LessonMetadataFields.js';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { CopyComponentDialog } from '@signalsafe/slide-editor-react/CopyComponentDialog';
import { SpacingEditor } from '@signalsafe/content-editor-react/SpacingEditor';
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

it('opens shortcut help and closes it from both modal actions', async () => {
    render(
        <ContentKeyboardHelp>
            <p>Resize adjacent columns</p>
        </ContentKeyboardHelp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Resize adjacent columns');
    const close = within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' });
    fireEvent.click(
        close[close.length - 1] ??
            (() => {
                throw new Error('Missing modal footer');
            })(),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    fireEvent.click(
        within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' })[0] ??
            (() => {
                throw new Error('Missing modal close');
            })(),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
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
            description: 'Description',
        },
        change = vi.fn();
    const view = render(
        <LessonMetadataFields value={value} onChange={change}>
            <p>Publication extras</p>
        </LessonMetadataFields>,
    );
    for (const [label, key] of [
        ['Lesson key', 'key'],
        ['Lesson title', 'title'],
        ['Category', 'category'],
        ['Short takeaway', 'short_takeaway'],
        ['Description', 'description'],
    ] as const) {
        fireEvent.change(screen.getByLabelText(label), { target: { value: 'Edited ' + key } });
        expect(change).toHaveBeenLastCalledWith(key, 'Edited ' + key);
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
it('forwards the slide text editor boundary without rewriting draft Markdown', () => {
    const change = vi.fn();
    render(<MarkdownEditor label="Text" markdown="Unfinished **draft" onChange={change} />);
    expect(screen.getByLabelText('Text')).toHaveValue('Unfinished **draft');
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Exact\ntext  ' } });
    expect(change).toHaveBeenCalledWith('Exact\ntext  ');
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
it('rejects incomplete spacing, commits only valid values, and lets Escape discard a local draft', () => {
    const change = vi.fn(),
        block = { props: { id: 'spacing' } };
    const view = render(<SpacingEditor block={block} onChange={change} />);
    const margin = screen.getByLabelText('Margin');
    fireEvent.blur(margin);
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(margin, { target: { value: '' } });
    fireEvent.blur(margin);
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(margin, { target: { value: 'bogus' } });
    fireEvent.keyDown(margin, { key: 'Enter' });
    expect(margin).toHaveAttribute('aria-invalid', 'true');
    fireEvent.keyDown(margin, { key: 'Escape' });
    expect(margin).toHaveValue('');
    fireEvent.change(margin, { target: { value: '1 2' } });
    fireEvent.keyDown(margin, { key: 'Enter' });
    expect(change).toHaveBeenCalledWith({
        marginTop: 1,
        marginEnd: 2,
        marginBottom: 1,
        marginStart: 2,
    });
    fireEvent.change(screen.getByLabelText('Padding'), { target: { value: '2' } });
    fireEvent.blur(screen.getByLabelText('Padding'));
    expect(change).toHaveBeenLastCalledWith({
        paddingTop: 2,
        paddingEnd: 2,
        paddingBottom: 2,
        paddingStart: 2,
    });
    fireEvent.change(margin, { target: { value: 'stale draft' } });
    const externalBlock = {
        props: { id: 'spacing', marginTop: 3, marginEnd: 3, marginBottom: 3, marginStart: 3 },
    };
    view.rerender(<SpacingEditor block={externalBlock} onChange={change} />);
    expect(screen.getByLabelText('Margin')).toHaveValue('3');
});
