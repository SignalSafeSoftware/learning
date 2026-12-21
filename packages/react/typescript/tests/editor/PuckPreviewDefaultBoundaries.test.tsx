import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { LessonSlidePreview, PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
afterEach(cleanup);
it('keeps default simulator layout and logical callout time when optional preview root settings are omitted', () => {
    const data: PuckSlideData = {
        root: { props: {} },
        content: [
            {
                type: 'Callout',
                props: {
                    id: 'timed',
                    text: 'Visible timed draft',
                    showAfterSeconds: 6,
                    hideAfterSeconds: 13,
                },
            },
        ],
    };
    const view = render(
        <LessonSlidePreview data={data} timeMs={7000} simulator={<div>Default simulator</div>} />,
    );
    expect(screen.getByText('Default simulator')).toBeVisible();
    expect(screen.getByText('Visible timed draft')).toBeVisible();
    view.rerender(
        <LessonSlidePreview data={data} timeMs={13000} simulator={<div>Default simulator</div>} />,
    );
    expect(screen.getByText('Visible timed draft')).not.toBeVisible();
});
it('retains viewport defaults in a nonediting canvas without mounting Puck', () => {
    render(
        <PuckSlideEditor
            data={{ root: { props: {} }, content: [] }}
            onChange={() => {}}
            editing={false}
            timeMs={0}
            transition="none"
            simulator={null}
            addOpen={false}
            onCloseAdd={() => {}}
            slideId="preview"
            simulatorEventsRef={() => {}}
            slideSelectionKey={0}
            narrationSettingsRef={() => {}}
            settings={null}
            inspectorTarget={null}
            treeTarget={null}
        />,
    );
    expect(screen.getByRole('group', { name: 'Slide canvas' })).toHaveAttribute(
        'data-viewport',
        'full',
    );
});

it('rejects an invalid external canvas projection without recursively following a missing owner', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [
        {
            type: 'Heading',
            props: { id: 'orphan', parentId: 'missing-owner', text: 'Unattached draft' },
        },
    ];
    expect(() =>
        render(
            <PuckSlideEditor
                data={data}
                onChange={() => {}}
                editing
                timeMs={0}
                transition="none"
                simulator={null}
                addOpen={false}
                onCloseAdd={() => {}}
                slideId="invalid"
                simulatorEventsRef={() => {}}
                slideSelectionKey={0}
                narrationSettingsRef={() => {}}
                settings={null}
                inspectorTarget={null}
                treeTarget={null}
            />,
        ),
    ).toThrow('Cannot project an invalid slide tree.');
});
