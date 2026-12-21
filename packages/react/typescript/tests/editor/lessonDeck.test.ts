import { requiredFixture } from './requiredFixture.js';
import { expect, it } from 'vitest';
import { reorderSlide } from '@signalsafe/slide-editor-react/deck';
import { applyLessonDeck, lessonDeck } from '../../src/lessons/editor/lessonDeck.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
it('preserves the complete lesson envelope and identity on a no-op projection', () => {
    const document = createSlideDocument('', 'One', [
        { name: 'One', description: '' },
        { name: 'Two', description: '' },
    ]);
    const original = structuredClone(document);
    expect(applyLessonDeck(document, lessonDeck(document))).toBe(document);
    const next = applyLessonDeck(
        document,
        reorderSlide(
            lessonDeck(document),
            requiredFixture(document.lesson.slides[0], 'document.lesson.slides[0]').id,
            requiredFixture(document.lesson.slides[1], 'document.lesson.slides[1]').id,
            true,
        ),
    );
    expect(next.version).toBe(3);
    expect(next.lesson.format).toBe('deliveryplus-slides-v3');
    expect(next.narration).toBe(document.narration);
    expect(next.simulator).toBe(document.simulator);
    expect(next.content).toBe(document.content);
    expect(requiredFixture(next.lesson.slides[0], 'next.lesson.slides[0]').id).toBe(
        requiredFixture(document.lesson.slides[1], 'document.lesson.slides[1]').id,
    );
    expect(document).toEqual(original);
});
