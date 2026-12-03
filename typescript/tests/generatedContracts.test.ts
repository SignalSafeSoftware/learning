import { expect, it } from 'vitest';
import * as lesson from '../src/content/lessonContracts/zod.gen.js';
import * as authoring from '../src/contracts/authoring/zod.gen.js';
import * as delivery from '../src/contracts/delivery/zod.gen.js';

it('rejects non-JSON executable values through every published runtime contract', () => {
    for (const schemas of [lesson, authoring, delivery]) {
        for (const [name, schema] of Object.entries(schemas)) {
            expect(schema.safeParse(() => 'executable').success, name).toBe(false);
        }
    }
});
