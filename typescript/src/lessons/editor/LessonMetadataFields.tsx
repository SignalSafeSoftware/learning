import { useId, type ReactNode } from 'react';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';

const TEXT_FIELDS = [
    { key: 'key', label: 'Lesson key', max: 50 },
    { key: 'title', label: 'Lesson title', max: 200 },
    { key: 'category', label: 'Category', max: 64 },
    { key: 'short_takeaway', label: 'Short takeaway', max: 200 },
] as const;
export type LessonMetadata = Readonly<
    Record<(typeof TEXT_FIELDS)[number]['key'] | 'description', string>
>;

/** Common lesson fields, with slots for genuine catalogue and publication differences. */
export function LessonMetadataFields({
    value,
    onChange,
    categoryEditor,
    disabled = false,
    publication = false,
    children,
}: Readonly<{
    value: LessonMetadata;
    onChange: (key: keyof LessonMetadata, value: string) => void;
    categoryEditor?: ReactNode;
    disabled?: boolean;
    publication?: boolean;
    children?: ReactNode;
}>) {
    const id = useId();
    return (
        <div className="lesson-entity-properties">
            {TEXT_FIELDS.map((field) => (
                <div className="mb-3" key={field.key}>
                    <label
                        className="form-label d-block"
                        htmlFor={
                            field.key === 'category' && categoryEditor
                                ? undefined
                                : `${id}-${field.key}`
                        }
                    >
                        {field.key === 'category' && categoryEditor ? 'Categories' : field.label}
                    </label>
                    {field.key === 'category' && categoryEditor ? (
                        categoryEditor
                    ) : (
                        <input
                            id={`${id}-${field.key}`}
                            className="form-control"
                            required={publication && field.key !== 'short_takeaway'}
                            maxLength={publication ? field.max : undefined}
                            value={value[field.key]}
                            aria-describedby={`${id}-${field.key}-hint`}
                            onChange={(event) => onChange(field.key, event.target.value)}
                        />
                    )}
                    {!(field.key === 'category' && categoryEditor) && (
                        <small id={`${id}-${field.key}-hint`}>Up to {field.max} characters.</small>
                    )}
                </div>
            ))}
            {children}
            <MarkdownEditor
                label="Description"
                markdown={value.description}
                disabled={disabled}
                onChange={(text) => onChange('description', text)}
            />
        </div>
    );
}
