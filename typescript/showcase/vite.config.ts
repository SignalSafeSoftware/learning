import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    base: './',
    plugins: [react()],
    resolve: { dedupe: ['react', 'react-dom'] },
    // Preserve the authored Bootstrap tokens without a second CSS transform.
    build: { outDir: 'dist', emptyOutDir: true, cssMinify: false },
});
