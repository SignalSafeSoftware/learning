import { useState } from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
const entry = { app: 'email', screen: 'detail', target: { kind: 'email', id: 'one' } };
const document = {
    simulator_json: {
        entry_point: entry,
        email: {
            messages: [
                {
                    id: 'one',
                    subject: 'First email',
                    body: 'First saved body',
                    from: 'one@example.test',
                    to: 'learner@example.test',
                    snippet: 'First email',
                    date_at: '2026-11-08T15:00:00Z',
                    folder_id: 'inbox',
                },
                {
                    id: 'two',
                    subject: 'Second email',
                    body: 'Second saved body',
                    from: 'two@example.test',
                    to: 'learner@example.test',
                    snippet: 'Second email',
                    date_at: '2026-11-08T16:00:00Z',
                    folder_id: 'inbox',
                },
            ].reverse(),
        },
    },
};
function Editor({ disabled = false } = {}) {
    const [text, setText] = useState(JSON.stringify(document));
    return (
        <>
            <output aria-label="Saved document">{text}</output>
            <SimulatorContentEditor text={text} onChange={setText} disabled={disabled} />
        </>
    );
}
async function settings() {
    await screen.findByLabelText('Subject');
    const shortcuts = screen.getByRole('navigation', { name: 'Simulator content sections' });
    fireEvent.click(within(shortcuts).getByRole('button', { name: 'Starting screen' }));
    await waitFor(() => expect(screen.getByLabelText('Starting app')).toHaveValue('email'));
}
it('keeps starting controls open while restoring an email and changing to another email', async () => {
    render(<Editor />);
    await settings();
    expect(screen.getByLabelText('Starting item')).toHaveValue('First email');
    fireEvent.focus(screen.getByLabelText('Starting item'));
    fireEvent.change(screen.getByLabelText('Starting items'), {
        target: { value: JSON.stringify({ kind: 'email', id: 'two' }) },
    });
    const preview = within(screen.getByRole('complementary', { name: 'Live simulator preview' }));
    await preview.findByText('Second saved body');
    expect(screen.getByLabelText('Starting app')).toHaveValue('email');
    expect(screen.queryByLabelText('Subject')).toBeNull();
    expect(screen.getByRole('button', { name: 'Starting screen' })).toHaveAttribute(
        'aria-current',
        'true',
    );
    fireEvent.change(screen.getByLabelText('Starting app'), { target: { value: 'home' } });
    await waitFor(() => expect(screen.getByLabelText('Starting app')).toHaveValue('home'));
    expect(
        JSON.parse(screen.getByLabelText('Saved document').textContent ?? '{}').simulator_json
            .entry_point,
    ).toEqual({ app: 'home', screen: 'home' });
    await preview.findByRole('button', { name: 'Settings' });
});
it('resets a saved item to Home and retains all authored content', async () => {
    render(<Editor />);
    await settings();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to Home' }));
    await waitFor(() => expect(screen.getByLabelText('Starting app')).toHaveValue('home'));
    expect(JSON.parse(screen.getByLabelText('Saved document').textContent ?? '{}')).toEqual({
        ...document,
        simulator_json: {
            ...document.simulator_json,
            entry_point: { app: 'home', screen: 'home' },
        },
    });
    expect(screen.getByLabelText('Starting item')).toHaveValue('No selected item');
});
it('keeps reset disabled for a read-only editor', async () => {
    render(<Editor disabled />);
    await settings();
    expect(screen.getByRole('button', { name: 'Reset to Home' })).toBeDisabled();
});
