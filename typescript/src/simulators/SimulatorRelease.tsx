import { useContentAuthoring } from '../authoring/ContentAuthoringCapability.js';
import {
    StaffContentNavigationContext,
    useContentTitle,
} from '../authoring/StaffContentNavigation.js';
import { DetailPageHeading } from '@signalsafe/platform-react/HistoryDetailDialog';
import { useDetailDialogNavigationBlock } from '@signalsafe/platform-react/HistoryDetailDialog';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useContext, useEffect, useRef, useState } from 'react';
import { StaffDetailBreadcrumbContext } from '../authoring/StaffDetailBreadcrumb.js';
import type {
    StaffSimulatorPreview,
    EmptyContentRequest,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from '../authoring/client.js';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { SimulatorAuthor } from './SimulatorAuthor.js';
import { SimulatorDevicePreview } from './SimulatorDevicePreview.js';
import { isAbortedRequest } from '../authoring/requestErrors.js';

type SimulatorReleaseProps = Readonly<{
    api: ContentClient;
    releaseId: string;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>;

export function SimulatorRelease(props: SimulatorReleaseProps) {
    return <SimulatorReleaseSession key={props.releaseId} {...props} />;
}

function SimulatorReleaseSession({ api, releaseId, onBack, onFailure }: SimulatorReleaseProps) {
    const canAuthor = useContentAuthoring();
    const [data, setData] = useState<StaffSimulatorPreview>();
    const [reload, setReload] = useState(0);
    const navigation = useContext(StaffContentNavigationContext);
    useContentTitle(data?.name);
    const [author, setAuthor] = useState(false);
    const [command, setCommand] = useState<EmptyContentRequest>();
    const [retained] = useState(() => new StaffDraftRecovery(api));
    const [busy, setBusy] = useState(false);
    const withdrawing = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    useDetailDialogNavigationBlock(busy);
    const [message, setMessage] = useState('');
    const setBreadcrumb = useContext(StaffDetailBreadcrumbContext);
    useEffect(() => {
        if (navigation || !data || !setBreadcrumb) return;
        setBreadcrumb({
            label: `${data.name} · Version ${data.version}`,
            path: '/simulators',
            onBack,
        });
        return () => setBreadcrumb(undefined);
    }, [data, setBreadcrumb, onBack, navigation]);
    const requestInputs2 = [api, releaseId, reload, onFailure] as const;
    const [previousRequestInputs2, setPreviousRequestInputs2] = useState<typeof requestInputs2>();
    if (
        !previousRequestInputs2 ||
        requestInputs2.some((value, index) => !Object.is(value, previousRequestInputs2[index]))
    ) {
        setPreviousRequestInputs2(requestInputs2);
        setData(undefined);
    }
    useEffect(() => {
        const controller = new AbortController();

        void api.simulators
            .preview(releaseId, controller.signal)
            .then((value) => {
                if (!controller.signal.aborted) setData(value);
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted && !isAbortedRequest(error)) {
                    setMessage('The exact simulator release could not be loaded.');
                    onFailure(error);
                }
            });
        return () => controller.abort();
    }, [api, releaseId, reload, onFailure]);
    async function withdraw(publication: StaffSimulatorPreview, request: EmptyContentRequest) {
        if (withdrawing.current) return;
        withdrawing.current = true;
        setBusy(true);
        setMessage('');
        try {
            await retained.publish(
                {
                    kind: 'template',
                    source_release_id: releaseId,
                    template_id: publication.template_id,
                    name: publication.name,
                    content_json_text: JSON.stringify({ version: publication.version }),
                },
                { kind: 'template_withdraw', release_id: releaseId, body: request },
            );
            if (!active.current) return;
            setCommand(undefined);
            setMessage(
                'Template withdrawn. Retained content and local history remain available under their access policies.',
            );
            setReload((value) => value + 1);
        } catch (error) {
            if (!active.current) return;
            setMessage(
                'Withdrawal could not be confirmed. Retry the same command or reopen it from this content page.',
            );
            onFailure(error);
        } finally {
            withdrawing.current = false;
            if (active.current) setBusy(false);
        }
    }
    if (author)
        return (
            <SimulatorAuthor
                api={api}
                releaseId={releaseId}
                onBack={() => {
                    setAuthor(false);
                    setReload((value) => value + 1);
                }}
                onFailure={onFailure}
            />
        );
    return (
        <section aria-label="Manage simulator release">
            <DetailPageHeading className="text-break">
                {data ? `${data.name} · Version ${data.version}` : 'Simulator release'}
            </DetailPageHeading>
            {message && <p role="status">{message}</p>}
            {data === undefined ? (
                <p role="status">Loading simulator release…</p>
            ) : (
                <>
                    <PropertyTable
                        title="Simulation publication properties"
                        {...(canAuthor
                            ? {
                                  edit: {
                                      label: 'Create new template version',
                                      disabled:
                                          busy ||
                                          command !== undefined ||
                                          data.version >= 2 ** 31 - 1,
                                      onClick: () =>
                                          navigation
                                              ? navigation.editRelease(releaseId)
                                              : setAuthor(true),
                                  },
                              }
                            : {})}
                        actions={
                            canAuthor && data.withdrawn_at === null && command === undefined
                                ? [
                                      {
                                          icon: 'power',
                                          label: 'Withdraw simulator release',
                                          disabled: busy,
                                          onClick: () => setCommand({}),
                                      },
                                  ]
                                : []
                        }
                    >
                        <PropertyRow label="Channel">{data.channel}</PropertyRow>
                        <PropertyRow label="Status">
                            {data.withdrawn_at === null ? 'Published' : 'Withdrawn'}
                        </PropertyRow>
                        <PropertyRow label="Key">{data.key}</PropertyRow>
                        <PropertyRow label="Release">{data.release_id}</PropertyRow>
                    </PropertyTable>
                    <SimulatorDevicePreview content={data} />
                    {command !== undefined && (
                        <form
                            aria-label="Confirm template withdrawal"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void withdraw(data, command);
                            }}
                        >
                            <p>
                                Withdraw this exact simulator release? New access is revoked after
                                grant refresh.
                            </p>
                            <button className="btn btn-danger" disabled={busy} type="submit">
                                Confirm template withdrawal
                            </button>
                        </form>
                    )}
                </>
            )}
        </section>
    );
}
