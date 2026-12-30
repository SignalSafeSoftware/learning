import { portableTemplateJson } from '../../src/content/portableJson.js';
import { describe, expect, it } from 'vitest';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { zDeviceJson, zStaffSimulatorPublishInput } from '../../src/contracts/authoring/zod.gen.js';
import { deviceFixtures as fixtures } from '../fixtures/deviceFixtures.js';
import { validTemplateContent } from '../../src/content/templateSnapshot.js';
import { templateBody } from './staffTemplateFixture.js';

function record(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function mutation(fixture: (typeof fixtures.cases)[number]): unknown {
    const value: unknown = structuredClone(
        fixture.phone_format === 'calls' ? fixtures.calls_base : fixtures.base,
    );
    if (fixture.path.length === 0) return structuredClone(fixture.value);
    let parent: unknown = value;
    for (const part of fixture.path.slice(0, -1)) {
        if (Array.isArray(parent) && typeof part === 'number') parent = parent[part];
        else if (record(parent) && typeof part === 'string') parent = parent[part];
        else throw new Error('Invalid owner fixture path');
    }
    const last = fixture.path[fixture.path.length - 1];
    if (record(parent) && typeof last === 'string') {
        if (fixture.operation === 'delete') delete parent[last];
        else parent[last] = structuredClone(fixture.value);
    } else if (Array.isArray(parent) && typeof last === 'number')
        parent[last] = structuredClone(fixture.value);
    else throw new Error('Invalid owner fixture target');
    return value;
}
function accepted(value: unknown): boolean {
    try {
        zDeviceJson.parse(value);
        validateDeviceJson(value);
        return true;
    } catch {
        return false;
    }
}
describe('generated transport plus actual owner device rules', () => {
    it.each(fixtures.cases)('$name $path', (fixture) => {
        const value = mutation(fixture);
        // A transport rejection can hide a more permissive simulator validator.
        if (!fixture.accepted) expect(() => validateDeviceJson(value)).toThrow();
        expect(accepted(value)).toBe(fixture.accepted);
    });
});

it('keeps exact finite values, extension fields and full-width topic identities', () => {
    const body = templateBody();
    body.content_json = { nested: [false, 0, null, { future: 'preserved' }] };
    body.category_snapshots = [
        { source_id: '9223372036854775000', key: 'requests', name: 'Requests', description: '' },
    ];
    expect(zStaffSimulatorPublishInput.parse(body)).toEqual(body);
    expect(validTemplateContent(body)).toBe(true);
});
it.each([
    { version: true },
    { version: '1' },
    { company_id: '1' },
    { device_contract: '0'.repeat(64) },
    { simulator_json: {} },
])('rejects invalid declared input %j', (patch) => {
    expect(zStaffSimulatorPublishInput.safeParse({ ...templateBody(), ...patch }).success).toBe(
        false,
    );
});
it('rejects changed owner array identities and unsafe native JSON numbers', () => {
    const body = templateBody();
    body.simulator_json = {
        entry_point: { app: 'email', screen: 'list' },
        email: {
            messages: [
                { id: 'same', folder_id: 'inbox', from: 'sender@example.test', subject: 'Verify' },
                { id: 'same', folder_id: 'inbox', from: 'sender@example.test', subject: 'Verify' },
            ],
        },
    };
    expect(validTemplateContent(body)).toBe(false);
    body.simulator_json = templateBody().simulator_json;
    body.content_json = { unsafe: 2 ** 53 };
    expect(validTemplateContent(body)).toBe(false);
});
it('does not overflow its traversal on wide valid JSON arrays', () => {
    const body = templateBody();
    body.content_json = { wide: Array.from({ length: 70_000 }, () => 0) };
    expect(validTemplateContent(body)).toBe(true);
});

it.each([
    JSON.parse('{"__proto__":{"enabled":true}}'),
    { nested: [JSON.parse('{"__proto__":null}')] },
    { value: -0 },
    { value: Number.POSITIVE_INFINITY },
])('rejects raw values before transport parsers can discard or change them', (value: unknown) => {
    expect(portableTemplateJson(value)).toBe(false);
});
