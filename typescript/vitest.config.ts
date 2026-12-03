import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        setupFiles: ['tests/setup.mjs'],
        maxWorkers: 2,
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
            exclude: ['src/**/*.gen.ts'],
            reporter: ['text', 'json-summary', 'json', 'lcov'],
            thresholds: {
                statements: 100,
                branches: 100,
                functions: 100,
                lines: 100,
                perFile: true,
            },
        },
    },
});
