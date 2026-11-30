import { expect, it } from 'vitest';
import { runEventBodySchema, playbackSchema } from '../../src/delivery/runPlaybackValidation.js';
import { simulationEventBodySchema } from '../../src/delivery/simulationValidation.js';
import type { RunPlaybackBody } from '../../src/contracts/delivery/types.gen.js';
const active = {
    attempt_id: '1',
    run_id: '2',
    chosen_difficulty: null,
    chosen_variant_key: null,
    clicked_link: false,
    completed_at: null,
    entered_credentials: false,
    frame_hash: 'a'.repeat(64),
    last_event_time_ms: null,
    payload: { entry_point: { app: 'home', screen: 'home' } },
    reported: false,
    started_at: '2026-01-01T00:00:00.000001Z',
    status: 'in_progress',
    time_to_action: null,
    verified: false,
} satisfies RunPlaybackBody;
it('keeps portable event metadata and rejects entered text, nonfinite values and excessive bytes', () => {
    const body = { kind: 'open', time_from_start_ms: 0, metadata: { link_index: 0 } };
    expect(simulationEventBodySchema.safeParse(body).success).toBe(true);
    expect(runEventBodySchema.safeParse(body).success).toBe(true);
    for (const metadata of [
        { email: 'secret' },
        { x: Number.NaN },
        { x: 2 ** 53 },
        { x: -0 },
        Object.fromEntries(Array.from({ length: 1000 }, (_, i) => ['field_' + i, true])),
    ]) {
        expect(simulationEventBodySchema.safeParse({ ...body, metadata }).success).toBe(false);
        expect(runEventBodySchema.safeParse({ ...body, metadata }).success).toBe(false);
    }
    expect(runEventBodySchema.safeParse({ ...body, kind: 'typed_text' }).success).toBe(false);
});
it('requires exact owner payloads and coherent completed playback clocks', () => {
    expect(playbackSchema.safeParse(active).success).toBe(true);
    const finished = {
        ...active,
        status: 'completed',
        completed_at: '2026-01-01T00:00:01Z',
        last_event_time_ms: 1000,
    };
    expect(playbackSchema.safeParse(finished).success).toBe(true);
    for (const patch of [
        { payload: {} },
        { started_at: 'invalid' },
        { completed_at: 'invalid' },
        { status: 'completed' },
        { completed_at: '2026-01-01T00:00:01Z' },
        { status: 'completed', completed_at: '2025-12-31T23:59:59Z', last_event_time_ms: 1 },
        { status: 'completed', completed_at: '2026-01-01T00:00:01Z', last_event_time_ms: null },
    ])
        expect(playbackSchema.safeParse({ ...active, ...patch }).success).toBe(false);
});
it('compares retained microseconds before accepting a completion timestamp', () => {
    expect(
        playbackSchema.safeParse({
            ...active,
            started_at: '2026-01-01T00:00:00.000999Z',
            status: 'completed',
            completed_at: '2026-01-01T00:00:00.000001Z',
            last_event_time_ms: 0,
        }).success,
    ).toBe(false);
});

it('applies owning array identity validation after generated shape validation', () => {
    expect(
        playbackSchema.safeParse({
            ...active,
            payload: {
                entry_point: { app: 'home', screen: 'home' },
                contacts: [
                    { id: 'duplicate', display_name: 'First' },
                    { id: 'duplicate', display_name: 'Second' },
                ],
            },
        }).success,
    ).toBe(false);
});
