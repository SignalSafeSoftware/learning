import { useEffect, useState } from 'react';
import type {
    StaffSimulatorPreview,
    StaffDraftRecord,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from '../authoring/client.js';
import { SimulatorAuthoringEditor } from './SimulatorAuthoringEditor.js';
import { isAbortedRequest } from '../authoring/requestErrors.js';

type Loaded = { deviceContract: string; original?: StaffSimulatorPreview };
export function SimulatorAuthor({
    api,
    releaseId,
    recovery,
    onBack,
    onFailure,
}: Readonly<{
    api: ContentClient;
    releaseId?: string;
    recovery?: StaffDraftRecord;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const [loaded, setLoaded] = useState<Loaded>();
    const [failed, setFailed] = useState(false);
    const requestInputs1 = [api, releaseId, recovery, onFailure] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setLoaded(undefined);
        setFailed(false);
    }
    useEffect(() => {
        const controller = new AbortController();

        const source = releaseId ?? recovery?.document.source_release_id;
        void Promise.all([
            api.simulators.configuration(controller.signal),
            source ? api.simulators.preview(source, controller.signal) : Promise.resolve(undefined),
        ])
            .then(([configuration, original]) => {
                if (!controller.signal.aborted)
                    setLoaded({
                        deviceContract: configuration.device_contract,
                        ...(original === undefined ? {} : { original }),
                    });
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted && !isAbortedRequest(error)) {
                    setFailed(true);
                    onFailure(error);
                }
            });
        return () => controller.abort();
    }, [api, releaseId, recovery, onFailure]);
    if (loaded === undefined)
        return (
            <section aria-label="Load template authoring">
                <p role={failed ? 'alert' : 'status'}>
                    {failed
                        ? 'Template authoring could not be loaded.'
                        : 'Loading template authoring…'}
                </p>
                <button className="btn btn-outline-primary" onClick={onBack}>
                    Cancel
                </button>
            </section>
        );
    return (
        <SimulatorAuthoringEditor
            api={api}
            deviceContract={loaded.deviceContract}
            {...(loaded.original === undefined ? {} : { original: loaded.original })}
            {...(recovery === undefined ? {} : { recovery: recovery })}
            onBack={onBack}
            onFailure={onFailure}
        />
    );
}
