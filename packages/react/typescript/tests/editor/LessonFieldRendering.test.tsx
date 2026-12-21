import { requiredFixture } from './requiredFixture.js';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { MarkdownContent as LessonMarkdown } from '@signalsafe/content-editor-react/MarkdownContent';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

const originalAnimation = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    if (originalAnimation)
        Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimation);
    else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
});

it('renders saved rich-text formatting and task lists in the learner slide', () => {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        { type: 'Heading', props: { id: 'title', text: '<u>Underlined heading</u>', level: 3 } },
        {
            type: 'Paragraph',
            props: {
                id: 'body',
                text: '**Bold** and *italic*\n\n- [x] Done\n- [ ] Pending\n\n| A | B |\n| - | - |\n| 1 | 2 |',
            },
        },
    ];
    const { container } = render(<LessonSlides document={document} readOnly />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Underlined heading');
    expect(container.querySelector('h3 u')).toHaveTextContent('Underlined heading');
    expect(container.querySelector('strong')).toHaveTextContent('Bold');
    expect(container.querySelector('em')).toHaveTextContent('italic');
    const tasks = screen.getAllByRole('checkbox');
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toBeChecked();
    expect(tasks[1]).not.toBeChecked();
    for (const task of tasks) expect(task).toBeDisabled();
    expect(screen.getByRole('table')).toHaveTextContent('A');
});

it('allows underline without allowing executable HTML, styles or unsafe links', () => {
    const { container } = render(
        <LessonMarkdown>
            {
                '<u onclick="bad()" style="color:red">Safe</u><script>bad()</script><img src="/image.png" onerror="bad()">\n\n[Unsafe](javascript:bad)'
            }
        </LessonMarkdown>,
    );
    expect(container.querySelector('u')).toHaveTextContent('Safe');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('[onclick], [onerror], [style]')).toBeNull();
    expect(container.querySelector('a')).not.toHaveAttribute('href');
});

it.each(['none', 'fade', 'slide', 'zoom'] as const)(
    'applies the %s transition once without restarting on clock updates',
    (transition) => {
        const animate = vi.fn(() => ({ cancel: vi.fn() }));
        Object.defineProperty(HTMLElement.prototype, 'animate', {
            configurable: true,
            value: animate,
        });
        const document = createSlideDocument();
        const first = document.lesson.slides[0];
        if (!first) throw new Error('Missing fixture slide');
        first.transition = transition;
        render(<LessonSlides document={document} readOnly />);
        expect(animate).toHaveBeenCalledTimes(transition === 'none' ? 0 : 1);
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: '6000' },
        });
        expect(animate).toHaveBeenCalledTimes(transition === 'none' ? 0 : 1);
    },
);

it('animates each new slide and cancels the previous animation', () => {
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    const document = createSlideDocument();
    const first = document.lesson.slides[0];
    if (!first) throw new Error('Missing fixture slide');
    document.lesson.slides.push({ ...first, id: 'second', title: 'Second', transition: 'slide' });
    document.content.second = structuredClone(
        requiredFixture(document.content[first.id], 'first slide content'),
    );
    requiredFixture(document.content.second, 'second slide content').root.props.title = 'Second';
    render(<LessonSlides document={document} readOnly />);
    fireEvent.click(screen.getByRole('button', { name: '02 Second' }));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledOnce();
    expect(animate).toHaveBeenLastCalledWith(
        [
            { opacity: 0, transform: 'translateX(25px)' },
            { opacity: 1, transform: 'translateX(0)' },
        ],
        { duration: 400, easing: 'ease-out' },
    );
});

it('respects reduced-motion preferences', () => {
    const animate = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    const media = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
        ...media(query),
        matches: true,
    }));
    render(<LessonSlides document={createSlideDocument()} readOnly />);
    expect(animate).not.toHaveBeenCalled();
});
