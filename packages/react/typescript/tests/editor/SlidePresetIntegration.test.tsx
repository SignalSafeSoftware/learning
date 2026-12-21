import { pickerButton } from './pickerTesting.js';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import { LessonSlidePreview } from '../../src/lessons/editor/PuckSlideEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { zPuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';

vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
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
            onChange={(event) => onChange(event.currentTarget.value)}
        />
    ),
}));
afterEach(cleanup);

it.each([
    { label: 'Accordion', type: 'Accordion', child: 'AccordionItem', count: 2 },
    { label: 'Tabs', type: 'Tabs', child: 'Tab', count: 2 },
    { label: 'Carousel', type: 'Carousel', child: 'CarouselItem', count: 2 },
    { label: 'Ratio', type: 'Ratio', child: 'Image', count: 1 },
])(
    'inserts the $label preset as a valid editable component tree',
    async ({ label, type, child, count }) => {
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
                    properties={<p>Lesson metadata</p>}
                />
            );
        }
        render(<Editor />);
        fireEvent.click(screen.getByRole('button', { name: 'Add element' }));
        fireEvent.click(pickerButton(label));
        await waitFor(() => {
            const document = slideDocumentSchema.parse(JSON.parse(saved));
            const blocks = Object.values(document.content).flatMap((slide) => slide.content);
            const parent = blocks.find((block) => block.type === type);
            expect(parent).toBeDefined();
            expect(
                blocks.filter(
                    (block) =>
                        block.type === child &&
                        'parentId' in block.props &&
                        block.props.parentId === parent?.props.id,
                ),
            ).toHaveLength(count);
        });
        const canvas = screen.getByRole('group', { name: 'Slide canvas' });
        expect(canvas.querySelector(`[data-block-id]`)).not.toBeNull();
        const document = slideDocumentSchema.parse(JSON.parse(saved));
        const blocks = Object.values(document.content).flatMap((slide) => slide.content);
        const parent = blocks.find((block) => block.type === type);
        if (!parent) throw new Error('Preset parent missing');
        const children = blocks.filter(
            (block) => 'parentId' in block.props && block.props.parentId === parent.props.id,
        );
        for (const block of children) {
            expect(canvas.querySelector(`[data-block-id="${block.props.id}"]`)).not.toBeNull();
        }
    },
);

function interactionContent(): PuckSlideContentInput {
    return zPuckSlideContentInput.parse({
        root: {
            props: {
                title: 'Interactive slide',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content: [
            {
                type: 'Button',
                props: {
                    id: 'toggle',
                    text: 'Show explanation',
                    action: 'toggle',
                    targetId: 'explanation',
                },
            },
            { type: 'Reveal', props: { id: 'explanation', defaultOpen: false } },
            {
                type: 'Text',
                props: {
                    id: 'answer',
                    parentId: 'explanation',
                    text: 'Check the original source.',
                    element: 'p',
                    format: 'plain',
                },
            },
            {
                type: 'Button',
                props: { id: 'next', text: 'Continue training', action: 'next-slide' },
            },
            {
                type: 'Button',
                props: { id: 'previous', text: 'Previous training', action: 'previous-slide' },
            },
        ],
    });
}
it('connects preview actions to host navigation and resets local interaction state on replay', () => {
    const data = interactionContent();
    const navigate = vi.fn();
    const view = render(
        <LessonSlidePreview
            data={data}
            resetKey="first-run"
            onNavigate={navigate}
            canNavigate={{ next: true, previous: false }}
        />,
    );
    expect(screen.getByText('Check the original source.')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Show explanation' }));
    expect(screen.getByText('Check the original source.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Show explanation' })).toHaveAttribute(
        'aria-expanded',
        'true',
    );
    expect(screen.getByRole('button', { name: 'Previous training' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue training' }));
    expect(navigate).toHaveBeenCalledWith('next');
    view.rerender(
        <LessonSlidePreview
            data={data}
            resetKey="replayed"
            onNavigate={navigate}
            canNavigate={{ next: false, previous: true }}
        />,
    );
    expect(screen.getByText('Check the original source.')).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue training' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous training' }));
    expect(navigate).toHaveBeenLastCalledWith('previous');
    expect(
        within(view.container).getByRole('button', { name: 'Show explanation' }),
    ).toHaveAttribute('aria-expanded', 'false');
});
