import SimulatorPhoneDevice from '@signalsafe/simulator-device/phone/SimulatorPhoneDevice';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { SimulatorHomeScreenId } from '@signalsafe/simulator-core/devicePayload';
import { fullDeviceToPayload } from '@signalsafe/simulator-react/adapters/deviceToSession';
import { getInitialSessionState } from '@signalsafe/simulator-react/state/simulatorSessionInitialState';
import SimulatorDeviceShell from '../../src/simulators/SimulatorDeviceShell.js';

const device = {
    entry_point: { app: SimulatorApp.Home, screen: SimulatorHomeScreenId.Home },
    home: {},
};

afterEach(cleanup);

describe('DeliveryPlus shared Home', () => {
    it('uses the package clock and launcher layout for stored JSON and session previews', () => {
        const { container, rerender } = render(<SimulatorDeviceShell value={device} />);
        const verifyHome = () => {
            expect(screen.getByRole('heading', { name: 'Home' })).toBeDefined();
            expect(container.querySelectorAll('.prototype-home-clock')).toHaveLength(1);
            for (const name of ['Settings', 'Vault', 'Photos']) {
                expect(screen.getByRole('button', { name })).toBeDefined();
            }
            expect(screen.getByRole('button', { name: 'Vault' }).hasAttribute('disabled')).toBe(
                true,
            );
            expect(screen.getByRole('button', { name: 'Photos' }).hasAttribute('disabled')).toBe(
                true,
            );
        };
        verifyHome();
        rerender(
            <SimulatorPhoneDevice
                state={getInitialSessionState(fullDeviceToPayload(device))}
                dispatch={vi.fn()}
            />,
        );
        verifyHome();
    });
});
