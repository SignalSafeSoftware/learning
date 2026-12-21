import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
vi.mock('../../src/simulators/SimulatorContentPreview.js', () => ({
    SimulatorContentPreview: () => <p>Host preview</p>,
}));
it('persists Home app metadata while preserving legacy Home and unrelated fields', () => {
    let saved = '';
    const original = {
        key: 'training',
        content_json: { retained: true },
        simulator_json: {
            entry_point: { app: 'home', screen: 'home' },
            home: { home: { widgets: [{ id: 'legacy', label: 'Retained' }] } },
        },
    };
    function Editor() {
        const [text, setText] = useState(JSON.stringify(original));
        saved = text;
        return <SimulatorContentEditor text={text} disabled={false} onChange={setText} />;
    }
    render(<Editor />);
    const shortcuts = within(
        screen.getByRole('navigation', { name: 'Simulator content sections' }),
    );
    expect(shortcuts.queryByRole('button', { name: 'Home content' })).toBeNull();
    expect(shortcuts.getByRole('button', { name: 'Settings' })).toBeTruthy();
    expect(shortcuts.getByRole('button', { name: 'Photos' })).toBeTruthy();
    fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Simulator content sections' })).getByRole(
            'button',
            { name: 'Vault' },
        ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add item to Unfiled' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Training note' } });
    expect(JSON.parse(saved)).toMatchObject({
        ...original,
        content_json: {
            retained: true,
            simulator_home: { vault: { items: [{ title: 'Training note' }] } },
        },
    });
});
