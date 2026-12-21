import { defineConfig } from 'vitest/config';

/** Generated runtime validators meet the same strict gate as handwritten source and tooling. */
export default defineConfig({
    test: {
        coverage: {
            provider: 'v8',
            include: ['src/**/*.gen.ts'],
            reportsDirectory: 'coverage/contracts',
            reporter: ['text', 'lcovonly', 'json-summary', 'json'],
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
