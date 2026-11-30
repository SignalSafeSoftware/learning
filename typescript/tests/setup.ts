import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { installOffsetParentFixture } from './shared/offsetParentFixture.js';
if (typeof HTMLElement !== 'undefined') installOffsetParentFixture();
afterEach(cleanup);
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
