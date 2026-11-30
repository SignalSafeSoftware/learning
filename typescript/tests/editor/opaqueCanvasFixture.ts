import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

export function opaqueCanvasFixture(label = 'Original') {
    const props = {
        title: 'Saved lesson',
        transition: 'fade' as const,
        durationSeconds: 9,
        container: { fluid: true, padding: 2, background: 'light' as const },
        simulator: {
            visible: true,
            size: 'medium' as const,
            position: 'right' as const,
            snapshot: {
                simulator: { entry_point: { app: 'home', screen: 'home' } },
                simulator_source: {
                    kind: 'staff-release' as const,
                    release_id: '48d1d49b-284c-4b81-bce4-8129e146c333',
                    template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                    version: 2,
                    digest: 'a'.repeat(64),
                    name: label,
                },
                simulator_content: {
                    savedMetadata: {
                        'chapter.0': label,
                        '01': ['preserved', null, false],
                        'notes[0]': { text: 'An opaque saved dictionary' },
                    },
                },
            },
        },
        hostMetadata: { 'review.1': label, '01': { retained: true } },
    };
    return {
        root: { props },
        content: [
            { type: 'Heading', props: { id: 'first', text: 'First heading' } },
            { type: 'Paragraph', props: { id: 'second', text: 'Second paragraph' } },
        ],
    } satisfies PuckSlideData;
}
