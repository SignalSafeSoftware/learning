import { validScenarioStimuli } from '@signalsafe/learning-core/content/scenarioStimuli';
import { assessmentOutcome, scenarioOutcomes } from './scenarioOutcomeCatalog.js';
import { resolveFeedbackForTransition } from '@signalsafe/simulator-core/nodeView';
import type { MicroFeedback } from '@signalsafe/simulator-core/types';
import { scenarioChoiceOutcome } from './scenarioChoiceOutcomes.js';
import {
    END_NODE_ID,
    lintTreeSpecWire,
    parseTreeSpecWire,
    resolveAutomaticPath,
    resolveResponseChoice,
    type TerminalOutcome,
    type TreeSpecWire,
    type TreeSpecIssue,
} from '@signalsafe/tree-spec';

export interface ScenarioPreviewState {
    nodeId: string;
    displays: string[];
    history: { nodeId: string; choiceId: string }[];
    outcome?: TerminalOutcome;
    feedback?: MicroFeedback | null;
    error?: string;
}

export function prepareScenarioPreview(wire: TreeSpecWire) {
    const parsed = parseTreeSpecWire(wire);
    const issues = parsed.value ? lintTreeSpecWire(parsed.value) : parsed.issues;
    const errors = issues
        .filter((issue) => issue.severity === 'error')
        .map((issue) => issue.message);
    if (parsed.value)
        errors.push(...scenarioAuthoringIssues(parsed.value).map((issue) => issue.message));
    return { spec: errors.length ? null : parsed.value, errors };
}

/** DeliveryPlus authoring rules shared by preview and the live graph diagnostics. */
export function scenarioAuthoringIssues(spec: TreeSpecWire): TreeSpecIssue[] {
    const issues: TreeSpecIssue[] = [];
    try {
        scenarioOutcomes(spec._meta);
    } catch {
        return [{ severity: 'error', message: 'The outcome catalog is invalid.' }];
    }
    if (!validScenarioStimuli(spec))
        issues.push({ severity: 'error', message: 'Choose a valid published simulator or None.' });
    for (const edge of spec.transitions) {
        const [nodeId, choiceId] = edge.from;
        const terminal = edge.to === END_NODE_ID ? edge.outcome : undefined;
        const key = scenarioChoiceOutcome(spec._meta, nodeId, choiceId) ?? terminal;
        const target = { severity: 'error', node_id: nodeId, choice_id: choiceId } as const;
        if (terminal && terminal !== assessmentOutcome(spec._meta, key))
            issues.push({
                ...target,
                message: `The terminal outcome does not match its assessment rule for ${nodeId}:${choiceId}.`,
            });
        if (
            !scenarioOutcomes(spec._meta).some((row) => row.key === key) ||
            !assessmentOutcome(spec._meta, key)
        )
            issues.push({
                ...target,
                message: `Choose an outcome classification for ${nodeId}:${choiceId}.`,
            });
    }
    return issues;
}

function enterNode(
    spec: TreeSpecWire,
    nodeId: string,
    history: ScenarioPreviewState['history'],
): ScenarioPreviewState {
    const displays: string[] = [];
    const seen = new Set<string>();
    let current = nodeId;
    while (!seen.has(current)) {
        seen.add(current);
        const node = spec.nodes[current];
        if (node?.type !== 'node') break;
        displays.push(node.prompt ?? '');
        if (!node.next) break;
        current = node.next;
    }
    const resolved = resolveAutomaticPath(spec, nodeId);
    if (resolved === null)
        return {
            nodeId,
            history,
            displays: [],
            error: 'This path has a missing node or an automatic loop.',
        };
    return { nodeId: resolved, displays, history };
}

export function startScenarioPreview(spec: TreeSpecWire): ScenarioPreviewState {
    return enterNode(spec, spec.start_node, []);
}

export function chooseScenarioPreview(
    spec: TreeSpecWire,
    state: ScenarioPreviewState,
    choiceId: string,
): ScenarioPreviewState {
    const node = spec.nodes[state.nodeId];
    if (!node?.choices?.some((choice) => choice.id === choiceId))
        return { ...state, error: 'Select an available choice.' };
    const transition = spec.transitions.find(
        (item) => item.from[0] === state.nodeId && item.from[1] === choiceId,
    );
    if (!transition) return { ...state, error: 'This choice has no connected next node.' };
    const history = [...state.history, { nodeId: state.nodeId, choiceId }];
    const feedback = resolveFeedbackForTransition(
        spec,
        state.nodeId,
        choiceId,
        transition.feedback,
    );
    if (transition.to === END_NODE_ID)
        return {
            nodeId: END_NODE_ID,
            feedback,
            displays: [],
            history,
            ...(transition.outcome
                ? { outcome: transition.outcome }
                : { error: 'The terminal choice needs an outcome.' }),
        };
    return { ...enterNode(spec, transition.to, history), feedback };
}

export function submitScenarioPreview(
    spec: TreeSpecWire,
    state: ScenarioPreviewState,
    selected: readonly string[],
): ScenarioPreviewState {
    const node = spec.nodes[state.nodeId];
    const choice = node ? resolveResponseChoice(node, selected) : null;
    return choice === null
        ? { ...state, error: 'No route matches the selected options.' }
        : chooseScenarioPreview(spec, state, choice);
}

/** Position within the draft's decision-node count; automatic display nodes do not count. */
export function scenarioPreviewProgress(spec: TreeSpecWire, state: ScenarioPreviewState) {
    const total = Object.values(spec.nodes).filter(
        (node) => node.type !== 'node' && (node.choices?.length ?? 0) > 0,
    ).length;
    const current = Math.min(total, state.history.length + (state.nodeId === END_NODE_ID ? 0 : 1));
    return { current, total };
}
