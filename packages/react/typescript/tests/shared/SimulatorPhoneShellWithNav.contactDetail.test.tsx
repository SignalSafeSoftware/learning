import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';

import SimulatorDeviceShell from '../../src/simulators/SimulatorDeviceShell.js';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';

function buildContactsDevice(): SimulatorDevicePayload {
    return {
        entry_point: { app: 'phone', screen: 'contacts' },
        contacts: [
            {
                id: 'alice',
                display_name: 'Alice Chen',
                number: '+1-555-100-2000',
                email: 'alice@example.com',
            },
            {
                id: 'bob',
                display_name: 'Bob Smith',
                number: '+1-555-200-3000',
                email: 'bob@example.com',
            },
        ],
    };
}

function renderContactsDevice() {
    return render(<SimulatorDeviceShell value={buildContactsDevice()} />);
}

describe('SimulatorDeviceShell contact detail', () => {
    afterEach(() => {
        cleanup();
    });

    it.each([[], undefined])(
        'adds a temporary contact from an empty contacts payload %s',
        async (contacts) => {
            const device = buildContactsDevice();
            if (contacts === undefined) delete device.contacts;
            else device.contacts = contacts;
            const view = render(<SimulatorDeviceShell value={device} />);
            fireEvent.click(view.getByRole('button', { name: 'Add contact' }));
            expect(view.getByLabelText('First name')).toHaveValue('');
            expect(view.queryByText('No phone for this scenario.')).toBeNull();
            fireEvent.click(view.getByRole('button', { name: 'Back' }));
            expect(view.queryByLabelText('First name')).toBeNull();
            fireEvent.click(view.getByRole('button', { name: 'Add contact' }));
            fireEvent.change(view.getByLabelText('First name'), { target: { value: 'New' } });
            fireEvent.change(view.getByLabelText('Last name'), { target: { value: 'Contact' } });
            fireEvent.click(view.getByRole('button', { name: 'Save contact' }));
            await waitFor(() =>
                expect(view.getByRole('button', { name: /New Contact/ })).toBeDefined(),
            );
            fireEvent.click(view.getByRole('button', { name: /New Contact/ }));
            fireEvent.click(view.getByRole('button', { name: 'Edit contact' }));
            expect(view.getByLabelText('First name')).toHaveValue('New');
            expect(device.contacts).toEqual(contacts);
        },
    );

    it('renders package contacts list before a contact is selected', async () => {
        const { getByRole, queryByTestId, container } = renderContactsDevice();

        await waitFor(() => {
            expect(getByRole('button', { name: /Alice Chen/ })).toBeDefined();
        });

        expect(queryByTestId('simulator-phone-contact-detail')).toBeNull();
        expect(container.querySelector('.simulator-phone__contact-detail')).toBeNull();
    });

    it('clicking a contact row opens the package contact detail form', async () => {
        const { getByRole, getByLabelText, queryByRole, container } = renderContactsDevice();

        await waitFor(() => {
            expect(getByRole('button', { name: /Alice Chen/ })).toBeDefined();
        });

        fireEvent.click(getByRole('button', { name: /Alice Chen/ }));

        await waitFor(() => expect(getByRole('button', { name: 'Edit contact' })).toBeDefined());

        expect(queryByRole('textbox', { name: 'First name' })).toBeNull();
        fireEvent.click(getByRole('button', { name: 'Edit contact' }));
        expect(getByLabelText('First name')).toHaveProperty('value', 'Alice');
        expect(getByLabelText('Phone 1')).toHaveProperty('value', '+1 555 100 2000');
        expect(getByLabelText('Email 1')).toHaveProperty('value', 'alice@example.com');
        expect(container.querySelector('.simulator-phone__contact-detail')).toBeNull();
        expect(queryByRole('button', { name: /Alice Chen/ })).toBeNull();
    });

    it('clicking Bob after Alice shows Bob in package contact detail', async () => {
        const { getByRole, getByLabelText } = renderContactsDevice();

        await waitFor(() => {
            expect(getByRole('button', { name: /Alice Chen/ })).toBeDefined();
        });

        fireEvent.click(getByRole('button', { name: /Alice Chen/ }));
        await waitFor(() => expect(getByRole('button', { name: 'Edit contact' })).toBeDefined());

        fireEvent.click(getByRole('button', { name: 'Back' }));
        await waitFor(() => expect(getByRole('button', { name: /Bob Smith/ })).toBeDefined());

        fireEvent.click(getByRole('button', { name: /Bob Smith/ }));
        await waitFor(() => expect(getByRole('button', { name: 'Edit contact' })).toBeDefined());
        fireEvent.click(getByRole('button', { name: 'Edit contact' }));
        expect(getByLabelText('First name')).toHaveProperty('value', 'Bob');
    });

    it('Back returns to contacts list', async () => {
        const { getByRole, queryByTestId } = renderContactsDevice();

        await waitFor(() => {
            expect(getByRole('button', { name: /Alice Chen/ })).toBeDefined();
        });

        fireEvent.click(getByRole('button', { name: /Alice Chen/ }));
        await waitFor(() => expect(getByRole('button', { name: 'Edit contact' })).toBeDefined());

        fireEvent.click(getByRole('button', { name: 'Back' }));

        await waitFor(() => {
            expect(getByRole('button', { name: /Alice Chen/ })).toBeDefined();
        });
        expect(queryByTestId('simulator-phone-contact-detail')).toBeNull();
    });

    it('deletes a preview contact without changing the authored JSON', async () => {
        const device = buildContactsDevice();
        const view = render(<SimulatorDeviceShell value={device} />);
        fireEvent.click(view.getByRole('button', { name: /Alice Chen/ }));
        fireEvent.click(await view.findByRole('button', { name: 'Delete contact' }));
        await waitFor(() => {
            expect(view.getByRole('button', { name: /Bob Smith/ })).toBeDefined();
            expect(view.queryByRole('button', { name: /Alice Chen/ })).toBeNull();
        });
        expect(device.contacts).toHaveLength(2);
    });

    it('applies contact-detail shell screen class while package contact detail is active', async () => {
        const { getByRole, getByTestId } = renderContactsDevice();

        await waitFor(() => {
            expect(getByRole('button', { name: /Alice Chen/ })).toBeDefined();
        });

        fireEvent.click(getByRole('button', { name: /Alice Chen/ }));
        await waitFor(() => expect(getByRole('button', { name: 'Edit contact' })).toBeDefined());

        expect(getByTestId('simulator-device-shell').className).toContain(
            'simulator-device-shell--screen-phone-contact-detail',
        );
    });
});
