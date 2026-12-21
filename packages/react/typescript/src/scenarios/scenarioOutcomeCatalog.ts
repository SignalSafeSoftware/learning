import { DEFAULT_OUTCOMES, validateOutcomes } from '@signalsafe/learning-core/content/outcomes';
import { isRecord, type TerminalOutcome } from '@signalsafe/tree-spec';
import type { OutcomeValues } from '@signalsafe/learning-core/contracts/authoring/types';

export function scenarioOutcomes(
    meta: Record<string, unknown> | undefined,
): readonly OutcomeValues[] {
    const bucket = meta?.scenario_assessment;
    return isRecord(bucket) && bucket.outcomes !== undefined
        ? validateOutcomes(bucket.outcomes)
        : DEFAULT_OUTCOMES;
}
export function assessmentOutcome(
    meta: Record<string, unknown> | undefined,
    key: string | undefined,
): TerminalOutcome | undefined {
    if (key === undefined) return undefined;
    const bucket = meta?.scenario_assessment;
    const rules =
        isRecord(bucket) && isRecord(bucket.outcome_rules) ? bucket.outcome_rules : undefined;
    const mapped = rules && Object.hasOwn(rules, key) ? rules[key] : key;
    return mapped === 'safe' || mapped === 'at_risk' || mapped === 'compromised'
        ? mapped
        : undefined;
}
export function patchOutcomeCatalog(
    meta: Record<string, unknown> | undefined,
    values: Partial<{ outcomes: readonly OutcomeValues[]; outcome_rules: Record<string, string> }>,
) {
    const bucket = meta?.scenario_assessment;
    return { ...meta, scenario_assessment: { ...(isRecord(bucket) ? bucket : {}), ...values } };
}
