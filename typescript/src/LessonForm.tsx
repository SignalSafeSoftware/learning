/** Portable lesson form presentation; hosts own validation, transport and content tools. */
import type { ChangeEvent, FocusEvent, SyntheticEvent, ReactNode } from 'react';
import FormModule from '#bootstrap/Form';
import ButtonModule from '#bootstrap/Button';
import AlertModule from '#bootstrap/Alert';
// Normalize the declared default wrapper and native CommonJS default.
const Form = FormModule.default ?? FormModule;
const Button = ButtonModule.default ?? ButtonModule;
const Alert = AlertModule.default ?? AlertModule;
import LessonMetadataEditor from './LessonMetadataEditor.js';
export interface LessonFormValues {
    key: string;
    title: string;
    short_takeaway: string;
    description: string;
    category: string;
    summary: string;
    content_markdown: string;
    estimated_minutes: string;
    is_active: boolean;
}
export type LessonMetadataField = 'short_takeaway' | 'description' | 'summary';
export interface LessonFormBinding {
    values: LessonFormValues;
    errors: Partial<Record<keyof LessonFormValues, string>>;
    touched: Partial<Record<keyof LessonFormValues, boolean>>;
    isSubmitting: boolean;
    handleSubmit: (event: SyntheticEvent<HTMLFormElement>) => void;
    handleChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    handleBlur: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
}
export interface LessonFormProps {
    formik: LessonFormBinding;
    isEdit: boolean;
    statusMessage: ReactNode;
    contentEditor: ReactNode;
    onCancel: () => void;
    onMetadataChange: (field: LessonMetadataField, value: string) => void;
    onMetadataBlur: (field: LessonMetadataField) => void;
}
export function LessonForm({
    formik,
    isEdit,
    statusMessage,
    contentEditor,
    onCancel,
    onMetadataChange,
    onMetadataBlur,
}: Readonly<LessonFormProps>) {
    return (
        <Form onSubmit={formik.handleSubmit}>
            {statusMessage && <Alert variant="danger">{statusMessage}</Alert>}
            <Form.Group className="mb-3">
                <Form.Label>Key</Form.Label>
                <Form.Control
                    type="text"
                    name="key"
                    placeholder="e.g. safety-basics"
                    value={formik.values.key}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    isInvalid={Boolean(formik.touched.key && !!formik.errors.key)}
                    disabled={isEdit}
                />
                <Form.Text className="text-muted">
                    Slug used in code (lowercase, no spaces). Cannot be changed after creation.
                </Form.Text>
                {formik.touched.key && formik.errors.key && (
                    <Form.Control.Feedback type="invalid">
                        {formik.errors.key}
                    </Form.Control.Feedback>
                )}
            </Form.Group>
            <Form.Group className="mb-3">
                <Form.Label>Title</Form.Label>
                <Form.Control
                    type="text"
                    name="title"
                    value={formik.values.title}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    isInvalid={Boolean(formik.touched.title && !!formik.errors.title)}
                />
                {formik.touched.title && formik.errors.title && (
                    <Form.Control.Feedback type="invalid">
                        {formik.errors.title}
                    </Form.Control.Feedback>
                )}
            </Form.Group>
            <LessonMetadataEditor
                label="Short takeaway"
                markdown={formik.values.short_takeaway}
                disabled={formik.isSubmitting}
                onChange={(value) => onMetadataChange('short_takeaway', value)}
                onBlur={() => onMetadataBlur('short_takeaway')}
            />
            <LessonMetadataEditor
                label="Description"
                markdown={formik.values.description}
                disabled={formik.isSubmitting}
                onChange={(value) => onMetadataChange('description', value)}
                onBlur={() => onMetadataBlur('description')}
            />
            <LessonMetadataEditor
                label="Summary"
                placeholder="Short summary for lists/cards"
                markdown={formik.values.summary}
                disabled={formik.isSubmitting}
                onChange={(value) => onMetadataChange('summary', value)}
                onBlur={() => onMetadataBlur('summary')}
            />
            {contentEditor}
            <Form.Group className="mb-3">
                <Form.Label>Estimated minutes</Form.Label>
                <Form.Control
                    type="number"
                    min={0}
                    step={1}
                    name="estimated_minutes"
                    placeholder="e.g. 5"
                    value={formik.values.estimated_minutes}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    isInvalid={
                        !!formik.touched.estimated_minutes && !!formik.errors.estimated_minutes
                    }
                />
                {formik.touched.estimated_minutes && formik.errors.estimated_minutes && (
                    <Form.Control.Feedback type="invalid">
                        {formik.errors.estimated_minutes}
                    </Form.Control.Feedback>
                )}
            </Form.Group>
            <Form.Group className="mb-3">
                <Form.Label>Category</Form.Label>
                <Form.Control
                    type="text"
                    name="category"
                    value={formik.values.category}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                />
            </Form.Group>
            <Form.Group className="mb-3">
                <Form.Check
                    type="checkbox"
                    id="is_active"
                    name="is_active"
                    label="Active"
                    checked={formik.values.is_active}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                />
            </Form.Group>
            <div className="d-flex gap-2">
                <Button type="submit" variant="primary" disabled={formik.isSubmitting}>
                    {formik.isSubmitting ? 'Saving…' : 'Save'}
                </Button>
                <Button type="button" variant="secondary" onClick={onCancel}>
                    Cancel
                </Button>
            </div>
        </Form>
    );
}
