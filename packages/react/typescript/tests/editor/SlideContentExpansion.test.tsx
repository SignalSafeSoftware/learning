import { slideButton } from '../shared/slideControls.js';
import { pickerButton } from './pickerTesting.js';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { BootstrapBlockRenderer } from '@signalsafe/content-editor-react/BootstrapBlockRenderer';
import {
    BOOTSTRAP_BLOCK_TYPES,
    bootstrapBlockDefinition,
    createBootstrapBlock,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import {
    zBootstrapBlock,
    zInteractionBlock,
    zSlideImage,
    zSlideRow,
    zSlideColumn,
} from '@signalsafe/learning-core/content/lessonContracts/zod';
import { z } from 'zod';
const zPortableBootstrapBlock = z.union([
    zBootstrapBlock,
    zInteractionBlock,
    zSlideImage,
    zSlideRow,
    zSlideColumn,
]);
afterEach(cleanup);
it.each(BOOTSTRAP_BLOCK_TYPES)(
    'accepts every exposed %s property through the generated contract',
    (type) => {
        const block = createBootstrapBlock(type, 'block', type === 'Column' ? 'row' : undefined);
        for (const field of bootstrapBlockDefinition(type).properties) {
            if (['text', 'href', 'src'].includes(field.name)) continue;
            const value =
                field.kind === 'number'
                    ? (field.min ?? 1)
                    : field.kind === 'boolean'
                      ? true
                      : field.options?.[0]?.value;
            if (value === undefined) continue;
            expect(
                zPortableBootstrapBlock.safeParse({
                    ...block,
                    props: { ...block.props, [field.name]: value },
                }).success,
                `${type}.${field.name}`,
            ).toBe(true);
        }
    },
);
it('rejects invalid Bootstrap property values through the generated contract', () => {
    const text = createBootstrapBlock('Text', 'text');
    for (const patch of [
        { fontSize: true },
        { fontSize: '2' },
        { paddingTop: 6 },
        { border: 'custom' },
    ])
        expect(
            zPortableBootstrapBlock.safeParse({
                ...text,
                props: { ...text.props, ...patch },
            }).success,
        ).toBe(false);
});
it('renders table properties as Bootstrap markup', () => {
    const table = createBootstrapBlock('Table', 'table');
    if (table.type !== 'Table') throw new Error('Wrong block');
    const { container } = render(
        <BootstrapBlockRenderer
            block={{
                ...table,
                props: {
                    ...table.props,
                    compact: true,
                    borderless: true,
                    stripedColumns: true,
                    captionTop: true,
                    variant: 'dark',
                    paddingStart: 0,
                    rounded: '3',
                },
            }}
        />,
    );
    expect(container.querySelector('table')).toHaveClass(
        'table',
        'table-sm',
        'table-borderless',
        'table-striped-columns',
        'caption-top',
        'table-dark',
        'ps-0',
        'rounded-3',
    );
});
it.each([
    ['Stack', ['Stack']],
    ['Divider', ['Divider']],
    ['Alert', ['Alert']],
    ['List', ['ContentList', 'ContentListItem']],
    ['Description list', ['DescriptionList', 'DescriptionTerm', 'DescriptionDetails']],
])('authors and reloads %s with inspector appearance controls', async (label, types) => {
    let saved = JSON.stringify(createSlideDocument());
    function Editor() {
        const [text, setText] = useState(saved);
        return (
            <LessonDocumentEditor
                text={text}
                onChange={(next) => {
                    saved = next;
                    setText(next);
                }}
                properties={<p>Metadata</p>}
            />
        );
    }
    const view = render(<Editor />);
    fireEvent.click(slideButton('Add element'));
    fireEvent.click(pickerButton(label));
    const blocks = Object.values(slideDocumentSchema.parse(JSON.parse(saved)).content).flatMap(
        (slide) => slide.content,
    );
    for (const type of types) expect(blocks.some((block) => block.type === type)).toBe(true);
    if (label !== 'Stack') {
        view.unmount();
        render(
            <LessonDocumentEditor
                text={saved}
                onChange={() => undefined}
                properties={<p>Metadata</p>}
            />,
        );
        expect(screen.getByRole('group', { name: 'Slide canvas' })).toBeVisible();
        return;
    }
    const index = blocks.findIndex((block) => block.type === 'Stack');
    fireEvent.click(slideButton(`${index + 1}. Stack`));
    fireEvent.change(
        within(screen.getByRole('region', { name: 'Stack properties' })).getByRole('textbox', {
            name: 'Padding',
        }),
        { target: { value: '2' } },
    );
    fireEvent.blur(screen.getByRole('textbox', { name: 'Padding' }));
    expect(
        Object.values(slideDocumentSchema.parse(JSON.parse(saved)).content)
            .flatMap((slide) => slide.content)
            .find((block) => block.type === 'Stack')?.props,
    ).toMatchObject({ paddingStart: 2 });
    fireEvent.change(screen.getByRole('textbox', { name: 'Padding' }), {
        target: { value: '3px, 0, 0, 3px' },
    });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Padding' }));
    expect(
        Object.values(slideDocumentSchema.parse(JSON.parse(saved)).content)
            .flatMap((slide) => slide.content)
            .find((block) => block.type === 'Stack')?.props,
    ).toMatchObject({
        paddingTop: '3px',
        paddingEnd: 0,
        paddingBottom: 0,
        paddingStart: '3px',
    });
    view.unmount();
    render(
        <LessonDocumentEditor
            text={saved}
            onChange={() => undefined}
            properties={<p>Metadata</p>}
        />,
    );
    expect(
        screen.getByRole('group', { name: 'Slide canvas' }).querySelector('.vstack'),
    ).toHaveClass('lesson-custom-ps');
});
