import type { FormEvent } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LessonForm } from '../src/LessonForm.js';
import type { LessonMetadataEditorProps } from '../src/LessonMetadataEditor.js';
import type { LessonFormBinding } from '../src/LessonForm.js';
vi.mock('../src/LessonMetadataEditor.js', () => ({
    default: ({ label, markdown, onChange, onBlur }: LessonMetadataEditorProps) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
        />
    ),
}));
it('delegates metadata edits, submit and cancellation while preserving edit-key locking', () => {
    const submit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    const cancel = vi.fn();
    const metadata = vi.fn();
    const blur = vi.fn();
    const formik: LessonFormBinding = {
        values: {
            key: 'lesson',
            title: 'Title',
            short_takeaway: '',
            description: '',
            category: '',
            summary: '',
            content_markdown: '',
            estimated_minutes: '',
            is_active: true,
        },
        errors: {},
        touched: {},
        isSubmitting: false,
        handleChange: () => {},
        handleBlur: () => {},
        handleSubmit: submit,
    };
    const { container } = render(
        <LessonForm
            formik={formik}
            isEdit
            statusMessage="Host error"
            contentEditor={<div>Host content tool</div>}
            onCancel={cancel}
            onMetadataChange={metadata}
            onMetadataBlur={blur}
        />,
    );
    const key = container.querySelector('input[name="key"]');
    expect(key instanceof HTMLInputElement && key.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Updated' } });
    expect(metadata).toHaveBeenCalledWith('summary', 'Updated');
    fireEvent.blur(screen.getByLabelText('Summary'));
    expect(blur).toHaveBeenCalledWith('summary');
    expect(screen.getByText('Host content tool')).toBeDefined();
    fireEvent.click(screen.getByText('Save'));
    expect(submit).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText('Cancel'));
    expect(cancel).toHaveBeenCalledOnce();
});
