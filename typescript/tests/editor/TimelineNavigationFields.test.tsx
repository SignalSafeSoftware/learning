import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import type {
    JsonObjectInput,
    SlideSimulatorDestination,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { lessonSimulatorDestinationId } from '../../src/lessons/editor/LessonSimulatorNavigation.js';
import { TimelineNavigationFields } from '../../src/lessons/editor/TimelineNavigationFields.js';

afterEach(cleanup);

const home: SlideSimulatorDestination = { app: SimulatorApp.Home, screen: 'home' };
const firstEmail: SlideSimulatorDestination = {
    app: SimulatorApp.Email,
    screen: 'detail',
    target: { kind: 'email', id: 'first-email' },
};
const secondEmail: SlideSimulatorDestination = {
    app: SimulatorApp.Email,
    screen: 'detail',
    target: { kind: 'email', id: 'second-email' },
};

function savedSimulator() {
    return createLessonSimulatorSnapshot(
        {
            entry_point: home,
            email: {
                messages: [
                    {
                        id: 'first-email',
                        folder_id: 'inbox',
                        subject: 'Account update',
                        from: 'first@example.test',
                        body: 'First complete email body.',
                    },
                    {
                        id: 'second-email',
                        folder_id: 'inbox',
                        subject: 'Account update',
                        from: 'second@example.test',
                        body: 'Second complete email body.',
                    },
                ],
            },
            internet: {
                pages: [{ id: 'AccountPage', title: 'Account page', url: 'https://example.test' }],
            },
        },
        {
            simulator_conversations: [
                {
                    id: 'first-thread',
                    contact_name: 'Same contact',
                    contact_number: '+12025550198',
                    last_at: '2026-11-15T12:00:00Z',
                    messages: [{ from: 'them', text: 'First saved conversation' }],
                },
                {
                    id: 'second-thread',
                    contact_name: 'Same contact',
                    contact_number: '+12025550199',
                    last_at: '2026-11-15T13:00:00Z',
                    messages: [{ from: 'them', text: 'Second saved conversation' }],
                },
            ],
            simulator_home: { vault: { folders: ['Important'], items: [] } },
        },
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-15T12:00:00Z',
            name: 'Full saved simulator',
        },
    );
}

it('selects the exact second email from a full saved source without changing its starting page or metadata', () => {
    const saved = savedSimulator();
    const before = JSON.stringify(saved);
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 1"
            value={firstEmail}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 1 destination' });
    expect(field).toHaveValue(lessonSimulatorDestinationId(firstEmail));
    const emails = within(field).getByRole('group', { name: 'Email' });
    expect(
        within(emails).getByRole('option', { name: 'Email · Account update (first-email)' }),
    ).toBeInTheDocument();
    const second = within(emails).getByRole('option', {
        name: 'Email · Account update (second-email)',
    });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: second.getAttribute('value') } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(secondEmail);
    expect(JSON.stringify(saved)).toBe(before);
    expect(saved.simulator.entry_point).toEqual(home);
});

it('uses authored conversation IDs to distinguish identical display names', () => {
    const saved = savedSimulator();
    const before = JSON.stringify(saved);
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 2"
            value={home}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 2 destination' });
    const second = screen.getByRole('option', {
        name: 'Messages · Same contact (second-thread)',
    });
    fireEvent.change(field, { target: { value: second.getAttribute('value') } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
        app: SimulatorApp.Messages,
        screen: 'thread_detail',
        target: { kind: 'conversation', id: 'second-thread' },
    });
    expect(JSON.stringify(saved)).toBe(before);
});

it('keeps a removed destination visible after a source changes without choosing another email', () => {
    const saved = savedSimulator();
    const replacement = savedSimulator();
    const messages = replacement.simulator.email?.messages;
    if (!messages) throw new Error('Missing test email messages');
    replacement.simulator.email = { messages: messages.filter((row) => row.id === 'first-email') };
    const before = JSON.stringify({ saved, replacement, value: secondEmail });
    const onChange = vi.fn();
    const view = render(
        <TimelineNavigationFields
            prefix="Event 3"
            value={secondEmail}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    view.rerender(
        <TimelineNavigationFields
            prefix="Event 3"
            value={secondEmail}
            device={replacement.simulator}
            content={replacement.simulator_content}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 3 destination' });
    expect(field).toHaveValue(lessonSimulatorDestinationId(secondEmail));
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(/unavailable in the selected simulator/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/unavailable/i);
    expect(
        within(field).getByRole('option', { name: /Unavailable: email · detail · second-email/ }),
    ).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
    expect(JSON.stringify({ saved, replacement, value: secondEmail })).toBe(before);
    fireEvent.change(field, { target: { value: lessonSimulatorDestinationId(home) } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(home);
});

it.each<SlideSimulatorDestination>([
    { app: SimulatorApp.Email, screen: 'detail' },
    { app: SimulatorApp.Email, screen: 'detail', target: { kind: 'contact', id: 'first-email' } },
    { app: SimulatorApp.Internet, screen: 'accountpage' },
    { app: SimulatorApp.Home, screen: 'compose' },
])('preserves an incompatible exact destination without a first-record fallback: %j', (value) => {
    const saved = savedSimulator();
    const before = JSON.stringify({ saved, value });
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 4"
            value={value}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 4 destination' });
    expect(field).toHaveValue(lessonSimulatorDestinationId(value));
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/unavailable/i);
    expect(onChange).not.toHaveBeenCalled();
    expect(JSON.stringify({ saved, value })).toBe(before);
});

it('accepts a case-sensitive browser page and selects it without altering the source', () => {
    const saved = savedSimulator();
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 5"
            value={home}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 5 destination' });
    const page = screen.getByRole('option', { name: 'Internet · Account page (AccountPage)' });
    fireEvent.change(field, { target: { value: page.getAttribute('value') } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
        app: SimulatorApp.Internet,
        screen: 'AccountPage',
    });
});

it('marks duplicate record IDs unavailable while allowing an unambiguous destination', () => {
    const saved = savedSimulator();
    const messages = saved.simulator.email?.messages;
    if (!messages || !messages[0]) throw new Error('Missing test email messages');
    saved.simulator.email = { messages: [...messages, { ...messages[0] }] };
    const before = JSON.stringify(saved);
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 6"
            value={firstEmail}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 6 destination' });
    expect(field).toHaveAccessibleDescription(/duplicate record IDs/i);
    expect(
        within(field).queryByRole('option', { name: /Account update \(first-email\)/ }),
    ).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: lessonSimulatorDestinationId(secondEmail) } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(secondEmail);
    expect(JSON.stringify(saved)).toBe(before);
});

it('shows a safe diagnostic for malformed authored metadata while retaining the current value', () => {
    const malformed: JsonObjectInput = { simulator_conversations: 'malformed' };
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 7"
            value={secondEmail}
            device={savedSimulator().simulator}
            content={malformed}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('combobox', { name: 'Event 7 destination' });
    expect(field).toHaveValue(lessonSimulatorDestinationId(secondEmail));
    expect(field).toHaveAccessibleDescription(/could not be loaded/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/check the selected simulator content/i);
    expect(onChange).not.toHaveBeenCalled();
    expect(malformed).toEqual({ simulator_conversations: 'malformed' });
});

it('keeps event labels independently associated and supports disabling authoring', () => {
    const saved = savedSimulator();
    const onChange = vi.fn();
    render(
        <>
            <TimelineNavigationFields
                prefix="Event 8"
                value={home}
                device={saved.simulator}
                onChange={onChange}
            />
            <TimelineNavigationFields
                prefix="Event 9"
                value={secondEmail}
                device={saved.simulator}
                onChange={onChange}
                disabled
            />
        </>,
    );
    const first = screen.getByRole('combobox', { name: 'Event 8 destination' });
    const second = screen.getByRole('combobox', { name: 'Event 9 destination' });
    expect(first).toBeEnabled();
    expect(second).toBeDisabled();
    expect(first.id).not.toBe(second.id);
    expect(onChange).not.toHaveBeenCalled();
});

it('recognizes a reopened destination independently of JSON property order', () => {
    const saved = savedSimulator();
    const value: SlideSimulatorDestination = {
        target: { id: 'second-email', kind: 'email' },
        screen: 'detail',
        app: SimulatorApp.Email,
    };
    const onChange = vi.fn();
    render(
        <TimelineNavigationFields
            prefix="Event 10"
            value={value}
            device={saved.simulator}
            content={saved.simulator_content}
            onChange={onChange}
        />,
    );
    expect(screen.getByRole('combobox', { name: 'Event 10 destination' })).toHaveValue(
        lessonSimulatorDestinationId(secondEmail),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Unavailable:/ })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
});
