import type { SyntheticEvent } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonForm } from '../src/LessonForm.js';
import type { LessonMetadataEditorProps } from '../src/LessonMetadataEditor.js';
import type { LessonFormBinding } from '../src/LessonForm.js';
afterEach(cleanup);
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
    const submit = vi.fn((event: SyntheticEvent<HTMLFormElement>) => event.preventDefault());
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

it.each(['untouched', 'touched-empty', 'invalid'] as const)(
    'preserves host validation, metadata callbacks and pending state: %s',
    (state) => {
        const change = vi.fn();
        const metadata = vi.fn();
        const blur = vi.fn();
        const formik: LessonFormBinding = {
            values: {
                key: '',
                title: '',
                short_takeaway: '',
                description: '',
                category: '',
                summary: '',
                content_markdown: '',
                estimated_minutes: '',
                is_active: false,
            },
            errors: {},
            touched: {},
            isSubmitting: true,
            handleChange: change,
            handleBlur: vi.fn(),
            handleSubmit: vi.fn(),
        };
        for (const field of ['key', 'title', 'estimated_minutes'] as const) {
            formik.touched[field] = state !== 'untouched';
            formik.errors[field] = state === 'touched-empty' ? '' : `Invalid ${field}`;
        }
        const { container, unmount } = render(
            <LessonForm
                formik={formik}
                isEdit={false}
                statusMessage=""
                contentEditor={<div>Content slot</div>}
                onCancel={vi.fn()}
                onMetadataChange={metadata}
                onMetadataBlur={blur}
            />,
        );
        for (const field of ['key', 'title', 'estimated_minutes'])
            expect(container.textContent?.includes(`Invalid ${field}`)).toBe(state === 'invalid');
        expect(container.textContent).toContain('Saving…');
        for (const [label, field] of [
            ['Short takeaway', 'short_takeaway'],
            ['Description', 'description'],
        ] as const) {
            fireEvent.change(screen.getByLabelText(label), { target: { value: 'Authored' } });
            fireEvent.blur(screen.getByLabelText(label));
            expect(metadata).toHaveBeenCalledWith(field, 'Authored');
            expect(blur).toHaveBeenCalledWith(field);
        }
        const title = container.querySelector('input[name="title"]');
        if (!(title instanceof HTMLInputElement)) throw new Error('Title input missing');
        fireEvent.change(title, { target: { value: 'Updated' } });
        expect(change).toHaveBeenCalledOnce();
        unmount();
    },
);
