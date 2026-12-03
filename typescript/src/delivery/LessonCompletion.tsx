import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useLayoutEffect, useRef, useState } from 'react';
import type {
    LessonCompletionBody,
    LessonStudyProgressBody,
} from '@signalsafe/learning-core/contracts/delivery/types';
import { type LearningIdentity, type LearningDeliveryClient } from './ports.js';

import { useLearningHost } from './LearningHost.js';
import type { LessonStudyTarget } from '@signalsafe/learning-core/delivery/lessonStudy';

function completionMessage(completed: boolean | null): string {
    if (completed === true) return 'A completion is recorded for this lesson source.';
    if (completed === null)
        return 'Retained completion has no exact evidence for this lesson source.';
    return 'No completion is recorded for this lesson source.';
}

export function LessonCompletion({
    api,
    target,
    canComplete,
    onFailure,
}: Readonly<{
    api: LearningDeliveryClient;
    target: LessonStudyTarget;
    canComplete: boolean;
    onFailure: (error: unknown) => void;
}>) {
    const host = useLearningHost();
    const signature = JSON.stringify(target);
    const [loaded, setLoaded] = useState<{ api: LearningDeliveryClient; signature: string }>();
    const [progress, setProgress] = useState<LessonStudyProgressBody>();
    const [receipt, setReceipt] = useState<LessonCompletionBody>();
    const [busy, setBusy] = useState(false);
    const [blocked, setBlocked] = useState(false);
    const [message, setMessage] = useState('');
    const request = useRef(new AbortController());
    const actor = useRef<LearningIdentity | undefined>(undefined);
    const running = useRef(false);
    const completionInputs = [api, target, signature, onFailure] as const;
    const [previousCompletionInputs, setPreviousCompletionInputs] =
        useState<typeof completionInputs>();
    if (
        !previousCompletionInputs ||
        completionInputs.some((value, index) => !Object.is(value, previousCompletionInputs[index]))
    ) {
        setPreviousCompletionInputs(completionInputs);
        setBusy(false);
        setProgress(undefined);
        setReceipt(undefined);
        setMessage('');
        setBlocked(false);
        try {
            api.recoveryIdentity();
        } catch {
            setBlocked(true);
            setMessage('Completion access is unavailable for the current account.');
        }
        setLoaded({ api, signature });
    }
    useLayoutEffect(() => {
        const controller = new AbortController();
        request.current = controller;
        running.current = false;
        try {
            actor.current = api.recoveryIdentity();
        } catch (error: unknown) {
            onFailure(error);
        }
        return () => controller.abort();
    }, [api, target, signature, onFailure]);
    function currentActor(): LearningIdentity {
        const value = actor.current;
        if (value === undefined || JSON.stringify(api.recoveryIdentity()) !== JSON.stringify(value))
            throw host.errors.create(
                409,
                'authentication_changed',
                'The active account changed. Sign in again.',
            );
        return value;
    }
    function fail(error: unknown) {
        if (
            host.errors.isHttpError(error) &&
            ([401, 403].includes(error.status) || error.code === 'authentication_changed')
        ) {
            setProgress(undefined);
            setReceipt(undefined);
        }
        onFailure(error);
    }
    async function record() {
        if (
            running.current ||
            blocked ||
            loaded?.api !== api ||
            loaded.signature !== signature ||
            !canComplete
        )
            return;
        const controller = request.current;
        running.current = true;
        setBusy(true);
        setMessage('');
        try {
            currentActor();
            const value = await api.lessonStudy.complete(target, controller.signal);
            if (controller.signal.aborted) return;
            currentActor();
            setReceipt(value);
            setProgress(undefined);
            setMessage('Lesson completion confirmed.');
        } catch (error) {
            if (!controller.signal.aborted) {
                setMessage(
                    'Completion could not be confirmed. View the current completion record before submitting another request.',
                );
                fail(error);
            }
        } finally {
            if (request.current === controller) {
                running.current = false;
                if (!controller.signal.aborted) setBusy(false);
            }
        }
    }
    async function loadProgress() {
        if (running.current || loaded?.api !== api || loaded.signature !== signature) return;
        const controller = request.current;
        running.current = true;
        setBusy(true);
        setProgress(undefined);
        setReceipt(undefined);
        setMessage('');
        try {
            currentActor();
            const value = await api.lessonStudy.progress(target, controller.signal);
            if (!controller.signal.aborted) {
                currentActor();
                setProgress(value);
            }
        } catch (error) {
            if (!controller.signal.aborted) {
                setMessage('The completion record could not be loaded.');
                fail(error);
            }
        } finally {
            if (request.current === controller) {
                running.current = false;
                if (!controller.signal.aborted) setBusy(false);
            }
        }
    }
    const ready = loaded?.api === api && loaded.signature === signature;
    return (
        <section aria-label="Lesson completion" aria-busy={busy} className="mt-3 text-break">
            <h3 className="h5">Lesson completion</h3>
            <PropertyTable
                title="Lesson completion properties"
                headerActions={
                    <DetailActionGroup label="Lesson completion properties actions">
                        <DetailActionButton
                            icon="edit"
                            label="Mark lesson complete"
                            disabled={!ready || busy || blocked || !canComplete}
                            {...(!canComplete
                                ? {
                                      reason: 'Current lesson access is required for a new completion.',
                                  }
                                : {})}
                            onClick={() => void record()}
                        />
                        <DetailActionButton
                            icon="view"
                            label="View completion record"
                            disabled={!ready || busy}
                            onClick={() => void loadProgress()}
                        />
                    </DetailActionGroup>
                }
            >
                <PropertyRow label="Access">
                    {canComplete ? 'Available' : 'Unavailable'}
                </PropertyRow>
            </PropertyTable>
            {message && (
                <p>
                    <output>{message}</output>
                </p>
            )}
            {ready && receipt && (
                <p>
                    Confirmed completion:{' '}
                    <time dateTime={receipt.completed_at}>{receipt.completed_at}</time>
                </p>
            )}
            {ready && progress && (
                <div>
                    <p>
                        <output>{completionMessage(progress.requested_source_completed)}</output>
                    </p>
                    {progress.completed_at !== null && (
                        <p>
                            Last native completion:{' '}
                            <time dateTime={progress.completed_at}>{progress.completed_at}</time>
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}
