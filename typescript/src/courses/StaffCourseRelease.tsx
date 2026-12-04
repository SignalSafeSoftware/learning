import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { contentCategories } from '@signalsafe/learning-core/content/categories';
import { StaffCourseAssessments } from './StaffCourseAssessments.js';
import { useContentAuthoring } from '../authoring/ContentAuthoringCapability.js';
import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import {
    DetailPageBack,
    DetailPageHeading,
    useDetailDialogNavigationBlock,
} from '@signalsafe/platform-react/HistoryDetailDialog';

import { useDetailBreadcrumb } from '@signalsafe/platform-react/detailBreadcrumbs';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useEffect, useRef, useState } from 'react';
import type {
    StaffCourseEntry,
    StaffCoursePreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from '../authoring/client.js';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { isAbortedRequest } from '../authoring/requestErrors.js';
import { matchesCourseSnapshot } from '@signalsafe/learning-core/content/courseSnapshot';
import { StaffCourseSteps } from './StaffCourseSteps.js';

type StaffCourseReleaseProps = Readonly<{
    api: ContentClient;
    entry: StaffCourseEntry;
    onBack: () => void;
    onVersion: (content: StaffCoursePreview) => void;
    onChanged: () => void;
    onFailure: (error: unknown) => void;
}>;

export function StaffCourseRelease(props: StaffCourseReleaseProps) {
    return <StaffCourseReleaseSession key={props.entry.release_id} {...props} />;
}

function StaffCourseReleaseSession({
    api,
    entry,
    onBack,
    onVersion,
    onChanged,
    onFailure,
}: StaffCourseReleaseProps) {
    const canAuthor = useContentAuthoring();
    const [retained] = useState(() => new StaffDraftRecovery(api));
    const [content, setContent] = useState<StaffCoursePreview>();
    const [reload, setReload] = useState(0);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    useDetailDialogNavigationBlock(busy);
    const [attempted, setAttempted] = useState(false);
    const pending = useRef(false);
    const mutation = useRef<AbortController | undefined>(undefined);
    const breadcrumbReturn = useDetailBreadcrumb(
        content ? `${content.name} · Version ${content.version}` : undefined,
        'Courses',
        () => {
            if (!busy) onBack();
        },
    );
    useEffect(() => () => mutation.current?.abort(), []);
    const verificationKey = JSON.stringify([
        entry.release_id,
        entry.course_id,
        entry.version,
        entry.digest,
        entry.name,
        entry.description ?? '',
        contentCategories(entry),
        entry.published_at,
        entry.step_count,
        entry.withdrawn_at,
        entry.dependencies_available,
    ]);
    const captureReadRequest = () => ({
        api,
        expected: { ...entry, categories: entry.categories?.slice() },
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
        setContent(undefined);
        setLoading(true);
        setMessage('');
    }
    useEffect(() => {
        const current = new AbortController();
        const { api: requestApi, expected, onFailure: reportFailure } = readRequest;

        void requestApi
            .coursePreview(expected.release_id, current.signal)
            .then((value) => {
                if (current.signal.aborted) return;
                if (!matchesCourseSnapshot(expected, value))
                    throw new Error('The selected immutable course changed.');
                setContent(value);
            })
            .catch((error: unknown) => {
                if (!current.signal.aborted && !isAbortedRequest(error)) {
                    setMessage(
                        'The course snapshot could not be verified. Reload before continuing.',
                    );
                    reportFailure(error);
                }
            })
            .finally(() => {
                if (!current.signal.aborted) setLoading(false);
            });
        return () => current.abort();
    }, [readRequest]);
    async function withdraw(content: StaffCoursePreview) {
        if (pending.current) return;
        setAttempted(true);
        pending.current = true;
        setBusy(true);
        setMessage('');
        const current = new AbortController();
        mutation.current = current;
        try {
            const result = await retained.publish(
                {
                    kind: 'course',
                    source_release_id: content.release_id,
                    course_id: content.course_id,
                    version: String(content.version),
                    name: content.name,
                    description: content.description ?? '',
                    categories: contentCategories(content),
                    baseline_scenario: content.baseline_scenario ?? null,
                    final_scenario: content.final_scenario ?? null,
                    steps: content.steps,
                },
                {
                    kind: 'course_withdraw',
                    release_id: content.release_id,
                    body: {},
                },
                current.signal,
            );
            const receipt = result.receipt;
            if (receipt === null || !('course_id' in receipt))
                throw new Error('Missing withdrawal receipt.');
            if (current.signal.aborted) return;
            if (
                receipt.course_id !== content.course_id ||
                receipt.version !== content.version ||
                receipt.digest !== content.digest
            )
                throw new Error('The withdrawal receipt does not match this course.');
            onChanged();
        } catch (error) {
            if (!current.signal.aborted && !isAbortedRequest(error)) {
                setMessage(
                    'Withdrawal could not be confirmed. Recover it from this content page or retry the same withdrawal.',
                );
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (!current.signal.aborted) setBusy(false);
        }
    }
    return (
        <section aria-label="Course publication details">
            {!breadcrumbReturn && (
                <DetailPageBack>
                    <button
                        type="button"
                        className="btn btn-outline-secondary mb-3"
                        disabled={busy}
                        onClick={onBack}
                    >
                        Back to courses
                    </button>
                </DetailPageBack>
            )}
            {loading && (
                <p>
                    <output>Loading course snapshot…</output>
                </p>
            )}
            {message && <p role="alert">{message}</p>}
            {content === undefined && !loading && (
                <PropertyTable
                    title="Course publication properties"
                    headerActions={
                        <DetailActionGroup label="Detail actions">
                            <DetailActionButton
                                icon="refresh"
                                label="Reload course snapshot"
                                onClick={() => setReload((value) => value + 1)}
                            />
                        </DetailActionGroup>
                    }
                >
                    <PropertyRow label="Status">Unavailable</PropertyRow>
                </PropertyTable>
            )}
            {content && (
                <>
                    <DetailPageHeading className="text-break">{content.name}</DetailPageHeading>
                    {content.description && (
                        <MarkdownContent>{content.description}</MarkdownContent>
                    )}

                    <PropertyTable
                        title="Course publication properties"
                        headerActions={
                            <>
                                {canAuthor && !confirm && (
                                    <DetailActionGroup label="Course publication actions">
                                        <DetailActionButton
                                            icon="copy"
                                            label="Create new course version"
                                            disabled={content.version >= 2 ** 31 - 1}
                                            onClick={() => onVersion(content)}
                                        />
                                        {content.withdrawn_at === null && (
                                            <DetailActionButton
                                                icon="power"
                                                label="Withdraw course publication"
                                                onClick={() => {
                                                    setConfirm(true);
                                                }}
                                            />
                                        )}
                                    </DetailActionGroup>
                                )}
                            </>
                        }
                    >
                        <PropertyRow label="Categories">
                            {contentCategories(content).join(', ') || '—'}
                        </PropertyRow>
                        <PropertyRow label="Version">{content.version}</PropertyRow>
                        <PropertyRow label="Status">
                            {content.withdrawn_at !== null ? 'Withdrawn' : 'Published'}
                        </PropertyRow>
                        <PropertyRow label="Dependencies available">
                            {content.dependencies_available ? 'Yes' : 'No'}
                        </PropertyRow>
                    </PropertyTable>
                    {content.withdrawn_at !== null && (
                        <p>
                            <output>
                                This course publication has been withdrawn. Its history is retained.
                            </output>
                        </p>
                    )}
                    {!content.dependencies_available && (
                        <p>
                            <output>
                                A published dependency is unavailable. This retained snapshot does
                                not grant access to it.
                            </output>
                        </p>
                    )}
                    <StaffCourseAssessments
                        {...(content.baseline_scenario === undefined
                            ? {}
                            : { baseline: content.baseline_scenario })}
                        {...(content.final_scenario === undefined
                            ? {}
                            : { final: content.final_scenario })}
                    />
                    <StaffCourseSteps steps={content.steps} />

                    {confirm && (
                        <div className="card p-3">
                            <p>
                                Withdraw this course publication? Its immutable content and history
                                will remain.
                            </p>
                            <>
                                <p className="visually-hidden">
                                    <output>{busy ? 'Withdrawing…' : ''}</output>
                                </p>
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    disabled={busy}
                                    onClick={() => void withdraw(content)}
                                >
                                    {busy ? 'Withdrawing…' : 'Confirm course withdrawal'}
                                </button>
                            </>
                            {!attempted && (
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary mt-2"
                                    onClick={() => {
                                        setConfirm(false);
                                    }}
                                >
                                    Cancel course withdrawal
                                </button>
                            )}
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
