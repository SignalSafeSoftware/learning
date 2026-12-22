import { EDITOR_THEMES } from '@signalsafe/content-editor-react/editorThemes';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const output = new URL('./dist/', import.meta.url);
const html = readFileSync(new URL('index.html', output), 'utf8');
assert(html.includes('Learning React'), 'A recognizable page title is required.');
assert(!/(?:src|href)="\/(?!\/)/.test(html), 'Assets must work below the repository Pages path.');
const canvasThemes = [];
for (const match of html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)) {
    const asset = readFileSync(new URL(match[1], output));
    assert(asset.length > 0, `Missing asset ${match[1]}`);
    if (match[1].endsWith('.css')) {
        for (const scope of asset
            .toString()
            .matchAll(/@scope \(\.content-authoring-canvas\[data-canvas-theme="([^"]+)"/g))
            canvasThemes.push(scope[1]);
    }
}
assert.deepEqual(canvasThemes.sort(), [...EDITOR_THEMES].sort(), 'Load each canvas theme once.');
assert(
    readdirSync(new URL('assets/', output)).some((name) => name.endsWith('.woff2')),
    'The icon font must be included in the self-contained site.',
);
console.log('Learning playground assets and relative Pages URLs verified.');
