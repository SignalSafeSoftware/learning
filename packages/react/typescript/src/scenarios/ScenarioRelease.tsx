import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { useContentAuthoring } from '../authoring/ContentAuthoringCapability.js';
import {
    StaffContentNavigationContext,
    useContentTitle,
} from '../authoring/StaffContentNavigation.js';
import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import { DetailPageBack, DetailPageHeading } from '@signalsafe/platform-react/HistoryDetailDialog';
import { useDetailBreadcrumb } from '@signalsafe/platform-react/detailBreadcrumbs';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useContext, useEffect, useRef, useState } from 'react';
import type {
    StaffScenarioPreview,
    EmptyContentRequest,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { PortableScenarioGraph } from './PortableScenarioGraph.js';
import { type ContentClient } from '../authoring/client.js';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { ScenarioEditor } from './ScenarioEditor.js';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';

type ScenarioReleaseProps = Readonly<{
    api: ContentClient;
    releaseId: string;
    editing?: boolean;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>;

export function ScenarioRelease(props: ScenarioReleaseProps) {
    return <ScenarioReleaseSession key={props.releaseId} {...props} />;
}

function ScenarioReleaseSession({
    api,
    releaseId,
    editing = false,
    onBack,
    onFailure,
}: ScenarioReleaseProps) {
    const canAuthor = useContentAuthoring();
    const [value, setValue] = useState<StaffScenarioPreview>();
    const [reload, setReload] = useState(0);
    const [failed, setFailed] = useState(false);
    const navigation = useContext(StaffContentNavigationContext);
    useContentTitle(value?.title);
    const [author, setAuthor] = useState(false);
    const [busy, setBusy] = useState(false);
    const withdrawing = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const [message, setMessage] = useState('');
    const [command, setCommand] = useState<EmptyContentRequest>();
    const [retained] = useState(() => new StaffDraftRecovery(api));
    const breadcrumbReturn = useDetailBreadcrumb(
        value ? `${value.title} · Version ${value.version}` : undefined,
        'Scenarios',
        () => {
            if (!busy) onBack();
        },
    );
    const requestInputs1 = [api, releaseId, reload, onFailure] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setValue(undefined);
        setFailed(false);
    }
    useEffect(() => {
        const controller = new AbortController();

        void api.scenarios
            .preview(releaseId, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setValue(data);
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                    onFailure(error);
                }
            });
        return () => controller.abort();
    }, [api, releaseId, reload, onFailure]);
    async function withdraw(publication: StaffScenarioPreview, request: EmptyContentRequest) {
        if (withdrawing.current) return;
        withdrawing.current = true;
        setBusy(true);
        try {
            await retained.publish(
                { ...scenarioDraft(publication), version: String(publication.version) },
                { kind: 'scenario_withdraw', release_id: releaseId, body: request },
            );
            if (!active.current) return;
            setCommand(undefined);
            setMessage(
                'Scenario withdrawn. Completed results remain subject to local history permissions.',
            );
            setReload((n) => n + 1);
        } catch (error) {
            if (!active.current) return;
            setMessage(
                'Withdrawal is unconfirmed. Retry the saved command or recover it from this content page.',
            );
            onFailure(error);
        } finally {
            withdrawing.current = false;
            if (active.current) setBusy(false);
        }
    }
    if ((author || editing) && value)
        return (
            <ScenarioEditor
                api={api}
                source={value}
                onBack={() => (editing ? onBack() : setAuthor(false))}
                onFailure={onFailure}
            />
        );
    return (
        <section aria-labelledby="scenario-release-title" aria-busy={!value || busy}>
            {!breadcrumbReturn && (
                <DetailPageBack>
                    <button
                        className="btn btn-outline-secondary mb-3"
                        disabled={busy}
                        onClick={onBack}
                    >
                        Back to scenarios
                    </button>
                </DetailPageBack>
            )}
            <DetailPageHeading
                id="scenario-release-title"
                className={value ? 'visually-hidden' : undefined}
            >
                Scenario publication
            </DetailPageHeading>
            {message && (
                <p>
                    <output>{message}</output>
                </p>
            )}
            {value ? (
                <>
                    <DetailPageHeading level="h3" className="text-break">
                        {value.title} · Version {value.version}
                    </DetailPageHeading>
                    <PropertyTable
                        title="Scenario publication properties"
                        headerActions={
                            <DetailActionGroup label="Scenario publication actions">
                                {canAuthor && (
                                    <>
                                        <DetailActionButton
                                            icon="copy"
                                            label="Create next scenario version"
                                            disabled={busy || command !== undefined}
                                            onClick={() =>
                                                navigation
                                                    ? navigation.editRelease(releaseId)
                                                    : setAuthor(true)
                                            }
                                        />

                                        {!value.withdrawn_at && !command && (
                                            <DetailActionButton
                                                icon="power"
                                                label="Review scenario withdrawal"
                                                disabled={busy}
                                                onClick={() => setCommand({})}
                                            />
                                        )}
                                    </>
                                )}
                            </DetailActionGroup>
                        }
                    >
                        <PropertyRow label="Release">{value.release_id}</PropertyRow>
                        <PropertyRow label="Version">{value.version}</PropertyRow>
                        <PropertyRow label="Status">
                            {value.withdrawn_at ? 'Withdrawn' : 'Published'}
                        </PropertyRow>
                    </PropertyTable>
                    {value.description && <MarkdownContent>{value.description}</MarkdownContent>}
                    <PortableScenarioGraph value={value.tree_spec} readOnly />
                    <div className="my-3">
                        {command && (
                            <>
                                <p>Withdraw this exact release? Existing outcomes are retained.</p>
                                <button
                                    className="btn btn-danger"
                                    disabled={busy}
                                    onClick={() => void withdraw(value, command)}
                                >
                                    {retained.record?.state === 'pending'
                                        ? 'Retry saved scenario withdrawal'
                                        : 'Confirm scenario withdrawal'}
                                </button>
                                {retained.record?.state !== 'pending' && (
                                    <button
                                        className="btn btn-outline-secondary"
                                        disabled={busy}
                                        onClick={() => setCommand(undefined)}
                                    >
                                        Cancel scenario withdrawal
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                </>
            ) : (
                <>
                    <p role={failed ? 'alert' : 'status'}>
                        {failed
                            ? 'The exact scenario release could not be loaded.'
                            : 'Loading exact scenario release…'}
                    </p>
                    {failed && (
                        <PropertyTable
                            title="Scenario publication properties"
                            headerActions={
                                <DetailActionGroup label="Detail actions">
                                    <DetailActionButton
                                        icon="refresh"
                                        label="Retry exact scenario release"
                                        onClick={() => setReload((n) => n + 1)}
                                    />
                                </DetailActionGroup>
                            }
                        >
                            <PropertyRow label="Status">Unavailable</PropertyRow>
                        </PropertyTable>
                    )}
                </>
            )}
        </section>
    );
}
