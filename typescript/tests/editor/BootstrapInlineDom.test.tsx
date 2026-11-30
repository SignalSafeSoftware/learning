import { requiredFixture } from './requiredFixture.js';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { BootstrapBlockRenderer } from '@signalsafe/content-editor-react/BootstrapBlockRenderer';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';
import { LessonSlidePreview, PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
} from '../../src/lessons/editor/slideDocument.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

const originalClipboard = Object.getOwnPropertyDescriptor(globalThis, 'ClipboardEvent');
const originalDrag = Object.getOwnPropertyDescriptor(globalThis, 'DragEvent');
const originalRangeBounds = Object.getOwnPropertyDescriptor(
    Range.prototype,
    'getBoundingClientRect',
);
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    for (const [key, descriptor] of [
        ['ClipboardEvent', originalClipboard],
        ['DragEvent', originalDrag],
    ] as const) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
    }
    if (originalRangeBounds)
        Object.defineProperty(Range.prototype, 'getBoundingClientRect', originalRangeBounds);
    else Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
});

const modes = [
    { type: 'CardText', readTag: 'P', element: 'p' },
    { type: 'CardTitle', readTag: 'H5', element: 'h5' },
    { type: 'CardSubtitle', readTag: 'H6', element: 'h6' },
    { type: 'Text', readTag: 'P', element: 'p' },
    { type: 'Text', readTag: 'P', element: 'lead' },
    { type: 'Text', readTag: 'SPAN', element: 'span' },
    { type: 'Text', readTag: 'DIV', element: 'div' },
    { type: 'Text', readTag: 'H1', element: 'h1' },
    { type: 'Text', readTag: 'H2', element: 'h2' },
    { type: 'Text', readTag: 'H3', element: 'h3' },
    { type: 'Text', readTag: 'H4', element: 'h4' },
    { type: 'Text', readTag: 'H5', element: 'h5' },
    { type: 'Text', readTag: 'H6', element: 'h6' },
] as const;
it.each(modes)(
    'keeps a stable valid $type/$element authoring surface and preserves its learner tag',
    async ({ type, element, readTag }) => {
        const document = createSlideDocument();
        const slide = requiredFixture(document.lesson.slides[0], 'first slide');
        const text = createBootstrapBlock(type, 'editable-text');
        text.props.text = 'Original prose';
        text.props.ariaLabel = 'Prose surface';
        if (text.type === 'Text') text.props.element = element;
        const card = createBootstrapBlock('Card', 'card');
        const body = createBootstrapBlock('CardBody', 'body');
        body.props.parentId = card.props.id;
        if (type !== 'Text') text.props.parentId = body.props.id;
        const initial: PuckSlideData = {
            ...requiredFixture(document.content[slide.id], 'first slide content'),
            content: type !== 'Text' ? [card, body, text] : [text],
        };
        let saved = initial;
        const changes = vi.fn();
        function Host() {
            const [data, setData] = useState(initial);
            return (
                <PuckSlideEditor
                    data={data}
                    slideId={slide.id}
                    addOpen={false}
                    onCloseAdd={() => {}}
                    onChange={(next) => {
                        saved = next;
                        changes(next);
                        setData(next);
                    }}
                    editing
                    timeMs={0}
                    transition="none"
                    simulator={null}
                    inspectorTarget={null}
                    treeTarget={null}
                    properties={null}
                    settings={null}
                    narrationSettingsRef={() => {}}
                    simulatorEventsRef={() => {}}
                    slideSelectionKey={0}
                />
            );
        }
        const errors = vi.spyOn(console, 'error');
        const view = render(<Host />);
        const surface = view.container.querySelector('[data-block-id="editable-text"]');
        if (!(surface instanceof HTMLElement)) throw new Error('Missing authored text surface');
        fireEvent.doubleClick(surface);
        const field = await screen.findByRole('textbox', { name: 'Edit text on canvas' });
        await waitFor(() => expect(field).toHaveTextContent('Original prose'));
        expect(surface.tagName).toBe('DIV');
        if (readTag.startsWith('H')) {
            expect(surface).toHaveAttribute('role', 'heading');
            expect(surface).toHaveAttribute('aria-level', readTag.slice(1));
            expect(surface).toHaveClass(element);
        }
        if ((element === 'p' && type === 'Text') || element === 'lead')
            expect(surface).toHaveClass('lesson-bootstrap-paragraph');
        expect(field.closest('[data-block-id="editable-text"]')).toBe(surface);
        expect(field.closest('p')).toBeNull();
        expect(
            errors.mock.calls.filter((args) =>
                args.some(
                    (value) =>
                        typeof value === 'string' &&
                        /validateDOMNesting|cannot be a descendant|cannot contain a nested/.test(
                            value,
                        ),
                ),
            ),
        ).toEqual([]);
        field.focus();
        // JSDOM omits native clipboard/drag constructors and selection geometry used by Lexical.
        Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
            configurable: true,
            value: () => new DOMRect(),
        });
        Object.defineProperty(globalThis, 'DragEvent', {
            configurable: true,
            value: class extends MouseEvent {},
        });
        class NativeClipboardEvent extends Event {
            clipboardData = {
                types: ['text/plain'],
                files: [],
                getData: (type: string) => (type === 'text/plain' ? 'Edited prose' : ''),
            };
        }
        Object.defineProperty(globalThis, 'ClipboardEvent', {
            configurable: true,
            value: NativeClipboardEvent,
        });
        fireEvent(field, new NativeClipboardEvent('paste', { bubbles: true, cancelable: true }));
        await waitFor(() =>
            expect(
                saved.content.find((block) => block.props.id === text.props.id)?.props,
            ).toMatchObject({
                text: '<span>Original proseEdited prose</span>',
                format: 'html',
            }),
        );
        expect(screen.getByRole('textbox', { name: 'Edit text on canvas' })).toBe(field);
        expect(field).toHaveFocus();
        expect(field.closest('[data-block-id="editable-text"]')).toBe(surface);
        expect(
            saved.content.map((block) => [block.type, block.props.id, block.props.parentId]),
        ).toEqual(
            initial.content.map((block) => [block.type, block.props.id, block.props.parentId]),
        );
        expect(
            slideDocumentSchema.parse({
                ...document,
                content: { ...document.content, [slide.id]: saved },
            }).version,
        ).toBe(3);
        fireEvent.click(screen.getByRole('button', { name: 'Done editing' }));
        expect(view.container.querySelector('[data-block-id="editable-text"]')).toBe(surface);
        fireEvent.doubleClick(surface);
        expect(
            await screen.findByRole('textbox', { name: 'Edit text on canvas' }),
        ).toHaveTextContent('Original proseEdited prose');
        expect(view.container.querySelector('[data-block-id="editable-text"]')).toBe(surface);
        expect(changes).toHaveBeenCalled();
        view.unmount();
        render(<LessonSlidePreview data={saved} />);
        const learner = screen.getByLabelText('Prose surface');
        expect(learner.tagName).toBe(readTag);
        expect(learner).toHaveTextContent('Original proseEdited prose');
        if (type === 'CardText') expect(learner).toHaveClass('card-text');
        if (element === 'lead') expect(learner).toHaveClass('lead');
        expect(
            screen.queryByRole('textbox', { name: 'Edit text on canvas' }),
        ).not.toBeInTheDocument();
    },
);

it.each(['CardTitle', 'CardSubtitle'] as const)(
    'retains %s defaults for valid omitted element props',
    (type) => {
        const block = createBootstrapBlock(type, 'default-heading');
        delete block.props.element;
        const view = render(<BootstrapBlockRenderer block={block} />);
        const read = screen.getByText(block.props.text);
        expect(read.tagName).toBe('DIV');
        expect(read).toHaveClass(type === 'CardTitle' ? 'h5' : 'h6');
        view.rerender(
            <SlideInteractionProvider authoring>
                <BootstrapBlockRenderer block={block} />
            </SlideInteractionProvider>,
        );
        expect(
            screen.getByRole('heading', { level: type === 'CardTitle' ? 5 : 6 }),
        ).toHaveTextContent(block.props.text);
    },
);
