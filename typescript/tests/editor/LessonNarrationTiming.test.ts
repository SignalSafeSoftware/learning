import { narrationTimingWarnings } from '@signalsafe/slide-editor-react/narration';
import { expect, it } from 'vitest';

it('narrates nested Bootstrap text in visual order while retaining timed callouts', async () => {
    const { slideNarration } = await import('../../src/lessons/editor/narration.js');
    const segments = slideNarration(
        {
            id: 'slide',
            title: '',
            body: '',
            note: '',
            events: [],
            durationMs: 10000,
            transition: 'none',
        },
        {
            root: { props: {} },
            content: [
                { type: 'Card', props: { id: 'card' } },
                {
                    type: 'CardTitle',
                    props: {
                        id: 'title',
                        parentId: 'card',
                        text: 'Read &amp; learn',
                        format: 'html',
                        element: 'h5',
                    },
                },
                { type: 'CardBody', props: { id: 'body', parentId: 'card' } },
                { type: 'Badge', props: { id: 'badge', text: 'Last' } },
                {
                    type: 'Text',
                    props: {
                        id: 'text',
                        parentId: 'body',
                        text: '<strong>One</strong>&nbsp;two<br>three',
                        format: 'html',
                        element: 'p',
                    },
                },
                {
                    type: 'Callout',
                    props: {
                        id: 'callout',
                        text: 'Timed',
                        variant: 'info',
                        showAfterSeconds: 5,
                        hideAfterSeconds: 9,
                    },
                },
                {
                    type: 'CardLink',
                    props: {
                        id: 'link',
                        parentId: 'body',
                        text: 'Open',
                        href: 'https://example.test/long-destination',
                    },
                },
            ],
        },
    );
    expect(segments).toEqual([
        { id: 'intro', atMs: 0, text: 'Read & learn\n\nOne\u00a0two three\n\nOpen\n\nLast' },
        { id: 'callout', atMs: 5000, untilMs: 9000, text: 'Timed' },
    ]);
    expect(narrationTimingWarnings([segments[0]!], 3200)).toEqual([]);
    expect(narrationTimingWarnings([segments[0]!], 3199)).toHaveLength(1);
});

it('excludes hidden interaction answers from automatic narration', async () => {
    const { slideNarration } = await import('../../src/lessons/editor/narration.js');
    const { createBootstrapBlock } =
        await import('@signalsafe/content-editor-react/bootstrapRegistry');
    const text = (id: string, parentId: string, prose: string) => ({
        type: 'Text' as const,
        props: { id, parentId, text: prose, format: 'plain' as const, element: 'p' as const },
    });
    const tabs = createBootstrapBlock('Tabs', 'tabs');
    const first = createBootstrapBlock('Tab', 'first', 'tabs');
    const second = createBootstrapBlock('Tab', 'second', 'tabs');
    const segments = slideNarration(
        {
            id: 'slide',
            title: '',
            body: '',
            note: '',
            events: [],
            durationMs: 10000,
            transition: 'none',
        },
        {
            root: { props: {} },
            content: [
                createBootstrapBlock('Reveal', 'answer'),
                text('secret', 'answer', 'Hidden answer'),
                createBootstrapBlock('Modal', 'modal'),
                text('dialog', 'modal', 'Hidden dialog'),
                tabs,
                first,
                text('visible', 'first', 'Visible panel'),
                second,
                text('inactive', 'second', 'Inactive answer'),
                createBootstrapBlock('Accordion', 'accordion'),
                createBootstrapBlock('AccordionItem', 'item', 'accordion'),
                text('collapsed', 'item', 'Collapsed answer'),
            ],
        },
    );
    expect(segments).toEqual([{ id: 'intro', atMs: 0, text: 'Visible panel' }]);
});
