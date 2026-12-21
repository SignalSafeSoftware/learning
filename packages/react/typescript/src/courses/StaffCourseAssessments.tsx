import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import { StaffCourseSteps } from './StaffCourseSteps.js';

export function StaffCourseAssessments({
    baseline,
    final,
}: Readonly<{
    baseline?: StaffCourseStep | null;
    final?: StaffCourseStep | null;
}>) {
    return (
        <section aria-label="Course assessments" className="mb-3">
            <h3>Course assessments</h3>
            <h4>Baseline scenario</h4>
            {baseline ? (
                <StaffCourseSteps steps={[baseline]} numbered={false} />
            ) : (
                <p>None selected</p>
            )}
            <h4>Final-test scenario</h4>
            {final ? <StaffCourseSteps steps={[final]} numbered={false} /> : <p>None selected</p>}
        </section>
    );
}
