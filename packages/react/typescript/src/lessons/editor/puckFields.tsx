import type { CustomField, Fields } from '@signalsafe/content-editor-react/ContentEditor';
import type { LessonSlide } from '@signalsafe/learning-core/content/lessonContracts/types';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';

export const slideFields = {
    title: { type: 'text', label: 'Slide name' },
    transition: {
        type: 'select',
        label: 'Transition',
        options: ['none', 'fade', 'slide', 'zoom'].map((value) => ({ label: value, value })),
    },
    durationSeconds: { type: 'number', label: 'Duration (seconds)', min: 1, max: 120 },
} satisfies Fields<{
    title: string;
    transition: LessonSlide['transition'];
    durationSeconds: number;
}>;

export const markdownField = {
    type: 'custom',
    label: 'Text',
    render: ({ value, onChange }) => (
        <MarkdownEditor label="Text" markdown={value} onChange={onChange} />
    ),
} satisfies CustomField<string>;

export const calloutTimingFields = {
    showAfterSeconds: { type: 'number', label: 'Show at (seconds)', min: 0, max: 120 },
    hideAfterSeconds: { type: 'number', label: 'Hide at (seconds)', min: 0, max: 120 },
} satisfies Fields<{ showAfterSeconds: number; hideAfterSeconds: number }>;
