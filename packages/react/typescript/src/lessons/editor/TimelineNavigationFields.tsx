import { useId } from 'react';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import type {
    JsonObjectInput,
    SlideSimulatorDestination,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    lessonSimulatorDestinationId,
    lessonSimulatorDestinations,
    resolveLessonSimulatorDestination,
    type LessonSimulatorDestinationOption,
} from './LessonSimulatorNavigation.js';

export interface TimelineNavigationFieldsProps {
    value: SlideSimulatorDestination;
    device: SimulatorDevicePayload;
    content?: JsonObjectInput | null;
    prefix: string;
    onChange: (value: SlideSimulatorDestination) => void;
    disabled?: boolean;
}

const appLabels = [
    [SimulatorApp.Home, 'Home'],
    [SimulatorApp.Phone, 'Phone'],
    [SimulatorApp.Messages, 'Messages'],
    [SimulatorApp.Email, 'Email'],
    [SimulatorApp.Internet, 'Internet'],
] as const;

function destinationChoices(
    device: SimulatorDevicePayload,
    content: JsonObjectInput | null | undefined,
    value: SlideSimulatorDestination,
): { options: readonly LessonSimulatorDestinationOption[]; reason?: string } {
    try {
        const options = lessonSimulatorDestinations(device, content);
        const counts = new Map<string, number>();
        for (const option of options) counts.set(option.id, (counts.get(option.id) ?? 0) + 1);
        const resolution = resolveLessonSimulatorDestination(device, content, value);
        return {
            // Ambiguous record IDs cannot identify an exact destination.
            options: options.filter((option) => counts.get(option.id) === 1),
            ...(resolution.ok ? {} : { reason: resolution.reason }),
        };
    } catch {
        return {
            options: [],
            reason: 'Simulator destination choices could not be loaded. Check the selected simulator content.',
        };
    }
}

function unavailableLabel(value: SlideSimulatorDestination): string {
    const target = value.target;
    let item: string | undefined;
    if (target) item = 'id' in target ? target.id : (target.folder ?? 'All folders');
    const itemSuffix = item ? ` · ${item}` : '';
    return `Unavailable: ${value.app} · ${value.screen}${itemSuffix}`;
}

/** Select an exact destination without modifying the simulator's authored starting page. */
export function TimelineNavigationFields({
    value,
    device,
    content,
    prefix,
    onChange,
    disabled = false,
}: Readonly<TimelineNavigationFieldsProps>) {
    const id = useId();
    const errorId = `${id}-error`;
    const selectedId = lessonSimulatorDestinationId(value);
    const { options, reason } = destinationChoices(device, content, value);

    return (
        <div className="mb-2">
            <label className="form-label" htmlFor={id}>
                {prefix} destination
            </label>
            <select
                id={id}
                className="form-select"
                value={selectedId}
                disabled={disabled}
                aria-invalid={reason ? true : undefined}
                aria-describedby={reason ? errorId : undefined}
                onChange={(event) => {
                    const option = options.find((item) => item.id === event.target.value);
                    if (option) onChange(option.destination);
                }}
            >
                {reason ? (
                    <option value={selectedId} disabled>
                        {unavailableLabel(value)}
                    </option>
                ) : null}
                {appLabels.map(([app, label]) => (
                    <optgroup key={app} label={label}>
                        {options
                            .filter((option) => option.destination.app === app)
                            .map((option) => (
                                <option key={option.id} value={option.id}>
                                    {option.label}
                                </option>
                            ))}
                    </optgroup>
                ))}
            </select>
            {reason ? (
                <p id={errorId} className="text-danger small mt-1 mb-0" role="alert">
                    {reason}
                </p>
            ) : null}
        </div>
    );
}
