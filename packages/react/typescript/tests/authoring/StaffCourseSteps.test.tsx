import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import { StaffCourseSteps } from '../../src/courses/StaffCourseSteps.js';
import { publication } from './staffCourseFixture.js';

const stepTypes: readonly StaffCourseStep['step_type'][] = [
    'lesson',
    'baseline_test',
    'final_test',
    'baseline_sim',
    'post_sim',
];

describe('staff published course outline', () => {
    it('distinguishes lessons, tests and both simulation stages while retaining publication identity', () => {
        const steps: StaffCourseStep[] = stepTypes.map((stepType, index) => ({
            ...publication.steps[0],
            step_id: `step-${index}`,
            step_type: stepType,
            name: `Stage ${index + 1}`,
            required: index % 2 === 0,
        }));
        render(<StaffCourseSteps steps={steps} />);
        const rows = screen.getAllByRole('listitem');
        expect(rows).toHaveLength(5);
        expect(rows[0]).toHaveTextContent('Lesson · Required');
        expect(rows[1]).toHaveTextContent('Baseline scenario · Optional');
        expect(rows[2]).toHaveTextContent('Final-test scenario · Required');
        expect(rows[3]).toHaveTextContent('Baseline simulation · Optional');
        expect(rows[4]).toHaveTextContent('Post-training simulation · Required');
        for (const row of rows) {
            expect(
                within(row).getByText(publication.steps[0].content.release_id),
            ).toBeInTheDocument();
            expect(row).toHaveTextContent('Published content version 1');
        }
    });
});
