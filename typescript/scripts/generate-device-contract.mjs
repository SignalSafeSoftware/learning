/** Derive the browser checksum from Python's owned simulator provenance. */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';
import console from 'node:console';

const provenance = new URL(
    '../../python/src/learning_core/content/contracts/resources/simulator-device.provenance.json',
    import.meta.url,
);
const target = new URL('../src/content/deviceContract.ts', import.meta.url);
export function generateDeviceContract(source = provenance, destination = target, check = false) {
    const document = JSON.parse(readFileSync(source, 'utf8'));
    if (
        document.owner !== '@signalsafe/simulator-core' ||
        typeof document.schema_sha256 !== 'string' ||
        !/^[a-f0-9]{64}$/.test(document.schema_sha256)
    )
        throw new Error('Invalid owned simulator device provenance.');
    const text =
        "/** Generated from the owned Python device-contract provenance. */\nexport const SIMULATOR_DEVICE_SCHEMA_SHA256 =\n    '" +
        document.schema_sha256 +
        "';\n";
    if (check) {
        if (readFileSync(destination, 'utf8') !== text)
            throw new Error('Device-contract checksum drift: run the generator.');
    } else writeFileSync(destination, text);
    return document.schema_sha256;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    generateDeviceContract(provenance, target, process.argv.includes('--check'));
    console.log('Owned device-contract checksum verified: ' + fileURLToPath(provenance));
}
