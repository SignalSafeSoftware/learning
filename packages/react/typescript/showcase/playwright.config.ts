import { defineConfig } from '@playwright/test';

// Playwright forces color in its children. Express plain output with one setting before they start.
if (process.env.NO_COLOR) {
    delete process.env.NO_COLOR;
    process.env.FORCE_COLOR = '0';
}

export default defineConfig({
    testDir: '.',
    testMatch: '*.spec.ts',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    workers: 1,
    retries: 0,
    timeout: 30000,
    use: { browserName: 'chromium', baseURL: 'http://127.0.0.1:4192', trace: 'retain-on-failure' },
    webServer: {
        command: 'yarn showcase:preview',
        url: 'http://127.0.0.1:4192',
        reuseExistingServer: !process.env.CI,
    },
});
