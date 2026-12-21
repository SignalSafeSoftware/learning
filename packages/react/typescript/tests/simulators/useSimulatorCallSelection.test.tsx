import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { SimulatorPhoneScreenId } from '@signalsafe/simulator-core/devicePayload';
import {
    createSimulatorDatasource,
    simulatorDatasourceToPayload,
} from '@signalsafe/simulator-react/datasource/datasource';
import { getInitialSessionState } from '@signalsafe/simulator-react/state/simulatorSessionInitialState';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { useSimulatorCallSelection } from '../../src/simulators/useSimulatorCallSelection.js';
function initial(includeCall = true) {
    return getInitialSessionState(
        simulatorDatasourceToPayload(
            createSimulatorDatasource({
                schema_version: 1,
                entry_point: { app: 'phone', screen: 'history' },
                phone: {
                    calls: includeCall
                        ? [
                              {
                                  id: 'saved-call',
                                  type: 'received',
                                  timestamp: '2026-01-01T12:00:00Z',
                              },
                          ]
                        : [],
                },
            }),
        ),
    );
}
it('opens a valid authored call through the shared reducer once, then clears its selection', () => {
    const state = initial();
    const dispatch = vi.fn<(action: SimulatorDispatchAction) => void>();
    const props: { selected: string | undefined } = { selected: 'saved-call' };
    const { rerender } = renderHook(
        ({ selected }) => useSimulatorCallSelection(state, dispatch, selected),
        { initialProps: props },
    );
    expect(dispatch.mock.calls).toEqual([
        [
            {
                type: SimulatorDispatchActionType.NavLocal,
                app: SimulatorApp.Phone,
                screen: SimulatorPhoneScreenId.History,
            },
        ],
        [{ type: SimulatorDispatchActionType.SelectCallHistory, entryId: 'saved-call' }],
    ]);
    rerender({ selected: 'saved-call' });
    expect(dispatch).toHaveBeenCalledTimes(2);
    rerender({ selected: undefined });
    expect(dispatch).toHaveBeenLastCalledWith({
        type: SimulatorDispatchActionType.SelectCallHistory,
        entryId: null,
    });
    expect(dispatch).toHaveBeenCalledTimes(3);
});
it('waits for an exact requested call to become available instead of selecting another row', () => {
    const dispatch = vi.fn<(action: SimulatorDispatchAction) => void>();
    const { rerender } = renderHook(
        ({ state }) => useSimulatorCallSelection(state, dispatch, 'saved-call'),
        { initialProps: { state: initial(false) } },
    );
    expect(dispatch).not.toHaveBeenCalled();
    rerender({ state: initial() });
    expect(dispatch).toHaveBeenCalledTimes(2);
    rerender({ state: initial() });
    expect(dispatch).toHaveBeenCalledTimes(2);
});
it('ignores absent phone history and an unchanged empty selection', () => {
    const dispatch = vi.fn<(action: SimulatorDispatchAction) => void>();
    const state = getInitialSessionState(
        simulatorDatasourceToPayload(
            createSimulatorDatasource({ entry_point: { app: 'home', screen: 'home' } }),
        ),
    );
    const props: { selected: string | undefined } = { selected: undefined };
    const { rerender } = renderHook(
        ({ selected }) => useSimulatorCallSelection(state, dispatch, selected),
        { initialProps: props },
    );
    expect(dispatch).not.toHaveBeenCalled();
    rerender({ selected: 'missing-call' });
    expect(dispatch).not.toHaveBeenCalled();
});
