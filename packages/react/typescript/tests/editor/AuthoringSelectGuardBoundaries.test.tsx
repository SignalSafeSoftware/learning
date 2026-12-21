import { PropertyField } from '@signalsafe/content-editor-react/PropertyField';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { TimelineNavigationFields } from '../../src/lessons/editor/TimelineNavigationFields.js';
import { ViewportSelect } from '@signalsafe/slide-editor-react/ResponsiveViewport';
import { LayoutPropertyFields } from '@signalsafe/content-editor-react/LayoutPropertyFields';
import { TimelineCursorFields } from '../../src/lessons/editor/TimelineCursorFields.js';
import { spacingStyles } from '@signalsafe/content-editor-react/slideAppearance';
import { blockLabel } from '@signalsafe/content-editor-react/authoringActions';
import { slideNarration } from '../../src/lessons/editor/narration.js';

import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type {
    PuckSlideContentInput,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
afterEach(cleanup);
it('ignores a cleared native viewport selection and emits only supported viewport identities', () => {
    const change = vi.fn();
    render(<ViewportSelect label="Preview width" value="full" onChange={change} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } });
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'mobile' } });
    expect(change).toHaveBeenCalledExactlyOnceWith('mobile');
});
it('ignores missing cursor choices without rewriting a retained event', () => {
    const data: PuckSlideContentInput = {
        root: {
            props: {
                title: 'Cursor',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content: [{ type: 'Heading', props: { id: 'heading', text: 'Heading' } }],
    };
    const event: SlideCursorEvent = {
        id: 'cursor',
        command: 'cursor',
        atMs: 0,
        durationMs: 1000,
        click: false,
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'simulator', anchor: 'screen' },
        color: '#000000',
        rotationDegrees: 0,
    };
    const change = vi.fn();
    render(
        <TimelineCursorFields
            data={data}
            event={event}
            device={{ entry_point: { app: 'home', screen: 'home' } }}
            prefix="Event 1"
            path={[]}
            durationMs={5000}
            onChange={change}
        />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Event 1 cursor from' }), {
        target: { value: '' },
    });
    expect(change).not.toHaveBeenCalled();
});
it('rejects fractional and out-of-bound layout numbers and preserves a cleared sizing mode', () => {
    const change = vi.fn();
    render(
        <LayoutPropertyFields
            block={{
                type: 'Column',
                props: { id: 'column', parentId: 'row', width: 6, mobileWidth: 12 },
            }}
            onChange={change}
        />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Desktop width (out of 12)' });
    for (const value of ['1.5', '0', '13']) fireEvent.change(input, { target: { value } });
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Column sizing (md)' }), {
        target: { value: '' },
    });
    expect(change).toHaveBeenCalledExactlyOnceWith('mediumWidthMode', null);
});
it('preserves explicit false/true flex controls and optional own-undefined text values', () => {
    expect(spacingStyles({ flexGrow: false, flexShrink: true })).toMatchObject({
        flexGrow: 0,
        flexShrink: 1,
    });
    const button = { type: 'Button', props: { id: 'optional', text: undefined } } as const;
    expect(blockLabel(button)).toBe('Button');
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    expect(
        slideNarration(slide, {
            root: {
                props: {
                    title: 'Optional',
                    simulator: { visible: false, size: 'medium', position: 'right' },
                },
            },
            content: [button],
        }),
    ).toEqual([]);
});

it('keeps primitive fallback controls editable and ignores cleared schema-backed choices', () => {
    const change = vi.fn();
    const view = render(
        <PropertyField<string>
            field={{ type: 'richtext', label: 'Primitive rich text' }}
            value="Draft"
            onChange={change}
        />,
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Primitive rich text' }), {
        target: { value: 'Edited' },
    });
    expect(change).toHaveBeenCalledExactlyOnceWith('Edited');
    change.mockClear();
    view.rerender(
        <PropertyField<string>
            field={{
                type: 'select',
                label: 'Known choice',
                options: [{ label: 'One', value: 'one' }],
            }}
            value="one"
            onChange={change}
        />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Known choice' }), {
        target: { value: '' },
    });
    expect(change).not.toHaveBeenCalled();
    view.rerender(
        <TimelineNavigationFields
            value={{ app: 'home', screen: 'home' }}
            device={{ entry_point: { app: 'home', screen: 'home' } }}
            prefix="Event"
            onChange={change}
        />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Event destination' }), {
        target: { value: '' },
    });
    expect(change).not.toHaveBeenCalled();
});
it.each([null, 'Missing folder'])(
    'labels unavailable vault folder %s in malformed saved simulator content',
    (folder) => {
        render(
            <TimelineNavigationFields
                value={{ app: 'home', screen: 'home', target: { kind: 'vault-folder', folder } }}
                device={{ entry_point: { app: 'home', screen: 'home' } }}
                content={{ simulator_conversations: 'malformed' }}
                prefix="Invalid"
                onChange={vi.fn()}
            />,
        );
        expect(
            screen.getByRole('option', {
                name: `Unavailable: home · home · ${folder ?? 'All folders'}`,
            }),
        ).toBeDisabled();
    },
);
