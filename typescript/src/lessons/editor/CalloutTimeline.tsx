import { SlideTimeline } from '@signalsafe/slide-editor-react/SlideTimeline';
import type {
    PuckSlideContentInput,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { blockText } from '@signalsafe/content-editor-react/authoringActions';
import { cursorEnd } from './timelineCursor.js';

const STEP_SECONDS = 0.1;
function eventLabel(event: SlideTimelineEvent, index: number): string {
    const action =
        event.command === 'navigate'
            ? `${event.destination.app} · ${event.destination.screen}`
            : event.command;
    return `Event ${index + 1} · ${action} · ${event.atMs / 1000}s`;
}

function updateCalloutData(
    data: PuckSlideContentInput,
    selected: Extract<PuckSlideContentInput['content'][number], { type: 'Callout' }>,
    field: 'showAfterSeconds' | 'hideAfterSeconds',
    value: number,
    duration: number,
): PuckSlideContentInput {
    const start = selected.props.showAfterSeconds;
    const end = selected.props.hideAfterSeconds;
    const next =
        field === 'showAfterSeconds'
            ? Math.max(0, Math.min(value, end - STEP_SECONDS, duration - STEP_SECONDS))
            : Math.max(
                  Math.max(0, Math.min(duration, start)) + STEP_SECONDS,
                  Math.min(duration, value),
              );
    return {
        ...data,
        content: data.content.map((block) =>
            block === selected
                ? { ...selected, props: { ...selected.props, [field]: Math.round(next * 10) / 10 } }
                : block,
        ),
    };
}
/** Adapt lesson callout fields and simulator commands to the shared slide ruler. */
export function CalloutTimeline({
    data,
    timeMs,
    onSeek,
    durationMs,
    onChange,
    onSelect,
    events = [],
    selectedEventId,
    onSelectEvent,
}: Readonly<{
    data: PuckSlideContentInput;
    timeMs: number;
    onSeek: (timeMs: number) => void;
    durationMs: number;
    onChange: (data: PuckSlideContentInput) => void;
    onSelect: (id: string) => void;
    events?: readonly SlideTimelineEvent[];
    selectedEventId?: string;
    onSelectEvent?: (id: string) => void;
}>) {
    const callouts = data.content.filter((block) => block.type === 'Callout');
    return (
        <SlideTimeline
            label="Callout timeline"
            intervalLabel="Callout"
            intervals={callouts.map((block) => ({
                id: block.props.id,
                text: blockText(block.props.text),
                startSeconds: block.props.showAfterSeconds,
                endSeconds: block.props.hideAfterSeconds,
            }))}
            events={events.map((event, index) => ({
                id: event.id,
                atMs: event.atMs,
                label: eventLabel(event, index),
                ...(event.command === 'cursor'
                    ? { color: event.color, endMs: cursorEnd(event) }
                    : {}),
            }))}
            timeMs={timeMs}
            onSeek={onSeek}
            durationMs={durationMs}
            onSelect={onSelect}
            {...(selectedEventId === undefined ? {} : { selectedEventId: selectedEventId })}
            {...(onSelectEvent === undefined ? {} : { onSelectEvent: onSelectEvent })}
            onIntervalChange={(id, edge, value) => {
                const selected = callouts.find((block) => block.props.id === id);
                if (selected)
                    onChange(
                        updateCalloutData(
                            data,
                            selected,
                            edge === 'start' ? 'showAfterSeconds' : 'hideAfterSeconds',
                            value,
                            durationMs / 1000,
                        ),
                    );
            }}
        />
    );
}
