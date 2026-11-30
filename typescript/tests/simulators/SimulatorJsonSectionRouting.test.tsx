import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';

it('keeps section JSON edits attached to Contacts after leaving Vault', async () => {
    const device = {
        schema_version: 1,
        entry_point: { app: 'home', screen: 'home' },
        contacts: [{ id: 'retained-contact', display_name: 'Retained contact' }],
    };
    validateDeviceJson(device);
    let saved = JSON.stringify({
        simulator_json: device,
        content_json: {
            simulator_home: { vault: { folders: ['Original folder'], items: [] } },
        },
    });
    function Editor() {
        const [text, setText] = useState(saved);
        saved = text;
        return <SimulatorContentEditor text={text} disabled={false} onChange={setText} />;
    }
    await act(async () => render(<Editor />));
    const navigation = screen.getByRole('navigation', { name: 'Simulator content sections' });
    await act(async () => {
        fireEvent.click(within(navigation).getByRole('button', { name: 'Vault' }));
    });
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    const vault = '{"folders":["Preserved folder"],"items":[]}';
    await act(async () => {
        fireEvent.change(screen.getByRole('textbox', { name: 'Simulator content JSON' }), {
            target: { value: vault },
        });
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
        fireEvent.click(within(navigation).getByRole('button', { name: 'Contacts' }));
    });
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    expect(screen.getByRole('textbox', { name: 'Simulator content JSON' })).not.toHaveValue(vault);
    await act(async () => {
        fireEvent.change(screen.getByRole('textbox', { name: 'Simulator content JSON' }), {
            target: { value: '[]' },
        });
    });
    const content: unknown = JSON.parse(saved);
    expect(content).toMatchObject({
        simulator_json: { contacts: [] },
        content_json: { simulator_home: { vault: { folders: ['Preserved folder'], items: [] } } },
    });
});
