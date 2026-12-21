import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorCapabilitiesContext } from '@signalsafe/simulator-react/contract/capabilities';
import type { ContactFormDetails } from '@signalsafe/simulator-react/views/contacts/contactFormModel';
import {
    SimulatorContactDetailsAdapter,
    useSimulatorContactEdits,
} from '../../src/simulators/preview/SimulatorContactFormAdapter.js';
import { SimulatorContentPreview } from '../../src/simulators/SimulatorContentPreview.js';
import { SimulatorDevicePreview } from '../../src/simulators/SimulatorDevicePreview.js';
import { readHomeContent } from '@signalsafe/simulator-editor-react/simulatorHomeContent';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import { createSimulatorDatasource } from '@signalsafe/simulator-react/datasource/datasource';
import SimulatorDeviceShell from '../../src/simulators/SimulatorDeviceShell.js';
import { templateBody } from '../authoring/staffTemplateFixture.js';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
const contact = { id: 'alice', displayName: 'Alice Example', number: '+12025550123' };
const details: ContactFormDetails = {
    identity: { firstName: 'Alice', lastName: 'Example', company: 'Authored company' },
    phones: [{ id: 'work', label: 'Work', value: '+12025550123' }],
    emails: [],
    addresses: [],
    preferredPhone: 'work',
    preferredEmail: null,
    preferredAddress: null,
};
it('uses the host contact capability for both detail actions and preserves unavailable deletion', () => {
    const remove = vi.fn(),
        back = vi.fn();
    render(
        <SimulatorCapabilitiesContext.Provider
            value={{ editContact: { state: 'unavailable', reason: 'Host is read only' } }}
        >
            <SimulatorContactDetailsAdapter
                contact={contact}
                onSave={vi.fn()}
                onBack={back}
                onDelete={remove}
            />
        </SimulatorCapabilitiesContext.Provider>,
    );
    expect(screen.getByRole('button', { name: 'Delete contact' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete contact' }));
    expect(remove).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
});
it('opens the authored contact metadata before any session edit exists', () => {
    function Host() {
        const edits = useSimulatorContactEdits({ alice: details });
        return edits.render(contact, vi.fn());
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    expect(screen.getByLabelText('Company')).toHaveValue('Authored company');
    expect(screen.getByLabelText('First name')).toHaveValue('Alice');
});
it('carries authored contact details through the real preview edit route', async () => {
    render(
        <SimulatorContentPreview
            document={{
                simulator_json: {
                    entry_point: { app: 'phone', screen: 'contacts' },
                    contacts: [
                        {
                            id: contact.id,
                            display_name: contact.displayName,
                            number: contact.number,
                        },
                    ],
                },
                content_json: { simulator_contact_details: { alice: details } },
            }}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Alice Example/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    expect(await screen.findByLabelText('Company')).toHaveValue('Authored company');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument();
});
it.each([false, true])(
    'switches the real device preview to a saved variant and reports invalid content=%s',
    async (invalid) => {
        const base = templateBody();
        render(
            <SimulatorDevicePreview
                content={{
                    simulator_json: { entry_point: { app: 'home', screen: 'home' } },
                    variants: [
                        {
                            variant_id: '00000000-0000-0000-0000-000000000301',
                            key: 'Alternate',
                            difficulty: '',
                            weight: 1,
                            content_json: {},
                            simulator_json: invalid
                                ? {
                                      entry_point: { app: 'phone', screen: 'contacts' },
                                      contacts: [
                                          { id: 'duplicate', display_name: 'First' },
                                          { id: 'duplicate', display_name: 'Second' },
                                      ],
                                  }
                                : base.simulator_json,
                        },
                    ],
                }}
            />,
        );
        expect(screen.getByRole('heading', { name: 'Device preview' })).toBeInTheDocument();
        fireEvent.change(screen.getByRole('combobox', { name: 'Preview variant' }), {
            target: { value: '00000000-0000-0000-0000-000000000301' },
        });
        if (invalid)
            expect(await screen.findByRole('alert')).toHaveTextContent('cannot be previewed');
        else expect(await screen.findByRole('button', { name: /Inbox/ })).toBeInTheDocument();
        fireEvent.change(screen.getByRole('combobox', { name: 'Preview variant' }), {
            target: { value: '' },
        });
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(await screen.findByRole('button', { name: 'Settings' })).toBeInTheDocument();
    },
);
it('notifies the owner when a preview-only Vault secret is saved and removed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const saved = vi.fn(),
        removed = vi.fn(),
        folderChanged = vi.fn();
    render(
        <SimulatorContentPreview
            document={{ simulator_json: { entry_point: { app: 'home', screen: 'home' } } }}
            onVaultSecretSave={saved}
            onVaultSecretRemove={removed}
            onVaultFolderChange={folderChanged}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Vault' }));
    fireEvent.click(screen.getByRole('button', { name: /Unfiled/ }));
    fireEvent.click(screen.getByRole('button', { name: 'New secret' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Owner notified' } });
    fireEvent.change(screen.getByLabelText('Secret'), { target: { value: 'Temporary value' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save secret' }));
    const row = await screen.findByRole('button', { name: /Owner notified/ });
    expect(saved).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Owner notified', value: 'Temporary value' }),
    );
    fireEvent.click(row);
    fireEvent.click(screen.getByRole('button', { name: 'Delete secret' }));
    await waitFor(() => expect(removed).toHaveBeenCalledWith(expect.any(String)));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'New folder' }));
    fireEvent.change(screen.getByLabelText('Folder name'), {
        target: { value: 'Temporary folder' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save folder' }));
    await waitFor(() => expect(folderChanged).toHaveBeenCalled());
    expect(screen.getByRole('heading', { name: 'Temporary folder' })).toBeInTheDocument();
});

it('notifies the owner of real preview photo edits and deletion without changing saved metadata', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const home = readHomeContent({}),
        saved = vi.fn(),
        removed = vi.fn();
    const metadata = { capturedAt: '', timeZone: '', latitude: null, longitude: null };
    home.photos.items = [
        {
            id: 'saved-photo',
            title: 'Saved photo',
            caption: '',
            asset: { name: 'saved.png', mime: 'image/png', data: 'data:image/png;base64,AAAA' },
            original: metadata,
            metadata,
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
        },
    ];
    const document = {
        simulator_json: { entry_point: { app: 'home', screen: 'home' } },
        content_json: { simulator_home: home },
    };
    const before = JSON.stringify(document);
    render(
        <SimulatorContentPreview document={document} onPhotoSave={saved} onPhotoRemove={removed} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Photos' }));
    fireEvent.click(await screen.findByRole('button', { name: /Saved photo/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit photo' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Preview title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save photo' }));
    expect(await screen.findByRole('button', { name: /Preview title/ })).toBeInTheDocument();
    expect(saved).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'saved-photo', title: 'Preview title' }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Preview title/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete photo' }));
    await waitFor(() => expect(removed).toHaveBeenCalledWith('saved-photo'));
    expect(JSON.stringify(document)).toBe(before);
});

it('retains the full-device identity validation and exact error before applying session contact edits', () => {
    const value: SimulatorDevicePayload = {
        entry_point: { app: 'phone', screen: 'contacts' },
        contacts: [
            { id: 'duplicate', display_name: 'First contact', number: '111' },
            { id: 'duplicate', display_name: 'Second contact', number: '222' },
        ],
    };
    let message = '';
    try {
        createSimulatorDatasource(value);
    } catch (error) {
        if (!(error instanceof Error)) throw error;
        message = error.message;
    }
    expect(message).toContain('unique');
    expect(() => render(<SimulatorDeviceShell value={value} />)).toThrow(message);
});

it.each([
    ['settings', 'Settings'],
    ['vault', 'Vault folders'],
    ['photos', 'Photos'],
] as const)(
    'opens an initial explicit %s authoring destination through the shared device',
    async (section, heading) => {
        const document = { simulator_json: { entry_point: { app: 'home', screen: 'home' } } };
        const view = render(
            <SimulatorContentPreview document={document} navigation={{ section, revision: 1 }} />,
        );
        expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
        view.rerender(
            <SimulatorContentPreview
                document={document}
                navigation={{ section: 'home', revision: 2 }}
            />,
        );
        expect(await screen.findByRole('button', { name: 'Settings' })).toBeInTheDocument();
    },
);
it.each([undefined, 'saved-email'])(
    'keeps exact optional email-detail targeting for %s without changing authored content',
    async (itemId) => {
        const document = {
                simulator_json: {
                    entry_point: { app: 'home', screen: 'home' },
                    email: {
                        messages: [
                            {
                                id: 'saved-email',
                                folder_id: 'inbox',
                                subject: 'Saved email',
                                from: 'sender@example.test',
                                body: 'Saved email body',
                            },
                        ],
                    },
                },
            },
            changed = vi.fn(),
            before = JSON.stringify(document);
        render(
            <SimulatorContentPreview
                document={document}
                navigation={{
                    section: 'email.detail',
                    revision: 1,
                    ...(itemId === undefined ? {} : { itemId }),
                }}
                onShortcutChange={changed}
            />,
        );
        await waitFor(() => expect(changed).toHaveBeenCalled());
        if (itemId === undefined)
            expect(screen.queryByText('Saved email body')).not.toBeInTheDocument();
        else expect(await screen.findByText('Saved email body')).toBeInTheDocument();
        expect(JSON.stringify(document)).toBe(before);
    },
);
