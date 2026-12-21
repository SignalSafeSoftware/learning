type StepType =
    | 'lesson'
    | 'baseline_test'
    | 'practice_scenario'
    | 'final_test'
    | 'baseline_sim'
    | 'post_sim';

const TYPES: Readonly<Record<StepType, Readonly<{ label: string; icon: string }>>> = {
    lesson: { label: 'Lesson', icon: 'bi-book' },
    baseline_test: { label: 'Baseline scenario', icon: 'bi-clipboard-data' },
    practice_scenario: { label: 'Practice scenario', icon: 'bi-puzzle' },
    final_test: { label: 'Final-test scenario', icon: 'bi-clipboard-check' },
    baseline_sim: { label: 'Baseline simulation', icon: 'bi-phone' },
    post_sim: { label: 'Post-training simulation', icon: 'bi-phone' },
};

export function CourseStepType({ type }: Readonly<{ type: string }>) {
    const { label, icon } =
        type === 'lesson' ||
        type === 'baseline_test' ||
        type === 'practice_scenario' ||
        type === 'final_test' ||
        type === 'baseline_sim' ||
        type === 'post_sim'
            ? TYPES[type]
            : { label: type.replaceAll('_', ' '), icon: 'bi-list-ol' };
    return (
        <span className="d-inline-flex align-items-center gap-1">
            <i className={`bi ${icon}`} aria-hidden="true" />
            <span>{label}</span>
        </span>
    );
}
