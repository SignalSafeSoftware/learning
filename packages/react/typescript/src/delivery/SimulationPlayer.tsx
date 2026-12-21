import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RunPlaybackBody } from '@signalsafe/learning-core/contracts/delivery/types';
import {
    simulationEventBodySchema,
    type SimulationEventCommand,
} from '@signalsafe/learning-core/delivery/simulationValidation';
import type { SimulatorInteractionEvent } from '@signalsafe/simulator-react/types/simulatorEvents';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import SimulatorDeviceShell from '../simulators/SimulatorDeviceShell.js';
import { simulatorInteractionKind } from './simulatorInteractionKinds.js';
import { sanitizeSimulatorMetadata } from '@signalsafe/learning-core/delivery/simulatorMetadata';
import { useLearningHost } from './LearningHost.js';
export type SimulationPlayback = Pick<
    RunPlaybackBody,
    'status' | 'started_at' | 'last_event_time_ms' | 'payload'
>;
export interface SimulationSession<T extends SimulationPlayback> {
    load(resume: boolean, signal: AbortSignal): Promise<T>;
    event(
        current: T,
        command: SimulationEventCommand,
        signal: AbortSignal,
    ): Promise<{
        simulation: T;
    }>;
}
const MAX_ELAPSED_MS = 604800000;
export function SimulationPlayer<T extends SimulationPlayback>({
    session,
    title,
    label,
    backLabel,
    canStart,
    canResume = true,
    onBack,
    onFailure,
}: Readonly<{
    session: SimulationSession<T>;
    title: string;
    label: string;
    backLabel: string;
    canStart: boolean;
    canResume?: boolean;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const host = useLearningHost();
    const [value, setValue] = useState<T>();
    const latest = useRef<T | undefined>(undefined);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [uncertain, setUncertain] = useState(false);
    const [denied, setDenied] = useState(false);
    const requests = useRef(new AbortController());
    const queue = useRef<SimulationEventCommand[]>([]);
    const draining = useRef(false);
    const loading = useRef(false);
    const loadedAt = useRef(0);
    const loadedElapsed = useRef(0);
    const lastElapsed = useRef(0);
    useLayoutEffect(() => {
        const controller = new AbortController();
        requests.current = controller;
        const protectUnconfirmedActions = (event: BeforeUnloadEvent) => {
            if (queue.current.length === 0) return;
            event.preventDefault();
        };
        window.addEventListener('beforeunload', protectUnconfirmedActions);
        return () => {
            window.removeEventListener('beforeunload', protectUnconfirmedActions);
            controller.abort();
            queue.current = [];
            latest.current = undefined;
        };
    }, []);
    const accept = useCallback((next: T) => {
        latest.current = next;
        loadedAt.current = performance.now();
        loadedElapsed.current = Math.max(
            0,
            Date.now() - Date.parse(next.started_at),
            next.last_event_time_ms ?? 0,
        );
        lastElapsed.current = Math.max(lastElapsed.current, next.last_event_time_ms ?? 0);
        setValue(next);
    }, []);
    const fail = useCallback(
        (error: unknown) => {
            if (host.errors.isHttpError(error) && [401, 403, 404].includes(error.status)) {
                setDenied(true);
                setValue(undefined);
                latest.current = undefined;
                queue.current = [];
            }
            onFailure(error);
        },
        [onFailure, host.errors],
    );
    async function load(resume: boolean) {
        if (loading.current || draining.current || denied) return;
        loading.current = true;
        setBusy(true);
        setMessage('');
        const signal = requests.current.signal;
        try {
            const next = await session.load(resume, signal);
            if (signal.aborted) return;
            setUncertain(false);
            queue.current = [];
            accept(next);
        } catch (error) {
            if (!signal.aborted) {
                setMessage(
                    'The simulation could not be loaded. Review or resume the existing simulation before starting another.',
                );
                fail(error);
            }
        } finally {
            loading.current = false;
            if (!signal.aborted) setBusy(false);
        }
    }
    const drain = useCallback(async () => {
        let current = latest.current;
        if (draining.current || current === undefined || denied) return;
        draining.current = true;
        setBusy(true);
        setUncertain(false);
        setMessage('');
        const signal = requests.current.signal;
        try {
            for (
                let command = queue.current[0];
                command !== undefined;
                command = queue.current[0]
            ) {
                const result = await session.event(current, command, signal);
                if (signal.aborted) return;
                queue.current.shift();
                current = result.simulation;
                accept(current);
                if (current.status === 'completed') {
                    queue.current = [];
                    break;
                }
            }
        } catch (error) {
            if (!signal.aborted) {
                queue.current = [];
                setUncertain(true);
                setMessage(
                    'An action could not be confirmed. Reload the simulation before continuing.',
                );
                fail(error);
            }
        } finally {
            draining.current = false;
            if (!signal.aborted) setBusy(false);
        }
    }, [session, accept, denied, fail]);
    const enqueue = useCallback(
        (kind: SimulationEventCommand['kind'], metadata: SimulationEventCommand['metadata']) => {
            const current = latest.current;
            if (current === undefined || current.status === 'completed' || denied || uncertain)
                return;
            const elapsed = Math.min(
                MAX_ELAPSED_MS,
                Math.max(
                    lastElapsed.current,
                    Math.floor(loadedElapsed.current + performance.now() - loadedAt.current),
                ),
            );
            lastElapsed.current = elapsed;
            queue.current.push(
                simulationEventBodySchema.parse({
                    kind,
                    time_from_start_ms: elapsed,
                    metadata,
                }),
            );
            void drain();
        },
        [denied, uncertain, drain],
    );
    const interaction = useCallback(
        (event: SimulatorInteractionEvent) => {
            const kind = simulatorInteractionKind(event.kind);
            if (kind !== null) enqueue(kind, sanitizeSimulatorMetadata(event.metadata ?? {}));
        },
        [enqueue],
    );
    const payload = useMemo(() => {
        if (value === undefined) return undefined;
        const data = value.payload;
        validateDeviceJson(data);
        return data;
    }, [value]);
    function renderSimulationContent() {
        if (denied) return <p role="alert">This simulation is unavailable.</p>;
        if (uncertain)
            return (
                <div className="d-flex flex-wrap gap-2">
                    <button
                        className="btn btn-outline-primary"
                        disabled={busy}
                        onClick={() => void load(true)}
                    >
                        Reload access
                    </button>
                    <button className="btn btn-outline-secondary" disabled={busy} onClick={onBack}>
                        Leave without confirming action
                    </button>
                </div>
            );
        if (value === undefined)
            return (
                <div className="d-flex flex-wrap gap-2">
                    {canStart && (
                        <button
                            className="btn btn-primary"
                            disabled={busy}
                            onClick={() => void load(false)}
                        >
                            Start simulation
                        </button>
                    )}
                    {canResume && (
                        <button
                            className="btn btn-outline-primary"
                            disabled={busy}
                            onClick={() => void load(true)}
                        >
                            Resume simulation
                        </button>
                    )}
                </div>
            );
        if (value.status === 'completed')
            return (
                <p>
                    <output>Simulation completed. Your result has been recorded.</output>
                </p>
            );
        return (
            <>
                {payload && (
                    <div className="simulator-root simulator-host-device">
                        <SimulatorDeviceShell value={payload} onSimulatorEvent={interaction} />
                    </div>
                )}
                <button
                    className="btn btn-primary mt-3"
                    disabled={busy}
                    onClick={() => enqueue('dismiss', {})}
                >
                    Finish simulation
                </button>
            </>
        );
    }
    return (
        <section aria-label={label}>
            <h2 className="text-break">{title}</h2>
            <button
                className="btn btn-outline-secondary mb-3"
                disabled={busy || uncertain}
                onClick={onBack}
            >
                {backLabel}
            </button>
            {message && <p role="alert">{message}</p>}
            {renderSimulationContent()}
        </section>
    );
}
