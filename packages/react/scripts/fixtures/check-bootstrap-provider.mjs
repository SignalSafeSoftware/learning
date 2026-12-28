import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createLogger } from 'vite';
import { JSDOM } from 'jsdom';

const consumer = dirname(fileURLToPath(import.meta.url));
// This probe emits one browser-only IIFE. Lift vendor client directives to its
// prologue so they still apply after bundling, including after "use strict".
const clientDirective = '"use client";';
const clientModules = new Set();
const clientBoundary = {
    name: 'preserve-client-boundary',
    transform(code, id) {
        if (!/\/node_modules\/(?:react-bootstrap\/esm|lucide-react\/dist\/esm)\//.test(id)) return;
        if (!/^(?:"use strict";\s*)?"use client";/.test(code)) return;
        clientModules.add(id);
        return code.replace(clientDirective, '');
    },
    banner({ moduleIds }) {
        return moduleIds.some((id) => clientModules.has(id)) ? clientDirective : '';
    },
};
const logger = createLogger();
const bundle = await build({
    root: consumer,
    configFile: false,
    customLogger: logger,
    plugins: [clientBoundary],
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
assert.equal(logger.hasWarned, false, 'Unexpected client build warning');
assert.ok(chunks[0].code.startsWith(clientDirective), 'Preserve the client boundary');
assert.equal(chunks[0].code.split(clientDirective).length, 2, 'Emit one client directive');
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
    assert.equal(typeof browser.window.BootstrapProviderConsumer.LessonSlides, 'function');
    const document = browser.window.document;
    for (
        let attempt = 0;
        attempt < 100 &&
        (document.querySelectorAll('.select2-container').length < 2 ||
            document.querySelector('#production-categories option[value="report"]')?.textContent !==
                'Reporting');
        attempt++
    ) {
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(
        document.querySelectorAll('.select2-container').length,
        2,
        'Both public selectors register real Select2 in production',
    );
    assert.equal(
        document.querySelectorAll('#select2-consumer [role="combobox"]').length,
        2,
        'Both Select2 controls are accessible',
    );
    assert.deepEqual(
        Array.from(
            document.querySelector('#production-categories').selectedOptions,
            (option) => option.value,
        ),
        ['report'],
        'Authored category selection survives production initialization',
    );
    assert.equal(
        document.querySelector('#production-categories option[value="report"]')?.textContent,
        'Reporting',
        'The strict category response populates the authored label rather than the retained-key fallback',
    );
    assert.equal(
        document.querySelectorAll('[role="alert"]').length,
        0,
        'Both selectors accept their strict fixture responses',
    );
    browser.window.unmountSelect2Consumer();
    assert.equal(
        document.querySelectorAll('.select2-container').length,
        0,
        'Both real Select2 controls are destroyed on unmount',
    );
    for (const section of ['reference']) {
        const node = document.getElementById(section);
        assert.ok(node?.querySelector('.provider-nav'), `${section}: shared navigation context`);
        assert.ok(node.querySelector('.provider-link'), `${section}: shared tab-link context`);
        assert.ok(
            node.querySelector('.provider-content'),
            `${section}: shared tab-content context`,
        );
    }
    const scenario = document.getElementById('scenario');
    assert.ok(
        scenario?.querySelector('.editor-workspace-tabs'),
        'Scenario uses the shared editor tab row',
    );
    const tabs = Array.from(scenario.querySelectorAll('[role="tab"]'));
    assert.deepEqual(
        tabs.map((tab) => tab.textContent),
        ['Canvas', 'Settings', 'Source'],
    );
    assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
    for (const tab of tabs) {
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        assert.ok(panel, 'Each shared tab has its associated panel');
        assert.equal(panel.getAttribute('aria-labelledby'), tab.id);
    }
} finally {
    browser.window.close();
    for (const channel of channels) {
        channel.port1.close();
        channel.port2.close();
    }
}
