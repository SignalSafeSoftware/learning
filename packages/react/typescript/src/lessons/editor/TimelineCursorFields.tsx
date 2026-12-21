import { useId } from 'react';
import type {
    JsonObjectInput,
    PuckSlideContentInput,
    SlideCursorAnchor,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import { lessonSimulatorAnchors } from './LessonSimulatorAnchors.js';
import { blockLabel } from '@signalsafe/content-editor-react/authoringActions';
import { AuthoringNumberField } from '@signalsafe/content-editor-react/NumericDraftField';
import {
    CURSOR_CLICK_DURATION_MS,
    cursorAnchorId,
    componentAnchorReason,
} from './timelineCursor.js';

export function TimelineCursorFields({
    event,
    data,
    device,
    content,
    prefix,
    path,
    durationMs,
    onChange,
}: Readonly<{
    event: SlideCursorEvent;
    data: PuckSlideContentInput;
    device: SimulatorDevicePayload;
    content?: JsonObjectInput | null;
    prefix: string;
    path: (string | number)[];
    durationMs: number;
    onChange: (event: SlideCursorEvent) => void;
}>) {
    const id = useId();
    const options: { id: string; label: string; anchor: SlideCursorAnchor }[] = [
        ...data.content.map((block, index) => {
            const anchor: SlideCursorAnchor = { kind: 'component', componentId: block.props.id };
            return {
                id: cursorAnchorId(anchor),
                label: `${index + 1}. ${blockLabel(block)}`,
                anchor,
            };
        }),
        ...lessonSimulatorAnchors(device, content).map((option) => ({
            ...option,
            id: cursorAnchorId(option.anchor),
        })),
    ];
    return (
        <div className="slide-timeline-options">
            {(['from', 'to'] as const).map((field) => {
                const value = cursorAnchorId(event[field]);
                const available = options.some((option) => option.id === value);
                const reason =
                    componentAnchorReason(event[field], data) ??
                    (!available
                        ? 'Choose an available target. The saved reference has been kept.'
                        : undefined);
                const errorId = `${id}-${field}-error`;
                return (
                    <label key={field}>
                        {field === 'from' ? 'Move from' : 'Move to'}
                        <select
                            className="form-select"
                            aria-label={`${prefix} cursor ${field}`}
                            value={value}
                            aria-invalid={Boolean(reason) || undefined}
                            aria-describedby={reason ? errorId : undefined}
                            onChange={(change) => {
                                const option = options.find(
                                    (item) => item.id === change.target.value,
                                );
                                if (option) onChange({ ...event, [field]: option.anchor });
                            }}
                        >
                            {!available && (
                                <option value={value} disabled>
                                    Unavailable target
                                </option>
                            )}
                            {options.map((option) => (
                                <option key={option.id} value={option.id}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                        {reason && (
                            <span id={errorId} className="text-danger small" role="alert">
                                {reason}
                            </span>
                        )}
                    </label>
                );
            })}
            <AuthoringNumberField
                label={`${prefix} cursor duration (seconds)`}
                path={[...path, 'durationMs']}
                value={event.durationMs / 1000}
                min={0.1}
                max={Math.max(
                    0.1,
                    (durationMs - event.atMs - (event.click ? CURSOR_CLICK_DURATION_MS : 0)) / 1000,
                )}
                scale={1000}
                step={0.1}
                onChange={(value) => onChange({ ...event, durationMs: Math.round(value * 1000) })}
            />
            <label>
                Cursor color{' '}
                <input
                    className="form-control form-control-color"
                    type="color"
                    aria-label={`${prefix} cursor color`}
                    value={event.color}
                    onChange={(change) => onChange({ ...event, color: change.target.value })}
                />
            </label>
            <AuthoringNumberField
                label={`${prefix} cursor rotation (degrees)`}
                path={[...path, 'rotationDegrees']}
                value={event.rotationDegrees}
                min={-180}
                max={180}
                step={1}
                onChange={(value) => onChange({ ...event, rotationDegrees: Math.round(value) })}
            />
            <label className="editor-checkbox" htmlFor={id}>
                <input
                    id={id}
                    className="form-check-input"
                    type="checkbox"
                    checked={event.click}
                    onChange={(change) => onChange({ ...event, click: change.target.checked })}
                />{' '}
                Show a visual click ring on arrival
            </label>
            <small className="text-muted">
                The cursor is a demonstration overlay. The ring performs no device action.
            </small>
        </div>
    );
}
