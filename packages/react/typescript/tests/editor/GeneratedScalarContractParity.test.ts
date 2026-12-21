// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import { matchesSchema, type JsonValue, type Schema } from '@signalsafe/api-philosophy/runtime';
import { schemas } from '@signalsafe/learning-core/content/lessonContracts/semantics';
import * as validators from '@signalsafe/learning-core/content/lessonContracts/zod';

const normalizeName = (name: string) => name.replaceAll('-', '');
const modelSchemas = new Map(
    Object.entries(schemas).map(([name, schema]) => [normalizeName(name), schema]),
);
const scalarSeeds: readonly JsonValue[] = [
    null,
    true,
    false,
    0,
    1,
    -1,
    1.5,
    '',
    'plain',
    '1',
    '1px',
    '#ffffff',
    'a'.repeat(64),
    '00000000-0000-0000-0000-000000000001',
    '2026-01-01T00:00:00Z',
];

function scalarBoundarySamples(schema: Schema): readonly JsonValue[] {
    if (typeof schema === 'boolean') return [];
    if (schema.$ref)
        return scalarBoundarySamples(schemas[schema.$ref.split('/').at(-1) ?? ''] ?? true);
    const values: JsonValue[] = [...(schema.enum ?? [])];
    if (schema.const !== undefined) values.push(schema.const);
    if (typeof schema.minLength === 'number')
        values.push('a'.repeat(Math.max(0, schema.minLength - 1)), 'a'.repeat(schema.minLength));
    if (typeof schema.maxLength === 'number') {
        // Astral characters count as one Unicode code point in the Python authority.
        values.push('😀'.repeat(schema.maxLength), '😀'.repeat(schema.maxLength + 1));
    }
    for (const boundary of [
        schema.minimum,
        schema.maximum,
        schema.exclusiveMinimum,
        schema.exclusiveMaximum,
    ]) {
        if (typeof boundary === 'number') values.push(boundary - 1, boundary, boundary + 1);
    }
    for (const branch of schema.anyOf ?? schema.oneOf ?? [])
        values.push(...scalarBoundarySamples(branch));
    return values;
}

describe('generated scalar validators preserve the declared model authority', () => {
    for (const [name, validator] of Object.entries(validators)) {
        if (!(validator instanceof z.ZodObject)) continue;
        const model = modelSchemas.get(normalizeName(name.slice(1)));
        if (!model || typeof model === 'boolean' || !model.properties) continue;
        it(`${name} enforces every declared scalar field, including Unicode and numeric boundaries`, () => {
            for (const [property, field] of Object.entries(validator.shape)) {
                const schema = model.properties?.[property];
                if (!schema) throw new Error(`Missing authority for ${name}.${property}`);
                for (const value of [...scalarSeeds, ...scalarBoundarySamples(schema)]) {
                    const expected = matchesSchema(schema, value, schemas);
                    expect(
                        field.safeParse(value).success,
                        `${name}.${property}: ${JSON.stringify(value).slice(0, 100)}`,
                    ).toBe(expected);
                }
            }
        });
    }
});

describe('simulator provenance uses the same generated discriminated boundary', () => {
    it.each([
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-15T12:00:00Z',
            name: 'Draft',
        },
        {
            kind: 'staff-release',
            release_id: '48d1d49b-284c-4b81-bce4-8129e146c333',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            version: 2,
            digest: 'a'.repeat(64),
            name: 'Release',
        },
        {
            kind: 'workspace-template',
            tenant_id: '48d1d49b-284c-4b81-bce4-8129e146c334',
            template_id: '9223372036854775807',
            key: 'saved',
            updated_on: '2026-11-15T05:00:00.123456-07:00',
            name: 'Workspace',
        },
    ])('round trips $kind and rejects undeclared provenance fields', (source) => {
        expect(validators.zLessonSimulatorSource.parse(source)).toEqual(source);
        expect(
            validators.zLessonSimulatorSource.safeParse({ ...source, unexpected: true }).success,
        ).toBe(false);
    });
});
