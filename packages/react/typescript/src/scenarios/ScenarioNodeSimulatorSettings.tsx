import { useEffect, useId, useRef, useState } from 'react';
import { useCommittedCallback } from '@signalsafe/platform-react/useCommittedCallback';
import { type TreeSpecWire } from '@signalsafe/tree-spec';
import type { StaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/types';
import { zScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/delivery/zod';
import { type ContentClient } from '../authoring/client.js';
import { nodeSimulatorSelection, withNodeSimulator } from './scenarioSimulatorSelection.js';

const PAGE_SIZE = 100;
const MAX_PAGE = 100;
const INVALID = 'invalid-saved-simulator';

export function ScenarioNodeSimulatorSettings({
    api,
    graph,
    nodeId,
    disabled,
    onChange,
    onBusy,
    onFailure,
}: Readonly<{
    api: ContentClient;
    graph: TreeSpecWire;
    nodeId: string;
    disabled: boolean;
    onChange: (graph: TreeSpecWire) => void;
    onBusy: (busy: boolean) => void;
    onFailure: (error: unknown) => void;
}>) {
    const id = useId();
    const [catalog, setCatalog] = useState<{ api: ContentClient; releases: StaffContentEntry[] }>();
    const releases = catalog?.api === api ? catalog.releases : [];
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const [message, setMessage] = useState('');
    const request = useRef<AbortController | undefined>(undefined);
    const reportBusy = useCommittedCallback(onBusy);
    const selection = nodeSimulatorSelection(graph, nodeId);
    let selected = '';
    if (selection.kind === 'selected') selected = selection.snapshot.template_release_id;
    else if (selection.kind === 'invalid') selected = INVALID;
    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            const entries: StaffContentEntry[] = [];
            for (let page = 0; page <= MAX_PAGE; page++) {
                const response = await api.contentPage(
                    'template',
                    {
                        page,
                        pageSize: PAGE_SIZE,
                        sort: [{ column: 'title', direction: 'asc' }],
                        filters: [{ column: 'state', operator: 'equals', value: 'Published' }],
                    },
                    controller.signal,
                );
                if (controller.signal.aborted) return;
                entries.push(...response.items);
                if (!response.items.length || entries.length >= response.total) {
                    setCatalog({
                        api,
                        releases: entries.filter(
                            (entry) =>
                                entry.record_type === 'release' && entry.status === 'Published',
                        ),
                    });
                    setFailed(false);
                    return;
                }
            }
            throw new Error('The simulator catalog exceeds the supported selection limit.');
        }
        void load()
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [api, retry]);
    useEffect(
        () => () => {
            if (request.current) {
                request.current.abort();
                request.current = undefined;
                reportBusy(false);
            }
        },
        [api, reportBusy],
    );
    async function select(releaseId: string) {
        if (disabled || request.current || releaseId === INVALID) return;
        if (!releaseId) {
            onChange(withNodeSimulator(graph, nodeId, null));
            setMessage('');
            return;
        }
        const controller = new AbortController();
        request.current = controller;
        reportBusy(true);
        setMessage('');
        try {
            const source = await api.simulators.preview(releaseId, controller.signal);
            if (controller.signal.aborted) return;
            if (
                source.release_id !== releaseId ||
                source.withdrawn_at !== null ||
                source.group_members.length > 0
            )
                throw new Error('Choose a current published simulator that is not a group.');
            const snapshot = zScenarioSimulatorSnapshot.parse({
                snapshot_format: 'scenario-template-v1',
                template_release_id: source.release_id,
                template_id: source.template_id,
                version: source.version,
                digest: source.digest,
                variant_key: null,
                channel: source.channel,
                device_contract: source.device_contract,
                payload: source.simulator_json,
            });
            onChange(withNodeSimulator(graph, nodeId, snapshot));
        } catch (error) {
            if (controller.signal.aborted) return;
            setMessage(
                error instanceof RangeError
                    ? error.message
                    : 'The simulator could not be selected. Choose a current published simulator that is not a group.',
            );
            onFailure(error);
        } finally {
            if (!controller.signal.aborted) reportBusy(false);
            if (request.current === controller) request.current = undefined;
        }
    }
    return (
        <>
            <label htmlFor={id} className="form-label">
                Simulator
            </label>
            <select
                id={id}
                className="form-select"
                disabled={disabled}
                value={selected}
                onChange={(event) => void select(event.target.value)}
            >
                <option value="">None</option>
                {selection.kind === 'invalid' && (
                    <option value={INVALID} disabled>
                        Saved simulator needs attention
                    </option>
                )}
                {selection.kind === 'selected' &&
                    !releases.some((entry) => entry.record_id === selected) && (
                        <option value={selected}>
                            Saved simulator · version {selection.snapshot.version}
                        </option>
                    )}
                {releases.map((entry) => (
                    <option key={entry.record_id} value={entry.record_id}>
                        {entry.title} · version {entry.version}
                    </option>
                ))}
            </select>
            {loading && <output>Loading simulators…</output>}
            {failed && (
                <p role="alert">
                    Simulators could not be loaded.{' '}
                    <button
                        type="button"
                        className="btn btn-link"
                        onClick={() => {
                            setLoading(true);
                            setRetry((value) => value + 1);
                        }}
                    >
                        Retry simulators
                    </button>
                </p>
            )}
            {message && <p role="alert">{message}</p>}
        </>
    );
}
