import { StaffCourseSteps } from '@signalsafe/learning-react/courses/StaffCourseSteps';
import { StaffCourseAssessments } from '@signalsafe/learning-react/courses/StaffCourseAssessments';
import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import { lessonStep } from './fixtures.js';

export default function CourseDemo({
    title,
    steps,
    onChange,
}: Readonly<{
    title: string;
    steps: StaffCourseStep[];
    onChange: (steps: StaffCourseStep[]) => void;
}>) {
    const baseline: StaffCourseStep = {
        ...lessonStep(0),
        step_id: 'baseline',
        step_type: 'baseline_test',
        completion_mode: 'scenario',
        name: 'Before the training',
        description: 'Establish a starting point with a short decision scenario.',
    };
    return (
        <div className="demo-course-layout">
            <aside className="demo-notes">
                <span className="demo-eyebrow">TRY IT</span>
                <h3>Shape a learning path.</h3>
                <p>
                    Mix lessons with practice. The package presents required and optional steps and
                    keeps each published source visible.
                </p>
                <div className="d-grid gap-2">
                    <button
                        className="btn btn-primary"
                        onClick={() => onChange([...steps, lessonStep(steps.length)])}
                    >
                        Add reinforcement lesson
                    </button>
                    <button
                        className="btn btn-outline-primary"
                        onClick={() =>
                            onChange(
                                steps.map((step) =>
                                    step.step_type === 'practice_scenario'
                                        ? { ...step, required: !step.required }
                                        : step,
                                ),
                            )
                        }
                    >
                        Toggle practice requirement
                    </button>
                    <button
                        className="btn btn-outline-primary"
                        disabled={steps.length < 2}
                        onClick={() => {
                            const last = steps.at(-1);
                            if (last)
                                onChange(
                                    [last, ...steps.slice(0, -1)].map((step, order) => ({
                                        ...step,
                                        order,
                                    })),
                                );
                        }}
                    >
                        Move last step first
                    </button>
                </div>
                <p className="demo-footnote">
                    These controls are the sample host. The outline and assessment presentation are
                    learning-react components.
                </p>
            </aside>
            <div>
                <h3>{title}</h3>
                <p className="text-body-secondary">{steps.length} steps · example course</p>
                <StaffCourseSteps steps={steps} />
                <StaffCourseAssessments
                    baseline={baseline}
                    final={{
                        ...baseline,
                        step_id: 'final',
                        step_type: 'final_test',
                        name: 'Put it into practice',
                    }}
                />
            </div>
        </div>
    );
}
