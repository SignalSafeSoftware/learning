import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SimulatorEntryPoint } from '@signalsafe/simulator-core/devicePayload';
import { SimulatorContentPreview } from '../../src/simulators/SimulatorContentPreview.js';
import { conversationDevice } from '../../src/simulators/preview/simulatorConversationsAdapter.js';
afterEach(cleanup);
const timestamp = '2026-11-09T16:00:00Z';
const base = {
    simulator_json: {
        entry_point: { app: 'home', screen: 'home' },
        contacts: [{ id: 'alice', display_name: 'Alice Chen', number: '+12025550110' }],
        phone: {
            calls: [
                {
                    id: 'call',
                    type: 'incoming',
                    caller_name: 'Travel Desk',
                    number: '+61255500123',
                    timestamp,
                    transcript: 'Confirm itinerary',
                },
            ],
        },
    },
    content_json: {
        simulator_conversations: [
            {
                id: 'first',
                contact_name: 'Other',
                contact_number: '+12025550199',
                last_at: timestamp,
                messages: [{ from: 'them', text: 'Other thread', timestamp }],
            },
            {
                id: 'thread',
                contact_name: 'Sender',
                contact_number: '+12025550198',
                last_at: timestamp,
                messages: [{ from: 'them', text: 'Selected conversation', timestamp }],
            },
        ],
        simulator_home: {
            vault: {
                folders: ['Unfiled'],
                items: [
                    {
                        id: 'secret',
                        title: 'Testing',
                        type: 'secret',
                        folder: 'Unfiled',
                        username: '',
                        value: 'Stored secret',
                        site: '',
                        notes: 'Saved notes',
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    },
                ],
            },
        },
    },
};
it.each<[string, SimulatorEntryPoint]>([
    ['Home', { app: 'home', screen: 'home' }],
    [
        'conversation',
        {
            app: 'messages',
            screen: 'thread_detail',
            target: { kind: 'conversation', id: 'thread' },
        },
    ],
    ['incoming call', { app: 'phone', screen: 'history', target: { kind: 'call', id: 'call' } }],
    [
        'Vault folder',
        { app: 'home', screen: 'home', target: { kind: 'vault-folder', folder: 'Unfiled' } },
    ],
    ['Vault entry', { app: 'home', screen: 'home', target: { kind: 'vault-entry', id: 'secret' } }],
    ['Call History', { app: 'phone', screen: 'history' }],
    ['contact', { app: 'phone', screen: 'contacts', target: { kind: 'contact', id: 'alice' } }],
])(
    'reopens the saved %s starting position and reports it without mutating content',
    async (name, entry) => {
        const document = {
            ...base,
            simulator_json: { ...base.simulator_json, entry_point: entry },
        };
        const original = JSON.stringify(document);
        const changed = vi.fn();
        render(<SimulatorContentPreview document={document} onStartingPositionChange={changed} />);
        if (name === 'Home')
            expect(await screen.findByRole('button', { name: 'Settings' })).toBeDefined();
        if (name === 'conversation')
            expect(await screen.findByText('Selected conversation')).toBeDefined();
        if (name === 'incoming call')
            expect(await screen.findByText('Incoming call')).toBeDefined();
        if (name === 'Vault folder')
            expect(await screen.findByDisplayValue('Unfiled')).toBeDefined();
        if (name === 'Vault entry')
            expect(await screen.findByDisplayValue('Saved notes')).toBeDefined();
        if (name === 'Call History') expect(await screen.findByText('Call History')).toBeDefined();
        if (name === 'contact')
            expect(await screen.findByRole('button', { name: 'Edit contact' })).toBeDefined();
        await waitFor(() => expect(changed).toHaveBeenLastCalledWith(entry));
        expect(JSON.stringify(document)).toBe(original);
    },
);
it('serializes the selected conversation into the runtime device payload', () => {
    const device = conversationDevice({
        ...base,
        simulator_json: {
            ...base.simulator_json,
            entry_point: {
                app: 'messages',
                screen: 'thread_detail',
                target: { kind: 'conversation', id: 'thread' },
            },
        },
    });
    expect(device.messages).toMatchObject({
        thread_detail: { id: 'thread', messages: [{ text: 'Selected conversation' }] },
    });
});

it('restores the saved conversation after browsing another conversation', async () => {
    const document = {
        ...base,
        simulator_json: {
            ...base.simulator_json,
            entry_point: {
                app: 'messages',
                screen: 'thread_detail',
                target: { kind: 'conversation', id: 'thread' },
            },
        },
    };
    const { rerender } = render(<SimulatorContentPreview document={document} />);
    await screen.findByText('Selected conversation');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: /Other/ }));
    await screen.findByText('Other thread');
    rerender(
        <SimulatorContentPreview
            document={document}
            navigation={{ section: 'entry_point', revision: 1 }}
        />,
    );
    await screen.findByText('Selected conversation');
    expect(screen.queryByText('Other thread')).toBeNull();
});
it('changes an existing preview to a newly selected contact starting item', async () => {
    const initial = {
        ...base,
        simulator_json: { ...base.simulator_json, entry_point: { app: 'home', screen: 'home' } },
    };
    const { rerender } = render(<SimulatorContentPreview document={initial} />);
    await screen.findByRole('button', { name: 'Settings' });
    rerender(
        <SimulatorContentPreview
            document={{
                ...initial,
                simulator_json: {
                    ...initial.simulator_json,
                    entry_point: {
                        app: 'phone',
                        screen: 'contacts',
                        target: { kind: 'contact', id: 'alice' },
                    },
                },
            }}
        />,
    );
    expect(await screen.findByRole('button', { name: 'Edit contact' })).toBeVisible();
});
