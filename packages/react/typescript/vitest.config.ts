import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
export default defineConfig({
    resolve: {
        alias: [
            {
                find: /^@signalsafe\/learning-react\/(.+)$/,
                replacement: `${fileURLToPath(new URL('./src/', import.meta.url))}$1`,
            },
        ],
    },
    oxc: { jsx: { runtime: 'automatic', development: false } },
    test: {
        environment: 'jsdom',
        maxWorkers: 2,
        server: { deps: { inline: [/@signalsafe\//, '@puckeditor/core', '@mdxeditor/editor'] } },
        setupFiles: ['tests/setup.ts'],
        css: {
            include: [
                /lesson-slide(?:s|-layout)\.css/,
                /@signalsafe\/(?:slide|content)-editor-react\/.*-editor\.css/,
                /bootstrap\.min\.css\?url/,
            ],
        },
        include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx', 'tests/**/*.test.mjs'],
        coverage: {
            provider: 'v8',
            reportOnFailure: true,
            allowExternal: true,
            include: [
                'src/**/*.ts',
                'src/**/*.tsx',
                'scripts/*.mjs',
                '../scripts/*.mjs',
                'showcase/*.ts',
                'showcase/*.tsx',
                'showcase/*.mjs',
            ],
            exclude: [
                'showcase/*.spec.ts',
                'showcase/lessonBrowser.ts',
                'showcase/lessonBrowserTest.ts',
                'showcase/lessonControlContrast.ts',
                'showcase/playwright.config.ts',
                'showcase/check-build.mjs',
            ],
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
