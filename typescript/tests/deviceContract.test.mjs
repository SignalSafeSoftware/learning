import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { generateDeviceContract } from '../scripts/generate-device-contract.mjs';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '../src/content/deviceContract.js';
const directories = [];
afterEach(() => {
    for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});
it('uses the same owned provenance and exact schema bytes as Python', () => {
    expect(generateDeviceContract(undefined, undefined, true)).toBe(SIMULATOR_DEVICE_SCHEMA_SHA256);
    const schema = readFileSync(
        new URL(
            '../../python/src/learning_core/content/contracts/resources/simulator-device.schema.json',
            import.meta.url,
        ),
    );
    expect(createHash('sha256').update(schema).digest('hex')).toBe(SIMULATOR_DEVICE_SCHEMA_SHA256);
});
it('writes and checks generated output and rejects provenance or digest drift', () => {
    const directory = mkdtempSync(join(tmpdir(), 'learning-device-contract-'));
    directories.push(directory);
    const source = join(directory, 'provenance.json'),
        destination = join(directory, 'deviceContract.ts');
    const document = { owner: '@signalsafe/simulator-core', schema_sha256: 'a'.repeat(64) };
    writeFileSync(source, JSON.stringify(document));
    expect(generateDeviceContract(source, destination)).toBe(document.schema_sha256);
    expect(generateDeviceContract(source, destination, true)).toBe(document.schema_sha256);
    writeFileSync(destination, 'stale');
    expect(() => generateDeviceContract(source, destination, true)).toThrow('checksum drift');
    for (const invalid of [
        { ...document, owner: 'host' },
        { ...document, schema_sha256: 1 },
        { ...document, schema_sha256: 'x'.repeat(64) },
    ]) {
        writeFileSync(source, JSON.stringify(invalid));
        expect(() => generateDeviceContract(source, destination)).toThrow('Invalid owned');
    }
});
