import { requiredFixture } from './requiredFixture.js';
import { pickerButton } from './pickerTesting.js';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
import { bootstrapBlockDefinition } from '@signalsafe/content-editor-react/bootstrapRegistry';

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
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(cleanup);
const families = [
    ['Accordion', ['AccordionItem', 'Text', 'AccordionItem', 'Text']],
    ['Tabs', ['Tab', 'Text', 'Tab', 'Text']],
    ['Carousel', ['CarouselItem', 'Text', 'CarouselItem', 'Text']],
    ['ButtonGroup', ['Button', 'Button']],
    ['Dropdown', ['DropdownItem']],
    ['Breadcrumb', ['BreadcrumbItem']],
    ['Ratio', ['Image']],
    [
        'Table',
        [
            'TableHead',
            'TableRow',
            'TableHeader',
            'Text',
            'TableHeader',
            'Text',
            'TableBody',
            'TableRow',
            'TableCell',
            'Text',
            'TableCell',
            'Text',
        ],
    ],
    ['ContentList', ['ContentListItem', 'Text']],
    ['DescriptionList', ['DescriptionTerm', 'Text', 'DescriptionDetails', 'Text']],
    ['Card', ['CardBody', 'CardTitle', 'CardText']],
    ['CardGroup', ['Card', 'CardBody', 'CardText']],
    ['ListGroup', ['ListGroupItem', 'Text']],
    ['Figure', ['Image', 'Figcaption', 'Text']],
    ['Group', ['Text']],
    ['Blockquote', ['Text']],
] as const;
it.each(families)(
    'adds a complete valid %s family through the public picker',
    async (type, childTypes) => {
        const initial = createSlideDocument(),
            slide = initial.lesson.slides[0];
        if (!slide) throw new Error('Missing slide');
        requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').content = [];
        let saved = JSON.stringify(initial);
        function Host() {
            const [text, setText] = useState(saved);
            return (
                <LessonDocumentEditor
                    properties={null}
                    text={text}
                    onChange={(next) => {
                        saved = next;
                        setText(next);
                    }}
                />
            );
        }
        render(<Host />);
        fireEvent.click(screen.getByRole('button', { name: 'Add element' }));
        fireEvent.click(pickerButton(bootstrapBlockDefinition(type).label));
        await waitFor(() =>
            expect(
                requiredFixture(
                    slideDocumentSchema.parse(JSON.parse(saved)).content[slide.id],
                    'slideDocumentSchema.parse(JSON.parse(saved)).content[slide.id]',
                ).content[0]?.type,
            ).toBe(type),
        );
        const content = requiredFixture(
            slideDocumentSchema.parse(JSON.parse(saved)).content[slide.id],
            'inserted slide content',
        );
        expect(content.content.map((block) => block.type)).toEqual([type, ...childTypes]);
        expect(new Set(content.content.map((block) => block.props.id)).size).toBe(
            content.content.length,
        );
        for (const block of content.content.slice(1))
            expect(content.content.some((owner) => owner.props.id === block.props.parentId)).toBe(
                true,
            );
        expect(validateSlideContent(content).success).toBe(true);
    },
);
