import { requiredFixture } from './requiredFixture.js';
import { afterEach, expect, it } from 'vitest';
import { lessonQualityIssues, focusIssueField } from '../../src/lessons/editor/qualityIssues.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import {
    formatSpacing,
    type SpacingValue,
} from '@signalsafe/content-editor-react/spacingShorthand';
import {
    lessonSimulatorSourceLabel,
    lessonSimulatorSourceId,
    setSlideSimulatorSnapshot,
} from '../../src/lessons/editor/LessonSimulatorLibrary.js';

afterEach(() => document.body.replaceChildren());
it('reports unusable image URLs and end-only callout overruns without losing an incomplete slide', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        {
            type: 'Image',
            props: {
                id: 'image',
                src: 'javascript:unsafe',
                alt: 'Text',
                caption: '',
                size: 'full',
                alignment: 'center',
            },
        },
        {
            type: 'Callout',
            props: { id: 'timed', text: 'Ends late', showAfterSeconds: 0, hideAfterSeconds: 20 },
        },
        {
            type: 'Image',
            props: {
                id: 'missing',
                src: '',
                alt: '',
                caption: '',
                size: 'full',
                alignment: 'center',
            },
        },
        {
            type: 'Callout',
            props: { id: 'after', text: 'Starts late', showAfterSeconds: 20, hideAfterSeconds: 21 },
        },
    ];
    const issues = lessonQualityIssues(document);
    expect(issues).toEqual(
        expect.arrayContaining([
            expect.objectContaining({ blockId: 'image', title: 'Image URL' }),
            expect.objectContaining({ blockId: 'timed', field: 'Hide at (seconds)' }),
        ]),
    );
    delete document.content[slide.id];
    expect(lessonQualityIssues(document)).toEqual([]);
});
it('computes wrapping from matching columns only and never changes their authored widths', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        { type: 'Row', props: { id: 'row', gap: 3, alignment: 'start' } },
        { type: 'Column', props: { id: 'first', parentId: 'row', width: 7, mobileWidth: 12 } },
        { type: 'Column', props: { id: 'second', parentId: 'row', width: 7, mobileWidth: 12 } },
        {
            type: 'Column',
            props: { id: 'other', parentId: 'elsewhere', width: 12, mobileWidth: 12 },
        },
    ];
    expect(lessonQualityIssues(document)).toEqual(
        expect.arrayContaining([
            expect.objectContaining({
                blockId: 'row',
                title: 'Columns wrap',
                message: expect.stringContaining('14 of 12'),
            }),
        ]),
    );
    expect(
        requiredFixture(document.content[slide.id], 'document.content[slide.id]').content[1]?.props,
    ).toMatchObject({ width: 7 });
});
it('focuses exact labels first, then invalid controls, then a usable fallback including hidden inputs without labels', () => {
    const root = document.createElement('div');
    root.innerHTML =
        '<input type="hidden" id="hidden"><label><input id="empty"></label><label>Named property <select id="named"></select></label><div contenteditable="true" aria-label="Rich text"></div><textarea aria-invalid="true"></textarea>';
    document.body.append(root);
    const named = root.querySelector('#named'),
        rich = root.querySelector('[contenteditable]'),
        invalid = root.querySelector('textarea');
    expect(focusIssueField(root, 'Named property')).toBe(named);
    expect(focusIssueField(root, 'Rich text')).toBe(rich);
    expect(focusIssueField(root, 'Missing')).toBe(invalid);
    invalid?.remove();
    expect(focusIssueField(root)).toBe(root.querySelector('#hidden'));
    root.replaceChildren();
    expect(focusIssueField(root, 'Missing')).toBeUndefined();
});
it('keeps source labels and identities exact across published, draft and tenant libraries', () => {
    const release = {
        kind: 'staff-release',
        name: 'Published',
        version: 2,
        release_id: 'release',
        template_id: 'template',
        digest: 'a'.repeat(64),
    } as const;
    const draft = {
        kind: 'staff-draft',
        name: 'Draft',
        draft_id: 'draft',
        template_id: 'template',
        updated_at: '2026-01-01T00:00:00Z',
    } as const;
    const workspace = {
        kind: 'workspace-template',
        name: 'Tenant',
        tenant_id: 'tenant',
        template_id: '5',
        key: 'tenant-template',
        updated_on: '2026-01-01T00:00:00Z',
    } as const;
    expect(lessonSimulatorSourceLabel(release)).toBe('Published · v2');
    expect(lessonSimulatorSourceLabel(draft)).toBe('Draft · Draft');
    expect(lessonSimulatorSourceLabel(workspace)).toBe('Tenant');
    expect(lessonSimulatorSourceId(release)).toBe('staff-release:release');
    expect(lessonSimulatorSourceId(draft)).toBe('staff-draft:draft');
    expect(lessonSimulatorSourceId(workspace)).toBe('workspace-template:tenant:5');
    const document = createSlideDocument();
    expect(
        setSlideSimulatorSnapshot(document, 'missing', { simulator: document.simulator }),
    ).toBeUndefined();
    const first = document.lesson.slides[0];
    if (!first) throw new Error('Missing slide');
    document.content.orphan = requiredFixture(document.content[first.id], 'first slide content');
    expect(
        setSlideSimulatorSnapshot(document, 'orphan', { simulator: document.simulator }),
    ).toBeUndefined();
});
it('formats sparse externally supplied spacing arrays without inventing a side value', () => {
    const values: SpacingValue[] = [];
    values[4] = 'outside';
    expect(formatSpacing(values)).toBe('');
    expect(formatSpacing([0, 1, 2, 3])).toBe('0, 1, 2, 3');
});
it('rejects retired choice-array and boolean spacing inputs at both public boundaries', () => {
    const choices = [{ value: 'one', label: 'One' }];
    // @ts-expect-error Choice arrays are not spacing values after the public contract migration.
    expect(() => formatSpacing([choices, choices, choices, choices])).toThrow(TypeError);
    // @ts-expect-error Boolean properties are not spacing values after the public contract migration.
    expect(() => formatSpacing([true, false, true, false])).toThrow(TypeError);
});
