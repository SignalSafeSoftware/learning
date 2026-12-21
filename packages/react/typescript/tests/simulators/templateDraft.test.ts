// @vitest-environment node
import { expect, it } from 'vitest';
import type {
    StaffDraftRecord,
    StaffSimulatorDraft,
} from '@signalsafe/learning-core/contracts/authoring/types';
import {
    newTemplateDraft,
    prepareTemplatePublication,
    restoredTemplateDraft,
    SimulatorActivityDatesRequired,
    SimulatorContractMismatch,
} from '../../src/simulators/templateDraft.js';
import { templateBody, templatePreview } from '../authoring/staffTemplateFixture.js';
function draft(content: unknown = templateBody()): StaffSimulatorDraft {
    return {
        ...newTemplateDraft(templateBody().device_contract),
        name: 'Reviewed simulation',
        content_json_text: JSON.stringify(content),
    };
}
function record(document: StaffDraftRecord['document']): StaffDraftRecord {
    return {
        draft_id: crypto.randomUUID(),
        actor_id: '43001',
        state: 'editing',
        document,
        command: null,
        receipt: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
    };
}
it('creates an independent empty draft and increments only editable source values for a revision', () => {
    const first = newTemplateDraft('new-contract');
    expect(first).toMatchObject({ kind: 'template', source_release_id: null, name: '' });
    expect(JSON.parse(first.content_json_text)).toMatchObject({
        version: 1,
        device_contract: 'new-contract',
        simulator_json: { email: { messages: [] } },
    });
    const source = templatePreview();
    const next = newTemplateDraft('replacement-contract', source);
    expect(next).toMatchObject({
        template_id: source.template_id,
        source_release_id: source.release_id,
        name: source.name,
    });
    expect(JSON.parse(next.content_json_text)).toMatchObject({
        version: 2,
        device_contract: 'replacement-contract',
        key: source.key,
    });
    expect(JSON.parse(next.content_json_text)).not.toHaveProperty('release_id');
    expect(source.version).toBe(1);
    expect(() => newTemplateDraft('contract', { ...source, version: 2 ** 31 - 1 })).toThrow(
        'version limit',
    );
});
it('restores an independent template draft while rejecting another document kind', () => {
    const original = draft();
    const restored = restoredTemplateDraft(record(original));
    expect(restored).toEqual(original);
    restored.name = 'Changed privately';
    expect(original.name).toBe('Reviewed simulation');
    expect(() =>
        restoredTemplateDraft(
            record({
                kind: 'course',
                source_release_id: null,
                course_id: crypto.randomUUID(),
                version: '1',
                name: 'Course',
                steps: [],
                baseline_scenario: null,
                final_scenario: null,
            }),
        ),
    ).toThrow('not a template');
});
it.each(['null', '[]', '4'])('rejects non-object authored JSON %s', (text) => {
    expect(() => prepareTemplatePublication({ ...draft(), content_json_text: text })).toThrow(
        'one template JSON object',
    );
});
it('rejects forbidden object keys before migrations or command identity allocation', () => {
    expect(() =>
        prepareTemplatePublication({ ...draft(), content_json_text: '{"__proto__":{}}' }),
    ).toThrow('unsupported keys');
});
it('rejects invalid variants and semantic content after transport validation', () => {
    expect(() =>
        prepareTemplatePublication(draft({ ...templateBody(), variants: [null] })),
    ).toThrow();
    expect(() =>
        prepareTemplatePublication(draft({ ...templateBody(), variants: null })),
    ).toThrow();
    expect(() => prepareTemplatePublication(draft({ ...templateBody(), key: '   ' }))).toThrow(
        'device content',
    );
});
it('checks a unified-call variant even when the primary payload has no phone', () => {
    const content = {
        ...templateBody(),
        variants: [
            {
                variant_id: crypto.randomUUID(),
                key: 'incoming',
                difficulty: 'easy',
                weight: 1,
                content_json: {},
                simulator_json: {
                    schema_version: 1,
                    entry_point: { app: 'phone', screen: 'history' },
                    phone: {
                        calls: [
                            { id: 'call', type: 'received', timestamp: '2026-01-01T00:00:00Z' },
                        ],
                    },
                },
            },
        ],
    };
    expect(() => prepareTemplatePublication(draft(content), 'obsolete-contract')).toThrow(
        SimulatorContractMismatch,
    );
    expect(prepareTemplatePublication(draft(content)).variants[0]?.simulator_json).toMatchObject({
        phone: { calls: [{ id: 'call' }] },
    });
});
it('requires dates on authored variants before generating immutable publication commands', () => {
    const content = {
        ...templateBody(),
        variants: [
            {
                variant_id: crypto.randomUUID(),
                key: 'missing-date',
                difficulty: 'easy',
                weight: 1,
                content_json: {},
                simulator_json: {
                    entry_point: { app: 'phone', screen: 'history' },
                    phone: { calls: [{ id: 'call', type: 'received' }] },
                },
            },
        ],
    };
    expect(() => prepareTemplatePublication(draft(content))).toThrow(
        SimulatorActivityDatesRequired,
    );
});
it('rejects absent device content while preserving a valid immutable command identity', () => {
    expect(() =>
        prepareTemplatePublication(draft({ ...templateBody(), simulator_json: null })),
    ).toThrow();
    const first = prepareTemplatePublication(draft());
    const second = prepareTemplatePublication(draft());
    expect(first).toMatchObject({ name: 'Reviewed simulation', template_id: expect.any(String) });
    expect(first.release_id).not.toBe(second.release_id);
    expect(first.published_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
});
