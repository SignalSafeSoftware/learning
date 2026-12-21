import { gridChunks } from '@signalsafe/data-table/gridChunks';
import { contractData } from './contractData.ts';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, parseSync } from 'vite';

export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    base: './',
    plugins: [gridChunks(parseSync), react(), contractData()],
    resolve: {
        alias: [{ find: /^react-compiler-runtime$/, replacement: 'react/compiler-runtime' }],
        dedupe: ['react', 'react-dom'],
    },
    // Preserve the authored Bootstrap tokens without a second CSS transform.
    build: {
        rolldownOptions: {
            output: {
                strictExecutionOrder: true,
                codeSplitting: {
                    includeDependenciesRecursively: false,
                    groups: [
                        { name: 'react', test: /node_modules\/(?:react|react-dom|scheduler)\// },
                        {
                            name: 'learning',
                            test: /packages\/(?:core|react)\/typescript\/dist\//,
                            maxSize: 550_000,
                        },
                        { name: 'vendor', test: /node_modules\//, maxSize: 550_000 },
                    ],
                },
            },
        },
        outDir: 'dist',
        emptyOutDir: true,
        cssMinify: false,
    },
});
