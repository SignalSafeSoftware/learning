import { describe, expect, it } from 'vitest';
import { duplicateSlideContent } from '../../src/lessons/editor/model.js';
import { copyComponent } from '../../src/lessons/editor/reusableContent.js';
import { instantiateCustomTemplate } from '../../src/lessons/editor/CustomTemplateMenu.js';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';

const COMPONENT_ID = 'canvas-and-device-record';
function contentWithPhone(name = 'Saved phone'): PuckSlideContentInput {
    const snapshot = createLessonSimulatorSnapshot(
        {
            entry_point: { app: 'home', screen: 'home' },
            contacts: [{ id: COMPONENT_ID, display_name: name, number: '+12025550123' }],
        },
        { annotation: name, nested_metadata: { source_record_id: COMPONENT_ID } },
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-15T12:00:00Z',
            name,
        },
    );
    return {
        root: {
            props: {
                title: name,
                simulator: { visible: true, size: 'large', position: 'left', snapshot },
            },
        },
        content: [
            { type: 'Row', props: { id: 'row', gap: 2, alignment: 'start' } },
            { type: 'Column', props: { id: 'column', parentId: 'row', width: 6, mobileWidth: 12 } },
            {
                type: 'Heading',
                props: { id: COMPONENT_ID, parentId: 'column', text: 'Canvas heading' },
            },
        ],
    };
}

function phone(content: PuckSlideContentInput) {
    const snapshot = content.root.props.simulator.snapshot;
    if (!snapshot) throw new Error('Missing test phone snapshot');
    return snapshot;
}

describe('slide copies retain independent simulator snapshots', () => {
    it('remaps canvas identities and parents while preserving simulator record and source IDs', () => {
        const original = contentWithPhone();
        const copy = duplicateSlideContent(original, 'Independent copy');
        expect(copy.root.props.title).toBe('Independent copy');
        expect(copy.root.props.simulator).toEqual(original.root.props.simulator);
        expect(copy.content.map((block) => block.props.id)).not.toEqual(
            original.content.map((block) => block.props.id),
        );
        const row = copy.content.find((block) => block.type === 'Row');
        const column = copy.content.find((block) => block.type === 'Column');
        const heading = copy.content.find((block) => block.type === 'Heading');
        expect(column?.props.parentId).toBe(row?.props.id);
        expect(heading?.props.parentId).toBe(column?.props.id);
        expect(phone(copy).simulator).toEqual(phone(original).simulator);
        expect(phone(copy).simulator_source).toEqual(phone(original).simulator_source);
        expect(phone(copy).simulator_content).toEqual({
            annotation: 'Saved phone',
            nested_metadata: { source_record_id: COMPONENT_ID },
        });
    });
    it('deeply separates payload, metadata and provenance from the source copy', () => {
        const original = contentWithPhone();
        const copy = duplicateSlideContent(original, 'Independent copy');
        const originalPhone = phone(original);
        const copiedPhone = phone(copy);
        expect(copiedPhone).not.toBe(originalPhone);
        expect(copiedPhone.simulator).not.toBe(originalPhone.simulator);
        expect(copiedPhone.simulator_content).not.toBe(originalPhone.simulator_content);
        expect(copiedPhone.simulator_source).not.toBe(originalPhone.simulator_source);
        if (!copiedPhone.simulator_content || !copiedPhone.simulator_source)
            throw new Error('Missing test metadata');
        copiedPhone.simulator_content.annotation = 'Only this copy changed';
        copiedPhone.simulator_source.name = 'Only this copy renamed';
        copiedPhone.simulator.entry_point = { app: 'email', screen: 'list' };
        expect(phone(original)).toEqual(originalPhone);
        expect(originalPhone.simulator_content?.annotation).toBe('Saved phone');
        expect(originalPhone.simulator_source?.name).toBe('Saved phone');
        expect(originalPhone.simulator.entry_point).toEqual({ app: 'home', screen: 'home' });
    });
    it('reuses a saved template with fresh independent phones and canvas IDs', () => {
        const document = createSlideDocument();
        const slide = document.lesson.slides[0];
        if (!slide) throw new Error('Missing test slide');
        const template = {
            id: '48d1d49b-284c-4b81-bce4-8129e146c339',
            name: 'Saved local template',
            slide: {
                ...slide,
                events: [
                    {
                        id: 'source-event',
                        atMs: 1000,
                        command: 'navigate' as const,
                        destination: { app: 'home' as const, screen: 'home' },
                    },
                ],
            },
            content: contentWithPhone(),
        };
        const first = instantiateCustomTemplate(template);
        const second = instantiateCustomTemplate(template);
        expect(first.slide.id).not.toBe(second.slide.id);
        expect(first.slide.events).toEqual([]);
        expect(first.content.content.map((block) => block.props.id)).not.toEqual(
            second.content.content.map((block) => block.props.id),
        );
        expect(phone(first.content)).toEqual(phone(template.content));
        expect(phone(first.content)).not.toBe(phone(template.content));
        expect(phone(first.content)).not.toBe(phone(second.content));
        expect(phone(first.content).simulator).not.toBe(phone(second.content).simulator);
        expect(phone(first.content).simulator_source).toEqual(
            phone(template.content).simulator_source,
        );
    });
    it('keeps the destination phone when copying a canvas component and does not treat phones as blocks', () => {
        const source = contentWithPhone('Source phone');
        const destination = contentWithPhone('Destination phone');
        expect(copyComponent(source, destination, '__simulator__')).toBeNull();
        const copy = copyComponent(source, destination, COMPONENT_ID);
        if (!copy) throw new Error('Canvas copy was unexpectedly unavailable');
        expect(phone(copy)).toEqual(phone(destination));
        expect(phone(copy).simulator_source?.name).toBe('Destination phone');
        expect(phone(source).simulator_source?.name).toBe('Source phone');
    });
    it('preserves legacy layout without inventing a per-slide snapshot', () => {
        const legacy: PuckSlideContentInput = {
            root: {
                props: {
                    title: 'Legacy slide',
                    simulator: { visible: true, size: 'medium', position: 'right' },
                },
            },
            content: [],
        };
        const copy = duplicateSlideContent(legacy, 'Legacy copy');
        expect(copy.root.props.simulator).toEqual(legacy.root.props.simulator);
        expect(copy.root.props.simulator).not.toBe(legacy.root.props.simulator);
        expect(copy.root.props.simulator).not.toHaveProperty('snapshot');
    });
});
