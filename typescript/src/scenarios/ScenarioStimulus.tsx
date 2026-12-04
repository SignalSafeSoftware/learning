import { useEffect, useRef, useState } from 'react';
import { isRecord } from '@signalsafe/tree-spec';
import { zScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/authoring/zod';
import { type ContentClient } from '../authoring/client.js';
import { scenarioDraftJson } from '@signalsafe/learning-core/content/scenarioDraft';
import { MAX_SCENARIO_EXECUTION_ID_LENGTH } from '@signalsafe/learning-core/content/scenarioSnapshot';

export function ScenarioStimulus({
    api,
    text,
    disabled,
    canStart,
    onChange,
    onFailure,
    onBusy,
}: Readonly<{
    api: ContentClient;
    text: string;
    disabled: boolean;
    canStart?: () => boolean;
    onChange: (text: string) => void;
    onFailure: (error: unknown) => void;
    onBusy: (busy: boolean) => void;
}>) {
    const request = useRef<AbortController | undefined>(undefined);
    useEffect(() => () => request.current?.abort(), []);
    const [nodeId, setNodeId] = useState('');
    const [releaseId, setReleaseId] = useState('');
    const [variant, setVariant] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    async function attach() {
        if (disabled || request.current !== undefined || canStart?.() === false) return;
        const controller = new AbortController();
        request.current = controller;
        setBusy(true);
        onBusy(true);
        setMessage('');
        try {
            if (Array.from(nodeId).length > MAX_SCENARIO_EXECUTION_ID_LENGTH)
                throw new Error('Select a node within the native identity bound.');
            const graph = scenarioDraftJson(text);
            if (!isRecord(graph) || !isRecord(graph.nodes) || !isRecord(graph.nodes[nodeId]))
                throw new Error('Select an existing scenario node.');
            const node = graph.nodes[nodeId];
            const source = await api.simulators.preview(releaseId, controller.signal);
            if (controller.signal.aborted) return;
            if (source.withdrawn_at !== null || source.group_members.length > 0)
                throw new Error('Select a current exact leaf simulator release.');
            const selected =
                variant === '' ? undefined : source.variants.find((item) => item.key === variant);
            if (variant !== '' && selected === undefined)
                throw new Error('Select an exact published variant key.');
            const snapshot = zScenarioSimulatorSnapshot.parse({
                snapshot_format: 'scenario-template-v1',
                template_release_id: source.release_id,
                template_id: source.template_id,
                version: source.version,
                digest: source.digest,
                variant_key: selected?.key ?? null,
                channel: source.channel,
                device_contract: source.device_contract,
                payload: selected?.simulator_json ?? source.simulator_json,
            });
            const hints = isRecord(node.render_hints) ? node.render_hints : {};
            onChange(
                JSON.stringify(
                    {
                        ...graph,
                        nodes: {
                            ...graph.nodes,
                            [nodeId]: { ...node, render_hints: { ...hints, simulator: snapshot } },
                        },
                    },
                    null,
                    2,
                ),
            );
            setMessage('Exact published device snapshot attached to this draft.');
        } catch (error) {
            if (controller.signal.aborted) return;
            setMessage(
                'The device snapshot could not be attached. Check the node, current leaf release and optional variant key.',
            );
            onFailure(error);
        } finally {
            if (!controller.signal.aborted) {
                setBusy(false);
                onBusy(false);
            }
            request.current = undefined;
        }
    }
    return (
        <fieldset disabled={disabled || busy} className="border rounded p-3 my-3">
            <legend className="h5">Exact device stimulus</legend>
            <label className="form-label d-block">
                Stimulus node ID{' '}
                <input
                    className="form-control"
                    maxLength={MAX_SCENARIO_EXECUTION_ID_LENGTH * 2}
                    value={nodeId}
                    onChange={(event) => setNodeId(event.target.value)}
                />
            </label>
            <label className="form-label d-block">
                Published simulator release ID{' '}
                <input
                    className="form-control"
                    maxLength={36}
                    value={releaseId}
                    onChange={(event) => setReleaseId(event.target.value)}
                />
            </label>
            <label className="form-label d-block">
                Published variant key (optional){' '}
                <input
                    className="form-control"
                    maxLength={64}
                    value={variant}
                    onChange={(event) => setVariant(event.target.value)}
                />
            </label>
            <button type="button" className="btn btn-outline-primary" onClick={() => void attach()}>
                Attach exact device snapshot
            </button>
            {message && (
                <p>
                    <output>{message}</output>
                </p>
            )}
        </fieldset>
    );
}
