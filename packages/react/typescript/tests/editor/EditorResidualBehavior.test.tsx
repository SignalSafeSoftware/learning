import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { LessonSlideTimelineFields } from '../../src/lessons/editor/LessonSlideTimelineFields.js';
import { LessonEditor } from '../../src/lessons/editor/LessonEditor.js';
import { fromCanvasData, toCanvasData } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { copyComponent } from '../../src/lessons/editor/reusableContent.js';
import { lessonAccessibilityIssues } from '../../src/lessons/editor/accessibilityIssues.js';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';

afterEach(cleanup);
it('forwards the site theme through the complete lesson editor and applies the host theme action', async () => {
    const changeTheme = vi.fn(),
        changeMode = vi.fn();
    render(
        <LessonEditor
            title="Themed lesson"
            text={JSON.stringify(createSlideDocument())}
            onChange={vi.fn()}
            properties={null}
            history={{ canUndo: false, canRedo: false, undo: vi.fn(), redo: vi.fn() }}
            workflow={{ saveDraft: vi.fn(), cancel: vi.fn() }}
            draftState={{
                dirty: false,
                failed: false,
                saving: false,
                failureMessage: '',
                savedAt: null,
            }}
            siteTheme={{
                themes: ['base', 'custom'],
                theme: 'base',
                mode: 'light',
                onThemeChange: changeTheme,
                onModeChange: changeMode,
            }}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
    fireEvent.click(screen.getByText('Theme', { exact: true }));
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Custom' }));
    expect(changeTheme).toHaveBeenCalledWith('custom');
    expect(changeMode).not.toHaveBeenCalled();
});
it('normalizes an unfinished public Puck root before showing a nonediting preview', () => {
    render(
        <PuckSlideEditor
            data={{ root: {}, content: [] }}
            onChange={vi.fn()}
            editing={false}
            timeMs={0}
            transition="none"
            simulator={null}
            addOpen={false}
            onCloseAdd={vi.fn()}
            slideId="unfinished-root"
            simulatorEventsRef={vi.fn()}
            slideSelectionKey={0}
            narrationSettingsRef={vi.fn()}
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
function content(): PuckSlideContentInput {
    return {
        root: {
            props: {
                title: 'Source',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content: [{ type: 'Heading', props: { id: 'heading', text: 'Reusable heading' } }],
    };
}
it('rejects copying into an unfinished destination with an overlong title without changing either document', () => {
    const source = content(),
        target = content();
    target.content = [];
    target.root.props.title = 'x'.repeat(201);
    const before = JSON.stringify({ source, target });
    expect(copyComponent(source, target, 'heading')).toBeNull();
    expect(JSON.stringify({ source, target })).toBe(before);
});
it('inspects an unfinished heading with no level using its rendered Markdown semantics', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Expected lesson slide');
    const value = document.content[slide.id];
    if (!value) throw new Error('Expected lesson content');
    value.content = [
        { type: 'Heading', props: { id: 'unfinished', text: '# Accessible heading' } },
    ];
    const before = JSON.stringify(document);
    expect(lessonAccessibilityIssues(document)).toEqual([]);
    expect(JSON.stringify(document)).toBe(before);
});

it('ignores duplication of an unselected outline slide whose saved content was removed', () => {
    const document = createSlideDocument('', 'Lesson', [
        { name: 'First', description: 'First body' },
        { name: 'Missing', description: 'Missing body' },
    ]);
    const missing = document.lesson.slides[1];
    if (!missing) throw new Error('Expected second slide');
    document.narration.enabled = false;
    delete document.content[missing.id];
    const changed = vi.fn();
    render(<LessonSlides document={document} onChange={changed} />);
    fireEvent.keyDown(screen.getByRole('button', { name: '02 Missing' }), {
        key: 'd',
        ctrlKey: true,
    });
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '01 First' })).toHaveAttribute(
        'aria-current',
        'step',
    );
});
it('adds the event safely if an external host temporarily reparents the mounted add control', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Expected slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Expected content');
    const update = vi.fn(),
        eventsPanel = createRef<HTMLDetailsElement>();
    const view = render(
        <LessonSlideTimelineFields
            slide={slide}
            data={data}
            index={0}
            device={{ entry_point: { app: 'home', screen: 'home' } }}
            eventsPanel={eventsPanel}
            cursorIssue=""
            timeMs={1234}
            update={update}
            replaceEvent={vi.fn()}
            selectedEventId=""
            onSelectedEvent={vi.fn()}
        />,
    );
    const add = screen.getByRole('button', { name: 'Add event' }),
        parent = add.parentElement;
    if (!parent) throw new Error('Expected mounted action parent');
    view.container.append(add);
    try {
        fireEvent.click(add);
        expect(update).toHaveBeenCalledWith({
            events: [
                expect.objectContaining({
                    atMs: 1234,
                    command: 'navigate',
                    destination: { app: 'home', screen: 'home' },
                }),
            ],
        });
    } finally {
        parent.append(add);
    }
});

it('preserves valid editor root metadata but refuses a projected root missing the required title', () => {
    const data: PuckSlideData = {
        root: {
            props: {
                title: 'Preserved',
                durationSeconds: 9,
                transition: 'fade',
                simulator: { visible: false, position: 'right', size: 'medium' },
            },
        },
        content: [],
    };
    const projected = toCanvasData(data);
    expect(fromCanvasData(projected, data)).toEqual(data);
    expect(
        fromCanvasData(
            {
                ...projected,
                root: { props: { simulator: data.root.props?.simulator, slideBlocks: [] } },
            },
            data,
        ),
    ).toBeNull();
});
