import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';

import { simulatorDatasourceToPayload } from '@signalsafe/simulator-react/datasource/datasource';
import type { SimulatorDeviceProps } from '@signalsafe/simulator-device/SimulatorDevice';
import SimulatorDeviceShell from '../../src/simulators/SimulatorDeviceShell.js';

let capturedSimulatorDeviceProps: SimulatorDeviceProps | null = null;
function capturedProps() {
    const props = capturedSimulatorDeviceProps;
    if (props === null || props.datasource === undefined)
        throw new Error('Expected datasource props to be supplied to SimulatorDevice');
    return props;
}

vi.mock('@signalsafe/simulator-device/SimulatorDevice', async (importOriginal) => {
    const actual =
        await importOriginal<typeof import('@signalsafe/simulator-device/SimulatorDevice')>();
    return {
        ...actual,
        default: (props: SimulatorDeviceProps) => {
            capturedSimulatorDeviceProps = props;
            return <div data-testid="mock-simulator-device" />;
        },
    };
});

describe('SimulatorDeviceShell wiring', () => {
    afterEach(() => {
        cleanup();
    });

    beforeEach(() => {
        capturedSimulatorDeviceProps = null;
    });

    it('forwards the datasource and temporary contact form to SimulatorDevice', async () => {
        const value: SimulatorDevicePayload = {
            entry_point: { app: 'phone', screen: 'contacts' },
            contacts: [{ id: 'c1', display_name: 'Alice Chen', number: '+1' }],
        };

        render(<SimulatorDeviceShell value={value} />);

        await waitFor(() => expect(capturedSimulatorDeviceProps).not.toBeNull());
        expect(simulatorDatasourceToPayload(capturedProps().datasource).contacts).toEqual([
            expect.objectContaining({ id: 'c1', displayName: 'Alice Chen' }),
        ]);
        expect(capturedSimulatorDeviceProps?.onChange).toBeUndefined();
        expect(capturedProps().phone?.renderContactDetail).toBeTypeOf('function');
    });

    it('preserves explicit Add contact screen overrides', () => {
        const CustomAdd = () => <div>Custom contact provider</div>;
        const screenOverrides = { phone: { add_contact: CustomAdd } };
        render(
            <SimulatorDeviceShell
                value={{ entry_point: { app: 'phone', screen: 'contacts' }, contacts: [] }}
                screenOverrides={screenOverrides}
            />,
        );
        expect(capturedSimulatorDeviceProps?.screenOverrides).toEqual(screenOverrides);
    });

    it('JSON mode forwards runtime passthrough props to SimulatorDevice', async () => {
        const onSimulatorEvent = vi.fn();
        const value: SimulatorDevicePayload = {
            entry_point: { app: 'phone', screen: 'contacts' },
            contacts: [{ id: 'c1', display_name: 'Alice Chen', number: '+1' }],
        };

        render(
            <SimulatorDeviceShell
                value={value}
                onSimulatorEvent={onSimulatorEvent}
                compact
                exitTo="/leave"
                exitLabel="Leave"
                initialContactsSearch="alice"
                developerTools={{ enabled: true }}
            />,
        );

        await waitFor(() => expect(capturedSimulatorDeviceProps).not.toBeNull());
        expect(capturedSimulatorDeviceProps?.onSimulatorEvent).toBe(onSimulatorEvent);
        expect(capturedSimulatorDeviceProps?.compact).toBe(true);
        expect(capturedSimulatorDeviceProps?.exitTo).toBe('/leave');
        expect(capturedSimulatorDeviceProps?.exitLabel).toBe('Leave');
        expect(capturedSimulatorDeviceProps?.initialContactsSearch).toBe('alice');
        expect(capturedSimulatorDeviceProps?.developerTools).toEqual({ enabled: true });
    });
});
