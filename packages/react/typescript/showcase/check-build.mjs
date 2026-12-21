import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const output = new URL('./dist/', import.meta.url);
const html = readFileSync(new URL('index.html', output), 'utf8');
assert(html.includes('Learning React'), 'A recognizable page title is required.');
assert(!/(?:src|href)="\/(?!\/)/.test(html), 'Assets must work below the repository Pages path.');
for (const match of html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)) {
    assert(readFileSync(new URL(match[1], output)).length > 0, `Missing asset ${match[1]}`);
}
assert(
    readdirSync(new URL('assets/', output)).some((name) => name.endsWith('.woff2')),
    'The icon font must be included in the self-contained site.',
);
console.log('Learning playground assets and relative Pages URLs verified.');
