import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorContentPreview } from '../../src/simulators/SimulatorContentPreview.js';

afterEach(cleanup);
const document = {
    simulator_json: {
        entry_point: { app: 'home', screen: 'home' },
        home: {},
        contacts: [{ id: 'alice', display_name: 'Alice Example', number: '+12025550123' }],
        phone: {
            history: [
                {
                    id: 'call',
                    number: '+12025550123',
                    name: 'Alice Example',
                    direction: 'missed',
                    timestamp: '2026-11-07T12:00:00Z',
                },
            ],
        },
        email: {
            messages: [
                {
                    id: 'mail',
                    folder_id: 'inbox',
                    subject: 'Authored email',
                    from: 'alice@example.test',
                },
            ],
            detail: {
                id: 'mail',
                subject: 'Authored email',
                from: 'alice@example.test',
                body: 'Authored email body',
                date_at: '2026-11-07T12:00:00Z',
            },
        },
    },
    content_json: {
        simulator_conversations: [
            {
                id: 'thread',
                contact_name: 'Alice Example',
                contact_number: '+12025550123',
                last_at: '2026-11-07T12:00:00Z',
                messages: [
                    { from: 'them', text: 'Authored message', timestamp: '2026-11-07T12:00:00Z' },
                ],
            },
        ],
    },
};
const button = (name: string) => screen.getByRole('button', { name });
function contacts() {
    fireEvent.click(button('Phone'));
    fireEvent.click(button('Contacts'));
}
it('uses demo contact navigation for details, Edit, Add, Save, cancel and delete without changing authored data', async () => {
    const original = JSON.stringify(document);
    render(<SimulatorContentPreview document={document} />);
    contacts();
    fireEvent.click(screen.getByRole('button', { name: /Alice Example/ }));
    expect(screen.queryByLabelText('First name')).toBeNull();
    fireEvent.click(button('Edit contact'));
    expect(screen.getByLabelText('First name')).toHaveValue('Alice');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Temporary' } });
    fireEvent.click(button('Save contact'));
    await waitFor(() => expect(button('Phone')).toBeDefined());
    contacts();
    expect(screen.getByRole('button', { name: /Temporary Example/ })).toBeDefined();
    fireEvent.click(button('Add contact'));
    expect(screen.getByLabelText('First name')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Discarded' } });
    fireEvent.click(button('Back'));
    contacts();
    expect(screen.queryByRole('button', { name: /Discarded/ })).toBeNull();
    fireEvent.click(button('Add contact'));
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'New Contact' } });
    fireEvent.click(button('Save contact'));
    contacts();
    fireEvent.click(screen.getByRole('button', { name: /New Contact/ }));
    fireEvent.click(button('Delete contact'));
    expect(screen.queryByRole('button', { name: /New Contact/ })).toBeNull();
    expect(JSON.stringify(document)).toBe(original);
});
it('provides the package Home, Photos, Vault, Settings and mailbox routes', async () => {
    render(<SimulatorContentPreview document={document} />);
    fireEvent.click(button('Photos'));
    expect(screen.getByRole('heading', { name: 'Photos' })).toBeDefined();
    fireEvent.click(button('Back'));
    fireEvent.click(button('Vault'));
    expect(screen.getByRole('heading', { name: 'Vault folders' })).toBeDefined();
    fireEvent.click(button('Back'));
    fireEvent.click(button('Settings'));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeDefined();
    fireEvent.click(button('Back'));
    fireEvent.click(button('Email'));
    fireEvent.click(screen.getByRole('button', { name: /Inbox/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Authored email/ }));
    await screen.findByText('Authored email body');
    fireEvent.click(button('Reply'));
    expect(await screen.findByLabelText('TO')).toHaveValue('alice@example.test');
    expect(screen.getAllByRole('button', { name: 'Back' })).toHaveLength(1);
});
it('retains replies and new SMS conversations in preview state only', async () => {
    const original = JSON.stringify(document);
    render(<SimulatorContentPreview document={document} />);
    fireEvent.click(button('Messages'));
    fireEvent.click(screen.getByRole('button', { name: /Alice Example/ }));
    fireEvent.change(screen.getByLabelText('Reply to message'), {
        target: { value: 'Preview reply' },
    });
    fireEvent.click(button('Send'));
    expect(await screen.findByText('Preview reply')).toBeDefined();
    fireEvent.click(button('Back'));
    fireEvent.click(button('New thread'));
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+12025550999' } });
    fireEvent.change(screen.getByLabelText('Message body'), {
        target: { value: 'New preview conversation' },
    });
    fireEvent.click(button('Send'));
    const row = await screen.findByRole('button', { name: /New preview conversation/ });
    fireEvent.click(row);
    expect(await screen.findByText('New preview conversation')).toBeDefined();
    expect(JSON.stringify(document)).toBe(original);
});

it.each([false, true])(
    'opens Add with no phone content and empty/absent contacts (%s)',
    (includeContacts) => {
        const empty = {
            simulator_json: {
                entry_point: { app: 'home', screen: 'home' },
                ...(includeContacts ? { contacts: [] } : {}),
            },
        };
        const view = render(<SimulatorContentPreview document={empty} />);
        contacts();
        fireEvent.click(button('History'));
        expect(screen.queryByText('No phone for this scenario.')).toBeNull();
        fireEvent.click(button('Contacts'));
        fireEvent.click(button('Add contact'));
        expect(screen.queryByText('No phone for this scenario.')).toBeNull();
        expect(screen.getByLabelText('First name')).toHaveValue('');
        fireEvent.change(screen.getByLabelText('First name'), {
            target: { value: 'First Contact' },
        });
        fireEvent.click(button('Save contact'));
        contacts();
        expect(screen.getByRole('button', { name: /First Contact/ })).toBeDefined();
        view.unmount();
        render(<SimulatorContentPreview document={empty} />);
        contacts();
        expect(screen.queryByRole('button', { name: /First Contact/ })).toBeNull();
    },
);

it('applies temporary appearance and regional settings through the shared Settings screen', () => {
    const view = render(<SimulatorContentPreview document={document} />);
    fireEvent.click(button('Settings'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Theme' }), {
        target: { value: 'ocean' },
    });
    fireEvent.click(button('Apply appearance'));
    expect(view.container.querySelector('.simulator-host-device')?.getAttribute('style')).toContain(
        '#f2f7fc',
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Time format' }), {
        target: { value: '24' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Time zone' }), {
        target: { value: 'UTC' },
    });
    fireEvent.click(button('Save regional settings'));
    fireEvent.click(button('Back'));
    expect(view.container.querySelector('.prototype-home-clock strong')?.textContent).not.toMatch(
        /AM|PM/u,
    );
    fireEvent.click(button('Settings'));
    expect(screen.getByRole('combobox', { name: 'Time format' })).toHaveValue('24');
    fireEvent.click(button('Reset appearance'));
    expect(
        view.container.querySelector('.simulator-host-device')?.getAttribute('style'),
    ).not.toContain('#f2f7fc');
});
it('persists a temporary Vault record through the shared editor and app navigation', async () => {
    render(<SimulatorContentPreview document={document} />);
    fireEvent.click(button('Vault'));
    fireEvent.click(screen.getByRole('button', { name: /Unfiled/ }));
    fireEvent.click(button('New secret'));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Preview secret' } });
    fireEvent.change(screen.getByLabelText('Secret'), { target: { value: 'Temporary value' } });
    fireEvent.click(button('Save secret'));
    expect(await screen.findByRole('button', { name: /Preview secret/ })).toBeDefined();
    fireEvent.click(button('Back'));
    fireEvent.click(button('Back'));
    fireEvent.click(button('Photos'));
    fireEvent.click(button('Back'));
    fireEvent.click(button('Vault'));
    fireEvent.click(screen.getByRole('button', { name: /Unfiled/ }));
    expect(await screen.findByRole('button', { name: /Preview secret/ })).toBeDefined();
});

it('opens each sidebar destination through shared pages and repeats navigation without changing authored data', async () => {
    const authored = {
        ...document,
        simulator_json: {
            ...document.simulator_json,
            directory: [
                {
                    id: 'trusted',
                    label: 'Trusted bank',
                    number: '+12025550199',
                    description: 'Verify independently',
                },
            ],
        },
    };
    const before = JSON.stringify(authored);
    const { rerender } = render(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'contacts', revision: 1 }}
        />,
    );
    await screen.findByRole('button', { name: /Alice Example/ });
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'contacts', revision: 2 }}
        />,
    );
    await screen.findByRole('button', { name: /Alice Example/ });
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'email', revision: 3 }}
        />,
    );
    await screen.findByRole('button', { name: /Inbox/ });
    fireEvent.click(screen.getByRole('button', { name: /Inbox/ }));
    await screen.findByRole('button', { name: /Authored email/ });
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'email', revision: 4 }}
        />,
    );
    await screen.findByRole('button', { name: /Inbox/ });
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'messages', revision: 5 }}
        />,
    );
    await screen.findByPlaceholderText('Search threads');
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'phone', revision: 6 }}
        />,
    );
    await screen.findByText('Call History');
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'home', revision: 7 }}
        />,
    );
    await screen.findByRole('button', { name: 'Settings' });
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'internet', revision: 8 }}
        />,
    );
    expect(
        (await screen.findAllByRole('searchbox', { name: 'Search or enter address' })).length,
    ).toBeGreaterThan(0);
    rerender(
        <SimulatorContentPreview
            document={authored}
            navigation={{ section: 'entry_point', revision: 9 }}
        />,
    );
    await screen.findByRole('button', { name: 'Settings' });
    expect(JSON.stringify(authored)).toBe(before);
});

it('reports matching shortcuts for preview navigation and nested contact pages', async () => {
    const changed = vi.fn();
    render(<SimulatorContentPreview document={document} onShortcutChange={changed} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith(undefined));
    fireEvent.click(button('Phone'));
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith('phone'));
    fireEvent.click(button('Contacts'));
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith('contacts'));
    fireEvent.click(screen.getByRole('button', { name: /Alice Example/ }));
    fireEvent.click(button('Edit contact'));
    expect(changed).toHaveBeenLastCalledWith('contacts');
    fireEvent.click(button('Back'));
    await waitFor(() => expect(button('Phone')).toBeDefined());
    fireEvent.click(button('Email'));
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith('email'));
    fireEvent.click(button('Back'));
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith(undefined));
});

it('updates an open email in place, uses authored recipients, and shows unknown dates honestly', async () => {
    const authored = {
        ...document,
        simulator_json: {
            ...document.simulator_json,
            email: {
                messages: [
                    {
                        id: 'live-mail',
                        folder_id: 'inbox',
                        subject: 'Live subject',
                        from: 'sender@example.test',
                        to: 'first@example.test',
                        body: 'Original live body',
                        date_at: '2026-11-01T12:00:00Z',
                    },
                ],
            },
        },
    };
    const { rerender } = render(<SimulatorContentPreview document={authored} />);
    fireEvent.click(button('Email'));
    fireEvent.click(await screen.findByRole('button', { name: /Inbox/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Live subject/ }));
    expect(await screen.findByText('Original live body')).toBeDefined();
    const next = {
        ...authored,
        simulator_json: {
            ...authored.simulator_json,
            email: {
                messages: [
                    {
                        ...authored.simulator_json.email.messages[0],
                        body: 'Updated live body',
                        to: 'changed@example.test',
                        cc: 'copy@example.test',
                        bcc: 'hidden@example.test',
                        date_at: '',
                    },
                ],
            },
        },
    };
    rerender(<SimulatorContentPreview document={next} />);
    expect(await screen.findByText('Updated live body')).toBeDefined();
    expect(await screen.findByText('To: changed@example.test')).toBeDefined();
    expect(screen.getByText('CC: copy@example.test')).toBeDefined();
    expect(screen.getByText('BCC: hidden@example.test')).toBeDefined();
    expect(screen.getByText('Date not set')).toBeDefined();
    expect(screen.queryByText(/1969|1970/)).toBeNull();
    rerender(
        <SimulatorContentPreview
            document={{
                ...next,
                simulator_json: { ...next.simulator_json, email: { messages: [] } },
            }}
        />,
    );
    await waitFor(() => expect(screen.queryByText('Updated live body')).toBeNull());
});

it('renders authored browser content, Home widgets and Settings sections using shared pages', async () => {
    const authored = {
        ...document,
        simulator_json: {
            ...document.simulator_json,
            internet: {
                pages: [
                    {
                        id: 'portal',
                        title: 'Authored portal',
                        url: 'https://portal.example.test',
                        layout: 'centered',
                        content: 'Authored portal body',
                    },
                ],
            },
            home: {
                home: { widgets: [{ id: 'widget', label: 'Authored widget' }] },
                settings: { sections: [{ id: 'custom', title: 'Authored settings section' }] },
            },
        },
    };
    render(<SimulatorContentPreview document={authored} />);
    expect(screen.getByText('Authored widget')).toBeDefined();
    fireEvent.click(button('Settings'));
    expect(screen.getByText('Authored settings section')).toBeDefined();
    fireEvent.click(button('Back'));
    fireEvent.click(button('Internet'));
    expect((await screen.findByTitle('Authored portal')).getAttribute('srcdoc')).toContain(
        'Authored portal body',
    );
    expect(screen.getByRole('searchbox', { name: 'Search or enter address' })).toHaveValue(
        'https://portal.example.test',
    );
});

it('reports the opened preview conversation to the authoring collection selection', async () => {
    const onConversationSelect = vi.fn();
    render(
        <SimulatorContentPreview
            document={document}
            navigation={{ section: 'messages', revision: 1 }}
            onConversationSelect={onConversationSelect}
        />,
    );
    await screen.findByPlaceholderText('Search threads');
    fireEvent.click(await screen.findByRole('button', { name: /Alice Example/ }));
    expect(onConversationSelect).toHaveBeenCalledWith('thread');
});

it('keeps the selected voicemail, live edits and editor selection synchronized', async () => {
    const onCallSelect = vi.fn();
    const authored = {
        simulator_json: {
            entry_point: { app: 'phone', screen: 'history' },
            phone: {
                calls: [
                    {
                        id: 'first',
                        type: 'voicemail',
                        name: 'First caller',
                        number: '111',
                        transcript: 'First message',
                    },
                    {
                        id: 'second',
                        type: 'voicemail',
                        name: 'Second caller',
                        number: '222',
                        transcript: 'Second message',
                    },
                ],
            },
        },
    };
    const { rerender } = render(
        <SimulatorContentPreview
            document={authored}
            selectedCallId="second"
            onCallSelect={onCallSelect}
        />,
    );
    expect(await screen.findByText('Second message')).toBeDefined();
    expect(screen.queryByText('First message')).toBeNull();
    const updated = {
        simulator_json: {
            ...authored.simulator_json,
            phone: {
                calls: authored.simulator_json.phone.calls.map((call) =>
                    call.id === 'second' ? { ...call, transcript: 'Updated second message' } : call,
                ),
            },
        },
    };
    rerender(
        <SimulatorContentPreview
            document={updated}
            selectedCallId="second"
            onCallSelect={onCallSelect}
        />,
    );
    expect(await screen.findByText('Updated second message')).toBeDefined();
    fireEvent.click(button('Back'));
    await waitFor(() => expect(onCallSelect).toHaveBeenCalledWith(undefined));
    fireEvent.click(await screen.findByRole('button', { name: /First caller/ }));
    await waitFor(() => expect(onCallSelect).toHaveBeenCalledWith('first'));
    expect(await screen.findByText('First message')).toBeDefined();
});

it('reports direct Vault, Settings and Photos shortcuts and clears them on Home', async () => {
    const changed = vi.fn();
    render(<SimulatorContentPreview document={document} onShortcutChange={changed} />);
    for (const [title, key] of [
        ['Vault', 'vault'],
        ['Photos', 'photos'],
        ['Settings', 'settings'],
    ] as const) {
        fireEvent.click(button(title));
        await waitFor(() => expect(changed).toHaveBeenLastCalledWith(key));
        fireEvent.click(button('Back'));
        await waitFor(() => expect(changed).toHaveBeenLastCalledWith(undefined));
    }
});
