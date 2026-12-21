import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    SimulatorContactFormAdapter,
    useSimulatorContactEdits,
} from '../../src/simulators/preview/SimulatorContactFormAdapter.js';
import type { SimulatorSessionContact } from '@signalsafe/simulator-react/types/session';

afterEach(cleanup);

const contact: SimulatorSessionContact = {
    id: 'alice',
    displayName: 'Alice Example',
    number: '111',
    phoneNumbers: [{ label: 'Mobile', value: '111' }],
    emailAddresses: [],
};
it('uses the demo form with a single shared Back action and maps submitted contact data', () => {
    const save = vi.fn();
    const back = vi.fn();
    render(<SimulatorContactFormAdapter contact={contact} onSave={save} onBack={back} />);
    expect(screen.getByLabelText('First name')).toHaveValue('Alice');
    expect(screen.getByLabelText('Last name')).toHaveValue('Example');
    expect(screen.queryByLabelText('Display name')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Back' })).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
            id: 'alice',
            displayName: 'Updated Example',
            phoneNumbers: [{ label: 'Mobile', value: '111' }],
        }),
        expect.any(Object),
    );
    expect(back).toHaveBeenCalledTimes(1);
    expect(contact.displayName).toBe('Alice Example');
});
it('opens details before Edit and returns to details after Save or form Back', () => {
    const back = vi.fn();
    function Host({ source }: { source: SimulatorSessionContact }) {
        const edits = useSimulatorContactEdits();
        return (
            <>
                {edits.render(edits.resolve(source), back)}
                <output>{edits.resolve(source).displayName}</output>
            </>
        );
    }
    const view = render(<Host source={contact} />);
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Cancelled' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Alice Example');
    expect(back).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    expect(screen.getByLabelText('First name')).toHaveValue('Alice');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'One' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('One Example');
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    expect(screen.getByLabelText('First name')).toHaveValue('One');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Two' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(screen.getByRole('status')).toHaveTextContent('Two Example');
    view.rerender(<Host source={{ ...contact, displayName: 'Authored Change' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Authored Change');
});

it('shows authored company and structured address details in the exact simulator form', () => {
    render(
        <SimulatorContactFormAdapter
            contact={contact}
            onSave={vi.fn()}
            onBack={vi.fn()}
            details={{
                identity: { firstName: 'Alice', lastName: 'Example', company: 'Authored company' },
                phones: [{ id: 'phone', label: 'Work', value: '222' }],
                emails: [],
                addresses: [
                    {
                        id: 'address',
                        label: 'Office',
                        value: '1 Main St',
                        address: {
                            line1: '1 Main St',
                            line2: 'Unit 2',
                            city: 'Denver',
                            region: 'CO',
                            postalCode: '80202',
                            country: 'US',
                        },
                    },
                ],
                preferredPhone: 'phone',
                preferredEmail: null,
                preferredAddress: 'address',
            }}
        />,
    );
    expect(screen.getByLabelText('Company')).toHaveValue('Authored company');
    expect(screen.getByDisplayValue('1 Main St')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Denver')).toBeInTheDocument();
    expect(screen.getByLabelText('Preferred phone')).toBeChecked();
    expect(screen.getByLabelText('Preferred address')).toBeChecked();
});

it('deletes only the temporary contact and returns to the list callback', () => {
    const back = vi.fn();
    function Host() {
        const edits = useSimulatorContactEdits();
        const rows = edits.apply([contact]);
        return <>{rows[0] ? edits.render(rows[0], back) : <p>No contacts</p>}</>;
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete contact' }));
    expect(screen.getByText('No contacts')).toBeInTheDocument();
    expect(back).toHaveBeenCalledTimes(1);
    expect(contact.displayName).toBe('Alice Example');
});
