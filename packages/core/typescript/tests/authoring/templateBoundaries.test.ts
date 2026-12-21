import { expect, it } from 'vitest';
import { validTemplateContent } from '../../src/content/templateSnapshot.js';
import { templateBody } from './staffTemplateFixture.js';
const reference = {
    release_id: '00000000-0000-4000-8000-000000000801',
    template_id: '00000000-0000-4000-8000-000000000802',
    version: 1,
    digest: 'b'.repeat(64),
};
it('retains exact variant, reply and frozen group dependencies', () => {
    const body = templateBody();
    const variant = {
        variant_id: '00000000-0000-4000-8000-000000000803',
        key: 'first',
        weight: 1,
        difficulty: 'medium',
        content_json: { subject: 'Exact' },
        simulator_json: body.simulator_json,
    };
    expect(
        validTemplateContent({
            ...body,
            variants: [variant],
            reply_to: reference,
            thread_id: 'thread',
            variant_group: 'cohort',
            group_members: [reference],
        }),
    ).toBe(true);
    expect(
        Reflect.apply(validTemplateContent, undefined, [
            {
                ...body,
                variants: [{ ...variant, simulator_json: {} }],
            },
        ]),
    ).toBe(false);
    expect(
        validTemplateContent({ ...body, variants: [variant, { ...variant, key: 'other' }] }),
    ).toBe(false);
    expect(
        validTemplateContent({
            ...body,
            variants: [variant, { ...variant, variant_id: reference.release_id }],
        }),
    ).toBe(false);
    expect(validTemplateContent({ ...body, variants: [{ ...variant, key: ' ' }] })).toBe(false);
});
it('refuses blank names and keys, malformed category_snapshots, self references and duplicate groups', () => {
    const body = templateBody();
    expect(validTemplateContent({ ...body, name: ' ' })).toBe(false);
    expect(validTemplateContent({ ...body, key: ' ' })).toBe(false);
    expect(
        validTemplateContent({
            ...body,
            category_snapshots: [{ source_id: '1', key: ' ', name: 'Name', description: '' }],
        }),
    ).toBe(false);
    expect(validTemplateContent({ ...body, thread_id: ' ' })).toBe(false);
    expect(validTemplateContent({ ...body, variant_group: ' ' })).toBe(false);
    expect(validTemplateContent({ ...body, group_members: [reference] })).toBe(false);
    expect(
        validTemplateContent({ ...body, reply_to: { ...reference, release_id: body.release_id } }),
    ).toBe(false);
    expect(
        validTemplateContent({
            ...body,
            variant_group: 'group',
            group_members: [{ ...reference, release_id: body.release_id }],
        }),
    ).toBe(false);
    expect(
        validTemplateContent({
            ...body,
            variant_group: 'group',
            group_members: [reference, reference],
        }),
    ).toBe(false);
});
it('bounds aggregate UTF8 bytes and nesting independently of raw portable values', () => {
    const body = templateBody();
    expect(validTemplateContent({ ...body, content_json: { text: 'x'.repeat(4_000_001) } })).toBe(
        false,
    );
    expect(validTemplateContent({ ...body, content_json: { text: '😀'.repeat(1_000_001) } })).toBe(
        false,
    );
    let nested: typeof body.content_json = { leaf: null };
    for (let index = 0; index < 32; index++) nested = { nested };
    expect(
        Reflect.apply(validTemplateContent, undefined, [{ ...body, content_json: nested }]),
    ).toBe(false);
    expect(
        validTemplateContent({
            ...body,
            content_json: { values: Array.from({ length: 100_000 }, () => null) },
        }),
    ).toBe(false);
});
