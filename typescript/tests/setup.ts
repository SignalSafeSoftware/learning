import { createRequire } from 'node:module';
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { installOffsetParentFixture } from './shared/offsetParentFixture.js';
if (typeof HTMLElement !== 'undefined') installOffsetParentFixture();
afterEach(cleanup);
// The guard's published declarations use extensionless imports, which NodeNext rejects.
// Validate its native ESM entry instead of weakening the package's strict declaration checks.
const consoleGuard: unknown = createRequire(import.meta.url)('vitest-fail-on-console');
if (
    typeof consoleGuard !== 'object' ||
    consoleGuard === null ||
    !('default' in consoleGuard) ||
    typeof consoleGuard.default !== 'function'
)
    throw new TypeError('Expected the console guard to export a default function.');
consoleGuard.default();
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent: () => false,
    }),
});

// Puck and the shared simulator observe dimensions; jsdom has no layout observer.
vi.stubGlobal(
    'ResizeObserver',
    class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
    },
);
