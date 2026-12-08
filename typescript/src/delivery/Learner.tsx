import { courseLearningActivity } from '@signalsafe/learning-core/delivery/courseLearningActivity';
import { CourseStepType } from '../courses/CourseStepType.js';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import { DetailPageBack } from '@signalsafe/platform-react/HistoryDetailDialog';
import { ScenarioSimulatorStimulus } from '../scenarios/ScenarioSimulatorStimulus.js';
import { LEARNER_OUTCOME_LABELS } from '@signalsafe/learning-core/delivery/learnerModel';
import { useEffect, useRef, useState } from 'react';
import TreeSpecDecisionView, {
    DecisionFeedbackToast,
} from '@signalsafe/tree-spec-assessment/react/learner';
import type {
    LearnerAttemptResponse,
    LearnerFeedback,
} from '@signalsafe/learning-core/contracts/delivery/types';
import './learner.css';
import type { LearningDeliveryClient } from './ports.js';
import { useLearningHost } from './LearningHost.js';

import {
    canPresentNode,
    nodePresentationCaption,
    nodeDecision,
    validateLearnerScope,
    type LearnerLaunch,
} from '@signalsafe/learning-core/delivery/learnerModel';
import { LearnerScore } from './LearnerScore.js';
type Props = Readonly<{
    api: LearningDeliveryClient;
    source: LearnerLaunch;
    profileId: string;
    onFailure: (error: unknown) => void;
    onBack: () => void;
}>;
export function Learner(props: Props) {
    let scope = '';
    try {
        scope = JSON.stringify([props.api.recoveryIdentity(), props.profileId, props.source]);
    } catch {
        /* Hide previous account state until an authenticated scope exists. */
    }
    return scope ? <LearnerSession key={scope} {...props} /> : null;
}
function LearnerSession({ api, source, profileId, onFailure, onBack }: Props) {
    const host = useLearningHost();
    const [attestationMemory, setAttestationMemory] = useState(false);
    const [attempt, setAttempt] = useState<LearnerAttemptResponse>();
    const currentAttemptId = useRef<string | undefined>(undefined);
    const activity = courseLearningActivity(source.enrollment, source.id);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [reload, setReload] = useState(0);
    const [feedback, setFeedback] = useState<LearnerFeedback | null>();
    const [notice, setNotice] = useState('');
    const request = useRef<AbortController | undefined>(undefined);
    const enteredAt = useRef(0);
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => () => request.current?.abort(), []);
    const requestInputs1 = [api, source, profileId, reload, onFailure, host.errors] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setLoading(true);
        setNotice('');
        setAttempt(undefined);
        setFeedback(undefined);
    }
    useEffect(() => {
        const controller = new AbortController();
        request.current = controller;

        const known = currentAttemptId.current;
        const loadingAttempt = api.courseLearning.assessment(
            source.enrollment,
            source.id,
            known ??
                courseLearningActivity(source.enrollment, source.id)?.assessment_attempt_id ??
                undefined,
            controller.signal,
        );
        void loadingAttempt
            .then((result) => {
                if (controller.signal.aborted) return;
                validateLearnerScope(result, profileId, source, () =>
                    host.errors.create(200, 'invalid_response', 'Invalid customer response.'),
                );
                currentAttemptId.current = result.attempt_id;
                setAttempt(result);
                enteredAt.current = performance.now();
                heading.current?.focus();
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setNotice('The attempt could not be loaded. Retry to check its current state.');
                    onFailure(error);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    request.current = undefined;
                    setLoading(false);
                }
            });
        return () => controller.abort();
    }, [api, source, profileId, reload, onFailure, host.errors]);
    async function submit(
        attemptId: string,
        body: Parameters<LearningDeliveryClient['courseLearning']['decide']>[3],
    ) {
        const controller = new AbortController();
        request.current = controller;
        setBusy(true);
        setNotice('');
        try {
            const result = await api.courseLearning.decide(
                source.enrollment,
                source.id,
                attemptId,
                body,
                controller.signal,
            );
            if (controller.signal.aborted) return;
            validateLearnerScope(result.attempt, profileId, source, () =>
                host.errors.create(200, 'invalid_response', 'Invalid customer response.'),
            );
            if (
                attempt &&
                (result.attempt.assignment_id !== attempt.assignment_id ||
                    result.attempt.scenario_version_id !== attempt.scenario_version_id)
            )
                throw host.errors.create(200, 'invalid_response', 'Invalid customer response.');
            currentAttemptId.current = result.attempt.attempt_id;
            setAttempt(result.attempt);
            setFeedback(result.feedback);
            enteredAt.current = performance.now();
            heading.current?.focus();
        } catch (error) {
            if (!controller.signal.aborted) {
                setAttempt(undefined);
                setFeedback(undefined);
                setNotice(
                    'Your decision could not be confirmed. Reload the attempt before choosing again.',
                );
                onFailure(error);
            }
        } finally {
            if (!controller.signal.aborted) {
                request.current = undefined;
                setBusy(false);
            }
        }
    }
    function choose(choiceId: string) {
        if (!attempt || notice || request.current) return;
        try {
            void submit(attempt.attempt_id, nodeDecision(attempt, choiceId, enteredAt.current));
        } catch (error) {
            setNotice('The decision could not be prepared. Your progress is saved.');
            onFailure(error);
        }
    }
    function renderAttemptContent(currentAttempt: LearnerAttemptResponse) {
        if (currentAttempt.state.status === 'finished')
            return (
                <>
                    <p>
                        <output>
                            {LEARNER_OUTCOME_LABELS[currentAttempt.state.final_outcome]}
                        </output>
                    </p>
                    <LearnerScore score={currentAttempt.state.score} label="Attempt score" />
                </>
            );
        if (canPresentNode(currentAttempt))
            return (
                <>
                    {currentAttempt.state.node.simulator && (
                        <ScenarioSimulatorStimulus
                            value={currentAttempt.state.node.simulator.payload}
                        />
                    )}
                    <TreeSpecDecisionView
                        node={currentAttempt.state.node}
                        caption={nodePresentationCaption(currentAttempt.state.node.type)}
                        onChoice={choose}
                        disabled={attestationMemory || busy || Boolean(notice)}
                    />
                </>
            );
        return (
            <p>
                <output>
                    This scenario is not available here yet. Your progress is saved. You can return
                    to your learning history.
                </output>
            </p>
        );
    }
    return (
        <section
            aria-labelledby="customer-learner-title"
            aria-busy={loading || busy}
            className="text-break"
        >
            <h2 id="customer-learner-title" ref={heading} tabIndex={-1}>
                {attempt?.title ?? 'Your learning attempt'}
            </h2>
            <div className="d-flex flex-wrap gap-2 mb-3">
                <DetailPageBack preserve>
                    {' '}
                    <button className="btn btn-link" disabled={attestationMemory} onClick={onBack}>
                        Back to learning
                    </button>
                </DetailPageBack>
                <PropertyTable
                    title="Learning attempt properties"
                    headerActions={
                        <DetailActionGroup label="Detail actions">
                            <DetailActionButton
                                icon="refresh"
                                label="Reload attempt"
                                disabled={attestationMemory || loading || busy}
                                onClick={() => setReload((value) => value + 1)}
                            />
                        </DetailActionGroup>
                    }
                >
                    <PropertyRow label="Status">
                        {attempt?.state.status ?? (loading ? 'Loading' : 'Unavailable')}
                    </PropertyRow>
                </PropertyTable>
            </div>
            {loading && (
                <p>
                    <output>Loading attempt…</output>
                </p>
            )}
            {notice && <p role="alert">{notice}</p>}

            {attempt && (
                <>
                    {activity && (
                        <p>
                            <CourseStepType type={activity.step_type} />
                        </p>
                    )}
                    {renderAttemptContent(attempt)}
                    {feedback && (
                        <DecisionFeedbackToast
                            feedback={{
                                ...(feedback.title == null ? {} : { title: feedback.title }),
                                ...(feedback.body == null ? {} : { body: feedback.body }),
                                ...(feedback.red_flags == null
                                    ? {}
                                    : { redFlags: feedback.red_flags }),
                                ...(feedback.takeaway == null
                                    ? {}
                                    : { takeaway: feedback.takeaway }),
                            }}
                            onClose={() => setFeedback(undefined)}
                            className="decision-feedback-toast-card"
                        />
                    )}
                </>
            )}
            {host.renderAssignmentAttestation(
                attempt?.profile_id === profileId
                    ? (attempt.assignment_id ?? undefined)
                    : undefined,
                onFailure,
                setAttestationMemory,
            )}
            {attempt && host.renderAttemptDecisions(attempt.attempt_id, onFailure)}
        </section>
    );
}
