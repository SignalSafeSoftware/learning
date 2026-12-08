/** Shared strict validators for course simulator events and playback. */
import { timestampMicros } from '@signalsafe/platform-core/timestampMicros';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { zRunPlaybackBody } from '../contracts/delivery/zod.gen.js';
export const playbackSchema = zRunPlaybackBody.refine((value) => {
    try {
        validateDeviceJson(value.payload);
    } catch {
        return false;
    }
    const started = timestampMicros(value.started_at);
    const completed = value.completed_at === null ? null : timestampMicros(value.completed_at);
    return (
        started !== undefined &&
        completed !== undefined &&
        (value.status === 'completed') === (completed !== null) &&
        (completed === null || (completed >= started && value.last_event_time_ms !== null))
    );
});
