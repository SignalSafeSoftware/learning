import { useEffect, useState } from 'react';
import { z } from 'zod';
import ButtonModule from '#bootstrap/Button';
import DropdownModule from '#bootstrap/Dropdown';
import ModalModule from '#bootstrap/Modal';
const Button = ButtonModule.default ?? ButtonModule;
const Dropdown = DropdownModule.default ?? DropdownModule;
const Modal = ModalModule.default ?? ModalModule;
import {
    zLessonSlide,
    zPuckSlideContentInput,
} from '@signalsafe/learning-core/content/lessonContracts/zod';
import type {
    LessonSlide,
    PuckSlideContentInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { duplicateSlideContent } from './model.js';
import { createSlideDocument, slideDocumentSchema } from './slideDocument.js';

export const CUSTOM_TEMPLATE_KEY = 'deliveryplus.lesson.slide-templates.v1';
const MAX_TEMPLATES = 20;
const MAX_LIBRARY_BYTES = 2_000_000;
type TemplateFields = {
    id: ReturnType<typeof z.uuid>;
    name: z.ZodString;
    slide: typeof zLessonSlide;
    content: typeof zPuckSlideContentInput;
};
const templateSchema: z.ZodObject<TemplateFields, z.core.$strict> = z
    .object({
        id: z.uuid(),
        name: z.string().trim().min(1).max(80),
        slide: zLessonSlide,
        content: zPuckSlideContentInput,
    })
    .strict();
const librarySchema = z
    .object({ version: z.literal(1), templates: z.array(templateSchema).max(MAX_TEMPLATES) })
    .strict();
export type CustomSlideTemplate = Omit<z.infer<typeof templateSchema>, 'content'> & {
    content: PuckSlideContentInput;
};
function validTemplate(template: CustomSlideTemplate): boolean {
    const base = createSlideDocument();
    return slideDocumentSchema.safeParse({
        ...base,
        lesson: {
            ...base.lesson,
            slides: [template.slide],
        },
        content: { [template.slide.id]: template.content },
    }).success;
}
export function readCustomTemplates(raw: string | null): CustomSlideTemplate[] {
    if (!raw) return [];
    if (raw.length > MAX_LIBRARY_BYTES) throw new Error('Saved template library is too large.');
    const library = librarySchema.parse(JSON.parse(raw));
    if (!library.templates.every(validTemplate))
        throw new Error('Saved template content is invalid.');
    return library.templates;
}
export function instantiateCustomTemplate(template: CustomSlideTemplate): {
    slide: LessonSlide;
    content: PuckSlideContentInput;
} {
    const parsed = templateSchema.parse(template);
    if (!validTemplate(parsed)) throw new Error('Saved template content is invalid.');
    const id = authoringUuid();
    return {
        slide: { ...parsed.slide, id, title: parsed.name, events: [] },
        content: duplicateSlideContent(parsed.content, parsed.name),
    };
}
export function CustomTemplateMenu({
    slide,
    content,
    full,
    onInsert,
}: Readonly<{
    slide: LessonSlide;
    content: PuckSlideContentInput;
    full: boolean;
    onInsert: (template: CustomSlideTemplate) => void;
}>) {
    const [templates, setTemplates] = useState<CustomSlideTemplate[]>([]);
    const [error, setError] = useState('');
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    useEffect(() => {
        const read = () => {
            try {
                setTemplates(readCustomTemplates(localStorage.getItem(CUSTOM_TEMPLATE_KEY)));
                setError('');
            } catch {
                setError('Saved templates could not be read. Existing browser data has been kept.');
            }
        };
        read();
        const change = (event: StorageEvent) => {
            if (event.key === CUSTOM_TEMPLATE_KEY) read();
        };
        window.addEventListener('storage', change);
        return () => window.removeEventListener('storage', change);
    }, []);
    const save = () => {
        try {
            // Reread before writing so another editor cannot be silently overwritten.
            const current = readCustomTemplates(localStorage.getItem(CUSTOM_TEMPLATE_KEY));
            const template = templateSchema.parse({
                id: authoringUuid(),
                name,
                slide: { ...slide, events: [] },
                content,
            });
            if (!validTemplate(template)) {
                setError('Correct this slide’s timing and content before saving a template.');
                return;
            }
            if (current.length >= MAX_TEMPLATES) {
                setError('This browser already has 20 saved templates.');
                return;
            }
            if (
                current.some(
                    (item) => item.name.toLocaleLowerCase() === template.name.toLocaleLowerCase(),
                )
            ) {
                setError('A template with this name already exists. Choose a different name.');
                return;
            }
            const next = [...current, template];
            const raw = JSON.stringify({ version: 1, templates: next });
            if (raw.length > MAX_LIBRARY_BYTES) {
                setError('The template library is full. This template was not saved.');
                return;
            }
            localStorage.setItem(CUSTOM_TEMPLATE_KEY, raw);
            setTemplates(next);
            setOpen(false);
            setError('');
        } catch {
            setError(
                'Could not save the template. Browser storage may be unavailable or full. Your lesson is unchanged.',
            );
        }
    };
    return (
        <>
            <Dropdown.Divider />
            <Dropdown.Item
                as="button"
                type="button"
                onClick={() => {
                    setName(slide.title.slice(0, 80));
                    setOpen(true);
                }}
            >
                Save current slide as template…
            </Dropdown.Item>
            {templates.length > 0 && <Dropdown.Header>Saved in this browser</Dropdown.Header>}
            {templates.map((template) => (
                <Dropdown.Item
                    as="button"
                    type="button"
                    key={template.id}
                    disabled={full}
                    onClick={() => onInsert(template)}
                >
                    {template.name}
                </Dropdown.Item>
            ))}
            <Modal
                show={open}
                onHide={() => setOpen(false)}
                aria-labelledby="save-lesson-template-title"
                centered
            >
                <Modal.Header closeButton>
                    <Modal.Title id="save-lesson-template-title">Save slide template</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p>
                        Save layout, content, duration and transitions in this browser for reuse
                        across lessons. Simulator actions stay with their lesson.
                    </p>
                    <form
                        id="save-lesson-template"
                        onSubmit={(event) => {
                            event.preventDefault();
                            save();
                        }}
                    >
                        <label className="d-block">
                            Template name{' '}
                            <input
                                className="form-control mt-1"
                                value={name}
                                maxLength={80}
                                onChange={(event) => setName(event.target.value)}
                            />
                        </label>
                    </form>
                    {error && (
                        <p role="alert" className="text-danger mt-3">
                            {error}
                        </p>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button type="submit" form="save-lesson-template" disabled={!name.trim()}>
                        Save template
                    </Button>
                </Modal.Footer>
            </Modal>
        </>
    );
}
