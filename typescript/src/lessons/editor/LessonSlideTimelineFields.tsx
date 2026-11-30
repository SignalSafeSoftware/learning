import type { Ref } from 'react';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import ButtonModule from '#bootstrap/Button';
import FormModule from '#bootstrap/Form';
import ListGroupModule from '#bootstrap/ListGroup';
const Button = ButtonModule.default ?? ButtonModule;
const Form = FormModule.default ?? FormModule;
const ListGroup = ListGroupModule.default ?? ListGroupModule;
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { AuthoringNumberField } from '@signalsafe/content-editor-react/NumericDraftField';
import { TimelineNavigationFields } from './TimelineNavigationFields.js';
import { TimelineCursorFields } from './TimelineCursorFields.js';
import { timelineEventForCommand } from './timelineAuthoring.js';
import { cursorTimingIssues } from './timelineCursor.js';
import type {
    LessonSlideDocumentInput,
    LessonSlide,
    SlideTimelineEvent,
    JsonObjectInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';
const commandNames: SlideTimelineEvent['command'][] = ['navigate', 'cursor'];
function timelineCommandLabel(command: SlideTimelineEvent['command']): string {
    return command === 'navigate' ? 'Navigate simulator' : 'Move cursor';
}
function timelineCommandChoices(
    event: SlideTimelineEvent,
    slide: LessonSlide,
    data: LessonSlideDocumentInput['content'][string],
): ReadonlyMap<string, SlideTimelineEvent> {
    const choices = new Map<string, SlideTimelineEvent>();
    for (const command of commandNames) {
        const next = timelineEventForCommand(command, event, slide, data);
        if (next) choices.set(command, next);
    }
    return choices;
}

/** DeliveryPlus simulator-event fields; the shared slide package owns the ruler. */
export function LessonSlideTimelineFields({
    slide,
    data,
    index,
    device,
    simulatorContent,
    eventsPanel,
    cursorIssue,
    timeMs,
    update,
    replaceEvent,
    selectedEventId,
    onSelectedEvent,
}: Readonly<{
    slide: LessonSlide;
    data: LessonSlideDocumentInput['content'][string];
    index: number;
    device: SimulatorDevicePayload;
    simulatorContent?: JsonObjectInput | null;
    eventsPanel: Ref<HTMLDetailsElement>;
    cursorIssue: string;
    timeMs: number;
    update: (patch: Partial<LessonSlide>) => void;
    replaceEvent: (event: SlideTimelineEvent) => void;
    selectedEventId: string;
    onSelectedEvent: (id: string) => void;
}>) {
    return (
        <details className="editor-panel slide-events" ref={eventsPanel} open>
            <summary aria-label="Timeline events">
                Timeline events{' '}
                <span className="panel-header-actions">
                    <Button
                        type="button"
                        size="sm"
                        variant="link"
                        className="editor-icon-action"
                        aria-label="Add event"
                        title="Add event"
                        disabled={slide.events.length >= 30}
                        onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            // This button belongs to the mounted details; external callbacks run below.
                            const mountedPanel = event.currentTarget.closest('details');
                            if (mountedPanel) mountedPanel.open = true;
                            update({
                                events: [
                                    ...slide.events,
                                    {
                                        id: authoringUuid(),
                                        atMs: Math.round(timeMs),
                                        command: 'navigate',
                                        destination: { app: 'home', screen: 'home' },
                                    },
                                ],
                            });
                        }}
                    >
                        <EditorActionIcon action="add" />
                    </Button>
                </span>
            </summary>
            <div className="editor-panel-fields">
                <ListGroup variant="flush">
                    {slide.events.map((event, position) => {
                        const choices = timelineCommandChoices(event, slide, data);
                        return (
                            <ListGroup.Item
                                key={event.id}
                                className="slide-event-fields"
                                data-event-id={event.id}
                                data-selected={selectedEventId === event.id}
                                onFocus={() => onSelectedEvent(event.id)}
                            >
                                <div>
                                    <AuthoringNumberField
                                        label={`Event ${position + 1} time`}
                                        path={[
                                            'lesson',
                                            'slides',
                                            index,
                                            'events',
                                            position,
                                            'atMs',
                                        ]}
                                        value={event.atMs / 1000}
                                        min={0}
                                        max={slide.durationMs / 1000}
                                        scale={1000}
                                        step={0.1}
                                        onChange={(time) =>
                                            update({
                                                events: slide.events.map((item) =>
                                                    item.id === event.id
                                                        ? { ...item, atMs: Math.round(time * 1000) }
                                                        : item,
                                                ),
                                            })
                                        }
                                    />
                                </div>
                                <Form.Label>
                                    Action
                                    <Form.Select
                                        aria-label={`Event ${position + 1} action`}
                                        value={event.command}
                                        onChange={(change) => {
                                            const next = choices.get(change.target.value);
                                            if (next) replaceEvent(next);
                                        }}
                                    >
                                        {commandNames.map((command) => (
                                            <option
                                                key={command}
                                                value={command}
                                                disabled={!choices.has(command)}
                                            >
                                                {timelineCommandLabel(command)}
                                            </option>
                                        ))}
                                    </Form.Select>
                                </Form.Label>
                                <Button
                                    type="button"
                                    variant="link"
                                    className="text-danger p-0"
                                    aria-label={`Remove event ${position + 1}`}
                                    onClick={() =>
                                        update({
                                            events: slide.events.filter(
                                                (item) => item.id !== event.id,
                                            ),
                                        })
                                    }
                                >
                                    <EditorActionIcon action="delete" />
                                </Button>
                                {event.command === 'navigate' && (
                                    <div className="slide-timeline-options">
                                        <TimelineNavigationFields
                                            value={event.destination}
                                            device={device}
                                            {...(simulatorContent === undefined
                                                ? {}
                                                : { content: simulatorContent })}
                                            prefix={`Event ${position + 1}`}
                                            onChange={(destination) =>
                                                replaceEvent({ ...event, destination })
                                            }
                                        />
                                    </div>
                                )}
                                {event.command === 'cursor' && (
                                    <TimelineCursorFields
                                        event={event}
                                        data={data}
                                        device={device}
                                        {...(simulatorContent === undefined
                                            ? {}
                                            : { content: simulatorContent })}
                                        prefix={`Event ${position + 1}`}
                                        path={['lesson', 'slides', index, 'events', position]}
                                        durationMs={slide.durationMs}
                                        onChange={replaceEvent}
                                    />
                                )}
                            </ListGroup.Item>
                        );
                    })}
                </ListGroup>
                {cursorTimingIssues(slide).map((issue) => (
                    <p key={issue.eventId} className="text-danger small mt-2" role="alert">
                        {issue.message}
                    </p>
                ))}
                {cursorIssue && (
                    <output className="text-warning-emphasis small mt-2 d-block mb-3">
                        {cursorIssue}
                    </output>
                )}
            </div>
        </details>
    );
}
