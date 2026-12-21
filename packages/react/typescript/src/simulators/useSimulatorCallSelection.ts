import { useEffect, useRef } from 'react';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { SimulatorPhoneScreenId } from '@signalsafe/simulator-core/devicePayload';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import type { SimulatorSessionState } from '@signalsafe/simulator-react/types/session';

export function useSimulatorCallSelection(
    state: SimulatorSessionState,
    dispatch: (action: SimulatorDispatchAction) => void,
    selectedId: string | undefined,
) {
    const applied = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (applied.current === selectedId) return;
        if (selectedId && !state.payload.phone?.callHistory?.some((call) => call.id === selectedId))
            return;
        applied.current = selectedId;
        if (selectedId)
            dispatch({
                type: SimulatorDispatchActionType.NavLocal,
                app: SimulatorApp.Phone,
                screen: SimulatorPhoneScreenId.History,
            });
        dispatch({
            type: SimulatorDispatchActionType.SelectCallHistory,
            entryId: selectedId ?? null,
        });
    }, [state, dispatch, selectedId]);
}
