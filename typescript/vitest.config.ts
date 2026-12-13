import { defineConfig } from 'vitest/config';
export default defineConfig({
    oxc: { jsx: { runtime: 'automatic', development: false } },
    test: {
        environment: 'jsdom',
        maxWorkers: 2,
        server: { deps: { inline: [/@signalsafe\//, '@puckeditor/core', '@mdxeditor/editor'] } },
        setupFiles: ['tests/setup.ts'],
        css: { include: [/lesson-slides\.css/] },
        include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx', 'tests/**/*.test.mjs'],
        coverage: {
            provider: 'v8',
            reportOnFailure: true,
            allowExternal: true,
            include: ['src/**/*.ts', 'src/**/*.tsx', 'scripts/*.mjs', '../scripts/*.mjs'],
            reporter: ['text', 'json', 'lcov'],
            thresholds: {
                perFile: true,
                statements: 100,
                branches: 100,
                functions: 100,
                lines: 100,
            },
        },
    },
});
