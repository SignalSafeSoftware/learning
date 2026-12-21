/**
 * DeliveryPlus JSON-driven simulator shell with runtime passthrough.
 */
import type { ReactNode } from 'react';
import SimulatorDevice from '@signalsafe/simulator-device/SimulatorDevice';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import type { SimulatorDeviceRuntimePassthroughProps } from '@signalsafe/simulator-device/runtime/simulatorDeviceRuntimeProps';
import type { SimulatorSessionContact } from '@signalsafe/simulator-react/types/session';
import {
    SimulatorAddContact,
    SimulatorContactCreationContext,
    useSimulatorContactEdits,
} from './preview/SimulatorContactFormAdapter.js';
import { createSimulatorDatasourceFromPayload } from '@signalsafe/simulator-react/datasource/datasource';
import { fullDeviceToPayload } from '@signalsafe/simulator-react/adapters/deviceToSession';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';

export interface SimulatorDeviceShellProps extends Omit<
    SimulatorDeviceRuntimePassthroughProps,
    'datasource'
> {
    value: SimulatorDevicePayload;
}

export default function SimulatorDeviceShell(
    props: Readonly<SimulatorDeviceShellProps>,
): ReactNode {
    const contacts = useSimulatorContactEdits();
    const { value, ...runtimeProps } = props;
    return (
        <SimulatorContactCreationContext.Provider value={contacts.add}>
            <SimulatorDevice
                {...runtimeProps}
                screenOverrides={{
                    ...runtimeProps.screenOverrides,
                    phone: {
                        add_contact: SimulatorAddContact,
                        ...runtimeProps.screenOverrides?.phone,
                    },
                }}
                datasource={createSimulatorDatasourceFromEditedContacts(value, contacts.apply)}
                phone={{
                    renderContactDetail: ({ contact, onBack }) => contacts.render(contact, onBack),
                }}
            />
        </SimulatorContactCreationContext.Provider>
    );
}

function createSimulatorDatasourceFromEditedContacts(
    value: SimulatorDevicePayload,
    apply: (contacts: readonly SimulatorSessionContact[]) => SimulatorSessionContact[],
) {
    validateDeviceJson(value);
    const payload = fullDeviceToPayload(value);
    return createSimulatorDatasourceFromPayload({
        ...payload,
        contacts: apply(payload.contacts),
    });
}
