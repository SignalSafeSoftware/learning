import { createRequire } from 'node:module';

// The guard's published declarations use extensionless imports, which NodeNext rejects.
// Validate its native ESM entry instead of weakening the package's strict declaration checks.
const consoleGuard: unknown = createRequire(import.meta.url)('vitest-fail-on-console');
if (
    typeof consoleGuard !== 'object' ||
    consoleGuard === null ||
    !('default' in consoleGuard) ||
    typeof consoleGuard.default !== 'function'
)
    throw new TypeError('Expected the console guard to export a default function.');
consoleGuard.default();

if (typeof document !== 'undefined') await import('./setupDom.js');
