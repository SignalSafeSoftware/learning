import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
    PuckSlideContentInput,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { zSlideCursorEvent } from '@signalsafe/learning-core/content/lessonContracts/zod';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { TimelineCursorFields } from '../../src/lessons/editor/TimelineCursorFields.js';
import { cursorAnchorId } from '../../src/lessons/editor/timelineCursor.js';

afterEach(cleanup);

function fixture() {
    const snapshot = createLessonSimulatorSnapshot(
        {
            entry_point: { app: 'home', screen: 'home' },
            email: {
                messages: [
                    {
                        id: 'first-email',
                        folder_id: 'inbox',
                        subject: 'Account update',
                        from: 'first@example.test',
                        body: 'First full email body',
                    },
                    {
                        id: 'second-email',
                        folder_id: 'inbox',
                        subject: 'Account update',
                        from: 'second@example.test',
                        body: 'Second full email body',
                    },
                ],
            },
        },
        { source_note: 'Retain all metadata' },
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-15T12:00:00Z',
            name: 'Full saved phone',
        },
    );
    const data: PuckSlideContentInput = {
        root: {
            props: {
                title: 'Whole slide',
                simulator: { visible: true, size: 'medium', position: 'right', snapshot },
            },
        },
        content: [
            { type: 'Heading', props: { id: 'heading', text: 'Canvas heading' } },
            { type: 'Paragraph', props: { id: 'paragraph', text: 'Canvas paragraph' } },
        ],
    };
    const event: SlideCursorEvent = {
        id: 'cursor-one',
        command: 'cursor',
        atMs: 1000,
        durationMs: 500,
        click: true,
        color: '#123456',
        rotationDegrees: 0,
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'simulator', anchor: 'email-body', recordId: 'first-email' },
    };
    return { snapshot, data, event };
}

function form(initial = fixture()) {
    const onChange = vi.fn();
    let current = initial.event;
    function Fields() {
        const [event, setEvent] = useState(initial.event);
        current = event;
        return (
            <TimelineCursorFields
                event={event}
                data={initial.data}
                device={initial.snapshot.simulator}
                content={initial.snapshot.simulator_content}
                prefix="Event 1"
                path={['lesson', 'slides', 0, 'events', 0]}
                durationMs={6000}
                onChange={(next) => {
                    onChange(next);
                    setEvent(next);
                }}
            />
        );
    }
    const view = render(<Fields />);
    return { ...view, onChange, event: () => current };
}

it('persists duration, rotation, color and visual-click changes as one complete typed cursor variant', () => {
    const initial = fixture();
    const sourceBefore = JSON.stringify({ data: initial.data, snapshot: initial.snapshot });
    const eventBefore = JSON.stringify(initial.event);
    const state = form(initial);
    fireEvent.change(
        screen.getByRole('spinbutton', { name: 'Event 1 cursor duration (seconds)' }),
        {
            target: { value: '0.75' },
        },
    );
    expect(state.event()).toEqual({ ...initial.event, durationMs: 750 });
    fireEvent.change(
        screen.getByRole('spinbutton', { name: 'Event 1 cursor rotation (degrees)' }),
        {
            target: { value: '45' },
        },
    );
    fireEvent.change(screen.getByLabelText('Event 1 cursor color'), {
        target: { value: '#d13b7a' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show a visual click ring on arrival' }));
    expect(state.event()).toEqual({
        ...initial.event,
        durationMs: 750,
        rotationDegrees: 45,
        color: '#d13b7a',
        click: false,
    });
    expect(state.onChange).toHaveBeenCalledTimes(4);
    for (const [event] of state.onChange.mock.calls)
        expect(zSlideCursorEvent.safeParse(event).success).toBe(true);
    expect(state.event()).not.toHaveProperty('destination');
    expect(JSON.stringify({ data: initial.data, snapshot: initial.snapshot })).toBe(sourceBefore);
    expect(JSON.stringify(initial.event)).toBe(eventBefore);
});

it('selects exact canvas and saved-email anchors independently without changing source or starting page', () => {
    const initial = fixture();
    const before = JSON.stringify(initial);
    const state = form(initial);
    const from = screen.getByRole('combobox', { name: 'Event 1 cursor from' });
    const paragraph = within(from).getByRole('option', { name: '2. Paragraph · Canvas paragraph' });
    fireEvent.change(from, { target: { value: paragraph.getAttribute('value') } });
    const to = screen.getByRole('combobox', { name: 'Event 1 cursor to' });
    const second = within(to).getByRole('option', {
        name: 'Email · Account update (second-email) · Email body',
    });
    fireEvent.change(to, { target: { value: second.getAttribute('value') } });
    expect(state.event()).toEqual({
        ...initial.event,
        from: { kind: 'component', componentId: 'paragraph' },
        to: { kind: 'simulator', anchor: 'email-body', recordId: 'second-email' },
    });
    expect(zSlideCursorEvent.safeParse(state.event()).success).toBe(true);
    expect(state.onChange).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(initial)).toBe(before);
});

it('recognizes canonical saved anchors independently of JSON object key order', () => {
    const initial = fixture();
    initial.event.from = { componentId: 'heading', kind: 'component' };
    initial.event.to = { recordId: 'second-email', anchor: 'email-body', kind: 'simulator' };
    const state = form(initial);
    const from = screen.getByRole('combobox', { name: 'Event 1 cursor from' });
    const to = screen.getByRole('combobox', { name: 'Event 1 cursor to' });
    expect(from).toHaveValue(cursorAnchorId({ kind: 'component', componentId: 'heading' }));
    expect(to).toHaveValue(
        cursorAnchorId({ kind: 'simulator', anchor: 'email-body', recordId: 'second-email' }),
    );
    expect(from).not.toHaveAttribute('aria-invalid');
    expect(to).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(state.onChange).not.toHaveBeenCalled();
});

it('retains both missing references with accessible diagnostics until the author explicitly chooses replacements', () => {
    const initial = fixture();
    initial.event.from = { kind: 'component', componentId: 'deleted-heading' };
    initial.event.to = { kind: 'simulator', anchor: 'email-body', recordId: 'missing-email' };
    const before = JSON.stringify(initial);
    const state = form(initial);
    const from = screen.getByRole('combobox', { name: 'Event 1 cursor from' });
    const to = screen.getByRole('combobox', { name: 'Event 1 cursor to' });
    expect(from).toHaveValue(cursorAnchorId(initial.event.from));
    expect(to).toHaveValue(cursorAnchorId(initial.event.to));
    expect(from).toHaveAttribute('aria-invalid', 'true');
    expect(to).toHaveAttribute('aria-invalid', 'true');
    expect(from).toHaveAccessibleDescription(/no longer exists/i);
    expect(to).toHaveAccessibleDescription(/saved reference has been kept/i);
    expect(within(from).getByRole('option', { name: 'Unavailable target' })).toBeDisabled();
    expect(within(to).getByRole('option', { name: 'Unavailable target' })).toBeDisabled();
    expect(state.onChange).not.toHaveBeenCalled();
    fireEvent.change(from, {
        target: { value: cursorAnchorId({ kind: 'component', componentId: 'heading' }) },
    });
    expect(from).not.toHaveAttribute('aria-invalid');
    expect(to).toHaveValue(cursorAnchorId(initial.event.to));
    fireEvent.change(to, {
        target: { value: cursorAnchorId({ kind: 'simulator', anchor: 'screen' }) },
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(state.event()).toMatchObject({
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'simulator', anchor: 'screen' },
    });
    expect(JSON.stringify(initial)).toBe(before);
});

it('keeps a hidden simulator reference selected and explains why it cannot be seen', () => {
    const initial = fixture();
    initial.data.root.props.simulator.visible = false;
    const before = JSON.stringify(initial);
    const state = form(initial);
    const to = screen.getByRole('combobox', { name: 'Event 1 cursor to' });
    expect(to).toHaveValue(cursorAnchorId(initial.event.to));
    expect(to).toHaveAttribute('aria-invalid', 'true');
    expect(to).toHaveAccessibleDescription(/simulator is hidden on this slide/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/simulator is hidden/i);
    expect(state.onChange).not.toHaveBeenCalled();
    expect(JSON.stringify(initial)).toBe(before);
});
