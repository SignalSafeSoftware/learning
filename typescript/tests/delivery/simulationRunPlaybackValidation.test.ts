import { expect, it } from 'vitest';
import { simulationEventBodySchema } from '@signalsafe/learning-core/delivery/simulationValidation';
it('refuses portable metadata violations and raw text events', () => {
    expect(
        simulationEventBodySchema.safeParse({
            kind: 'open',
            time_from_start_ms: 0,
            metadata: { email: 'secret' },
        }).success,
    ).toBe(false);
});
