import { CourseStepType } from './CourseStepType.js';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';

export function StaffCourseSteps({
    steps,
    numbered = true,
}: Readonly<{ steps: readonly StaffCourseStep[]; numbered?: boolean }>) {
    const List = numbered ? 'ol' : 'ul';
    return (
        <List className={`list-group mb-3${numbered ? ' list-group-numbered' : ''}`}>
            {steps.map((step) => (
                <li key={step.step_id} className="list-group-item text-break">
                    <strong>{step.name}</strong> · <CourseStepType type={step.step_type} /> ·{' '}
                    {step.required ? 'Required' : 'Optional'}
                    <p className="mb-1">{step.description}</p>
                    <p className="mb-0">Published content version {step.content.version}</p>
                    <details>
                        <summary>Publication identity</summary>
                        <PropertyTable title="Course step properties">
                            <PropertyRow label={'Release'}>{step.content.release_id}</PropertyRow>
                            <PropertyRow label={'Content'}>{step.content.content_id}</PropertyRow>
                            <PropertyRow label={'Digest'}>{step.content.digest}</PropertyRow>
                        </PropertyTable>
                    </details>
                </li>
            ))}
        </List>
    );
}
