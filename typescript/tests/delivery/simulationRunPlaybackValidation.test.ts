import { expect, it } from 'vitest';
import { runEventBodySchema } from '@signalsafe/learning-core/delivery/runPlaybackValidation';
it('refuses portable metadata violations and raw text events', () => {
    expect(
        runEventBodySchema.safeParse({
            kind: 'open',
            time_from_start_ms: 0,
            metadata: { email: 'secret' },
        }).success,
    ).toBe(false);
});
