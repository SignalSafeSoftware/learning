import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
it('routes measured text and image overflow warnings to their own inspector fields without rewriting the draft', async () => {
    const document = createSlideDocument('', 'Overflow', [
        { name: 'Slide', description: 'Wide text' },
    ]);
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    const paragraph = data.content.find((block) => block.type === 'Paragraph');
    if (!paragraph) throw new Error('Missing paragraph');
    const imageId = 'wide-image';
    data.content.push({
        type: 'Image',
        props: { id: imageId, ...IMAGE_DEFAULT_PROPS, src: '/image.png', alt: 'Wide image' },
    });
    const overflowing = new Set([paragraph.props.id, imageId]);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.blockId || this.parentElement?.dataset.blockId ? 100 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return overflowing.has(this.parentElement?.dataset.blockId ?? '') ? 200 : 100;
    });
    const change = vi.fn();
    render(<LessonSlides document={document} onChange={change} />);
    await waitFor(() =>
        expect(screen.getAllByRole('button', { name: /Content overflow/ })).toHaveLength(2),
    );
    const warnings = screen.getAllByRole('button', { name: /Content overflow/ });
    for (const warning of warnings) fireEvent.click(warning);
    expect(screen.getByRole('textbox', { name: /^Alt text/ })).toHaveValue('Wide image');
    expect(change).not.toHaveBeenCalled();
});
