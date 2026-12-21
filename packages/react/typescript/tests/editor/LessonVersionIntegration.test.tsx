import { slideButton, slideInspector } from '../shared/slideControls.js';
import { finishModalExit } from '../modalTransitions.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { pickerButton } from './pickerTesting.js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import {
    createSlideDocument,
    slideDocumentStructureSchema,
} from '../../src/lessons/editor/slideDocument.js';
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
// These tests cover document versions and structural insertion; rich text has its own suite.
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
    }: {
        label: string;
        markdown: string;
        onChange: (text: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
it('keeps root settings on v3 through subsequent canvas changes', () => {
    let latest = JSON.stringify(createSlideDocument());
    function Editor() {
        const [text, setText] = useState(latest);
        latest = text;
        return <LessonDocumentEditor text={text} onChange={setText} properties={null} />;
    }
    render(<Editor />);
    expect(slideDocumentStructureSchema.parse(JSON.parse(latest)).version).toBe(3);
    fireEvent.change(slideInspector().getByRole('combobox', { name: 'Slide padding' }), {
        target: { value: '2' },
    });
    let document = slideDocumentStructureSchema.parse(JSON.parse(latest));
    expect(document.version).toBe(3);
    const id = document.lesson.slides[0]!.id;
    expect(document.content[id]!.root.props.container).toMatchObject({ padding: 2 });
    fireEvent.change(slideInspector().getByRole('combobox', { name: 'Slide background' }), {
        target: { value: 'dark' },
    });
    fireEvent.change(slideInspector().getByRole('combobox', { name: 'Slide padding' }), {
        target: { value: '4' },
    });
    document = slideDocumentStructureSchema.parse(JSON.parse(latest));
    expect(document.version).toBe(3);
    expect(document.lesson.format).toBe('deliveryplus-slides-v3');
    expect(document.content[id]!.root.props.container).toMatchObject({
        padding: 4,
        background: 'dark',
    });
});

function mountDocument(initial = createSlideDocument()) {
    let latest = JSON.stringify(initial);
    function Editor() {
        const [text, setText] = useState(latest);
        latest = text;
        return <LessonDocumentEditor text={text} onChange={setText} properties={null} />;
    }
    render(<Editor />);
    return () => slideDocumentStructureSchema.parse(JSON.parse(latest));
}
it('inserts table captions before existing sections and prevents duplicate captions', async () => {
    // Table insertion is exercised by LessonBootstrapEditor; this case owns caption order.
    const initial = createSlideDocument();
    const [initialContent] = Object.values(initial.content);
    if (!initialContent) throw new Error('Missing slide content');
    initialContent.content = [
        createBootstrapBlock('Table', 'table'),
        createBootstrapBlock('TableHead', 'head', 'table'),
        createBootstrapBlock('TableBody', 'body', 'table'),
    ];
    const read = mountDocument(slideDocumentStructureSchema.parse(initial));
    fireEvent.click(slideButton('1. Table'));
    fireEvent.click(slideButton('Add element'));
    const dialog = screen.getByRole('dialog', { name: 'Add element' });
    fireEvent.click(pickerButton('Table caption', dialog));
    await finishModalExit(dialog);
    await waitFor(() =>
        expect(
            screen.queryByRole('dialog', { name: 'Add element', hidden: true }),
        ).not.toBeInTheDocument(),
    );
    const document = read(),
        content = Object.values(document.content)[0]!;
    const table = content.content.find((block) => block.type === 'Table');
    if (!table) throw new Error('Missing table');
    expect(
        content.content
            .filter((block) => block.props.parentId === table.props.id)
            .map((block) => block.type),
    ).toEqual(['TableCaption', 'TableHead', 'TableBody']);
    fireEvent.click(slideButton('Add element'));
    expect(pickerButton('Table caption')).toBeDisabled();
});
it('preserves nested relationships while omitting the parent component inspector', async () => {
    const original = createSlideDocument(),
        id = original.lesson.slides[0]!.id;
    const read = mountDocument(
        slideDocumentStructureSchema.parse({
            ...original,
            content: {
                [id]: {
                    ...original.content[id],
                    content: [
                        { type: 'Row', props: { id: 'outer', gap: 3, alignment: 'stretch' } },
                        {
                            type: 'Column',
                            props: { id: 'column', parentId: 'outer', width: 12, mobileWidth: 12 },
                        },
                        { type: 'Row', props: { id: 'moving', gap: 2, alignment: 'start' } },
                        {
                            type: 'Column',
                            props: { id: 'child', parentId: 'moving', width: 12, mobileWidth: 12 },
                        },
                        {
                            type: 'Paragraph',
                            props: { id: 'text', parentId: 'child', text: 'Preserved' },
                        },
                    ],
                },
            },
        }),
    );
    await act(async () => {
        fireEvent.click(slideButton('3. Row'));
    });
    expect(screen.queryByRole('combobox', { name: 'Container' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Parent component')).not.toBeInTheDocument();
    const document = read();
    expect(document.version).toBe(3);
    expect(
        document.content[id]!.content.find((block) => block.props.id === 'moving')?.props.parentId,
    ).toBeUndefined();
    expect(
        document.content[id]!.content.find((block) => block.props.id === 'text')?.props,
    ).toMatchObject({ parentId: 'child', text: 'Preserved' });
});
