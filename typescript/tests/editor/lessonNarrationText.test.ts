import { afterEach, expect, it, vi } from 'vitest';
import { lessonNarrationText } from '../../src/lessons/editor/narration.js';
afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});
it('resolves narration from the current lesson canvas', () => {
    const rect = new DOMRect(0, 0, 100, 20);
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
        0: rect,
        length: 1,
        item: (index) => (index === 0 ? rect : null),
        [Symbol.iterator]: () => [rect][Symbol.iterator](),
    });
    document.body.innerHTML =
        '<section class="lesson-slide"><div class="slide-text-column"><p data-narration-segment="intro">Current lesson text</p></div></section>';
    expect(lessonNarrationText({ id: 'intro', atMs: 0, text: 'Fallback' })).toBe(
        'Current lesson text',
    );
});
