import { afterEach, expect, it, vi } from 'vitest';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { copyComponentToSlide } from '../../src/lessons/editor/reusableContent.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

afterEach(() => vi.restoreAllMocks());
function fixture() {
    const document = createSlideDocument('', 'Copy lesson', [
        { name: 'Source', description: '' },
        { name: 'Target', description: '' },
    ]);
    const slide = document.lesson.slides[0];
    const destination = document.lesson.slides[1];
    if (!slide || !destination) throw new Error('Missing fixture slides');
    const data = document.content[slide.id];
    const target = document.content[destination.id];
    if (!data || !target) throw new Error('Missing fixture content');
    const title = createBootstrapBlock('CardTitle', 'source-title');
    data.content = [title];
    target.content = [];
    return { document, slide, data, target, destination };
}
it('copies complete required owners into existing and newly appended slides without changing source identities', () => {
    for (const newSlide of [false, true]) {
        const { document, slide, data, destination } = fixture();
        const original = structuredClone(document);
        const result = copyComponentToSlide(
            document,
            slide,
            data,
            'source-title',
            newSlide ? '' : destination.id,
        );
        if (typeof result === 'string') throw new Error(result);
        expect(result.index).toBe(newSlide ? 2 : 1);
        expect(result.slides).toHaveLength(newSlide ? 3 : 2);
        const selected = result.slides[result.index];
        if (!selected) throw new Error('Missing selected destination');
        const copied = result.content[selected.id];
        expect(copied?.content.map((block) => block.type)).toEqual(['Card', 'CardTitle']);
        expect(copied?.content[0]?.props.id).toBe(result.copiedId);
        expect(copied?.content[1]?.props.parentId).toBe(result.copiedId);
        expect(copied?.content[1]?.props.id).not.toBe('source-title');
        if (newSlide) {
            expect(selected).toMatchObject({
                title: 'Copied content',
                body: '',
                note: '',
                events: [],
            });
            expect(copied?.root.props.simulator).toEqual({
                visible: false,
                size: 'medium',
                position: 'right',
            });
        }
        expect(document).toEqual(original);
    }
});
it('rejects stale destination IDs and missing content before attempting a copy', () => {
    const { document, slide, data, destination } = fixture();
    const uuid = vi.spyOn(crypto, 'randomUUID');
    expect(copyComponentToSlide(document, slide, data, 'source-title', 'removed')).toBe(
        'The destination slide is unavailable.',
    );
    delete document.content[destination.id];
    expect(copyComponentToSlide(document, slide, data, 'source-title', destination.id)).toBe(
        'The destination slide is unavailable.',
    );
    expect(uuid).not.toHaveBeenCalled();
});
it('enforces slide count before stale source checks and reserves a new identity before a missing source copy fails', () => {
    const { document, slide, data } = fixture();
    document.lesson.slides = Array.from({ length: 100 }, (_, index) => ({
        ...slide,
        id: `slide-${index}`,
    }));
    const uuid = vi.spyOn(crypto, 'randomUUID');
    expect(copyComponentToSlide(document, slide, data, 'missing', '')).toBe(
        'This lesson already has 100 slides.',
    );
    expect(uuid).not.toHaveBeenCalled();
    document.lesson.slides = [slide];
    expect(copyComponentToSlide(document, slide, data, 'missing', '')).toBe(
        'The copy would exceed the destination’s 100-component limit, or the source is unavailable.',
    );
    expect(uuid).toHaveBeenCalledTimes(1);
});
it('counts required wrapper components against the destination limit without mutating either slide', () => {
    const { document, slide, data, target, destination } = fixture();
    target.content = Array.from({ length: 99 }, (_, index) =>
        createBootstrapBlock('Text', `target-${index}`),
    );
    const original = structuredClone(document);
    expect(copyComponentToSlide(document, slide, data, 'source-title', destination.id)).toBe(
        'The copy would exceed the destination’s 100-component limit, or the source is unavailable.',
    );
    expect(document).toEqual(original);
});
