import type { OutcomeValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { LEARNER_OUTCOME_LABELS } from '@signalsafe/learning-core/delivery/learnerModel';
import { scenarioOutcomeAppearance } from '../scenarios/scenarioOutcomeAppearance.js';

export function OutcomeBadge({
    outcomeKey,
    outcome,
}: Readonly<{
    outcomeKey: keyof typeof LEARNER_OUTCOME_LABELS;
    outcome?: OutcomeValues | null | undefined;
}>) {
    const appearance = scenarioOutcomeAppearance(
        outcome ? { scenario_assessment: { outcomes: [outcome] } } : undefined,
    )[outcomeKey];
    return (
        <output
            className={appearance ? 'badge' : undefined}
            style={
                appearance
                    ? { backgroundColor: appearance.color, color: appearance.textColor }
                    : undefined
            }
        >
            {appearance?.label ?? LEARNER_OUTCOME_LABELS[outcomeKey]}
        </output>
    );
}
