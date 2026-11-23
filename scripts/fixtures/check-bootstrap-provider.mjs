import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { JSDOM } from 'jsdom';

const consumer = dirname(fileURLToPath(import.meta.url));
const bundle = await build({
    root: consumer,
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
        write: false,
        minify: false,
        lib: {
            entry: join(consumer, 'bootstrap-provider-consumer.jsx'),
            formats: ['iife'],
            name: 'BootstrapProviderConsumer',
            cssFileName: 'bootstrap-provider-consumer',
        },
    },
});
const chunks = (Array.isArray(bundle) ? bundle : [bundle])
    .flatMap((output) => output.output)
    .filter((output) => output.type === 'chunk');
assert.equal(chunks.length, 1, 'One actual client production bundle');
const channels = [];
const browser = new JSDOM('', {
    runScripts: 'outside-only',
    beforeParse(window) {
        window.TextEncoder = TextEncoder;
        window.TextDecoder = TextDecoder;
        window.ReadableStream = ReadableStream;
        window.TransformStream = TransformStream;
        window.MessageChannel = class extends MessageChannel {
            constructor() {
                super();
                channels.push(this);
            }
        };
    },
});
try {
    browser.window.eval(chunks[0].code);
    const document = browser.window.document;
    for (const section of ['reference', 'lesson']) {
        const node = document.getElementById(section);
        assert.ok(node?.querySelector('label.provider-label'), `${section}: shared label context`);
        assert.ok(
            node.querySelector('input.provider-control'),
            `${section}: shared control context`,
        );
    }
    assert.ok(document.querySelector('#lesson .provider-button'), 'Shared button context');
    assert.ok(document.querySelector('#lesson .provider-alert'), 'Shared alert context');
} finally {
    browser.window.close();
    for (const channel of channels) {
        channel.port1.close();
        channel.port2.close();
    }
}
