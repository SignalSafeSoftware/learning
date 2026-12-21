import { readFileSync } from 'node:fs';
import { z } from 'zod';
const fixtureSchema = z
    .object({
        base: z.unknown(),
        calls_base: z.unknown(),
        cases: z.array(
            z
                .object({
                    name: z.string(),
                    path: z.array(z.union([z.string(), z.number().int()])),
                    operation: z.enum(['set', 'delete']),
                    value: z.unknown(),
                    accepted: z.boolean(),
                    phone_format: z.enum(['legacy', 'calls']),
                })
                .strict(),
        ),
    })
    .strict();
export const deviceFixtures = fixtureSchema.parse(
    JSON.parse(
        readFileSync(
            new URL(
                '../../../python/tests/fixtures/simulator-device-contract.json',
                import.meta.url,
            ),
            'utf8',
        ),
    ),
);
