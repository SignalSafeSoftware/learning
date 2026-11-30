import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorCapabilitiesContext } from '@signalsafe/simulator-react/contract/capabilities';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { getInitialSessionState } from '@signalsafe/simulator-react/state/simulatorSessionInitialState';
import {
    createSimulatorDatasource,
    simulatorDatasourceToPayload,
} from '@signalsafe/simulator-react/datasource/datasource';
import {
    SimulatorAddContact,
    SimulatorContactFormAdapter,
    SimulatorContactCreationContext,
} from '../../src/simulators/preview/SimulatorContactFormAdapter.js';
afterEach(cleanup);
const contact = {
    id: 'contact',
    displayName: 'Existing Contact',
    number: '+15551234567',
    email: 'existing@example.test',
};
it('projects legacy preferred phone/email values and refuses submissions when the host capability is unavailable', () => {
    const save = vi.fn(),
        back = vi.fn();
    render(
        <SimulatorCapabilitiesContext.Provider
            value={{ editContact: { state: 'unavailable', reason: 'Read-only authoring policy' } }}
        >
            <SimulatorContactFormAdapter contact={contact} onSave={save} onBack={back} />
        </SimulatorCapabilitiesContext.Provider>,
    );
    expect(screen.getByText('Read-only authoring policy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save contact' })).toBeDisabled();
    const form = document.querySelector('form');
    if (!form) throw new Error('Missing form');
    fireEvent.submit(form);
    expect(save).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
});
it('validates empty submitted identities before calling the host and preserves multi-value preferred metadata', () => {
    const save = vi.fn(),
        back = vi.fn();
    render(
        <SimulatorContactFormAdapter
            contact={{
                ...contact,
                phoneNumbers: [
                    { label: 'Other', value: '111', number: '+111' },
                    { label: 'Preferred', value: '+15551234567' },
                ],
                emailAddresses: [
                    { label: 'Work', value: 'work@example.test' },
                    { label: 'Preferred', value: contact.email },
                ],
                postalAddresses: [{ label: 'Office', value: 'Postal address' }],
            }}
            onSave={save}
            onBack={back}
        />,
    );
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: '' } });
    const form = document.querySelector('form');
    if (!form) throw new Error('Missing form');
    fireEvent.submit(form);
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Saved' } });
    fireEvent.submit(form);
    expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
            displayName: 'Saved',
            email: contact.email,
            phoneNumbers: expect.arrayContaining([expect.objectContaining({ number: '+111' })]),
        }),
        expect.objectContaining({ preferredEmail: expect.any(String) }),
    );
});
it.each([false, true])(
    'keeps the public add-contact screen safe with creation context=%s',
    (provided) => {
        const save = vi.fn(),
            back = vi.fn();
        const state = getInitialSessionState(
            simulatorDatasourceToPayload(
                createSimulatorDatasource({ entry_point: { app: 'home', screen: 'home' } }),
            ),
        );
        render(
            <SimulatorContactCreationContext.Provider value={provided ? save : null}>
                <SimulatorAddContact
                    state={state}
                    location={{
                        app: SimulatorApp.Phone,
                        screen: 'add_contact',
                        primaryMenu: false,
                    }}
                    dispatch={vi.fn()}
                    onBack={back}
                    renderDefault={() => null}
                />
            </SimulatorContactCreationContext.Provider>,
        );
        fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Added' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
        expect(back).toHaveBeenCalledOnce();
        if (provided)
            expect(save).toHaveBeenCalledWith(
                expect.objectContaining({ displayName: 'Added', id: expect.any(String) }),
                expect.any(Object),
            );
        else expect(save).not.toHaveBeenCalled();
    },
);
