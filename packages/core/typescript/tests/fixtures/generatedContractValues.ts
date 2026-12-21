import type { JsonValue, Schema } from '@signalsafe/api-philosophy/runtime';

const TEXT_CANDIDATES = [
    'value',
    '1',
    'a'.repeat(64),
    '#123abc',
    'primary',
    '1px',
    '12345678-1234-4234-8234-123456789abc',
    '2026-01-02T03:04:05Z',
    '92f8edd6abf246f1e54d3200870b831efbbeffeb0476da888870a946c2c13424',
    'https://example.test/page',
];

/** Populate optional fields as well as required fields, so every published constraint executes. */
export function contractValue(
    schema: Schema,
    schemas: Readonly<Record<string, Schema>>,
    references: readonly string[] = [],
): JsonValue {
    if (typeof schema === 'boolean') return null;
    if (schema.$ref) {
        const name = schema.$ref.split('/').at(-1);
        if (!name || !schemas[name]) throw new Error(`Unresolved fixture reference ${schema.$ref}`);
        return contractValue(schemas[name], schemas, [...references, name]);
    }
    if ('const' in schema && schema.const !== undefined) return schema.const;
    const firstEnum = schema.enum?.[0];
    if (firstEnum !== undefined) return firstEnum;
    const alternatives = schema.oneOf ?? schema.anyOf;
    if (alternatives) {
        const alternative =
            alternatives.find(
                (candidate) =>
                    typeof candidate !== 'boolean' &&
                    candidate.type !== 'null' &&
                    (!candidate.$ref ||
                        !references.includes(candidate.$ref.split('/').at(-1) ?? '')),
            ) ?? alternatives[0];
        if (!alternative) throw new Error('Empty contract union');
        return contractValue(alternative, schemas, references);
    }
    if (schema.type === 'object' || schema.properties) {
        const value = Object.fromEntries(
            Object.entries(schema.properties ?? {}).flatMap(([key, value]) => {
                // A repeated recursive container only needs its required fields; its other properties
                // are exercised by that component's own independently populated fixture.
                const name = references.at(-1);
                const recursive =
                    name !== undefined && references.indexOf(name) !== references.length - 1;
                if (recursive && !schema.required?.includes(key)) return [];
                return [[key, contractValue(value, schemas, references)]];
            }),
        );
        if (schema === schemas.DeviceJson) {
            const phone = value.phone;
            if (phone && typeof phone === 'object' && !Array.isArray(phone)) {
                // Populate the current calls representation; mixing it with the legacy phone
                // representation is deliberately rejected by the portable device contract.
                delete phone.voicemail_transcript;
                delete phone.history;
                delete phone.incoming_call;
                delete phone.voicemail;
            }
        }
        return value;
    }
    if (schema.type === 'array') {
        if (references.length > 8 && !schema.minItems) return [];
        const length = Math.max(schema.minItems ?? 0, schema.maxItems === 0 ? 0 : 1);
        return Array.from({ length }, () =>
            contractValue(schema.items ?? true, schemas, references),
        );
    }
    if (schema.type === 'integer' || schema.type === 'number') {
        return (
            schema.minimum ??
            (schema.exclusiveMinimum !== undefined ? schema.exclusiveMinimum + 1 : 0)
        );
    }
    if (schema.type === 'boolean') return true;
    if (schema.type === 'null') return null;
    if (schema.type === 'string') {
        const candidates = [...TEXT_CANDIDATES, 'x'.repeat(schema.minLength ?? 0)];
        const value = candidates.find(
            (candidate) =>
                Array.from(candidate).length >= (schema.minLength ?? 0) &&
                Array.from(candidate).length <= (schema.maxLength ?? Infinity) &&
                (!schema.pattern || new RegExp(schema.pattern, 'u').test(candidate)) &&
                (schema.format !== 'uuid' || candidate === TEXT_CANDIDATES[6]) &&
                (schema.format !== 'date-time' || candidate === TEXT_CANDIDATES[7]),
        );
        if (value === undefined) throw new Error(`No fixture string for ${JSON.stringify(schema)}`);
        return value;
    }
    return null;
}
