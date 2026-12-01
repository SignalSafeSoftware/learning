import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import { parseScenarioDraftGraph } from '@signalsafe/learning-core/content/scenarioGraph';
import { createSlideDocument } from '@signalsafe/learning-react/lessons/editor/slideDocument';

export function createLesson() {
    return createSlideDocument('', 'Pause before you act', [
        {
            name: 'Pause before you act',
            description:
                'An urgent message is a reason to slow down. Check the sender, the request and the destination before taking action.',
        },
        {
            name: 'Verify through another channel',
            description:
                'Use a phone number or address you already trust. Do not rely on the contact details supplied in a suspicious message.',
        },
        {
            name: 'Report, then recover',
            description:
                'Share the suspicious message with your security team. If you already acted, report it quickly so they can help contain the impact.',
        },
    ]);
}

export function lessonStep(index: number): StaffCourseStep {
    return {
        step_id: `lesson-${index}`,
        order: index,
        step_type: 'lesson',
        required: true,
        completion_mode: 'manual',
        name: index === 0 ? 'Recognize the request' : `Reinforcement lesson ${index}`,
        description: 'Build a habit of pausing and independently verifying unexpected requests.',
        content: {
            content_id: '00000000-0000-4000-8000-000000000101',
            release_id: '00000000-0000-4000-8000-000000000102',
            version: 1,
            digest: 'a'.repeat(64),
        },
    };
}

export function createCourse(): StaffCourseStep[] {
    return [
        lessonStep(0),
        {
            ...lessonStep(1),
            step_id: 'practice-1',
            step_type: 'practice_scenario',
            required: false,
            completion_mode: 'scenario',
            name: 'An unexpected payment request',
            description: 'Practice choosing a safe response to a message that creates urgency.',
        },
    ];
}

export function createScenario() {
    const graph = parseScenarioDraftGraph({
        start_node: 'request',
        nodes: {
            request: {
                prompt: 'A message from a new number asks you to approve an urgent payment. What do you do?',
                choices: [
                    { id: 'verify', label: 'Call the requester using a number I already trust' },
                    { id: 'respond', label: 'Reply to the message and ask for payment details' },
                ],
            },
        },
        transitions: [
            { from: ['request', 'verify'], to: 'END', outcome: 'safe' },
            { from: ['request', 'respond'], to: 'END', outcome: 'compromised' },
        ],
    });
    if (graph === null)
        throw new Error('The demo scenario must satisfy the owning draft contract.');
    return graph;
}
