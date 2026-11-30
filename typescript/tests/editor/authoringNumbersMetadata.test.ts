import { expect, it } from 'vitest';
import { atPath } from '@signalsafe/content-editor-react/NumericDraftField';
import { projectAuthoringNumbers } from '../../src/lessons/editor/authoringNumbers.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

const snapshot = {
    simulator: { entry_point: { app: 'home', screen: 'home' } },
    simulator_content: {
        durationMs: 500,
        width: 430,
        rotationDegrees: 270,
        records: [{ durationMs: 250, gap: 24, mobileWidth: 430 }],
    },
};

it('distinguishes numeric array paths from string-key record paths', () => {
    expect(atPath([{ value: 0 }], [0, 'value'])).toBe(0);
    expect(atPath([{ value: 0 }], ['0', 'value'])).toBeUndefined();
    expect(atPath({ 0: { value: false } }, [0, 'value'])).toBe(false);
    expect(atPath(null, ['value'])).toBeUndefined();
});

it('remaps invalid drafts using top-level identity before props identity after reordering', () => {
    const first = { id: 0, props: { id: 'shared' }, durationMs: '' };
    const second = { id: 'second', props: { id: 'shared' }, durationMs: '-' };
    const draft = { lesson: { slides: [first, second] } };
    const projection = projectAuthoringNumbers(draft);
    const reordered = {
        lesson: {
            slides: [
                { ...second, durationMs: 16000 },
                { ...first, durationMs: 16000 },
            ],
        },
    };
    expect(projection.preserve(reordered)).toEqual({ lesson: { slides: [second, first] } });
});

it('keeps nested simulator snapshots opaque to canvas numeric draft projection', () => {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide fixture');
    const content = document.content[slide.id];
    if (!content) throw new Error('Missing content fixture');
    content.root.props.simulator = {
        visible: true,
        size: 'medium',
        position: 'right',
        snapshot,
    };
    document.simulator_content = snapshot.simulator_content;
    const projection = projectAuthoringNumbers(document);
    expect(
        atPath(projection.projected, [
            'content',
            slide.id,
            'root',
            'props',
            'simulator',
            'snapshot',
        ]),
    ).toStrictEqual(snapshot);
    expect(projection.projected).toStrictEqual(document);
    expect(projection.preserve(projection.projected)).toStrictEqual(document);
});

it('still projects invalid canvas and timeline fields while preserving their raw drafts', () => {
    const draft = {
        lesson: {
            slides: [
                {
                    id: 'slide',
                    durationMs: '',
                    events: [
                        { id: 'cursor', command: 'cursor', durationMs: '', rotationDegrees: '-' },
                    ],
                },
            ],
        },
        content: {
            slide: {
                root: { props: { simulator: { snapshot } } },
                content: [{ type: 'Column', props: { id: 'column', width: '', mobileWidth: '' } }],
            },
        },
    };
    const projection = projectAuthoringNumbers(draft);
    expect(atPath(projection.projected, ['lesson', 'slides', 0, 'durationMs'])).toBe(16000);
    expect(atPath(projection.projected, ['lesson', 'slides', 0, 'events', 0, 'durationMs'])).toBe(
        1000,
    );
    expect(
        atPath(projection.projected, ['lesson', 'slides', 0, 'events', 0, 'rotationDegrees']),
    ).toBe(0);
    expect(atPath(projection.projected, ['content', 'slide', 'content', 0, 'props', 'width'])).toBe(
        6,
    );
    expect(
        atPath(projection.projected, ['content', 'slide', 'content', 0, 'props', 'mobileWidth']),
    ).toBe(12);
    expect(
        atPath(projection.projected, [
            'content',
            'slide',
            'root',
            'props',
            'simulator',
            'snapshot',
        ]),
    ).toStrictEqual(snapshot);
    expect(projection.preserve(projection.projected)).toStrictEqual(draft);
});
