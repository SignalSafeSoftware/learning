import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { plan, verify } from './shards.mjs';

const shard = process.argv[2];
assert.match(shard, /^[1-4]\/4$/, 'Expected a browser shard from 1/4 to 4/4');
const directory = mkdtempSync(join(tmpdir(), 'learning-browser-'));

function playwright(name, args) {
    const output = join(directory, name);
    execFileSync('yarn', ['showcase:test', ...args], {
        env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: output },
        stdio: ['ignore', name === 'inventory.json' ? 'ignore' : 'inherit', 'inherit'],
    });
    return JSON.parse(readFileSync(output, 'utf8'));
}

try {
    const shards = plan(playwright('inventory.json', ['--list', '--reporter=json']));
    const selected = shards[Number(shard[0]) - 1];
    const list = join(directory, 'tests.txt');
    writeFileSync(list, selected.join('\n'));
    const report = playwright('results.json', ['--test-list', list, '--reporter=line,json']);
    verify(selected, report);
    console.log(
        `Verified all ${selected.length} browser cases on shard ${shard}, including 5 contrast cases at all 6 widths.`,
    );
} finally {
    rmSync(directory, { recursive: true, force: true });
}
