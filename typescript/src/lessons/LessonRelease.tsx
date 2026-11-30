import { useContentAuthoring } from '../authoring/ContentAuthoringCapability.js';
import { useContentTitle } from '../authoring/StaffContentNavigation.js';
import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import { DetailPageHeading } from '@signalsafe/platform-react/HistoryDetailDialog';
import { useDetailBreadcrumb } from '@signalsafe/platform-react/detailBreadcrumbs';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type {
    StaffLessonPreview,
    EmptyContentRequest,
    StaffLessonPublicationReceipt,
    LessonTopicSnapshotWire,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient, ContentHttpError } from '../authoring/client.js';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { lessonDraft } from './lessonDraft.js';
import { contentCategories } from '@signalsafe/learning-core/content/categories';
import MarkdownPreview from './editor/LegacyLessonMarkdown.js';
import { matchesLessonSnapshot } from '@signalsafe/learning-core/content/topicSnapshots';
import { LessonContent } from './LessonContent.js';
import { MAX_LESSON_VERSION } from './lessonDraft.js';
import { isAbortedRequest, isStaffConflict } from '../authoring/requestErrors.js';

type LessonReleaseProps = Readonly<{
    api: ContentClient;
    releaseId: string;
    notice: string;
    expected?: StaffLessonPublicationReceipt;
    onBack: () => void;
    onNewVersion: (source: StaffLessonPreview, topics: LessonTopicSnapshotWire[]) => void;
    onFailure: (error: unknown) => void;
}>;

export function LessonRelease(props: LessonReleaseProps) {
    return <LessonReleaseSession key={props.releaseId} {...props} />;
}

function LessonReleaseSession({
    api,
    releaseId,
    notice,
    expected,
    onBack,
    onNewVersion,
    onFailure,
}: LessonReleaseProps) {
    const canAuthor = useContentAuthoring();
    const [retained] = useState(() => new StaffDraftRecovery(api));
    const [data, setData] = useState<StaffLessonPreview>();
    const [reload, setReload] = useState(0);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const [blocked, setBlocked] = useState(false);
    const [attempted, setAttempted] = useState(false);
    const [command, setCommand] = useState<EmptyContentRequest>();
    const [message, setMessage] = useState(notice);
    const controller = useRef(new AbortController());
    const heading = useRef<HTMLHeadingElement>(null);
    useContentTitle(data ? `${data.title} · Version ${data.version}` : undefined);
    useDetailBreadcrumb(
        data ? `${data.title} · Version ${data.version}` : undefined,
        'Lessons',
        () => {
            if (!busy) onBack();
        },
    );
    useEffect(() => {
        const active = new AbortController();
        controller.current = active;
        return () => active.abort();
    }, []);
    const verificationKey = JSON.stringify([
        releaseId,
        expected ? [expected.lesson_id, expected.version, expected.digest] : null,
    ]);
    const captureReadRequest = () => ({
        api,
        releaseId,
        expected: expected ? { ...expected } : undefined,
        verificationKey,
        reload,
        onFailure,
    });
    const [readRequest, setReadRequest] = useState(captureReadRequest);
    if (
        readRequest.api !== api ||
        readRequest.verificationKey !== verificationKey ||
        readRequest.reload !== reload ||
        readRequest.onFailure !== onFailure
    ) {
        setReadRequest(captureReadRequest());
        setData(undefined);
        setFailed(false);
    }
    useEffect(() => {
        const active = new AbortController();
        const {
            api: requestApi,
            releaseId: requestedReleaseId,
            expected: expectedSnapshot,
            onFailure: reportFailure,
        } = readRequest;

        void requestApi
            .lessonPreview(requestedReleaseId, active.signal)
            .then((value) => {
                if (
                    expectedSnapshot &&
                    (value.lesson_id !== expectedSnapshot.lesson_id ||
                        value.version !== expectedSnapshot.version ||
                        value.digest !== expectedSnapshot.digest)
                )
                    throw new ContentHttpError(
                        200,
                        'invalid_response',
                        'Invalid content response.',
                    );
                if (!active.signal.aborted) setData(value);
            })
            .catch((error: unknown) => {
                if (!active.signal.aborted) {
                    setFailed(true);
                    reportFailure(error);
                }
            });
        return () => active.abort();
    }, [readRequest]);
    useEffect(() => {
        heading.current?.focus();
    }, []);
    async function withdraw(
        event: FormEvent<HTMLFormElement>,
        data: StaffLessonPreview,
        command: EmptyContentRequest,
    ) {
        event.preventDefault();
        if (pending.current || blocked) return;
        pending.current = true;
        const signal = controller.current.signal;
        setBusy(true);
        setAttempted(true);
        setMessage('');
        try {
            const result = await retained.publish(
                {
                    ...lessonDraft(data),
                    kind: 'lesson',
                    version: String(data.version),
                    source_release_id: releaseId,
                    topics: [],
                },
                { kind: 'lesson_withdraw', release_id: releaseId, body: command },
                signal,
            );
            const receipt = result.receipt;
            if (receipt === null || !('lesson_id' in receipt))
                throw new Error('Missing withdrawal receipt.');
            if (signal.aborted) return;
            setMessage(
                `Withdrawal recorded by user ${receipt.actor_id}. Immutable content and learning history are retained.`,
            );
            setCommand(undefined);
            setAttempted(false);
            setReload((value) => value + 1);
        } catch (error) {
            if (signal.aborted || isAbortedRequest(error)) return;
            setBlocked(isStaffConflict(error));
            setMessage(
                isStaffConflict(error)
                    ? 'Withdrawal conflicts with retained content. Reload the release before continuing.'
                    : 'Withdrawal could not be confirmed. Recover it from this content page or retry the same withdrawal.',
            );
            onFailure(error);
        } finally {
            pending.current = false;
            if (!signal.aborted) setBusy(false);
        }
    }
    async function newVersion(data: StaffLessonPreview) {
        if (pending.current) return;
        pending.current = true;
        const signal = controller.current.signal;
        setBusy(true);
        setMessage('');
        try {
            const manifest = await api.lessonTopics(releaseId, signal);
            if (!matchesLessonSnapshot(data, manifest))
                throw new ContentHttpError(200, 'invalid_response', 'Invalid content response.');
            if (!signal.aborted) onNewVersion(data, manifest.topics);
        } catch (error) {
            if (!signal.aborted && !isAbortedRequest(error)) {
                setMessage(
                    'Could not load the exact topic snapshots for a new version. Try again.',
                );
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (!signal.aborted) setBusy(false);
        }
    }
    return (
        <section aria-label="Manage lesson release">
            <div className="d-flex flex-wrap gap-2 mb-3">
                {data === undefined && (
                    <PropertyTable
                        title="Lesson properties"
                        headerActions={
                            <DetailActionGroup label="Detail actions">
                                <DetailActionButton
                                    icon="refresh"
                                    label="Reload release"
                                    disabled={busy || (!!command && attempted && !blocked)}
                                    onClick={() => {
                                        setCommand(undefined);
                                        setBlocked(false);
                                        setAttempted(false);
                                        setReload((value) => value + 1);
                                    }}
                                />
                            </DetailActionGroup>
                        }
                    >
                        <PropertyRow label="Status">{busy ? 'Loading' : 'Not loaded'}</PropertyRow>
                    </PropertyTable>
                )}
            </div>
            <DetailPageHeading ref={heading} tabIndex={-1} className="text-break">
                {data ? `${data.title} · Version ${data.version}` : 'Lesson release'}
            </DetailPageHeading>
            {message && (
                <p role="status" className="text-break">
                    {message}
                </p>
            )}
            {failed ? (
                <p role="alert">Could not load this release. Reload to try again.</p>
            ) : !data ? (
                <p role="status">Loading release…</p>
            ) : (
                <>
                    <p>{data.withdrawn_at ? 'Withdrawn release' : 'Published release'}</p>
                    <PropertyTable
                        title="Lesson properties"
                        headerActions={
                            <>
                                <DetailActionGroup label="Detail actions">
                                    <DetailActionButton
                                        icon="refresh"
                                        label="Reload release"
                                        disabled={busy || (!!command && attempted && !blocked)}
                                        onClick={() => {
                                            setCommand(undefined);
                                            setBlocked(false);
                                            setAttempted(false);
                                            setReload((value) => value + 1);
                                        }}
                                    />
                                </DetailActionGroup>
                                {canAuthor && !command && (
                                    <DetailActionGroup label="Lesson publication actions">
                                        <DetailActionButton
                                            icon="copy"
                                            label="Create next version"
                                            disabled={busy || data.version >= MAX_LESSON_VERSION}
                                            onClick={() => void newVersion(data)}
                                        />
                                        <DetailActionButton
                                            icon="power"
                                            label="Withdraw release"
                                            disabled={busy || data.withdrawn_at !== null}
                                            onClick={() => {
                                                setMessage('');
                                                setCommand({});
                                            }}
                                        />
                                    </DetailActionGroup>
                                )}
                            </>
                        }
                        className="text-break"
                    >
                        <PropertyRow label="Title">{data.title}</PropertyRow>
                        <PropertyRow label="Status">
                            {data.withdrawn_at ? 'Withdrawn' : 'Published'}
                        </PropertyRow>
                        <PropertyRow label="Version">{data.version}</PropertyRow>
                        <PropertyRow label="Categories">
                            {contentCategories(data).join(', ') || '—'}
                        </PropertyRow>
                        <PropertyRow label="Estimated minutes">
                            {data.estimated_minutes ?? '—'}
                        </PropertyRow>
                        <PropertyRow label="Slides">
                            {data.content_json?.lesson.slides.length ?? 1}
                        </PropertyRow>
                        <PropertyRow label="Description">
                            <MarkdownPreview source={data.description} />
                        </PropertyRow>
                        <PropertyRow label="Short takeaway">
                            {data.short_takeaway || '—'}
                        </PropertyRow>
                        <PropertyRow label="Published">{data.published_at}</PropertyRow>
                        <PropertyRow label="Content updated">
                            {data.content_updated_at ?? '—'}
                        </PropertyRow>
                        {data.withdrawn_at && (
                            <PropertyRow label="Withdrawn">{data.withdrawn_at}</PropertyRow>
                        )}
                    </PropertyTable>
                    <LessonContent key={data.release_id} data={data} showMetadata={false} />
                    {command ? (
                        <form
                            aria-label="Confirm lesson withdrawal"
                            onSubmit={(event) => void withdraw(event, data, command)}
                        >
                            <p>
                                Withdrawal removes current customer access. Published text and
                                existing learning history are retained. This release cannot be
                                reactivated.
                            </p>
                            <fieldset disabled={busy || blocked}>
                                <legend className="text-break">
                                    Withdraw {data.title} version {data.version}?
                                </legend>
                                <button className="btn btn-danger" type="submit">
                                    {busy
                                        ? 'Withdrawing…'
                                        : attempted
                                          ? 'Retry same withdrawal'
                                          : 'Confirm withdrawal'}
                                </button>
                            </fieldset>
                            <button
                                type="button"
                                className="btn btn-outline-secondary mt-2"
                                disabled={busy || attempted}
                                onClick={() => setCommand(undefined)}
                            >
                                Cancel withdrawal
                            </button>
                            {attempted && (
                                <p>
                                    The withdrawal identity is frozen. The command is retained
                                    privately in content drafts for recovery.
                                </p>
                            )}
                        </form>
                    ) : null}
                </>
            )}
        </section>
    );
}
