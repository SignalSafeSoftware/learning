import { defineConfig } from '@playwright/test';
import showcase from '../../../showcase/playwright.config.ts';

const url = 'http://127.0.0.1:4297';
export default defineConfig({
    ...showcase,
    testDir: '.',
    testMatch: 'native.spec.ts',
    use: { ...showcase.use, baseURL: url, viewport: { width: 1600, height: 1000 } },
    webServer: {
        command:
            'yarn exec vite preview --config tests/editor/prototype/vite.config.ts --host 127.0.0.1 --port 4297 --strictPort',
        cwd: process.cwd(),
        url,
        reuseExistingServer: false,
    },
});
