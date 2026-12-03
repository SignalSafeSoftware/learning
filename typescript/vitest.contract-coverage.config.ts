import { defineConfig } from 'vitest/config';

/** Supplemental execution report; the normal suite still enforces 100% per handwritten file. */
export default defineConfig({
    test: {
        coverage: {
            provider: 'v8',
            include: ['src/**/*.gen.ts'],
            reportsDirectory: 'coverage/contracts',
            reporter: ['text', 'lcovonly'],
        },
    },
});
