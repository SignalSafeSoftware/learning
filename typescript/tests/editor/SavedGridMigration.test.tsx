import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { useLessonDraftSave } from '../../src/lessons/editor/useLessonDraftSave.js';
import { afterEach, expect, it, vi } from 'vitest';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import {
    createSlideDocument,
    migrateLessonDocumentGrids,
    slideDocumentStructureSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function savedLesson() {
    const document = createSlideDocument('', 'Authored lesson', [
        { name: 'My slide', description: 'Keep this description' },
        { name: 'My other slide', description: 'Keep this too' },
    ]);
    for (const slide of Object.values(document.content)) {
        const row = createBootstrapBlock('Group', 'row');
        row.props.cssClasses = 'row gx-lg-2';
        const col = createBootstrapBlock('Group', 'col', 'row');
        col.props.cssClasses = 'col-sm-6 col-lg-4';
        const wrapper = createBootstrapBlock('Group', 'wrapper', 'col');
        wrapper.props.cssClasses = 'my-wrapper';
        const text = createBootstrapBlock('Text', 'text', 'wrapper');
        text.props.text = 'My <strong>edited</strong> lesson';
        text.props.format = 'html';
        slide.content.push(row, col, wrapper, text);
    }
    return document;
}

it('upgrades every slide and preserves lesson metadata, simulator, timings and edited content', () => {
    const original = savedLesson();
    const snapshot = JSON.stringify(original);
    const result = migrateLessonDocumentGrids(original);
    expect(result.lesson).toBe(original.lesson);
    expect(result.simulator).toBe(original.simulator);
    for (const [id, slide] of Object.entries(result.content)) {
        const previous = original.content[id];
        if (!previous) throw new Error('Missing original slide');
        expect(slide.root).toBe(previous.root);
        expect(slide.content.find((block) => block.props.id === 'row')).toMatchObject({
            type: 'Row',
        });
        expect(slide.content.find((block) => block.props.id === 'col')).toMatchObject({
            type: 'Column',
            props: { smallWidth: 6, largeWidth: 4 },
        });
        for (const block of previous.content.filter(
            (block) => !['row', 'col'].includes(block.props.id),
        ))
            expect(slide.content.find((candidate) => candidate.props.id === block.props.id)).toBe(
                block,
            );
    }
    expect(slideDocumentStructureSchema.parse(result)).toEqual(result);
    expect(migrateLessonDocumentGrids(result)).toBe(result);
    expect(JSON.stringify(original)).toBe(snapshot);
});

it('submits the upgraded document through normal draft persistence on opening without reimport', () => {
    const original = savedLesson();
    const onChange = vi.fn();
    const view = render(
        <LessonDocumentEditor
            text={JSON.stringify(original)}
            onChange={onChange}
            properties={null}
        />,
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    const emitted: unknown = JSON.parse(onChange.mock.calls[0]?.[0] ?? 'null');
    const parsed = slideDocumentStructureSchema.parse(emitted);
    expect(
        Object.values(parsed.content).every((slide) =>
            slide.content.some((block) => block.type === 'Row'),
        ),
    ).toBe(true);
    view.rerender(
        <LessonDocumentEditor
            text={JSON.stringify(parsed)}
            onChange={onChange}
            properties={null}
        />,
    );
    expect(onChange).toHaveBeenCalledTimes(1);
});

it('does not write while disabled or replace malformed saved JSON', () => {
    const onChange = vi.fn();
    const view = render(
        <LessonDocumentEditor
            text={JSON.stringify(savedLesson())}
            onChange={onChange}
            properties={null}
            disabled
        />,
    );
    expect(onChange).not.toHaveBeenCalled();
    view.rerender(
        <LessonDocumentEditor text={'{unfinished'} onChange={onChange} properties={null} />,
    );
    expect(onChange).not.toHaveBeenCalled();
});

it('retains unfinished numeric draft text while migrating the surrounding grid', async () => {
    const original = savedLesson();
    const { replacePath } = await import('@signalsafe/content-editor-react/NumericDraftField');
    const raw = replacePath(original, ['lesson', 'slides', 0, 'durationMs'], 'still editing');
    const onChange = vi.fn();
    render(
        <LessonDocumentEditor text={JSON.stringify(raw)} onChange={onChange} properties={null} />,
    );
    const emitted: unknown = JSON.parse(onChange.mock.calls[0]?.[0] ?? 'null');
    expect(emitted).toMatchObject({
        lesson: {
            slides: [expect.objectContaining({ durationMs: 'still editing' }), expect.anything()],
        },
    });
});

it('autosaves the upgraded lesson through the existing draft store', async () => {
    vi.useFakeTimers();
    const initial = savedLesson();
    const save = vi.fn().mockResolvedValue({ draft_id: 'upgraded' });
    const store = {
        save,
        validate: (document: typeof initial) =>
            slideDocumentStructureSchema.safeParse(document).success,
        isRejected: () => false,
    };
    function Host() {
        const [document, setDocument] = useState(initial);
        useLessonDraftSave(store, document, true);
        return (
            <LessonDocumentEditor
                text={JSON.stringify(document)}
                onChange={(text) =>
                    setDocument(slideDocumentStructureSchema.parse(JSON.parse(text)))
                }
                properties={null}
            />
        );
    }
    render(<Host />);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(save).toHaveBeenCalledTimes(1);
    const persisted = slideDocumentStructureSchema.parse(save.mock.calls[0]?.[0]);
    expect(
        Object.values(persisted.content).every((slide) =>
            slide.content.some((block) => block.type === 'Row'),
        ),
    ).toBe(true);
    expect(persisted.lesson).toEqual(initial.lesson);
});
