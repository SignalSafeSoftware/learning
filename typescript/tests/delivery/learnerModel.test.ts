import { afterEach, expect, it, vi } from 'vitest';
import { courseRunning, courseFinished, courseLearnerSource } from '../fixtures/learnerFixtures.js';
import {
    canPresentNode,
    LEARNER_OUTCOME_LABELS,
    nodeDecision,
    nodePresentationCaption,
    validateLearnerScope,
} from '../../src/delivery/learnerModel.js';
import { courseLearningActivity } from '../../src/delivery/courseLearningActivity.js';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '../../src/content/deviceContract.js';
afterEach(() => vi.restoreAllMocks());
const now = Date.parse(courseRunning.started_at);
function clock() {
    vi.spyOn(Date, 'now').mockReturnValue(now + 5000);
    vi.spyOn(performance, 'now').mockReturnValue(100);
}
it('resolves exact baseline/final/learning identities without changing retained order', () => {
    const original = courseLearnerSource(courseRunning);
    const step = original.enrollment.steps[0];
    if (!step) throw new Error('Missing source fixture');
    const enrollment = {
        ...original.enrollment,
        baseline_scenario: { ...step, step_id: 'baseline' },
        final_scenario: { ...step, step_id: 'final' },
    };
    expect(courseLearningActivity(enrollment, 'baseline')).toBe(enrollment.baseline_scenario);
    expect(courseLearningActivity(enrollment, 'final')).toBe(enrollment.final_scenario);
    expect(courseLearningActivity(enrollment, step.step_id)).toBe(step);
    expect(courseLearningActivity(enrollment, 'missing')).toBeUndefined();
});
it('requires the current person, enrollment person, and exact scenario source', () => {
    const source = courseLearnerSource(courseRunning),
        invalid = vi.fn(() => new Error('scope'));
    expect(() =>
        validateLearnerScope(courseRunning, courseRunning.profile_id, source, invalid),
    ).not.toThrow();
    expect(invalid).not.toHaveBeenCalled();
    for (const [attempt, profile, launch] of [
        [courseRunning, 'other', source],
        [
            courseRunning,
            courseRunning.profile_id,
            { ...source, enrollment: { ...source.enrollment, profile_id: 'other' } },
        ],
        [{ ...courseRunning, scenario_version_id: 'different' }, courseRunning.profile_id, source],
        [courseRunning, courseRunning.profile_id, { ...source, id: 'missing' }],
    ] as const)
        expect(() => validateLearnerScope(attempt, profile, launch, invalid)).toThrow('scope');
});
it('uses maintained presentation types and refuses finished or simulator-backed prompts', () => {
    expect(canPresentNode(courseRunning)).toBe(true);
    expect(canPresentNode(courseFinished)).toBe(false);
    const node = courseRunning.state.node;
    if (!node) throw new Error('Missing running node');
    expect(
        canPresentNode({
            ...courseRunning,
            state: { ...courseRunning.state, node: { ...node, type: 'unknown' } },
        }),
    ).toBe(false);
    expect(
        canPresentNode({
            ...courseRunning,
            state: {
                ...courseRunning.state,
                node: { ...node, render_hints: { simulator: 'legacy' } },
            },
        }),
    ).toBe(false);
    expect(nodePresentationCaption('prompt')).toBeUndefined();
    expect(nodePresentationCaption('email')).toBe('Email');
    expect(nodePresentationCaption('missing')).toBeUndefined();
    expect(LEARNER_OUTCOME_LABELS.safe).toBe('Safe');
});
it('allocates one decision with current timing and the exact authored choice', () => {
    clock();
    const command = nodeDecision(courseRunning, 'verify', 40);
    expect(command).toMatchObject({
        expected_sequence: 0,
        node_id: 's',
        choice_id: 'verify',
        time_from_start_ms: 5000,
        dwell_time_ms: 60,
        presented: { sender: '', domain: '', channel: 'prompt' },
    });
    expect(command.event_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(nodeDecision(courseRunning, 'verify', 200).dwell_time_ms).toBe(0);
    vi.mocked(Date.now).mockReturnValue(now - 1);
    expect(nodeDecision(courseRunning, 'verify', 40).time_from_start_ms).toBe(0);
});
it('retains an explicit device channel on an otherwise presentable node', () => {
    clock();
    const node = courseRunning.state.node;
    if (!node) throw new Error('Missing node');
    const simulator = {
        snapshot_format: 'scenario-template-v1',
        template_release_id: '00000000-0000-4000-8000-000000000001',
        template_id: '00000000-0000-4000-8000-000000000002',
        version: 1,
        digest: 'a'.repeat(64),
        variant_key: null,
        channel: 'email',
        device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
        payload: { entry_point: { app: 'home', screen: 'home' } },
    } as const;
    expect(
        nodeDecision(
            { ...courseRunning, state: { ...courseRunning.state, node: { ...node, simulator } } },
            'verify',
            40,
        ).presented.channel,
    ).toBe('email');
});
it('rejects unavailable choices and unrepresentable elapsed or dwell clocks', () => {
    clock();
    expect(() => nodeDecision(courseRunning, 'missing', 0)).toThrow('unavailable');
    expect(() => nodeDecision(courseFinished, 'verify', 0)).toThrow('unavailable');
    expect(() => nodeDecision({ ...courseRunning, started_at: 'invalid' }, 'verify', 0)).toThrow(
        'timing',
    );
    vi.mocked(Date.now).mockReturnValue(now + 2 ** 31);
    expect(() => nodeDecision(courseRunning, 'verify', 0)).toThrow('timing');
    vi.mocked(Date.now).mockReturnValue(now + 0.25);
    expect(() => nodeDecision(courseRunning, 'verify', 0)).toThrow('timing');
    vi.mocked(Date.now).mockReturnValue(now);
    expect(() => nodeDecision(courseRunning, 'verify', Number.NaN)).toThrow('timing');
    expect(() => nodeDecision(courseRunning, 'verify', -(2 ** 32))).toThrow('timing');
});
