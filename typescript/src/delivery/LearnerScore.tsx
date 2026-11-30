import { ScoreBreakdown } from '@signalsafe/tree-spec-assessment/react/results';
import type { LearnerScore as LearnerScoreValues } from '@signalsafe/learning-core/contracts/delivery/types';

const FIELDS: ReadonlyArray<{ key: keyof LearnerScoreValues; label: string }> = [
    { key: 'total', label: 'Total' },
    { key: 'awareness', label: 'Awareness' },
    { key: 'verification', label: 'Verification' },
    { key: 'impulse_control', label: 'Impulse control' },
    { key: 'damage_containment', label: 'Damage containment' },
];

/** The host owns dimension labels; the maintained package owns score presentation. */
export function LearnerScore({
    score,
    label,
}: Readonly<{ score: LearnerScoreValues; label: string }>) {
    return (
        <ScoreBreakdown
            label={label}
            items={FIELDS.map(({ key, label: title }) => ({
                id: key,
                label: title,
                value: score[key],
            }))}
            className="d-flex flex-wrap gap-3 mb-3"
            itemClassName="d-flex flex-column"
            valueClassName="order-2 fw-normal"
            labelClassName="fw-bold"
        />
    );
}
