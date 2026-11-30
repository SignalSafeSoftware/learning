import {
    projectNumericDraft,
    type NumberRule,
} from '@signalsafe/content-editor-react/NumericDraftField';
const numberRules: Record<string, NumberRule> = {
    durationMs: { min: 1000, max: 120000, fallback: 16000, integer: true },
    atMs: { min: 0, max: 120000, fallback: 0, integer: true },
    gap: { min: 0, max: 5, fallback: 3, integer: true },
    width: { min: 1, max: 12, fallback: 6, integer: true },
    mobileWidth: { min: 1, max: 12, fallback: 12, integer: true },
    showAfterSeconds: { min: 0, max: 120, fallback: 6 },
    hideAfterSeconds: { min: 0, max: 120, fallback: 13 },
};
const cursorNumberRules: Record<string, NumberRule> = {
    durationMs: { min: 100, max: 120000, fallback: 1000, integer: true },
    rotationDegrees: { min: -180, max: 180, fallback: 0, integer: true },
};
/** Lesson numeric rules stay at the persisted lesson boundary. */
export function projectAuthoringNumbers(value: unknown) {
    return projectNumericDraft(value, (node, path, key) => {
        const slidePath =
            path[0] === 'lesson' && path[1] === 'slides' && typeof path[2] === 'number';
        const eventPath =
            slidePath && path.length === 5 && path[3] === 'events' && typeof path[4] === 'number';
        const blockPropsPath =
            path.length === 5 &&
            path[0] === 'content' &&
            typeof path[1] === 'string' &&
            path[2] === 'content' &&
            typeof path[3] === 'number' &&
            path[4] === 'props';
        const allowed = (slidePath && path.length === 3) || eventPath || blockPropsPath;
        const cursorEvent = eventPath && node.command === 'cursor';
        return allowed
            ? ((cursorEvent ? cursorNumberRules[key] : undefined) ?? numberRules[key])
            : undefined;
    });
}
